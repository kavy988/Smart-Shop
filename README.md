# Product Search

A React + TypeScript product-discovery website with the approved pale-blue, navy and coral visual direction. Built with Vite. The catalogue and original generated photographs are illustrative.

## Run locally

Use Node 22.12+ (Node 24 recommended) and pnpm 11.25.0.

Open the `product-search` folder in VS Code. In **Terminal → New Terminal**, run:

```sh
pnpm install
pnpm dev
```

Open the Local URL printed by Vite, normally http://127.0.0.1:5173. Keep the terminal running while using the website. This is the recommended way to work on the app; source changes appear automatically.

### Using VS Code's Go Live button

Go Live uses Live Server, which cannot compile the React/TypeScript source in `src/`. Serving the source `index.html` directly produces a blank page.

This folder includes `.vscode/settings.json` to make Live Server serve the compiled `dist/` folder. Run `pnpm build`, stop any existing Live Server by clicking **Port: 5500**, then click **Go Live** again. Open http://127.0.0.1:5500. Rebuild after source changes to update this preview. Keep `dist/` if you use Go Live.

Alternatively, use Vite's built-in preview after building:

```sh
pnpm test
pnpm build
pnpm preview
```

## What works

- Product browsing by category, a working lexical BM25 search baseline, colour/material filters, sorting, and grid/list results.
- Product inspection, bookmarks stored in the current browser, responsive navigation and keyboard search (Ctrl/Cmd K).
- A comparison workspace with real keyword results and a configurable connection to your own ranking service.
- Request cancellation, timeouts, model-response validation, and explicit disconnected/error states.

The website does not contain or claim a trained neural model. It does not fabricate semantic rankings, benchmark metrics, prices, ratings or checkout. Training your model is separate from this frontend.

## Connect your Python model

Read `MODEL_INTEGRATION.md` and `public/model-api.json`. Open **Compare**, enter your `/rank` endpoint and select **Connect & run**. The service receives each query and the same candidate catalogue used by the baseline. It must return known product IDs in ranked order with finite numeric scores. Support CORS for your frontend origin. A hosted HTTPS frontend needs an HTTPS model service; use local development for an HTTP localhost endpoint.

Endpoint preferences and saved products stay in browser localStorage. They are device-specific. No API key is stored by this interface.

## Main files

- `src/App.tsx`: views, navigation, state and model connection.
- `src/components/`: search input, product cards and icons.
- `src/data/catalogue.ts`: replaceable sample products.
- `src/lib/search.ts`: BM25 baseline and the model API adapter.
- `src/styles.css`: responsive design.
- `public/images/`: generated photography and exact image-generation prompts.

The original eight visual fixtures are supplemented by a larger public prototype catalogue from DummyJSON (https://dummyjson.com/docs/products), with local product photographs. Results load 24 products at a time. None of these demo items are ESCI evaluation records; use held-out labelled queries separately for a valid ranking benchmark. Replace the sample catalogue with your project data when ready. The research dataset is available at https://github.com/amazon-science/esci-data.
