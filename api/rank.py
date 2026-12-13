"""Expose the same model API on Vercel."""

import os

if os.environ.get('VERCEL'):
    os.environ.setdefault('HF_HOME', '/tmp/product-search-huggingface')
    os.environ.setdefault('TOKENIZERS_PARALLELISM', 'false')
    os.environ.setdefault('MODEL_CPU_THREADS', '1')

from backend.api import app

__all__ = ['app']
