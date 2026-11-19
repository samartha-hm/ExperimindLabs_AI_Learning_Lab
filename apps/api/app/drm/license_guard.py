import base64
import hmac
import json
from datetime import datetime, timezone
from pathlib import Path

from cryptography.hazmat.primitives.serialization import load_pem_public_key
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey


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
    key.verify(base64.b64decode(doc["signature"], validate=True), canonical(body))
    current = now or datetime.now(timezone.utc)
    if (body["product"] != "ExperimindLab/1" or not hmac.compare_digest(body["hwid"], hwid)
            or not datetime.fromisoformat(body["issued"]) <= current < datetime.fromisoformat(body["expires"])):
        raise ValueError("Invalid grant")
    return body

