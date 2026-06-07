from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from ..database import get_db
from .. import models
from ..utils.rate_limit import check_rate_limit, record_failed_attempt, reset_rate_limit
from ..utils.tools import (
    hash_password, verify_password, create_token, get_current_user,
    clean_phone, check_name, check_emailfrmt, check_emailD
)
from pydantic import BaseModel, validator
from typing import Optional

router = APIRouter()

class UserRegister(BaseModel):
    email: str
    password: str
    full_name: str
    phone: Optional[str] = None
    address: Optional[str] = None

    @validator('email')
    def valid_email(cls, v):
        if not check_emailfrmt(v):
            raise ValueError('Некорректный формат email')
        if not check_emailD(v):
            raise ValueError('Некорректный домен email')
        return v.lower()

    @validator('password')
    def valid_password(cls, v):
        if len(v) < 6:
            raise ValueError('Пароль должен содержать минимум 6 символов')
        if len(v) > 100:
            raise ValueError('Пароль не должен превышать 100 символов')
        return v

    @validator('full_name')
    def valid_full_name(cls, v):
        return check_name(v)

    @validator('phone')
    def valid_phone(cls, v):
        if v:
            return clean_phone(v)
        return v

class UserLogin(BaseModel):
    email: str
    password: str

    @validator('email')
    def validate_email(cls, v):
        if not check_emailfrmt(v):
            raise ValueError('Некорректный формат email')
        return v.lower()

@router.get("/me")
def get_current_user_info(token: str, db: Session = Depends(get_db)):
    user = get_current_user(token, db)
    if not user:
        raise HTTPException(401, "Не авторизован")
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone or "",
        "address": user.address or "",
        "role": user.role
    }

@router.put("/me")
def update_current_user(
        full_name: str = None,
        phone: str = None,
        address: str = None,
        token: str = None,
        db: Session = Depends(get_db)
):
    user = get_current_user(token, db)
    if not user:
        raise HTTPException(401, "Не авторизован")

    if full_name is not None:
        user.full_name = check_name(full_name)

    if phone is not None:
        if phone:
            user.phone = clean_phone(phone)
        else:
            user.phone = None

    if address is not None:
        user.address = address.strip() if address else None

    db.commit()
    db.refresh(user)
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone or "",
        "address": user.address or "",
        "role": user.role
    }

@router.post("/register")
def register(user: UserRegister, request: Request, db: Session = Depends(get_db)):
    check_rate_limit(user.email, request)
    existing = db.query(models.User).filter(models.User.email == user.email).first()
    if existing:
        raise HTTPException(400, "Email уже существует")

    new_user = models.User(
        email=user.email,
        password_hash=hash_password(user.password),
        full_name=user.full_name,
        phone=user.phone,
        address=user.address
    )
    db.add(new_user)
    db.commit()
    return {"message": "Регистрация успешна", "user_id": new_user.id}

@router.post("/login")
def login(user: UserLogin, request: Request, db: Session = Depends(get_db)):
    check_rate_limit(user.email, request)
    db_user = db.query(models.User).filter(models.User.email == user.email).first()

    if not db_user or not verify_password(user.password, db_user.password_hash):
        record_failed_attempt(user.email, request)
        raise HTTPException(401, "Неверный email или пароль")

    reset_rate_limit(user.email, request)
    token = create_token(db_user.id, db_user.email, db_user.role)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": db_user.id,
            "email": db_user.email,
            "full_name": db_user.full_name,
            "role": db_user.role
        }
    }