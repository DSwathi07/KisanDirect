'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { mkdtemp, readFile, rm } = require('node:fs/promises');
const { createServer } = require('node:http');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { performance } = require('node:perf_hooks');
const { setTimeout: delay } = require('node:timers/promises');

async function startBrowser(browserPath) {
  let previousFailure;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const profile = await mkdtemp(join(tmpdir(), 'kd-browser-'));
    const args = [
      '--headless', '--no-first-run', '--disable-background-networking',
      '--enable-logging=stderr', '--remote-debugging-port=0',
      `--user-data-dir=${profile}`, 'about:blank',
    ];
    if (process.platform === 'linux') args.unshift('--disable-dev-shm-usage');
    const describeFailure = (reason, stderr = '') => new Error(
      `Browser debugger startup attempt ${attempt} failed on ${process.platform}: ${reason}\n`
      + `Executable: ${browserPath}\nArguments: ${JSON.stringify(args)}\n`
      + `Browser stderr (last 16 KiB):\n${stderr.trim() || '(empty)'}`,
    );
    let browser;
    try {
      browser = spawn(browserPath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    } catch (error) {
      await rm(profile, { recursive: true, force: true });
      throw describeFailure(error.message);
    }
    let stderr = '';
    let spawnError;
    let exit;
    browser.stderr.setEncoding('utf8');
    browser.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-16_384); });
    browser.once('error', error => { spawnError = error; });
    browser.once('exit', (code, signal) => { exit = { code, signal }; });
    const closed = new Promise(resolve => browser.once('close', resolve));
    const stop = async () => {
      if (!exit && browser.pid) browser.kill();
      await closed;
      await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
    };

    const deadline = performance.now() + 20_000;
    let readiness = 'waiting for a DevTools endpoint';
    try {
      while (!spawnError && !exit && performance.now() < deadline) {
        const activePort = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(error => {
          if (error.code !== 'ENOENT') throw error;
          return '';
        });
        const [portLine, socketPath] = activePort.trim().split(/\r?\n/);
        const fileEndpoint = /^\d+$/.test(portLine) && socketPath?.startsWith('/devtools/browser/')
          ? `ws://127.0.0.1:${portLine}${socketPath}` : '';
        const endpoint = fileEndpoint || stderr.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/\S+)/)?.[1];
        if (endpoint) {
          const { port } = new URL(endpoint);
          try {
            const response = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1_000) });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const version = await response.json();
            if (version.webSocketDebuggerUrl !== endpoint) throw new Error('unexpected browser WebSocket URL');
            if (!exit && !spawnError) {
              console.log(`Browser debugger ready on port ${port} (attempt ${attempt})`);
              return { port, stop, kill: () => browser.kill() };
            }
          } catch (error) {
            readiness = `DevTools /json/version probe failed on port ${port}: ${error.message}`;
          }
        }
        await delay(100);
      }
    } catch (error) {
      readiness = `reading debugger details failed: ${error.message}`;
    }

    const reason = spawnError?.message
      || (exit ? `exited before readiness (code ${exit.code}, signal ${exit.signal})` : readiness);
    await stop();
    const failure = describeFailure(reason, stderr);
    if (spawnError || attempt === 2) {
      if (previousFailure) throw new AggregateError([previousFailure, failure], 'Browser debugger did not start');
      throw failure;
    }
    console.warn(failure.message);
    console.warn('Retrying browser startup with a fresh profile');
    previousFailure = failure;
  }
}

async function connect(port) {
  const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then(r => r.json());
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  const pending = new Map();
  const errors = [];
  let counter = 0;
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  });
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++counter;
    pending.set(id, message => message.error ? reject(new Error(message.error.message)) : resolve(message.result));
    socket.send(JSON.stringify({ id, method, params }));
  });
  const run = async (fn, ...args) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  };
  await send('Runtime.enable');
  return { send, run, errors, close: () => socket.close() };
}

async function navigate(tab, url) {
  await tab.send('Page.navigate', { url });
  for (let attempt = 0; attempt < 100; attempt++) {
    await delay(50);
    if (await tab.run(() => document.readyState === 'complete' && Boolean(window.setKdLang))) return;
  }
  throw new Error('KisanDirect did not finish starting');
}

