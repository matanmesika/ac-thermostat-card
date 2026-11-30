const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'); const vm = require('node:vm'); const path = require('node:path');
const elements = new Map();
const ctx = vm.createContext({
  HTMLElement: class { constructor() { this.style = { setProperty() {} }; } attachShadow() { this.shadowRoot = { addEventListener() {}, querySelector() { return null; }, innerHTML: '', activeElement: null }; } dispatchEvent() { return true; } setAttribute() {} getBoundingClientRect() { return { top: 0, bottom: 400, height: 400 }; } },
  HTMLInputElement: class {}, Element: class {}, customElements: { get: (n) => elements.get(n), define: (n, v) => elements.set(n, v) },
  window: { addEventListener() {}, removeEventListener() {}, innerHeight: 800 }, console: { info() {} }, setTimeout: (f) => 0, requestAnimationFrame: (f) => 0, clearTimeout() {}, Date, document: { createElement: () => ({}), querySelector: () => null }, CustomEvent: class {},
});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../dist/ac-thermostat-card.js'), 'utf8'), ctx);
const get = (n) => vm.runInContext(n, ctx);

test('config validation', () => {
  const v = get('validateConfig');
  assert.doesNotThrow(() => v({ entity: 'climate.a', maintenance: { starts: 'counter.x', work_hours: 'sensor.h', last_clean: 'input_datetime.d', reset: 'script.r', starts_limit: 150 }, schedule: { tag: 'ac_1' } }));
  assert.throws(() => v({ entity: 'light.a' }));
  assert.throws(() => v({ entity: 'climate.a', maintenance: { reset: 'light.x' } }));
  assert.throws(() => v({ entity: 'climate.a', maintenance: { hours_limit: 0 } }));
  assert.throws(() => v({ entity: 'climate.a', schedule: { tag: 'bad tag' } }));
});

test('diagnostics resolve from the climate device only', () => {
  const entries = [
    { entity_id: 'climate.ac_2', device_id: 'd' },
    { entity_id: 'binary_sensor.ac_problem', device_id: 'd' }, { entity_id: 'binary_sensor.ac_compressor', device_id: 'd' },
    { entity_id: 'sensor.ac_fan_speed', device_id: 'd' }, { entity_id: 'sensor.ac_outdoor_fan_speed', device_id: 'd' },
    { entity_id: 'sensor.ac_outdoor_temperature', device_id: 'd' }, { entity_id: 'sensor.other_coil_temperature', device_id: 'x' },
  ];
  const r = get('resolveDiagnostics')('climate.ac_2', entries, { coil: 'sensor.my_coil' });
  assert.equal(r.problem, 'binary_sensor.ac_problem');
  assert.equal(r.fan_speed, 'sensor.ac_fan_speed');
  assert.equal(r.outdoor_fan_speed, 'sensor.ac_outdoor_fan_speed');
  assert.equal(r.coil, 'sensor.my_coil');
  assert.equal(r.return_air, undefined);
});

test('schedule build and edit round-trip, off at the end time, tag kept', () => {
  const draft = { days: ['sun', 'mon'], start: '06:30', stop: '08:00', mode: 'heat', temperature: 24, fan: 'low' };
  const item = get('buildSchedule')('climate.ac', draft, 'ac_tag');
  assert.deepEqual(JSON.parse(JSON.stringify(item.weekdays)), ['sun', 'mon']);
  assert.equal(item.timeslots.length, 2);
  assert.equal(item.timeslots[1].start, '08:00:00');
  assert.equal(item.timeslots[1].actions[0].service_data.hvac_mode, 'off');
  assert.deepEqual(JSON.parse(JSON.stringify(item.tags)), ['ac_tag']);
  const back = get('draftFrom')({ schedule_id: 'x', ...item });
  assert.equal(back.start, '06:30'); assert.equal(back.stop, '08:00'); assert.equal(back.mode, 'heat'); assert.equal(back.temperature, 24); assert.equal(back.fan, 'low');
  const all = get('buildSchedule')('climate.ac', { ...draft, days: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], mode: 'fan_only' }, '');
  assert.deepEqual(JSON.parse(JSON.stringify(all.weekdays)), ['daily']);
  assert.equal(all.timeslots[0].actions.some((a) => a.service === 'climate.set_temperature'), false);
  assert.equal(all.tags, undefined);
});

