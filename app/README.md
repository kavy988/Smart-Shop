# App — the website

This folder contains the part visitors see and use in their browser.

| Item | Purpose |
|---|---|
| `src/` | React pages, buttons, search behaviour, styles, and product records |
| `public/` | Product photographs and files served at fixed URLs |
| `index.html` | The HTML page that starts the React app |
| `vite.config.ts` | Website development and build settings |
| `tsconfig.json` | TypeScript checks |
| `catalogue/` | Product import script and its source attribution |
| `dist/` | Generated website build, hidden in VS Code |

From the project root, run `pnpm dev` to develop the website or `pnpm build`
to build it. The home search sends queries to the ranking API in `backend/`.
Run `python3 app/catalogue/import_catalogue.py` from the project root to refresh
the demo catalogue and its local product photos.
