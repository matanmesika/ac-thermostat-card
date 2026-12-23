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
  }, callApi: async (method, p, body) => { api.push([method, p, body]); if (method === 'GET') { if (getCfg?.[p]) return JSON.parse(JSON.stringify(getCfg[p])); throw new Error('404'); } return {}; } };
}
let getCfg;
const posts = (h) => h.api.filter((x) => x[0] === 'POST');

test('maintenance setup creates the missing helpers ("AC - Type" names) and its part of the one AC automation', async () => {
  getCfg = undefined;
  const h = fakeHass({ 'climate.living_ac': { state: 'off', attributes: { friendly_name: 'Living AC' } } });
  const { config } = await get('ensureMaintenance')(h, 'climate.living_ac');
  assert.deepEqual(JSON.parse(JSON.stringify(config)), { starts: 'counter.living_ac_filter_runs', work_hours: 'input_number.living_ac_work_hours', last_clean: 'input_datetime.living_ac_last_filter_clean', notify: ['persistent_notification'] });
  assert.deepEqual(h.ws.filter((m) => m.type.endsWith('/create')).map((m) => m.type), ['counter/create', 'input_number/create', 'input_datetime/create', 'input_datetime/create']);
  assert.deepEqual(h.ws.filter((m) => m.type === 'config/entity_registry/update' && m.name).map((m) => m.name), ['Living AC - Filter Runs', 'Living AC - Work Hours', 'Living AC - Last Filter Clean', 'Living AC - Run Started']);
  assert.equal(posts(h).length, 1);
  assert.equal(posts(h)[0][1], 'config/automation/config/ac_notifications_maintenance');
  const auto = posts(h)[0][2];
  assert.equal(auto.alias, 'AC - Notifications & Maintenance');
  assert.match(JSON.stringify(auto), /persistent_notification\.create/);
  assert.match(JSON.stringify(auto), /counter\.increment/);
  assert.match(JSON.stringify(auto), /input_number\.living_ac_work_hours/);
});

test('maintenance setup reuses existing helpers and does not count twice', async () => {
  const states = { 'climate.ac': { state: 'off', attributes: {} }, 'counter.ac_filter_runs': { state: '5', attributes: {} }, 'input_number.ac_work_hours': { state: '1', attributes: {} }, 'input_datetime.ac_last_filter_clean': { state: '', attributes: {} }, 'input_datetime.ac_run_started': { state: '', attributes: {} } };
  states['automation.my_own_counter'] = { state: 'on', attributes: { id: 'mine' } };
  const h = fakeHass(states, { automation: ['automation.my_own_counter'] });
  const { log } = await get('ensureMaintenance')(h, 'climate.ac');
  assert.equal(h.ws.filter((m) => m.type.endsWith('/create')).length, 0);
  assert.equal(posts(h).length, 0);
  assert.match(log.join(' '), /already done by automation\.my_own_counter/);
});

test('maintenance setup uses the helpers picked in the card and counts into them', async () => {
  const states = { 'climate.ac': { state: 'off', attributes: {} }, 'counter.my_runs': { state: '7', attributes: {} }, 'input_number.my_hours': { state: '2', attributes: {} } };
  const h = fakeHass(states);
  const { config } = await get('ensureMaintenance')(h, 'climate.ac', 'AC', { starts: 'counter.my_runs', work_hours: 'input_number.my_hours' });
  assert.equal(config.starts, 'counter.my_runs');
  assert.equal(config.work_hours, 'input_number.my_hours');
  assert.deepEqual(h.ws.filter((m) => m.type.endsWith('/create')).map((m) => m.type), ['input_datetime/create', 'input_datetime/create']);
  const auto = JSON.stringify(posts(h)[0][2]);
  assert.match(auto, /counter\.my_runs/);
  assert.match(auto, /input_number\.my_hours/);
  assert.doesNotMatch(auto, /ac_filter_runs|ac_work_hours/);
});

