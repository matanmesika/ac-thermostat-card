/* AC Thermostat Card — a Home Assistant card for an air conditioner:
 * control (dial, mode, fan, preset), weekly schedules (Scheduler integration)
 * and a maintenance panel (filter starts / work hours / last cleaning, fault
 * and unit diagnostics). English and Hebrew. Only standard HA services are used. */
// Update the card in place instead of rebuilding it. Themes style cards through card-mod,
// which attaches to the card's ha-card once and keeps its styles in the shadow root, so the
// ha-card must stay. Everything else is updated node by node as well: an element whose tag is
// unchanged is kept and only its changed attributes and text are written, so a state change
// (or opening a pop-up) no longer replaces every button, icon and the <style>. Replacing them
// made the buttons flash white (drawn unstyled for a moment) on top of the theme's glass.
// Form fields are replaced only when their markup changes, so their typed value follows the
// markup exactly as before.
function paintShadow(root, html) {
  if (!root.children || ![...root.children].some((n) => n.localName === "ha-card")) {
    root.innerHTML = html;
    return;
  }
  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  const ours = (parent) => [...parent.childNodes].filter((n) => n.localName !== "card-mod");
  const isField = (n) => n.localName === "input" || n.localName === "select" || n.localName === "textarea";
  const sync = (have, want) => {
    if (have.nodeType !== want.nodeType || have.localName !== want.localName) { have.replaceWith(want); return; }
    if (have.nodeType !== 1) { if (have.nodeValue !== want.nodeValue) have.nodeValue = want.nodeValue; return; }
    if (isField(have)) { if (have.outerHTML !== want.outerHTML) have.replaceWith(want); return; }
    for (const a of [...have.attributes]) if (!want.hasAttribute(a.name)) have.removeAttribute(a.name);
    for (const a of [...want.attributes]) if (have.getAttribute(a.name) !== a.value) have.setAttribute(a.name, a.value);
    children(have, want);
  };
  const children = (have, want) => {
    const next = ours(want);
    const current = ours(have);
    next.forEach((w, i) => { if (current[i]) sync(current[i], w); else have.append(w); });
    for (const extra of current.slice(next.length)) extra.remove();
  };
  children(root, tpl.content);
}

const ACC_VERSION = "1.1.17";
// Brand logos shipped with the card, chosen by the device's manufacturer (logo: none hides it, logo: <url> overrides).
const BRAND_LOGOS = {
  tadiran: "data:image/webp;base64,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",
};
const ACC_TAG = "ac-thermostat-card";
const BAD = new Set(["unknown", "unavailable", ""]);
const MODE_ORDER = ["cool", "heat", "dry", "fan_only", "heat_cool", "auto"];
const MODE_ICON = { off: "mdi:power", cool: "mdi:snowflake", heat: "mdi:fire", dry: "mdi:water-percent", fan_only: "mdi:fan", heat_cool: "mdi:sun-snowflake-variant", auto: "mdi:thermostat-auto" };
// Every mode has its own colour, taken from the theme's climate state colours when it defines them.
const MODE_COLOR = {
  cool: "var(--state-climate-cool-color, #4fa3ff)",
  heat: "var(--state-climate-heat-color, #ff8a3d)",
  // Home Assistant's default dry colour is the same orange family as heat, so dry and
  // heat-cool get their own clearly different colours (still overridable from a theme).
  dry: "var(--ac-card-dry-color, #f2cf3a)",
  fan_only: "var(--state-climate-fan_only-color, #3fc1c9)",
  heat_cool: "var(--ac-card-heat-cool-color, #a77bdc)",
  auto: "var(--state-climate-auto-color, #5fbf6f)",
  off: "var(--state-climate-off-color, var(--disabled-text-color, #8a8f98))",
};
const LAYOUTS = ["full", "medium", "compact"];
const FAN_ORDER = ["auto", "low", "middle", "medium", "mid", "high", "max"];
const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
// Diagnostic roles found on the climate entity's device (Tuya Local and similar).
const DIAG_ROLES = {
  problem: ["binary_sensor", /(^|_)(problem|fault)$/],
  compressor: ["binary_sensor", /compressor$/],
  four_way_valve: ["binary_sensor", /four_way_valve$|reversing_valve$/],
  return_air: ["sensor", /return_air_temperature$/],
  coil: ["sensor", /coil_temperature$/],
  outdoor_temperature: ["sensor", /outdoor_temperature$/],
  fan_speed: ["sensor", /(?<!outdoor)_fan_speed$/],
  outdoor_fan_speed: ["sensor", /outdoor_fan_speed$/],
};
const MAINT_ROLES = ["starts", "work_hours", "last_clean"];

