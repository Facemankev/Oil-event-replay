"""Bounded, isolated Alpha 2 browser checks. No live vendor requests or real prices in test trades."""
import argparse,threading
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def main():
    p=argparse.ArgumentParser();p.add_argument('--browser',choices=['chromium','webkit'],default='chromium');args=p.parse_args()
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT/'alpha2'))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    output=ROOT/'work/ci-browser'/args.browser/'alpha2-screenshots';output.mkdir(parents=True,exist_ok=True)
    try:
        with sync_playwright() as pw:
            browser=getattr(pw,args.browser).launch(headless=True,**({'executable_path':'/usr/bin/chromium','args':['--no-sandbox']} if args.browser=='chromium' else {}))
            for name,device in [('desktop',{'viewport':{'width':1440,'height':1000}}),('iphone',pw.devices['iPhone 13']),('ipad',pw.devices['iPad (gen 7)'])]:
                context=browser.new_context(**device,timezone_id='UTC',color_scheme='light',reduced_motion='reduce')
                page=context.new_page();errors=[]
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.clock.install(time=__import__('datetime').datetime(2026,12,15,20,0,0,tzinfo=__import__('datetime').timezone.utc))
                page.route('https://www.eia.gov/**',lambda route:route.abort())
                page.goto(f'http://127.0.0.1:{server.server_port}/')
                expect(page.get_by_role('heading',name='Today’s market ripples')).to_be_visible()
                assert '$101.36' in page.locator('.big').inner_text()
                expect(page.get_by_role('heading',name='Market movement ideas')).to_be_visible()
                expect(page.get_by_text('48 of 75',exact=True)).to_be_visible()
                page.locator('.movement-row').first.locator('summary').click()
                expect(page.locator('.movement-row').first.get_by_text('Latest three historical matches',exact=False)).to_be_visible()
                page.locator('.movement-row').first.locator('summary').click()
                page.get_by_role('button',name='Track rise').first.click()
                expect(page.locator('[name=direction]')).to_have_value('up')
                expect(page.locator('[name=days]')).to_have_value('10')
                page.get_by_role('button',name='Cancel').click()
                assert page.locator('.answer-grid').first.locator('h4').count()==3
                assert page.locator('.history-list').first.is_hidden()
                page.get_by_text('Historical evidence (2 events)',exact=True).click()
                page.locator('.history-list summary').first.click()
                expect(page.get_by_text('Brent jumped, then fell back within weeks.',exact=False)).to_be_visible()
                for theme in ['light','dark']:
                    if theme=='dark':page.locator('#theme').click()
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
                    if name=='ipad':page.screenshot(path=str(output/f'ipad-{theme}.png'),full_page=True)
                page.get_by_role('button',name='Check price updates').click()
                expect(page.locator('#feedStatus')).to_contain_text('Update unavailable')
                page.locator('[data-market="WTI"]').click()
                expect(page.locator('.big')).to_contain_text('$84.21')
                page.locator('[data-market="BRENT"]').click()
                page.get_by_role('button',name='Track ripple').click()
                page.get_by_role('button',name='Save observation').click()
                expect(page.get_by_role('heading',name='My positions')).to_be_visible()
                expect(page.get_by_text('Needs baseline')).to_be_visible()
                # Actual source clocks enforced by model; fixture values only in this test.
                page.clock.fast_forward(2000)
                page.get_by_role('button',name='Record baseline').click()
                page.locator('[name=price]').fill('20')
                page.locator('[name=source]').fill('https://example.test/fixture')
                page.get_by_role('button',name='Save observation').click()
                expect(page.get_by_text('Baseline $20.00',exact=False)).to_be_visible()
                assert page.get_by_role('button',name='Record later quote').is_disabled()
                page.locator('[data-page="today"]').click()
                page.get_by_role('button',name='Paper trade',exact=True).click()
                page.locator('[name=symbol]').fill('DAL')
                page.locator('[name=price]').fill('20')
                page.locator('[name=source]').fill('https://example.test/fixture')
                page.locator('[name=consent]').check()
                page.get_by_role('button',name='Confirm paper entry').click()
                expect(page.get_by_role('heading',name='My positions')).to_be_visible()
                expect(page.get_by_text('$45.00',exact=True)).to_be_visible()
                page.reload()
                page.locator('[data-page="portfolio"]').click()
                expect(page.get_by_text('$45.00',exact=True)).to_be_visible()
                page.clock.fast_forward(3*86400000+3000)
                page.locator('[data-page="today"]').click()
                expect(page.get_by_text('1 position ready to review')).to_be_visible()
                page.get_by_role('button',name='Review positions').click()
                page.get_by_role('button',name='Review / close paper trade').click()
                page.locator('[name=price]').fill('18')
                page.locator('[name=source]').fill('https://example.test/fixture')
                page.locator('[name=consent]').check()
                page.get_by_role('button',name='Confirm close').click()
                expect(page.get_by_role('heading',name='Results',exact=True)).to_be_visible()
                expect(page.get_by_text('-$0.50',exact=True).first).to_be_visible()
                page.locator('[data-page="portfolio"]').click()
                page.get_by_role('button',name='Record later quote').click()
                page.locator('[name=price]').fill('18')
                page.locator('[name=source]').fill('https://example.test/fixture')
                page.get_by_role('button',name='Save observation').click()
                expect(page.get_by_text('Direction matched',exact=False)).to_be_visible()
                assert not errors,errors
                context.close()
            browser.close()
    finally:server.shutdown();server.server_close()
    print('PASS: Alpha 2 desktop/iPhone/iPad, both themes, historical detail, unavailable feed, prospective journal, paper entry/exit and review; '+args.browser)
if __name__=='__main__':main()