test('filter status uses the worse of starts and hours', () => {
  const f = get('filterStatus');
  assert.equal(f(50, 150, 20, 125).level, 'ok');
  assert.equal(f(128, 150, 20, 125).level, 'soon');
  assert.equal(f(10, 150, 130, 125).level, 'due');
  assert.equal(f(undefined, undefined, undefined, undefined).level, 'unknown');
});

test('card renders main view and popups, escapes names', () => {
  const C = elements.get('ac-thermostat-card');
  const c = new C();
  c.setConfig({ entity: 'climate.ac', name: '<b>x</b>', maintenance: { starts: 'counter.s', work_hours: 'sensor.h' } });
  c._hass = { language: 'he', states: { 'climate.ac': { state: 'cool', attributes: { hvac_modes: ['off', 'cool', 'heat'], fan_modes: ['auto', 'low'], temperature: 23, current_temperature: 25 } }, 'counter.s': { state: '149', attributes: {} }, 'sensor.h': { state: '10', attributes: {} } } };
  c._render(); let h = c.shadowRoot.innerHTML;
  assert.ok(h.includes('&lt;b&gt;x&lt;/b&gt;') && !h.includes('<b>x</b>'));
  assert.ok(h.includes('dir="rtl"'));
  c.getBoundingClientRect = () => ({ top: 0, bottom: 500, left: 0, right: 400, height: 500 }); c.style = { setProperty() {} }; c._sheet = 'maintenance'; c._render(); h = c.shadowRoot.innerHTML; assert.ok(h.includes('sheet-layer') && !h.includes('class="tabs"'));
  assert.ok(h.includes('149 / 150'));
  c._sheet = 'schedule'; c._schedulerMissing = true; c._render();
  assert.ok(c.shadowRoot.innerHTML.includes('Scheduler'));
});

test('medium and compact layouts render their own controls', () => {
  const C = elements.get('ac-thermostat-card');
  for (const layout of ['medium', 'compact']) {
    const c = new C();
    c.setConfig({ entity: 'climate.ac', layout });
    c._hass = { language: 'en', states: { 'climate.ac': { state: 'heat', attributes: { hvac_modes: ['off', 'cool', 'heat', 'dry'], temperature: 23, current_temperature: 21 } } } };
    c._render(); const h = c.shadowRoot.innerHTML;
    assert.ok(h.includes('layout-' + layout));
    assert.ok(!h.includes('class="dial"'));
    assert.ok(h.includes('23°'));
    if (layout === 'compact') assert.ok(h.includes('data-action="more"'));
    else assert.ok(h.includes('seg icons') && h.includes('--m:var(--ac-card-dry-color'));
  }
  assert.throws(() => new C().setConfig({ entity: 'climate.ac', layout: 'huge' }));
});

test('optional logo must be a local URL', () => {
  const v = get('validateConfig');
  v({ entity: 'climate.ac', logo: '/local/tadiran-logo.webp' });
  assert.throws(() => v({ entity: 'climate.ac', logo: 'https://example.com/logo.png' }));
});

test('brand logo comes with the card, chosen by the manufacturer; none hides it', () => {
  const C = elements.get('ac-thermostat-card');
  const c = new C();
  const hass = (maker) => ({ language: 'en', states: { 'climate.ac': { state: 'off', attributes: { hvac_modes: ['off', 'cool'] } } }, entities: { 'climate.ac': { device_id: 'd1' } }, devices: { d1: { manufacturer: maker } } });
  c.setConfig({ entity: 'climate.ac' }); c._hass = hass('Tadiran');
  assert.match(c._logo, /^data:image\/webp;base64,/);
  c._render(); assert.ok(c.shadowRoot.innerHTML.includes('class="badge"'));
  c._hass = hass('Electra'); assert.equal(c._logo, '');
  c.setConfig({ entity: 'climate.ac', logo: 'none' }); c._hass = hass('Tadiran'); assert.equal(c._logo, '');
  c.setConfig({ entity: 'climate.ac', logo: '/local/x.webp' }); assert.equal(c._logo, '/local/x.webp');
});
