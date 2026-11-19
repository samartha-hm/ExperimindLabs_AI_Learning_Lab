import argparse
import uvicorn
from apps.api.app.drm.hwid import fingerprint
from apps.api.app.main import app


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--challenge", action="store_true")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    if args.challenge:
        print(fingerprint())
    else:
        uvicorn.run(app, host="127.0.0.1", port=args.port, workers=1, proxy_headers=False, access_log=False)


if __name__ == "__main__":
    main()
