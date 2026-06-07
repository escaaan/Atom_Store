from sqlalchemy.orm import Session
from jose import jwt, JWTError
from datetime import datetime, timedelta
import bcrypt
import re
import os
from dotenv import load_dotenv
from typing import Optional

load_dotenv()

SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY:
    raise ValueError("SECRET_KEY не установлен в переменных окружения!")

ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "43200"))


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode('utf-8'), hashed.encode('utf-8'))


def create_token(user_id: int, email: str, role: str) -> str:
    expire = datetime.now() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode(
        {"sub": str(user_id), "email": email, "role": role, "exp": expire},
        SECRET_KEY,
        algorithm=ALGORITHM
    )

def get_current_user(token: str, db: Session):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload.get("sub"))
        from .. import models
        return db.query(models.User).filter(models.User.id == user_id).first()
    except JWTError:
        return None

def clean_phone(phone: Optional[str]) -> Optional[str]:
    if not phone:
        return None
    digits = re.sub(r'\D', '', phone)
    if len(digits) != 11:
        raise ValueError('Номер телефона должен содержать 11 цифр')
    if not digits.startswith(('7', '8')):
        raise ValueError('Номер телефона должен начинаться с 7 или 8')
    return digits


def check_name(name: str) -> str:
    if not name or len(name.strip()) < 2:
        raise ValueError('Имя должно содержать минимум 2 символа')
    if len(name) > 100:
        raise ValueError('Имя не должно превышать 100 символов')
    return name.strip()

def check_emailfrmt(email: str) -> bool:
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None

def check_emailD(email: str) -> bool:
    if not email or '@' not in email:
        return False
    domain = email.split('@')[1].lower()
    tld = domain.split('.')[-1]
    if re.search(r'\d', tld):
        return False
    if len(tld) < 2 or len(tld) > 7:
        return False
    return True