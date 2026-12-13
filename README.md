# Product Search

A React product-search website with a BM25 keyword baseline, a fine-tuned
MiniLM Transformer, and a FastAPI ranking service. The demo catalogue contains
2,000 products across 14 categories: watches, audio, home, tech, accessories,
fashion, beauty, sports, groceries, appliances, music, toys, pets, and outdoor.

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
.venv/bin/python -m pip install -r environment/requirements.txt
pnpm install --frozen-lockfile
pnpm build
.venv/bin/python -m uvicorn backend.api:app --host 127.0.0.1 --port 8000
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

Open `SmartShop.code-workspace` in VS Code to see the project grouped by role.

| Group | What it contains |
|---|---|
| `app/` | Website code, styles, product images, and catalogue import tools |
| `backend/` | The Python API that loads the model and returns product rankings |
| `Model/` | Your notebook, trained weights, datasets, and measured results |
| `environment/` | Dependency lists, optional environment settings, and library explanations |
| `deployment/` | Docker files and Vercel deployment instructions |
| `tests/` | Website and Python checks |
| Project settings | Root files that Git, package managers, and Vercel discover automatically |

Each main folder has a short README explaining its files. Installed libraries
and generated builds are hidden in VS Code. `.venv` and `node_modules` keep
their existing project-root locations for the current development tools.

The root `requirements.txt` lists production API libraries directly for Vercel.
`environment/requirements.txt` includes that list and adds notebook, catalogue,
and test tools for local work. `package.json` and the pnpm files
configure the JavaScript environment. `vercel.json`, `.vercelignore`, and
`.python-version` configure Vercel. `.gitignore` tells Git which generated or
local files to omit from commits.

## Validation

```sh
pnpm test
pnpm build
.venv/bin/python -m pytest tests/python/test_model_api.py -q
```

The API tests use the real saved model and check IDs, score ordering, invalid
requests, CORS, and the thermal stop. Desktop/mobile browser checks verify the
website calls the model and renders its results.

Local API inference defaults to CPU with two threads. Notebook training uses
two epochs, 128-token inputs, a small query sample, and brief batch pauses.
Serious or critical macOS thermal pressure stops training or inference; this
pressure reading is not an exact temperature in Celsius.

## Deployment

[Vercel setup](deployment/vercel/README.md) gives the project settings and verification
steps. The Vite build calls `/api/rank` on the same Vercel domain.

The Dockerfile in `deployment/docker/` also builds the website and serves it with the selected model:

```sh
docker build -f deployment/docker/Dockerfile -t product-search .
docker run --rm -p 8000:8000 product-search
```

The container uses CPU inference and supports the hosting platform's `PORT`.

## Sources

[Amazon ESCI](https://github.com/amazon-science/esci-data),
[MiniLM ranking checkpoint](https://huggingface.co/cross-encoder/ms-marco-MiniLM-L6-v2),
[DummyJSON prototype catalogue](https://dummyjson.com/docs/products),
and the [Best Buy Open Data Set](https://github.com/BestBuyAPIs/open-data-set) (CC0-1.0).
The additional historical product records are a search demonstration, not a live
retail inventory. Original illustrative products remain in the website.
This is a search demonstration, with no checkout or invented benchmark scores.

[Model notes](Model/README.md) record why the original checkpoint was selected.

The home page and comparison page each provide one search field. **Compare
search** in the header opens the comparison page, and the home search sends a
query directly to both ranking methods. Category tabs browse the catalogue.
The importer can refresh the product records and local photographs with
`python3 app/catalogue/import_catalogue.py`. Source attribution is stored in
`app/catalogue/source.json`.

All product photos are WebP thumbnails at most 400 × 400 pixels and 45 KB.
The decorative hero photo is a separate, compressed 1280-pixel banner. Images
load lazily on product cards. `app/catalogue/additional-products.json` stores
1,808 curated source records; `source.json` records each photograph’s source,
size, and hash. Refreshing the importer preserves these additions.

The API accepts up to 2,000 candidates per request. By default the website
uses BM25 to shortlist up to 64 matches and MiniLM to rank them. This can miss
semantic matches outside the shortlist. For an independent comparison select
**Rank all**. Searches with no keyword hits or at most 64 eligible products
score the entire eligible pool. The page caches up to 20 successful rankings
for five minutes, keyed by endpoint, query and candidate IDs.

## Catalogue storage and loading

The catalogue has 2,000 products across 14 categories, including 83 watches.
All 2,000 product photos plus the banner use 16,513,692 bytes (16.5 MB).
Photos are local files grouped by category, not remote image embeds.

A local Chrome cold-load check at 1440px transferred 431,963 bytes (about
432 KB) for the homepage, including code, fonts, and visible images, and
requested nine photos. Other photos load while browsing. A warm single-thread
local API ranked all 2,000 candidates in about 5.9 seconds. These are local
measurements; hosted network and model timings can differ.
