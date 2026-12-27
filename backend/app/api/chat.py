import os
from typing import Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, constr, validator

from app.core.auth import verify_firebase_app_check, verify_firebase_token
from app.core.logger import get_logger
from app.core.rate_limit import enforce_rate_limit


router = APIRouter()
logger = get_logger()

ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages"
ANTHROPIC_MODEL = os.getenv("ANTHROPIC_MODEL", "claude-sonnet-4-20250514")
ANTHROPIC_VERSION = "2023-06-01"
MAX_MESSAGE_LENGTH = 2000
MAX_HISTORY_MESSAGES = 6

ShortText = constr(strip_whitespace=True, min_length=1, max_length=MAX_MESSAGE_LENGTH)


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: ShortText


class ChatRequest(BaseModel):
    message: ShortText
    history: list[ChatMessage] = Field(default_factory=list)

    @validator("history")
    def limit_history(cls, history):
        if len(history) > MAX_HISTORY_MESSAGES:
            raise ValueError("Only the six most recent chat messages can be sent.")
        return history


SYSTEM_PROMPT = """You are the Forensiq assistant. Help users understand the Forensiq video-to-3D reconstruction project and its interface.

Forensiq supports video upload, frame extraction, COLMAP camera registration and scene reconstruction, Gaussian Splatting, Depth Anything depth output, object detection, trajectories, and timeline review.

Be accurate about the distinction between generated visualizations and verified measurements. Do not claim millimetre accuracy, courtroom admissibility, or guaranteed forensic reliability. Keep answers direct and practical. If a feature or result is not confirmed by the application, say so.
"""


@router.post("")
async def chat(
    request: ChatRequest,
    uid: str = Depends(verify_firebase_token),
    _app_check: bool = Depends(verify_firebase_app_check),
):
    enforce_rate_limit(uid, "assistant-chat", maximum=20, window_seconds=60)

    api_key = os.getenv("ANTHROPIC_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="The AI assistant is not configured on the server.",
        )

    messages = [
        {"role": item.role, "content": item.content}
        for item in request.history[-MAX_HISTORY_MESSAGES:]
    ]
    if not messages or messages[-1]["role"] != "user" or messages[-1]["content"] != request.message:
        messages.append({"role": "user", "content": request.message})

    payload = {
        "model": ANTHROPIC_MODEL,
        "max_tokens": 400,
        "system": SYSTEM_PROMPT,
        "messages": messages,
    }
    headers = {
        "x-api-key": api_key,
        "anthropic-version": ANTHROPIC_VERSION,
        "content-type": "application/json",
    }

    try:
        timeout = httpx.Timeout(20.0, connect=5.0)
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(
                ANTHROPIC_API_URL,
                headers=headers,
                json=payload,
            )

        if response.status_code == 429:
            raise HTTPException(
                status_code=429,
                detail="The AI assistant is busy. Wait a moment and try again.",
                headers={"Retry-After": response.headers.get("retry-after", "5")},
            )

        if response.status_code >= 500:
            logger.error(
                "Anthropic service returned HTTP {} for user {}",
                response.status_code,
                uid,
            )
            raise HTTPException(
                status_code=502,
                detail="The AI assistant is temporarily unavailable.",
            )

        if response.status_code >= 400:
            logger.error(
                "Anthropic request was rejected with HTTP {} for user {}",
                response.status_code,
                uid,
            )
            raise HTTPException(
                status_code=502,
                detail="The AI assistant could not complete that request.",
            )

        result = response.json()
        text_blocks = [
            block.get("text", "")
            for block in result.get("content", [])
            if block.get("type") == "text" and isinstance(block.get("text"), str)
        ]
        answer = "\n".join(text_blocks).strip()

        if not answer:
            logger.error("Anthropic returned no text content for user {}", uid)
            raise HTTPException(
                status_code=502,
                detail="The AI assistant returned an empty response. Try again.",
            )

        return {"reply": answer}
    except HTTPException:
        raise
    except httpx.TimeoutException as error:
        logger.warning("Anthropic request timed out for user {}", uid)
        raise HTTPException(
            status_code=504,
            detail="The AI assistant took too long to respond. Try again.",
        ) from error
    except httpx.HTTPError as error:
        logger.exception("Anthropic network request failed for user {}", uid)
        raise HTTPException(
            status_code=502,
            detail="The AI assistant is temporarily unavailable.",
        ) from error
    except Exception as error:
        logger.exception("Unexpected chatbot failure for user {}", uid)
        raise HTTPException(
            status_code=500,
            detail="The AI assistant could not complete that request.",
        ) from error