test('maintenance automation: messages on start, stop and a due filter, for this AC only', () => {
  const h = { starts: 'counter.x_filter_runs', work_hours: 'input_number.x_work_hours', last_clean: 'input_datetime.x_last_filter_clean', started: 'input_datetime.x_run_started' };
  const plain = get('maintenanceAutomation')('climate.x', 'Living AC', h);
  assert.deepEqual([...plain.triggers.map((x) => x.id)], ['ac_x_start', 'ac_x_stop']);
  assert.ok(!JSON.stringify(plain).includes('notify'));
  assert.equal(plain.alias, 'AC - Maintenance');
  const a = get('maintenanceAutomation')('climate.x', 'Living AC', h, { notify: ['notify.phone', 'notify.mobile_app_b'], starts_limit: 100, hours_limit: 90, isEntity: (t) => t === 'notify.phone' });
  assert.deepEqual([...a.triggers.map((x) => x.id)], ['ac_x_start', 'ac_x_stop', 'ac_x_filter_check']);
  assert.equal(a.alias, 'AC - Notifications & Maintenance');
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

test('maintenance messages are titled with the AC name', () => {
  const h = { starts: 'counter.a', work_hours: 'input_number.b', last_clean: 'input_datetime.c', started: 'input_datetime.d' };
  const a = get('maintenanceAutomation')('climate.x', 'Tadiran WIND 47', h, { notify: ['notify.p'] });
  const titles = new Set([...JSON.stringify(a).matchAll(/"title":"([^"]*)"/g)].map((m) => m[1]));
  assert.deepEqual([...titles].sort(), ['❄️ Tadiran WIND 47 - Notification', '🔧 Tadiran WIND 47 - Maintenance']);
  assert.match(JSON.stringify(a), /Tadiran WIND 47 was turned on\./);
});

// ---------- 1.1.0: one automation for every AC, names, who gets the messages ----------
const H = { starts: 'counter.s', work_hours: 'input_number.w', last_clean: 'input_datetime.l', started: 'input_datetime.r' };
const ids = (a) => JSON.parse(JSON.stringify(a.triggers.map((t) => t.id)));

test('every AC adds only its own part; setting one up again replaces just that part', () => {
  let a = get('maintenanceAutomation')('climate.wind', 'Wind', H, { notify: ['notify.p'], isEntity: () => true });
  a = get('maintenanceAutomation')('climate.wave', 'Wave', H, { notify: ['notify.p'], isEntity: () => true }, a);
  assert.deepEqual(ids(a), ['ac_wind_start', 'ac_wind_stop', 'ac_wind_filter_check', 'ac_wave_start', 'ac_wave_stop', 'ac_wave_filter_check']);
  a = get('maintenanceAutomation')('climate.wind', 'Wind', H, {}, a);
  assert.deepEqual(ids(a), ['ac_wave_start', 'ac_wave_stop', 'ac_wave_filter_check', 'ac_wind_start', 'ac_wind_stop']);
  assert.equal(a.actions[0].choose.length, 5);
  assert.equal(a.alias, 'AC - Notifications & Maintenance');
  assert.equal(a.max_exceeded, 'silent');
});

test('a name you gave the automation yourself is kept', () => {
  const a = get('maintenanceAutomation')('climate.x', 'X', H, {}, { alias: 'My ACs', triggers: [], actions: [] });
  assert.equal(a.alias, 'My ACs');
});

test('who gets the messages: the card, then the other ACs, then your phone, then Home Assistant notifications', async () => {
  const person = { 'person.me': { state: 'home', attributes: { user_id: 'u1', device_trackers: ['device_tracker.my_phone'] } } };
  const entities = { 'device_tracker.my_phone': { entity_id: 'device_tracker.my_phone', device_id: 'd1' }, 'notify.my_phone': { entity_id: 'notify.my_phone', device_id: 'd1', platform: 'mobile_app' }, 'notify.other': { entity_id: 'notify.other', device_id: 'd2', platform: 'mobile_app' } };
  const mk = () => { const h = fakeHass({ 'climate.ac': { state: 'off', attributes: {} }, 'notify.my_phone': { state: 'x', attributes: {} }, 'notify.other': { state: 'x', attributes: {} }, ...person }); h.user = { id: 'u1' }; h.entities = entities; return h; };
  getCfg = undefined;
  let r = await get('ensureMaintenance')(mk(), 'climate.ac');
  assert.deepEqual(JSON.parse(JSON.stringify(r.config.notify)), ['notify.my_phone'], 'your phone');
  getCfg = { 'config/automation/config/ac_notifications_maintenance': get('maintenanceAutomation')('climate.wave', 'Wave', H, { notify: ['notify.other'], isEntity: () => true }) };
  r = await get('ensureMaintenance')(mk(), 'climate.ac');
  assert.deepEqual(JSON.parse(JSON.stringify(r.config.notify)), ['notify.other'], 'the same as the other ACs');
  r = await get('ensureMaintenance')(mk(), 'climate.ac', 'AC', {}, { notify: ['all_phones'] });
  assert.deepEqual(JSON.parse(JSON.stringify(r.config.notify)), ['all_phones']);
  const h = mk(); await get('ensureMaintenance')(h, 'climate.ac', 'AC', {}, { notify: ['all_phones'] });
  const json = JSON.stringify(posts(h)[0][2]);
  assert.ok(json.includes('notify.my_phone') && json.includes('notify.other'), 'all phones are spelled out');
  getCfg = undefined;
});

test('sensors the card named before get the dash; your own names are kept; the older per-AC automation is folded in', async () => {
  getCfg = undefined;
  const states = { 'climate.ac': { state: 'off', attributes: {} }, 'counter.ac_filter_runs': { state: '5', attributes: { friendly_name: 'AC Filter Runs' } }, 'input_number.ac_work_hours': { state: '1', attributes: { friendly_name: 'My hours' } }, 'automation.old': { state: 'on', attributes: { id: 'ac_card_maintenance_ac' } } };
  const h = fakeHass(states, { automation: ['automation.old'] });
  const { log } = await get('ensureMaintenance')(h, 'climate.ac', 'AC');
  const renamed = h.ws.filter((m) => m.type === 'config/entity_registry/update' && m.name && !m.new_entity_id).map((m) => [m.entity_id, m.name]);
  assert.ok(renamed.some(([id, n]) => id === 'counter.ac_filter_runs' && n === 'AC - Filter Runs'));
  assert.ok(!renamed.some(([id]) => id === 'input_number.ac_work_hours'));
  assert.ok(h.api.some((x) => x[0] === 'DELETE' && x[1] === 'config/automation/config/ac_card_maintenance_ac'));
  assert.match(log.join(' '), /now part of it/);
});

test('an automation of your own that is off does not stop the card from counting', async () => {
  getCfg = undefined;
  const states = { 'climate.ac': { state: 'off', attributes: {} }, 'automation.mine': { state: 'off', attributes: { id: 'mine' } } };
  const h = fakeHass(states, { automation: ['automation.mine'] });
  await get('ensureMaintenance')(h, 'climate.ac');
  assert.equal(posts(h).length, 1);
});

test('your phone is found also when your tracker comes from another integration', () => {
  const states = { 'person.dana': { state: 'home', attributes: { user_id: 'u9', friendly_name: 'Dana Levi', device_trackers: ['device_tracker.danas_phone'] } } };
  const entities = { 'device_tracker.danas_phone': { device_id: 'icloud' }, 'notify.danas_phone': { device_id: 'p1', platform: 'mobile_app' }, 'notify.other': { device_id: 'p2', platform: 'mobile_app' } };
  assert.equal(get('myPhone')({ user: { id: 'u9' }, states, entities, devices: {} }), 'notify.danas_phone', 'same name as the tracker');
  const e2 = { 'device_tracker.x': { device_id: 'icloud' }, 'notify.iphone_15': { device_id: 'p1', platform: 'mobile_app' }, 'notify.other': { device_id: 'p2', platform: 'mobile_app' } };
  const s2 = { 'person.dana': { state: 'home', attributes: { user_id: 'u9', friendly_name: 'Dana Levi', device_trackers: ['device_tracker.x'] } } };
  assert.equal(get('myPhone')({ user: { id: 'u9' }, states: s2, entities: e2, devices: { p1: { name: 'Dana’s iPhone' }, p2: { name: 'Tom’s Pixel' } } }), 'notify.iphone_15', 'the phone named after you');
  assert.equal(get('myPhone')({ user: { id: 'u9' }, states: s2, entities: e2, devices: { p1: { name: 'iPhone' }, p2: { name: 'Pixel' } } }), undefined, 'nothing fits: no guess');
});

test('a helper picked in the card that is not at the card\'s own entity id is never renamed', async () => {
  getCfg = undefined;
  const states = { 'climate.ac': { state: 'off', attributes: {} }, 'counter.my_runs': { state: '7', attributes: { friendly_name: 'Den AC Filter Runs' } }, 'input_number.my_hours': { state: '2', attributes: { friendly_name: 'Hours I count' } } };
  const h = fakeHass(states);
  await get('ensureMaintenance')(h, 'climate.ac', 'Den AC', { starts: 'counter.my_runs', work_hours: 'input_number.my_hours' });
  const renamed = h.ws.filter((m) => m.type === 'config/entity_registry/update' && m.entity_id === 'counter.my_runs').map((m) => m.name);
  assert.deepEqual(renamed, [], 'a picked helper keeps the name it has');
  assert.ok(!h.ws.some((m) => m.type === 'config/entity_registry/update' && m.entity_id === 'input_number.my_hours'), 'your own name is kept');
});

test('a helper you picked keeps its name, even when it ends like a card helper', async () => {
  getCfg = undefined;
  const states = { 'climate.ac': { state: 'off', attributes: {} }, 'counter.bedroom_runs': { state: '3', attributes: { friendly_name: 'Bedroom AC Filter Runs' } }, 'counter.ac_filter_runs': { state: '5', attributes: { friendly_name: 'AC Filter Runs' } } };
  const h = fakeHass(states, {});
  await get('ensureMaintenance')(h, 'climate.ac', 'AC', { starts: 'counter.bedroom_runs' });
  const renamed = h.ws.filter((m) => m.type === 'config/entity_registry/update' && m.name && !m.new_entity_id).map((m) => m.entity_id);
  assert.ok(!renamed.includes('counter.bedroom_runs'));
  const h2 = fakeHass(states, {});
  await get('ensureMaintenance')(h2, 'climate.ac', 'AC', { starts: 'counter.ac_filter_runs' });
  assert.ok(h2.ws.some((m) => m.type === 'config/entity_registry/update' && m.entity_id === 'counter.ac_filter_runs' && m.name === 'AC - Filter Runs'));
});

test('hvac mode values are escaped in the card HTML', () => {
  const src = fs.readFileSync(path.join(__dirname, '../dist/ac-thermostat-card.js'), 'utf8');
  assert.ok(!/data-value="\$\{m\}" style="--m:/.test(src));
  assert.equal(get('esc')('x" onmouseover="y'), 'x&quot; onmouseover=&quot;y');
});

test('no selected days schedules one run at the next HA-local start', () => {
  const build = get('buildSchedule');
  const draft = { days: [], start: '21:00', stop: '22:30', mode: 'cool', temperature: 24 };
  const now = new Date('2026-12-15T18:30:00Z');
  const p = JSON.parse(JSON.stringify(build('climate.ac', draft, 'ac', now, 'Asia/Jerusalem')));
  assert.equal(p.repeat_type, 'single');
  assert.equal(p.start_date, '2026-12-15');
  assert.equal(p.end_date, null);
  assert.deepEqual(p.weekdays, ['daily']);
  assert.deepEqual(p.tags, ['ac']);
  assert.equal(p.timeslots[0].start, '21:00:00');
  assert.equal(p.timeslots[1].start, '22:30:00');
  assert.equal(p.timeslots[1].actions[0].service_data.hvac_mode, 'off');
  assert.equal(build('climate.ac', { ...draft, start: '20:00', stop: '07:00' }, '', now, 'Asia/Jerusalem').start_date, '2026-12-16');
  assert.equal(build('climate.ac', { ...draft, start: '00:00', stop: '07:00' }, '', new Date('2026-12-15T22:01:00Z'), 'Asia/Jerusalem').start_date, '2026-12-17');
});

test('editing preserves single and recurring schedule metadata', () => {
  const build = get('buildSchedule'), from = get('draftFrom');
  const now = new Date('2026-12-15T18:30:00Z');
  const item = { schedule_id: 's1', repeat_type: 'single', start_date: '2026-12-20',
    weekdays: ['daily'], tags: ['other', 'ac'], name: 'Bedroom',
    timeslots: [{ start: '21:00:00', stop: '22:00:00', actions: [
      { service: 'climate.set_hvac_mode', service_data: { hvac_mode: 'heat' } }
    ] }, { start: '22:00:00', actions: [] }] };
  const draft = from(item);
  assert.equal(draft.days.length, 0);
  const p = build('climate.ac', draft, 'ac', now, 'Asia/Jerusalem');
  assert.equal(p.repeat_type, 'single');
  assert.equal(p.start_date, '2026-12-20');
  assert.equal(p.name, 'Bedroom');
  assert.deepEqual(JSON.parse(JSON.stringify(p.tags)), ['other', 'ac']);
  assert.match(get('scheduleSummary')(item, 'en').dayText, /Once.*2026-12-20/);
  const repeat = build('climate.ac', { ...draft, days: ['mon', 'sun'] }, 'ac', now, 'Asia/Jerusalem');
  assert.equal(repeat.repeat_type, 'repeat');
  assert.equal(repeat.start_date, null);
  assert.deepEqual(JSON.parse(JSON.stringify(repeat.weekdays)), ['sun', 'mon']);
});

test('schedule times use a 24-hour wheel and new forms start with no selected days', () => {
  const card = new (elements.get('ac-thermostat-card'))();
  card._config = { entity: 'climate.ac', language: 'en' };
  card._hass = { states: {} };
  Object.defineProperties(card, { _modes: { value: ['cool'] }, _fans: { value: ['auto'] }, _target: { value: 24 } });
  card._render = () => {}; card._settingsHtml = () => '';
  const el = new (get('HTMLElement'))(); el.dataset = { action: 'add' };
  card._click({ composedPath: () => [el] });
  assert.equal(card._draft.days.length, 0);
  let html = card._draftForm();
  assert.equal((html.match(/class="time-control time-field"/g) || []).length, 2);
  assert.equal((html.match(/data-action="day"[^>]*aria-pressed="false"/g) || []).length, 7);
  assert.doesNotMatch(html, /type="time"|AM|PM|<select|time-wheel/);
  card._draft.start = '18:05';
  const tap = (action, value) => { const b = new (get('HTMLElement'))(); b.dataset = { action, value }; card._click({ composedPath: () => [b] }); };
  tap('time', 'start');
  assert.equal(card._draft.wheel, 'start');
  html = card._draftForm();
  assert.match(html, /data-value="start" aria-expanded="true"/);
  // The wheel opens beneath the active field and includes Done.
  assert.match(html, /class="wheel-pop wheel-start"/);
  assert.match(html, /<span class="wheel-unit">hours<\/span>[^]*<span class="wheel-unit">min<\/span>/);
  assert.doesNotMatch(html, /wheel-backdrop/); assert.match(html, /class="wheel-done"/);
  const hours = html.split('data-part="hour"')[1].split('data-part="minute"')[0];
  const minutes = html.split('data-part="minute"')[1];
  assert.equal((hours.match(/class="wheel-item/g) || []).length, 24);
  assert.equal((minutes.match(/class="wheel-item/g) || []).length, 60);
  assert.match(hours, /class="wheel-item on"[^>]*data-wheel-value="18"/);
  assert.match(minutes, /class="wheel-item on"[^>]*data-wheel-value="05"/);
  // A tap outside the dropdown only closes it.
  card._click({ composedPath: () => [] });
  assert.equal(card._draft.wheel, undefined);
  assert.doesNotMatch(card._draftForm(), /time-wheel/);
});

test('the wheel reads the value under the band and keeps the other part', () => {
  const items = Array.from({ length: 60 }, (_, i) => ({ dataset: { wheelValue: String(i).padStart(2, '0') }, classList: { on: false, toggle(_, v) { this.on = v; } }, setAttribute() {} }));
  const col = { scrollTop: 45 * 36 - 12, querySelectorAll: () => items };
  assert.equal(get('wheelValue')(col), '45');
  assert.equal(items[45].classList.on, true);
  assert.equal(get('setTimePart')('23:00', 'minute', '45'), '23:45');
  assert.equal(get('setTimePart')('23:00', 'hour', '07'), '07:00');
});

test('saving without days posts a single schedule and invalid times are rejected', async () => {
  const calls = [];
  const card = new (elements.get('ac-thermostat-card'))();
  card._config = { entity: 'climate.ac', schedule: { tag: 'ac' } };
  card._hass = { config: { time_zone: 'Asia/Jerusalem' }, callApi: async (...args) => calls.push(args) };
  card._render = () => {}; card._loadSchedules = async () => {};
  card._draft = { days: [], start: '23:00', stop: '07:00', mode: 'cool' };
  await card._saveDraft();
  assert.equal(calls[0][1], 'scheduler/add');
  assert.equal(calls[0][2].repeat_type, 'single');
  assert.equal(calls[0][2].timeslots[1].start, '07:00:00');
  card._draft = { days: [], start: '25:00', stop: '07:00', mode: 'cool' };
  await card._saveDraft();
  assert.equal(calls.length, 1);
});

test('schedule time labels and columns stay separate in both languages', () => {
  const strings = get('STRINGS');
  assert.equal(strings.en.time_start, 'Start');
  assert.equal(strings.en.time_end, 'End');
  assert.equal(strings.he.time_start, 'התחלה');
  assert.equal(strings.he.time_end, 'סיום');
  const styles = get('STYLES');
  assert.match(styles, /\.times\{[^}]*gap:12px/);
  assert.match(styles, /\.times \.time-label\{[^}]*min-width:0/);
  assert.match(styles, /\.times \.time-label\{[^}]*margin-inline:8px/);
  assert.match(styles, /\.time-control\{[^}]*overflow:hidden/);
});


test('12-hour display and wheel preserve canonical 24-hour schedule values', () => {
  const format = get('formatScheduleTime'), part = get('setTimePart'), wheel = get('timeWheel');
  assert.equal(format('00:05', '12h'), '12:05 AM');
  assert.equal(format('12:05', '12h'), '12:05 PM');
  assert.equal(format('23:59', '12h'), '11:59 PM');
  assert.equal(format('18:05', '24h'), '18:05');
  assert.equal(part('18:05', 'hour', '12', '12h'), '12:05');
  assert.equal(part('18:05', 'period', 'AM', '12h'), '06:05');
  assert.equal(part('00:05', 'period', 'PM', '12h'), '12:05');
  assert.equal(part('12:05', 'minute', '42', '12h'), '12:42');
  const html = wheel('start', '18:05', undefined, '12h');
  assert.match(html, /data-part="period"/);
  assert.match(html, /aria-selected="true"[^>]*data-wheel-value="PM"/);
  assert.doesNotMatch(wheel('start', '18:05'), /data-part="period"/);
});

test('clock is flush below the active time button and follows its scroll container', () => {
  const sync = get('syncWheel');
  const container = {clientWidth: 300, clientLeft: 1, clientTop: 1, scrollLeft: 0, scrollTop: 0,
    getBoundingClientRect: () => ({left: 10, top: 20})};
  const pop = {parentElement: container, offsetParent: container, offsetWidth: 230, style: {}};
  const anchor = {getBoundingClientRect: () => ({left: 30, width: 100, bottom: 100 - container.scrollTop})};
  const root = {querySelector: s => s === '.wheel-pop' ? pop : anchor, querySelectorAll: () => []};
  sync(root);
  assert.equal(pop.style.top, '79px');
  assert.equal(pop.style.left, '0px');
  container.scrollTop = 45;
  sync(root);
  assert.equal(pop.style.top, '79px');
  anchor.getBoundingClientRect = () => ({left: 210, width: 100, bottom: 55});
  sync(root);
  assert.equal(pop.style.left, '70px');
});

test('schedule editor reserves wheel height before the clock opens and after it closes', () => {
  const card = new (elements.get('ac-thermostat-card'))();
  card._sheet = 'schedule';
  card._scheduleTab = () => '';
  card._config = { entity: 'climate.ac' };
  card._draft = { days: [], start: '07:00', stop: '09:00' };
  for (const wheel of [undefined, 'start', 'stop', undefined]) {
    card._draft.wheel = wheel;
    assert.match(card._sheetHtml(), /data-kind="schedule-edit"/);
  }
  card._draft = null;
  assert.match(card._sheetHtml(), /data-kind="list"/);
  const styles = get('STYLES');
  assert.match(styles, /\.sheet-layer\[data-kind=schedule-edit\]>\.sheet\{height:min\(490px,100%\);min-height:min\(490px,100%\)\}/);
  assert.match(styles, /\.sheet-layer\[data-kind=schedule-edit\]\{top:50%;bottom:auto;height:max\(100%,min\(502px,calc\(100dvh - 96px\)\)\)/);
  assert.doesNotMatch(styles, /\.sheet(?:-layer)?:has\(\.wheel-pop\)/);
});
