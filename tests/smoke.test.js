'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script, runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(([, attributes]) => !/\bsrc\s*=/i.test(attributes));
const source = scripts.map(([, , body]) => body).join('\n');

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

check('13 harvest crop values', () => {
  const cropSelect = html.match(/<select\b[^>]*\bname="crop"[^>]*>([\s\S]*?)<\/select>/i);
  assert.ok(cropSelect, 'Missing crop selector');
  assert.deepEqual(optionValues(cropSelect[1]).sort(), [
    'Bengal Gram', 'Black Gram', 'Chickpea', 'Chilli', 'Cotton', 'Green Gram',
    'Groundnut', 'Maize', 'Paddy', 'Red Gram', 'Soybean', 'Turmeric', 'Wheat',
  ]);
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

check('visible and dialable 1800-180-1551 helpline', () => {
  const anchor = html.match(/<a\b[^>]*\bid="kdHelplineBadge"[^>]*>([\s\S]*?)<\/a>/i);
  assert.ok(anchor, 'Missing farmer support link');
  assert.match(anchor[0], /\bhref="tel:18001801551"/);
  assert.match(anchor[1], /1800-180-1551/);
});

check('approved tokens for the five color families', () => {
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
