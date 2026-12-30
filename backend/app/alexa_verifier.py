"""Verificador 100% Python puro de peticiones HTTPS de Alexa (sin binarios C)."""

import base64
from dataclasses import dataclass
from datetime import datetime, timezone
import hashlib
import hmac
import posixpath
from typing import Dict, Mapping, Optional
from urllib.parse import urlparse

from asn1crypto import pem as asn1_pem
from asn1crypto import x509 as asn1_x509
import requests

ALLOWED_CERT_HOST = "s3.amazonaws.com"
ALLOWED_CERT_PATH_PREFIX = "/echo.api/"
EXPECTED_SAN = "echo-api.amazon.com"
MAX_TIMESTAMP_SKEW_SECONDS = 150

_DIGEST_INFO_PREFIX = {
    "sha256": bytes.fromhex("3031300d060960864801650304020105000420"),
    "sha1": bytes.fromhex("3021300906052b0e03021a05000414"),
}


@dataclass(frozen=True)
class _SigningCertInfo:
    modulus: int
    exponent: int
    key_size_bytes: int
    not_before: datetime
    not_after: datetime


_cert_cache: Dict[str, _SigningCertInfo] = {}


class AlexaVerificationError(Exception):
    """Error cuando una petición HTTPS no supera la verificación de Alexa."""


def _get_header(headers: Mapping[str, str], target: str) -> Optional[str]:
    target_lower = target.lower()
    for key, value in headers.items():
        if key.lower() == target_lower:
            return value
    return None


def validate_cert_chain_url(url: str) -> None:
    if not url:
        raise AlexaVerificationError("Falta la cabecera SignatureCertChainUrl.")
    parsed = urlparse(url)
    if parsed.scheme.lower() != "https":
        raise AlexaVerificationError("SignatureCertChainUrl debe usar HTTPS.")
    if (parsed.hostname or "").lower() != ALLOWED_CERT_HOST:
        raise AlexaVerificationError("Host de certificado no permitido.")
    if parsed.port not in (None, 443):
        raise AlexaVerificationError("Puerto de certificado no permitido.")
    normalized_path = posixpath.normpath(parsed.path or "")
    if not normalized_path.startswith(ALLOWED_CERT_PATH_PREFIX):
        raise AlexaVerificationError("Ruta de certificado no permitida.")


def _parse_and_validate_leaf_cert(pem_bytes: bytes) -> _SigningCertInfo:
    try:
        der_bytes = None
        if asn1_pem.detect(pem_bytes):
            for _, _, der in asn1_pem.unarmor(pem_bytes, multiple=True):
                der_bytes = der
                break
        else:
            der_bytes = pem_bytes
        if not der_bytes:
            raise ValueError("PEM vacío")
        cert = asn1_x509.Certificate.load(der_bytes)
    except Exception as exc:
        raise AlexaVerificationError(f"Certificado X.509 inválido: {exc}") from exc

    validity = cert["tbs_certificate"]["validity"]
    not_before = validity["not_before"].native
    not_after = validity["not_after"].native
    if not_before.tzinfo is None:
        not_before = not_before.replace(tzinfo=timezone.utc)
    if not_after.tzinfo is None:
        not_after = not_after.replace(tzinfo=timezone.utc)

    now = datetime.now(timezone.utc)
    if not (not_before <= now <= not_after):
        raise AlexaVerificationError("El certificado de Alexa está caducado.")

    san_ext = cert.subject_alt_name_value
    dns_names = [entry.native for entry in (san_ext or []) if entry.name == "dns_name"]
    if EXPECTED_SAN not in dns_names:
        raise AlexaVerificationError(f"El certificado no corresponde a {EXPECTED_SAN}.")

    pub_key_info = cert["tbs_certificate"]["subject_public_key_info"]
    if pub_key_info.algorithm != "rsa":
        raise AlexaVerificationError("El certificado de Alexa no usa clave RSA.")

    rsa_key = pub_key_info["public_key"].parsed
    modulus = int(rsa_key["modulus"].native)
    exponent = int(rsa_key["public_exponent"].native)
    return _SigningCertInfo(
        modulus=modulus,
        exponent=exponent,
        key_size_bytes=(modulus.bit_length() + 7) // 8,
        not_before=not_before,
        not_after=not_after,
    )


