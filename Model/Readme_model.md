# Model experiment

The notebook is complete and was executed with real ESCI data. Its saved
outputs include two training epochs, validation, final test evaluation, plots,
and new-query examples.

## Settings

- `cross-encoder/ms-marco-MiniLM-L6-v2`: six Transformer layers,
  22,713,601 trainable parameters, one raw ranking score.
- All pretrained weights are fine-tuned using graded targets:
  E=1, S=0.1, C=0.01, I=0.
- BCEWithLogitsLoss, AdamW, learning rate 0.00002, weight decay 0.01.
- Two epochs, batch size 8, combined input length 128 tokens, seed 42.
- 600 complete development queries, split into 480 training and 120 validation
  queries; final test is 100 separate official test queries.
- Brief 0.05-second batch pauses reduce sustained laptop load. Serious or
  critical macOS thermal pressure stops the run. No Celsius reading is claimed.

The selected checkpoint is epoch 2. Selection uses validation nDCG@10 because
product ordering is the objective. Validation BCE loss and nDCG can move in
different directions; the notebook records both.

| Method | Validation nDCG@10 | Test nDCG@10 |
|---|---:|---:|
| BM25 | 0.6388 | 0.6852 |
| Transformer | 0.7013 | 0.7439 |

These are sampled results, not a full ESCI benchmark. BM25 and the Transformer
rank the supplied products per query. This does not measure retrieval over the
entire Amazon catalogue. Website products are a separate unlabelled demo.

## Read or rerun

Open `01_product_search.ipynb` using the project `.venv` kernel. All executed
outputs are saved; reading them does not require rerunning training. The
notebook caches the official Parquet files; product data is about 1.1 GB.

Running from the top starts training at 4.7. Step 4.8 restores the selected
checkpoint, Step 5 evaluates and plots, and Step 6 performs predictions. To try
a new query, edit `CUSTOM_QUERY` in Step 6 without retraining.

For later tuning, use a new `RUN_NAME` and compare validation scores. Keep test
results out of hyperparameter selection and preserve complete query groups.

## Serve

From `product-search/`:

```sh
.venv/bin/python -m uvicorn Model.api:app --host 127.0.0.1 --port 8000
```

`GET /health` reports readiness. `POST /rank` accepts a query and candidate
products and returns their IDs with finite scores in descending order. The
checkpoint loads once, locally, with no new weight download. Scores are raw
ranking values, not calibrated confidence percentages.
