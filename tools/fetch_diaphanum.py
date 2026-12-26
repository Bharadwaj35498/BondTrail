"""Resume the published R1 award files. Check each full file against its pinned LFS digest."""

import hashlib
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REV = "8d3d7641608d2790cac7b1e48ca363ed23e7c851"
URL = "https://huggingface.co/datasets/shreyamm/project-diaphanum/resolve/" + REV + "/ours/"
FILES = {
    "details": (314635948, "78c4cdd5724d036596037df745e41f5f5315adb7d7be2056f19dfcdc72eff4b6"),
    "tenders": (251354748, "ad2cbcf666ea2e0bd852b953ceaaa82180e6df21af2c89a658bdcabee03bd5a1"),
}
RAW = ROOT / "data/raw"


def digest(path: Path) -> str:
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def fetch(name: str) -> None:
    size, expected = FILES[name]
    final = RAW / f"diaphanum-{name}.parquet"
    if final.exists() and digest(final) == expected:
        return
    tmp = final.with_suffix(".download")
    tmp.touch()
    start = tmp.stat().st_size

    def chunk(a: int) -> Path:
        end = min(size - 1, a + 8388607)
        part = RAW / f"{name}-{a}.part"
        for attempt in range(5):
            if part.exists() and part.stat().st_size == end - a + 1:
                return part
            response = subprocess.run(
                [
                    "curl",
                    "-fsSL",
                    "--max-time",
                    "120",
                    "--range",
                    f"{a}-{end}",
                    "-w",
                    "%{http_code}",
                    "-o",
                    str(part),
                    f"{URL}aoc_{name}.parquet?part={a}&retry={attempt}",
                ],
                capture_output=True,
            )
            if (
                response.returncode == 0
                and response.stdout == b"206"
                and part.stat().st_size == end - a + 1
            ):
                return part
            part.unlink(missing_ok=True)
            time.sleep(attempt + 1)
        raise RuntimeError(f"{name}: transfer failed at {a}")

    with ThreadPoolExecutor(max_workers=4) as pool, tmp.open("ab") as out:
        for p in pool.map(chunk, range(start, size, 8388608)):
            out.write(p.read_bytes())
            out.flush()
            p.unlink()
            print(name, out.tell(), size, flush=True)
    if digest(tmp) != expected:
        raise ValueError(f"Checksum mismatch: {tmp}. Move the partial file aside and retry.")
    tmp.replace(final)
    print("Verified", final.name, flush=True)


if __name__ == "__main__":
    RAW.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=2) as workers:
        list(workers.map(fetch, FILES))
