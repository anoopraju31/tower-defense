// Dev verification helper: opens a URL in the installed Chrome (Playwright, channel "chrome"), waits in real time,
// optionally runs scripted pointer/keyboard actions, and saves a screenshot.
// Usage: node scripts/screenshot.mjs <url> <out.png> [waitMs=6000] [actionsJson]
//   actionsJson: [{"type":"key","key":"1"},{"type":"move","x":100,"y":200},{"type":"click","x":100,"y":200},
//                 {"type":"wheel","x":640,"y":400,"dy":-300},{"type":"wait","ms":1000},
//                 {"type":"drag","from":[600,400],"to":[400,300]}]
import { chromium } from 'playwright';

const [url, out, waitArg, actionsArg] = process.argv.slice(2);
if (!url || !out) {
  console.error('usage: node scripts/screenshot.mjs <url> <out.png> [waitMs] [actionsJson]');
  process.exit(2);
}
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(url);
for (const a of JSON.parse(actionsArg ?? '[]')) {
  if (a.type === 'key') await page.keyboard.press(a.key);
  else if (a.type === 'move') await page.mouse.move(a.x, a.y);
  else if (a.type === 'click') await page.mouse.click(a.x, a.y, { button: a.button ?? 'left' });
  else if (a.type === 'wheel') {
    await page.mouse.move(a.x, a.y);
    await page.mouse.wheel(0, a.dy);
  } else if (a.type === 'drag') {
    await page.mouse.move(a.from[0], a.from[1]);
    await page.mouse.down();
    await page.mouse.move(a.to[0], a.to[1], { steps: 10 });
    await page.mouse.up();
  } else if (a.type === 'wait') await page.waitForTimeout(a.ms);
}
await page.waitForTimeout(Number(waitArg ?? 6000));
await page.screenshot({ path: out });
await browser.close();
console.log(logs.join('\n') || '(no console output)');