const STRINGS = {
  en: {
    control: "Control", schedule: "Schedule", maintenance: "Maintenance",
    off: "Off", cool: "Cool", heat: "Heat", dry: "Dry", fan_only: "Fan", heat_cool: "Auto", auto: "Auto",
    fan: "Fan", mode: "Mode", fan_auto: "Auto", fan_low: "Low", fan_middle: "Medium", fan_medium: "Medium", fan_mid: "Medium", fan_high: "High", fan_max: "Max",
    eco: "Eco", preset: "Preset", now: "Now", target: "Target", cooling_to: "Cooling to ", heating_to: "Heating to ", drying: "Drying", fan_running: "Fan only", auto_to: "Auto at ",
    is_off: "Off", unavailable: "Unavailable", turn_on: "Turn on", turn_off: "Turn off",
    compressor: "Compressor", running: "Running", idle: "Idle", fault: "Fault", ok: "OK", code: "Code",
    filter: "Filter", starts: "Starts", work_hours: "Work hours", last_clean: "Last cleaned", days_ago: "{n} days ago", today: "Today", yesterday: "Yesterday",
    filter_pct: "Filter {p}%", filter_ok: "Filter is fine", filter_soon: "Clean the filter soon", filter_due: "Filter needs cleaning",
    cleaned: "Filter cleaned", confirm_clean: "Tap again to confirm", done: "Saved", wheel_done: "Done", unit_hours: "hours", unit_min: "min",
    unit: "Unit", return_air: "Return air", coil: "Coil", outdoor: "Outdoor", indoor_fan: "Indoor fan", outdoor_fan: "Outdoor fan", valve: "Valve", valve_heat: "Heating", valve_cool: "Cooling", valve_closed: "Closed", not_measured: "N/A", no_reading: "No reading from the unit",
    no_maint: "No maintenance entities set. Add them in the card editor.",
    schedules: "Schedules", add: "Add schedule", edit: "Edit", delete: "Delete", save: "Save", cancel: "Cancel", enabled: "On", disabled: "Off",
    time_start: "Start", time_end: "End", days: "Days", every_day: "Every day", weekdays_short: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    timer: "Run for a set time", timer_short: "Timer", timer_none: "Not set", timer_start: "Start", timer_cancel: "Cancel timer", timer_off_at: "Turns off at {t}", timer_left: "{m} left", min_short: "{n} min", hour_short: "{n} h",
    no_schedules: "No schedules yet.", need_scheduler: "Install the Scheduler integration (nielsfaber/scheduler-component) to use schedules.",
    once: "Once", once_hint: "No days selected runs once at the next start time.", hour: "Hour", minute: "Minute", bad_time: "Start and end time must be different", confirm_delete: "Tap again to delete",
    next: "Next", error: "Something went wrong", close: "Close", back: "Back", next_run: "Next: {d} {t}", n_schedules: "{n} schedules", no_sched_short: "None yet",
    editor_entity: "Air conditioner (climate)", editor_name: "Name", editor_logo: "Logo (optional, local URL)", editor_language: "Language", editor_layout: "Layout", layout_full: "Full", layout_medium: "Medium", layout_compact: "Compact row", editor_auto: "Automatic",
    editor_sensors: "Sensors (optional, found automatically)", editor_maint: "Maintenance", editor_starts: "Starts counter", editor_hours: "Work hours sensor", editor_last: "Last cleaning (date/time)",
    editor_starts_limit: "Clean after starts", editor_hours_limit: "Clean after work hours", editor_reset: "Reset script (optional)",
    editor_schedule: "Schedules", editor_tag: "Schedule tag",
    editor_setup_maint: "Create the maintenance sensors for this AC", editor_notify: "Send on/off and filter messages to (empty: the same as your other ACs, else your phone)", notify_all_phones: "All phones (Home Assistant app)", notify_ha: "Home Assistant notifications", editor_setup_schedule: "Set up schedules for this AC",
    setup_pick_ac: "Choose the air conditioner first.", setup_admin: "Only an admin can create the sensors.", setup_working: "Setting up…",
    setup_save: "Save the card to keep these.", setup_failed: "Could not set up:", setup_sched_ok: "Schedules ready. Tag:",
    setup_sched_missing: "Schedules need the Scheduler integration (scheduler-component). Install it, then come back.",
  },
  he: {
    control: "שליטה", schedule: "תזמונים", maintenance: "תחזוקה",
    off: "כבוי", cool: "קירור", heat: "חימום", dry: "ייבוש", fan_only: "מאוורר", heat_cool: "אוטומטי", auto: "אוטומטי",
    fan: "מאוורר", mode: "מצב", fan_auto: "אוטו׳", fan_low: "נמוך", fan_middle: "בינוני", fan_medium: "בינוני", fan_mid: "בינוני", fan_high: "גבוה", fan_max: "מקסימום",
    eco: "חסכוני", preset: "פריסט", now: "כעת", target: "יעד", cooling_to: "מקרר ל־", heating_to: "מחמם ל־", drying: "מייבש", fan_running: "מאוורר בלבד", auto_to: "אוטומטי ב־",
    is_off: "כבוי", unavailable: "לא זמין", turn_on: "הפעלה", turn_off: "כיבוי",
    compressor: "מדחס", running: "פועל", idle: "במנוחה", fault: "תקלה", ok: "תקין", code: "קוד",
    filter: "פילטר", starts: "הפעלות", work_hours: "שעות עבודה", last_clean: "ניקוי אחרון", days_ago: "לפני {n} ימים", today: "היום", yesterday: "אתמול",
    filter_pct: "פילטר {p}%", filter_ok: "הפילטר תקין", filter_soon: "מומלץ לנקות בקרוב", filter_due: "נדרש ניקוי פילטר",
    cleaned: "ניקיתי את הפילטר", confirm_clean: "הקש שוב לאישור", done: "נשמר", wheel_done: "אישור", unit_hours: "שעות", unit_min: "דק׳",
    unit: "מצב היחידה", return_air: "אוויר חוזר", coil: "סליל", outdoor: "חוץ", indoor_fan: "מאוורר פנימי", outdoor_fan: "מאוורר חיצוני", valve: "שסתום", valve_heat: "חימום", valve_cool: "קירור", valve_closed: "סגור", not_measured: "לא נמדד", no_reading: "אין קריאה מהיחידה",
    no_maint: "לא הוגדרו ישויות תחזוקה. אפשר להוסיף אותן בעורך הכרטיס.",
    schedules: "תזמונים", add: "הוספת תזמון", edit: "עריכה", delete: "מחיקה", save: "שמירה", cancel: "ביטול", enabled: "פעיל", disabled: "כבוי",
    time_start: "התחלה", time_end: "סיום", days: "ימים", every_day: "כל יום", weekdays_short: ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"],
    timer: "הפעלה לזמן מוקצב", timer_short: "טיימר", timer_none: "לא מוגדר", timer_start: "הפעל", timer_cancel: "ביטול טיימר", timer_off_at: "ייכבה ב־{t}", timer_left: "נותרו {m}", min_short: "{n} דק׳", hour_short: "{n} שע׳",
    no_schedules: "אין עדיין תזמונים.", need_scheduler: "כדי להשתמש בתזמונים צריך להתקין את האינטגרציה Scheduler (nielsfaber/scheduler-component).",
    once: "חד־פעמי", once_hint: "ללא בחירת ימים התזמון יפעל פעם אחת בשעת ההתחלה הקרובה.", hour: "שעה", minute: "דקה", bad_time: "שעת ההתחלה והסיום חייבות להיות שונות", confirm_delete: "הקש שוב למחיקה",
    next: "הבא", error: "משהו השתבש", close: "סגירה", back: "חזרה", next_run: "הבא: {d} {t}", n_schedules: "{n} תזמונים", no_sched_short: "אין עדיין",
    editor_entity: "מזגן (climate)", editor_name: "שם", editor_logo: "לוגו (אופציונלי, כתובת מקומית)", editor_language: "שפה", editor_layout: "תצוגה", layout_full: "מלאה", layout_medium: "בינונית", layout_compact: "שורה קטנה", editor_auto: "אוטומטי",
    editor_sensors: "חיישנים (רשות, מזוהים אוטומטית)", editor_maint: "תחזוקה", editor_starts: "מונה הפעלות", editor_hours: "חיישן שעות עבודה", editor_last: "ניקוי אחרון (תאריך ושעה)",
    editor_starts_limit: "ניקוי אחרי הפעלות", editor_hours_limit: "ניקוי אחרי שעות עבודה", editor_reset: "סקריפט איפוס (רשות)",
    editor_schedule: "תזמונים", editor_tag: "תגית תזמון",
    editor_setup_maint: "צור את חיישני התחזוקה למזגן הזה", editor_notify: "שלח הודעות הפעלה, כיבוי ופילטר אל (ריק: כמו במזגנים האחרים, אחרת לטלפון שלך)", notify_all_phones: "כל הטלפונים (אפליקציית Home Assistant)", notify_ha: "התראות Home Assistant", editor_setup_schedule: "הגדר תזמונים למזגן הזה",
    setup_pick_ac: "בחר קודם מזגן.", setup_admin: "רק מנהל יכול ליצור את החיישנים.", setup_working: "מגדיר…",
    setup_save: "שמור את הכרטיס כדי לשמור את ההגדרות.", setup_failed: "ההגדרה נכשלה:", setup_sched_ok: "התזמונים מוכנים. תגית:",
    setup_sched_missing: "תזמונים צריכים את האינטגרציה Scheduler (scheduler-component). התקן אותה ואז חזור לכאן.",
  },
};

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v) => { const n = Number.parseFloat(v); return Number.isFinite(n) ? n : undefined; };
const pad = (n) => String(n).padStart(2, "0");
// Display format is independent of the canonical HH:mm schedule payload.
const WHEEL_ITEM = 36;
const hhmm = (value) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(value || ''));
  return m ? [Math.min(23, Number(m[1])), Math.min(59, Number(m[2]))] : [0, 0];
};
const formatScheduleTime = (value, format) => {
  if (format !== '12h' || !value) return String(value || '').slice(0, 5);
  const [h, m] = hhmm(value);
  return `${pad(h % 12 || 12)}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
};
const setTimePart = (current, part, value, format) => {
  const [h, m] = hhmm(current);
  if (part === 'period') return `${pad(h % 12 + (value === 'PM' ? 12 : 0))}:${pad(m)}`;
  return part === 'hour' ? `${pad(format === '12h' ? Number(value) % 12 + (h >= 12 ? 12 : 0) : Number(value))}:${pad(m)}` : `${pad(h)}:${value}`;
};
const wheelColumn = (part, values, selected) => `<div class="wheel-col" data-part="${part}" role="listbox" aria-label="${part}" tabindex="0"><div class="wheel-pad"></div>${values.map((v, i) => `<div class="wheel-item${i === selected ? ' on' : ''}" role="option" aria-selected="${i === selected}" data-action="wheel-pick" data-wheel-value="${v}">${v}</div>`).join('')}<div class="wheel-pad"></div></div>`;
const timeWheel = (field, value, units = ['hours', 'min'], format = '24h', done = 'Done') => {
  const [h, m] = hhmm(value), twelve = format === '12h';
  const hours = Array.from({ length: twelve ? 12 : 24 }, (_, i) => pad(i + (twelve ? 1 : 0)));
  return `<div class="wheel-pop wheel-${field}${twelve ? ' twelve-hour' : ''}" role="dialog" aria-label="${field === 'start' ? 'Start' : 'End'}"><div class="time-wheel" dir="ltr" data-wheel="${field}"><div class="wheel-band"></div>${wheelColumn('hour', hours, twelve ? (h % 12 || 12) - 1 : h)}<span class="wheel-unit">${units[0]}</span>${wheelColumn('minute', Array.from({ length: 60 }, (_, i) => pad(i)), m)}<span class="wheel-unit">${units[1]}</span>${twelve ? wheelColumn('period', ['AM', 'PM'], h >= 12 ? 1 : 0) : ''}</div><div class="wheel-actions"><button type="button" class="wheel-done" data-wheel-done data-action="wheel-done">${done}</button></div></div>`;
};
// Puts each column on its selected value (after the form is drawn).
const syncWheel = (root) => {
  // Anchor the picker to the active field inside the scrolling schedule content.
  // Clamp horizontally on small cards, rather than overflowing either side.
  const pop = root?.querySelector?.('.wheel-pop');
  const anchor = root?.querySelector?.('.time-field[aria-expanded="true"]');
  if (pop?.parentElement && anchor) {
    const container = pop.offsetParent;
    if (container) {
      const parent = container.getBoundingClientRect(), field = anchor.getBoundingClientRect();
      const width = pop.offsetWidth;
      const center = field.left + field.width / 2 - parent.left - container.clientLeft + container.scrollLeft;
      pop.style.left = Math.max(0, Math.min(center - width / 2, container.clientWidth - width)) + 'px';
      if (!container.matches?.('.times, .setrow')) pop.style.top = (field.bottom - parent.top - container.clientTop + container.scrollTop) + 'px';
    }
  }
  root?.querySelectorAll?.('.wheel-col').forEach((col) => {
    const items = [...col.querySelectorAll('.wheel-item')];
    const on = items.findIndex((el) => el.classList.contains('on'));
    if (on >= 0) col.scrollTop = on * WHEEL_ITEM;
  });
};
// The value under the band of a column; marks it as selected.
const wheelValue = (col) => {
  const items = [...col.querySelectorAll('.wheel-item')];
  const i = Math.max(0, Math.min(items.length - 1, Math.round(col.scrollTop / WHEEL_ITEM)));
  items.forEach((el, j) => { el.classList.toggle('on', j === i); el.setAttribute('aria-selected', String(j === i)); });
  return items[i]?.dataset.wheelValue;
};
const objectId = (id) => String(id || "").split(".")[1] || "";

function langOf(config, hass) {
  if (config?.language === "he" || config?.language === "en") return config.language;
  const l = String(hass?.locale?.language || hass?.language || "en").toLowerCase();
  return l.startsWith("he") || l.startsWith("iw") ? "he" : "en";
}
function tr(lang, key, vars) {
  let s = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
  if (vars && typeof s === "string") for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}

function validateConfig(config) {
  if (!config || typeof config !== "object") throw new Error("Invalid configuration");
  if (config.entity && !/^climate\.[a-z0-9_]+$/.test(config.entity)) throw new Error("entity must be a climate entity");
  if (config.logo !== undefined && config.logo !== "none" && (typeof config.logo !== "string" || !/^\/(?:local|api|hacsfiles)\/[^?#\s]+(?:\?[^#]*)?$/.test(config.logo))) throw new Error("logo must be a local /local/, /api/ or /hacsfiles/ URL");
  if (config.language && !["auto", "he", "en"].includes(config.language)) throw new Error("language must be auto, he or en");
  const m = config.maintenance || {};
  if (m.starts && !/^(counter|sensor|input_number)\./.test(m.starts)) throw new Error("maintenance.starts must be a counter, sensor or input_number");
  if (m.work_hours && !/^(sensor|input_number|counter)\./.test(m.work_hours)) throw new Error("maintenance.work_hours must be a sensor");
  if (m.last_clean && !/^(input_datetime|sensor)\./.test(m.last_clean)) throw new Error("maintenance.last_clean must be an input_datetime or sensor");
  if (m.reset && !/^script\./.test(m.reset)) throw new Error("maintenance.reset must be a script");
  for (const k of ["starts_limit", "hours_limit"]) if (m[k] !== undefined && !(Number(m[k]) > 0)) throw new Error(`maintenance.${k} must be a positive number`);
  if (config.layout !== undefined && !LAYOUTS.includes(config.layout)) throw new Error("layout must be full, medium or compact");
  if (config.schedule?.tag !== undefined && !/^[a-z0-9_\-]+$/i.test(String(config.schedule.tag))) throw new Error("schedule.tag may only use letters, digits, - and _");
  return config;
}

// Diagnostics: entities on the same device as the climate entity, matched by their entity id.
function resolveDiagnostics(entityId, entries, overrides = {}) {
  const roles = {};
  const own = entries.find((e) => e.entity_id === entityId);
  const deviceId = own?.device_id;
  const onDevice = deviceId ? entries.filter((e) => e.device_id === deviceId && !e.disabled_by && e.entity_id !== entityId) : [];
  for (const [role, [domain, re]] of Object.entries(DIAG_ROLES)) {
    if (overrides[role]) { roles[role] = overrides[role]; continue; }
    const hit = onDevice.find((e) => e.entity_id.startsWith(domain + ".") && re.test(objectId(e.entity_id)));
    if (hit) roles[role] = hit.entity_id;
  }
  return roles;
}

// ---------- automatic setup (editor) ----------
// Maintenance: per AC a starts counter, a work-hours number, the last-clean and run-start times, and an automation
// that counts each start and adds the run hours when the AC turns off. Existing helpers are reused, and the automation
// is only created when no other automation already counts this AC.
const objectIdOf = (entityId) => String(entityId || "").split(".")[1] || "";
async function ensureHelper(hass, domain, id, data) {
  const entityId = `${domain}.${id}`;
  if (hass.states[entityId]) {
    // Sensors the card made before ("Name Title") get the "Name - Title" style; a name you gave it yourself is kept.
    const cur = hass.entities?.[entityId]?.name ?? hass.states[entityId].attributes?.friendly_name ?? "";
    if (data.title && cur !== data.name && !cur.includes(" - ") && cur.endsWith(` ${data.title}`)) {
      await hass.callWS({ type: "config/entity_registry/update", entity_id: entityId, name: data.name }).catch(() => {});
      return { entityId, how: "found, renamed" };
    }
    return { entityId, how: "found" };
  }
  const made = await hass.callWS({ type: `${domain}/create`, name: id, ...data.create });
  const created = `${domain}.${made.id}`;
  let final = created;
  if (created !== entityId) final = (await hass.callWS({ type: "config/entity_registry/update", entity_id: created, new_entity_id: entityId })).entity_entry.entity_id;
  await hass.callWS({ type: "config/entity_registry/update", entity_id: final, name: data.name });
  return { entityId: final, how: "created" };
}
/* ---------- message targets ---------- */
/** "All phones": every phone of the Home Assistant app. "Home Assistant notifications": the bell in Home Assistant. */
const ALL_PHONES = "all_phones", HA_NOTIFICATIONS = "persistent_notification";
const phoneTargets = (hass) => {
  const ents = Object.entries(hass?.entities ?? {}).filter(([id, e]) => id.startsWith("notify.") && e?.platform === "mobile_app").map(([id]) => id);
  return ents.length ? ents : Object.keys(hass?.services?.notify ?? {}).filter((x) => x.startsWith("mobile_app_")).map((x) => `notify.${x}`);
};
/** The phone of whoever is setting up the card (the Home Assistant app's notify entity), found through their person:
    a tracker on the same device; else a phone with the same name as a tracker (a tracker from another integration);
    else the one phone named after them ("Dana's iPhone"). Undefined when none fits. */
const myPhone = (hass) => {
  const me = hass?.user?.id; if (!me) return undefined;
  const person = Object.entries(hass.states ?? {}).find(([id, s]) => id.startsWith("person.") && s?.attributes?.user_id === me)?.[1];
  const phones = Object.entries(hass.entities ?? {}).filter(([id, e]) => id.startsWith("notify.") && e?.platform === "mobile_app");
  const trackers = [].concat(person?.attributes?.device_trackers ?? []);
  for (const tr of trackers) {
    const dev = hass.entities?.[tr]?.device_id;
    const n = dev && phones.find(([, e]) => e?.device_id === dev);
    if (n) return n[0];
  }
  for (const tr of trackers) { const n = phones.find(([id]) => objectIdOf(id) === objectIdOf(tr)); if (n) return n[0]; }
  const first = String(person?.attributes?.friendly_name ?? hass.user?.name ?? "").trim().split(/\s+/)[0]?.toLowerCase();
  const named = first ? phones.filter(([, e]) => String(hass.devices?.[e?.device_id]?.name_by_user || hass.devices?.[e?.device_id]?.name || "").toLowerCase().startsWith(first)) : [];
  return named.length === 1 ? named[0][0] : undefined;
};
/** The targets chosen in the card, with "all phones" spelled out. Empty: Home Assistant notifications, so nothing is lost. */
const expandTargets = (hass, list) => {
  const out = [];
  for (const t of [].concat(list ?? []).filter(Boolean)) (t === ALL_PHONES ? phoneTargets(hass) : [t]).forEach((x) => { if (!out.includes(x)) out.push(x); });
  return out.length ? out : [HA_NOTIFICATIONS];
};

/* ---------- one automation for every AC ---------- */
/** Every AC card adds its own part (its triggers and branch) to one shared automation, named in the
    "Name - Part & Part" style. A name you gave it yourself is kept. */
const SHARED_ID = "ac_notifications_maintenance";
const partTag = (entity) => `ac_${objectIdOf(entity)}_`;
/* Message format: the title is "<icon> <name> - Notification" (or "… - Maintenance"); the details line shows the values
   only. A label stays where two values of the same kind sit side by side (two times, two percentages, two temperatures,
   two amounts of litres), or where the value alone says nothing (Password, Cycles, Credentials, Vehicle data, Video). */
const NOTE_KEEP = new Set(['Password', 'Cycles', 'Credentials', 'Vehicle data', 'Video']);
const NOTE_KIND = { time: ['Time', 'שעה', 'Starts', 'Ends', 'Date', 'Time range', 'Work hours', 'כניסת שבת', 'צאת שבת', 'כניסת חג', 'צאת חג', 'תחילת הצום', 'סיום', 'זמן כניסה', 'הדלקת נרות', 'שעת סיום', 'הדלקה בשקיעה', 'Since', 'Until', 'ניתן קודם', 'Scheduled time'], rooms: ['Rooms', 'Skipped'], dur: ['Runtime', 'Duration', 'Remaining', 'Timer'] };
const noteKind = (label, value) => {
  if (/'%'|~ ?'%'|\}\}%|\d%/.test(value)) return 'percent';
  if (/°/.test(value)) return 'temp';
  if (/(\}\}|\d) L\b/.test(value)) return 'liters';
  if (/%H:%M|strftime\(|timestamp_custom/.test(value)) return 'time';
  for (const [k, list] of Object.entries(NOTE_KIND)) if (list.includes(label)) return k;
  return `own:${label}`;
};
const noteSplit = (s) => {
  const out = []; let cur = '', i = 0, depth = 0;
  while (i < s.length) {
    const two = s.slice(i, i + 2);
    if (two === '{{' || two === '{%') { depth++; cur += two; i += 2; continue; }
    if ((two === '}}' || two === '%}') && depth > 0) { depth--; cur += two; i += 2; continue; }
    if (depth === 0 && s.slice(i, i + 3) === ' · ') { out.push(cur); cur = ''; i += 3; continue; }
    cur += s[i]; i++;
  }
  out.push(cur); return out;
};
const NOTE_LABEL = /^((?:\s*\{%-?[^%]*-?%\})*\s*)([A-Za-z][A-Za-z ]{0,18}[A-Za-z]|[A-Za-z]|[\u0590-\u05FF][\u0590-\u05FF ]{0,18}[\u0590-\u05FF]):\s+([\s\S]+)$/;
const noteEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const plainMessage = (text) => {
  const lines = String(text).split('\n'); if (lines.length < 2) return text;
  const segs = lines.map((l, i) => (i === 0 ? null : noteSplit(l)));
  const counts = {};
  segs.forEach((ss) => ss && ss.forEach((sg) => { const m = sg.match(NOTE_LABEL); if (m) { const k = noteKind(m[2].trim(), m[3]); counts[k] = (counts[k] || 0) + 1; } }));
  return lines.map((l, i) => (i === 0 ? l : segs[i].map((sg) => {
    const m = sg.match(NOTE_LABEL); if (!m) return sg;
    const label = m[2].trim();
    if (NOTE_KEEP.has(label) || counts[noteKind(label, m[3])] >= 2) return sg;
    return m[1] + m[3].replace(new RegExp(`%\\}${noteEsc(label)}: `, 'g'), '%}');
  }).join(' · '))).join('\n');
};
const noteTitle = (t) => (/Maintenance|Notification|תחזוקה|התראה/.test(String(t)) ? t : `${t} - Notification`);

const sharedAlias = (auto) => `AC - ${JSON.stringify(auto.actions ?? []).includes('"notify.') || JSON.stringify(auto.actions ?? []).includes("persistent_notification.create") ? "Notifications & Maintenance" : "Maintenance"}`;
const cardAlias = (a) => !a || /^AC - (Notifications|Maintenance)( & (Notifications|Maintenance))*$/.test(a);
/** Puts one AC's part into the shared automation, replacing what that AC added before. */
function mergeAcPart(auto, entity, part) {
  const tag = partTag(entity), out = JSON.parse(JSON.stringify(auto));
  out.triggers = (out.triggers ?? out.trigger ?? []).filter((x) => !String(x.id ?? "").startsWith(tag));
  delete out.trigger;
  out.actions = out.actions ?? out.action ?? []; delete out.action;
  let host = out.actions.find((x) => Array.isArray(x.choose));
  if (!host) { host = { choose: [] }; out.actions.push(host); }
  host.choose = host.choose.filter((x) => !(x.conditions?.[0]?.id ?? []).toString().split(",").some((id) => id.startsWith(tag)));
  if (part) { out.triggers.push(...part.triggers); host.choose.push(...part.branches); }
  out.actions = out.actions.filter((x) => !Array.isArray(x.choose) || x.choose.length);
  return out;
}
/** The targets the other ACs in the shared automation already send to (so a new AC starts with the same ones). */
const sharedTargets = (auto) => {
  const out = [];
  for (const m of JSON.stringify(auto?.actions ?? []).matchAll(/"entity_id":"(notify\.[a-z0-9_]+)"|"action":"(notify\.(?!send_message)[a-z0-9_]+)"|"action":"(persistent_notification)\.create"/g)) { const t = m[1] || m[2] || m[3]; if (!out.includes(t)) out.push(t); }
  return out;
};

/** One AC's part of the shared automation: counts each start and the run hours (for the filter reminder) and, when targets are given,
    tells them when it turns on (by hand or by which schedule) and off (how long it ran), and once a day when the filter
    needs cleaning. Every message: a title, one sentence, then the details on one line. Pure. */
function maintenancePart(entity, name, h, opts = {}) {
  const now = "{{ now().strftime('%Y-%m-%d %H:%M:%S') }}";
  const hours = `{%- set started = states('${h.started}') %}{%- set cleaned = states('${h.last_clean}') %}{%- set current = states('${h.work_hours}') | float(0) %}{%- if started in ['unknown', 'unavailable', ''] %}{{ current }}{%- else %}{%- set start = [as_timestamp(started, 0), as_timestamp(cleaned, 0)] | max %}{{ (current + [0, (as_timestamp(now()) - start) / 3600] | max) | round(2) }}{%- endif %}`;
  const targets = [].concat(opts.notify ?? []).filter(Boolean);
  const isEntity = opts.isEntity ?? (() => false);
  const tag = partTag(entity);
  const send = (heading, sentence, details) => targets.map((t) => {
    const title = noteTitle(heading), message = plainMessage(`${sentence}\n${details}`);
    if (t === HA_NOTIFICATIONS) return { action: "persistent_notification.create", data: { title, message, notification_id: `${tag}message` }, continue_on_error: true };
    return isEntity(t)
      ? { action: "notify.send_message", target: { entity_id: t }, data: { title, message }, continue_on_error: true }
      : { action: t, data: { title, message, ...(String(t).startsWith("notify.mobile_app_") ? { data: { group: String(name).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') } } : {}) }, continue_on_error: true };
  });
  const startsLimit = Number(opts.starts_limit) || 150, hoursLimit = Number(opts.hours_limit) || 125;
  // The Scheduler slot that started this minute (or the last), if one of this AC's schedules turned it on.
  const source = `{% set ns = namespace(slot='') %}{%- set nowm = now().hour * 60 + now().minute %}`
    + `{%- for s in states.switch if s.entity_id.startswith('switch.schedule_') and s.state != 'off' and ('${entity}' in (s.attributes.entities or []) or '${entity}' in (s.attributes.actions | string)) %}`
    + `{%- for t in (s.attributes.timeslots or []) if ' - ' in t %}{%- set st = (t.split(' - ')[0]).split(':') %}`
    + `{%- if (nowm - ((st[0] | int(0)) * 60 + (st[1] | int(0)))) in [0, 1] %}{% set ns.slot = t %}{% endif %}{%- endfor %}{%- endfor %}`
    + `{%- if ns.slot %}Source: Scheduled · Time range: {{ ns.slot.split(' - ')[0][:5] }}–{{ ns.slot.split(' - ')[1][:5] }}{%- else %}Source: Manual{%- endif %}`;
  const ran = `{% set s = (as_timestamp(now()) - as_timestamp(states('${h.started}'), 0)) | int(0) %}Operating time: {{ s // 3600 }} h {{ (s % 3600) // 60 }} min`;
  const due = `{{ (states('${h.starts}') | int(0) >= ${startsLimit}) or (states('${h.work_hours}') | float(0) >= ${hoursLimit}) }}`;
  const triggers = [{ trigger: "state", entity_id: entity, from: "off", id: `${tag}start` }, { trigger: "state", entity_id: entity, to: "off", id: `${tag}stop` }];
  if (targets.length) triggers.push({ trigger: "time", at: opts.check_time || "09:00:00", id: `${tag}filter_check` });
  return {
    triggers,
    branches: [
      { alias: `${name}: turned on`, conditions: [{ condition: "trigger", id: `${tag}start` }, { condition: "template", value_template: "{{ trigger.to_state.state not in ['unknown', 'unavailable'] }}" }],
        sequence: [{ action: "input_datetime.set_datetime", target: { entity_id: h.started }, data: { datetime: now } }, { action: "counter.increment", target: { entity_id: h.starts } },
          ...send(`❄️ ${name}`, `${name} was turned on.`, source)] },
      { alias: `${name}: turned off`, conditions: [{ condition: "trigger", id: `${tag}stop` }, { condition: "template", value_template: "{{ trigger.from_state is not none and trigger.from_state.state not in ['off', 'unknown', 'unavailable'] }}" }],
        sequence: [...send(`❄️ ${name}`, `${name} was turned off.`, ran), { action: "input_number.set_value", target: { entity_id: h.work_hours }, data: { value: hours } }] },
      ...(targets.length ? [{ alias: `${name}: filter check`, conditions: [{ condition: "trigger", id: `${tag}filter_check` }, { condition: "template", value_template: due }],
        sequence: send(`🔧 ${name} - Maintenance`, `The ${name} filter needs cleaning.`, `Starts: {{ states('${h.starts}') | int(0) }} / ${startsLimit} · Work hours: {{ states('${h.work_hours}') | float(0) | round(1) }} / ${hoursLimit} h`) }] : []),
    ],
  };
}
/** The shared automation as it would look with this AC's part (for tests and the setup). */
/** A phone's notify entity → its mobile app service (notify.mobile_app_…), which also shows the extra options (tag, group, buttons, pictures). Other targets stay as they are. */
const toPhoneService = (hass, list) => list.map((t) => {
  if (typeof t !== 'string' || !t.startsWith('notify.') || t.startsWith('notify.mobile_app_')) return t;
  const obj = t.slice(7), ent = hass?.entities?.[t], dev = ent?.device_id && hass?.devices?.[ent.device_id];
  const slug = (x) => String(x ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const name = [`mobile_app_${obj}`, dev && `mobile_app_${slug(dev.name_by_user || dev.name)}`].filter(Boolean).find((n) => hass?.services?.notify?.[n]);
  return name ? `notify.${name}` : t;
});
function maintenanceAutomation(entity, name, h, opts = {}, shared) {
  const base = shared ?? { triggers: [], conditions: [], actions: [], mode: "queued", max: 50, max_exceeded: "silent" };
  const auto = mergeAcPart(base, entity, maintenancePart(entity, name, h, opts));
  if (cardAlias(auto.alias)) auto.alias = sharedAlias(auto);
  auto.description = "Made by the AC Thermostat card: for every AC set up in a card, counts each start and adds the run hours for the filter cleaning reminder, and tells the people chosen in that AC's card when it turns on and off and when the filter needs cleaning. Change it in the cards, not here.";
  auto.mode = "queued"; auto.max = Math.max(Number(auto.max) || 0, 50); auto.max_exceeded = "silent";
  return auto;
}
async function ensureMaintenance(hass, entity, label, chosen = {}, opts = {}) {
  const obj = objectIdOf(entity);
  const name = label || hass.states[entity]?.attributes?.friendly_name || obj;
  const log = [];
  const h = {};
  const step = async (key, domain, suffix, title, create) => {
    // A helper picked in the card is used as it is; otherwise the card's own (found by its name, or created).
    if (chosen[key] && hass.states[chosen[key]]) {
      // A helper picked in the card is used as it is; only the card's own helper, named before as "Name Title", gets the dash.
      const id = chosen[key], cur = hass.entities?.[id]?.name ?? hass.states[id].attributes?.friendly_name ?? "";
      // Only the card's own helper (at the card's entity id) is renamed; a helper the user made keeps its name.
      const own = id === `${domain}.${obj}_${suffix}`;
      const renamed = own && !cur.includes(" - ") && cur.endsWith(` ${title}`) && cur !== `${name} - ${title}`;
      if (renamed) await hass.callWS({ type: "config/entity_registry/update", entity_id: id, name: `${name} - ${title}` }).catch(() => {});
      h[key] = id; log.push(`${title}: ${id} (in use${renamed ? ", renamed" : ""})`); return;
    }
    const r = await ensureHelper(hass, domain, `${obj}_${suffix}`, { name: `${name} - ${title}`, title, create });
    h[key] = r.entityId; log.push(`${title}: ${r.entityId} (${r.how})`);
  };
  await step("starts", "counter", "filter_runs", "Filter Runs", { initial: 0, step: 1, minimum: 0, maximum: 9999, restore: true, icon: "mdi:air-conditioner" });
  await step("work_hours", "input_number", "work_hours", "Work Hours", { min: 0, max: 100000, step: 0.01, mode: "box", unit_of_measurement: "h", icon: "mdi:air-filter" });
  await step("last_clean", "input_datetime", "last_filter_clean", "Last Filter Clean", { has_date: true, has_time: true, icon: "mdi:air-filter" });
  await step("started", "input_datetime", "run_started", "Run Started", { has_date: true, has_time: true, icon: "mdi:timer-play-outline" });
  // One automation for every AC. Count only once: skip when another automation that is on already increments this counter.
  const autoIdOf = (eid) => hass.states[eid]?.attributes?.id;
  const legacyId = `ac_card_maintenance_${obj}`; // older versions: one automation per AC
  const related = await hass.callWS({ type: "search/related", item_type: "entity", item_id: h.starts }).catch(() => ({}));
  const others = (related.automation || []).filter((a) => ![SHARED_ID, legacyId].includes(autoIdOf(a)) && hass.states[a]?.state === "on");
  let shared; try { shared = await hass.callApi("GET", `config/automation/config/${SHARED_ID}`); } catch (e) { shared = undefined; }
  // Who gets the messages: the ones chosen in this card; else the ones the other ACs already use; else the phone of
  // whoever sets up the card; else Home Assistant notifications.
  let notify = [].concat(opts.notify ?? []).filter(Boolean);
  if (!notify.length) { notify = sharedTargets(shared); if (!notify.length) { const p = myPhone(hass); notify = p ? [p] : [HA_NOTIFICATIONS]; } }
  if (others.length) log.push(`Counting: already done by ${others.join(", ")} (turn it off and set up again to let the card do it)`);
  else {
    const auto = maintenanceAutomation(entity, name, h, { ...opts, notify: toPhoneService(hass, expandTargets(hass, notify)), isEntity: (t) => !!hass.states[t] }, shared);
    await hass.callApi("POST", `config/automation/config/${SHARED_ID}`, auto);
    log.push(`Counting and messages: automation "${auto.alias}" (${shared ? "updated" : "created"})`);
    if (Object.keys(hass.states).some((id) => id.startsWith("automation.") && hass.states[id].attributes?.id === legacyId)) {
      await hass.callApi("DELETE", `config/automation/config/${legacyId}`).catch(() => {});
      log.push(`The older "AC maintenance - ${name}" automation is now part of it and was removed`);
    }
  }
  return { config: { starts: h.starts, work_hours: h.work_hours, last_clean: h.last_clean, notify }, log };
}

// Next run of a scheduler item, for display.
function scheduleSummary(item, lang, format) {
  const days = item.weekdays || [];
  const names = tr(lang, "weekdays_short");
  let dayText;
  if (item.repeat_type === "single") dayText = [tr(lang, "once"), item.start_date].filter(Boolean).join(" · ");
  else if (days.includes("daily") || days.length === 7) dayText = tr(lang, "every_day");
  else if (days.includes("workday")) dayText = names.slice(0, 5).join(" ");
  else dayText = WEEKDAYS.filter((d) => days.includes(d)).map((d) => names[WEEKDAYS.indexOf(d)]).join(" ");
  const on = (item.timeslots || [])[0];
  const off = (item.timeslots || [])[1];
  const time = (t) => formatScheduleTime(t, format);
  const range = on ? `${time(on.start)}${off ? "–" + time(off.start) : on.stop ? "–" + time(on.stop) : ""}` : "";
  const act = (on?.actions || []);
  const modeAct = act.find((a) => /set_hvac_mode$/.test(a.service));
  const tempAct = act.find((a) => /set_temperature$/.test(a.service));
  const mode = modeAct?.service_data?.hvac_mode;
  const temp = tempAct?.service_data?.temperature;
  return { dayText, range, mode, temp };
}

// The next occurrence of a wall-clock time in Home Assistant's timezone.
function nextScheduleDate(start, now = new Date(), timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now).filter((p) => p.type !== "literal").map((p) => [p.type, p.value]));
  const date = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
  if (start <= parts.hour + ":" + parts.minute) date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}
