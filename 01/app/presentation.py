"""Lightweight local presentation server with the same authenticated business APIs."""
from pathlib import Path
from fastapi.staticfiles import StaticFiles
from app.local_demo import DemoRetriever, answer, rewrite, extract
from app.main import create_app

ROOT = Path(__file__).resolve().parents[1]
app = create_app(DemoRetriever, answer, rewrite, store_path=ROOT/'data'/'presentation'/'history.sqlite',
                 repair_extractor=extract, local_demo=True)
app.mount('/', StaticFiles(directory=ROOT/'frontend'/'dist',html=True), name='student-ui')
