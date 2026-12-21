#!/usr/bin/env python3
"""Draws the Home Screen icons from the mark in src/ui.jsx (MARK). Run: python3 scripts/icons.py"""
import re, os
from playwright.sync_api import sync_playwright
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
mark = re.search(r"MARK = '([^']+)'", open(root + '/src/ui.jsx').read()).group(1)
out = root + '/public/icons'; os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, size, k in (('icon-192', 192, .74), ('icon-512', 512, .74), ('apple-touch-icon', 180, .74), ('maskable-512', 512, .6)):
        pg = b.new_page(viewport={'width': size, 'height': size})
        pg.set_content(f'<body style="margin:0;background:#121110;display:grid;place-items:center;height:100vh"><svg width="{size*k}" height="{size*k}" viewBox="0 0 64 64"><path fill="#D2A93A" fill-rule="evenodd" d="{mark}"/></svg>')
        pg.screenshot(path=f'{out}/{name}.png'); pg.close()
    b.close()
