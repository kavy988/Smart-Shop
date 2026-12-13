# Deploy Smart Shop on Vercel

The Vite website and original MiniLM model run from the same deployment.
`api/rank.py` exports the FastAPI application; `/api/rank` accepts POST ranking
requests and GET health checks. The five saved serving files are included in
GitHub. No HF token, training run, external model host, or browser API key is
needed.

1. Import `kavy988/Smart-Shop` in Vercel. Use the repository root and branch
   `main`. Keep the **Vite** framework preset and **Node.js 24.x**.
2. Add `VERCEL_SUPPORT_LARGE_FUNCTIONS=1` in Vercel's Environment Variables for
   Production and Preview. Keep Fluid Compute enabled (`vercel.json` also sets
   `fluid: true`). The original PyTorch dependencies need the Large Functions
   beta. New eligible projects are enrolled by default; the variable explicitly
   opts an existing eligible project in.
3. Leave `VITE_MODEL_ENDPOINT` unset. The website calls its own `/api/rank`.
   Remove an old override if it points to localhost or a static website.
4. Deploy. `vercel.json` pins the pnpm install/build commands, `app/dist` output,
   model include files, and 60-second API duration. `.python-version` selects
   Python 3.12; `requirements.txt` at the repository root lists dependencies directly and uses
   a verified Linux CPU-only PyTorch wheel. Keep this file self-contained: the
   deployed builder failed while following the previous nested include.
5. Open `https://YOUR-DEPLOYMENT/api/rank`. Expect `model_loaded: true` and
   `selected_epoch: 2`. Then test **Compare** on the website. The first model
   request can take longer while a new function instance loads the checkpoint.

The frontend waits up to 90 seconds and shows an error if the API fails. It
never substitutes keyword results under the neural label. The selected model
loads locally from the function bundle and is reused within a warm instance.

Raw ESCI files, notebook outputs, rejected experiments, `node_modules`, and the
local `environment/.venv` are excluded from the function/source upload. Dependencies are
installed on Vercel. Never delete the retained `minilm_esci_light` checkpoint.

The setup has local build, real-model API, cold-start-without-lifespan, CORS,
and browser checks. A production Vercel build/deployment still needs to be run
from the connected Vercel account; it is not claimed as already deployed.

References: [Python Functions](https://vercel.com/docs/functions/runtimes/python),
[Large Functions beta](https://vercel.com/changelog/vercel-functions-can-now-be-up-to-5-gb-in-package-size),
and [function configuration](https://vercel.com/docs/project-configuration/vercel-json#functions).
