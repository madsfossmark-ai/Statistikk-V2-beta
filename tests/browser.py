import json, os, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw,tempfile.TemporaryDirectory() as td:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    for team in ['damer','herrer']:
        p=b.new_page()
        p.set_default_timeout(2500)
        p.on('pageerror',lambda e:print('ERROR',e))
        p.route('https://**/*',lambda r:r.abort())
        p.goto((root/team/'index.html').as_uri()+'?demo&video')
        p.wait_for_timeout(300)

        p.locator('[data-a=open]').first.click()
        p.wait_for_timeout(250)

        p.locator('[data-a=videoimport]').click()
        f=Path(td)/'test.json'
        f.write_text(json.dumps({'format':'rv-video/1','videoId':'synthetic','events':[dict(type='srv',code='E',jersey='1',set=1,rally=1,ms=1000,checked=True)]}))
        if os.getenv('RV_EXPORT'):
            f=Path(os.environ['RV_EXPORT'])
        def load():
            p.locator('dialog input').set_input_files(f)
            p.wait_for_timeout(200)
            print(p.locator('dialog pre').inner_text())
        load()
        p.locator('dialog button.primary').click()
        p.wait_for_timeout(300)
        assert p.evaluate('window.__v2fake.t.events.length')==1,p.locator('dialog pre').inner_text()
        assert p.evaluate('window.__v2fake.t.poeng.length')==0
        p.locator('dialog button.secondary').click()
        p.locator('[data-a=videoimport]').click()
        load()
        assert p.locator('dialog button.primary').is_disabled()
        assert 'allerede' in p.locator('dialog pre').inner_text()
        p.locator('dialog button.secondary').click()
        p.locator('[data-a=videoplay]').click()
        assert 'Ball 1' in p.locator('dialog').inner_text()
        p.close()
    b.close()
