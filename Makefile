UV = uv run --project backend
.PHONY: setup pipeline lint test api web dev db-up db-migrate eval-er build clean
setup:
	uv sync --locked --project backend --python 3.12
	pnpm --dir apps/web install --frozen-lockfile
pipeline:
	pwsh -NoProfile -File tools/fetch.ps1
	$(UV) bondtrail parse
	$(UV) python tools/evaluate.py
	$(UV) alembic upgrade head
	$(UV) bondtrail load
	$(UV) python tools/quality.py
lint:
	$(UV) ruff check backend tools
	$(UV) mypy --strict backend/src
test:
	$(UV) pytest backend/tests
api:
	$(UV) uvicorn bondtrail.api:app --host 127.0.0.1 --port 8765
web:
	pnpm --dir apps/web dev --hostname 127.0.0.1
dev:
	pwsh -NoProfile -File Start-BondTrail.ps1
db-up:
	docker compose up -d db
db-migrate:
	$(UV) alembic upgrade head
eval-er:
	$(UV) python tools/evaluate.py
build:
	pnpm --dir apps/web build
clean:
	$(UV) python -c "from pathlib import Path; import shutil; [shutil.rmtree(p) for p in map(Path,['.pytest_cache','.ruff_cache','.mypy_cache','apps/web/.next']) if p.is_dir()]"
