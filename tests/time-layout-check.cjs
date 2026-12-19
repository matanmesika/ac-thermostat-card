const fs = require('node:fs');
const assert = require('node:assert/strict');
const { webkit, devices } = require(process.env.PLAYWRIGHT_MODULE);
const card = process.argv[2];
(async () => {
  const browser = await webkit.launch();
  try {
    for (const width of [320, 375, 390, 430]) {
      const context = await browser.newContext({ ...devices['iPhone 13'], viewport: { width, height: 850 } });
      const page = await context.newPage();
      await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><div id="host" style="display:block;width:100%;--primary-text-color:#fff;--secondary-text-color:#aaa;--divider-color:#666"></div>');
      const source = fs.readFileSync('dist/' + card + '.js', 'utf8');
      const styles = card.startsWith('ac-') ? 'STYLES' : 'STYLE';
      await page.addScriptTag({ type: 'module', content: source + '\nwindow.__layoutStyles = ' + styles + '; window.__layoutSync = syncWheel;' });
      await page.waitForFunction(() => typeof window.__layoutStyles === 'string');
      const result = await page.evaluate((card) => {
        const host = document.querySelector('#host');
        const root = host.attachShadow({ mode: 'open' });
        const el = document.createElement(card);
        let form;
        if (card.startsWith('ac-')) {
          el._config = { language: 'en' };
          el._hass = { states: {} };
          el._draft = { days: [], start: '07:00', stop: '09:00' };
          el._settingsHtml = () => '';
          form = el._draftForm();
        } else {
          el._editing = { days: new Set(), start: '07:00', stop: '09:00' };
          const container = document.createElement('div');
          el._renderForm(container);
          form = container.innerHTML;
        }
        root.innerHTML = '<style>' + window.__layoutStyles + '</style><div class="sheet"><div class="sheet-body">' + form + '</div></div>';
        const controls = [...root.querySelectorAll('.time-control')];
        const rects = controls.map(e => e.getBoundingClientRect());
        const inputs = [...root.querySelectorAll('.times .time-control')].map(c => c.textContent.trim());
        return {
          count: controls.length,
          gap: rects[1].left - rects[0].right,
          widths: rects.map(r => r.width),
          clipped: controls.every(e => getComputedStyle(e).overflow === 'hidden'),
          inputs,
          inside: rects.every(r => r.left >= 0 && r.right <= innerWidth + 1)
        };
      }, card);
      assert.equal(result.count, 2);
      assert.ok(result.gap >= 26, JSON.stringify(result));
      assert.ok(result.widths.every(w => w > 60), JSON.stringify(result));
      assert.ok(Math.abs(result.widths[0] - result.widths[1]) <= 1, JSON.stringify(result));
      assert.ok(result.clipped && result.inside, JSON.stringify(result));
      assert.deepEqual(result.inputs, ['07:00', '09:00']);
      console.log(card, width, JSON.stringify(result));

      for (const format of ['24h', '12h']) {
        for (const field of ['start', 'stop']) {
          const geometry = await page.evaluate(({card, format, field}) => {
            const root = document.querySelector('#host').shadowRoot;
            const el = document.createElement(card);
            el._config = { language: 'en', time_format: format };
            let form;
            if (card.startsWith('ac-')) {
              el._hass = { states: {} };
              el._draft = { days: [], start: '07:00', stop: '19:00', wheel: field };
              el._settingsHtml = () => '';
              form = el._draftForm();
            } else {
              el._editing = { days: new Set(), start: '07:00', stop: '19:00', wheel: field };
              const container = document.createElement('div');
              el._renderForm(container);
              form = container.innerHTML;
            }
            const scrollStyle = 'height:240px;max-height:240px;overflow-y:auto;display:block;flex:none';
            root.innerHTML = '<style>' + window.__layoutStyles + '</style>' + (card.startsWith('ac-')
              ? '<div class="sheet" style="height:400px"><div class="sheet-body" style="' + scrollStyle + '">' + form + '<div style="height:500px"></div></div></div>'
              : '<div class="page active" data-page="schedule" style="' + scrollStyle + '">' + form + '<div style="height:500px"></div></div>');
            window.__layoutSync(root);
            const pop = root.querySelector('.wheel-pop');
            const button = root.querySelector('.time-field[aria-expanded="true"]');
            const body = root.querySelector('.sheet-body, .page');
            const before = pop.getBoundingClientRect();
            const gap = before.top - button.getBoundingClientRect().bottom;
            const bounds = body.getBoundingClientRect();
            body.scrollTop = 60;
            const after = pop.getBoundingClientRect();
            return {gap, scroll: body.scrollTop, movement: before.top - after.top,
              afterGap: after.top - button.getBoundingClientRect().bottom,
              fits: before.left >= bounds.left - 1 && before.right <= bounds.right + 1,
              noOwnScroll: getComputedStyle(pop).overflowY !== 'auto' && getComputedStyle(pop).overflowY !== 'scroll'};
          }, {card, format, field});
          assert.ok(Math.abs(geometry.gap) <= 1 && Math.abs(geometry.afterGap) <= 1, JSON.stringify(geometry));
          assert.ok(geometry.scroll > 0 && Math.abs(geometry.scroll - geometry.movement) <= 1, JSON.stringify(geometry));
          assert.ok(geometry.fits && geometry.noOwnScroll, JSON.stringify(geometry));
        }
      }
      await context.close();
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
