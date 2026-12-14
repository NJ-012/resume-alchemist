from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from core.config import settings

bearer_scheme = HTTPBearer(auto_error=False)
TOKEN_LIFETIME = timedelta(hours=12)


def create_access_token(user) -> str:
    if not settings.APP_SECRET_KEY:
        raise HTTPException(status_code=503, detail="Account authentication is not configured.")
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "sub": user.clerk_id,
            "email": user.email,
            "name": user.name,
            "iat": now,
            "exp": now + TOKEN_LIFETIME,
        },
        settings.APP_SECRET_KEY,
        algorithm="HS256",
    )


async def get_current_principal(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Authentication required")
    if not settings.APP_SECRET_KEY:
        raise HTTPException(status_code=503, detail="Account authentication is not configured.")

    try:
        claims = jwt.decode(
            credentials.credentials,
            settings.APP_SECRET_KEY,
            algorithms=["HS256"],
        )
        subject = claims.get("sub")
        if not isinstance(subject, str) or not subject.startswith("local:"):
            raise ValueError("Invalid account subject")
        UUID(subject.removeprefix("local:"))
    except (JWTError, ValueError) as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired session") from exc

    return {"clerk_id": subject, "email": claims.get("email")}
