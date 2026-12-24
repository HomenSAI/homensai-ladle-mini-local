"""Workflow-logic browser checks for Mini Local. Not Android; a fake bridge stands in for the native side.
Uses the exact self-contained preview with its real hash CSP and memory-backed storage.
"""
from pathlib import Path
import json,traceback
from playwright.sync_api import sync_playwright,expect
R=Path(__file__).resolve().parents[1];out=R/'reports';out.mkdir(exist_ok=True)
checks=[];errors=[];fatal=None;page=None

def check(name,fn):
    try:fn();checks.append({'name':name,'status':'passed'});print('PASS',name,flush=True)
    except Exception as ex:checks.append({'name':name,'status':'failed','error':str(ex)[:600]});print('FAIL',name,flush=True)

def eq(a,b):assert a==b,(a,b)
def act(name):page.locator('[data-action="'+name+'"]').first.click()
def pick(value):page.locator('#modal [data-dialog="'+value+'"]').click()
def state():return page.evaluate('JSON.parse(localStorage.getItem(LadleStorage.KEY)).state')
def draft():return page.evaluate('JSON.parse(localStorage.getItem(LadleStorage.DRAFT_KEY))')

def mount(browser,stored=None,native=None):
    p=browser.new_page(viewport={'width':412,'height':915});p.set_default_timeout(4000);p.on('pageerror',lambda e:errors.append(str(e)))
    p.evaluate('''initial=>{const data=initial||{};window.testStore=data;Object.defineProperty(window,'localStorage',{value:{getItem:k=>data[k]||null,setItem:(k,v)=>data[k]=String(v),removeItem:k=>delete data[k]}})}''',stored)
    if native:p.evaluate(native)
    p.set_content((R/'preview/Laedle-preview.html').read_text(encoding='utf-8'));return p

# A damaged native database: load fails, history is readable, writes are recorded for inspection.
DAMAGED='''()=>{window.calls=[];const ok=x=>JSON.stringify({ok:true,...x});window.LadleNative={
 load:()=>JSON.stringify({ok:false,error:'storage'}),save:(r,p)=>{calls.push(['save',r,p]);return ok({revision:r+1})},
 readDraft:()=>ok({text:''}),saveDraft:t=>{calls.push(['draft',t]);return ok({})},appearance:()=>{},
 recoveryList:()=>ok({revision:7,history:[{revision:6,at:1760000000000,valid:true}]}),restoreHistory:()=>ok({revision:8})}}'''