const validWallTime = (time) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);

function buildSchedule(entity, draft, tag, now = new Date(), timeZone) {
  const on = [{ service: "climate.set_hvac_mode", entity_id: entity, service_data: { hvac_mode: draft.mode } }];
  if (["cool", "heat", "heat_cool", "auto"].includes(draft.mode) && draft.temperature !== undefined) on.push({ service: "climate.set_temperature", entity_id: entity, service_data: { temperature: Number(draft.temperature) } });
  if (draft.fan) on.push({ service: "climate.set_fan_mode", entity_id: entity, service_data: { fan_mode: draft.fan } });
  const selected = WEEKDAYS.filter((d) => draft.days.includes(d));
  const once = selected.length === 0;
  const weekdays = once || selected.length === 7 ? ["daily"] : selected;
  const timeslots = [{ start: `${draft.start}:00`, stop: `${draft.stop}:00`, actions: on }];
  // Second slot at the end time turns the unit off.
  timeslots.push({ start: `${draft.stop}:00`, actions: [{ service: "climate.set_hvac_mode", entity_id: entity, service_data: { hvac_mode: "off" } }] });
  const previous = draft.item;
  const nextDate = once ? nextScheduleDate(draft.start, now, timeZone) : null;
  const previousDate = previous?.repeat_type === "single" ? previous.start_date : null;
  const item = {
    weekdays, timeslots, repeat_type: once ? "single" : "repeat",
    start_date: once ? (previousDate && previousDate > nextDate ? previousDate : nextDate)
      : (previous?.repeat_type !== "single" ? previous?.start_date ?? null : null),
    end_date: once || previous?.repeat_type === "single" ? null : previous?.end_date ?? null,
  };
  const tags = [...new Set([...(previous?.tags || []), ...(tag ? [tag] : [])])];
  if (tags.length) item.tags = tags;
  if (previous?.name) item.name = previous.name;
  return item;
}

