"""Offline technician credential operations. Secrets arrive through standard input."""
import base64
import json
import os
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

from cryptography.hazmat.primitives import serialization as pem
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

from .license_guard import LIFETIME_AUTHORITY, TIMED_AUTHORITY, canonical, verify


def encode_key(key, password):
    return key.private_bytes(pem.Encoding.PEM, pem.PrivateFormat.PKCS8,
                             pem.BestAvailableEncryption(password.encode())).decode("ascii")


def save(path, document, check=None):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as stream:
        pending = Path(stream.name)
    try:
        pending.write_bytes(canonical(document))
        if check:
            check(pending)
        os.replace(pending, path)
    finally:
        pending.unlink(missing_ok=True)


def operate(vault, password, replacement, public, license_path, hardware):
    if vault.stat().st_size > 8192:
        raise ValueError("Invalid USB credential")
    doc = json.loads(vault.read_bytes())
    key = pem.load_pem_private_key(doc["encrypted_key"].encode(), password.encode())
    issuer = doc["issuer"]
    cert = issuer["certificate"]
    pem.load_pem_public_key(public).verify(base64.b64decode(issuer["signature"], validate=True), canonical(cert))
    if (not isinstance(key, Ed25519PrivateKey) or cert["purpose"] not in (LIFETIME_AUTHORITY, TIMED_AUTHORITY)
            or key.public_key().public_bytes_raw() != base64.b64decode(cert["key"], validate=True)):
        raise ValueError("Unrecognized activation authority")
    if replacement is not None:
        if len(replacement) < 12 or len(replacement.encode()) > 256:
            raise ValueError("Password length invalid")
        doc["encrypted_key"] = encode_key(key, replacement)
        save(vault, doc)
        return
    now = datetime.now(timezone.utc)
    machine = hardware()
    body = dict(product="ExperimindLab/1", hwid=machine, issued=now.isoformat())
    if cert["purpose"] == LIFETIME_AUTHORITY:
        body["term"] = "lifetime"
    else:
        body["expires"] = (now + timedelta(days=365)).isoformat()
    grant = dict(grant=body, signature=base64.b64encode(key.sign(canonical(body))).decode(), issuer=issuer)
    save(license_path, grant, lambda pending: verify(pending, public, machine))
