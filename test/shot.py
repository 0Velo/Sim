import http.server, socketserver, threading
from playwright.sync_api import sync_playwright

ROOT = '/workspace/work/bitback-sim-web/dist'


class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def log_message(self, *a):
        pass


socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 4177), H)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 1440, 'height': 900}, locale='ko-KR')
    pg = c.new_page()
    pg.goto('http://127.0.0.1:4177/', wait_until='domcontentloaded')
    pg.wait_for_selector('.symbar', timeout=45000)
    pg.wait_for_timeout(4000)
    pg.screenshot(path='/workspace/work/browser/final-1440.png')
    print('page height', pg.evaluate('() => document.body.scrollHeight'))
    print('book rows', pg.locator('.book-row').count())
    print('book visible rows', pg.evaluate("() => { const b=document.querySelector('.book-body'); return b ? Math.round(b.clientHeight/19) : 0 }"))
    pg.set_viewport_size({'width': 1280, 'height': 800})
    pg.wait_for_timeout(900)
    pg.screenshot(path='/workspace/work/browser/final-1280.png')
    m = b.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR', is_mobile=True, has_touch=True)
    mp = m.new_page()
    mp.goto('http://127.0.0.1:4177/', wait_until='domcontentloaded')
    mp.wait_for_selector('.symbar', timeout=45000)
    mp.wait_for_timeout(3500)
    mp.screenshot(path='/workspace/work/browser/final-mobile-full.png', full_page=True)
    print('mobile full height', mp.evaluate('() => document.body.scrollHeight'))
    mp.locator('.book').scroll_into_view_if_needed()
    mp.wait_for_timeout(400)
    mp.screenshot(path='/workspace/work/browser/final-mobile-book.png')
    b.close()

httpd.shutdown()
