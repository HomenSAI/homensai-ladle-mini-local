/* Acceptance scenario: operates the real screens and checks what the native database really stored. Test only. */
(function () {
  'use strict';
  const D = window.LadleDomain, I = window.LadleI18n;
  const q = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
  const load = () => { const r = JSON.parse(window.LadleNative.load()); if (!r.ok) throw Error('database: ' + r.error); return r; };
  const state = () => load().state, lang = () => document.documentElement.lang;
  const eq = (a, b, label) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw Error(label + ': got ' + x + ', expected ' + y); };
  const ok = (v, label) => { if (!v) throw Error(label); };
  async function until(fn, label, ms = 15000) { const end = Date.now() + ms; for (;;) { let v; try { v = fn(); } catch (_) { v = false; } if (v) return v; if (Date.now() > end) throw Error('timeout: ' + label); await new Promise(r => setTimeout(r, 25)); } }
  const get = (s, label) => { const el = q(s); if (!el) throw Error('missing ' + (label || s)); return el; };
  const act = (name, extra = '') => get(`[data-action="${name}"]${extra}`).click();
  const fire = (el, type) => el.dispatchEvent(new Event(type, { bubbles: true }));
  function fill(name, value) { const el = get(`[name="${name}"]`); if (el.disabled) throw Error('disabled ' + name); if (el.type === 'checkbox') { if (el.checked !== value) el.click(); return; } el.value = value; if (el.tagName === 'SELECT' && el.value !== value) throw Error('no option ' + value + ' in ' + name); fire(el, 'input'); fire(el, 'change'); }
  const submit = () => get('form[data-form] button[type=submit]').click();
  const modalOpen = () => q('#modal').open;
  async function pick(value) { await until(() => modalOpen() && q(`#modal [data-dialog="${value}"]`), 'dialog ' + value); q(`#modal [data-dialog="${value}"]`).click(); await until(() => !modalOpen() || !q(`#modal [data-dialog="${value}"]`) || q('#modal').returnValue === '', 'dialog closes'); }
  // The write must raise the revision by exactly one.
  async function saved(fn, label) { const before = load().revision; await fn(); await until(() => load().revision > before, 'saved: ' + label); eq(load().revision, before + 1, 'one write: ' + label); await new Promise(r => setTimeout(r, 30)); }
  // The operation must show this error and leave the stored data byte for byte as it was.
  async function refused(fn, code, label) {
    const before = JSON.stringify(load()), text = I[lang()]['error.' + code]; ok(text, 'known error ' + code);
    await fn(); await until(() => (q('#form-error')?.textContent === text) || (modalOpen() && q('#modal').textContent.includes(text)), 'error ' + code + ': ' + label);
    if (modalOpen()) { q('#modal [data-dialog="close"]').click(); await until(() => !modalOpen(), 'error closes'); }
    eq(JSON.stringify(load()) === before, true, 'data unchanged: ' + label);
  }
  const money = v => new Intl.NumberFormat(lang(), { style: 'currency', currency: 'EUR' }).format(v / 100);
  const shows = (sel, text, label) => ok(get(sel).textContent.includes(text), label + ': "' + get(sel).textContent.trim() + '" lacks "' + text + '"');
  async function leave() { if (modalOpen()) { q('#modal').close('cancel'); await until(() => !modalOpen(), 'close'); } }
  async function home() { await leave(); act('home'); await until(() => q('[data-action="new-event"]') || modalOpen(), 'home'); if (modalOpen()) await pick('yes'); await until(() => q('[data-action="new-event"]'), 'home'); }
  const event = title => state().events.find(e => e.title === title);
  async function openEvent(title) { await home(); act('event', `[data-id="${event(title).id}"]`); await until(() => q('[data-action="event-menu"]'), 'event'); }
  const orderOf = (title, last) => { const s = state(), c = s.customers.find(c => c.lastName === last), e = s.events.find(e => e.title === title); return s.orders.find(o => o.eventId === e.id && o.customerId === c.id); };
  async function openOrder(title, last) { await openEvent(title); act('order', `[data-id="${orderOf(title, last).id}"]`); await until(() => q('[data-action="edit-customer"]'), 'order'); }
  async function menu(value) { act('event-menu'); await pick(value); }
  async function newOrder(last, first, phone, lines) {
    act('new-order'); await until(() => q('[data-form="order"]'), 'order form');
    fill('lastName', last); fill('firstName', first); fill('phone', phone);
    for (let n = 0; n < lines.length; n++) { if (n) { act('add-line'); await until(() => q(`[name="lineWeight-${n}"]`), 'line'); } fill('lineItem-' + n, lines[n][0]); await until(() => q(`[name="lineWeight-${n}"]`), 'line'); fill('lineWeight-' + n, lines[n][1]); }
  }
  const PASSWORD = 'Test-Passwort 2026';
  const steps = {
    async setup() {
      eq(load().revision, 0, 'fresh database'); ok(!q('.nav-bottom'), 'wizard shown');
      for (const l of ['ru', 'en', 'de']) { fill('language', l); await until(() => lang() === l, 'language ' + l); shows('h1', I[l].welcome, 'wizard title'); }
      fill('name', ''); submit(); await until(() => q('#form-error').textContent === I.de['error.shopName'], 'name required');
      fill('name', 'Hofladen Test'); fill('owner', 'Bediener Test'); submit(); await until(() => q('[name="email"]'), 'step 2');
      fill('email', 'kaputt'); submit(); await until(() => q('#form-error').textContent === I.de['error.email'], 'email checked');
      fill('email', 'test@example.invalid'); fill('hours', 'Fr 17:00'); submit(); await until(() => q('[name="demo"]'), 'step 3');
      ok(!q('[name="demo"]').checked, 'samples are off by default');
      await saved(() => submit(), 'setup'); const s = state();
      eq([s.shop.name, s.shop.email, s.shop.hours, s.shop.currency], ['Hofladen Test', 'test@example.invalid', 'Fr 17:00', 'EUR'], 'shop');
      eq([s.catalog.length, s.catalog.filter(p => p.active).length, s.orders.length, s.customers.length, s.events.length], [91, 51, 0, 0, 0], 'catalog and no invented records');
      ok(s.catalog.filter(p => p.category === 'rabbit').every(p => !p.active), 'rabbit off'); ok(s.catalog.every(p => p.defaultPrice === null), 'no invented prices');
      ok(s.catalog.some(p => p.category === 'young_beef' && p.active) && s.catalog.some(p => p.category === 'veal'), 'young beef separate from veal');
    },
    async catalog() {
      await home(); act('catalog'); await until(() => q('[data-action="catalog-new"]'), 'catalog');
      act('catalog-new'); await until(() => q('[name="name-de"]'), 'form');
      fill('name-de', 'Eier Test'); fill('name-ru', 'Яйца тест'); fill('name-en', 'Eggs test'); fill('category', 'other'); fill('unit', 'pack'); fill('priceRaw', '4');
      await saved(() => submit(), 'new product'); const id = state().catalog.find(p => p.names.de === 'Eier Test').id;
      fill('catalogSearch', 'Яйца тест'); await until(() => all('.catalog-card').length === 1, 'search in another language');
      await saved(() => act('catalog-toggle'), 'switch off'); eq(state().catalog.find(p => p.id === id).active, false, 'off');
      fill('catalogStatus', 'inactive'); await until(() => q(`[data-catalog-id="${id}"]`), 'inactive filter'); await saved(() => act('catalog-toggle'), 'switch on');
      fill('catalogStatus', 'active'); await until(() => q(`[data-catalog-id="${id}"]`), 'active filter');
      act('catalog-edit'); await until(() => q('[name="priceRaw"]'), 'edit'); await refused(() => { fill('priceRaw', '4,999'); submit(); }, 'number', 'three price decimals');
      fill('priceRaw', '0'); await saved(() => submit(), 'zero price'); eq(state().catalog.find(p => p.id === id).defaultPrice, 0, 'zero is a price');
      act('catalog-delete'); await saved(() => pick('yes'), 'delete unused'); ok(!state().catalog.some(p => p.id === id), 'unused product is removed');
      fill('catalogSearch', '');
    },
    async dates() {
      const lamb = state().catalog.find(p => p.category === 'lamb' && p.active);
      for (const [title, date, price] of [['Lamm & Huhn', '2099-03-06', '45'], ['Zweiter Tag', '2099-03-07', '50']]) {
        await home(); act('new-event'); await until(() => q('[name="title"]'), 'date form'); fill('title', title); fill('date', date); fill('time', '17:30');
        act('catalog-pick'); await until(() => modalOpen() && q('[name="catalogChoice"]'), 'catalog choice'); fill('catalogChoice', lamb.id); fill('catalogEventPrice', price); await pick('add'); await until(() => q('[name="itemPrice-0"]')?.value === price, 'item');
        if (title === 'Lamm & Huhn') for (const [n, name, unit, p] of [[1, 'Hähnchen ganz', 'piece', '12,50'], [2, 'Eier 6er', 'pack', '4'], [3, 'Milch', 'litre', '1,20']]) { act('add-product'); await until(() => q(`[name="itemName-${n}"]`), 'row'); fill('itemName-' + n, name); fill('itemUnit-' + n, unit); fill('itemPrice-' + n, p); }
        await saved(() => submit(), 'date ' + title);
      }
      const [a, b] = state().events; eq(a.items.map(i => [i.unit, i.price]), [['kg', 4500], ['piece', 1250], ['pack', 400], ['litre', 120]], 'first date'); eq(b.items.map(i => i.price), [5000], 'second date has its own price');
      // Changing the catalog must not touch dates that already exist.
      act('catalog'); await until(() => q('[data-action="catalog-new"]'), 'catalog'); fill('catalogSearch', lamb.names.de); await until(() => q(`[data-catalog-id="${lamb.id}"]`), 'card');
      act('catalog-edit', `[data-id="${lamb.id}"]`); await until(() => q('[name="priceRaw"]'), 'edit'); fill('priceRaw', '99'); fill('name-de', 'Umbenannt'); await saved(() => submit(), 'catalog change');
      eq(state().events, [a, b], 'dates keep their copies');
    },
    async plan() {
      await openEvent('Lamm & Huhn'); const items = event('Lamm & Huhn').items;
      await newOrder('Testkunde', 'Mia', '+49 711 1', [[items[0].id, '1,5'], [items[1].id, '2']]);
      await until(() => q('#draft-total').textContent === money(9250), 'live total'); await saved(() => submit(), 'order');
      await openEvent('Lamm & Huhn'); shows('[data-testid="planned-total"]', money(9250), 'plan total'); const e = event('Lamm & Huhn');
      eq(D.summary(state(), e.id).plannedQuantities, { kg: 1500, piece: 2000 }, 'units are not added together');
      await openEvent('Zweiter Tag'); shows('[data-testid="planned-total"]', money(0), 'other date is untouched');
      await newOrder('Zweitkunde', 'Tom', '', [[event('Zweiter Tag').items[0].id, '0,333']]); await saved(() => submit(), 'second order'); eq(D.totalLines(orderOf('Zweiter Tag', 'Zweitkunde').lines), 1665, '0.333 kg x 50 EUR');
    },
    async invalid() {
      const e = event('Lamm & Huhn'), bad = [['1,5', 'wholeQuantity', 1], ['-1', 'number', 0], ['0', 'range', 0], ['1,2345', 'number', 0], ['1.000,5', 'number', 0], ['10000,1', 'range', 0], ['abc', 'number', 0], ['', 'number', 0]];
      for (const [value, code, item] of bad) { await openEvent('Lamm & Huhn'); await refused(async () => { await newOrder('Fehler', '', '', [[e.items[item].id, value]]); submit(); }, code, 'quantity "' + value + '"'); eq(q('[name="lastName"]').value, 'Fehler', 'input is kept'); }
      await openEvent('Lamm & Huhn'); await refused(async () => { await newOrder(' testkunde ', 'MIA', '+49 (711) 1', [[e.items[0].id, '1']]); submit(); }, 'duplicateCustomer', 'same customer twice');
      await openEvent('Lamm & Huhn'); act('new-order'); await until(() => q('[name="customerId"]'), 'form'); fill('customerId', orderOf('Lamm & Huhn', 'Testkunde').customerId); await until(() => !q('[name="lastName"]'), 'known customer'); fill('lineWeight-0', '1'); await refused(() => submit(), 'duplicateOrder', 'second order on one date');
      await openEvent('Lamm & Huhn'); await menu('edit'); await until(() => q('[name="itemName-0"]'), 'date form'); ok(q('[name="itemName-0"]').disabled && q('[name="itemUnit-0"]').disabled, 'ordered item is locked'); fill('itemName-3', 'Eier 6er'); await refused(() => submit(), 'duplicateItem', 'duplicate product name');
      await home();
    },
    async partial() {
      await openOrder('Lamm & Huhn', 'Testkunde'); const plan = orderOf('Lamm & Huhn', 'Testkunde').lines, e = event('Lamm & Huhn');
      ok(!q('[data-action="payment"]'), 'no payment before collection'); act('sale-form'); await until(() => q('[name="saleWeight-0"]'), 'sale form');
      eq(q('[name="saleWeight-0"]').value, '', 'plan is not assumed to be sold'); await refused(() => submit(), 'number', 'blank actual quantity');
      fill('saleWeight-0', '1,42'); fill('saleWeight-1', '1'); act('extra-sale'); await until(() => modalOpen() && q('[name="extraItem"]'), 'extra'); fill('extraItem', e.items[2].id); await pick('add'); await until(() => q('[name="saleWeight-2"]'), 'extra row'); fill('saleWeight-2', '1'); fill('complete', false);
      await until(() => q('#draft-total').textContent === money(8040), 'live sale total'); await saved(() => submit(), 'partial sale');
      const o = orderOf('Lamm & Huhn', 'Testkunde'); eq(o.lines, plan, 'preorder is unchanged'); eq([o.sale.complete, o.sale.lines.length, D.totalLines(o.sale.lines)], [false, 3, 8040], 'stored sale'); shows('[data-testid="order-sold-total"]', money(8040), 'sale on screen'); shows('.badge', I[lang()].partial, 'status');
    },
    async prepare() {
      await openEvent('Lamm & Huhn'); act('tab', '[data-tab="items"]'); await until(() => q('.product-card'), 'preparation'); const e = event('Lamm & Huhn');
      const rows = D.itemSummary(state(), e.id); eq(rows.map(r => [r.grams, r.soldGrams, r.remainingGrams]), [[1500, 1420, 80], [2000, 1000, 1000], [0, 1000, 0], [0, 0, 0]], 'plan / sold / remaining');
      const f = v => new Intl.NumberFormat(lang(), { maximumFractionDigits: 3 }).format(v); shows(`.product-card[data-id="${e.items[0].id}"]`, f(0.08) + ' kg', 'remaining on screen');
      act('item', `[data-id="${e.items[1].id}"]`); await until(() => q('.plan-actual'), 'item'); shows('main', 'Testkunde', 'customer listed');
    },
    async payment() {
      await openOrder('Lamm & Huhn', 'Testkunde'); const pay = async (v, m) => { act('payment'); await until(() => modalOpen() && q('[name="paid"]'), 'payment'); fill('paid', v); if (m) fill('paymentMethod', m); await pick('save'); };
      await refused(() => pay('80,41'), 'overpayment', 'more than sold'); await refused(() => pay('-5'), 'number', 'negative payment');
      for (let n = 0; n < 2; n++) { await saved(() => pay('50', 'cash'), 'payment'); shows('[data-testid="received-total"]', money(5000), 'received'); shows('main', money(3040), 'balance'); }
      eq(D.paymentSummary(orderOf('Lamm & Huhn', 'Testkunde')), { due: 8040, paid: 5000, balance: 3040, status: 'partPaid' }, 'entering 50 twice is still 50');
      await refused(async () => { act('clear-sale'); await pick('yes'); }, 'paymentFirst', 'paid sale cannot be cleared');
      act('sale-form'); await until(() => q('[name="saleWeight-0"]'), 'sale'); fill('saleWeight-0', '0'); fill('saleWeight-1', '0'); await refused(() => submit(), 'overpayment', 'sale below received money');
      await openEvent('Lamm & Huhn'); await refused(async () => { await menu('finish'); await pick('yes'); }, 'pendingClose', 'partial collection blocks closing');
    },
    async close() {
      await openOrder('Lamm & Huhn', 'Testkunde'); act('sale-form'); await until(() => q('[name="saleWeight-0"]'), 'sale'); eq(q('[name="saleWeight-0"]').value, '1.42', 'earlier quantity is shown'); act('copy-quantities'); await until(() => q('[name="saleWeight-0"]').value === '1.5', 'ordered quantities'); eq([q('[name="saleWeight-1"]').value, q('[name="saleWeight-2"]').value], ['2', '1'], 'extra item kept');
      fill('complete', true); await saved(() => submit(), 'final sale'); shows('[data-testid="order-sold-total"]', money(9650), 'cumulative, not added');
      await openEvent('Lamm & Huhn'); await saved(async () => { await menu('finish'); await pick('yes'); }, 'close'); ok(q('.banner.warning') && !q('[data-action="new-order"]'), 'closed date takes no orders');
      act('order'); await until(() => q('[data-action="payment"]'), 'order'); ok(!q('[data-action="sale-form"]') && !q('[data-action="edit-order"]') && !q('[data-action="clear-sale"]'), 'sale is locked');
      act('payment'); await until(() => modalOpen() && q('[name="paid"]'), 'payment'); fill('paid', '96,50'); fill('paymentMethod', 'card'); await saved(() => pick('save'), 'late payment'); eq(D.paymentSummary(orderOf('Lamm & Huhn', 'Testkunde')).status, 'paid', 'paid after closing');
      await openEvent('Lamm & Huhn'); await saved(async () => { await menu('copy'); await until(() => modalOpen() && q('[name="copyDate"]'), 'copy'); fill('copyDate', '2099-03-13'); await pick('save'); }, 'copy closed date');
      const copy = state().events[2]; eq([copy.closed, copy.items.length, state().orders.some(o => o.eventId === copy.id)], [false, 4, false], 'copy has products, no orders');
      await saved(async () => { await menu('delete'); await pick('yes'); }, 'delete empty date'); eq(state().events.length, 2, 'only the copy is gone');
      await openEvent('Lamm & Huhn'); await saved(async () => { await menu('reopen'); await pick('yes'); }, 'reopen');
    },
    async cancel() {
      await openOrder('Zweiter Tag', 'Zweitkunde'); await saved(async () => { act('cancel-order'); await pick('yes'); }, 'cancel'); eq(D.summary(state(), event('Zweiter Tag').id).plannedTotal, 0, 'cancelled is out of the plan');
      await saved(() => act('uncancel-order'), 'restore'); eq(D.summary(state(), event('Zweiter Tag').id).plannedTotal, 1665, 'back in the plan');
      act('edit-order'); await until(() => q('[name="lineWeight-0"]'), 'edit'); fill('lineWeight-0', '1'); fill('note', '<b>fett</b> & "Test"'); await saved(() => submit(), 'edit order'); ok(!q('main b') && q('main').textContent.includes('<b>fett</b>'), 'text is not run as markup');
      act('edit-customer'); await until(() => modalOpen() && q('[name="customerNote"]'), 'customer'); fill('phone', '0711 22'); await saved(() => pick('save'), 'customer'); eq(state().customers.find(c => c.lastName === 'Zweitkunde').phone, '0711 22', 'phone');
      // A used product may only be archived; the order keeps its text and price.
      const id = event('Zweiter Tag').items[0].catalogId, before = state().orders; act('catalog'); await until(() => q('[name="catalogSearch"]'), 'catalog'); fill('catalogSearch', 'Umbenannt'); await until(() => q(`[data-catalog-id="${id}"]`), 'card');
      await saved(async () => { act('catalog-delete', `[data-id="${id}"]`); await pick('yes'); }, 'archive'); eq([state().catalog.find(p => p.id === id).archived, state().catalog.length], [true, 91], 'archived, not deleted'); eq(state().orders, before, 'orders unchanged');
      fill('catalogStatus', 'archived'); await until(() => q('[data-action="catalog-restore"]'), 'archive list'); await saved(() => act('catalog-restore'), 'unarchive'); eq(state().catalog.find(p => p.id === id).active, false, 'returns switched off'); fill('catalogStatus', 'active'); fill('catalogSearch', '');
    },
    async lists() {
      await openEvent('Lamm & Huhn'); const e = event('Lamm & Huhn');
      for (const [last, kg, birds] of [['Ärger', '3', ''], ['Zander', '0,5', '4'], ['Adam', '', '1']]) { await openEvent('Lamm & Huhn'); await newOrder(last, 'X', '', [[e.items[0].id, kg], [e.items[1].id, birds]].filter(l => l[1])); await saved(() => submit(), last); }
      await openEvent('Lamm & Huhn'); const names = () => all('.order-card .name').map(x => x.textContent.split(',')[0]);
      eq(names(), ['Adam', 'Ärger', 'Testkunde', 'Zander'], 'by name'); fill('sort', 'grams'); await until(() => names()[0] === 'Adam' && names()[3] === 'Ärger', 'by weight, kg only'); act('direction'); await until(() => names()[0] === 'Ärger', 'descending');
      fill('sort', 'total'); await until(() => names()[0] === 'Ärger', 'by amount'); fill('product', e.items[2].id); await until(() => names().join() === 'Testkunde', 'extra purchases are found'); fill('product', ''); fill('status', 'open'); await until(() => names().length === 3, 'open'); fill('status', 'all'); fill('search', 'zan'); await until(() => names().join() === 'Zander', 'search'); act('direction');
    },
    async looks() {
      const orders = state().orders, fits = label => ok(document.documentElement.scrollWidth <= window.innerWidth + 1, 'no sideways scrolling: ' + label);
      for (const l of ['en', 'ru', 'de']) for (const skin of ['dark', 'paper', 'compact', 'light']) {
        act('settings'); await until(() => q('[data-action="appearance"]'), 'settings'); act('appearance'); await until(() => q('[name="language"]'), 'appearance');
        if (lang() !== l) await saved(() => fill('language', l), l); if (document.documentElement.dataset.skin !== skin) await saved(() => get(`[name="skin"][value="${skin}"]`).click(), skin);
        eq([state().shop.language, state().shop.skin], [l, skin], 'stored look'); fits('appearance ' + l + skin); await openEvent('Lamm & Huhn'); fits('date ' + l + skin); ok(!/undefined|\[object|NaN/.test(q('#app').textContent), 'texts ' + l + skin);
      }
      eq(state().orders, orders, 'looks never change orders');
    },
    async draft() {
      await home(); const before = JSON.stringify(load()); act('new-event'); await until(() => q('[name="title"]'), 'form'); fill('title', 'Unfertig'); fill('itemName-0', 'Käse'); fill('itemPrice-0', '3'); eq(JSON.stringify(load()), before, 'draft is not a record'); ok(JSON.parse(window.LadleNative.readDraft()).text.includes('Unfertig'), 'draft is on disk');
    },
    async rotated() { eq([q('[name="title"]').value, q('[name="itemPrice-0"]').value], ['Unfertig', '3'], 'form survives'); ok(document.documentElement.scrollWidth <= window.innerWidth + 1, 'fits'); },
    async resume() {
      ok(!event('Unfertig'), 'not confirmed by restart'); act('resume-draft'); await until(() => q('[name="title"]')?.value === 'Unfertig', 'resumed'); eq(q('[name="itemPrice-0"]').value, '3', 'price'); await saved(() => submit(), 'draft saved'); ok(event('Unfertig'), 'now a record'); eq(JSON.parse(window.LadleNative.readDraft()).text, '', 'draft removed');
    },
    async 'backup-cancel'() { await steps.backupForm(); submit(); await until(() => q('[data-form="backup"] button') && !q('[data-form="backup"] button').disabled && q('[name="password"]').value === '', 'cancel is harmless', 60000); ok(q('#toast').textContent !== I[lang()].backupSaved, 'no false success'); },
    async backupForm() { act('settings'); await until(() => q('[data-action="backup"]'), 'settings'); act('backup'); await until(() => q('[name="repeatPassword"]'), 'backup'); fill('password', PASSWORD); fill('repeatPassword', PASSWORD); },
    async backup() { await steps.backupForm(); fill('repeatPassword', PASSWORD + 'x'); await refused(() => submit(), 'passwordMatch', 'passwords differ'); fill('password', PASSWORD); fill('repeatPassword', PASSWORD); submit(); await until(() => q('#toast').textContent === I[lang()].backupSaved, 'backup saved', 60000); },
    async restoreForm(password) { act('settings'); await until(() => q('[data-action="restore"]'), 'settings'); act('restore'); await until(() => q('[data-action="pick-file"]'), 'restore'); act('pick-file'); await until(() => q('#file-status').textContent === I[lang()].fileSelected, 'file read', 60000); fill('password', password); },
    async 'restore-damaged'() { await steps.restoreForm(PASSWORD); await refused(() => submit(), 'decrypt', 'damaged backup'); await home(); },
    async 'restore-foreign'() { await steps.restoreForm(PASSWORD); await refused(() => submit(), 'data', 'not a backup'); await home(); },
    async restore() {
      const backup = JSON.stringify(state()); await openEvent('Zweiter Tag'); await newOrder('Nachher', '', '', [[event('Zweiter Tag').items[0].id, '1']]); await saved(() => submit(), 'change after backup'); ok(JSON.stringify(state()) !== backup, 'changed');
      await steps.restoreForm('Falsches Passwort'); await refused(() => submit(), 'decrypt', 'wrong password');
      fill('password', PASSWORD); const rev = load().revision; submit(); await until(() => modalOpen(), 'confirmation', 60000); eq(load().revision, rev, 'nothing before confirmation'); await pick('cancel'); await new Promise(r => setTimeout(r, 100)); eq(load().revision, rev, 'declined restore changes nothing');
      fill('password', PASSWORD); submit(); await until(() => modalOpen(), 'confirmation', 60000); await saved(() => pick('yes'), 'restore'); eq(JSON.stringify(D.clone(state())) === backup, true, 'everything as in the backup'); ok(!state().customers.some(c => c.lastName === 'Nachher'), 'replaced, not merged');
    },
    async 'photo-cancel'() { await steps.photoForm(); act('choose-photo'); await new Promise(r => setTimeout(r, 1500)); ok(!q('.catalog-editor-art img') && !modalOpen(), 'cancel is harmless'); await home(); },
    async photoForm() { await home(); act('catalog'); await until(() => q('[data-action="catalog-edit"]'), 'catalog'); act('catalog-edit'); await until(() => q('[data-action="choose-photo"]'), 'form'); },
    async photo() {
      await steps.photoForm(); act('choose-photo'); const img = await until(() => q('.catalog-editor-art img'), 'photo', 60000); await until(() => img.naturalWidth, 'decoded'); eq([img.naturalWidth, img.naturalHeight], [384, 512], 'turned upright and reduced');
      await saved(() => submit(), 'photo'); ok(state().catalog.filter(p => p.photo).length === 1, 'stored'); ok(q('.catalog-card img'), 'shown');
      const id = state().catalog.find(p => p.photo).id; act('catalog-edit', `[data-id="${id}"]`); await until(() => q('[data-action="remove-photo"]'), 'remove'); act('remove-photo'); await until(() => !q('.catalog-editor-art img'), 'drawing'); await saved(() => submit(), 'photo removed'); ok(!state().catalog.some(p => p.photo), 'gone');
    },
    async journal() { act('settings'); await until(() => q('[data-action="audit"]'), 'settings'); act('audit'); await until(() => all('article.card').length > 5, 'journal'); const a = state().audit; ok(a.every(r => r.actor === '' || r.actor === 'Bediener Test' || r.actor === 'local'), 'operator'); ok(a.some(r => r.action === 'savePayment') && !q('main').textContent.includes('audit.'), 'labels'); },
    async mark() { await home(); return JSON.stringify(state()); },
    async recover() {
      await until(() => q('[data-action="recover-history"]'), 'error screen'); ok(!q('.nav-bottom') && !q('[data-form="wizard"]'), 'neither an empty shop nor first-run setup'); const list = JSON.parse(window.LadleNative.recoveryList()); eq([list.ok, list.history.length], [true, 5], 'five earlier copies');
      act('recover-history'); await until(() => modalOpen() && q(`#modal [data-dialog="${list.history[0].revision}"]`), 'choices'); await pick(String(list.history[0].revision)); await pick('yes'); return 'reload';
    },
    async recovered() { await until(() => q('[data-action="new-event"]'), 'home'); const s = state(); eq(s.shop.name, 'Hofladen Test', 'shop is back'); eq(D.paymentSummary(orderOf('Lamm & Huhn', 'Testkunde')).status, 'paid', 'order is back'); },
    // 400 customers and 30 photos: close to a year of use, about 5 MB.
    async bulk() {
      let { revision, state: s } = load(); const e = s.events[1], photo = 'data:image/jpeg;base64,' + 'A'.repeat(150000), now = new Date().toISOString();
      for (let i = 0; i < 400; i++) { s.customers.push({ id: 'bulk-c' + i, firstName: 'B', lastName: 'Masse ' + String(i).padStart(3, '0'), phone: '', note: '' }); s.orders.push({ id: 'bulk-o' + i, eventId: e.id, customerId: 'bulk-c' + i, lines: [{ itemId: e.items[0].id, name: e.items[0].name, unit: 'kg', grams: 1000 + i, price: 5000 }], note: '', cancelled: false, sale: null, createdAt: now, updatedAt: now }); }
      s.catalog.slice(0, 30).forEach(p => { p.photo = photo; }); const r = JSON.parse(window.LadleNative.save(revision, JSON.stringify(s))); eq(r.ok, true, 'large save'); return 'bytes ' + JSON.stringify(s).length;
    },
    async big() {
      const t0 = performance.now(); await openEvent('Zweiter Tag'); const t1 = performance.now(); await newOrder('Nach Masse', '', '', [[event('Zweiter Tag').items[0].id, '1']]); const t2 = performance.now(), rev = load().revision; const t3 = performance.now(); submit(); await until(() => load().revision === rev + 1, 'saved in a large database', 60000); const t4 = performance.now();
      eq(state().catalog.filter(p => p.photo).length, 30, 'photos'); await openEvent('Zweiter Tag'); eq(all('.order-card').length, 50, 'first page'); act('more'); await until(() => all('.order-card').length === 100, 'more'); return 'open ' + Math.round(t1 - t0) + ' ms, read ' + Math.round(t3 - t2) + ' ms, save ' + Math.round(t4 - t3) + ' ms';
    }
  };
  window.Acceptance = { result: null, run(name) { window.Acceptance.result = null; Promise.resolve().then(() => steps[name]()).then(info => { window.Acceptance.result = JSON.stringify({ ok: true, info: info || '' }); }, error => { window.Acceptance.result = JSON.stringify({ ok: false, error: String(error && error.message || error) }); }); return true; } };
})();
