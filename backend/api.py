"""Serve the saved model and the built website from one origin."""

from contextlib import asynccontextmanager
import os
from pathlib import Path
from threading import Lock

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, FiniteFloat, field_validator

from .ranker import ProductRanker
from .thermal import ThermalLimitError


PROJECT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_MODEL_DIR = PROJECT_DIR / 'Model' / 'saved_models' / 'minilm_esci_light'
_model_load_lock = Lock()


class Candidate(BaseModel):
    id: str = Field(min_length=1, max_length=200)
    title: str = Field(min_length=1, max_length=1000)
    description: str = Field(default='', max_length=20000)
    category: str = Field(default='', max_length=200)
    color: str = Field(default='', max_length=200)
    material: str = Field(default='', max_length=200)


class RankRequest(BaseModel):
    query: str = Field(min_length=1, max_length=1000)
    top_k: int = Field(default=8, ge=1, le=2000)
    candidates: list[Candidate] = Field(max_length=2000)

    @field_validator('query')
    @classmethod
    def nonblank_query(cls, value):
        if not value.strip():
            raise ValueError('Enter a non-empty query.')
        return value.strip()


class RankedItem(BaseModel):
    id: str
    score: FiniteFloat


class RankResponse(BaseModel):
    results: list[RankedItem]


def load_ranker(app):
    # Also works on serverless adapters that do not run ASGI lifespan hooks.
    with _model_load_lock:
        if not hasattr(app.state, 'ranker'):
            app.state.ranker = ProductRanker(
                Path(os.environ.get('MODEL_DIR', str(DEFAULT_MODEL_DIR))),
                device=os.environ.get('MODEL_DEVICE', 'cpu'),
                cpu_threads=int(os.environ.get('MODEL_CPU_THREADS', '2')),
            )
    return app.state.ranker


@asynccontextmanager
async def lifespan(app: FastAPI):
    load_ranker(app)
    yield

app = FastAPI(title='Product Search ranking service', lifespan=lifespan)
app.add_middleware(GZipMiddleware, minimum_size=1000, compresslevel=6)
origins = os.environ.get(
    'ALLOWED_ORIGINS',
    'http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4173,http://localhost:4173,http://127.0.0.1:5500,http://localhost:5500',
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in origins.split(',') if origin.strip()],
    allow_credentials=False,
    allow_methods=['GET', 'POST', 'OPTIONS'],
    allow_headers=['Content-Type'],
)


@app.get('/health')
@app.get('/api/rank')
def health(request: Request):
    return {'status': 'ok', 'model_loaded': True, 'selected_epoch': load_ranker(request.app).metadata['best_epoch']}


@app.post('/rank', response_model=RankResponse)
@app.post('/api/rank', response_model=RankResponse)
def rank(payload: RankRequest, request: Request):
    candidates = [item.model_dump() for item in payload.candidates]
    if len({item['id'] for item in candidates}) != len(candidates):
        raise HTTPException(status_code=422, detail='Candidate IDs must be unique.')
    try:
        results = load_ranker(request.app).rank(payload.query, candidates, payload.top_k)
    except ThermalLimitError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    return {'results': results}


# Production uses one server: API routes above, Vite build below.
if not os.environ.get('VERCEL'):
    app.mount('/', StaticFiles(directory=PROJECT_DIR / 'app' / 'dist', html=True, check_dir=False), name='website')