def _load_signing_certificate(cert_url: str) -> _SigningCertInfo:
    validate_cert_chain_url(cert_url)
    cached = _cert_cache.get(cert_url)
    if cached is not None:
        now = datetime.now(timezone.utc)
        if cached.not_before <= now <= cached.not_after:
            return cached

    try:
        resp = requests.get(cert_url, timeout=5)
        resp.raise_for_status()
        pem_data = resp.content
    except requests.RequestException as exc:
        raise AlexaVerificationError(
            f"No se pudo descargar el certificado de Alexa: {exc}"
        ) from exc

    cert_info = _parse_and_validate_leaf_cert(pem_data)
    _cert_cache[cert_url] = cert_info
    return cert_info


def verify_rsa_pkcs1v15(
    cert_info: _SigningCertInfo,
    signature_bytes: bytes,
    message_bytes: bytes,
    hash_name: str,
) -> bool:
    k = cert_info.key_size_bytes
    if len(signature_bytes) != k:
        return False
    sig_int = int.from_bytes(signature_bytes, "big")
    if sig_int >= cert_info.modulus:
        return False
    em_int = pow(sig_int, cert_info.exponent, cert_info.modulus)
    em = em_int.to_bytes(k, "big")

    digest = hashlib.new(hash_name, message_bytes).digest()
    t = _DIGEST_INFO_PREFIX[hash_name] + digest
    ps_len = k - len(t) - 3
    if ps_len < 8:
        return False
    expected_em = b"\x00\x01" + (b"\xff" * ps_len) + b"\x00" + t
    return hmac.compare_digest(em, expected_em)


def verify_timestamp(timestamp_str: Optional[str]) -> None:
    if not timestamp_str:
        raise AlexaVerificationError("Falta timestamp en la petición de Alexa.")
    try:
        cleaned = timestamp_str.replace("Z", "+00:00")
        req_time = datetime.fromisoformat(cleaned)
        if req_time.tzinfo is None:
            req_time = req_time.replace(tzinfo=timezone.utc)
    except ValueError as exc:
        raise AlexaVerificationError(f"Timestamp inválido: {timestamp_str}") from exc

    skew = abs((datetime.now(timezone.utc) - req_time).total_seconds())
    if skew > MAX_TIMESTAMP_SKEW_SECONDS:
        raise AlexaVerificationError(
            f"Timestamp fuera de tolerancia ({skew:.1f}s > {MAX_TIMESTAMP_SKEW_SECONDS}s)."
        )


def verify_skill_id(payload_dict: dict, expected_skill_id: str) -> None:
    if not expected_skill_id:
        return
    app_id = (
        payload_dict.get("session", {}).get("application", {}).get("applicationId")
        or payload_dict.get("context", {})
        .get("System", {})
        .get("application", {})
        .get("applicationId")
        or ""
    )
    if app_id != expected_skill_id:
        raise AlexaVerificationError("Skill ID no autorizado.")


def verify_alexa_https_request(
    headers: Mapping[str, str],
    raw_body: str,
    payload_dict: dict,
    expected_skill_id: str = "",
    verify_signature: bool = True,
) -> None:
    verify_skill_id(payload_dict, expected_skill_id)
    verify_timestamp(payload_dict.get("request", {}).get("timestamp"))

    if not verify_signature:
        return

    cert_url = _get_header(headers, "SignatureCertChainUrl")
    sig_256 = _get_header(headers, "Signature-256")
    sig_sha1 = _get_header(headers, "Signature")

    if not cert_url or (not sig_256 and not sig_sha1):
        raise AlexaVerificationError("Faltan cabeceras de firma de Alexa.")

    cert_info = _load_signing_certificate(cert_url)
    body_bytes = raw_body.encode("utf-8")

    if sig_256:
        signature_b64 = sig_256
        hash_name = "sha256"
    else:
        signature_b64 = sig_sha1
        hash_name = "sha1"

    try:
        signature_bytes = base64.b64decode(signature_b64)
    except ValueError as exc:
        raise AlexaVerificationError("Firma Base64 inválida.") from exc

    if not verify_rsa_pkcs1v15(cert_info, signature_bytes, body_bytes, hash_name):
        raise AlexaVerificationError("Firma criptográfica de Alexa inválida.")
