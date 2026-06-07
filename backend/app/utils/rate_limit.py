from fastapi import HTTPException, Request
from datetime import datetime, timedelta
from collections import defaultdict
import hashlib

login_attempts = defaultdict(list)

MAX_ATTEMPTS = 5
BLOCK_MINUTES = 10
ATTEMPT_WINDOW_MINUTES = 30

def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host

def get_fingerprint(email: str, ip: str) -> str:
    return hashlib.md5(f"{email.lower()}:{ip}".encode()).hexdigest()

def check_rate_limit(email: str, request: Request):
    ip = get_client_ip(request)
    fingerprint = get_fingerprint(email, ip)
    now = datetime.now()
    cutoff = now - timedelta(minutes=ATTEMPT_WINDOW_MINUTES)

    login_attempts[fingerprint] = [t for t in login_attempts[fingerprint] if t > cutoff]

    if fingerprint in login_attempts and len(login_attempts[fingerprint]) >= MAX_ATTEMPTS:
        oldest_attempt = min(login_attempts[fingerprint])
        block_until = oldest_attempt + timedelta(minutes=BLOCK_MINUTES)

        if now < block_until:
            remaining = int((block_until - now).total_seconds() / 60)
            raise HTTPException(429, f"Много попыток. Подождите {remaining} минут.")
        else:
            login_attempts[fingerprint] = []

def record_failed_attempt(email: str, request: Request):
    ip = get_client_ip(request)
    fingerprint = get_fingerprint(email, ip)
    login_attempts[fingerprint].append(datetime.now())

def reset_rate_limit(email: str, request: Request):
    ip = get_client_ip(request)
    fingerprint = get_fingerprint(email, ip)
    if fingerprint in login_attempts:
        login_attempts[fingerprint] = []