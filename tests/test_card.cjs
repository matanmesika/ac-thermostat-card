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

test('schedules are saved and removed through the scheduler REST API, overnight allowed', async () => {
  const calls = [];
  const card = new (elements.get('ac-thermostat-card'))();
  card._config = { entity: 'climate.ac', schedule: { tag: 'ac' } };
  card._hass = { callApi: async (m, p, d) => { calls.push([m, p, d]); return {}; }, callWS: async (m) => { if (m.type === 'scheduler') return []; throw new Error('Unknown command.'); } };
  card._render = () => {}; card._loadSchedules = async () => {};
  card._draft = { days: ['sun'], start: '23:00', stop: '07:00', mode: 'cool', temperature: 24 };
  await card._saveDraft();
  assert.equal(calls[0][0], 'POST'); assert.equal(calls[0][1], 'scheduler/add');
  assert.equal(calls[0][2].timeslots[0].start, '23:00:00');
  card._draft = { id: 'abc', days: ['sun'], start: '07:00', stop: '09:00', mode: 'cool' };
  await card._saveDraft();
  assert.equal(calls[1][1], 'scheduler/edit'); assert.equal(calls[1][2].schedule_id, 'abc');
  await card._deleteSchedule('abc');
  assert.deepEqual(JSON.parse(JSON.stringify(calls[2])), ['POST', 'scheduler/remove', { schedule_id: 'abc' }]);
  card._draft = { days: ['sun'], start: '07:00', stop: '07:00', mode: 'cool' };
  await card._saveDraft();
  assert.equal(calls.length, 3);
});

function fakeHass(states, related) {
  const ws = [], api = [];
  let n = 0;
  return { ws, api, states, callWS: async (m) => {
    ws.push(m);
    if (m.type.endsWith('/create')) { const id = m.name; const d = m.type.split('/')[0]; states[`${d}.${id}`] = { state: '0', attributes: {} }; n++; return { id }; }
    if (m.type === 'config/entity_registry/update') return { entity_entry: { entity_id: m.new_entity_id || m.entity_id } };
    if (m.type === 'search/related') return related || {};
    return {};
  }, callApi: async (method, p, body) => { api.push([method, p, body]); return {}; } };
}

test('maintenance setup creates the missing helpers and one counting automation per AC', async () => {
  const h = fakeHass({ 'climate.living_ac': { state: 'off', attributes: { friendly_name: 'Living AC' } } });
  const { config } = await get('ensureMaintenance')(h, 'climate.living_ac');
  assert.deepEqual(JSON.parse(JSON.stringify(config)), { starts: 'counter.living_ac_filter_runs', work_hours: 'input_number.living_ac_work_hours', last_clean: 'input_datetime.living_ac_last_filter_clean' });
  assert.deepEqual(h.ws.filter((m) => m.type.endsWith('/create')).map((m) => m.type), ['counter/create', 'input_number/create', 'input_datetime/create', 'input_datetime/create']);
  assert.equal(h.api.length, 1);
  assert.equal(h.api[0][1], 'config/automation/config/ac_card_maintenance_living_ac');
  const auto = h.api[0][2];
  assert.match(JSON.stringify(auto), /counter\.increment/);
  assert.match(JSON.stringify(auto), /input_number\.living_ac_work_hours/);
});

test('maintenance setup reuses existing helpers and does not count twice', async () => {
  const states = { 'climate.ac': { state: 'off', attributes: {} }, 'counter.ac_filter_runs': { state: '5', attributes: {} }, 'input_number.ac_work_hours': { state: '1', attributes: {} }, 'input_datetime.ac_last_filter_clean': { state: '', attributes: {} }, 'input_datetime.ac_run_started': { state: '', attributes: {} } };
  const h = fakeHass(states, { automation: ['automation.my_own_counter'] });
  const { log } = await get('ensureMaintenance')(h, 'climate.ac');
  assert.equal(h.ws.filter((m) => m.type.endsWith('/create')).length, 0);
  assert.equal(h.api.length, 0);
  assert.match(log.join(' '), /already done by automation\.my_own_counter/);
});

test('maintenance setup uses the helpers picked in the card and counts into them', async () => {
  const states = { 'climate.ac': { state: 'off', attributes: {} }, 'counter.my_runs': { state: '7', attributes: {} }, 'input_number.my_hours': { state: '2', attributes: {} } };
  const h = fakeHass(states);
  const { config } = await get('ensureMaintenance')(h, 'climate.ac', 'AC', { starts: 'counter.my_runs', work_hours: 'input_number.my_hours' });
  assert.equal(config.starts, 'counter.my_runs');
  assert.equal(config.work_hours, 'input_number.my_hours');
  assert.deepEqual(h.ws.filter((m) => m.type.endsWith('/create')).map((m) => m.type), ['input_datetime/create', 'input_datetime/create']);
  const auto = JSON.stringify(h.api[0][2]);
  assert.match(auto, /counter\.my_runs/);
  assert.match(auto, /input_number\.my_hours/);
  assert.doesNotMatch(auto, /ac_filter_runs|ac_work_hours/);
});

