import json
from functools import lru_cache
from urllib.error import URLError
from urllib.request import urlopen

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from core.config import settings

bearer_scheme = HTTPBearer(auto_error=False)


@lru_cache(maxsize=1)
def _load_jwks() -> dict:
    if not settings.CLERK_JWKS_URL:
        raise HTTPException(status_code=503, detail="Clerk JWKS URL is not configured")
    try:
        with urlopen(settings.CLERK_JWKS_URL, timeout=5) as response:
            return json.loads(response.read())
    except (URLError, TimeoutError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=503, detail="Unable to load Clerk signing keys") from exc


async def get_current_principal(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Authentication required")
    if not settings.CLERK_ISSUER:
        raise HTTPException(status_code=503, detail="Clerk issuer is not configured")

    try:
        header = jwt.get_unverified_header(credentials.credentials)
        jwks = _load_jwks()
        key = next(item for item in jwks.get("keys", []) if item.get("kid") == header.get("kid"))
        claims = jwt.decode(
            credentials.credentials,
            key,
            algorithms=["RS256"],
            issuer=settings.CLERK_ISSUER,
            options={"verify_aud": False},
        )
    except (JWTError, StopIteration, KeyError) as exc:
        raise HTTPException(status_code=401, detail="Invalid authentication token") from exc

    subject = claims.get("sub")
    if not isinstance(subject, str) or not subject:
        raise HTTPException(status_code=401, detail="Invalid authentication subject")
    return {"clerk_id": subject, "email": claims.get("email")}
