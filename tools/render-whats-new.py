"""Render the "what's new" popup images from tools/whats-new-popup.html.

Usage (from the site root): python tools/render-whats-new.py
Needs: pip install playwright pillow; playwright install chromium
"""
import io
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
RELEASE = "2026-12-25-2"  # keep in step with WHATS_NEW_ID in app.js

with sync_playwright() as p:
    browser = p.chromium.launch()
    for name, width, scale in (("desktop", 1392, 1.6), ("mobile", 390, 2.5)):
        page = browser.new_page(viewport={"width": width, "height": 900}, device_scale_factor=scale)
        page.goto((ROOT / "tools" / "whats-new-popup.html").as_uri(), wait_until="networkidle")
        page.evaluate("document.fonts.ready")
        png = page.locator("#board").screenshot()
        image = Image.open(io.BytesIO(png)).convert("RGB")
        out = ROOT / "assets" / "whats-new" / f"{RELEASE}-{name}.webp"
        image.save(out, quality=84, method=6)
        print(out.name, image.size, f"{out.stat().st_size // 1024} KB")
    browser.close()
