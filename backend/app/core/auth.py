import os

from fastapi import Header, HTTPException
from firebase_admin import app_check, auth


APP_CHECK_REQUIRED = os.getenv("APP_CHECK_REQUIRED", "false").strip().lower() in {
    "1",
    "true",
    "yes",
    "on",
}


def verify_firebase_token(
    authorization: str | None = Header(default=None, alias="Authorization"),
) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="A valid Firebase sign-in is required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = authorization[7:].strip()
    if not token:
        raise HTTPException(
            status_code=401,
            detail="A valid Firebase sign-in is required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        decoded = auth.verify_id_token(token, check_revoked=True)
    except Exception as error:
        raise HTTPException(
            status_code=401,
            detail="Your session is invalid or has expired. Sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error

    uid = decoded.get("uid")
    if not isinstance(uid, str) or not uid:
        raise HTTPException(
            status_code=401,
            detail="Your session is invalid. Sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return uid


def verify_firebase_app_check(
    x_firebase_appcheck: str | None = Header(
        default=None,
        alias="X-Firebase-AppCheck",
    ),
) -> bool:
    if not APP_CHECK_REQUIRED:
        return True

    if not x_firebase_appcheck:
        raise HTTPException(
            status_code=401,
            detail="This request could not be verified. Reload the app and try again.",
        )

    try:
        app_check.verify_token(x_firebase_appcheck)
    except Exception as error:
        raise HTTPException(
            status_code=401,
            detail="This request could not be verified. Reload the app and try again.",
        ) from error

    return True
