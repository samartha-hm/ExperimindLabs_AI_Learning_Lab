"""Build offline Windows x64 installation media with the project's Python 3.12."""
import base64
import hashlib
import json
import os
import shutil
import subprocess
import tempfile
import uuid
from pathlib import Path

import msilib as m
from msilib import schema, sequence
from cryptography.hazmat.primitives.serialization import load_pem_public_key
from build_protected_release import manifest

ROOT = Path(__file__).resolve().parents[1]
PRODUCT = "Experimind AI Learning Lab"
MEDIA = ROOT / "Experimind_Install_USB"
RELEASE = ROOT / "dist/Experimind_Lifetime_USB_Release"


def guid(name):
    return "{" + str(uuid.uuid5(uuid.NAMESPACE_URL, "experimind/classroom/" + name)).upper() + "}"


def build(work):
    body = (RELEASE / "manifest.json").read_bytes()
    key = load_pem_public_key((ROOT / ".production-keys/experimind_public.pem").read_bytes())
    key.verify(base64.b64decode((RELEASE / "manifest.sig").read_bytes(), validate=True), body)
    if manifest(RELEASE) != json.loads(body):
        raise ValueError("Classroom release failed integrity verification")
    launcher = work / "Experimind.exe"
    compiler = Path(os.environ["WINDIR"]) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
    subprocess.run([compiler, "/nologo", "/target:winexe", "/optimize+", "/out:" + str(launcher),
                    "/reference:System.Web.Extensions.dll", ROOT / "scripts/windows/ClassroomLauncher.cs"], check=True)
    package = work / "Install Experimind AI Learning Lab.msi"
    db = m.init_database(str(package), schema, PRODUCT, guid("installer/1.0.0"), "1.2.0", "Experimind Labs")
    m.add_tables(db, sequence)
    m.add_data(db, "Property", [("ARPNOMODIFY", "1"), ("ARPINSTALLLOCATION", "[LABDIR]"),
                                ("DefaultUIFont", "Normal"), ("LIMITUI", "1")])
    m.add_data(db, "TextStyle", [("Normal", "Segoe UI", 9, None, None)])
    cab = m.CAB("Classroom")
    root = m.Directory(db, cab, None, str(RELEASE), "TARGETDIR", "SourceDir")
    local = m.Directory(db, cab, root, "", "LocalAppDataFolder", ".")
    vendor = m.Directory(db, cab, local, "", "PublisherDir", "EXPLABS|Experimind Labs")
    app = m.Directory(db, cab, vendor, "", "LABDIR", "AILAB|AI Learning Lab")
    m.Directory(db, cab, root, "", "ProgramMenuFolder", ".")
    feature = m.Feature(db, "Lab", PRODUCT, "Offline classroom", 1)
    feature.set_current()
    directories = {Path("."): app}
    activated = m.Directory(db, cab, app, "", "ActivatedHome", "Activated")
    duplicates = {Path("."): activated}
    for path in sorted(RELEASE.rglob("*")):
        relative = path.relative_to(RELEASE)
        parent = directories[relative.parent]
        ident = hashlib.sha256(relative.as_posix().encode()).hexdigest()[:24]
        web = relative.parts[0] == "web"
        if path.is_dir():
            name = parent.make_short(path.name) + "|" + path.name
            directories[relative] = m.Directory(db, cab, parent, path.name, "D" + ident, name)
            if web:
                duplicates[relative] = m.Directory(db, cab, duplicates[relative.parent], "", "A" + ident, name)
        else:
            if not parent.component:
                parent.start_component(flags=0, uuid=guid(parent.logical))
            file_id = parent.add_file(path.name)
            if web:
                m.add_data(db, "DuplicateFile", [("F" + ident, parent.component, file_id, None, duplicates[relative.parent].logical)])
    app.add_file(launcher.name, str(launcher))
    m.add_data(db, "Shortcut", [("OpenLab", "ProgramMenuFolder", "AILAB|"+PRODUCT, app.component,
                                 "[LABDIR]Experimind.exe", None, PRODUCT, None, None, None, 1, "LABDIR")])
    m.add_data(db, "LaunchCondition", [("VersionNT64", "This classroom requires 64-bit Windows.")])
    cab.commit(db)
    del db
    return package


if __name__ == "__main__":
    MEDIA.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        package = build(Path(tmp))
        shutil.copy2(package, MEDIA / package.name)
    extras = MEDIA / "Optional Apps"
    extras.mkdir(exist_ok=True)
    source = ROOT / "DELIVERY/Experimind_AI_Learning_Lab/Offline_AI_Software_Installers"
    for name in ("Scratch_3_Desktop_Setup.exe", "GCompris_Educational_Suite_Setup.exe"):
        shutil.copy2(source / name, extras / name)
        if hashlib.file_digest((source / name).open("rb"), "sha256").digest() != hashlib.file_digest((extras / name).open("rb"), "sha256").digest():
            raise ValueError("Installer copy failed: " + name)
    (MEDIA / "Start here.txt").write_text(
        "WINDOWS CLASSROOM INSTALLATION\n\n"
        "1. Sign in with the Windows account used for class. Double-click the .msi on this drive.\n"
        "2. Open Experimind AI Learning Lab from Start. The browser opens when the lab is ready.\n"
        "   If Windows reports an earlier version is installed, close the lab, uninstall it from Settings > Apps, and run this MSI again.\n"
        "3. Click Activate this PC (or Apply lifetime activation on an existing installation).\n"
        "   Select Admin\\Classroom.labkey on this same drive and enter the admin password.\n"
        "   After activation, eject the drive and keep it with the administrator.\n"
        "   The license lasts for the lifetime of the activated hardware and works offline.\n"
        "4. Close the classroom launcher when finished. Use Start for the next session.\n\n"
        "Optional Apps contains the independent Scratch and GCompris installers.\n"
        "To uninstall the classroom, use Windows Settings > Apps > Installed apps.\n",
        encoding="utf-8")
    print(MEDIA)
