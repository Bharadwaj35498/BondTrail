"""Generate snapshot counts and a file manifest from the local inputs."""

import hashlib
import json

from bondtrail.sources import HASHES, ROOT


def main() -> None:
    sources = json.loads((ROOT / "data/sources.json").read_text())
    recon = json.loads((ROOT / "data/interim/reconciliation.json").read_text())
    manifest = []
    for file, url in sources.items():
        path = ROOT / "data/raw" / file
        with path.open("rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        if digest != HASHES[file]:
            raise ValueError(f"Unexpected content for {file}")
        manifest.append(
            dict(
                file=file,
                url=url,
                retrieved="2026-12-07",
                size_bytes=path.stat().st_size,
                sha256=digest,
                terms="CivicDataLab, CC BY 4.0"
                if file.endswith(".gz")
                else "Public ECI disclosure. Separate reuse licence unverified.",
            )
        )
    (ROOT / "data/MANIFEST.yaml").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf8")
    content = [
        "# Source reconciliation",
        "",
        "| File | Source rows | Retained | Unconfirmed organization | Missing or unsuitable value/date |",
        "|---|---:|---:|---:|---:|",
    ]
    for name, c in recon.items():
        content.append(
            f"| {name} | {c['source_rows']:,} | {c['included']:,} | {c.get('excluded_unconfirmed_organization', 0):,} | {c.get('excluded_date_or_value', 0):,} |"
        )
    (ROOT / "reports/data_quality.md").write_text("\n".join(content) + "\n", encoding="utf8")


if __name__ == "__main__":
    main()
