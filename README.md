# Product Search

A React product-search website with a BM25 keyword baseline, a fine-tuned
MiniLM Transformer, and a FastAPI ranking service. The demo catalogue contains
192 products across watches, audio, home, tech, accessories, fashion, beauty,
sports, and groceries.

## Measured results

The completed notebook sampled 600 complete US ESCI training queries:
480 queries / 9,386 pairs for training and 120 queries / 2,365 pairs for
validation. Final evaluation used 100 separate official test queries / 2,025
pairs. Query IDs do not overlap across these sets.

| Method | Validation nDCG@10 | Test nDCG@10 |
|---|---:|---:|
| BM25 | 0.6388 | 0.6852 |
| Selected Transformer | 0.7013 | 0.7439 |

These are **sampled reranking results**, not full ESCI benchmark scores or
accuracy percentages. Both methods rank the same supplied candidates per query.
Epoch 2 was selected using validation nDCG. The website's demo catalogue is
separate from ESCI and has no benchmark labels.

## Run locally

Use Python 3.12 and Node 24 with pnpm 11.25.0. From `product-search/`, reuse the
existing `.venv`, or create one with `python3.12 -m venv .venv`:

```sh
.venv/bin/python -m pip install -r requirements.txt
pnpm install --frozen-lockfile
pnpm build
.venv/bin/python -m uvicorn Model.api:app --host 127.0.0.1 --port 8000
```

Open **http://127.0.0.1:8000**. The API serves the built website and the
`/api/rank` endpoint from one origin. The original trained checkpoint in
`Model/saved_models/minilm_esci_light/` is included in GitHub.

For frontend development, keep the API running on port 8000 and use `pnpm dev`
in another terminal. Both Vite on port 5173 and VS Code Live Server on port
5500 connect to the local API automatically. Saved ranking URLs pointing to
the static server are corrected when the page loads. The **Compare → Your model
connection** panel supports a custom URL.

## Folder guide

| Folder or file | What it contains | Keep? |
|---|---|---|
| `Model/01_product_search.ipynb` | Your completed learning notebook, Steps 1–6 | Yes |
| `Model/saved_models/minilm_esci_light/` | Trained weights and tokenizer | Yes — avoids retraining |
| `Model/data/` | Cached ESCI datasets used by the notebook | Yes — avoids downloading again |
| `Model/results/minilm_esci_light/` | Measured results, plots, and predictions | Yes |
| `Model/*.py`, `api/rank.py` | Python ranking API, heat checks, and Vercel entrypoint | Yes |
| `src/`, `public/` | Website code, catalogue, and images | Yes |
| `tests/` | Website and Python API checks | Yes |
| `scripts/`, `data/` | Catalogue import script and its source records | Yes |
| `docs/` | API connection instructions | Yes |
| `requirements.txt` | The single Python dependency list | Yes |
| `package.json`, `pnpm-lock.yaml` | Website dependency list and exact dependency versions | Yes |
| `node_modules/` | Installed website libraries | Hidden in VS Code; keep installed |
| `.venv/` | Installed Python libraries | Hidden in VS Code; keep installed |
| `dist/` | Built website served by the API | Hidden in VS Code; recreated by `pnpm build` |

`requirements.txt` handles Python. `package.json` handles JavaScript; they serve
different languages and remain separate. Generated folders are hidden in VS
Code to keep Explorer readable. The libraries are still installed and working.

## Validation

```sh
pnpm test
pnpm build
.venv/bin/python -m pytest tests/test_model_api.py -q
```

The API tests use the real saved model and check IDs, score ordering, invalid
requests, CORS, and the thermal stop. Desktop/mobile browser checks verify the
website calls the model and renders its results.

Local API inference defaults to CPU with two threads. Notebook training uses
two epochs, 128-token inputs, a small query sample, and brief batch pauses.
Serious or critical macOS thermal pressure stops training or inference; this
pressure reading is not an exact temperature in Celsius.

## Deployment

[Vercel setup](docs/vercel.md) gives the project settings and verification
steps. The Vite build calls `/api/rank` on the same Vercel domain.

The Dockerfile also builds the website and serves it with the selected model:

```sh
docker build -t product-search .
docker run --rm -p 8000:8000 product-search
```

The container uses CPU inference and supports the hosting platform's `PORT`.

## Sources

[Amazon ESCI](https://github.com/amazon-science/esci-data),
[MiniLM ranking checkpoint](https://huggingface.co/cross-encoder/ms-marco-MiniLM-L6-v2),
and [DummyJSON prototype catalogue](https://dummyjson.com/docs/products).
Original illustrative products and local photographs remain in the website.
This is a search demonstration, with no checkout or invented benchmark scores.

[Model notes](Model/README.md) record why the original checkpoint was selected.

The home page and comparison page each provide one search field. **Compare
search** in the header opens the comparison page, and the home search sends a
query directly to both ranking methods. Category tabs browse the catalogue.
The importer can refresh the product records and local photographs with
`python3 scripts/import-catalogue.py`. Source attribution is stored in
`data/catalogue-source.json`.
