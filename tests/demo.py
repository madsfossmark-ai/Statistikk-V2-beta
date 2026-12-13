"""Test generated offline bundle without any network connection."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    p=browser.new_page()
    p.set_default_timeout(4000)
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.on('request',lambda req:errors.append(req.url) if req.url.startswith('http') else None)
    p.goto(Path(sys.argv[1]).resolve().as_uri())
    a=p.frame_locator('#a')
    b=p.frame_locator('#b')
    a.locator('.vtab').nth(1).click()
    a.locator('[aria-label="Vurdering"]').first.select_option('1')
    a.locator('#approve').click()
    print(a.locator('#progress').inner_text(),errors)
    a.locator('#send').click()
    b.locator('dialog button.primary').click()
    print(b.locator('dialog pre').inner_text())
    b.locator('dialog button.secondary').click()
    b.locator('[data-a=videoplay]').click()
    assert 'Ball 1' in b.locator('dialog').inner_text()
    assert not errors, errors
    print('Godkjent kontakt vist i Kampklipp')
    browser.close()
