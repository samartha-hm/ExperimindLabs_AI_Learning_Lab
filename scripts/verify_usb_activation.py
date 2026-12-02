"""Exercise the shipped server and admin USB password flow using a disposable copy."""
import json
import os
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]


def run(bundle):
    original = ROOT / "Experimind_Install_USB/Admin/Classroom.labkey"
    password = os.environ.pop("LAB_USB_PASSWORD")
    with tempfile.TemporaryDirectory() as tmp:
        home = Path(tmp)
        vault = home / "verification.labkey"
        shutil.copyfile(original, vault)
        env = dict(os.environ, LAB_HOME=tmp, LAB_USB_CREDENTIAL=str(vault))
        exe = bundle / "lab.exe"

        def command(mode, secret, replacement=None, success=True):
            payload = json.dumps(dict(password=secret, replacement=replacement)).encode()
            result = subprocess.run([exe, "--usb", mode], input=payload, env=env,
                                    capture_output=True, timeout=40)
            assert (result.returncode == 0) == success, mode

        def status(expected):
            with socket.socket() as sock:
                sock.bind(("127.0.0.1", 0))
                port = sock.getsockname()[1]
            server = subprocess.Popen([exe, "--port", str(port)], env=env,
                                      stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                for _ in range(160):
                    assert server.poll() is None, "Server exited"
                    try:
                        with urlopen(f"http://127.0.0.1:{port}/api/v1/status", timeout=3) as response:
                            assert expected == response.status and json.load(response)["licensed"]
                            return
                    except HTTPError as exc:
                        assert exc.code == expected
                        return
                    except URLError:
                        time.sleep(.25)
                raise RuntimeError("Startup timed out")
            finally:
                server.terminate()
                server.wait(timeout=15)

        status(451)
        command("activate", "incorrect", success=False)
        assert not (home / "license.lic").exists()
        new = secrets.token_urlsafe(24)
        command("password", password, new)
        command("activate", password, success=False)
        command("activate", new)
        vault.unlink()
        status(200)
        from datetime import datetime, timedelta
        sys.path.insert(0, str(ROOT))
        from apps.api.app.drm.license_guard import verify
        grant = home / "license.lic"
        data = json.loads(grant.read_bytes())["grant"]
        assert data["term"] == "lifetime" and "expires" not in data
        verify(grant, (ROOT / ".production-keys/experimind_public.pem").read_bytes(), data["hwid"],
               now=datetime.fromisoformat(data["issued"]) + timedelta(days=36525))
        try:
            verify(grant, (ROOT / ".production-keys/experimind_public.pem").read_bytes(), "unlicensed-PC")
        except ValueError:
            pass
        else:
            raise AssertionError("Accepted another PC")
    print("Verified offline lifetime activation, century-ahead validity, hardware binding, password rotation and startup after USB removal.")


if __name__ == "__main__":
    run(Path(sys.argv[1]).resolve())
