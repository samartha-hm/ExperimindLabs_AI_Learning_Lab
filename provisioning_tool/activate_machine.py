import argparse
import base64
import getpass
import json
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from cryptography.hazmat.primitives.serialization import load_pem_private_key
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey


def main():
    p = argparse.ArgumentParser()
    p.add_argument("hwid")
    p.add_argument("--days", "--valid-days", type=int, required=True)
    p.add_argument("--key", type=Path, default=Path(__file__).with_name("private_key.pem"))
    p.add_argument("--out", type=Path, default=Path("license.lic"))
    a = p.parse_args()
    if not re.fullmatch("[a-f0-9]{64}", a.hwid) or not 1 <= a.days <= 3650:
        p.error("Invalid machine challenge or term")
    key = load_pem_private_key(a.key.read_bytes(), getpass.getpass("Signing passphrase: ").encode())
    if not isinstance(key, Ed25519PrivateKey):
        sys.exit("Expected an Ed25519 private key")
    now = datetime.now(timezone.utc)
    grant = dict(product="ExperimindLab/1", hwid=a.hwid, issued=now.isoformat(), expires=(now+timedelta(days=a.days)).isoformat())
    signature = key.sign(json.dumps(grant, separators=(",", ":"), sort_keys=True).encode())
    with a.out.open("x", encoding="utf-8") as f:
        json.dump(dict(grant=grant, signature=base64.b64encode(signature).decode()), f)


if __name__ == "__main__":
    main()