function signIn(role, phone, verifyErrors) {
  const $ = selector => document.querySelector(selector);
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  check($('#appShell').hidden && $('#appShell').inert, 'Gate must hide and disable the shell');
  $('#switchNumber').focus();
  check(document.activeElement !== $('#switchNumber'), 'Hidden shell received focus');
  const input = $('#kdPhoneInput');
  const otp = $('#kdOtpInput');
  const enter = control => control.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  if (verifyErrors) {
    input.value = '123';
    enter(input);
    check($('#loginError').textContent && $('#kdOtpWrap').hidden, 'Invalid phone accepted');
    const messages = new Set();
    for (const language of ['en', 'te', 'hi', 'kn', 'ta', 'mr']) {
      $('#gateLanguage').value = language;
      $('#gateLanguage').dispatchEvent(new Event('change'));
      check(document.documentElement.lang === language, `Gate selector failed for ${language}`);
      messages.add($('#loginError').textContent);
    }
    check(messages.size === 6 && input.value === '123', 'Gate error translation or retained input failed');
    window.setKdLang('en');
  }
  input.value = phone;
  enter(input);
  check(document.activeElement === otp, 'OTP control did not receive focus');
  const code = $('#kdSmsText').textContent.match(/\b\d{4}\b/)[0];
  otp.value = code === '1234' ? '4321' : '1234';
  enter(otp);
  check($('#loginRole').hidden && $('#loginError').textContent, 'Wrong OTP accepted');
  otp.value = code;
  enter(otp);
  if (role === 'buyer') $('#roleNo').click();
  $('#roleYes').click();
  check(!$('#appShell').hidden && $('#login-overlay').hidden, 'Role routing failed');
  check($('#farmerTabs').hidden === (role === 'buyer') && $('#partnerTabs').hidden === (role === 'farmer'), 'Incorrect role navigation');
}

async function checkout(mode) {
  const $ = selector => document.querySelector(selector);
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const count = () => Object.keys(JSON.parse(localStorage.getItem('kisandirect_input_orders') || '{}')).length;
  const previous = count();
  $('[data-product="urea"] [data-add-to-cart]').click();
  if (!$('#inputCheckout').open) $('#openCart').click();
  $('#buyCart').click();
  $('#confirmInputOrder').click();
  check($('#checkoutError').textContent && count() === previous, 'Incomplete checkout saved');
  for (const [field, value] of Object.entries({ name: 'Test Farmer', village: 'Test Village', districtState: 'Test District', pincode: '500001' })) {
    $(`#inputForm [name="${field}"]`).value = value;
  }
  $(`[name="paymentMethod"][value="${mode === 'Cash' ? 'Pay Cash' : 'Pay Online'}"]`).click();
  if (mode !== 'Cash') $(`[name="onlineMode"][value="${mode}"]`).click();
  if (mode === 'UPI') $('[name="upiId"]').value = 'synthetic@upi';
  if (mode === 'Net Banking') $('[name="bank"]').value = 'SBI';
  if (mode === 'Wallets') $('[name="wallet"]').click();
  const cartKey = 'kd-cart:0000000001';
  const cart = localStorage.getItem(cartKey);
  if (mode === 'Cash') {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'kisandirect_input_orders') throw new DOMException('Test write failure', 'QuotaExceededError');
      return setItem.call(this, key, value);
    };
    try {
      $('#confirmInputOrder').click();
      check(count() === previous && localStorage.getItem(cartKey) === cart && $('#checkoutError').textContent, 'Failed save lost the cart or its feedback');
    } finally {
      Storage.prototype.setItem = setItem;
    }
  }
  if (mode === 'UPI') {
    $('#confirmInputOrder').click();
    localStorage.setItem(cartKey, '[]');
    for (let attempt = 0; attempt < 40 && $('#confirmInputOrder').disabled; attempt++) await new Promise(resolve => setTimeout(resolve, 50));
    check(count() === previous && $('#checkoutError').textContent && $('#inputCheckout').open, 'Changed cart was charged or checkout was closed');
    localStorage.setItem(cartKey, cart);
  }
  $('#confirmInputOrder').click();
  const paymentDeadline = performance.now() + 7000;
  while ($('#confirmInputOrder').disabled && $('#inputCheckout').open && performance.now() < paymentDeadline) {
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  check(count() === previous + 1 && !$('#inputCheckout').open,
    `${mode} did not save and close (${$('#checkoutError').textContent || 'no checkout error'})`);
  check(!Object.values(localStorage).some(value => value.includes('synthetic@upi')), 'UPI ID persisted');
}

