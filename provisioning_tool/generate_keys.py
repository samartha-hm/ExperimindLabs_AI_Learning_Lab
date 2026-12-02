import argparse
import getpass
from pathlib import Path
from cryptography.hazmat.primitives import serialization as s
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey


def main():
    p = argparse.ArgumentParser()
    p.add_argument("directory", type=Path, help="Technician-controlled removable storage")
    dest = p.parse_args().directory
    password = getpass.getpass("New signing passphrase (16+ characters): ")
    if len(password) < 16 or password != getpass.getpass("Repeat passphrase: "):
        p.error("Passphrases must match and contain at least 16 characters")
    dest.mkdir(parents=True, exist_ok=True)
    key = Ed25519PrivateKey.generate()
    if (dest / "experimind_public.pem").exists():
        p.error("Public key already exists")
    with (dest / "private_key.pem").open("xb") as f:
        f.write(key.private_bytes(s.Encoding.PEM, s.PrivateFormat.PKCS8, s.BestAvailableEncryption(password.encode())))
    with (dest / "experimind_public.pem").open("xb") as f:
        f.write(key.public_key().public_bytes(s.Encoding.PEM, s.PublicFormat.SubjectPublicKeyInfo))


if __name__ == "__main__":
    main()