// A timed run: one single-shot schedule that turns the AC off at the given time (HH:MM:SS, HA local time).
const TIMER_TAG = "ac_timer";
function buildTimer(entity, offTime, tag, name) {
  const item = { weekdays: ["daily"], timeslots: [{ start: offTime, actions: [{ service: "climate.set_hvac_mode", entity_id: entity, service_data: { hvac_mode: "off" } }] }], repeat_type: "single", tags: tag ? [tag, TIMER_TAG] : [TIMER_TAG] };
  if (name) item.name = name;
  return item;
}
const isTimer = (item) => (item?.tags || []).includes(TIMER_TAG);
// The clock time in the Home Assistant time zone, so the scheduler fires when the user expects.
function haClock(date, timeZone) {
  try { return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(date); }
  catch (_e) { return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`; }
}
const TIMER_CHOICES = [30, 60, 120, 180];

function draftFrom(item) {
  const s = item.timeslots?.[0] || {};
  const end = item.timeslots?.[1]?.start || s.stop || "";
  const act = s.actions || [];
  const days = item.repeat_type === "single" ? [] : item.weekdays?.includes("daily") ? [...WEEKDAYS] : WEEKDAYS.filter((d) => item.weekdays?.includes(d));
  return {
    id: item.schedule_id,
    item,
    days,
    start: String(s.start || "07:00").slice(0, 5),
    stop: String(end || "09:00").slice(0, 5),
    mode: act.find((a) => /set_hvac_mode$/.test(a.service))?.service_data?.hvac_mode || "cool",
    temperature: act.find((a) => /set_temperature$/.test(a.service))?.service_data?.temperature,
    fan: act.find((a) => /set_fan_mode$/.test(a.service))?.service_data?.fan_mode,
  };
}

function filterStatus(starts, startsLimit, hours, hoursLimit) {
  const ratios = [];
  if (starts !== undefined && startsLimit) ratios.push(starts / startsLimit);
  if (hours !== undefined && hoursLimit) ratios.push(hours / hoursLimit);
  if (!ratios.length) return { ratio: undefined, level: "unknown" };
  const ratio = Math.max(...ratios);
  return { ratio, level: ratio >= 1 ? "due" : ratio >= 0.8 ? "soon" : "ok" };
}

const STYLES = `
:host{display:block;position:relative}
ha-card{--acc:var(--mode-color,var(--primary-color));position:relative;padding:14px 16px 16px;box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column;color:var(--primary-text-color);border-radius:var(--ha-card-border-radius,24px)}
button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .15s,box-shadow .18s,transform .1s,color .15s}
button:disabled{opacity:.45;cursor:default}
.head{display:flex;align-items:center;gap:12px}
.head .title{flex:1;min-width:0}
.head .badge{flex:none;width:40px;height:40px;border-radius:var(--card-badge-radius, 10px);overflow:hidden}.head .badge img{display:block;width:100%;height:100%;object-fit:cover}
.name{font-size:var(--card-title-size, 1.1rem);font-weight:var(--card-title-weight, 500);margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sub{font-size:var(--card-sub-size, .85rem);color:var(--secondary-text-color);margin-top:2px}
.sub b{color:var(--acc);font-weight:600}
.power{width:52px; height:52px; border-radius:50%; display:grid; place-items:center; flex:none}
.power ha-icon{--mdc-icon-size:26px}
.tabs{display:flex;gap:2px;padding:3px;margin:16px 0 4px;border-radius:999px;border:1px solid var(--divider-color,rgba(127,127,127,.25));background:var(--secondary-background-color,#f1f1f1)}
.tab{flex:1;padding:8px 6px;border-radius:999px;font-size:.9rem;display:flex;align-items:center;justify-content:center;gap:6px;position:relative}
.tab ha-icon{--mdc-icon-size:18px}
.tab[aria-selected=true]{background:var(--pick-bg);color:var(--pick-fg);box-shadow:var(--pick-ring);font-weight:600}
.dial,.steps{direction:ltr}
.dial{position:relative;width:min(214px,100%);aspect-ratio:1;margin:4px auto 0;touch-action:none;user-select:none;border-radius:50%}
/* Only the ring turns the dial; a finger on the middle of the dial scrolls the page as usual. */
.dial .hole{position:absolute;inset:24%;border-radius:50%;touch-action:pan-y}
.dial svg{width:100%;height:100%;display:block}
.dial .track{stroke:var(--divider-color,rgba(127,127,127,.25));fill:none;stroke-width:14;stroke-linecap:round}
.dial .value{stroke:var(--acc);fill:none;stroke-width:14;stroke-linecap:round;transition:stroke-dashoffset .3s,stroke .3s}
.dial .knob{fill:var(--card-background-color,#fff);stroke:var(--acc);stroke-width:4;cursor:grab}
.dial .cur{fill:var(--primary-text-color);opacity:.55}
.dial .center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none}
.dial .big{font-size:46px;font-weight:300;line-height:1;font-variant-numeric:tabular-nums}
.dial .big small{font-size:18px;vertical-align:top;margin-inline-start:2px}
.dial .lbl{font-size:12px;color:var(--secondary-text-color);margin-top:4px}
.dial .action{font-size:13px;font-weight:600;color:var(--acc);margin-top:4px;min-height:1em}
.steps{display:flex;justify-content:center;align-items:center;gap:18px;margin-top:-34px;position:relative}
.step{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--secondary-background-color,#eee)}
h3{font-size:14px;font-weight:600;margin:18px 0 8px;display:flex;justify-content:space-between;align-items:baseline;gap:8px}
h3 small{font-weight:400;font-size:12px;color:var(--secondary-text-color)}
.seg{display:flex;gap:2px;padding:3px;border-radius:999px;border:1px solid var(--divider-color,rgba(127,127,127,.25));background:var(--secondary-background-color,#f1f1f1)}
.seg button{flex:1 1 0;min-width:0;padding:6px 4px;border-radius:999px;font-size:.85rem;display:flex;flex-direction:column;align-items:center;gap:2px;white-space:nowrap}
.seg button ha-icon{--mdc-icon-size:18px}
.seg button[aria-pressed=true]{background:var(--pick-bg);color:var(--pick-fg);box-shadow:var(--pick-ring);font-weight:600}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.chip{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;font-size:12.5px;background:var(--secondary-background-color,#f1f1f1);color:var(--secondary-text-color)}
.chip ha-icon{--mdc-icon-size:16px}
.chip.on{color:var(--acc);background:color-mix(in srgb,var(--acc) 14%,transparent)}
.chip.bad{color:var(--error-color,#db4437);background:color-mix(in srgb,var(--error-color,#db4437) 14%,transparent)}
.toggle{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:14px;background:var(--secondary-background-color,#f1f1f1);margin-top:10px;width:100%;box-sizing:border-box}
.switch{width:40px;height:22px;border-radius:11px;background:var(--divider-color,#bbb);position:relative;flex:none;transition:background .2s}
.switch::after{content:"";position:absolute;top:3px;inset-inline-start:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:inset-inline-start .2s}
[aria-checked=true] .switch{background:var(--acc)}
[aria-checked=true] .switch::after{inset-inline-start:21px}
.panel{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;margin-top:12px;min-width:0}
.box{padding:14px;border-radius:16px;background:var(--secondary-background-color,#f4f4f4)}
.filter{display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center}
.ring{position:relative;width:78px;height:78px}
.ring svg{width:78px;height:78px;transform:rotate(-90deg)}
.ring .t{stroke:var(--divider-color,#ddd);fill:none;stroke-width:8}
.ring span{position:absolute;inset:0;display:grid;place-items:center;font-weight:700;font-size:16px}
.lvl-ok{--lvl:var(--success-color,#43a047)}.lvl-soon{--lvl:var(--warning-color,#f0a020)}.lvl-due{--lvl:var(--error-color,#db4437)}.lvl-unknown{--lvl:var(--disabled-text-color,#999)}
.ring .f{fill:none;stroke-width:8;stroke-linecap:round;transition:stroke-dashoffset .5s;stroke:var(--lvl)}
.fstatus{font-weight:600;font-size:14px;color:var(--lvl)}
.rows{display:grid;gap:4px;margin-top:6px;font-size:13px;color:var(--secondary-text-color)}
.rows div{display:flex;justify-content:space-between;gap:8px}
.rows b,.t1,.ltr{direction:ltr;unicode-bidi:isolate}
.rows b{color:var(--primary-text-color);font-weight:600;font-variant-numeric:tabular-nums}
.bar{height:6px;border-radius:3px;background:var(--divider-color,#ddd);overflow:hidden;margin-top:3px}
.bar i{display:block;height:100%;background:var(--lvl);border-radius:3px}
.action-btn{width:100%;margin-top:12px;padding:9px;border-radius:12px;font-size:13px;background:var(--acc);color:var(--text-primary-color,#fff);font-weight:600;display:flex;align-items:center;justify-content:center;gap:8px}
.box .action-btn{width:fit-content;min-width:44%;margin-inline:auto;padding:8px 22px;border-radius:999px}
.action-btn.ghost{background:transparent;color:var(--acc);border:1px solid color-mix(in srgb,var(--acc) 55%,transparent)}
.action-btn.confirm{background:var(--warning-color,#f0a020)}
/* Unit status: compact tiles, the name and its value on one line. */
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.tile{min-width:0;padding:11px 12px;border-radius:12px;background:var(--card-background-color,#fff);display:flex;align-items:center;justify-content:space-between;gap:8px}
.tile small{min-width:0;font-size:12px;color:var(--secondary-text-color);display:flex;align-items:center;gap:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tile small ha-icon{--mdc-icon-size:14px;flex:none}
.tile b{flex:none;font-size:13px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.tile.bad b{color:var(--error-color,#db4437)}
.tile.on b{color:var(--acc)}
/* Every sensor tile and filter line opens that sensor's details. */
.tile.link,.filter .rows .link{cursor:pointer;transition:box-shadow .18s,background .15s}
.filter .rows .link{margin-inline:-6px;padding-inline:6px;border-radius:8px}
/* Parts of the line under the name open their sensor. */
.lnk{cursor:pointer;border-radius:6px;transition:background .15s,box-shadow .15s}.lnk:hover{background:color-mix(in srgb,var(--acc) 16%,transparent)}
.sched{display:flex;align-items:center;gap:6px;padding:12px;min-width:0;box-sizing:border-box;max-width:100%;border-radius:16px;background:var(--secondary-background-color,#f4f4f4)}
.sched .ico{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;flex:none;background:color-mix(in srgb,var(--m) 18%,transparent);color:var(--m)}
.sched .txt{flex:1;min-width:0}
.sched .t1{font-weight:600;font-variant-numeric:tabular-nums}
.sched .t2{font-size:12.5px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sched[data-enabled=false] .ico,.sched[data-enabled=false] .txt{opacity:.55}
.sched .icon-btn{width:34px;height:34px}
.sched .icon-btn.sw{width:auto;padding:0 2px;border-radius:12px;margin-inline-start:2px}
.icon-btn{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;flex:none}
.icon-btn ha-icon{--mdc-icon-size:20px}
.icon-btn:hover{background:color-mix(in srgb,var(--acc) 14%,transparent)}
.icon-btn.confirm{color:var(--error-color,#db4437);background:color-mix(in srgb,var(--error-color,#db4437) 14%,transparent)}
.form{position:relative;display:grid;border-radius:18px;background:var(--secondary-background-color,#f4f4f4)}
.days{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}
.days button{padding:8px 0;border-radius:10px;background:var(--card-background-color,#fff);font-size:.85rem}
.days button[aria-pressed=true]{background:var(--pick-bg);color:var(--pick-fg);box-shadow:var(--pick-ring);font-weight:600}
.times{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}
.times .time-label{display:grid;grid-template-columns:minmax(0,1fr);min-width:0;margin-inline:8px;gap:4px;font-size:12px;color:var(--secondary-text-color)}
.time-control{display:block;box-sizing:border-box;min-width:0;overflow:hidden;border-radius:12px;border:1px solid var(--divider-color,#ccc);background:var(--card-background-color,#fff)}
.time-control:focus-within{outline:2px solid var(--primary-color);outline-offset:2px}
.times input{display:block;box-sizing:border-box;min-width:0;-webkit-min-logical-width:0;max-width:100%;width:100%;margin:0;font:inherit;font-size:16px;padding:9px 10px;border:0;border-radius:0;-webkit-appearance:none;appearance:none;background:transparent;color:var(--primary-text-color);color-scheme:light dark;text-align:center}
.times input::-webkit-date-and-time-value{margin:0;min-width:0;text-align:center}
.time-field{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:40px;padding:6px 8px;color:var(--primary-text-color);font:inherit;font-size:16px;font-weight:600;font-variant-numeric:tabular-nums;cursor:pointer}
.time-field.active{border-color:var(--primary-color);box-shadow:0 0 0 1px var(--primary-color) inset}
.time-field .time-icon{--mdc-icon-size:16px;color:var(--secondary-text-color)}
.times .time-label{position:static}
.wheel-pop{position:absolute;top:0;left:0;box-sizing:border-box;z-index:30;width:230px;max-width:100%;padding:6px;border:1px solid var(--divider-color,rgba(127,127,127,.3));border-radius:18px;background:color-mix(in srgb,var(--primary-background-color,#111) 94%,transparent);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);box-shadow:0 14px 40px rgba(0,0,0,.45);animation:wheel-pop .14s ease-out}
.sheet-layer[data-kind=schedule-edit]>.sheet{height:min(490px,100%);min-height:min(490px,100%)}
.sheet-layer[data-kind=schedule-edit]{top:50%;bottom:auto;height:max(100%,min(502px,calc(100dvh - 96px)));box-sizing:border-box;transform:translateY(-50%)}
.times .wheel-pop{top:100%}.wheel-pop.twelve-hour{width:290px}.wheel-pop .wheel-col[data-part="period"]{width:42px;font-size:16px}
@keyframes wheel-pop{from{opacity:0;}}
.time-wheel{position:relative;display:flex;align-items:center;justify-content:center;gap:2px;height:180px;margin:0;border-radius:14px;overflow:hidden}
.wheel-band{position:absolute;left:4px;right:4px;top:72px;height:36px;border-radius:10px;background:color-mix(in srgb,var(--primary-text-color) 12%,transparent);pointer-events:none}
.wheel-col{position:relative;height:180px;width:44px;overflow-y:scroll;scroll-snap-type:y mandatory;overscroll-behavior:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch;-webkit-mask-image:linear-gradient(transparent,#000 30%,#000 70%,transparent);mask-image:linear-gradient(transparent,#000 30%,#000 70%,transparent)}
.wheel-col::-webkit-scrollbar{display:none}
.wheel-pad{height:72px}
.wheel-item{height:36px;line-height:36px;text-align:center;scroll-snap-align:center;color:var(--primary-text-color);font-size:18px;font-variant-numeric:tabular-nums;opacity:.45;cursor:pointer;user-select:none}
.wheel-item.on{opacity:1;font-weight:700}
.wheel-unit{position:relative;z-index:2;min-width:34px;color:var(--primary-text-color);font-size:14px;font-weight:600}
.wheel-actions{display:flex;justify-content:center;margin-top:12px}
.wheel-done{min-width:120px;padding:8px 22px;border:1px solid var(--divider-color,#ccc);border-radius:12px;background:transparent;color:var(--primary-text-color);font:inherit;font-weight:600;cursor:pointer}
.stepper{direction:ltr;display:flex;align-items:center;justify-content:space-between;padding:4px;border-radius:999px;background:var(--card-background-color,#fff)}
.stepper b{font-size:18px;font-variant-numeric:tabular-nums}
.stepper button{width:38px;height:38px;border-radius:50%;display:grid;place-items:center}
.form .row{display:flex;gap:8px}
.form .row button{flex:1}
.msg{padding:10px 12px;border-radius:12px;font-size:13px;background:color-mix(in srgb,var(--error-color,#db4437) 12%,transparent);color:var(--error-color,#db4437)}
.note{font-size:13px;color:var(--secondary-text-color);padding:6px 2px}
ha-card[data-pending=true] .controls{opacity:.75}
.quick{display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:8px;margin-top:12px}
/* Icon above the text, so three buttons fit in one row without cutting the words. */
.qbtn{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 6px;border-radius:14px;background:var(--secondary-background-color,#f1f1f1);text-align:center;min-width:0}
.qbtn>ha-icon{--mdc-icon-size:21px;color:var(--acc);flex:none}
.qbtn span{display:grid;min-width:0;max-width:100%}
.qbtn b{font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.qbtn small{font-size:12px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.qbtn.lvl-soon small{color:var(--warning-color,#f0a020)}.qbtn.lvl-due small{color:var(--error-color,#db4437)}
/* Alerts look the same in every card: a light tint of the alert colour over the whole button. */
.qbtn.qbtn.lvl-soon{background-image:linear-gradient(color-mix(in srgb,var(--warning-color,#f0a020) 16%,transparent),color-mix(in srgb,var(--warning-color,#f0a020) 16%,transparent))}.qbtn.qbtn.lvl-due{background-image:linear-gradient(color-mix(in srgb,var(--error-color,#db4437) 16%,transparent),color-mix(in srgb,var(--error-color,#db4437) 16%,transparent))}
/* The pop-up sits on the card: as wide as the card (a 6px edge stays visible), as tall as its
   content needs, up to the card's full height; centred on the card. */
.sheet-layer{position:absolute;inset:0;z-index:1;display:flex;flex-direction:column;align-items:stretch;justify-content:center;padding:6px;border-radius:var(--ha-card-border-radius,24px);overflow:clip}
/* Every pop-up sits in the middle of the card, each at its own size (on the short medium card it gets the whole height). Timer, Maintenance and a schedule being edited are just
   big enough to show everything without scrolling; the list of schedules has one fixed size and scrolls inside only when it is longer. */
.sheet-layer>.sheet{flex:0 1 auto}
.sheet-layer[data-kind=list]>.sheet{height:min(100%,380px)}
/* The card stays visible around the pop-up: no dimming or blur behind it. */
.sheet-backdrop{position:absolute;inset:0;border-radius:inherit;background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none;cursor:default}
/* Covers exactly the card. Surface and blur come from the theme: --card-popup-background, then the dialog surface; without either, 60% of the card colour with a 10px blur. */
.sheet{position:relative;margin:0;width:100%;max-height:100%;color:var(--primary-text-color);font-family:var(--ha-font-family-body,inherit);display:flex;flex-direction:column;overflow:hidden;border-radius:var(--ha-card-border-radius,24px);border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,rgba(127,127,127,.25));background:var(--card-popup-background, var(--ha-dialog-surface-background, color-mix(in srgb, var(--card-background-color,#fff) 60%, transparent)));-webkit-backdrop-filter:var(--card-popup-backdrop-filter, var(--ha-dialog-surface-backdrop-filter, blur(10px) saturate(1.2)));backdrop-filter:var(--card-popup-backdrop-filter, var(--ha-dialog-surface-backdrop-filter, blur(10px) saturate(1.2)));box-shadow:var(--dialog-box-shadow,0 12px 32px rgba(0,0,0,.3));animation:acc-in .2s ease-out}
/* Opens with a short fade only: nothing in it changes size or moves after it appears. */
@keyframes acc-in{from{opacity:0}to{opacity:1}}
/* Back and the title share one line, so the pop-up content gets the height. */
.sheet header{display:flex;flex-direction:row;align-items:center;gap:10px;padding:10px 14px 6px}
.back{display:inline-flex;align-items:center;gap:2px;min-height:34px;margin-inline-start:-6px;padding:4px 12px 4px 4px;border-radius:999px;color:color-mix(in srgb,var(--acc) 55%,var(--primary-text-color));background:color-mix(in srgb,var(--acc) 13%,transparent);font-weight:600}
.back ha-icon{--mdc-icon-size:22px}
@media (max-width:520px){.sheet-layer{padding:6px}.sheet header{padding:8px 12px 4px}.sheet-body{padding:4px 12px 14px}}
.back:hover{background:color-mix(in srgb,var(--acc) 22%,transparent)}
[dir=rtl] .back ha-icon{transform:scaleX(-1)}
.sheet h2{margin:0;font-size:16px;font-weight:600}
.sheet-body h3{margin:16px 0 8px}
.sheet-handle{display:none}
.sheet-body{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:auto;padding:4px 16px 16px}
.sheet-body .panel{margin-top:4px}
/* Schedules: everything fits the pop-up without scrolling. */
.form{gap:8px;padding:10px}
.form .times input{padding:6px 8px;font-size:15px}
.form .days button{padding:6px 0}
.form .action-btn{margin-top:0;padding:8px}
.form .stepper{padding:2px 4px}
.form .stepper button{width:34px;height:34px}
.form .stepper b{font-size:17px;min-width:44px;text-align:center}
.form .stepper button:disabled{opacity:.35}
.seg.fans button,.seg.durs button{padding:7px 2px;font-size:.82rem}
.sheet-body .sched{padding:8px 10px}
.sheet-body .sched .ico{width:32px;height:32px}
.sheet-body > .action-btn{margin-top:8px;padding:8px}
.timer-on{justify-items:center;text-align:center;gap:6px;padding:16px 12px}
.timer-on > ha-icon{--mdc-icon-size:34px;color:var(--acc)}
.timer-on b{font-size:17px;font-variant-numeric:tabular-nums}
.timer-on small{font-size:12.5px;color:var(--secondary-text-color)}
.timer-on .action-btn{width:auto;padding:8px 20px;border-radius:999px;margin-top:6px}
.qbtn.tmr-on ha-icon{color:var(--acc)}
.sheet-body .msg{margin-bottom:8px}
/* Maintenance is a small pop-up, as tall as its content: a compact filter box and the unit status. */
.maint{gap:8px}
.maint .box{padding:10px 12px}
.maint .filter{gap:12px}
.maint .ring,.maint .ring svg{width:54px;height:54px}
.maint .ring span{font-size:13px}
.maint .fstatus{font-size:13px}
.maint .rows{gap:2px;margin-top:4px;font-size:12px}
.maint .box .action-btn{margin-top:8px;padding:6px 16px;font-size:12px;min-width:0}
.maint h3{margin:4px 0 0;font-size:13px}
.maint .grid{gap:6px}
.maint .tile{padding:7px 10px}
.maint .tile b{font-size:12px}
/* An odd last tile takes the whole row, so no row has a gap. */
.maint .tile.wide{grid-column:1/-1}
/* Like Home Assistant's own climate mode buttons: icons stay neutral, the selected mode is filled with its colour. */
/* Modes keep their own colour in the same selected style. */
.seg [data-action=mode][aria-pressed=true],.seg [data-action=dmode][aria-pressed=true]{background:color-mix(in srgb,var(--m) 20%,transparent);color:color-mix(in srgb,var(--m) 65%,var(--primary-text-color));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--m) 45%,transparent)}
/* Medium layout */
.layout-medium .mrow{display:flex;align-items:center;justify-content:center;gap:16px;margin:12px 0 10px;direction:ltr}
.msteps{display:flex;align-items:center;gap:10px}
.mval{min-width:78px;text-align:center;font-size:38px;font-weight:300;font-variant-numeric:tabular-nums;color:var(--primary-text-color)}
.seg.icons button{padding:8px 4px}
.seg.icons button ha-icon{--mdc-icon-size:22px}
/* Compact layout: one row */
ha-card.layout-compact{padding:10px 12px}
.crow{display:flex;align-items:center;gap:10px;min-height:44px}
.cicon{position:relative;flex:none;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;color:var(--acc);background:color-mix(in srgb,var(--acc) 18%,transparent)}
ha-card[data-on=false] .cicon{color:var(--secondary-text-color);background:var(--secondary-background-color,#eee)}
.cicon .dot{position:absolute;top:0;inset-inline-end:0;width:9px;height:9px;border-radius:50%;background:var(--warning-color,#f0a020)}
.cicon .dot.due{background:var(--error-color,#db4437)}
.ctitle{flex:1;min-width:0;display:grid;text-align:start;gap:1px}
.ctitle .name{font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ctitle .sub{font-size:12px;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.csteps{display:flex;align-items:center;gap:4px;direction:ltr}
.csteps .step{width:32px;height:32px}
.csteps .step ha-icon{--mdc-icon-size:18px}
.cval{min-width:40px;text-align:center;font-size:18px;font-weight:600;font-variant-numeric:tabular-nums}
.power.small{width:38px;height:38px}
.power.small ha-icon{--mdc-icon-size:20px}
@media (max-width:420px){.crow .csteps .step{width:28px;height:28px}.cval{min-width:34px;font-size:16px}}
.sheet .box,.sheet .sched,.sheet .form{background:var(--frosted-glass-control-surface,color-mix(in srgb,var(--primary-text-color,#000) 5%,transparent));border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,rgba(127,127,127,.2));border-radius:calc(var(--ha-card-border-radius,24px) - 6px)}
/* No box inside the pop-up: Maintenance's filter section and the schedule editor sit straight on the pop-up's own
   surface; the schedules in the list are plain rows (no frame), like the rows in the other cards' pop-ups. */
.sheet .box,.sheet .form{background:none;border:0;border-radius:0;padding:0}
.sheet .sched{border:0}
.sheet .form.timer-on{padding:16px 12px}
.sheet .tile,.sheet .days button,.sheet .stepper,.sheet .time-control{background:var(--frosted-glass-control-surface,color-mix(in srgb,var(--primary-text-color,#000) 6%,transparent))}
ha-card[data-fixed]{height:100%}
ha-card[data-fixed] .controls{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:auto;scrollbar-width:none}
.controls::-webkit-scrollbar{display:none}
.controls>h3{font-size:13px;margin:10px 0 6px}
@media (max-width:420px){ha-card{padding:14px}.dial .big{font-size:46px}.seg button{font-size:.78rem}.grid{grid-template-columns:1fr 1fr}}
/* Power button like the JBL card: a thin ring when off; filled with the card's accent and a glow when on. */
.power{border:1px solid color-mix(in srgb,var(--primary-text-color) 22%,transparent);background:var(--ha-card-background,var(--card-background-color));color:var(--secondary-text-color);box-shadow:none;transition:box-shadow .16s,background .12s,color .12s,border-color .16s,transform .1s}
.power:not(:disabled):hover{color:var(--acc);border-color:color-mix(in srgb,var(--acc) 55%,transparent);box-shadow:0 4px 14px color-mix(in srgb,var(--acc) 30%,transparent)}
ha-card[data-on=true] .power{background:var(--acc);border-color:var(--acc);color:var(--text-primary-color,#fff);box-shadow:0 6px 20px color-mix(in srgb,var(--acc) 55%,transparent)}
ha-card[data-on=true] .power:not(:disabled):hover{color:var(--text-primary-color,#fff);border-color:var(--acc);box-shadow:0 8px 26px color-mix(in srgb,var(--acc) 70%,transparent)}
.power:not(:disabled):active{transform:scale(.96)}
`;

class AcThermostatCard extends HTMLElement {
  static getConfigElement() { return document.createElement(`${ACC_TAG}-editor`); }
  static getStubConfig(hass) {
    const climate = Object.keys(hass?.states || {}).find((e) => e.startsWith("climate."));
    return { entity: climate || "" };
  }
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._tab = "control";
    this._entries = undefined;
    this._roles = {};
    this._pendingTemp = undefined;
    this._draft = undefined;
    this._schedules = undefined;
    this._confirm = undefined;
    this._message = "";
    this.shadowRoot.addEventListener("click", (e) => this._click(e));
    this.shadowRoot.addEventListener("keydown", (e) => { const el = e.target; if ((e.key === "Enter" || e.key === " ") && el?.getAttribute?.("role") === "button" && el.localName !== "button") { e.preventDefault(); el.click(); } });
    this.shadowRoot.addEventListener("change", (e) => this._change(e));
    this.shadowRoot.addEventListener("scroll", (e) => this._wheelScroll(e), true);
    this.shadowRoot.addEventListener("pointerdown", (e) => { this._holding = true; this._dialStart(e); });
    // Never swap the DOM between pointerdown and click, or the tap is lost.
    for (const type of ["pointerup", "pointercancel"]) this.shadowRoot.addEventListener(type, () => setTimeout(() => { this._holding = false; if (this._deferred) { this._deferred = false; this._render(); } }, 80));
  }
  setConfig(config) {
    validateConfig(config);
    this._config = { ...config };
    this._roles = {};
    this._resolved = false;
    this._render();
  }
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first || !this._resolved) this._resolve();
    if (this._schedules === undefined && !this._loadingSched) { this._loadingSched = true; this._loadSchedules(); }
    // A timed run removes its own schedule when it fires; reload so the card stops showing it.
    else if (this._schedules?.some((x) => isTimer(x) && x.entity_id && !hass.states[x.entity_id])) this._loadSchedules();
    // Home Assistant hands every card a new hass object on every state change in the house
    // (several times a second). Rebuilding the card each time made icons flash and taps get
    // lost, so only redraw when one of this card's own entities (or the language) changed.
    if (!first && !this._relevantChanged(hass)) return;
    if (!this._dragging) this._render();
  }
  _watchedIds() {
    const m = this._config?.maintenance || {};
    const ids = [this._entity, ...Object.values(this._roles || {}), m.starts, m.work_hours, m.last_clean];
    for (const item of this._schedules || []) ids.push(item.entity_id);
    return ids.filter((id) => typeof id === "string" && id);
  }
  _relevantChanged(hass) {
    const seen = this._seen || {};
    const next = { __lang: hass.locale?.language || hass.language };
    let changed = next.__lang !== seen.__lang;
    for (const id of this._watchedIds()) {
      next[id] = hass.states[id];
      if (next[id] !== seen[id]) changed = true;
    }
    this._seen = next;
    return changed;
  }
  get hass() { return this._hass; }
  getCardSize() { return 8; }
  getGridOptions() { return { columns: 12, rows: "auto", min_columns: 6 }; }

  get _lang() { return langOf(this._config, this._hass); }
  _t(k, v) { return tr(this._lang, k, v); }
  get _entity() { return this._config?.entity; }
  get _state() { return this._hass?.states?.[this._entity]; }
  get _logo() {
    const logo = this._config?.logo;
    if (logo === "none") return "";
    if (logo) return logo;
    const deviceId = this._hass?.entities?.[this._entity]?.device_id;
    const maker = String(this._hass?.devices?.[deviceId]?.manufacturer || "").toLowerCase();
    return Object.entries(BRAND_LOGOS).find(([brand]) => maker.includes(brand))?.[1] || "";
  }
  _st(id) { return id ? this._hass?.states?.[id] : undefined; }
  _num(id) { const s = this._st(id); return s && !BAD.has(s.state) ? num(s.state) : undefined; }

  async _resolve() {
    if (!this._hass?.callWS || !this._entity || this._resolving) return;
    this._resolving = true;
    try {
      // Only the entities on the same device are needed: Home Assistant already gave the page that list (enabled
      // entities with their device); the whole registry is read only when the page doesn't have it yet.
      const shown = Object.values(this._hass.entities || {});
      this._entries = shown.length ? shown : await this._hass.callWS({ type: "config/entity_registry/list" });
      this._roles = resolveDiagnostics(this._entity, this._entries, this._config.entities || {});
      this._resolved = true;
    } catch (_e) {
      this._roles = { ...(this._config.entities || {}) };
      this._resolved = true;
    } finally {
      this._resolving = false;
      this._render();
    }
  }

  async _loadSchedules() {
    if (!this._hass?.callWS) return;
    // The list loaded with the card stays on show while it is refreshed, so Schedules and Timer open whole at once
    // (no "…" first that then grows into the pop-up). Only a card that never loaded its list waits for it.
    if (this._schedules === undefined) this._schedules = null;
    try {
      const all = await this._hass.callWS({ type: "scheduler" });
      const tag = this._config.schedule?.tag;
      this._schedules = all.filter((s) => (tag ? (s.tags || []).includes(tag) : false) || (s.timeslots || []).some((t) => (t.actions || []).some((a) => a.entity_id === this._entity || a.service_data?.entity_id === this._entity)));
      this._schedulerMissing = false;
    } catch (_e) {
      this._schedules = [];
      this._schedulerMissing = true;
    }
    this._render();
  }

  _call(domain, service, data) {
    this._message = "";
    return this._hass.callService(domain, service, data).catch((err) => { this._message = err?.message || this._t("error"); this._render(); });
  }

  // ---------- state helpers ----------
  get _on() { const s = this._state; return Boolean(s && !BAD.has(s.state) && s.state !== "off"); }
  get _available() { const s = this._state; return Boolean(s && !BAD.has(s.state)); }
  get _modes() { return (this._state?.attributes?.hvac_modes || []).filter((m) => m !== "off").sort((a, b) => MODE_ORDER.indexOf(a) - MODE_ORDER.indexOf(b)); }
  get _fans() { return [...(this._state?.attributes?.fan_modes || [])].sort((a, b) => FAN_ORDER.indexOf(a) - FAN_ORDER.indexOf(b)); }
  get _target() { return this._pendingTemp ?? num(this._state?.attributes?.temperature); }
  get _range() {
    const a = this._state?.attributes || {};
    return { min: num(a.min_temp) ?? 16, max: num(a.max_temp) ?? 32, step: num(a.target_temp_step) ?? 1 };
  }
  get _lastMode() { return this._on ? this._state.state : (this._lastOnMode || this._modes[0] || "cool"); }

  _modeLabel(m) { return this._t(m); }
  _fanLabel(f) { return STRINGS[this._lang]["fan_" + f] ?? STRINGS.en["fan_" + f] ?? f; }

  _statusLine() {
    const s = this._state;
    // Each part of the line under the name opens its own sensor: the AC's state and room temperature open the AC, the outdoor one its sensor.
    const link = (id, html) => id ? `<span class="lnk" role="button" tabindex="0" data-action="info" data-value="${esc(id)}">${html}</span>` : html;
    if (!s || BAD.has(s.state)) return link(this._entity, `<span>${this._t("unavailable")}</span>`);
    const cur = num(s.attributes.current_temperature);
    const ot = this._num(this._roles?.outdoor_temperature);
    const curTxt = (cur !== undefined ? ` · ${link(this._entity, `${this._t("now")} <span class="ltr">${cur}°</span>`)}` : "") + (ot !== undefined && ot > -30 ? ` · ${link(this._roles.outdoor_temperature, `${this._t("outdoor")} <span class="ltr">${ot}°</span>`)}` : "");
    if (s.state === "off") return `${link(this._entity, `<span>${this._t("is_off")}</span>`)}${curTxt}`; // plain text when off, no accent colour
    const t = this._target;
    const lead = { cool: "cooling_to", heat: "heating_to", heat_cool: "auto_to", auto: "auto_to" }[s.state];
    const main = lead && t !== undefined ? `${this._t(lead)}${t}°` : s.state === "dry" ? this._t("drying") : this._t("fan_running");
    return `${link(this._entity, `<b>${esc(main)}</b>`)}${curTxt}`;
  }

  // ---------- maintenance ----------
  get _maint() {
    const m = this._config.maintenance || {};
    return {
      starts: m.starts, work_hours: m.work_hours, last_clean: m.last_clean, reset: m.reset,
      startsLimit: Number(m.starts_limit) || (m.starts ? 150 : undefined),
      hoursLimit: Number(m.hours_limit) || (m.work_hours ? 125 : undefined),
    };
  }
  _filter() {
    const m = this._maint;
    return { ...filterStatus(this._num(m.starts), m.startsLimit, this._num(m.work_hours), m.hoursLimit), starts: this._num(m.starts), hours: this._num(m.work_hours) };
  }
  _daysAgo(id) {
    const s = this._st(id);
    if (!s || BAD.has(s.state)) return undefined;
    const ts = s.attributes?.timestamp ? s.attributes.timestamp * 1000 : Date.parse(String(s.state).replace(" ", "T"));
    if (!Number.isFinite(ts)) return undefined;
    const d0 = new Date(ts); d0.setHours(0, 0, 0, 0);
    const d1 = new Date(); d1.setHours(0, 0, 0, 0);
    return Math.round((d1 - d0) / 86400000);
  }
  _daysText(n) { return n === undefined ? "—" : n <= 0 ? this._t("today") : n === 1 ? this._t("yesterday") : this._t("days_ago", { n }); }

  async _resetFilter() {
    const m = this._maint;
    if (m.reset) {
      await this._call("script", "turn_on", { entity_id: m.reset, variables: { counter_entity: m.starts, datetime_entity: m.last_clean } });
    } else {
      if (m.starts?.startsWith("counter.")) await this._call("counter", "reset", { entity_id: m.starts });
      if (m.last_clean?.startsWith("input_datetime.")) {
        const d = new Date();
        await this._call("input_datetime", "set_datetime", { entity_id: m.last_clean, datetime: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` });
      }
      if (m.work_hours?.startsWith("input_number.")) await this._call("input_number", "set_value", { entity_id: m.work_hours, value: 0 });
      if (m.work_hours?.startsWith("sensor.")) setTimeout(() => this._call("homeassistant", "update_entity", { entity_id: m.work_hours }), 2000);
    }
    this._flash = "done";
    setTimeout(() => { this._flash = undefined; this._render(); }, 2500);
  }

  // ---------- interaction ----------
  _click(event) {
    const path = event.composedPath();
    // A tap outside the open time dropdown only closes it, like a native picker.
    if (this._draft?.wheel && !path.some((n) => n.classList?.contains("wheel-pop") || n.dataset?.action === "time")) {
      this._commitWheel();
      this._draft.wheel = undefined;
      this._render();
      return;
    }
    const el = path.find((n) => n instanceof HTMLElement && n.dataset?.action);
    if (!el || el.disabled) return;
    const a = el.dataset.action, v = el.dataset.value;
    const e = this._entity;
    if (a !== "delete" && a !== "clean") this._confirm = undefined;
    switch (a) {
      case "time":
        if (!this._draft) return;
        this._commitWheel();
        this._draft.wheel = this._draft.wheel === v ? undefined : v;
        break;
      case "wheel-done":
        if (!this._draft) return;
        this._commitWheel();
        this._draft.wheel = undefined;
        break;
      case "wheel-pick": {
        const col = el.closest(".wheel-col");
        const index = [...col.querySelectorAll(".wheel-item")].indexOf(el);
        col.scrollTop = index * WHEEL_ITEM;
        this._commitWheel();
        return;
      }
      case "tab": case "sheet":
        this._sheet = v; this._draft = undefined; this._message = "";
        if (v === "timer") this._tdraft = { min: 60, mode: this._lastMode, temperature: this._target ?? 24, fan: this._state?.attributes?.fan_mode };
        if (v === "schedule" || v === "timer") this._loadSchedules();
        break;
      case "info": if (v) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: v }, bubbles: true, composed: true })); return;
      case "more": this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: this._entity }, bubbles: true, composed: true })); return;
      case "close": this._sheet = undefined; this._draft = undefined; this._message = ""; break;
      case "power":
        if (this._on) { this._lastOnMode = this._state.state; this._call("climate", "set_hvac_mode", { entity_id: e, hvac_mode: "off" }); this._cancelTimers(); }
        else this._call("climate", "set_hvac_mode", { entity_id: e, hvac_mode: this._lastMode });
        break;
      case "mode": this._call("climate", "set_hvac_mode", { entity_id: e, hvac_mode: v }); break;
      case "fan": this._call("climate", "set_fan_mode", { entity_id: e, fan_mode: v }); break;
      case "preset": {
        const cur = this._state?.attributes?.preset_mode;
        const presets = this._state?.attributes?.preset_modes || [];
        const next = cur === v ? (presets.includes("none") ? "none" : undefined) : v;
        if (next) this._call("climate", "set_preset_mode", { entity_id: e, preset_mode: next });
        break;
      }
      case "temp": this._nudge(Number(v)); return;
      case "clean":
        if (this._confirm === "clean") { this._confirm = undefined; this._resetFilter(); }
        else { this._confirm = "clean"; clearTimeout(this._confirmTimer); this._confirmTimer = setTimeout(() => { this._confirm = undefined; this._render(); }, 4000); }
        break;
      case "add": this._draft = { days: [], start: "07:00", stop: "09:00", mode: this._modes.includes("cool") ? "cool" : this._modes[0], temperature: this._target ?? 24, fan: this._fans.includes("auto") ? "auto" : this._fans[0] }; break;
      case "edit": { const item = this._schedules?.find((s) => s.schedule_id === v); if (item) this._draft = draftFrom(item); break; }
      case "cancel": this._draft = undefined; this._message = ""; break;
      case "day": { const d = this._draft; d.days = d.days.includes(v) ? d.days.filter((x) => x !== v) : [...d.days, v]; break; }
      case "dmode": this._draft.mode = v; break;
      case "dfan": this._draft.fan = this._draft.fan === v ? undefined : v; break;
      case "dtemp": { const r = this._range; this._draft.temperature = Math.min(r.max, Math.max(r.min, (Number(this._draft.temperature) || 24) + Number(v) * r.step)); break; }
      case "save": this._saveDraft(); return;
      case "tdur": this._tdraft.min = Number(v); break;
      case "tmode": this._tdraft.mode = v; break;
      case "tfan": this._tdraft.fan = this._tdraft.fan === v ? undefined : v; break;
      case "ttemp": { const r = this._range; this._tdraft.temperature = Math.min(r.max, Math.max(r.min, (Number(this._tdraft.temperature) || 24) + Number(v) * r.step)); break; }
      case "tstart": this._startTimer(); return;
      case "tcancel": this._cancelTimers(); return;
      case "toggle": this._toggleSchedule(v); return;
      case "delete":
        if (this._confirm === "delete:" + v) { this._confirm = undefined; this._deleteSchedule(v); return; }
        this._confirm = "delete:" + v; clearTimeout(this._confirmTimer); this._confirmTimer = setTimeout(() => { this._confirm = undefined; this._render(); }, 4000);
        break;
      default: return;
    }
    this._render();
  }
  _change(event) {
    const t = event.composedPath()[0];
    if (!this._draft || !t?.dataset?.field) return;
    const field = t.dataset.field;
    if (!["start", "stop"].includes(field)) return;
    if (!["hour", "minute"].includes(t.dataset.part) || !/^\d{2}$/.test(t.value)) return;
    this._draft[field] = setTimePart(this._draft[field], t.dataset.part, t.value);
  }
  // The wheel commits the value under the band when a column stops scrolling. The card
  // does not redraw while a column is moving, so the scroll is never cut short.
  _commitWheel() {
    const field = this._draft?.wheel;
    if (!field) return;
    this.shadowRoot.querySelectorAll?.('.wheel-col').forEach(col => {
      const v = wheelValue(col);
      if (v != null) this._draft[field] = setTimePart(this._draft[field], col.dataset.part, v, this._config.time_format);
    });
    for (const timer of this._wheelTimers?.values() || []) clearTimeout(timer);
    this._wheelTimers?.clear(); this._wheelBusy = false;
  }
  _wheelScroll(event) {
    const col = event.composedPath?.()[0] || event.target;
    if (!col?.classList?.contains("wheel-col") || !this._draft) return;
    // One timer per column, so turning the hours and then the minutes keeps both.
    this._wheelTimers = this._wheelTimers || new Map();
    clearTimeout(this._wheelTimers.get(col));
    this._wheelBusy = true;
    this._wheelTimers.set(col, setTimeout(() => {
      this._wheelTimers.delete(col);
      this._wheelBusy = this._wheelTimers.size > 0;
      const field = this._draft?.wheel, value = wheelValue(col);
      if (["start", "stop"].includes(field) && /^(?:\d{2}|AM|PM)$/.test(value || "")) {
        this._draft[field] = setTimePart(this._draft[field], col.dataset.part, value, this._config.time_format);
        const text = this.shadowRoot.querySelector(`[data-action="time"][data-value="${field}"] .time-text`);
        if (text) text.textContent = formatScheduleTime(this._draft[field], this._config.time_format);
      }
      if (!this._wheelBusy && this._deferred) { this._deferred = false; this._render(); }
    }, 90));
  }
  _nudge(dir) {
    const r = this._range;
    const cur = this._target ?? 24;
    this._setTempSoon(Math.min(r.max, Math.max(r.min, Math.round((cur + dir * r.step) / r.step) * r.step)));
  }
  _setTempSoon(t) {
    this._pendingTemp = t;
    this._render();
    clearTimeout(this._tempTimer);
    this._tempTimer = setTimeout(async () => {
      await this._call("climate", "set_temperature", { entity_id: this._entity, temperature: t });
      setTimeout(() => { this._pendingTemp = undefined; this._render(); }, 1500);
    }, 700);
  }
  // Drag on the dial arc to set the temperature.
  _dialStart(event) {
    const svg = event.composedPath().find((n) => n instanceof Element && n.classList?.contains("dial-svg"));
    if (!svg || !this._on || !["cool", "heat", "heat_cool", "auto"].includes(this._state.state)) return;
    // Start only on the ring itself, so touching the dial to scroll never changes the temperature.
    const b0 = svg.getBoundingClientRect();
    const dx = event.clientX - (b0.left + b0.width / 2), dy = event.clientY - (b0.top + b0.height / 2);
    const rel = Math.hypot(dx, dy) / (b0.width / 2);
    if (rel < 0.62 || rel > 1.05 || (dy > 0 && Math.abs(dx) < dy * 0.75)) return;
    event.preventDefault();
    this._dragging = true;
    const move = (ev) => {
      const box = svg.getBoundingClientRect();
      const x = ev.clientX - (box.left + box.width / 2), y = ev.clientY - (box.top + box.height / 2);
      let ang = Math.atan2(y, x) * 180 / Math.PI; // 0 = right, 90 = down
      ang = (ang - 135 + 360) % 360; // 0 at the arc start (bottom-left)
      if (ang > 270) ang = ang > 315 ? 0 : 270;
      const r = this._range;
      const t = Math.round((r.min + (ang / 270) * (r.max - r.min)) / r.step) * r.step;
      if (t !== this._pendingTemp) { this._pendingTemp = t; this._renderDial(); }
    };
    const up = () => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      this._dragging = false;
      if (this._pendingTemp !== undefined) this._setTempSoon(this._pendingTemp);
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    move(event);
  }

  async _saveDraft() {
    const d = this._draft;
    // An end time before the start time runs overnight (e.g. 23:00–07:00); only equal times are refused.
    if (!validWallTime(d.start) || !validWallTime(d.stop) || d.start === d.stop) { this._message = this._t("bad_time"); this._render(); return; }
    if (this._schedBusy) return;
    const item = buildSchedule(this._entity, d, this._config.schedule?.tag, new Date(), this._hass.config?.time_zone);
    this._schedBusy = true;
    try {
      // The scheduler integration takes add/edit/remove over its REST API (its websocket only lists schedules).
      if (d.id) await this._hass.callApi("POST", "scheduler/edit", { schedule_id: d.id, ...item });
      else await this._hass.callApi("POST", "scheduler/add", item);
      this._draft = undefined; this._message = "";
      await this._loadSchedules();
    } catch (err) { this._message = err?.message || this._t("error"); this._render(); }
    finally { this._schedBusy = false; }
  }
  async _toggleSchedule(id) {
    const item = this._schedules?.find((s) => s.schedule_id === id);
    if (!item?.entity_id) return;
    if (this._schedBusy) return;
    this._schedBusy = true;
    try {
      await this._call("switch", item.enabled ? "turn_off" : "turn_on", { entity_id: item.entity_id });
      setTimeout(() => this._loadSchedules(), 600);
    } finally { this._schedBusy = false; }
  }
  async _deleteSchedule(id) {
    if (this._schedBusy) return;
    this._schedBusy = true;
    try {
      try { await this._hass.callApi("POST", "scheduler/remove", { schedule_id: id }); } catch (err) { this._message = err?.message || this._t("error"); }
      await this._loadSchedules();
    } finally { this._schedBusy = false; }
  }

  // ---------- render ----------
  _dialSvg() {
    const r = this._range, s = this._state;
    const t = this._target, cur = num(s?.attributes?.current_temperature);
    const R = 100, C = 2 * Math.PI * R, arc = C * 0.75;
    const frac = (v) => Math.max(0, Math.min(1, (v - r.min) / (r.max - r.min)));
    const active = this._on && t !== undefined && ["cool", "heat", "heat_cool", "auto"].includes(s.state);
    const val = active ? frac(t) : 0;
    const angle = (f) => (135 + f * 270) * Math.PI / 180;
    const pt = (f, rad = R) => [120 + rad * Math.cos(angle(f)), 120 + rad * Math.sin(angle(f))];
    const [kx, ky] = pt(val);
    const curDot = cur !== undefined ? pt(frac(cur), R) : null;
    return `<svg class="dial-svg" viewBox="0 0 240 240" aria-hidden="true">
      <circle class="track" cx="120" cy="120" r="${R}" stroke-dasharray="${arc} ${C}" transform="rotate(135 120 120)"/>
      <circle class="value" cx="120" cy="120" r="${R}" stroke-dasharray="${arc} ${C}" stroke-dashoffset="${arc * (1 - val)}" transform="rotate(135 120 120)" style="${active ? "" : "stroke:transparent"}"/>
      ${curDot ? `<circle class="cur" cx="${curDot[0]}" cy="${curDot[1]}" r="4"/>` : ""}
      ${active ? `<circle class="knob" cx="${kx}" cy="${ky}" r="11"/>` : ""}
    </svg>`;
  }
  _dialCenter() {
    const s = this._state, t = this._target, cur = num(s?.attributes?.current_temperature);
    const showTarget = this._on && t !== undefined && ["cool", "heat", "heat_cool", "auto"].includes(s?.state);
    const big = showTarget ? t : cur;
    const action = this._on ? this._modeLabel(s.state) : "";
    return `<div class="big">${big !== undefined ? esc(big) + "<small>°</small>" : "—"}</div>
      <div class="lbl" dir="${this._lang === "he" ? "rtl" : "ltr"}">${showTarget ? `${this._t("now")} ${cur ?? "—"}°` : this._on ? this._t("now") : this._t("is_off")}</div>
      <div class="action">${esc(action)}</div>`;
  }
  _renderDial() {
    const d = this.shadowRoot.querySelector(".dial");
    if (!d) return;
    d.querySelector(".dial-svg")?.remove();
    d.insertAdjacentHTML("afterbegin", this._dialSvg());
    d.querySelector(".center").innerHTML = this._dialCenter();
  }

  _controlTab() {
    const s = this._state, dis = !this._available ? "disabled" : "";
    const tempMode = this._on && ["cool", "heat", "heat_cool", "auto"].includes(s.state);
    const modes = this._modes.map((m) => `<button data-action="mode" data-value="${esc(m)}" style="--m:${MODE_COLOR[m] || "var(--primary-color)"}" aria-pressed="${s?.state === m}" ${dis}><ha-icon icon="${MODE_ICON[m] || "mdi:thermostat"}"></ha-icon>${esc(this._modeLabel(m))}</button>`).join("");
    const fans = this._fans.map((f) => `<button data-action="fan" data-value="${esc(f)}" aria-pressed="${s?.attributes?.fan_mode === f}" ${dis}>${esc(this._fanLabel(f))}</button>`).join("");
    const presets = (s?.attributes?.preset_modes || []).filter((p) => p && p !== "none");
    const preset = presets.map((p) => `<button class="toggle" data-action="preset" data-value="${esc(p)}" role="switch" aria-checked="${s.attributes.preset_mode === p}" ${dis}><span><ha-icon icon="mdi:leaf"></ha-icon> ${esc(this._t(p) === p ? p : this._t(p))}</span><span class="switch"></span></button>`).join("");
    return `<div class="dial">${this._dialSvg()}<div class="hole"></div><div class="center">${this._dialCenter()}</div></div>
      <div class="steps"><button class="step" data-action="temp" data-value="-1" aria-label="-" ${tempMode ? "" : "disabled"}><ha-icon icon="mdi:minus"></ha-icon></button><button class="power" data-action="power" aria-label="${this._t(this._on ? "turn_off" : "turn_on")}" aria-pressed="${this._on}" ${this._available ? "" : "disabled"}><ha-icon icon="mdi:power"></ha-icon></button><button class="step" data-action="temp" data-value="1" aria-label="+" ${tempMode ? "" : "disabled"}><ha-icon icon="mdi:plus"></ha-icon></button></div>
      ${modes ? `<h3>${this._t("mode")}</h3><div class="seg">${modes}</div>` : ""}
      ${fans ? `<h3>${this._t("fan")}</h3><div class="seg">${fans}</div>` : ""}
      ${preset}
      ${this._chips()}`;
  }
  _chips() {
    const r = this._roles, out = [];
    const prob = this._st(r.problem);
    if (prob?.state === "on") out.push(`<span class="chip bad lnk" role="button" tabindex="0" data-action="info" data-value="${esc(r.problem)}"><ha-icon icon="mdi:alert-circle"></ha-icon>${this._t("fault")}${prob.attributes?.fault_code !== undefined ? " " + esc(prob.attributes.fault_code) : ""}</span>`);
    return out.length ? `<div class="chips">${out.join("")}</div>` : "";
  }

  _scheduleTab() {
    if (this._schedulerMissing) return `<div class="note">${this._t("need_scheduler")}</div>`;
    if (this._draft) return this._draftForm();
    if (!this._schedules) return `<div class="note">…</div>`;
    const list = this._schedules.filter((x) => !isTimer(x));
    const rows = list.map((item) => {
      const s = scheduleSummary(item, this._lang, this._config.time_format);
      const color = MODE_COLOR[s.mode] || "var(--primary-color)";
      const what = [s.mode ? this._modeLabel(s.mode) : "", s.temp !== undefined ? s.temp + "°" : ""].filter(Boolean).join(" · ");
      const confirm = this._confirm === "delete:" + item.schedule_id;
      return `<div class="sched" data-enabled="${item.enabled !== false}" style="--m:${color}">
        <div class="ico"><ha-icon icon="${MODE_ICON[s.mode] || "mdi:calendar-clock"}"></ha-icon></div>
        <div class="txt"><div class="t1" dir="ltr">${esc(s.range)}</div><div class="t2">${esc(s.dayText)}${what ? " · " + esc(what) : ""}</div></div>
        <button class="icon-btn" data-action="edit" data-value="${esc(item.schedule_id)}" aria-label="${this._t("edit")}"><ha-icon icon="mdi:pencil"></ha-icon></button>
        <button class="icon-btn ${confirm ? "confirm" : ""}" data-action="delete" data-value="${esc(item.schedule_id)}" aria-label="${this._t(confirm ? "confirm_delete" : "delete")}" title="${this._t(confirm ? "confirm_delete" : "delete")}"><ha-icon icon="${confirm ? "mdi:delete-alert" : "mdi:delete-outline"}"></ha-icon></button>
        <button class="icon-btn sw" data-action="toggle" data-value="${esc(item.schedule_id)}" role="switch" aria-checked="${item.enabled !== false}" aria-label="${this._t(item.enabled !== false ? "enabled" : "disabled")}"><span class="switch"></span></button>
      </div>`;
    }).join("");
    return `${this._message ? `<div class="msg">${esc(this._message)}</div>` : ""}<div class="panel">${rows || `<div class="note">${this._t("no_schedules")}</div>`}</div>
      <button class="action-btn ghost" data-action="add"><ha-icon icon="mdi:plus"></ha-icon>${this._t("add")}</button>`;
  }
  _timerInfo() {
    const item = (this._schedules || []).find(isTimer);
    if (!item) return undefined;
    const at = new Date(item.timestamps?.[item.next_entries?.[0] ?? 0]);
    if (!Number.isNaN(+at) && at < Date.now() - 60000) return undefined;
    return { item, at: Number.isNaN(+at) ? undefined : at };
  }
  _durLabel(m) { return m < 60 ? this._t("min_short", { n: m }) : this._t("hour_short", { n: m % 60 ? (m / 60).toFixed(1) : m / 60 }); }
  _timerTab() {
    if (this._schedulerMissing) return `<div class="note">${this._t("need_scheduler")}</div>`;
    if (!this._schedules) return `<div class="note">…</div>`;
    const info = this._timerInfo();
    if (info) {
      const t = info.at ? formatScheduleTime(`${pad(info.at.getHours())}:${pad(info.at.getMinutes())}`, this._config.time_format) : "—";
      const left = info.at ? Math.max(0, Math.round((info.at - Date.now()) / 60000)) : undefined;
      const leftText = left === undefined ? "" : this._t("timer_left", { m: left >= 60 ? `${Math.floor(left / 60)}:${pad(left % 60)}` : this._t("min_short", { n: left }) });
      return `<div class="form timer-on"><ha-icon icon="mdi:timer-sand"></ha-icon><b>${esc(this._t("timer_off_at", { t }))}</b><small>${esc(leftText)}</small>
        ${this._message ? `<div class="msg">${esc(this._message)}</div>` : ""}
        <button class="action-btn ghost" data-action="tcancel"><ha-icon icon="mdi:timer-off-outline"></ha-icon>${this._t("timer_cancel")}</button></div>`;
    }
    const d = this._tdraft;
    const durs = TIMER_CHOICES.map((m) => `<button data-action="tdur" data-value="${m}" aria-pressed="${d.min === m}">${esc(this._durLabel(m))}</button>`).join("");
    return `<div class="form">
      <div class="seg durs" role="group" aria-label="${esc(this._t("timer"))}">${durs}</div>
      ${this._settingsHtml(d, "t")}
      ${this._message ? `<div class="msg">${esc(this._message)}</div>` : ""}
      <button class="action-btn" data-action="tstart" ${this._available ? "" : "disabled"}><ha-icon icon="mdi:play"></ha-icon>${this._t("timer_start")}</button>
    </div>`;
  }
  async _startTimer() {
    if (this._schedBusy) return;
    const d = this._tdraft, min = d.min;
    const e = this._entity, tag = this._config.schedule?.tag;
    this._schedBusy = true;
    try {
      for (const old of (this._schedules || []).filter(isTimer)) await this._hass.callApi("POST", "scheduler/remove", { schedule_id: old.schedule_id });
      await this._hass.callService("climate", "set_hvac_mode", { entity_id: e, hvac_mode: d.mode });
      if (["cool", "heat", "heat_cool", "auto"].includes(d.mode) && d.temperature !== undefined) await this._hass.callService("climate", "set_temperature", { entity_id: e, temperature: Number(d.temperature) });
      if (d.fan) await this._hass.callService("climate", "set_fan_mode", { entity_id: e, fan_mode: d.fan });
      const off = haClock(new Date(Date.now() + min * 60000), this._hass.config?.time_zone);
      await this._hass.callApi("POST", "scheduler/add", buildTimer(e, off, tag, `${this._config.name || this._state?.attributes?.friendly_name || objectId(e)} timer`));
      this._message = "";
    } catch (err) { this._message = err?.message || this._t("error"); }
    finally { this._schedBusy = false; }
    await this._loadSchedules();
  }
  async _cancelTimers() {
    const timers = (this._schedules || []).filter(isTimer);
    if (!timers.length || this._schedBusy) return;
    this._schedBusy = true;
    try { for (const t of timers) await this._hass.callApi("POST", "scheduler/remove", { schedule_id: t.schedule_id }); }
    catch (err) { this._message = err?.message || this._t("error"); }
    finally { this._schedBusy = false; }
    await this._loadSchedules();
  }
  // Temperature on top, then the mode, then the fan. Shared by the schedule form and the timed run.
  _settingsHtml(d, p) {
    const tempMode = ["cool", "heat", "heat_cool", "auto"].includes(d.mode);
    const modes = this._modes.map((m) => `<button data-action="${p}mode" data-value="${esc(m)}" style="--m:${MODE_COLOR[m] || "var(--primary-color)"}" aria-pressed="${d.mode === m}" title="${esc(this._modeLabel(m))}" aria-label="${esc(this._modeLabel(m))}"><ha-icon icon="${MODE_ICON[m]}"></ha-icon></button>`).join("");
    const fans = this._fans.map((f) => `<button data-action="${p}fan" data-value="${esc(f)}" aria-pressed="${d.fan === f}">${esc(this._fanLabel(f))}</button>`).join("");
    const temp = `<div class="stepper" ${tempMode ? "" : "data-off"}><button data-action="${p}temp" data-value="-1" aria-label="-" ${tempMode ? "" : "disabled"}><ha-icon icon="mdi:minus"></ha-icon></button><b>${tempMode ? esc(d.temperature) + "°" : "—"}</b><button data-action="${p}temp" data-value="1" aria-label="+" ${tempMode ? "" : "disabled"}><ha-icon icon="mdi:plus"></ha-icon></button></div>`;
    return `${temp}<div class="seg icons" role="group" aria-label="${esc(this._t("mode"))}">${modes}</div>${fans ? `<div class="seg fans" role="group" aria-label="${esc(this._t("fan"))}">${fans}</div>` : ""}`;
  }
  _draftForm() {
    const d = this._draft, names = this._t("weekdays_short");
    const days = WEEKDAYS.map((w, i) => `<button data-action="day" data-value="${w}" aria-pressed="${d.days.includes(w)}">${esc(names[i])}</button>`).join("");
    const picker = (field, label) => `<div class="time-label"><span>${esc(label)}</span><button type="button" class="time-control time-field${d.wheel === field ? " active" : ""}" dir="ltr" data-action="time" data-value="${field}" aria-expanded="${d.wheel === field}"><span class="time-text">${esc(formatScheduleTime(d[field], this._config.time_format))}</span><ha-icon class="time-icon" icon="mdi:clock-outline"></ha-icon></button></div>`;
    return `<div class="form">
      <div class="days" role="group" aria-label="${esc(this._t("days"))}">${days}</div>
      <div class="note">${esc(this._t("once_hint"))}</div>
      <div class="times">${picker("start", this._t("time_start"))}${picker("stop", this._t("time_end"))}
      ${d.wheel ? timeWheel(d.wheel, d[d.wheel], [this._t("unit_hours"), this._t("unit_min")], this._config.time_format, this._t("wheel_done")) : ""}</div>
      ${this._settingsHtml(d, "d")}
      ${this._message ? `<div class="msg">${esc(this._message)}</div>` : ""}
      <div class="row"><button class="action-btn ghost" data-action="cancel">${this._t("cancel")}</button><button class="action-btn" data-action="save">${this._t("save")}</button></div>
    </div>`;
  }

  _maintenanceTab() {
    const m = this._maint, r = this._roles;
    const parts = [];
    if (m.starts || m.work_hours || m.last_clean) {
      const f = this._filter();
      const pct = f.ratio === undefined ? 0 : Math.min(1, f.ratio);
      const C = 2 * Math.PI * 36;
      const status = { ok: "filter_ok", soon: "filter_soon", due: "filter_due", unknown: "filter" }[f.level];
      const bar = (v, lim) => v === undefined || !lim ? "" : `<div class="bar"><i style="width:${Math.min(100, (v / lim) * 100)}%"></i></div>`;
      const days = this._daysAgo(m.last_clean);
      const confirm = this._confirm === "clean";
      parts.push(`<div class="box lvl-${f.level}"><div class="filter">
        <div class="ring"><svg viewBox="0 0 84 84"><circle class="t" cx="42" cy="42" r="36"/><circle class="f" cx="42" cy="42" r="36" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/></svg><span>${f.ratio === undefined ? "—" : Math.round(f.ratio * 100) + "%"}</span></div>
        <div><div class="fstatus"><ha-icon icon="mdi:air-filter"></ha-icon> ${this._t(status)}</div>
          <div class="rows">
            ${m.starts ? `<div class="link" role="button" tabindex="0" data-action="info" data-value="${esc(m.starts)}"><span>${this._t("starts")}</span><b>${f.starts ?? "—"} / ${m.startsLimit}</b></div>${bar(f.starts, m.startsLimit)}` : ""}
            ${m.work_hours ? `<div class="link" role="button" tabindex="0" data-action="info" data-value="${esc(m.work_hours)}"><span>${this._t("work_hours")}</span><b>${f.hours !== undefined ? Math.round(f.hours * 10) / 10 : "—"} / ${m.hoursLimit}</b></div>${bar(f.hours, m.hoursLimit)}` : ""}
            ${m.last_clean ? `<div class="link" role="button" tabindex="0" data-action="info" data-value="${esc(m.last_clean)}"><span>${this._t("last_clean")}</span><b>${esc(this._daysText(days))}</b></div>` : ""}
          </div></div></div>
        ${(m.starts || m.last_clean) ? `<button class="action-btn ${confirm ? "confirm" : this._flash ? "" : "ghost"}" data-action="clean"><ha-icon icon="${this._flash ? "mdi:check" : "mdi:broom"}"></ha-icon>${this._t(this._flash ? "done" : confirm ? "confirm_clean" : "cleaned")}</button>` : ""}
      </div>`);
    } else parts.push(`<div class="note">${this._t("no_maint")}</div>`);

    const tiles = [];
    // The unit reports -30° when it has no reading (e.g. the outdoor unit is not running).
    const tempTile = (id, key, icon) => { const v = this._num(id); if (!id) return; const val = v === undefined ? "—" : v > -30 ? `<span class="ltr">${v}°</span>` : esc(this._t("not_measured")); tiles.push(`<div class="tile link" role="button" tabindex="0" data-action="info" data-value="${esc(id)}"${v !== undefined && v <= -30 ? ` title="${esc(this._t("no_reading"))}"` : ""}><small><ha-icon icon="${icon}"></ha-icon>${this._t(key)}</small><b>${val}</b></div>`); };
    const textTile = (id, key, icon, map) => { const s = this._st(id); if (!id) return; const val = !s || BAD.has(s.state) ? "—" : map ? map(s) : s.state; tiles.push(`<div class="tile link ${s?.state === "on" ? "on" : ""}" role="button" tabindex="0" data-action="info" data-value="${esc(id)}"><small><ha-icon icon="${icon}"></ha-icon>${this._t(key)}</small><b>${esc(val)}</b></div>`); };
    const prob = this._st(r.problem);
    if (r.problem) tiles.push(`<div class="tile link ${prob?.state === "on" ? "bad" : ""}" role="button" tabindex="0" data-action="info" data-value="${esc(r.problem)}"><small><ha-icon icon="mdi:alert-circle-outline"></ha-icon>${this._t("fault")}</small><b>${!prob || BAD.has(prob.state) ? "—" : prob.state === "on" ? `${this._t("fault")} · ${this._t("code")} ${esc(prob.attributes?.fault_code ?? "?")}` : this._t("ok")}</b></div>`);
    textTile(r.compressor, "compressor", "mdi:heat-pump-outline", (s) => this._t(s.state === "on" ? "running" : "idle"));
    tempTile(r.return_air, "return_air", "mdi:thermometer");
    tempTile(r.coil, "coil", "mdi:coolant-temperature");
    tempTile(r.outdoor_temperature, "outdoor", "mdi:home-thermometer-outline");
    const fanText = (s) => { const k = String(s.state).toLowerCase(); return ({ stopped: this._t("idle"), low: this._t("fan_low"), medium: this._t("fan_medium"), middle: this._t("fan_middle"), high: this._t("fan_high") })[k] ?? s.state; };
    textTile(r.fan_speed, "indoor_fan", "mdi:fan", fanText);
    textTile(r.outdoor_fan_speed, "outdoor_fan", "mdi:fan-chevron-up", fanText);
    textTile(r.four_way_valve, "valve", "mdi:valve", (s) => this._t(!this._on ? "valve_closed" : s.state === "on" ? "valve_heat" : "valve_cool"));
    // Two tiles per row, all the same size; only an odd last tile takes the whole row, so no row has a gap.
    if (tiles.length % 2) tiles.push(tiles.pop().replace('<div class="tile', '<div class="tile wide'));
    if (tiles.length) parts.push(`<h3>${this._t("unit")}</h3><div class="grid">${tiles.join("")}</div>`);
    return `<div class="panel maint">${parts.join("")}</div>`;
  }

  _quick() {
    const f = this._filter();
    const all = this._schedules || [];
    const list = all.filter((x) => !isTimer(x));
    let schedSub = this._t("no_sched_short");
    const next = list.filter((x) => x.enabled !== false && x.timestamps?.length).map((x) => new Date(x.timestamps[x.next_entries?.[0] ?? 0])).filter((d) => !Number.isNaN(+d)).sort((a, b) => a - b)[0];
    if (next) schedSub = this._t("next_run", { d: this._t("weekdays_short")[next.getDay()], t: formatScheduleTime(`${pad(next.getHours())}:${pad(next.getMinutes())}`, this._config.time_format) });
    else if (list.length) schedSub = this._t("n_schedules", { n: list.length });
    const timerAt = this._timerInfo()?.at;
    const timerSub = timerAt ? this._t("timer_off_at", { t: formatScheduleTime(`${pad(timerAt.getHours())}:${pad(timerAt.getMinutes())}`, this._config.time_format) }) : this._t("timer_none");
    // Short enough for three buttons in a row; the tint shows the level, the tooltip has the full text.
    const maintFull = f.ratio === undefined ? "" : `${this._t({ ok: "filter_ok", soon: "filter_soon", due: "filter_due" }[f.level])} · ${Math.round(f.ratio * 100)}%`;
    const maintSub = f.ratio === undefined ? "—" : this._t("filter_pct", { p: Math.round(f.ratio * 100) });
    const showMaint = this._maint.starts || this._maint.work_hours || this._maint.last_clean || Object.keys(this._roles).length;
    return `<div class="quick">
      <button class="qbtn" data-action="sheet" data-value="schedule"><ha-icon icon="mdi:calendar-clock"></ha-icon><span><b>${this._t("schedule")}</b><small>${esc(schedSub)}</small></span></button>
      ${this._schedulerMissing ? "" : `<button class="qbtn ${timerAt ? "tmr-on" : ""}" data-action="sheet" data-value="timer"><ha-icon icon="${timerAt ? "mdi:timer-sand" : "mdi:timer-outline"}"></ha-icon><span><b>${this._t("timer_short")}</b><small>${esc(timerSub)}</small></span></button>`}
      ${showMaint ? `<button class="qbtn lvl-${f.level}" data-action="sheet" data-value="maintenance" title="${esc(maintFull)}"><ha-icon icon="mdi:wrench-outline"></ha-icon><span><b>${this._t("maintenance")}</b><small>${esc(maintSub)}</small></span></button>` : ""}
    </div>`;
  }

  _sheetHtml() {
    if (!this._sheet) return "";
    const title = this._sheet === "schedule" ? (this._draft ? this._t(this._draft.id ? "edit" : "add") : this._t("schedules")) : this._sheet === "timer" ? this._t("timer") : this._t("maintenance");
    const body = this._sheet === "schedule" ? this._scheduleTab() : this._sheet === "timer" ? this._timerTab() : this._maintenanceTab();
    const dir = this._lang === "he" ? "rtl" : "ltr";
    const acc = this._on ? MODE_COLOR[this._state.state] : "var(--primary-color)";
    const kind = this._sheet === "schedule" ? (this._draft ? "schedule-edit" : "list") : "fit";
    return `<div class="sheet-layer" role="presentation" data-kind="${kind}" dir="${dir}" style="--acc:${acc}"><button class="sheet-backdrop" data-action="close" aria-label="${this._t("close")}"></button>
      <section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-handle"></div>
        <header><button class="back" data-action="${this._draft ? "cancel" : "close"}"><ha-icon icon="mdi:chevron-left"></ha-icon><span>${this._t("back")}</span></button><h2>${esc(title)}</h2></header>
        <div class="sheet-body">${body}</div></section></div>`;
  }

  get _layout() { return LAYOUTS.includes(this._config?.layout) ? this._config.layout : "full"; }
  _tempValue() {
    const s = this._state, t = this._target, cur = num(s?.attributes?.current_temperature);
    const tempMode = this._on && ["cool", "heat", "heat_cool", "auto"].includes(s?.state);
    return { tempMode, value: tempMode && t !== undefined ? t : cur, cur };
  }
  _steps(small) {
    const { tempMode, value } = this._tempValue();
    const dis = tempMode ? "" : "disabled";
    return `<div class="${small ? "csteps" : "msteps"}"><button class="step" data-action="temp" data-value="-1" aria-label="-" ${dis}><ha-icon icon="mdi:minus"></ha-icon></button>
      <b class="${small ? "cval" : "mval"}">${value !== undefined ? esc(value) + "°" : "—"}</b>
      <button class="step" data-action="temp" data-value="1" aria-label="+" ${dis}><ha-icon icon="mdi:plus"></ha-icon></button></div>`;
  }
  _powerBtn(cls = "") {
    return `<button class="power ${cls}" data-action="power" aria-label="${this._t(this._on ? "turn_off" : "turn_on")}" aria-pressed="${this._on}" ${this._available ? "" : "disabled"}><ha-icon icon="mdi:power"></ha-icon></button>`;
  }
  // Medium: name and status, power with -/+ and the target, mode icons, and the two pop-up buttons.
  _mediumBody() {
    const s = this._state, dis = !this._available ? "disabled" : "";
    const modes = this._modes.map((m) => `<button data-action="mode" data-value="${esc(m)}" style="--m:${MODE_COLOR[m] || "var(--primary-color)"}" aria-pressed="${s?.state === m}" title="${esc(this._modeLabel(m))}" aria-label="${esc(this._modeLabel(m))}" ${dis}><ha-icon icon="${MODE_ICON[m] || "mdi:thermostat"}"></ha-icon></button>`).join("");
    return `<div class="mrow">${this._powerBtn()}${this._steps(false)}</div>
      ${modes ? `<div class="seg icons">${modes}</div>` : ""}
      ${this._chips()}${this._quick()}`;
  }
  // Compact: one row. Tapping the icon or the name opens Home Assistant's details for the AC.
  _compactRow(name) {
    const s = this._state, f = this._filter();
    const icon = (this._on && MODE_ICON[s?.state]) || "mdi:air-conditioner";
    const dot = f.level === "due" || f.level === "soon" ? `<i class="dot ${f.level}"></i>` : "";
    return `<div class="crow">
      <button class="cicon" data-action="more" aria-label="${esc(name)}"><ha-icon icon="${icon}"></ha-icon>${dot}</button>
      <button class="ctitle" data-action="more"><span class="name">${esc(name)}</span><span class="sub">${this._statusLine()}</span></button>
      ${this._steps(true)}${this._powerBtn("small")}</div>`;
  }

  _render() {
    if (!this._config) return;
    if (this._dragging) return;
    if (this._holding || this._wheelBusy) { this._deferred = true; return; }
    const s = this._state;
    const lang = this._lang;
    const dir = lang === "he" ? "rtl" : "ltr";
    const name = this._config.name || s?.attributes?.friendly_name || this._entity || "";
    const modeColor = MODE_COLOR[this._on ? s.state : "off"];
    const focused = this.shadowRoot.activeElement;
    if (focused && focused.tagName === "INPUT" && focused.type !== "time") return;
    const scroll = this.shadowRoot.querySelector(".sheet-body")?.scrollTop;
    const layout = this._layout;
    const body = !this._entity ? `<div class="note">${this._t("editor_entity")}</div>`
      : layout === "medium" ? this._mediumBody()
      : layout === "compact" ? ""
      : this._controlTab() + this._quick();
    const inner = layout === "compact" && this._entity ? this._compactRow(name)
      : `<div class="head">${this._logo ? `<div class="badge"><img src="${esc(this._logo)}" alt=""></div>` : ""}<div class="title"><p class="name">${esc(name)}</p><div class="sub">${this._statusLine()}</div></div></div>
        <div class="controls">${body}</div>`;
    paintShadow(this.shadowRoot, `<style>${STYLES}</style>
      <ha-card dir="${dir}" class="layout-${layout}" ${Number.isFinite(Number(this._config.grid_options?.rows)) ? "data-fixed" : ""} style="--mode-color:${this._on ? modeColor : "var(--primary-color)"}" data-on="${this._on}">
        ${inner}
        ${this._message && !this._sheet ? `<div class="msg" style="margin-top:12px">${esc(this._message)}</div>` : ""}
      </ha-card>
      ${this._sheetHtml()}`);
    if (scroll) { const b = this.shadowRoot.querySelector(".sheet-body"); if (b) b.scrollTop = scroll; }
    syncWheel(this.shadowRoot);
    this._syncSheet();
  }

  // ---------- sheet: a pop-up over the card ----------
  // The pop-up opens in the middle of the card (or as tall as the card, when its content needs
  // it) and stays there: the page keeps scrolling, and the pop-up moves with the card.
  // Escape closes it.
  _keys = (event) => {
    if (event.key === "Escape" && this._draft?.wheel) { this._commitWheel(); this._draft.wheel = undefined; this._render(); return; }
    if (event.key === "Escape") { this._sheet = undefined; this._draft = undefined; this._render(); }
  };
  _syncSheet() {
    const open = Boolean(this._sheet);
    if (open === Boolean(this._sheetOpen)) return;
    this._sheetOpen = open;
    if (!open) { this._unlock(); return; }
    window.addEventListener("keydown", this._keys);
  }
  _unlock() {
    window.removeEventListener("keydown", this._keys);
    this._sheetOpen = false;
  }
  disconnectedCallback() { this._unlock(); this._sheet = undefined; this._draft = undefined; }
  connectedCallback() { if (this._sheet) { this._sheetOpen = false; this._syncSheet(); } }
}

// ---------- visual editor ----------
class AcThermostatCardEditor extends HTMLElement {
  setConfig(config) { this._config = { ...config }; this._render(); }
  set hass(hass) { this._hass = hass; if (this._form) this._form.hass = hass; else this._render(); }
  get _lang() { return langOf(this._config, this._hass); }
  _schema() {
    const t = (k) => tr(this._lang, k);
    return [
      { name: "entity", required: true, selector: { entity: { domain: "climate" } } },
      { type: "grid", name: "", schema: [
        { name: "name", selector: { text: {} } },
        { name: "logo", selector: { text: {} } },
        { name: "time_format", title: this._lang === "he" ? "פורמט שעון תזמונים" : "Schedule clock format", selector: { select: { mode: "dropdown", options: [{ value: "24h", label: "24h" }, { value: "12h", label: "12h (AM/PM)" }] } } },
        { name: "language", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: t("editor_auto") }, { value: "he", label: "עברית" }, { value: "en", label: "English" }] } } },
        { name: "layout", selector: { select: { mode: "dropdown", options: [{ value: "full", label: t("layout_full") }, { value: "medium", label: t("layout_medium") }, { value: "compact", label: t("layout_compact") }] } } },
      ] },
      { type: "expandable", name: "maintenance", title: t("editor_maint"), icon: "mdi:air-filter", schema: [
        { name: "setup", selector: { boolean: {} } },
        { name: "starts", selector: { entity: { domain: ["counter", "sensor", "input_number"] } } },
        { name: "work_hours", selector: { entity: { domain: ["sensor", "input_number"] } } },
        { name: "last_clean", selector: { entity: { domain: ["input_datetime", "sensor"] } } },
        { type: "grid", name: "", schema: [
          { name: "starts_limit", selector: { number: { min: 1, max: 10000, mode: "box" } } },
          { name: "hours_limit", selector: { number: { min: 1, max: 10000, mode: "box" } } },
        ] },
        { name: "reset", selector: { entity: { domain: "script" } } },
        { name: "notify", selector: { select: { multiple: true, mode: "dropdown", custom_value: true, options: [
          { value: ALL_PHONES, label: t("notify_all_phones") },
          { value: HA_NOTIFICATIONS, label: t("notify_ha") },
          ...Object.keys(this._hass?.states ?? {}).filter((id) => id.startsWith("notify.")).map((id) => ({ value: id, label: this._hass.states[id].attributes.friendly_name || id })),
          ...Object.keys(this._hass?.services?.notify ?? {}).filter((x) => x !== "send_message").map((x) => ({ value: `notify.${x}`, label: `notify.${x}` })),
        ] } } },
      ] },
      { type: "expandable", name: "entities", title: t("editor_sensors"), icon: "mdi:tune-variant", schema: [
        ...["problem", "compressor", "four_way_valve"].map((name) => ({ name, selector: { entity: { domain: "binary_sensor" } } })),
        ...["return_air", "coil", "outdoor_temperature", "fan_speed", "outdoor_fan_speed"].map((name) => ({ name, selector: { entity: { domain: ["sensor", "select"] } } })),
      ] },
      { type: "expandable", name: "schedule", title: t("editor_schedule"), icon: "mdi:calendar-clock", schema: [
        { name: "enable", selector: { boolean: {} } },
        { name: "tag", selector: { text: {} } },
      ] },
    ];
  }
  _render() {
    if (!this._config) return;
    const labels = { problem: "fault", compressor: "compressor", four_way_valve: "valve", return_air: "return_air", coil: "coil", outdoor_temperature: "outdoor", fan_speed: "indoor_fan", outdoor_fan_speed: "outdoor_fan", entity: "editor_entity", name: "editor_name", logo: "editor_logo", language: "editor_language", layout: "editor_layout", starts: "editor_starts", work_hours: "editor_hours", last_clean: "editor_last", starts_limit: "editor_starts_limit", hours_limit: "editor_hours_limit", reset: "editor_reset", notify: "editor_notify", tag: "editor_tag", setup: "editor_setup_maint", enable: "editor_setup_schedule" };
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => (labels[s.name] ? tr(this._lang, labels[s.name]) : s.title || s.name);
      this._form.addEventListener("value-changed", (ev) => {
        const v = { ...ev.detail.value };
        for (const k of ["maintenance", "schedule", "entities"]) {
          if (v[k]) { v[k] = Object.fromEntries(Object.entries(v[k]).filter(([, x]) => x !== "" && x !== undefined && x !== null && !(Array.isArray(x) && !x.length))); if (!Object.keys(v[k]).length) delete v[k]; }
        }
        if (!v.name) delete v.name;
        if (v.language === "auto") delete v.language;
        const was = this._config || {};
        // Turned on, or a setup that is already on gets other message targets, limits or name: write the automation again,
        // so it always counts and reports with what the card says.
        const sig = (c) => JSON.stringify([c.maintenance?.notify ?? [], c.maintenance?.starts_limit, c.maintenance?.hours_limit, c.name]);
        const maintOn = v.maintenance?.setup && (!was.maintenance?.setup || sig(v) !== sig(was));
        const schedOn = v.schedule?.enable && !was.schedule?.enable;
        this._config = v;
        if (maintOn) this._setupMaintenance();
        if (schedOn) this._setupSchedule();
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: v }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
      this._status = document.createElement("div");
      this._status.style.cssText = "white-space:pre-line;font-size:13px;opacity:.85;margin-top:8px";
      this.appendChild(this._status);
    }
    this._form.hass = this._hass;
    this._form.data = { language: "auto", time_format: "24h", ...this._config };
    this._form.schema = this._schema();
  }
  _emit() {
    this._form.data = { language: "auto", time_format: "24h", ...this._config };
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this._config }, bubbles: true, composed: true }));
  }
  async _setupMaintenance() {
    const t = (k) => tr(this._lang, k);
    if (!this._config.entity) { this._status.textContent = t("setup_pick_ac"); return; }
    if (!this._hass?.user?.is_admin) { this._status.textContent = t("setup_admin"); return; }
    if (this._busy) return;
    this._busy = true;
    this._status.textContent = t("setup_working");
    try {
      const { config, log } = await ensureMaintenance(this._hass, this._config.entity, this._config.name, this._config.maintenance || {}, { notify: this._config.maintenance?.notify, starts_limit: this._config.maintenance?.starts_limit, hours_limit: this._config.maintenance?.hours_limit });
      const m = { ...(this._config.maintenance || {}), ...config };
      if (!m.starts_limit) m.starts_limit = 150;
      if (!m.hours_limit) m.hours_limit = 125;
      this._config = { ...this._config, maintenance: m };
      this._emit();
      this._status.textContent = `${log.join("\n")}\n${t("setup_save")}`;
    } catch (err) {
      this._status.textContent = `${t("setup_failed")} ${err?.message ?? err}`;
    }
    this._busy = false;
  }
  _setupSchedule() {
    const t = (k) => tr(this._lang, k);
    if (!this._config.entity) { this._status.textContent = t("setup_pick_ac"); return; }
    const sch = { ...(this._config.schedule || {}) };
    if (!sch.tag) sch.tag = objectIdOf(this._config.entity);
    this._config = { ...this._config, schedule: sch };
    this._emit();
    const has = this._hass?.config?.components?.includes("scheduler");
    this._status.textContent = has ? `${t("setup_sched_ok")} ${sch.tag}\n${t("setup_save")}` : t("setup_sched_missing");
  }
}

if (!customElements.get(ACC_TAG)) customElements.define(ACC_TAG, AcThermostatCard);
if (!customElements.get(`${ACC_TAG}-editor`)) customElements.define(`${ACC_TAG}-editor`, AcThermostatCardEditor);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === ACC_TAG)) window.customCards.push({ type: ACC_TAG, name: "AC Thermostat Card", description: "Air conditioner thermostat with schedules and a maintenance panel", preview: true });
console.info(`%c AC-THERMOSTAT-CARD %c ${ACC_VERSION} `, "background:#4fa3ff;color:#fff;font-weight:700", "");
/* ---- Shared look (hover glow, labels that fit) ---- */
(() => {
  const TAG = 'ac-thermostat-card';
  // Hover: anything you can tap gets a soft shadow and a ring in the card's own accent; tabs too.
  const CSS = `
    /* The shared design rules of these cards (one template for all of them):
       hover: --card-hover (a glow in the card's colour, a ring and a light fill); keyboard focus: the same ring;
       selected (a chosen tab, mode, option or day): --pick-bg / --pick-fg / --pick-ring, a light tint and ring in the card's colour;
       header: the logo 40px with --card-badge-radius corners, the title --card-title-size / --card-title-weight, the line under it --card-sub-size. */
    /* The logo in the header opens the device's page in Settings. */
    :is(.head, header) .badge { cursor: pointer; transition: box-shadow .2s ease; }
    /* The header logo and the device picture stay tappable but do not light up under the mouse. */
    /* An icon keeps its place while it loads, so the text beside it never gets narrower afterwards. */
    ha-icon:not([hidden]) { min-width: var(--mdc-icon-size, 24px); min-height: var(--mdc-icon-size, 24px); }
    :host { --card-glow: 0 4px 14px color-mix(in srgb, var(--acc, var(--primary-color)) 30%, transparent), 0 0 0 1px color-mix(in srgb, var(--acc, var(--primary-color)) 45%, transparent); --card-hover: var(--card-glow), inset 0 0 0 999px color-mix(in srgb, var(--primary-text-color) 6%, transparent); --pick-bg: color-mix(in srgb, var(--acc, var(--primary-color)) 20%, transparent); --pick-fg: color-mix(in srgb, var(--acc, var(--primary-color)) 65%, var(--primary-text-color)); --pick-ring: inset 0 0 0 1px color-mix(in srgb, var(--acc, var(--primary-color)) 45%, transparent); --card-title-size: 1.1rem; --card-title-weight: 500; --card-sub-size: .85rem; --card-badge-radius: 10px; }
    :where(button, [role="button"], [role="tab"], select, a[href], .qbtn) { -webkit-tap-highlight-color: transparent; transition: box-shadow .2s ease, background-color .2s ease, border-color .2s ease; }
    :where(button, [role="button"], [role="tab"], select, a[href], .qbtn):not(:disabled):not([disabled]):not(:where(.badge, .pic)):hover { box-shadow: var(--card-hover); }
    /* Keyboard focus: the same ring on every card. */
    :where(button, [role="button"], [role="tab"], select, input, summary, a[href]):focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  `;
  let sheet;
  const style = () => {
    if (!sheet && typeof CSSStyleSheet === 'function' && 'replaceSync' in CSSStyleSheet.prototype) {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
    }
    return sheet;
  };
  // Labels that would be cut with "…" shrink instead (down to 75%). Labels of the same kind in the same place
  // (every title in a tile, every value in a wide row, every tab name) share one size, so they never differ,
  // and that size only goes down while the card keeps its width, so changing values don't make it jump.
  const STATE = /^(off|on|link|active|armed|running|ok|warn|danger|more|end|hidden)$/;
  const kind = (el) => {
    const own = [...el.classList].filter((c) => !STATE.test(c)).sort().join('.');
    const box = el.parentElement?.closest('[class]');
    const where = box ? [...box.classList].filter((c) => !STATE.test(c)).sort().join('.') : '';
    // Labels share a size within one section (tab) of a card, not across sections.
    return `${el.closest('[data-section]')?.dataset.section ?? ''}|${el.localName}.${own}<${box?.localName ?? ''}.${where}`;
  };
  // Whether an element is a label that can be cut with "…" is looked up once per element.
  const LABEL = new WeakMap();
  const isLabel = (el) => {
    let v = LABEL.get(el);
    if (v === undefined) { const t = getComputedStyle(el).textOverflow; v = t === 'ellipsis'; if (t) LABEL.set(el, v); } // not kept while the card is off the page (no style yet)
    return v;
  };
  // s: { sizes, bases, outliers } per card. Only groups that are new or have a label cut are measured again,
  // so a redraw that changes a few values costs one layout, not a few per group.
  const fit = (root, s) => {
    if (!root.host?.isConnected) return; // a late frame after the card left the page measures nothing
    const groups = new Map();
    for (const el of root.querySelectorAll('*')) {
      if (el.style.fontSize && el.dataset.fit === undefined) continue;
      if (!isLabel(el) || !el.clientWidth) continue; // the cached style check first: only labels are measured
      const key = kind(el);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(el);
    }
    // 1) Writes only: a new label in a group that already has its size takes it straight away.
    for (const [key, els] of groups) {
      const size = s.sizes.get(key), base = s.bases.get(key);
      if (size === undefined || base === undefined) continue;
      for (const el of els) if (el.dataset.fit === undefined) { el.style.fontSize = size < base ? `${size}px` : ''; el.dataset.fit = ''; }
    }
    // 2) Reads only: which groups are new, or have a label that is cut now (other than one too long at any size).
    const todo = [...groups].filter(([key, els]) => !s.sizes.has(key)
      || els.some((el) => el.scrollWidth > el.clientWidth && !s.outliers.get(key)?.has(el.textContent)));
    // 3) Only those are fitted again.
    for (const [key, els] of todo) {
      els.forEach((el) => { el.style.fontSize = ''; });
      const base = parseFloat(getComputedStyle(els[0]).fontSize);
      let size = Math.min(s.sizes.get(key) ?? base, base);
      const set = () => els.forEach((el) => { el.style.fontSize = size < base ? `${size}px` : ''; el.dataset.fit = ''; });
      // A label too long to fit even at the smallest size is cut with "…" instead, and doesn't make the others smaller.
      const keep = size;
      size = base * 0.75; set();
      const fitting = els.filter((el) => el.scrollWidth <= el.clientWidth);
      s.outliers.set(key, new Set(els.filter((el) => !fitting.includes(el)).map((el) => el.textContent)));
      size = keep; set();
      while (fitting.some((el) => el.scrollWidth > el.clientWidth) && size > base * 0.75) { size -= 0.5; set(); }
      s.sizes.set(key, size); s.bases.set(key, base);
    }
  };
  // A link to this card (…?card=<tag>, and &entity=<id> when the page has more than one) scrolls to it and
  // makes it glow once; the dashboard's pop-ups use it to jump to a device's own page.
  const focus = (card) => {
    const q = new URLSearchParams(location.search);
    if (q.get('card') !== TAG) return;
    const want = q.get('entity');
    if (want && card._config?.entity !== want) return;
    setTimeout(() => {
      if (!card.isConnected) return;
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // Cards above it can still be loading and grow, which pushes this one away: keep it in the middle while the
      // page settles (about 3 seconds), and stop as soon as the user scrolls, taps or types.
      let held = true;
      const release = () => { held = false; };
      for (const ev of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(ev, release, { once: true, passive: true });
      for (const t of [700, 1300, 2000, 3000]) setTimeout(() => {
        if (!held || !card.isConnected) return;
        const r = card.getBoundingClientRect();
        if (Math.abs(r.top + r.height / 2 - innerHeight / 2) > 80) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, t);
      const ring = 'color-mix(in srgb, var(--primary-color) 70%, transparent)';
      card.animate([{ boxShadow: '0 0 0 0 transparent' }, { boxShadow: `0 0 0 3px ${ring}`, offset: 0.25 }, { boxShadow: `0 0 0 3px ${ring}`, offset: 0.7 }, { boxShadow: '0 0 0 0 transparent' }], { duration: 2200, easing: 'ease-out' });
      q.delete('card'); q.delete('entity');
      history.replaceState(history.state, '', `${location.pathname}${q.toString() ? `?${q}` : ''}${location.hash}`);
    }, 450);
  };
  // Tapping the logo in the header opens the device's page in Settings (its integration, entities and logs).
  const deviceOf = (card) => {
    const direct = card._dev?.id ?? card._device?.id;
    if (direct) return direct;
    const entities = (card._hass ?? card.hass)?.entities ?? {};
    const ids = [];
    const take = (v) => { if (typeof v === 'string' && /^[a-z_]+\.[a-z0-9_]+$/.test(v) && !ids.includes(v)) ids.push(v); };
    for (const src of [card._entity, card._config?.entity, card._config, card._c, card._roles, card._map, card._entities]) {
      if (src && typeof src === 'object') Object.values(src).forEach(take); else take(src);
    }
    return ids.map((id) => entities[id]?.device_id).find(Boolean);
  };
  const openDevice = (card, ev) => {
    const badge = ev.composedPath().find((el) => el instanceof Element && el.classList.contains('badge') && el.closest('.head, header'));
    // A card can name its own page (the Raspberry Pi card opens the hardware page); otherwise the device's page.
    const id = badge && !card._logoPath && deviceOf(card);
    const path = badge && (card._logoPath ?? (id ? `/config/devices/device/${id}` : undefined));
    if (!path) return;
    ev.stopPropagation();
    history.pushState(null, '', path);
    window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
  };
  const setup = (card) => {
    const root = card.shadowRoot;
    if (!root || card.__shared) return !!card.__shared;
    card.__shared = true;
    const s = style();
    if (s && !root.adoptedStyleSheets.includes(s)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, s];
    // New text is fitted before the browser draws it, so a label never shows big and then shrinks.
    // A new card width (the dashboard laying itself out while it loads, a turned phone) starts the sizes over
    // straight away, also before the browser draws, and so does the font finishing loading.
    const sizes = { sizes: new Map(), bases: new Map(), outliers: new Map() };
    const later = () => { sizes.sizes.clear(); sizes.bases.clear(); sizes.outliers.clear(); fit(root, sizes); };
    // The second look, a frame later, catches an icon or font that finished loading; it only measures what changed.
    let next = 0;
    card.__sharedObs = [new MutationObserver(() => { fit(root, sizes); cancelAnimationFrame(next); next = requestAnimationFrame(() => fit(root, sizes)); }), new ResizeObserver(later)];
    card.__sharedObs[0].observe(root, { childList: true, subtree: true, characterData: true });
    card.__sharedObs[1].observe(card);
    later();
    document.fonts?.ready?.then(() => { if (card.isConnected) later(); });
    card.__focus = () => focus(card);
    window.addEventListener('location-changed', card.__focus);
    focus(card);
    if (!root.__deviceLink) { root.__deviceLink = true; root.addEventListener('click', (ev) => openDevice(card, ev)); }
    return true;
  };
  // The browser reads a card's connectedCallback once, when the card is defined, so the wrap below does not reach
  // cards on the dashboard; the first hass does. Home Assistant hands it over before the card is on the page, so
  // the card is looked at again every frame until it is (at most ~2 s): the labels are fitted before the first draw.
  const whenOn = (card, n = 0) => {
    if (card.__shared || card.__sharedWait && n === 0) return;
    card.__sharedWait = true;
    if ((card.isConnected && setup(card)) || n > 120 || typeof requestAnimationFrame !== 'function') { card.__sharedWait = false; return; }
    requestAnimationFrame(() => { card.__sharedWait = false; whenOn(card, n + 1); });
  };
  const patch = (C) => {
    if (!C || C.prototype.__sharedLook) return;
    C.prototype.__sharedLook = true;
    const connected = C.prototype.connectedCallback;
    const disconnected = C.prototype.disconnectedCallback;
    C.prototype.connectedCallback = function (...args) {
      const result = connected?.apply(this, args);
      if (!setup(this)) requestAnimationFrame(() => setup(this));
      return result;
    };
    C.prototype.disconnectedCallback = function (...args) {
      this.__sharedObs?.forEach((o) => o.disconnect());
      if (this.__focus) window.removeEventListener('location-changed', this.__focus);
      this.__shared = false;
      return disconnected?.apply(this, args);
    };
    // A card whose shadow root is made after it's attached (on the first hass) is picked up here.
    const hassDesc = Object.getOwnPropertyDescriptor(C.prototype, 'hass');
    if (hassDesc?.set) {
      Object.defineProperty(C.prototype, 'hass', {
        ...hassDesc,
        set(value) { hassDesc.set.call(this, value); if (!this.__shared) whenOn(this); },
      });
    }
  };
  if (customElements.get(TAG)) patch(customElements.get(TAG));
  else customElements.whenDefined(TAG).then(() => patch(customElements.get(TAG)));
})();
/* ---- end shared look ---- */
