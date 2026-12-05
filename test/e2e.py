import http.server
import socketserver
import threading
import sys
import time
import os
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
PORT = 4173


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, *a):
        pass


def serve():
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', PORT), Handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd


def main():
    httpd = serve()
    errors = []
    console_errors = []
    failed_requests = []
    result = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--no-sandbox'])
        ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, locale='ko-KR')
        page = ctx.new_page()
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('requestfailed', lambda r: failed_requests.append(f"{r.url} :: {r.failure}"))

        page.goto(f'http://127.0.0.1:{PORT}/', wait_until='domcontentloaded')
        page.wait_for_selector('.symbar', timeout=45000)
        page.wait_for_timeout(4000)

        result['symbol_bar'] = page.inner_text('.symbar-top')
        result['stats'] = page.inner_text('.stats-row')
        result['ws_status'] = page.inner_text('.header .ws')
        result['book_rows'] = page.locator('.book-row').count()
        result['chart_canvas'] = page.locator('.chart-host canvas').count()
        result['boot_visible'] = page.locator('.boot').count()

        # symbol modal
        page.click('.sym-btn')
        page.wait_for_selector('.sym-modal', timeout=5000)
        result['sym_total_label'] = page.inner_text('.sym-tabs')
        count_rows = page.locator('.sym-row').count()
        result['sym_rows_rendered'] = count_rows
        page.fill('.sym-search input', 'SOL')
        page.wait_for_timeout(600)
        result['search_rows'] = page.locator('.sym-row').count()
        first = page.locator('.sym-row').first.inner_text()
        result['search_first'] = first
        page.locator('.sym-row').first.click()
        page.wait_for_timeout(2500)
        result['symbol_after_select'] = page.inner_text('.sym-btn')
        result['price_after_select'] = page.inner_text('.sym-price')
        result['book_rows_after'] = page.locator('.book-row').count()

        # order book click -> limit price
        page.locator('.book-row').first.click()
        page.wait_for_timeout(300)
        price_val = page.locator('.order-panel .field input').first.input_value()
        result['limit_price_from_book'] = price_val

        # place a market long using 25% of available
        page.locator('.pct-row button', has_text='25%').click()
        page.wait_for_timeout(200)
        qty_val = page.locator('.order-panel input[placeholder="0"]').input_value()
        result['qty_after_pct'] = qty_val
        # ensure market tab
        page.locator('.order-body .seg button', has_text='시장가').click()
        page.locator('.side-btn').first.click()
        page.wait_for_timeout(1200)
        result['position_rows'] = page.locator('.position-area table.dt tbody tr').count()
        result['position_text'] = page.locator('.position-area table.dt tbody tr').first.inner_text() if result['position_rows'] else ''
        result['toast'] = page.locator('.toast').first.inner_text() if page.locator('.toast').count() else ''
        result['header_equity'] = page.inner_text('.equity-mini')

        # assets tab
        page.locator('.nav-btn', has_text='자산').click()
        page.wait_for_timeout(1200)
        result['assets_hero'] = page.inner_text('.assets-hero')
        result['promo_links'] = page.locator('.promo-card').count()
        result['trade_log_rows'] = page.locator('.log-row').count()
        result['has_promo_alphax'] = 'A97KvA' in page.inner_text('.promo')

        # market tab
        page.locator('.nav-btn', has_text='시장').click()
        page.wait_for_timeout(1000)
        result['market_rows'] = page.locator('.market-row').count()
        result['market_first'] = page.locator('.market-row').first.inner_text()

        # back to trade, add TP/SL and try limit order
        page.locator('.nav-btn', has_text='거래').click()
        page.wait_for_timeout(800)

        # pnl card from position
        page.locator('.mini-btn.yellow').first.click()
        page.wait_for_timeout(1200)
        result['card_modal'] = page.locator('.pnl-preview canvas').count()
        page.locator('.modal-head .x').click()
        page.wait_for_timeout(400)

        # localStorage persisted
        stored = page.evaluate("() => localStorage.getItem('bitback-sim-account-v1')?.length || 0")
        result['ls_len'] = stored

        page.screenshot(path='../browser/sim-desktop.png', full_page=False)

        # mobile
        m = browser.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR', is_mobile=True, has_touch=True)
        mp = m.new_page()
        mp.on('console', lambda msg: console_errors.append('[mobile] ' + msg.text) if msg.type == 'error' else None)
        mp.on('pageerror', lambda e: errors.append('[mobile] ' + str(e)))
        mp.goto(f'http://127.0.0.1:{PORT}/', wait_until='domcontentloaded')
        mp.wait_for_selector('.symbar', timeout=45000)
        mp.wait_for_timeout(3500)
        result['mobile_bottom_nav'] = mp.locator('.bottom-nav').is_visible()
        result['mobile_cards'] = mp.locator('.pos-cards').is_visible()
        result['mobile_book_rows'] = mp.locator('.book-row').count()
        mp.screenshot(path='../browser/sim-mobile.png', full_page=False)
        mp.locator('.bottom-nav button', has_text='자산').click()
        mp.wait_for_timeout(800)
        result['mobile_assets'] = mp.inner_text('.assets-hero')[:60]
        mp.screenshot(path='../browser/sim-mobile-assets.png', full_page=False)

        browser.close()
    httpd.shutdown()

    print('=== RESULT ===')
    for k, v in result.items():
        print(f'{k}: {v}')
    print('=== CONSOLE ERRORS ===')
    for e in console_errors[:20]:
        print(e)
    print('count', len(console_errors))
    print('=== PAGE ERRORS ===')
    for e in errors[:20]:
        print(e)
    print('=== FAILED REQUESTS ===')
    for r in failed_requests[:20]:
        print(r)
    print('count', len(failed_requests))


if __name__ == '__main__':
    main()
