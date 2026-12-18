# Changelog

## v1.1.12 — 2026-12-18

The schedule time wheel opens as a small dropdown under the tapped field (hours and min on one row, 24-hour only) instead of pushing the form down. Tap outside to close it.

## v1.1.11 — 2026-12-18

Schedule times keep the HH:MM field and open an iPhone-style 24-hour wheel (hours 00–23, minutes 00–59) when tapped, replacing the two lists from v1.1.10.

## v1.1.10 — 2026-12-18

Schedule times use an hour list (00–23) and a minute list (00–59) in the same field, so they are 24-hour on every device with no AM/PM.

## v1.1.9 — 2026-12-18

Restore the native schedule time picker (as in v1.1.5–v1.1.7) and remove the custom 24-hour clock added in v1.1.8.

## v1.1.7 — 2026-12-15

Inset and clip the native time controls to prevent overlap on narrow screens. Add mobile WebKit layout verification.

## v1.1.6 — 2026-12-15

Constrain native time inputs to their grid columns on narrow screens. Label schedule times Start and End in both languages.

## v1.1.5 — 2026-12-15

Restore the native start and end time picker used in v1.1.3. Request a 24-hour locale and retain one-time scheduling when no days are selected. Correct the displayed card version.

## v1.1.4 — 2026-12-15

New schedules start with no days selected and run once at the next local start time if saved without days. Select days to repeat weekly. Time selectors use 24-hour hours and minutes. See docs/releases/v1.1.4.md.

## v1.1.3 — 2026-12-15

Helpers you picked in the card are never renamed; only the card's own helpers get the dash. The climate entity's hvac_modes are escaped in the mode buttons. See docs/releases/v1.1.3.md.

## v1.1.2 — 2026-12-09

Pop-ups sit in the middle of the card and keep one size: Timer, Maintenance and the schedule editor fit their content, the list of schedules has a fixed size. The card draws once when the dashboard loads. No changes to options or entities. See docs/releases/v1.1.2.md.

## v1.1.0 — 2026-12-07

One automation for every AC (AC - Notifications & Maintenance), helper names with a dash, and message targets: All phones, Home Assistant notifications, and a default from the other ACs or your own phone.

## v1.0.11 — 2026-11-30

The repository now runs the HACS validation action on every change, ahead of joining the HACS default store. No changes to the card, its options or entities. See docs/releases/v1.0.11.md.

## v1.0.10 — 2026-11-30

The Tadiran logo ships inside the card and shows by default for Tadiran ACs; `logo: none` hides it. Unit status tiles are all the same size, two per row. See docs/releases/v1.0.10.md.

## v1.0.9 — 2026-11-30

The power button looks and moves like the JBL card's: a thin ring when off, filled with the mode colour and a glow when on, and a small press on click. See docs/releases/v1.0.9.md.

## v1.0.8 — 2026-11-29

An optional company logo next to the title (`logo`), and "Off" in the status line is plain text instead of the accent colour. See docs/releases/v1.0.8.md.

## v1.0.7 — 2026-11-29

A smaller Maintenance pop-up, as tall as its content instead of the whole card, with a compact filter box and unit status; Schedules grows with its list; and every unit value is shown: "Not measured" instead of a dash when the outdoor sensor has no reading, "Closed" for the 4-way valve while the AC is off. See docs/releases/v1.0.7.md.

## v1.0.6 — 2026-11-29

Pop-ups open in the middle of the whole card, or as tall as the card when their content needs it, even when part of the card is off screen. See docs/releases/v1.0.6.md.

## v1.0.5 — 2026-11-29

No more flashing when the card updates: it updates only what changed, so its buttons, icons and styles stay in place on every state change. See docs/releases/v1.0.5.md.

## v1.0.4 — 2026-11-29

The page scrolls again while a pop-up is open; the pop-up stays in its place on the card and moves with it. See docs/releases/v1.0.4.md.

## v1.0.3 — 2026-11-29

Pop-ups open in the middle of the card on screen, the page behind them stays still, and the card's buttons no longer flash when a pop-up opens or closes. See docs/releases/v1.0.3.md.

## v1.0.2 — 2026-11-29

The card keeps the theme's look (card-mod) after it updates. See docs/releases/v1.0.2.md.

## v1.0.1 — 2026-11-29

Pop-ups take their surface and blur from the theme. See docs/releases/v1.0.1.md.

## v1.0.0 — 2026-11-28

First release. See docs/releases/v1.0.0.md.
