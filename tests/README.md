# Tests — checks that the app works

`web/` checks the website's product search and API connection settings.
`python/` checks real model ranking, request validation, local browser access,
and the thermal stop.

Run these from the project root:

```sh
pnpm test
.venv/bin/python -m pytest tests/python -q
```
