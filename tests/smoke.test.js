'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script, runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(([, attributes]) => !/\bsrc\s*=/i.test(attributes));
const source = scripts.map(([, , body]) => body).join('\n');

// Run selected production declarations and handlers without booting the app.
function readSource(pattern, description) {
  const match = source.match(pattern);
  assert.ok(match, `Missing ${description}`);
  return match[0];
}

function readFunction(name) {
  return readSource(new RegExp(`^  function ${name}\\([^\\n]*\\n[\\s\\S]*?^  }`, 'm'), name);
}

// Read the current literal declarations without running browser startup code.
function readLiteral(name, initializer) {
  const declaration = new RegExp(`\\bconst\\s+${name}\\s*=\\s*(${initializer});`);
  const match = source.match(declaration);
  assert.ok(match, `Missing literal declaration for ${name}`);
  const value = runInNewContext(`(${match[1]})`, {}, { timeout: 1000 });
  return JSON.parse(JSON.stringify(value));
}

function optionValues(markup) {
  return [...markup.matchAll(/<option\b[^>]*\bvalue="([^"]+)"/gi)].map(([, value]) => value);
}

let failures = 0;
function check(name, verify) {
  try {
    verify();
    console.log(`PASS ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`FAIL ${name}\n${error.message}`);
  }
}

check('index.html document integrity', () => {
  assert.match(html, /^<!doctype html>\s*<html\b/i);
  assert.match(html, /<head\b[^>]*>[\s\S]*?<title>[^<]+<\/title>[\s\S]*?<\/head>\s*<body\b/i);
  assert.match(html, /<\/body>\s*<\/html>\s*$/i);
  assert.ok(!/[\u0000\uFFFD]/.test(html), 'Unexpected null or replacement character');
  assert.doesNotMatch(html, /^(?:<{7}|={7}|>{7})(?:\s|$)/m, 'Unresolved merge markers');
  assert.equal([...html.matchAll(/<script\b/gi)].length, [...html.matchAll(/<\/script>/gi)].length);
  assert.match(html, /<script\b[^>]*\bid="kd-i18n"/);
});

check('inline JavaScript syntax', () => {
  assert.ok(scripts.length > 0, 'No inline scripts found');
  scripts.forEach(([, , body], index) => {
    new Script(body, { filename: `index.html (inline script ${index + 1})` });
  });
});

check('six languages in localization and both selectors', () => {
  const languages = ['en', 'te', 'hi', 'kn', 'ta', 'mr'];
  assert.deepEqual(readLiteral('languages', String.raw`\[[^;]*\]`), languages);
  const selectors = [...html.matchAll(/<select\b[^>]*\bdata-language-select\b[^>]*>([\s\S]*?)<\/select>/gi)];
  assert.equal(selectors.length, 2);
  selectors.forEach(([, options]) => assert.deepEqual(optionValues(options), languages));
});

check('translation key parity and interpolation across six languages', () => {
  const tables = [...source.matchAll(/(?:const dictionary = |Object\.assign\(dictionary, )(\{[\s\S]*?\n\s*\})(?:\))?;/g)];
  assert.equal(tables.length, 2, 'Expected the base dictionary and its extension');
  const languages = readLiteral('languages', String.raw`\[[^;]*\]`);
  const tokens = value => [...value.matchAll(/\{\w+\}/g)].map(([token]) => token).sort();
  for (const [, table] of tables) {
    const entries = Object.entries(JSON.parse(table));
    assert.ok(entries.length > 0);
    for (const [key, row] of entries) {
      assert.equal(key, key.trim().toLowerCase(), key);
      assert.ok(Array.isArray(row), key);
      assert.equal(row.length, languages.length, key);
      for (const [index, language] of languages.entries()) {
        const translation = row[index];
        const context = `${key} (${language})`;
        assert.ok(typeof translation === 'string' && translation.trim(), context);
        assert.deepEqual(tokens(translation), tokens(row[0]), context);
        if (tokens(key).length) assert.deepEqual(tokens(translation), tokens(key), context);
      }
    }
  }
});

check('HTML escaping and translated interpolation', () => {
  const escape = readSource(/^  const esc = .*;$/m, 'esc');
  const label = readSource(/^  const label = .*;$/m, 'label');
  const helpers = runInNewContext(`${escape}\n${label}\n({ esc, label })`, {
    t: (_key, values) => `From ${values.name}`,
  }, { timeout: 1000 });
  const payload = `<img src=x onerror="alert('x')">&`;
  const escaped = '&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;';
  assert.equal(helpers.esc(payload), escaped);
  assert.equal(helpers.label('From {name}', { name: payload }), `From ${escaped}`);
  assert.equal(helpers.esc(null), '');
  assert.equal(helpers.esc(0), '0');
});

check('OTP rejects missing, wrong and wrong-phone codes', () => {
  const handlers = readSource(/^  \$\('#sendOtp'\)\.onclick = [\s\S]*?^  \$\('#verifyOtp'\)\.onclick = [\s\S]*?^  };/m, 'OTP handlers');
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, { value: '', hidden: false, focus() {} });
    return elements.get(selector);
  };
  const gate = runInNewContext(`
    let otp, error, rolePrompt, verifiedPhone;
    ${readSource(/^  const validPhone = .*;$/m, 'validPhone')}
    ${handlers}
    ({ state: () => ({ otp, error, rolePrompt, verifiedPhone }) })
  `, {
    $, loginText() {},
    showRolePrompt(prompt) { gate.prompt = prompt; },
  }, { timeout: 1000 });
  const phone = $('#kdPhoneInput');
  const code = $('#kdOtpInput');
  const send = $('#sendOtp').onclick;
  const verify = $('#verifyOtp').onclick;
  phone.value = '123';
  send();
  assert.equal(gate.state().otp, undefined);
  phone.value = '0000000001';
  verify();
  assert.match(gate.state().error, /send an otp/i);
  send();
  const issued = gate.state().otp.code;
  code.value = issued === '1234' ? '4321' : '1234';
  verify();
  assert.match(gate.state().error, /enter the otp/i);
  assert.equal(gate.state().verifiedPhone, undefined);
  assert.equal(gate.prompt, undefined);
  code.value = issued;
  phone.value = '0000000002';
  verify();
  assert.match(gate.state().error, /send an otp/i);
  assert.equal(gate.state().verifiedPhone, undefined);
  assert.equal(gate.prompt, undefined);
  phone.value = '0000000001';
  verify();
  assert.equal(gate.state().verifiedPhone, phone.value);
  assert.equal(gate.state().otp, undefined);
  assert.equal(gate.prompt, 'Are you a farmer?');
});

check('zero quantities are excluded from the cart and shared orders', () => {
  const quantityField = html.match(/<input\b[^>]*\bname="quantity"[^>]*>/i);
  assert.ok(quantityField, 'Missing harvest quantity field');
  const minimum = quantityField[0].match(/\bmin="([^"]+)"/);
  assert.ok(minimum && Number(minimum[1]) > 0, 'Harvest form must reject zero');
  const product = { id: 'urea', price: 266 };
  const guards = runInNewContext(`
    ${readFunction('readCart')}
    ${readFunction('publicRecord')}
    ({ readCart, publicRecord })
  `, {
    cartKey: () => 'cart',
    localStorage: { getItem: () => JSON.stringify([
      { productId: 'urea', quantity: 0 }, { productId: 'urea', quantity: 1 },
    ]) },
    productById: id => id === product.id ? product : undefined,
    deliveryStates: ['Order Placed'],
    deliveryTimes: ['createdAt', 'dispatchedAt', 'deliveredAt'],
    stageTimes: ['createdAt', 'assignedAt', 'pickedUpAt'],
    statusInfo: { open: {} },
    mandiBaselines: { Paddy: 2450 },
    fleet: { truck: [], van: [] },
  }, { timeout: 1000 });
  const cart = guards.readCart('0000000001');
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 1);
  const harvest = { id: 'KD-test', createdAt: 1, status: 'open', crop: 'Paddy', price: 2450 };
  assert.equal(guards.publicRecord('harvest', { ...harvest, quantity: 0 }), null);
  assert.equal(guards.publicRecord('harvest', { ...harvest, quantity: 1 })?.quantity, 1);
  const input = { id: 'input-test', createdAt: 1, step: 0 };
  const item = { productId: product.id, unitPrice: product.price };
  assert.equal(guards.publicRecord('input', { ...input, items: [{ ...item, quantity: 0 }] }), null);
  assert.equal(guards.publicRecord('input', { ...input, items: [{ ...item, quantity: 1 }] })?.items[0].quantity, 1);
});

check('14 harvest crops and Turmeric starts the second desktop row', () => {
  const cropSelect = html.match(/<select\b[^>]*\bname="crop"[^>]*>([\s\S]*?)<\/select>/i);
  assert.ok(cropSelect, 'Missing crop selector');
  assert.deepEqual(optionValues(cropSelect[1]), [
    'Cotton', 'Red Gram', 'Chilli', 'Paddy', 'Chickpea', 'Maize', 'Groundnut',
    'Turmeric', 'Green Gram', 'Black Gram', 'Soybean', 'Bengal Gram', 'Wheat', 'Sunflower',
  ]);
  const baselines = readLiteral('mandiBaselines', String.raw`\{[^;]*\}`);
  assert.deepEqual(Object.keys(baselines).sort(), optionValues(cropSelect[1]).sort());
  assert.equal(baselines.Sunflower, 6850);
});

check('daily mandi estimates are stable per date and live prices require matching dates', () => {
  const { estimatedRate, parseMarketRates } = runInNewContext(
    ['hash', 'estimatedRate', 'parseMarketRates'].map(readFunction).join('\n') + '\n({estimatedRate, parseMarketRates})',
    {
      mandiBaselines: readLiteral('mandiBaselines', String.raw`\{[^;]*\}`),
      harvestCrops: ['Sunflower', 'Wheat'],
    },
  );
  const date = '2026-12-03';
  const day = Date.parse(date) / 86400000;
  assert.equal(estimatedRate('Sunflower', day), estimatedRate('Sunflower', day));
  assert.notEqual(estimatedRate('Sunflower', day), estimatedRate('Sunflower', day - 1));
  assert.ok(Math.abs(estimatedRate('Sunflower', day) - 6850) < 500);
  const records = [
    { commodity: 'Sunflower Seed', arrival_date: '03/12/2026', modal_price: '6900' },
    { commodity: 'Sunflower', arrival_date: date, modal_price: 7100 },
    { commodity: 'Sunflower', arrival_date: '02/12/2026', modal_price: 100 },
    { commodity: 'Wheat', arrival_date: date, modal_price: 'bad' },
    { commodity: 'Unknown', arrival_date: date, modal_price: 100 },
  ];
  assert.deepEqual([...parseMarketRates(records, date)].map(pair => Array.from(pair)), [['Sunflower', 7000]]);
});

check('50 active agri-input products across five categories', () => {
  const catalog = readLiteral('catalog', String.raw`\[[\s\S]*?\n\s*\]`);
  const expected = {
    seeds: 'cotton paddy-bpt-5204 maize chilli-teja tur-icpl-87119 groundnut-k6 turmeric-salem soybean-js335 bengal-jg11 okra-f1',
    fertilizer: 'urea dap npk-191919 mop zinc-sulphate vermicompost ssp magnesium-sulphate boron-20 bio-humic',
    protection: 'neem-1500 imidacloprid chlorantraniliprole mancozeb glyphosate pendimethalin sulphur-wdg trichoderma sticky-traps pheromone-traps',
    irrigation: 'inline-drip pvc-water hdpe-hose impact-nozzle venturi drip-filter pump-cable drip-fittings fogger-kit rain-gun',
    tools: 'battery-sprayer brass-sprayer tarpaulin sickle hand-weeder hanging-scale soil-meter jute-bags secateurs head-torch',
  };
  assert.equal(catalog.length, 50);
  for (const [category, ids] of Object.entries(expected)) {
    const products = catalog.filter(product => product.category === category);
    assert.deepEqual(products.map(product => product.id).sort(), ids.split(' ').sort(), category);
    products.forEach(product => {
      assert.ok(product.name?.trim(), `Missing name for ${product.id}`);
      assert.ok(Number.isFinite(product.price) && product.price > 0, `Invalid price for ${product.id}`);
    });
  }
});

check('ordered four-stage harvest and input workflows', () => {
  const harvest = readLiteral('statusInfo', String.raw`\{[^;]*\}`);
  assert.deepEqual(Object.entries(harvest).map(([key, { label, step }]) => [key, label, step]), [
    ['open', 'Listed', 0],
    ['truck', 'Assigned', 1],
    ['pickup', 'Picked Up', 2],
    ['paid', 'Paid', 3],
  ]);
  assert.deepEqual(readLiteral('deliveryStates', String.raw`\[[^;]*\]`), [
    'Order Placed', 'Dispatched', 'Delivered', 'Paid',
  ]);
});

check('fulfillment advances at exact deadlines and preserves early timestamps', () => {
  const minute = 60_000;
  const stageDelays = [0, 90 * minute, 1_440 * minute, 30 * minute];
  const stageOffsets = stageDelays.map((_, step) => stageDelays.slice(0, step + 1).reduce((sum, value) => sum + value, 0));
  const start = 1_750_000_000_000;
  const stageTimes = ['createdAt', 'assignedAt', 'pickedUpAt', 'paidAt'];
  const deliveryTimes = ['createdAt', 'dispatchedAt', 'deliveredAt', 'paidAt'];
  const advanceOrder = runInNewContext(readFunction('advanceOrder') + '\nadvanceOrder', {
    minute, stageDelays, stageOffsets, stageTimes, deliveryTimes,
    assignVehicle: (type, _order, assignedAt) => ({ vehicle: type, driver: 'Test Driver', assignedAt }),
  });
  for (const [type, timestamps] of [['truck', stageTimes], ['van', deliveryTimes]]) {
    let order = { createdAt: start };
    for (let step = 1; step < timestamps.length; step++) {
      const deadline = start + stageOffsets[step];
      const before = advanceOrder(order, step - 1, type, deadline - 1);
      assert.equal(before.step, step - 1);
      assert.equal(before.order[timestamps[step]], undefined);
      const reached = advanceOrder(before.order, before.step, type, deadline);
      assert.equal(reached.step, step);
      assert.equal(reached.order[timestamps[step]], deadline);
      assert.equal(reached.order.assignment.assignedAt, start + stageOffsets[1]);
      order = reached.order;
    }
    const legacy = { created: start, [timestamps[1]]: start + minute, [timestamps[2]]: start + 2 * minute };
    const migrated = advanceOrder(legacy, 2, type, start + 3 * minute);
    assert.equal(migrated.step, 0);
    assert.equal(migrated.order.createdAt, start);
    assert.equal(migrated.order[timestamps[1]], undefined);
    const early = { createdAt: start, scheduleVersion: 1, [timestamps[1]]: start + minute, [timestamps[2]]: start + 2 * minute, paidAt: start + 3 * minute };
    const afterReload = advanceOrder(JSON.parse(JSON.stringify(early)), 3, type, start + stageOffsets[3]);
    for (const time of timestamps) assert.equal(afterReload.order[time], early[time]);
  }
});

check('visible and dialable 1800-180-1551 helpline', () => {
  const anchor = html.match(/<a\b[^>]*\bid="kdHelplineBadge"[^>]*>([\s\S]*?)<\/a>/i);
  assert.ok(anchor, 'Missing farmer support link');
  assert.match(anchor[0], /\bhref="tel:18001801551"/);
  assert.match(anchor[1], /1800-180-1551/);
});

check('approved tokens for the five color families', () => {
  assert.doesNotMatch(html, /cdn\.tailwindcss\.com|fonts\.googleapis\.com|fonts\.gstatic\.com/);
  const palette = {
    white: '#FFFFFF',
    canvas: '#F0FDF4', 'green-tint': '#DCFCE7', green: '#16A34A',
    'blue-tint': '#E0F2FE', blue: '#0284C7',
    'yellow-tint': '#FEF9C3', yellow: '#CA8A04',
    ink: '#111827', secondary: '#374151',
  };
  const root = html.match(/:root\s*\{([^}]+)\}/);
  assert.ok(root, 'Missing :root palette');
  const tokens = [...root[1].matchAll(/--([\w-]+)\s*:\s*(#[0-9a-f]+)\s*;/gi)];
  assert.equal(tokens.length, Object.keys(palette).length, 'Unexpected number of palette declarations');
  assert.deepEqual(Object.fromEntries(tokens.map(([, name, value]) => [name, value.toUpperCase()])), palette);

  const approved = new Set(Object.values(palette));
  for (const [color] of html.matchAll(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![\w-])/gi)) {
    assert.ok(approved.has(color.toUpperCase()), `Unapproved hex color ${color}`);
  }
});

if (failures) process.exitCode = 1;
