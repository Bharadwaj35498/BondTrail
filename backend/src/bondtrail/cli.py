"""Inspect local source files for the BondTrail data audit."""

import hashlib
import json
from pathlib import Path
from typing import Annotated
from urllib.parse import urlsplit

import typer

app = typer.Typer()


@app.callback()
def main() -> None:
    """Audit public records used by BondTrail."""


@app.command()
def audit_file(
    path: Annotated[Path, typer.Argument(exists=True, dir_okay=False, readable=True)],
    source_url: Annotated[str, typer.Option(help="Original HTTP or HTTPS download URL.")],
) -> None:
    """Print a provenance receipt for the exact bytes in PATH."""
    url = urlsplit(source_url)
    if url.scheme not in {"http", "https"} or not url.hostname:
        raise typer.BadParameter("Provide an HTTP or HTTPS source URL.", param_hint="--source-url")

    digest = hashlib.sha256()
    size = 0
    with path.open("rb") as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
            size += len(chunk)

    typer.echo(
        json.dumps(
            {
                "source_file": path.name,
                "source_url": source_url,
                "size_bytes": size,
                "sha256": digest.hexdigest(),
            },
            indent=2,
        )
    )


@app.command()
def parse() -> None:
    """Verify and parse the pinned source files into reconciled Parquet tables."""
    from .sources import parse_sources

    parse_sources()


@app.command()
def load() -> None:
    """Resolve names, compute eligible signals and atomically publish the database."""
    from .store import publish

    publish()