try:
 with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=mount(browser);page.wait_for_function('window.LadleAppReady===true')
    page.locator('[name=language]').select_option('en')
    for _ in range(3):page.get_by_test_id('wizard-next').click()
    check('home heading is translated, no fixed German label',lambda:expect(page.locator('main')).not_to_contain_text('Bestellbuch'))
    act('new-event');page.locator('[name=title]').fill('Evening');page.locator('[name=date]').fill('2099-01-10');page.locator('[name=time]').fill('17:00')
    for i,(name,unit,price) in enumerate([('Beef','kg','10'),('Eggs','pack','4')]):
        if i:act('add-product')
        page.locator(f'[name=itemName-{i}]').fill(name);page.locator(f'[name=itemUnit-{i}]').select_option(unit);page.locator(f'[name=itemPrice-{i}]').fill(price)
    page.get_by_test_id('save-event').click()
    act('new-order');page.locator('[name=lastName]').fill('Tester');page.locator('[name=lineWeight-0]').fill('2');page.get_by_test_id('save-order').click()
    act('sale-form');act('extra-sale');pick('add');page.locator('[name=saleWeight-1]').fill('3');act('copy-quantities')
    check('taking ordered quantities keeps already entered extra items',lambda:(expect(page.locator('[name=saleWeight-0]')).to_have_value('2'),expect(page.locator('[name=saleWeight-1]')).to_have_value('3')))
    page.locator('[name=saleWeight-0]').fill('1');page.locator('[name=complete]').uncheck();page.get_by_test_id('save-sale').click()
    check('partly collected order is not marked with the cancelled cross',lambda:expect(page.locator('.badge.partial')).not_to_contain_text('×'))
    act('sale-form');page.locator('[name=saleWeight-0]').fill('2');page.locator('[name=complete]').check();page.get_by_test_id('save-sale').click()
    act('back');act('event-menu');pick('finish');pick('yes');expect(page.locator('.banner.warning')).to_be_visible()
    act('event-menu')
    def copy_closed():
        pick('copy');page.locator('[name=copyDate]').fill('2099-01-10');pick('save');expect(page.locator('.banner.warning')).to_have_count(0)
        eq([(e['closed'],len(e['items'])) for e in state()['events']],[(True,2),(False,2)])
    check('assortment of a closed date can be copied to a new date',copy_closed)
    if page.locator('#modal').is_visible():page.keyboard.press('Escape')
    if len(state()['events'])==2:
        act('event-menu');pick('edit');page.locator('[name=title]').fill('A morning');page.locator('[name=time]').fill('09:00');page.locator('[name=time]').fill('18:30');page.get_by_test_id('save-event').click();act('home')
        check('dates on the same day are ordered by pickup time',lambda:eq(page.locator('.date-card .date-description > strong').all_inner_texts(),['Evening','A morning']))
    act('home') if page.locator('.nav-bottom').count() else None

    # Unfinished draft from an earlier start must not vanish because of an unrelated action.
    act('new-event');page.locator('[name=title]').fill('Draft date');page.locator('[name=itemName-0]').fill('Milk')
    stored=page.evaluate('window.testStore');page=mount(browser,stored);page.wait_for_function('window.LadleAppReady===true')
    act('settings');act('appearance');page.locator('[name=skin][value=dark]').check();expect(page.locator('html')).to_have_attribute('data-skin','dark');act('home')
    def draft_kept():
        act('resume-draft');expect(page.locator('[name=title]')).to_have_value('Draft date');eq(draft()['ui']['draft']['title'],'Draft date')
    check('changing the skin keeps an unfinished draft usable',draft_kept)
    stored=page.evaluate('window.testStore');page=mount(browser,stored);page.wait_for_function('window.LadleAppReady===true')
    def asks():
        act('new-event');expect(page.locator('#modal')).to_be_visible();pick('cancel');expect(page.locator('[data-action=resume-draft]')).to_be_visible();eq(draft()['ui']['draft']['title'],'Draft date')
    check('opening another form asks before replacing the unfinished draft',asks)
    def replaced():
        act('new-event');pick('yes');expect(page.locator('[name=title]')).to_have_value('');eq(draft(),None)
    check('confirmed replacement discards the old draft',replaced)

    # Damaged database: nothing may lead into the first-run wizard.
    page=mount(browser,None,DAMAGED);expect(page.locator('.error-box')).to_be_visible()
    act('recover-history');pick('close');page.wait_for_timeout(100)
    check('error screen does not overwrite the stored draft',lambda:eq(page.evaluate('calls.length'),0))
    act('emergency-restore');act('wizard-return')
    check('leaving emergency restore returns to the error screen, not to first-run setup',lambda:(expect(page.locator('[data-action=recover-history]')).to_be_visible(),expect(page.locator('[data-form=wizard]')).to_have_count(0)))
    act('emergency-restore') if page.locator('[data-action=emergency-restore]').count() else None
    check('system back from emergency restore stays on the error screen',lambda:(eq(page.evaluate('LadleBack()'),True),expect(page.locator('[data-action=recover-history]')).to_be_visible(),eq(page.evaluate('LadleBack()'),False)))
    check('damaged database was never written to',lambda:eq(page.evaluate('calls.length'),0))
    check('no page-level JavaScript exceptions',lambda:eq(errors,[]))
    browser.close()
except Exception as ex:
    fatal=str(ex);traceback.print_exc()
finally:
    report={'mode':'Desktop Chromium; exact preview CSP; in-memory persistence and fake native bridge; NOT Android','passed':sum(c['status']=='passed' for c in checks),'failed':sum(c['status']=='failed' for c in checks),'checks':checks,'pageErrors':errors,'fatalError':fatal}
    (out/'logic-ui-tests.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print(json.dumps({k:v for k,v in report.items() if k!='checks'},indent=2))
if fatal or report['failed']:raise SystemExit(1)
