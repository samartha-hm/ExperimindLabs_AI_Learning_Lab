"""Issue a password-encrypted activation credential on the owner's provisioning PC."""
import base64
import os
from pathlib import Path
import sys

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from apps.api.app.drm.usb_activation import canonical, encode_key
from apps.api.app.drm.license_guard import LIFETIME_AUTHORITY


def main():
    keys = ROOT / ".production-keys"
    root = serialization.load_pem_private_key((keys / "private_key.pem").read_bytes(),
                                              os.environ.pop("LAB_STAGE_PASSWORD").encode())
    delegate = Ed25519PrivateKey.generate()
    cert = dict(purpose=LIFETIME_AUTHORITY,
                key=base64.b64encode(delegate.public_key().public_bytes_raw()).decode())
    sig = root.sign(canonical(cert))
    serialization.load_pem_public_key((keys / "experimind_public.pem").read_bytes()).verify(sig, canonical(cert))
    issuer = dict(certificate=cert, signature=base64.b64encode(sig).decode())
    path = ROOT / "Experimind_Install_USB/Admin/Classroom.labkey"
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("xb") as stream:
        stream.write(canonical(dict(issuer=issuer, encrypted_key=encode_key(delegate, os.environ.pop("LAB_USB_PASSWORD")))))


if __name__ == "__main__":
    main()
