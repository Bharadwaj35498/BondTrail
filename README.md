# BondTrail

**Explore Indian electoral bonds and public procurement awards from the original records.** BondTrail is a local research application for comparing company timelines, inspecting published award evidence and building an investigation with citations.

![BondTrail search and archive coverage](docs/screenshots/home.png)

## Try an investigation

1. Search for **Bharti Airtel**. Open the timeline to compare bond purchases with linked Himachal Pradesh awards. Select an event to inspect its evidence.
2. Open **Procurement** and choose **Maharashtra**. Filter by date, buyer or supplier, then open an award to see the tender ID and the source rows.
3. Save records to an investigation, add notes and export the folder as CSV. Investigations and saved searches stay in browser storage on the current origin. Export before clearing browser data.

| Procurement explorer | Company timeline |
| --- | --- |
| [![Procurement results](docs/screenshots/procurement.png)](docs/screenshots/procurement.png) | [![Company event timeline](docs/screenshots/timeline.png)](docs/screenshots/timeline.png) |

## Data coverage

| Local snapshot | Records | Interpretation |
| --- | ---: | --- |
| Company profiles | 812 | Names grouped using normalization and similarity |
| Bond purchases | 11,900 | Organization purchases from Election Commission disclosures |
| Himachal Pradesh awards | 497 | 241 company-linked and 256 trade-name records |
| Additional published awards | 5,016 | Up to 250 eligible awards per additional source region |
| **Procurement total** | **5,513** | **32 source region labels, including historical territory names** |

The archive is a sample. Counts reflect selection rules and source availability. They cannot measure relative procurement activity across states. Unlabelled currencies are excluded from INR totals. Only the linked Himachal Pradesh records enter company analysis. None of the companies in this snapshot met all peer-adjusted timing criteria. Similar names and nearby dates alone cannot establish identity, influence or misconduct.

## Architecture

| Component | Implementation |
| --- | --- |
| [Web application](apps/web) | Next.js, React, TypeScript and Three.js. Server-rendered queries and browser-local investigation folders |
| [Read-only API](backend/src/bondtrail) | FastAPI, validated filters, stable award references, source retrieval and CSV export |
| [Data pipeline](tools) | Python, pdfplumber, Polars and RapidFuzz. Download checksums, parsing, entity resolution and reconciliation |
| Storage | SQLAlchemy and Alembic with SQLite by default. A separate checksum-pinned local index holds multi-state awards |

## Run locally

Use PowerShell 7 on Windows, Python 3.12, uv, Node.js 22, pnpm 12 and curl. Run from the repository root. The repository includes code, assets and reports. The following commands acquire the source files and build the local database.

```powershell
uv sync --locked --project backend --python 3.12
pnpm --dir apps/web install --frozen-lockfile
./tools/fetch.ps1
uv run --project backend bondtrail parse
uv run --project backend python tools/evaluate.py
uv run --project backend alembic upgrade head
uv run --project backend bondtrail load
uv run --project backend python tools/quality.py

# Multi-state sample. The two downloads total approximately 566 MB.
uv run --project backend python tools/fetch_diaphanum.py
uv run --project backend python tools/import_diaphanum.py

pnpm --dir apps/web build
./Start-BondTrail.ps1
```

Open the [application](http://127.0.0.1:3000) or [interactive API documentation](http://127.0.0.1:8765/docs). Subsequent launches only need `./Start-BondTrail.ps1`. No account or environment file is needed for SQLite. If an upstream file changes, review the [source manifest](data/MANIFEST.yaml) before changing a checksum.

For PostgreSQL 16, set `POSTGRES_PASSWORD` for Docker Compose and supply `DATABASE_URL` to the migration, loader and API processes. The bundled launcher expects the SQLite snapshot.

## Verification

```powershell
uv run --project backend pytest backend/tests -q
uv run --project backend ruff check backend tools/fetch_diaphanum.py tools/import_diaphanum.py
uv run --project backend mypy backend/src/bondtrail
pnpm --dir apps/web typecheck

# With the app running and Chrome installed
$env:PLAYWRIGHT_CHANNEL = "chrome"
pnpm --dir apps/web e2e
```

The source integration tests require local data. See [procurement methodology](docs/PROCUREMENT.md), [profile reconciliation](reports/data_quality.md) and [entity matching evaluation](reports/er_evaluation.md). Match labels require independent human review.

## Sources and credits

- [Election Commission of India disclosures](data/sources.json) for electoral bond purchases and redemptions.
- [CivicDataLab via the Open Contracting Partnership](https://data.open-contracting.org/en/publication/77) for Himachal Pradesh procurement.
- [Project Diaphanum](https://project-diaphanum.shreyam.me/) for the [R1 published award archive](https://huggingface.co/datasets/shreyamm/project-diaphanum). BondTrail filters, joins and normalizes selected fields. Both procurement datasets are credited under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [Aniq UI license](apps/web/public/aniq-ui-LICENSE.txt) for adapted interface components.
