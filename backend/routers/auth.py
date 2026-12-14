import base64
import hashlib
import hmac
import re
import secrets
import uuid

from fastapi import APIRouter, Depends, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from core.auth import create_access_token, get_current_principal
from core.config import settings
from db import crud, models
from db.database import get_db

router = APIRouter(prefix="/api/auth", tags=["auth"])
PBKDF2_ITERATIONS = 310_000
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class Credentials(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=12, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        normalized = value.strip().casefold()
        if not EMAIL_RE.fullmatch(normalized):
            raise ValueError("Enter a valid email address.")
        return normalized


class RegisterRequest(Credentials):
    name: str = Field(min_length=1, max_length=100)

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Enter your name.")
        return normalized


def _b64(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).decode("ascii").rstrip("=")


def _hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${_b64(salt)}${_b64(digest)}"


def _verify_password(password: str, stored_hash: str | None) -> bool:
    if not stored_hash:
        return False
    try:
        algorithm, rounds, salt, digest = stored_hash.split("$")
        if algorithm != "pbkdf2_sha256":
            return False
        expected = base64.urlsafe_b64decode(digest + "=" * (-len(digest) % 4))
        actual = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode(),
            base64.urlsafe_b64decode(salt + "=" * (-len(salt) % 4)),
            int(rounds),
        )
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


def _auth_response(user: models.User) -> dict:
    return {
        "access_token": create_access_token(user),
        "token_type": "bearer",
        "user": {
            "id": str(user.id),
            "email": user.email,
            "full_name": user.name or "Alchemist",
            "is_admin": bool(user.is_admin),
        },
    }


@router.post("/register", status_code=201)
async def register(req: RegisterRequest, db: AsyncSession = Depends(get_db)):
    if not settings.APP_SECRET_KEY:
        raise HTTPException(status_code=503, detail="Account authentication is not configured.")
    user = models.User(
        id=uuid.uuid4(),
        email=req.email,
        name=req.name,
        clerk_id=f"local:{uuid.uuid4()}",
        password_hash=await run_in_threadpool(_hash_password, req.password),
    )
    db.add(user)
    try:
        await db.commit()
        await db.refresh(user)
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(status_code=409, detail="An account with this email already exists.") from exc
    return _auth_response(user)


@router.post("/login")
async def login(req: Credentials, db: AsyncSession = Depends(get_db)):
    if not settings.APP_SECRET_KEY:
        raise HTTPException(status_code=503, detail="Account authentication is not configured.")
    user = await db.scalar(select(models.User).where(models.User.email == req.email))
    password_matches = await run_in_threadpool(
        _verify_password,
        req.password,
        user.password_hash if user else None,
    )
    if user is None or not password_matches:
        raise HTTPException(status_code=401, detail="Email or password is incorrect.")
    return _auth_response(user)


@router.get("/me")
async def get_me(
    principal: dict = Depends(get_current_principal),
    db: AsyncSession = Depends(get_db),
):
    user = await crud.ensure_user(db, principal["clerk_id"], principal.get("email"))
    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.name or "Alchemist",
        "is_admin": bool(user.is_admin),
    }
