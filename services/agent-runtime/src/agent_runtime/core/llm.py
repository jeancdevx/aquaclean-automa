import json
import logging
import re
from typing import Any

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage
from langchain_google_genai import ChatGoogleGenerativeAI

from agent_runtime.core.config import settings

logger = logging.getLogger("agent_runtime.llm")


def _extract_tokens(response: Any) -> int:
    usage = getattr(response, "usage_metadata", None) or {}
    total = usage.get("total_tokens")
    if isinstance(total, int) and total > 0:
        return total
    inp = usage.get("input_tokens", 0) or 0
    out = usage.get("output_tokens", 0) or 0
    return int(inp) + int(out)


def _build_history_messages(history: list[dict[str, Any]] | None) -> list[BaseMessage]:
    if not history:
        return []
    result: list[BaseMessage] = []
    for item in history[-8:]:
        role = item.get("role")
        content = str(item.get("content") or "").strip()
        if not content:
            continue
        if role == "assistant":
            result.append(AIMessage(content=content))
        elif role == "user":
            result.append(HumanMessage(content=content))
    return result


def invoke_gemini(
    *,
    system_prompt: str,
    user_prompt: str,
    model_name: str | None = None,
    media_urls: list[str] | None = None,
    history: list[dict[str, Any]] | None = None,
    temperature: float = 0.1,
    timeout: float = 14.0,
    max_retries: int = 0,
) -> tuple[str | None, int]:
    """Invokes Gemini via LangChain when GOOGLE_API_KEY is configured; returns (text, tokens)."""
    api_key = settings.google_api_key.strip()
    if not api_key:
        return None, 0

    chosen_model = model_name or settings.model_router_name
    candidates = [chosen_model]
    if settings.model_fallback_name and settings.model_fallback_name not in candidates:
        candidates.append(settings.model_fallback_name)

    content: Any = user_prompt
    valid_urls = [u for u in (media_urls or []) if u.startswith(("http://", "https://"))]
    if valid_urls:
        content = [{"type": "text", "text": user_prompt}] + [
            {"type": "image_url", "image_url": {"url": url}} for url in valid_urls[:3]
        ]

    messages: list[BaseMessage] = [
        SystemMessage(content=system_prompt),
        *_build_history_messages(history),
        HumanMessage(content=content),
    ]

    for candidate in candidates:
        try:
            llm = ChatGoogleGenerativeAI(
                model=candidate,
                google_api_key=api_key,
                temperature=temperature,
                transport="rest",
                timeout=timeout,
                max_retries=max_retries,
            )
            response = llm.invoke(messages)
            raw_text = response.content
            if isinstance(raw_text, list):
                text = " ".join(
                    str(part.get("text", "")) for part in raw_text if isinstance(part, dict)
                ).strip()
            else:
                text = str(raw_text).strip()
            return (text or None), _extract_tokens(response)
        except Exception as exc:
            logger.warning("Gemini fallback triggered (%s): %s", candidate, exc)

    return None, 0


def parse_json_object(raw: str | None) -> dict[str, Any] | None:
    if not raw:
        return None
    fenced = re.search(r"\{[\s\S]*\}", raw)
    candidate = fenced.group(0) if fenced else raw
    try:
        parsed = json.loads(candidate)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        return None
