#!/usr/bin/env python3
"""Package the Dr. Hatul Chrome/Edge MV3 extension into a clean store-ready ZIP."""
from __future__ import annotations

import json
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT / "extension"
DIST_DIR = ROOT / "dist"
DOWNLOADS_DIR = ROOT / "downloads"

RUNTIME_FILES = [
    "manifest.json",
    "content.js",
    "service_worker.js",
    "popup.html",
    "popup.js",
    "icons/icon16.png",
    "icons/icon32.png",
    "icons/icon48.png",
    "icons/icon128.png",
]


def main() -> None:
    manifest = json.loads((EXT_DIR / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    DIST_DIR.mkdir(parents=True, exist_ok=True)
    out_zip = DIST_DIR / f"dr-hatul-extension-v{version}.zip"

    with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for rel in RUNTIME_FILES:
            src = EXT_DIR / rel
            if not src.exists():
                raise FileNotFoundError(f"Missing runtime file: {src}")
            zf.write(src, arcname=rel)

    with zipfile.ZipFile(out_zip, "r") as zf:
        bad = zf.testzip()
        if bad is not None:
            raise RuntimeError(f"Corrupt ZIP entry: {bad}")
        names = zf.namelist()
        assert names == RUNTIME_FILES, f"Unexpected ZIP entries: {names}"

    size_kb = out_zip.stat().st_size / 1024
    print(f"Packaged {out_zip} ({size_kb:.1f} KB, {len(RUNTIME_FILES)} files) — OK")

    DOWNLOADS_DIR.mkdir(parents=True, exist_ok=True)
    site_zip = DOWNLOADS_DIR / f"dr-hatul-extension-v{version}.zip"
    shutil.copy2(out_zip, site_zip)
    print(f"Copied to {site_zip} ({size_kb:.1f} KB) — OK")


if __name__ == "__main__":
    main()
