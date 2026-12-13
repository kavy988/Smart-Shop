# Deployment — running the project on a server

| Folder | Purpose |
|---|---|
| `vercel/` | Vercel setup and verification instructions |
| `docker/` | Container build instructions and files excluded from that build |

Docker packages the website build, Python API, trained model, and required
libraries into an image. Running that image creates a container with the
project's runtime environment. The backend API handles communication between
the website and the model.

From the project root, build and run the container with:

```sh
docker build -f deployment/docker/Dockerfile -t smart-shop .
docker run --rm -p 8000:8000 smart-shop
```

The Docker build uses `docker/Dockerfile.dockerignore` to omit local libraries,
raw datasets, and generated results from its build context.

Vercel discovers `vercel.json`, `.vercelignore`, `.python-version`, and the
small `api/rank.py` entrypoint at the project root. Its entrypoint imports the
shared implementation from `backend/api.py`. Those discovery files stay at
their expected paths and appear under **Project settings** in the workspace.

See [Vercel deployment](vercel/README.md) for the current setup.
