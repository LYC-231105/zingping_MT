/* PC 版桌面宽度回归：检查流年条修复后未撑破布局 */
const puppeteer = require('puppeteer-core');
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://127.0.0.1:4317';
const WIDTHS = [1600, 1440, 1280, 1100, 1024, 980];
const ROUTES = ['#chart', '#analysis', '#ai', '#work', '#learn', '#tables', '#library', '#cases', '#saved', '#about'];
const SCROLLERS = '.pro-wrap,.strip,.luck-strip,.year-strip,.annual-strip,.luck-scroll,.ref-table-wrap,.pro-head,.report-toc,.ai-chips,.section-tabs,.course-list,.ai-thread,.reader-toc,.work-toc';

(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--hide-scrollbars', '--disable-gpu'] });
  const p = await b.newPage();
  let bad = 0;
  for (const w of WIDTHS) {
    await p.setViewport({ width: w, height: 900 });
    await p.goto(BASE + '/#chart', { waitUntil: 'networkidle2' });
    await p.evaluate(() => document.querySelector('[data-action="demo"]')?.click());
    await new Promise((r) => setTimeout(r, 800));
    // 切专业视图，让流年条真正出现
    await p.evaluate(() => { [...document.querySelectorAll('[data-chart-view]')].find((x) => /专业/.test(x.textContent))?.click(); });
    await new Promise((r) => setTimeout(r, 500));
    for (const hash of ROUTES) {
      await p.evaluate((h) => { location.hash = h; }, hash);
      await new Promise((r) => setTimeout(r, 400));
      const r = await p.evaluate((sel) => {
        const W = window.innerWidth;
        const out = [];
        document.querySelectorAll('main *').forEach((el) => {
          if (el.closest(sel)) return;
          const b = el.getBoundingClientRect();
          if (b.width < 1) return;
          if (b.right > W + 1.5) out.push(el.tagName.toLowerCase() + '.' + String(el.className || '').slice(0, 30) + ' right=' + Math.round(b.right));
        });
        return { scrollW: document.documentElement.scrollWidth, W, out: out.slice(0, 5) };
      }, SCROLLERS);
      if (r.scrollW > r.W + 1 || r.out.length) {
        bad++;
        console.log(`✗ ${w} ${hash} scrollW=${r.scrollW}/${r.W} ${r.out.join(' | ')}`);
      }
    }
    console.log(`${w}px 完成`);
  }
  await b.close();
  console.log(bad ? `\n=== ${bad} 处问题 ===` : '\n=== PC 版桌面布局全部通过 ===');
})();
