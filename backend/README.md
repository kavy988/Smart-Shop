# Python model integration

The project now includes `backend/api.py`, which loads the selected checkpoint.
Run `.venv/bin/python -m uvicorn backend.api:app --host 127.0.0.1 --port 8000`
from `product-search/`. The built website and model are served together at that
URL. `/health` or `GET /api/rank` reports readiness. Local inference defaults to CPU with two
threads; serious macOS thermal pressure returns HTTP 503.

The API accepts at most 2,000 candidates and returns up to `top_k` known IDs.
It never replaces a model failure with keyword results. See the notebook and
`app/public/evaluation.json` for the measured, sampled ESCI results.

## Request

`POST /api/rank` with `Content-Type: application/json`:

```json
{
  "query": "minimal black watch",
  "top_k": 8,
  "candidates": [
    {
      "id": "watch-noir",
      "title": "The Everyday Watch",
      "description": "A minimal black analog watch with a clean round dial and a woven metal strap.",
      "category": "Watches",
      "color": "Black",
      "material": "Stainless steel"
    }
  ]
}
```

The real request includes all current catalogue candidates. A typical cross-encoder can score each `(query, title + description)` pair, then return the best candidates in descending relevance order. The baseline receives this same catalogue. Do not hardcode the example ID or scores.

## Response

```json
{
  "results": [
    { "id": "watch-noir", "score": 0.92 }
  ]
}
```

The frontend preserves response order. Every ID must come from the supplied candidates, with no duplicates. Every score must be a finite JSON number. Optional `relevance` may be a string, but the product cards do not assume it is a calibrated confidence. An empty `results` array is valid.

Malformed responses, unknown IDs and non-success HTTP statuses produce an explicit error. The frontend never replaces a failed neural response with keyword results under the neural label. Requests time out after 90 seconds and are aborted when the query/view changes.

## CORS and hosting

For local development, permit the frontend origin printed by Vite, typically `http://127.0.0.1:5173` or VS Code Live Server at `http://127.0.0.1:5500`. Permit POST and OPTIONS, and the Content-Type header. For the deployed website, permit its exact HTTPS origin and expose the model endpoint over HTTPS. The browser does not send cookies or secrets to the ranking service.

Use the website's **Compare → Your model connection** panel to set the complete endpoint URL, including `/rank`. This preference is stored in that browser. Use a public client-safe endpoint; keep service credentials on the service, never in frontend code or the URL.

## Catalogue versus evaluation

The frontend combines original design fixtures with imported DummyJSON prototype products and their photographs. These demo records are not a substitute for held-out ESCI evaluation data. Train and evaluate the model in Python using proper query-level splits. Import evaluation artefacts only after they have been measured; the website currently displays no invented nDCG or accuracy values.

Vercel serves `api/rank.py` at `/api/rank`. The `/rank` alias remains available.
See [Vercel setup](../deployment/vercel/README.md) for the model bundle settings.
