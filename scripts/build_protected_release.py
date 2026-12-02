"""Build, sign and verify a machine-bound classroom release."""
import argparse
from importlib import metadata
import sysconfig
import base64
import getpass
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import quote
from cryptography.hazmat.primitives.serialization import load_pem_private_key, load_pem_public_key
from build_frontend import build_assets

ROOT = Path(__file__).resolve().parents[1]


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream,"sha256").hexdigest()


def manifest(bundle):
    return {p.relative_to(bundle).as_posix(): digest(p) for p in sorted(bundle.rglob("*")) if p.is_file()
            and p.relative_to(bundle).as_posix() not in {"manifest.json","manifest.sig"}}



def bundle_libraries(bundle):
    """Copy runtime dependencies, excluding unused video capture and training data."""
    runtime = bundle / "runtime"
    runtime.mkdir()
    standard = Path(sysconfig.get_path("stdlib"))
    shutil.copytree(standard, runtime / "Lib", ignore=shutil.ignore_patterns(
        "site-packages", "__pycache__", "test", "idlelib", "tkinter", "ensurepip"))
    shutil.copytree(Path(sys.base_prefix) / "DLLs", runtime / "DLLs", ignore=shutil.ignore_patterns("*tk*", "*tcl*", "_test*", "*.pdb"))
    for name in ("python3.dll", "vcruntime140.dll", "vcruntime140_1.dll"):
        dll = Path(sys.base_prefix) / name
        if dll.exists():
            shutil.copy2(dll, bundle / name)
    site = Path(sysconfig.get_path("purelib")).resolve()
    libraries = runtime / "site-packages"
    from packaging.requirements import Requirement
    pending = [Requirement(line) for line in (ROOT/"requirements-lite.txt").read_text().splitlines() if line.strip()]
    seen = set()
    while pending:
        requirement = pending.pop()
        dist = metadata.distribution(requirement.name)
        if dist.version not in requirement.specifier:
            raise ValueError(f"Installed {requirement.name} {dist.version} violates {requirement}")
        if dist.metadata["Name"] in seen:
            continue
        seen.add(dist.metadata["Name"])
        pending.extend(req for entry in dist.requires or () if (req := Requirement(entry)).marker is None
                       or req.marker.evaluate({"extra":""}))
        for record in dist.files or ():
            src = Path(dist.locate_file(record)).resolve()
            if not src.is_relative_to(site) or "__pycache__" in src.parts or not src.is_file():
                continue
            if "tests" in src.relative_to(site).parts or src.suffix == ".pyc":
                continue
            if src.name.startswith(("opencv_videoio_ffmpeg", "haarcascade_")):
                continue
            target = libraries / src.relative_to(site)
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, target)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--public-key",type=Path,required=True)
    parser.add_argument("--signing-key",type=Path,default=ROOT/".staging-keys/private_key.pem")
    parser.add_argument("--output",type=Path,required=True)
    parser.add_argument("--embedded-bytecode", action="store_true")
    args = parser.parse_args()
    out = args.output.resolve()
    if out.exists():
        parser.error("Use a fresh release directory")
    public = args.public_key.read_bytes()
    verifier = load_pem_public_key(public)
    password = os.environ.get("LAB_STAGE_PASSWORD") or getpass.getpass("Signing key passphrase: ")
    signer = load_pem_private_key(args.signing_key.read_bytes(),password=password.encode())
    verifier.verify(signer.sign(b"check key pair"),b"check key pair")
    assets = build_assets()
    out.parent.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory(dir=out.parent, prefix="compile-", delete=False) as work:
        source = Path(work) / "source"
        source.mkdir()
        shutil.copytree(ROOT / "apps/api/app", source / "apps/api/app",
                        ignore=shutil.ignore_patterns("__pycache__", "release_assets.py"))
        for package in ("apps", "apps/api"):
            (source / package / "__init__.py").touch()
        shutil.copy2(ROOT / "lab.py", source / "apps/launcher.py")
        module = source / "apps/api/app/release_assets.py"
        module.write_text("PUBLIC=" + repr(public) + "\n", encoding="ascii")
        import ziglang
        zig = Path(ziglang.__file__).parent / "zig.exe"
        os.environ["PATH"] = str(zig.parent) + os.pathsep + os.environ["PATH"]
        bundle = Path(work)/"lab.dist"
        bundle.mkdir()
        if args.embedded_bytecode:
            import py_compile
            from zipfile import ZipFile
            packages = source / "apps"
            for directory in [packages, *(p for p in packages.rglob("*") if p.is_dir())]:
                (directory / "__init__.py").touch()
            with ZipFile(bundle / "classroom.zip", "w") as archive:
                for path in sorted(packages.rglob("*.py")):
                    relative = path.relative_to(source).as_posix()
                    compiled = py_compile.compile(str(path), cfile=str(path.with_suffix(".pyc")),
                                                  dfile=relative, doraise=True)
                    archive.write(compiled, relative + "c")
        else:
            subprocess.run([sys.executable,"-m","nuitka","--module","--include-package=apps",
                            "--zig","--jobs=1","--assume-yes-for-downloads",
                            "--output-dir="+work,"apps"],cwd=source,check=True)
            shutil.copy2(next(Path(work).glob("apps.*.pyd")),bundle)
        for name, data in assets.items():
            destination = bundle / "web" / name
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(data)
        bundle_libraries(bundle)
        version = f"python{sys.version_info.major}{sys.version_info.minor}"
        shutil.copy2(Path(sys.base_prefix) / (version + ".dll"), bundle)
        paths = "classroom.zip\n" if args.embedded_bytecode else ""
        (bundle / (version + "._pth")).write_text(paths + ".\nruntime/Lib\nruntime/DLLs\nruntime/site-packages\n", encoding="ascii")
        # A native launcher embeds the private interpreter and fixes its entry point.
        launcher = Path(work) / "launcher.c"
        launcher.write_text(r'''#include <windows.h>
#include <wchar.h>
#include <stdlib.h>
int wmain(int argc, wchar_t **argv) {
    wchar_t dll[32768], *end;
    if (!GetModuleFileNameW(NULL,dll,32768) || !(end=wcsrchr(dll,L'\\'))) return 1;
    wcscpy(end+1,L"python312.dll");
    HMODULE py=LoadLibraryExW(dll,NULL,LOAD_WITH_ALTERED_SEARCH_PATH);
    if (!py) return 2;
    int (*run)(int,wchar_t **)=(void *)GetProcAddress(py,"Py_Main");
    wchar_t **args=calloc(argc+5,sizeof(*args));
    if (!run || !args) return 3;
    args[0]=argv[0]; args[1]=L"-B"; args[2]=L"-c";
    args[3]=L"from apps.launcher import main; main()";
    for (int i=1;i<argc;i++) args[i+3]=argv[i];
    return run(argc+3,args);
}
''',encoding="ascii")
        subprocess.run([str(zig),"cc","-municode","-O2","-s",str(launcher),"-o",str(bundle/"lab.exe")],check=True)
        shutil.copy2(ROOT/"license.lic", bundle)
        shutil.copy2(ROOT/"requirements-lite.txt", bundle)
        from time import monotonic, sleep
        from urllib.request import urlopen
        import socket
        with socket.socket() as probe:
            probe.bind(("127.0.0.1",0))
            port = probe.getsockname()[1]
        server = subprocess.Popen([str(bundle/"lab.exe"), "--port", str(port)], cwd=bundle, env=dict(os.environ, LAB_HOME=str(bundle)))
        try:
            deadline = monotonic() + 60
            while True:
                if server.poll() is not None:
                    raise RuntimeError("Packaged server exited before HTTP verification")
                try:
                    with urlopen(f"http://127.0.0.1:{port}/", timeout=10) as response:
                        if response.status != 200 or b"<html" not in response.read().lower():
                            raise ValueError("Packaged homepage did not render")
                    break
                except OSError:
                    if monotonic() > deadline:
                        raise
                    sleep(0.5)
            with urlopen(f"http://127.0.0.1:{port}/api/v1/status", timeout=15) as response:
                if response.status != 200 or not json.load(response)["licensed"]:
                    raise ValueError("Packaged API license check failed")
            for name, expected in assets.items():
                with urlopen(f"http://127.0.0.1:{port}/{quote(name)}", timeout=15) as response:
                    if response.read() != expected:
                        raise ValueError(f"Packaged asset differs from source: {name}")
        finally:
            server.terminate()
            server.wait(timeout=15)
        inventory = manifest(bundle)
        body = json.dumps(inventory,sort_keys=True,indent=2).encode()
        (bundle/"manifest.json").write_bytes(body)
        (bundle/"manifest.sig").write_bytes(base64.b64encode(signer.sign(body)))
        verifier.verify(base64.b64decode((bundle/"manifest.sig").read_bytes()),(bundle/"manifest.json").read_bytes())
        if manifest(bundle) != inventory:
            raise ValueError("Bundle integrity check failed")
        bundle.rename(out)
    shutil.rmtree(work)
    print("Verified signed release",out)


if __name__ == "__main__":
    main()
