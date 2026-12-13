# Deploy Smart Shop on Vercel

The Vite website and original MiniLM model run from the same deployment.
`api/rank.py` exports the FastAPI application; `/api/rank` accepts POST ranking
requests and GET health checks. The five saved serving files are included in
GitHub. No HF token, training run, external model host, or browser API key is
needed.

1. Import `kavy988/Smart-Shop` in Vercel. Use the repository root and branch
   `main`. Keep the **Vite** framework preset and **Node.js 24.x**.
2. Add `VERCEL_SUPPORT_LARGE_FUNCTIONS=1` in Vercel's Environment Variables for
   Production and Preview, then save and redeploy. In the dashboard, open this
   project → Environment Variables → Add, enter the key and value separately,
   and select Production and Preview. Keep Fluid Compute and Active CPU enabled
   (`vercel.json` also sets `fluid: true`). The original PyTorch dependencies need the Large Functions
   beta. New eligible projects are enrolled by default; the variable explicitly
   opts an existing eligible project in.
3. Leave `VITE_MODEL_ENDPOINT` unset. The website calls its own `/api/rank`.
   Remove an old override if it points to localhost or a static website.
4. Deploy. `vercel.json` pins the pnpm install/build commands, `app/dist` output,
   model include files, and 60-second API duration. `.python-version` selects
   Python 3.12; `requirements.txt` at the repository root lists dependencies directly and uses
   a verified Linux CPU-only PyTorch wheel. Keep this file self-contained: the
   deployed builder failed while following the previous nested include. The
   root list contains only serving dependencies; notebook, data preparation,
   catalogue import, and test libraries are installed locally from
   `environment/requirements.txt`.
5. Open the public production domain shown under **Domains** (currently
   `https://smartshopnlpai.vercel.app`), rather than the protected `-git-main-`
   branch URL. Check `/api/rank` for `model_loaded: true` and `selected_epoch: 2`,
   then run an actual **Compare** search. A successful health check alone does
   not verify ranking requests. The first search can take longer while a new
   function instance loads the checkpoint.

The frontend waits up to 90 seconds and shows an error if the API fails. It
never substitutes keyword results under the neural label. The selected model
loads locally from the function bundle and is reused within a warm instance.

Raw ESCI files, notebook outputs, rejected experiments, `node_modules`, and the
local `environment/.venv` are excluded from the function/source upload. Dependencies are
installed on Vercel. Never delete the retained `minilm_esci_light` checkpoint.

The setup has local build, real-model API, cold-start-without-lifespan, CORS,
and browser checks. Verify each deployed revision with an actual **Compare**
search on the public production domain before marking it ready.

References: [Python Functions](https://vercel.com/docs/functions/runtimes/python),
[Large Functions beta](https://vercel.com/changelog/vercel-functions-can-now-be-up-to-5-gb-in-package-size),
and [function configuration](https://vercel.com/docs/project-configuration/vercel-json#functions).

## If the build reports LAMBDA_SIZE_EXCEEDED

A 500 MB maximum in the error means this build is still using the standard
Python function limit. The original PyTorch runtime and model can exceed that
limit even with development tools removed. Enable
`VERCEL_SUPPORT_LARGE_FUNCTIONS` with value `1` for the deployment environment,
keep Fluid Compute and Active CPU enabled, and deploy again. Eligible Large
Functions support up to 5 GB. This opt-in must be set in the Vercel dashboard;
a runtime variable added inside Python runs too late to change build limits.

Check the clone URL at the top of the build log. Importing through Vercel
created `kavy988/smart_shop_nlp_ai`, which is a separate copy of
`kavy988/Smart-Shop`. Updates must reach the repository connected to the Vercel
project. Deleting failed deployments does not change dependency size or
repository contents.

## If AI search reports 401 or 403

Generated deployment and branch URLs can require Vercel sign-in even when the
production domain is public. Use the public production domain for visitors.
The website includes the existing login cookie when calling its own API; it
does not send cookies to a separately hosted model endpoint. Authenticate to
a protected deployment before using it. An access error is not a model-training
or CORS failure.

## Keep the original GitHub repository connected

In this existing project's **Settings → Git**, disconnect the import copy and
connect `kavy988/Smart-Shop`. If it is absent, choose **Adjust GitHub App
Permissions**. On GitHub's [Installed GitHub Apps](https://github.com/settings/installations)
page, choose **Configure** beside Vercel, add `Smart-Shop` under **Repository
access → Only select repositories**, save, and refresh the Vercel repository list. Keep branch `main` and the current environment
variables. Future changes should be pushed only to `Smart-Shop`.
