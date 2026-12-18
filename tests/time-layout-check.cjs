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
      await page.addScriptTag({ type: 'module', content: source + '\nwindow.__layoutStyles = ' + styles + ';' });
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
        const inputs = [...root.querySelectorAll('.times .time-control')].map(c => [...c.querySelectorAll('select')].map(x => x.value).join(':'));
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
      await context.close();
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
