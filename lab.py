import argparse
import uvicorn
from apps.api.app.drm.hwid import fingerprint
from apps.api.app.main import app


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--challenge", action="store_true")
    parser.add_argument("--usb", choices=["activate", "password"])
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    if args.usb:
        import os
        import sys
        import json
        from pathlib import Path
        from apps.api.app.drm.usb_activation import operate
        from apps.api.app.main import PUBLIC, HOME
        try:
            data = json.loads(sys.stdin.buffer.read(8192))
            operate(Path(os.environ["LAB_USB_CREDENTIAL"]), data["password"],
                    data["replacement"] if args.usb == "password" else None,
                    PUBLIC or (HOME / "apps/api/certs/experimind_public.pem").read_bytes(),
                    HOME / "license.lic", fingerprint)
        except Exception:
            sys.exit("Could not complete activation operation. Check the USB, password and write access.")
    elif args.challenge:
        print(fingerprint())
    else:
        uvicorn.run(app, host="127.0.0.1", port=args.port, workers=1, proxy_headers=False, access_log=False)


if __name__ == "__main__":
    main()
