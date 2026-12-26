"""Bound local HTTP request rates with a fixed memory footprint."""

from collections import OrderedDict
from collections.abc import Awaitable, Callable
from time import monotonic

from fastapi import Request, Response
from fastapi.responses import JSONResponse

_buckets: OrderedDict[str, tuple[float, int]] = OrderedDict()


async def local_headers(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    key = request.client.host if request.client else "local"
    now = monotonic()
    start, count = _buckets.get(key, (now, 0))
    if now - start >= 60:
        start, count = now, 0
    _buckets[key] = (start, count + 1)
    _buckets.move_to_end(key)
    if len(_buckets) > 4096:
        _buckets.popitem(last=False)
    if count >= 600:
        return JSONResponse(
            {"detail": "Request limit reached"},
            status_code=429,
            headers={"Retry-After": str(max(1, int(60 - now + start)))},
        )
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response