test('maintenance automation: messages on start, stop and a due filter, for this AC only', () => {
  const h = { starts: 'counter.x_filter_runs', work_hours: 'input_number.x_work_hours', last_clean: 'input_datetime.x_last_filter_clean', started: 'input_datetime.x_run_started' };
  const plain = get('maintenanceAutomation')('climate.x', 'Living AC', h);
  assert.deepEqual([...plain.triggers.map((x) => x.id)], ['start', 'stop']);
  assert.ok(!JSON.stringify(plain).includes('notify'));
  const a = get('maintenanceAutomation')('climate.x', 'Living AC', h, { notify: ['notify.phone', 'notify.mobile_app_b'], starts_limit: 100, hours_limit: 90, isEntity: (t) => t === 'notify.phone' });
  assert.deepEqual([...a.triggers.map((x) => x.id)], ['start', 'stop', 'filter_check']);
  const json = JSON.stringify(a);
  assert.match(json, /climate\.x' in \(s\.attributes\.entities/);
  assert.match(json, /counter\.x_filter_runs'\) \| int\(0\) >= 100/);
  assert.match(json, /float\(0\) >= 90/);
  assert.match(json, /"action":"notify\.mobile_app_b"/);
  assert.match(json, /notify\.send_message.*notify\.phone/);
  const msgs = [...json.matchAll(/"message":"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`));
  assert.equal(msgs.length, 6);
  assert.ok(msgs.every((m) => m.split('\n').length === 2));
  assert.ok(!/tadiran/.test(json));
});

test('timed run: single-shot off schedule, tagged and kept out of the weekly list', () => {
  const t = get('buildTimer')('climate.ac', '23:30:00', 'ac_tag', 'AC timer');
  assert.equal(t.repeat_type, 'single');
  assert.deepEqual(JSON.parse(JSON.stringify(t.weekdays)), ['daily']);
  assert.equal(t.timeslots.length, 1);
  assert.equal(t.timeslots[0].start, '23:30:00');
  assert.equal(t.timeslots[0].actions[0].service_data.hvac_mode, 'off');
  assert.deepEqual(JSON.parse(JSON.stringify(t.tags)), ['ac_tag', 'ac_timer']);
  assert.equal(get('isTimer')(t), true);
  assert.equal(get('isTimer')(get('buildSchedule')('climate.ac', { days: ['sun'], start: '06:00', stop: '07:00', mode: 'cool', temperature: 24 }, 'ac_tag')), false);
  assert.match(get('haClock')(new Date(Date.UTC(2026, 0, 1, 22, 5, 9)), 'Asia/Jerusalem'), /^00:05:09$/);
});

test('timed run: start sets mode, temperature and fan and adds the off timer; its own sheet shows it and cancel removes it', async () => {
  const calls = [], svc = [];
  const card = new (elements.get('ac-thermostat-card'))();
  card.setConfig({ entity: 'climate.ac', schedule: { tag: 'ac' } });
  card._hass = { config: { time_zone: 'Asia/Jerusalem' }, states: { 'climate.ac': { entity_id: 'climate.ac', state: 'off', attributes: { hvac_modes: ['off', 'cool'] } } },
    callService: async (...a) => { svc.push(a); }, callApi: async (m, p, d) => { calls.push([m, p, d]); return {}; } };
  card._render = () => {}; card._loadSchedules = async () => {};
  card._schedules = [];
  card._tdraft = { min: 120, mode: 'cool', temperature: 23, fan: 'low' };
  await card._startTimer();
  assert.deepEqual(svc.map((x) => x[1]), ['set_hvac_mode', 'set_temperature', 'set_fan_mode']);
  assert.equal(svc[1][2].temperature, 23);
  assert.equal(calls[0][1], 'scheduler/add'); assert.equal(calls[0][2].repeat_type, 'single');
  const at = new Date(Date.now() + 90 * 60000);
  card._schedules = [{ schedule_id: 't1', tags: ['ac', 'ac_timer'], timestamps: [at.toISOString()], next_entries: [0], timeslots: calls[0][2].timeslots },
    { schedule_id: 's1', tags: ['ac'], weekdays: ['sun'], timeslots: [{ start: '06:00:00', stop: '07:00:00', actions: [{ service: 'climate.set_hvac_mode', entity_id: 'climate.ac', service_data: { hvac_mode: 'cool' } }] }] }];
  assert.match(card._timerTab(), /data-action="tcancel"/);
  assert.equal((card._scheduleTab().match(/class="sched"/g) || []).length, 1);
  assert.match(card._quick(), /data-value="timer"/);
  await card._cancelTimers();
  assert.deepEqual(JSON.parse(JSON.stringify(calls[1])), ['POST', 'scheduler/remove', { schedule_id: 't1' }]);
});

test('maintenance messages use the house titles', () => {
  const h = { starts: 'counter.a', work_hours: 'input_number.b', last_clean: 'input_datetime.c', started: 'input_datetime.d' };
  const a = get('maintenanceAutomation')('climate.x', 'Tadiran WIND 47', h, { notify: ['notify.p'] });
  const titles = new Set([...JSON.stringify(a).matchAll(/"title":"([^"]*)"/g)].map((m) => m[1]));
  assert.deepEqual([...titles].sort(), ['❄️ AC Notification', '🔧 AC Maintenance']);
  assert.match(JSON.stringify(a), /Tadiran WIND 47 was turned on\./);
});
