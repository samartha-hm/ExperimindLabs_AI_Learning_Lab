# Experimind AI Learning Lab

The classroom application restores the original grade-based AI lab. Students choose their grade, open one of eight lessons, run its simulation and complete a three-question assessment. Teachers can use the lesson discussion guides and linked book and video resources. The signed Windows application serves the static classroom and its license status from one loopback FastAPI process.

## Classroom launch

Run `lab.exe` from the activated release directory and open `http://127.0.0.1:8765/`. Distribute only the signed classroom bundle. The historical checkout under `DELIVERY/` includes the original unprotected application.

On a new PC, `lab.exe --challenge` prints its machine challenge. On the technician PC use `python provisioning_tool/activate_machine.py <challenge> --valid-days 365 --key <private-key-path> --out <new-license-path>`. Build and sign the target-specific package with that license as the build root's `license.lic`. The private key stays on the technician PC. The packager's live activation check requires the licensed host.

## Development and verification

Use Windows x64 and Python 3.12. Install `requirements-lite.txt` and the development packages `pytest httpx nuitka ziglang packaging`. Install Node for JavaScript checks and Microsoft Edge for the browser acceptance run.

- Validate the static build with `python scripts/build_frontend.py`.
- Run `python -m pytest -q` and launch the development server with `python lab.py` from the repository root using the matching public key and machine license.
- Build with `python scripts/build_protected_release.py --public-key <public-pem> --signing-key <private-pem> --output <fresh-directory>`. The builder verifies the licensed executable and signs its inventory.
- Run `./scripts/verify_classroom_release.ps1 <bundle-path>` in PowerShell to measure the licensed server and exercise the curriculum in Edge.

See [release measurements and historical blueprint](RELEASE_READINESS_REPORT.md).
