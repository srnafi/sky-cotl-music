from playwright.sync_api import sync_playwright

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context()
        page = context.new_page()
        msgs = []
        errs = []
        reqfails = []
        page.on('console', lambda m: msgs.append({'type':m.type,'text':m.text}))
        page.on('pageerror', lambda e: errs.append(str(e)))
        page.on('requestfailed', lambda r: reqfails.append({'url':r.url,'failure':str(r.failure)}))
        resp = page.goto('http://127.0.0.1:4173/composer/', wait_until='load', timeout=60000)
        page.wait_for_timeout(3000)
        data = {
            'status': resp.status if resp else None,
            'title': page.title(),
            'url': page.url,
            'hasCanvas': page.locator('canvas').count(),
            'bodyTextLen': len(page.locator('body').inner_text()),
        }
        for label in ['Play','Record','Undo','Redo','Tempo','Layers','Song settings','Composer settings','MIDI','Sky Music Nightly']:
            try:
                data[f'text:{label}'] = page.get_by_text(label, exact=False).count()
            except Exception as e:
                data[f'text:{label}'] = f'err:{e}'
        print('DATA', data)
        print('PAGE_ERRORS', errs[:20])
        bad=[] 
        for f in reqfails:
            u=f['url']
            if 'cloudflareinsights' in u or 'googletagmanager' in u: continue
            bad.append(f)
        print('REQFAILS', bad[:40])
        print('CONSOLE_ERRORS', [m for m in msgs if m['type'] in ('error','warning')][:40])
        page.screenshot(path=r'E:\Sky Cotl Music\analysis\clone-composer.png', full_page=False)
        context.close(); browser.close()
if __name__=='__main__':
    main()
