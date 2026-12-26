"""Exercise the source audit through its command-line interface."""

import hashlib
import json
from pathlib import Path

from bondtrail.cli import app
from typer.testing import CliRunner


def test_audit_file(tmp_path: Path) -> None:
    path = tmp_path / "sample.bin"
    data = bytes(range(256)) * 5000
    path.write_bytes(data)
    url = "https://example.org/sample.bin"
    result = CliRunner().invoke(app, ["audit-file", str(path), "--source-url", url])
    assert result.exit_code == 0, result.output
    assert json.loads(result.stdout) == {
        "source_file": path.name,
        "source_url": url,
        "size_bytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
    }


def test_rejects_local_url(tmp_path: Path) -> None:
    path = tmp_path / "sample.bin"
    path.touch()
    result = CliRunner().invoke(app, ["audit-file", str(path), "--source-url", "file:///test"])
    assert result.exit_code == 2
