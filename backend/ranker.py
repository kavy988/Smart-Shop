"""Load the selected checkpoint once and score supplied query/product pairs."""

from html.parser import HTMLParser
import json
import math
from pathlib import Path
import re
from threading import Lock

import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

from .thermal import check_laptop_heat


class _TextParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)


def clean_text(text):
    parser = _TextParser()
    parser.feed(text)
    parser.close()
    return re.sub(r'\s+', ' ', ' '.join(parser.parts)).strip()


class ProductRanker:
    def __init__(self, model_dir: Path, device='cpu', batch_size=8, cpu_threads=2):
        self.model_dir = model_dir.resolve()
        metadata_path = self.model_dir / 'training_metadata.json'
        if not metadata_path.is_file():
            raise RuntimeError('Saved checkpoint not found. Complete Step 4 of the notebook first.')
        self.metadata = json.loads(metadata_path.read_text())
        self.max_length = int(self.metadata['max_length'])
        self.device = torch.device(device)
        self.batch_size = batch_size
        torch.set_num_threads(cpu_threads)
        self.tokenizer = AutoTokenizer.from_pretrained(self.model_dir, local_files_only=True)
        self.model = AutoModelForSequenceClassification.from_pretrained(
            self.model_dir, local_files_only=True
        ).to(self.device).eval()
        if self.model.config.num_labels != 1:
            raise RuntimeError('The ranking checkpoint must return one score per pair.')
        self._lock = Lock()

    def rank(self, query, candidates, top_k):
        if not candidates:
            return []
        query = re.sub(r'\s+', ' ', query).strip()
        texts = [clean_text(item['title'] + ' ' + item['description']) for item in candidates]
        scores = []
        with self._lock, torch.inference_mode():
            for start in range(0, len(candidates), self.batch_size):
                check_laptop_heat()
                products = texts[start:start + self.batch_size]
                inputs = self.tokenizer(
                    [query] * len(products), products,
                    padding=True, truncation=True,
                    max_length=self.max_length, return_tensors='pt',
                )
                inputs = {key: value.to(self.device) for key, value in inputs.items()}
                scores.extend(self.model(**inputs).logits.squeeze(-1).cpu().tolist())
        if len(scores) != len(candidates) or not all(math.isfinite(value) for value in scores):
            raise RuntimeError('The model returned invalid ranking scores.')
        order = sorted(range(len(candidates)), key=lambda index: scores[index], reverse=True)
        return [{'id': candidates[index]['id'], 'score': scores[index]} for index in order[:top_k]]

