"""Per-request progress callback, propagated to the SSE worker thread."""
from contextvars import ContextVar
CALLBACK=ContextVar('progress_callback',default=None)

def emit(event,data):
    callback=CALLBACK.get()
    if callback:callback(event,data)
