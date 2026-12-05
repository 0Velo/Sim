import http.server
import socketserver
import threading
import os
import re
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
PORT = 4174


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, *a):
        pass


def serve():
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', PORT), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def num(text):
    m = re.search(r'-?[\d,]+\.?\d*', text)
    return float(m.group(0).replace(',', '')) if m else 0.0


def main():
    httpd = serve()
    console_errors, page_errors, failed = [], [], []
    R = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--no-sandbox'])
        ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, locale='ko-KR')
        page = ctx.new_page()
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        page.on('requestfailed', lambda r: failed.append(f'{r.url} :: {r.failure}'))
        page.goto(f'http://127.0.0.1:{PORT}/', wait_until='domcontentloaded')
        page.wait_for_selector('.symbar', timeout=45000)
        page.wait_for_timeout(4000)

        R['book_rows_desktop'] = page.locator('.book-row').count()
        R['book_depth_asks'] = page.locator('.book-row.ask').count()

        # symbol modal
        page.click('.sym-btn')
        page.wait_for_selector('.sym-modal')
        page.wait_for_timeout(400)
        R['sym_total'] = page.inner_text('.sym-tabs')
        R['sym_rows'] = page.locator('.sym-row').count()
        page.screenshot(path='/workspace/work/browser/sim-symbol-modal.png')
        page.fill('.sym-search input', 'ETH')
        page.wait_for_timeout(500)
        R['sym_search_rows'] = page.locator('.sym-row').count()
        page.locator('.sym-row').first.click()
        page.wait_for_timeout(2500)
        R['selected'] = page.inner_text('.sym-btn')
        R['book_rows_after_select'] = page.locator('.book-row').count()

        # leverage sheet
        page.locator('.lev-chip').click()
        page.wait_for_selector('.lev-value')
        page.screenshot(path='/workspace/work/browser/sim-leverage.png')
        page.locator('.lev-presets button', has_text='50x').click()
        page.locator('.modal-foot button').last.click()
        page.wait_for_timeout(600)
        R['lev_chip'] = page.inner_text('.lev-chip')

        # market long 25%
        page.locator('.order-body .seg button', has_text='시장가').click()
        page.locator('.pct-row button', has_text='25%').click()
        page.wait_for_timeout(300)
        page.locator('.side-btn').first.click()
        page.wait_for_timeout(1500)
        R['pos_count'] = page.locator('.position-area table.dt tbody tr').count()
        R['pos_row'] = page.locator('.position-area table.dt tbody tr').first.inner_text().replace('\n', ' | ')
        R['pos_side'] = page.locator('.pos-side').first.inner_text()

        # partial close 50%
        page.locator('.mini-btn', has_text='부분').first.click()
        page.wait_for_selector('.modal .pct-row')
        page.locator('.modal .pct-row button', has_text='50%').click()
        page.locator('.modal-foot button').last.click()
        page.wait_for_timeout(1200)
        R['pos_row_after_partial'] = page.locator('.position-area table.dt tbody tr').first.inner_text().replace('\n', ' | ')
        page.locator('.tab', has_text='거래 내역').click()
        page.wait_for_timeout(300)
        R['history_after_partial'] = page.locator('.position-area table.dt tbody tr').count()
        page.locator('.tab', has_text='포지션').click()
        page.wait_for_timeout(300)

        # switch position
        page.locator('.mini-btn[title="반대 방향으로 전환"]').first.click()
        page.wait_for_selector('.overlay .modal')
        page.locator('.modal-foot button').last.click()
        page.wait_for_timeout(1500)
        R['pos_side_after_switch'] = page.locator('.position-area table.dt tbody tr .pos-side').first.inner_text()

        # TP/SL edit
        page.locator('.mini-btn', has_text='TP/SL').first.click()
        page.wait_for_selector('.modal .field input')
        cur = num(page.inner_text('.sym-price'))
        fields = page.locator('.modal .field input')
        fields.nth(0).fill(str(round(cur * 0.97, 4)))
        fields.nth(1).fill(str(round(cur * 1.05, 4)))
        page.locator('.modal-foot button').last.click()
        page.wait_for_timeout(700)
        R['pos_row_after_tpsl'] = page.locator('.position-area table.dt tbody tr').first.inner_text().replace('\n', ' | ')

        # close position
        page.locator('.mini-btn', has_text='종료').first.click()
        page.wait_for_timeout(1200)
        R['pos_after_close'] = page.locator('.position-area table.dt tbody tr').count()
        page.locator('.tab', has_text='거래 내역').click()
        page.wait_for_timeout(400)
        R['history_rows'] = page.locator('.position-area table.dt tbody tr').count()
        R['history_row'] = page.locator('.position-area table.dt tbody tr').first.inner_text().replace('\n', ' | ')
        page.locator('.mini-btn', has_text='인증 카드').first.click()
        page.wait_for_timeout(900)
        R['card_canvas'] = page.locator('.pnl-preview canvas').count()
        page.screenshot(path='/workspace/work/browser/sim-card.png')
        page.locator('.modal-head .x').click()
        page.wait_for_timeout(300)

        # limit order, then cancel
        page.locator('.tab', has_text='미체결 주문').click()
        page.locator('.order-body .seg button', has_text='지정가').click()
        price = num(page.inner_text('.sym-price'))
        page.locator('.order-panel input').nth(0).fill(str(round(price * 0.8, 2)))
        page.locator('.pct-row button', has_text='10%').count()
        page.locator('.pct-row button').nth(0).click()
        page.wait_for_timeout(300)
        page.locator('.side-btn').first.click()
        page.wait_for_timeout(900)
        R['orders_count'] = page.locator('.position-area .tab.active .count').inner_text()
        R['orders_rows'] = page.locator('.position-area table.dt tbody tr').count()
        page.locator('.mini-btn', has_text='취소').first.click()
        page.wait_for_timeout(500)
        R['orders_after_cancel'] = page.locator('.position-area .tab.active .count').inner_text()

        # assets
        page.locator('.nav-btn', has_text='자산').click()
        page.wait_for_timeout(800)
        R['assets'] = page.inner_text('.assets-hero').replace('\n', ' | ')
        R['stats'] = page.inner_text('.stat-grid').replace('\n', ' | ')
        R['log_rows'] = page.locator('.log-row').count()
        page.screenshot(path='/workspace/work/browser/sim-assets.png')

        # persistence across reload
        page.wait_for_timeout(600)
        page.reload(wait_until='domcontentloaded')
        page.wait_for_selector('.symbar', timeout=45000)
        page.wait_for_timeout(2500)
        page.locator('.nav-btn', has_text='자산').click()
        page.wait_for_timeout(700)
        R['log_rows_after_reload'] = page.locator('.log-row').count()
        R['assets_after_reload'] = page.inner_text('.assets-hero').replace('\n', ' | ')
        page.locator('.nav-btn', has_text='거래').click()
        page.wait_for_timeout(600)
        R['selected_after_reload'] = page.inner_text('.sym-btn')
        R['stored'] = page.evaluate("() => localStorage.getItem('bitback-sim-ui-v1')")
        R['stored_account_len'] = page.evaluate("() => (localStorage.getItem('bitback-sim-account-v1')||'').length")

        # mobile check
        m = browser.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR', is_mobile=True, has_touch=True)
        mp = m.new_page()
        mp.on('console', lambda msg: console_errors.append('[m] ' + msg.text) if msg.type == 'error' else None)
        mp.on('pageerror', lambda e: page_errors.append('[m] ' + str(e)))
        mp.goto(f'http://127.0.0.1:{PORT}/', wait_until='domcontentloaded')
        mp.wait_for_selector('.symbar', timeout=45000)
        mp.wait_for_timeout(3500)
        R['mobile_scroll_width'] = mp.evaluate('() => document.documentElement.scrollWidth')
        R['mobile_book_rows'] = mp.locator('.book-row').count()
        mp.screenshot(path='/workspace/work/browser/sim-mobile2.png')
        mp.locator('.bottom-nav button', has_text='시장').click()
        mp.wait_for_timeout(800)
        mp.screenshot(path='/workspace/work/browser/sim-mobile-market.png')

        browser.close()
    httpd.shutdown()

    for k, v in R.items():
        print(f'{k}: {v}')
    print('--- console errors', len(console_errors))
    for e in console_errors[:10]:
        print('  ', e)
    print('--- page errors', len(page_errors))
    for e in page_errors[:10]:
        print('  ', e)
    print('--- failed requests', len(failed))
    for f in failed[:10]:
        print('  ', f)


if __name__ == '__main__':
    main()
