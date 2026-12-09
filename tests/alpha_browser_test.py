"""Exercise the exact public allowlist bundle, never owner research or imports."""
import argparse,datetime,json,sys,tempfile,threading
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT))
from alpha.build import build
from signal_ratings.demo import screen_fixture

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def navigate(page,screen):
    page.locator(f'[data-route="{screen}"]').click()
    # Hash navigation dispatches asynchronously; inspect the completed UI,
    # never the previous screen immediately after the click command returns.
    expect(page.locator(f'[data-screen="{screen}"]')).to_be_visible()
    expect(page.locator(f'[data-route="{screen}"]')).to_have_attribute('aria-current','page')

def main():
    p=argparse.ArgumentParser();p.add_argument('--browser',choices=['chromium','webkit'],default='chromium');args=p.parse_args()
    (ROOT/'work').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=ROOT/'work') as folder:
        folder=Path(folder);bundle=folder/'public';build(bundle)
        fixture=screen_fixture();fixture['cards'][0]['title']='PRIVATE_TEST_MARKER <img id="injected" src=x onerror="window.injected=true">'
        fixture['cards'][0]['ratings']['declared']['rating']='LIKELY'
        imported=folder/'synthetic-private-control.json';imported.write_text(json.dumps(fixture))
        bad=folder/'invalid.json';bad.write_text('{bad json')
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=bundle));threading.Thread(target=server.serve_forever,daemon=True).start()
        origin=f'http://127.0.0.1:{server.server_port}'
        output=ROOT/'work/ci-browser'/args.browser/'alpha-screenshots';output.mkdir(parents=True,exist_ok=True)
        try:
            with sync_playwright() as pw:
                browser=getattr(pw,args.browser).launch(headless=True,**({'executable_path':'/usr/bin/chromium','args':['--no-sandbox']} if args.browser=='chromium' else {}))
                for name,device in [('desktop',{'viewport':{'width':1440,'height':1000}}),('iphone',pw.devices['iPhone 13']),('ipad',pw.devices['iPad (gen 7)'])]:
                    context=browser.new_context(**device,timezone_id='UTC',reduced_motion='reduce');page=context.new_page();errors=[];requests=[]
                    page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append((r.method,r.url)))
                    context.add_init_script("localStorage.setItem('existing-paper-account','unchanged');")
                    page.goto(origin+'/',wait_until='networkidle');page.wait_for_function("document.querySelector('#status').textContent.startsWith('Ready.')")
                    assert page.url.endswith('/alpha/#home');assert page.locator('#training .answers>div').count()==3
                    for theme in ['light','dark']:
                        page.locator(f'[data-theme="{theme}"]').click()
                        assert page.evaluate('getComputedStyle(document.documentElement).getPropertyValue("--mr-paper").trim()')==('#26292d' if theme=='dark' else '#f7f8f6')
                        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
                        assert page.locator('a.mr-btn-primary').evaluate('(a)=>getComputedStyle(a).color!==getComputedStyle(a).backgroundColor')
                        if name=='ipad':page.screenshot(path=str(output/f'home-ipad-{theme}.png'),full_page=True)
                    page.locator('#watch-mode').click();assert 'No operational live feed' in page.locator('#watches').inner_text();page.locator('#training-mode').click()
                    navigate(page,'discovery');expect(page.locator('[data-screen="discovery"]')).to_be_visible()
                    assert page.locator('#matches li').count()>0;page.locator('#matches summary').first.click()
                    assert 'Occurred:' in page.locator('#matches').inner_text();assert 'public information:' in page.locator('#matches').inner_text()
                    assert page.locator('#matches a').first.get_attribute('href').startswith('https://')
                    assert 'unavailable' in page.locator('#matches').inner_text()
                    navigate(page,'home');expect(page.locator('#scenario')).to_be_visible();page.select_option('#scenario','cut')
                    navigate(page,'discovery');expect(page.locator('#match-scope')).to_contain_text('output cut')
                    page.select_option('#market','NVDA');assert 'Possible' in page.locator('#patterns').inner_text()
                    page.locator('#patterns summary').first.click();assert 'Unsuccessful' in page.locator('#patterns').inner_text()
                    assert 'forecast probability' in page.locator('#patterns').inner_text()
                    page.select_option('#cost','small_account_flat_fee');assert 'No Action' in page.locator('#patterns').inner_text()
                    page.select_option('#market','BMY');assert page.locator('#pattern-empty').is_visible()
                    page.select_option('#market','NVDA');page.select_option('#cost','declared')
                    page.locator('#private-panel summary').click();page.locator('#private-file').set_input_files(imported)
                    expect(page.locator('#report-scope')).to_contain_text('PRIVATE local');assert 'No Action' in page.locator('#patterns').inner_text()
                    assert page.locator('#injected').count()==0 and not page.evaluate('Boolean(window.injected)')
                    assert 'PRIVATE_TEST_MARKER' not in page.evaluate('JSON.stringify(localStorage)')
                    page.locator('#private-file').set_input_files(bad);expect(page.locator('#pattern-empty')).to_be_visible();page.locator('#clear-report').click()
                    assert 'SYNTHETIC' in page.locator('#report-scope').inner_text()
                    navigate(page,'portfolio');assert '£50.00' in page.locator('#balances').inner_text()
                    assert page.locator('#practice-buy').is_disabled();assert '2024-01-03' not in page.locator('#price-table').inner_text()
                    page.check('#manual-consent');page.locator('#practice-buy').click();page.locator('#confirm-dialog button[value="cancel"]').click()
                    assert '£50.00' in page.locator('#balances .mr-figure').first.inner_text()
                    page.locator('#practice-buy').click();page.locator('#confirm-dialog button[value="confirm"]').click()
                    expect(page.locator('#balances .mr-figure').first).to_have_text('£45.00')
                    page.locator('#practice-next').click();page.locator('#practice-close').click();page.locator('#confirm-dialog button[value="confirm"]').click()
                    expect(page.locator('#balances .mr-figure').first).to_have_text('£50.05')
                    page.reload(wait_until='networkidle');expect(page.locator('#balances .mr-figure').first).to_have_text('£50.05')
                    for _ in range(3):page.locator('#practice-next').click()
                    assert 'Quote missing' in page.locator('#practice-day').inner_text();assert page.locator('#practice-buy').is_disabled()
                    assert 'Unavailable' in page.locator('#balances').inner_text()
                    navigate(page,'results');assert '£0.05' in page.locator('#paper-results').inner_text()
                    assert page.locator('#journal-empty').is_visible()
                    page.clock.install(time=datetime.datetime(2026,12,8,12,0,tzinfo=datetime.timezone.utc))
                    page.locator('#capture-panel summary').click();f=page.locator('#capture-form')
                    f.locator('[name="title"]').fill('Synthetic browser journal test')
                    f.locator('[name="source_url"]').fill('https://example.org/synthetic-observation')
                    f.locator('[name="reference"]').fill('100');f.locator('[name="spy_reference"]').fill('200')
                    f.locator('button').click();page.wait_for_function("document.querySelector('#status').textContent.startsWith('Observation frozen')")
                    before=json.loads(page.evaluate("localStorage.getItem('market-ripple-alpha1-observations-v1')"))['entries'][0]
                    page.clock.set_system_time(datetime.datetime(2026,12,9,12,0,tzinfo=datetime.timezone.utc))
                    page.locator('#compare-panel summary').click();f=page.locator('#compare-form')
                    f.locator('[name="observed_at"]').fill('2026-12-09T11:00');f.locator('[name="source_url"]').fill('https://example.org/synthetic-later')
                    f.locator('[name="reference"]').fill('90');f.locator('[name="spy_reference"]').fill('210');f.locator('button').click()
                    page.wait_for_function("document.querySelector('#status').textContent.startsWith('Later comparison appended')")
                    page.locator('#observations summary').first.click();assert '-10.00%' in page.locator('#observations').inner_text()
                    assert 'unverified' in page.locator('#observations').inner_text()
                    saved=page.evaluate("localStorage.getItem('market-ripple-alpha1-observations-v1')");assert json.loads(saved)['entries'][0]==before
                    navigate(page,'portfolio');page.get_by_text('Practice backup and reset',exact=True).click();page.locator('#reset-practice').click();page.locator('#confirm-dialog button[value="confirm"]').click()
                    expect(page.locator('#balances .mr-figure').first).to_have_text('£50.00');assert page.evaluate("localStorage.getItem('market-ripple-alpha1-observations-v1')")==saved
                    assert page.evaluate("localStorage.getItem('existing-paper-account')")=='unchanged'
                    # Portrait/landscape and full navigation remain contained.
                    for width,height in [(375,812),(812,375),(768,1024),(1024,768),(1440,1000)]:
                        page.set_viewport_size({'width':width,'height':height})
                        for screen in ['home','discovery','portfolio','results']:
                            navigate(page,screen)
                            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(name,width,screen)
                    assert not errors,errors
                    assert all(method=='GET' and url.startswith(origin+'/') for method,url in requests),requests
                    context.close()
                # Failures preserve saved text and stop mutation, no silent reset.
                context=browser.new_context();context.add_init_script("localStorage.setItem('market-ripple-alpha1-paper-v1','{broken');localStorage.setItem('market-ripple-alpha1-observations-v1','{broken');")
                page=context.new_page();page.goto(origin+'/alpha/#portfolio',wait_until='networkidle');assert page.locator('#practice-blocked').is_visible();assert page.locator('#practice-buy').is_disabled()
                navigate(page,'results');assert page.locator('#journal-blocked').is_visible();assert page.locator('#capture-form button').is_disabled()
                assert page.evaluate("localStorage.getItem('market-ripple-alpha1-paper-v1')")=='{broken';context.close()
                # Empty/failing data and Safari storage denial remain usable.
                context=browser.new_context();context.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('denied')}})")
                page=context.new_page();page.route('**/history.json',lambda route:route.fulfill(status=500,body='unavailable'));page.route('**/policy.json',lambda route:route.fulfill(status=500,body='unavailable'))
                page.goto(origin+'/alpha/#discovery',wait_until='networkidle');assert page.locator('#storage-warning').is_visible();assert page.locator('#match-empty').is_visible();assert page.locator('#pattern-empty').is_visible()
                navigate(page,'portfolio');page.check('#manual-consent');page.locator('#practice-buy').click();page.locator('#confirm-dialog button[value="confirm"]').click();expect(page.locator('#balances .mr-figure').first).to_have_text('£45.00')
                context.close();browser.close()
        finally:server.shutdown();server.server_close()
    print('PASS: '+args.browser+' ALPHA public bundle, navigation, themes, layouts, consent/balances/missing quotes/reset, frozen journal/later loss, private-import isolation, no uploads, corrupt backups and storage denial. Physical devices untested.')

if __name__=='__main__':main()