async function main() {
  const browserPath = process.env.KD_BROWSER;
  assert.ok(browserPath, 'Set KD_BROWSER to a Chromium executable');
  const markup = await readFile(join(__dirname, '..', 'index.html'));
  const server = createServer((_request, response) => {
    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; manifest-src blob:; img-src 'self' data:",
    });
    response.end(markup);
  });
  const tabs = [];
  let browser;
  let watchdog;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    browser = await startBrowser(browserPath);
    watchdog = setTimeout(() => { console.error('Browser workflows timed out after debugger startup'); browser.kill(); process.exit(1); }, 90_000);
    const url = `http://127.0.0.1:${server.address().port}/`;
    for (let index = 0; index < 2; index++) {
      tabs.push(await connect(browser.port));
      await navigate(tabs[index], url);
    }
    const [farmer, buyer] = tabs;
    for (const tab of tabs) {
      await tab.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    }
    await farmer.run(signIn, 'farmer', '0000000001', true);
    await buyer.run(signIn, 'buyer', '0000000002', false);
    await farmer.send('Page.bringToFront');
    const layout = await farmer.run(() => {
      const grid = document.querySelector('#farmer-panel [class*="lg:grid-cols-["]');
      const name = document.querySelector('#farmerForm [name="name"]');
      name.focus();
      const style = getComputedStyle(grid);
      const focus = getComputedStyle(name);
      return { display: style.display, columns: style.gridTemplateColumns.split(' ').length, outline: focus.outlineStyle, width: focus.outlineWidth };
    });
    assert.deepEqual(layout, { display: 'grid', columns: 2, outline: 'solid', width: '3px' }, 'Offline desktop layout and input focus ring');
    console.log('PASS OTP, keyboard activation, language gate, inert shell and both roles');
    for (const [tab, role] of [[farmer, 'farmer'], [buyer, 'buyer']]) {
      for (const [width, columns] of [[1280, 7], [800, 4], [650, 3], [360, 2]]) {
        await tab.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        assert.deepEqual(await tab.run(role => {
          const grid = document.querySelector(`#${role}Rates`);
          return [grid.children.length, grid.children[7].querySelector('dt').textContent,
            getComputedStyle(grid).gridTemplateColumns.split(' ').length];
        }, role), [14, 'Turmeric', columns]);
      }
      await tab.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    }
    await farmer.run(async () => {
      const grid = document.querySelector('#farmerRates');
      const badge = grid.parentElement.querySelector('[data-market-date]');
      const originalDay = badge.dateTime;
      const initial = grid.textContent;
      const configured = 'https://market.example.test/records?date={date}';
      localStorage.setItem('kd-agmarknet-url', configured);
      window.dispatchEvent(new Event('focus'));
      await new Promise(resolve => setTimeout(resolve, 100));
      if (grid.textContent !== initial || !badge.textContent) throw new Error('Blocked feed changed the offline rates');

      const RealDate = window.Date;
      const realFetch = window.fetch;
      const nextDay = new RealDate(RealDate.parse(originalDay) + 86400000).toISOString().slice(0, 10);
      let respond;
      window.fetch = (url, options) => {
        if (url.hostname !== 'market.example.test') return realFetch(url, options);
        if (url.searchParams.get('date') !== nextDay) throw new Error('Incorrect feed date');
        return new Promise(resolve => { respond = resolve; });
      };
      try {
        window.Date = class extends RealDate {
          constructor(...args) { super(...(args.length ? args : [`${nextDay}T00:00:00+05:30`])); }
        };
        window.dispatchEvent(new Event('focus'));
        if (badge.dateTime !== nextDay || grid.textContent === initial || !respond) throw new Error('Rates did not render on rollover while the feed was pending');
        respond({ ok: true, json: async () => ({ records: [
          { commodity: 'Sunflower', arrival_date: nextDay, modal_price: '7123' },
          { commodity: 'Cotton', arrival_date: originalDay, modal_price: '123' },
        ] }) });
        for (let attempt = 0; attempt < 20 && !grid.lastElementChild.textContent.includes('AGMARKNET'); attempt++) {
          await new Promise(resolve => setTimeout(resolve, 20));
        }
        if (!grid.lastElementChild.textContent.includes('7,123') || grid.firstElementChild.textContent.includes('AGMARKNET')) throw new Error('Live rate merge failed');
      } finally {
        window.fetch = realFetch;
        window.Date = RealDate;
        localStorage.removeItem('kd-agmarknet-url');
        window.dispatchEvent(new Event('focus'));
      }
      const cropLabels = new Set();
      for (const language of ['en', 'te', 'hi', 'kn', 'ta', 'mr']) {
        window.setKdLang(language);
        cropLabels.add(grid.lastElementChild.querySelector('dt').textContent);
      }
      window.setKdLang('en');
      if (cropLabels.size !== 6) throw new Error('Sunflower is missing translations');
    });
    await buyer.run(() => {
      const form = document.querySelector('#millRateForm');
      form.elements.crop.value = 'Sunflower';
      form.elements.rate.value = '7011';
      form.requestSubmit();
      if (!document.querySelector('#buyerRates').lastElementChild.textContent.includes('7,011')) throw new Error('Buyer override did not render immediately');
    });
    assert.ok(await farmer.run(async () => {
      const card = () => document.querySelector('#farmerRates').lastElementChild.textContent;
      for (let attempt = 0; attempt < 40 && !card().includes('7,011'); attempt++) await new Promise(resolve => setTimeout(resolve, 50));
      return card().includes('7,011');
    }), 'Buyer override did not reach farmer tab');
    console.log('PASS responsive 14-crop grid, market date rollover, blocked and fixture live feed, translations and cross-tab override');
    await farmer.run(() => {
      document.querySelector('#call-tab').click();
      const sms = document.querySelector('#smsForm');
      sms.elements.phone.value = '0000000001';
      sms.elements.message.value = 'Test Farmer, Test Village, 0 Quintals Cotton';
      const before = localStorage.getItem('kisandirect_orders');
      sms.requestSubmit();
      if (before !== localStorage.getItem('kisandirect_orders')) throw new Error('SMS accepted zero quantity');
      if (!document.querySelector('#smsFeedback').textContent || !sms.elements.message.value) throw new Error('SMS validation feedback or retry data missing');
      const feedback = new Set();
      for (const language of ['en', 'te', 'hi', 'kn', 'ta', 'mr']) {
        window.setKdLang(language);
        feedback.add(document.querySelector('#smsFeedback').textContent);
      }
      if (feedback.size !== 6) throw new Error('SMS feedback did not update in all six languages');
      window.setKdLang('en');
      document.querySelector('#farmer-tab').click();
      const form = document.querySelector('#farmerForm');
      for (const [name, value] of Object.entries({ name: '<img src=x onerror=alert(1)>', village: 'Test Village', crop: 'Cotton', quantity: '2' })) form.elements[name].value = value;
      form.requestSubmit();
      if (!document.querySelector('#farmerOrders').textContent.includes('<img src=x onerror=alert(1)>') || document.querySelector('#farmerOrders img')) throw new Error('Harvest rendering did not escape the name');
      document.querySelector('#store-tab').click();
    });
    await buyer.run(async () => {
      for (let attempt = 0; attempt < 40 && ![...document.querySelectorAll('[data-pickup-status="open"]')].some(button => button.closest('article')?.textContent.includes('Test Village')); attempt++) await new Promise(resolve => setTimeout(resolve, 50));
      const item = [...document.querySelectorAll('[data-pickup-status="open"]')].find(button => button.closest('article')?.textContent.includes('Test Village'));
      if (!item) throw new Error('Buyer did not receive the listing');
      const id = item.dataset.id;
      const paidBefore = document.querySelector('#statPaid').textContent;
      item.click();
      for (const stage of ['truck', 'pickup']) document.querySelector(`[data-id="${id}"][data-pickup-status="${stage}"]`).click();
      const paid = localStorage.getItem('kisandirect_orders');
      if (JSON.parse(paid).find(order => order.id === id).status !== 'paid' || document.querySelector('#statPaid').textContent === paidBefore) throw new Error('Paid harvest or KPI did not update');
      document.querySelector('#buyerOrders').append(item);
      item.click();
      item.remove();
      if (localStorage.getItem('kisandirect_orders') !== paid) throw new Error('Stale harvest action changed the paid record');
    });
    assert.ok(await farmer.run(() => {
      document.querySelector('#openCart').click();
      const blocked = document.querySelector('#inputCheckout').open && document.querySelector('#buyCart').disabled;
      document.querySelector('#cancelInput').click();
      return blocked;
    }), 'Empty cart must block checkout');
    for (const mode of ['Cash', 'UPI', 'Net Banking', 'Wallets']) await farmer.run(checkout, mode);
    await buyer.run(async () => {
      document.querySelector('#delivery-tab').click();
      const orders = JSON.parse(localStorage.getItem('kisandirect_input_orders'));
      const id = Object.values(orders).find(order => order.farmerPhone === '0000000001').id;
      const button = step => document.querySelector(`[data-input-id="${id}"][data-input-step="${step}"]`);
      for (let attempt = 0; attempt < 40 && !button(0); attempt++) await new Promise(resolve => setTimeout(resolve, 50));
      for (const step of [0, 1, 2]) button(step).click();
      if (JSON.parse(localStorage.getItem('kisandirect_input_orders'))[id].step !== 3) throw new Error('Input order did not reach paid');
    });
    console.log('PASS cross-tab harvest and delivery, escaped listing, SMS validation and four checkout modes');
    for (const tab of tabs) {
      await tab.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 780, deviceScaleFactor: 1, mobile: true });
      const count = await tab.run(() => {
        const labels = new Set();
        const buyer = !document.querySelector('#partnerTabs').hidden;
        document.querySelector(buyer ? '#buyer-tab' : '#farmer-tab').click();
        const panel = buyer ? '#buyer-panel' : '#farmer-panel';
        const grid = document.querySelector(`${panel} [class*="lg:grid-cols-["]`);
        if (getComputedStyle(grid).gridTemplateColumns.split(' ').length !== 1) throw new Error('Mobile grid did not stack');
        document.querySelector(buyer ? '#delivery-tab' : '#store-tab').click();
        for (const language of ['en', 'te', 'hi', 'kn', 'ta', 'mr']) {
          const selector = document.querySelector('#appShell [data-language-select]');
          selector.value = language;
          selector.dispatchEvent(new Event('change'));
          if (document.documentElement.lang !== language) throw new Error(`App selector failed for ${language}`);
          if (document.documentElement.scrollWidth > 360) throw new Error(`Horizontal overflow for ${language}`);
          labels.add(document.querySelector('[role="tab"][aria-selected="true"]').textContent.trim());
        }
        return labels.size;
      });
      assert.equal(count, 6, 'Role tab label translations');
    }
    await navigate(farmer, url);
    assert.ok(await farmer.run(() => !document.querySelector('#appShell').hidden));
    assert.ok(await farmer.run(() => {
      document.querySelector('#switchNumber').click();
      return document.querySelector('#appShell').inert && !sessionStorage.getItem('kisandirect_session');
    }));
    for (const tab of tabs) assert.deepEqual(tab.errors, [], 'Uncaught browser exceptions');
    console.log('PASS populated role language switching, reload and logout');
  } finally {
    clearTimeout(watchdog);
    tabs.forEach(tab => tab.close());
    server.close();
    await browser?.stop();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
