import base64
import hmac
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from cryptography.hazmat.primitives.serialization import load_pem_public_key
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey


TIMED_AUTHORITY = "ExperimindLab/1-activation"
LIFETIME_AUTHORITY = "ExperimindLab/1-lifetime-activation"


def canonical(body):
    return json.dumps(body, separators=(",", ":"), sort_keys=True).encode()


def verify(path: Path, public: bytes, hwid: str, now=None):
    if path.stat().st_size > 4096:
        raise ValueError("Oversized license")
    doc = json.loads(path.read_bytes())
    body = doc["grant"]
    key = load_pem_public_key(public)
    if not isinstance(key, Ed25519PublicKey):
        raise ValueError("Invalid trust anchor")
    lifetime = body.get("term") == "lifetime"
    if lifetime and ("expires" in body or "issuer" not in doc):
        raise ValueError("Invalid lifetime grant")
    if "issuer" in doc:
        issuer = doc["issuer"]
        certificate = issuer["certificate"]
        key.verify(base64.b64decode(issuer["signature"], validate=True), canonical(certificate))
        if certificate["purpose"] != (LIFETIME_AUTHORITY if lifetime else TIMED_AUTHORITY) or (
            not lifetime and datetime.fromisoformat(body["expires"]) - datetime.fromisoformat(body["issued"])
            > timedelta(days=365)
        ):
            raise ValueError("Invalid activation authority or term")
        key = Ed25519PublicKey.from_public_bytes(base64.b64decode(certificate["key"], validate=True))
    key.verify(base64.b64decode(doc["signature"], validate=True), canonical(body))
    current = now or datetime.now(timezone.utc)
    if (body["product"] != "ExperimindLab/1" or not hmac.compare_digest(body["hwid"], hwid)
            or current < datetime.fromisoformat(body["issued"])
            or (not lifetime and current >= datetime.fromisoformat(body["expires"]))):
        raise ValueError("Invalid grant")
    return body

