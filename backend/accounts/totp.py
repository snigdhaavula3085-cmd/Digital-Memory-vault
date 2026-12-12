"""RFC 6238 TOTP (Time-based One-Time Password) helper for Two-Factor Authentication."""

import base64
import hashlib
import hmac
import secrets
import struct
import time
from urllib.parse import quote


def generate_totp_secret() -> str:
    """Generates a random 20-byte base32-encoded TOTP secret."""
    return base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")


def build_otpauth_uri(secret: str, email: str, issuer: str = "Digital Memory Vault") -> str:
    label = quote(f"{issuer}:{email}")
    return f"otpauth://totp/{label}?secret={secret}&issuer={quote(issuer)}&digits=6&period=30"


def _totp_at(secret: str, counter: int, digits: int = 6) -> str:
    padded = secret.upper() + "=" * ((8 - len(secret) % 8) % 8)
    key = base64.b32decode(padded, casefold=True)
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return str(code_int % (10**digits)).zfill(digits)


def verify_totp_code(secret: str, code: str, window: int = 1) -> bool:
    """Verifies a 6-digit TOTP code allowing +/- `window` 30-second steps."""
    if not secret or not code:
        return False
    clean = "".join(ch for ch in str(code).strip() if ch.isdigit())
    if len(clean) != 6:
        return False
    current_step = int(time.time() // 30)
    for delta in range(-window, window + 1):
        expected = _totp_at(secret, current_step + delta)
        if hmac.compare_digest(expected, clean):
            return True
    return False
