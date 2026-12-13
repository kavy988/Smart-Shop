# Environment — libraries and settings

The environment supplies the libraries the code needs to run.

| Item | Purpose |
|---|---|
| `requirements.txt` | Production API dependencies plus local notebook, catalogue, and test tools |
| `.env.example` | A template for optional environment variable settings |
| `.env.local` | Your optional local settings, excluded from Git |
| Project-root `.venv/` | Installed Python libraries, hidden in VS Code |
| Project-root `node_modules/` | Installed JavaScript libraries, hidden in VS Code |

The installed libraries keep their existing project-root locations so the
current interpreter and package-manager commands continue to work. Their
dependency lists and settings are explained here.

```sh
.venv/bin/python -m pip install -r environment/requirements.txt
pnpm install --frozen-lockfile
```

Python's root `requirements.txt` contains only the production API libraries.
Vercel reads it directly. The file here includes that list and adds local
notebook, image-import, and test tools. Each package is declared in one place.
Node's `package.json` and pnpm lockfile remain at the project root for discovery. `package.json` lists JavaScript libraries
and commands. `pnpm-lock.yaml` records resolved library versions.

Vite reads local environment files from this folder. For a custom API URL,
copy `.env.example` to `.env.local` and set `VITE_MODEL_ENDPOINT` there.
Deployment settings are entered in Vercel's Environment Variables screen.
