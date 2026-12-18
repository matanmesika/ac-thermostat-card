# AC Thermostat Card

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=matanmesika&repository=ac-thermostat-card&category=plugin)
[![Release](https://img.shields.io/github/v/release/matanmesika/ac-thermostat-card)](https://github.com/matanmesika/ac-thermostat-card/releases/latest)

A thermostat card for a split air conditioner in Home Assistant. It controls the unit, keeps weekly schedules and tracks filter cleaning, all in one card, in English or Hebrew. It was built for Tadiran units on [Tuya Local](https://github.com/make-all/tuya-local), and it works with any `climate` entity.

## Screenshots

| Full | Hebrew | Off |
| :---: | :---: | :---: |
| ![Full layout](https://raw.githubusercontent.com/matanmesika/ac-thermostat-card/main/docs/card-en.webp) | ![Hebrew](https://raw.githubusercontent.com/matanmesika/ac-thermostat-card/main/docs/card-he.webp) | ![Off](https://raw.githubusercontent.com/matanmesika/ac-thermostat-card/main/docs/card-off.webp) |

| Medium | Compact row |
| :---: | :---: |
| ![Medium layout](https://raw.githubusercontent.com/matanmesika/ac-thermostat-card/main/docs/card-heat-medium.webp) | ![Compact layout](https://raw.githubusercontent.com/matanmesika/ac-thermostat-card/main/docs/card-compact.webp) |

| Maintenance pop-up | Schedules pop-up | Edit a schedule |
| :---: | :---: | :---: |
| ![Maintenance](https://raw.githubusercontent.com/matanmesika/ac-thermostat-card/main/docs/maintenance.webp) | ![Schedules](https://raw.githubusercontent.com/matanmesika/ac-thermostat-card/main/docs/schedules.webp) | ![Edit a schedule](https://raw.githubusercontent.com/matanmesika/ac-thermostat-card/main/docs/schedule-edit.webp) |

## Features

- **Dial** with the target temperature. Drag the ring or use − / +. The power button sits between them. A finger on the middle of the dial scrolls the page as usual.
- **Modes and fan speed** as segmented buttons. The selected mode is filled with its colour, taken from the theme's climate colours where it defines them.
- **Three layouts:**
  - `full`: dial, modes, fan and the pop-up buttons.
  - `medium`: target with − / + and power, mode icons, and the pop-up buttons.
  - `compact`: a single row. Tapping the name opens Home Assistant's details dialog.
- **Schedules pop-up:** on/off schedules with mode, temperature and fan, stored in the [Scheduler integration](https://github.com/nielsfaber/scheduler-component).
- **Timed run:** in the Schedules pop-up, pick 30 min, 1, 2 or 3 hours and tap **Start**. The AC turns on now (in its last mode) and turns off by itself at the end. The off time is a one-time Scheduler entry, so it runs on the server even when no browser is open. The pop-up shows when it turns off and how long is left, with a button to cancel. Turning the AC off from the card cancels the timer too.
- **Maintenance pop-up:**
  - Filter status from a starts counter and/or a work-hours sensor, with a "Filter cleaned" button.
  - The unit's own sensors: fault, compressor, return air, coil, outdoor temperature, indoor and outdoor fan, and the 4-way valve.
- **Pop-ups stay on the card.** They are sized to the screen but never larger than the card. Their surface and blur come from the theme's dialog settings, and a Back button closes them. The page keeps scrolling while one is open.
- **Light on the browser.** The card only redraws when one of its own entities changes.
- Hebrew (right to left) and English, light and dark themes, phone-sized touch targets.

## Requirements

- A `climate` entity for the air conditioner.
- Optional: the [Scheduler integration](https://github.com/nielsfaber/scheduler-component) for the Schedules pop-up (its own card is not needed).
- Optional: a counter, work-hours sensor and last-clean date for filter maintenance (see below).

## Installation

### HACS (recommended)

[![Open your Home Assistant instance and open a repository inside HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=matanmesika&repository=ac-thermostat-card&category=plugin)

1. Click the button above, or in **HACS → ⋮ → Custom repositories** add `https://github.com/matanmesika/ac-thermostat-card` with type **Dashboard**.
2. Find **AC Thermostat Card** and choose **Download**.
3. Reload the browser (on the phone app: close and reopen it).

### Manual

Copy `dist/ac-thermostat-card.js` to `<config>/www/community/ac-thermostat-card/`, then add `/local/community/ac-thermostat-card/ac-thermostat-card.js` as a **JavaScript module** under **Settings → Dashboards → ⋮ → Resources**.

## Setup

Add the card from the dashboard editor (**Add card → AC Thermostat Card**). Every option is in the visual editor. Or use YAML:

```yaml
type: custom:ac-thermostat-card
entity: climate.living_room_ac
```

### Unit sensors: automatic or manual

The card looks at the other entities of the same device as the `climate` entity and finds the unit's sensors by name (Tuya Local naming: `..._problem`, `..._compressor`, `..._return_air_temperature`, `..._coil_temperature`, `..._outdoor_temperature`, `..._fan_speed`, `..._outdoor_fan_speed`, `..._four_way_valve`). To choose a sensor yourself, open **Sensors** in the editor, or set it under `entities:`. A sensor you set always wins over the automatic one.

```yaml
entities:
  problem: binary_sensor.living_room_ac_problem
  compressor: binary_sensor.living_room_ac_compressor
  four_way_valve: binary_sensor.living_room_ac_four_way_valve
  return_air: sensor.living_room_ac_return_air_temperature
  coil: sensor.living_room_ac_coil_temperature
  outdoor_temperature: sensor.living_room_ac_outdoor_temperature
  fan_speed: sensor.living_room_ac_fan_speed
  outdoor_fan_speed: sensor.living_room_ac_outdoor_fan_speed
```

### Filter maintenance

```yaml
maintenance:
  starts: counter.living_room_ac_filter_runs      # starts since the last cleaning
  work_hours: sensor.living_room_ac_work_hours    # hours since the last cleaning
  last_clean: input_datetime.living_room_ac_last_filter_clean
  starts_limit: 150   # default 150
  hours_limit: 125    # default 125
  reset: script.reset_ac_filter_maintenance       # optional
```

The filter shows **Clean soon** at 80% of either limit and **Needs cleaning** at 100%. **Filter cleaned** runs the `reset` script with `counter_entity` and `datetime_entity` as variables. Without a script, it resets the counter and the work hours (when they are an `input_number`) and sets the date itself.

**Automatic setup:** in the card editor, open **Maintenance** and turn on **Create the maintenance sensors for this AC**. For the chosen `climate` entity the card creates whatever is missing, named after the entity (`climate.living_room_ac` → `living_room_ac_…`):

| Helper | Entity |
|---|---|
| Starts counter | `counter.<ac>_filter_runs` |
| Work hours | `input_number.<ac>_work_hours` (h) |
| Last cleaning | `input_datetime.<ac>_last_filter_clean` |
| Run started | `input_datetime.<ac>_run_started` |

The helpers are named after the AC, with a dash: **&lt;AC&gt; - Filter Runs**, **&lt;AC&gt; - Work Hours**, **&lt;AC&gt; - Last Filter Clean**, **&lt;AC&gt; - Run Started**. The card's own helpers made by an older version with the older names get the dash; a helper you picked in the card, or named yourself, is never renamed.

**One automation for every AC:** each AC set up in a card adds its own part to one automation, **AC - Notifications & Maintenance** (just **AC - Maintenance** while no messages are sent). Its part counts each start and adds the run hours when the AC turns off. It also sends a message when the AC turns on (by hand, or by which schedule and its time range) and off (how long it ran), and every morning at 09:00 while the filter needs cleaning (starts and work hours against the limits). Each message has a title, one sentence and the details on one line. Setting up an AC again replaces only that AC's part. A name you gave the automation yourself is kept. An older **AC maintenance - &lt;name&gt;** automation from the card is folded in and removed.

**Who gets the messages** (`maintenance.notify`, several allowed):
- the targets picked in **Send on/off and filter messages to**;
- **All phones**: every phone with the Home Assistant app;
- **Home Assistant notifications**: the bell in Home Assistant.

Left empty, a new AC gets the same targets as the other ACs in the automation. When it is the first, it gets the phone of whoever sets it up: their person's tracker, the phone with the same name, or the one phone named after them. When no phone is found, the messages go to Home Assistant notifications, so none is lost. The card fills the choice in, so you see it before saving.

Helpers that already exist are reused. When another automation that is on already counts this AC, the card leaves the counting to it, so nothing is counted twice; turn that automation off and set up again to let the card take over. It fills in the maintenance options and the default limits; save the card to keep them. Needs an admin user.

### Schedules

```yaml
schedule:
  tag: living_room_ac   # optional: groups this unit's schedules in the Scheduler
```

Without a tag, the card shows every Scheduler schedule whose actions target this `climate` entity.

**Automatic setup:** turn on **Set up schedules for this AC** under **Schedules** in the editor. It sets the tag to the entity's name (`living_room_ac`) and checks that the Scheduler integration is installed. Schedules need no extra helpers. New schedules start with no days selected. Saving without selecting days runs once at the next start time in Home Assistant's timezone. Select days for a weekly schedule. Start and end are chosen in 24-hour time: each field shows HH:MM, and tapping it opens a small dropdown under the field with an iPhone-style wheel for hours (00–23) and minutes (00–59). Tap outside to close it. There is no AM/PM on any device. An end time before the start time runs overnight (for example 23:00–07:00).

### All options

| Option | Default | Description |
| --- | --- | --- |
| `entity` | — | The `climate` entity (required). |
| `name` | entity name | Card title. |
| `logo` | Tadiran logo (ships with the card) | A company logo shown as a 40 px tile at the left of the title. For a Tadiran AC the card shows its own logo; `none` hides it; a local `/local/`, `/api/` or `/hacsfiles/` URL shows another logo. |
| `language` | auto | `he` or `en`. Auto follows Home Assistant's language. |
| `layout` | `full` | `full`, `medium` or `compact`. |
| `entities` | automatic | Unit sensors, see above. |
| `maintenance` | — | Filter maintenance, see above. |
| `schedule.tag` | — | Scheduler tag for this unit's schedules. |

### Styling

The pop-ups use the theme's `--ha-dialog-surface-background` at about 60% and the card's blur. To set them yourself, add these to a theme: `--card-popup-background` and `--card-popup-backdrop-filter`. The mode colours come from `--state-climate-cool-color`, `--state-climate-heat-color`, `--state-climate-fan_only-color` and `--state-climate-auto-color`. Dry and heat-cool use `--ac-card-dry-color` and `--ac-card-heat-cool-color`, because Home Assistant's default dry colour is the same orange as heat.

## License

MIT
