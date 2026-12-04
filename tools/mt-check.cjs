/* 移动端布局验收：多视口 × 多路由，检测横向溢出与触摸目标。
   用法：npm i puppeteer-core --no-save && node tools/mt-check.cjs
   依赖本机 Chrome（路径见 EXE），默认连 http://127.0.0.1:4318 。
   输出：终端汇总 + 各视口首屏/详批截图到 验收截图_移动端/ 。 */
const puppeteer = require('puppeteer-core');

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = process.env.BASE || 'http://127.0.0.1:4318';
const SHOTS = process.env.SHOTS || './验收截图_移动端';

const DEVICES = [
  { name: '320-568', w: 320, h: 568, dpr: 2 },
  { name: '360-780', w: 360, h: 780, dpr: 3 },
  { name: '375-667', w: 375, h: 667, dpr: 2 },
  { name: '390-844', w: 390, h: 844, dpr: 3 },
  { name: '412-915', w: 412, h: 915, dpr: 2.6 },
  { name: '430-932', w: 430, h: 932, dpr: 3 },
  { name: '768-1024', w: 768, h: 1024, dpr: 2 },
  { name: '844x390-横', w: 844, h: 390, dpr: 3 },
  { name: '360-640', w: 360, h: 640, dpr: 3 },
  { name: '411-731', w: 411, h: 731, dpr: 2.6 },
  { name: '428-926', w: 428, h: 926, dpr: 3 },
  { name: '673-841-折叠', w: 673, h: 841, dpr: 2 },
  { name: '932x430-横', w: 932, h: 430, dpr: 3 },
  { name: '640x360-小横', w: 640, h: 360, dpr: 2 },
];

const ROUTES = [
  ['chart', '#chart', '排盘'],
  ['analysis', '#analysis', '详批'],
  ['flow', '#flow', '流程'],
  ['eight', '#eight', '八步'],
  ['ai', '#ai', 'AI'],
  ['work', '#work', '带练'],
  ['learn', '#learn', '学堂'],
  ['practice', '#learn/practice', '练习'],
  ['tables', '#tables', '速查'],
  ['library', '#library', '书斋'],
  ['cases', '#cases', '命例'],
  ['saved', '#saved', '收藏'],
  ['about', '#about', '依据'],
];

const SCROLLERS = '.mt-scroll,.annual-strip,.pro-head,.ref-table-wrap,.ai-chips,.report-toc,.work-toc,.luck-scroll,.section-tabs,.course-list,.academy-tabs,.luck-start,.ai-thread,.reader-toc,.flow-nav,.flow-toc';

(async () => {
  const browser = await puppeteer.launch({
    executablePath: EXE,
    headless: 'new',
    args: ['--disable-gpu', '--hide-scrollbars', '--font-render-hinting=none'],
  });
  const page = await browser.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('  [页面报错]', m.text().slice(0, 160));
  });
  page.on('pageerror', (e) => console.log('  [JS 异常]', String(e).slice(0, 200)));

  let totalBad = 0;
  const report = [];

  for (const d of DEVICES) {
    await page.setViewport({ width: d.w, height: d.h, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await page.goto(BASE + '/#chart', { waitUntil: 'networkidle2' });
    // 载入示范盘，让详批/带练/AI 都有内容
    await page.evaluate(() => {
      const b = document.querySelector('[data-action="demo"]');
      if (b) b.click();
    });
    await new Promise((r) => setTimeout(r, 700));

    for (const [key, hash, label] of ROUTES) {
      await page.evaluate((h) => { location.hash = h; }, hash);
      await new Promise((r) => setTimeout(r, 450));
      const res = await page.evaluate((sel) => {
        const W = window.innerWidth;
        const bad = [];
        document.querySelectorAll('main *').forEach((el) => {
          if (el.closest(sel)) return;
          if (el.closest('svg')) return;
          const r = el.getBoundingClientRect();
          if (r.width < 1 || r.height < 1) return;
          if (r.right > W + 1.5 || r.left < -1.5) {
            bad.push({
              tag: el.tagName.toLowerCase(),
              cls: String(el.className || '').slice(0, 46),
              l: Math.round(r.left),
              r: Math.round(r.right),
              w: Math.round(r.width),
            });
          }
        });
        // 触摸目标过小：可点元素高度 < 32
        const small = [];
        document.querySelectorAll('main button, main a.button, main .ai-chip, .sidebar nav a, #help-button, .mobile-more summary').forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width < 1) return;
          if (r.height < 32) small.push({ t: (el.textContent || '').trim().slice(0, 12), h: Math.round(r.height) });
        });
        return {
          scrollW: document.documentElement.scrollWidth,
          clientW: W,
          clientLayoutW: document.documentElement.clientWidth,
          vScroll: document.documentElement.scrollHeight > innerHeight,
          bad: bad.slice(0, 8),
          badCount: bad.length,
          small: small.slice(0, 6),
        };
      }, SCROLLERS);

      const overflow = res.scrollW > res.clientW + 1;
      if (overflow || res.badCount) {
        totalBad++;
        report.push({ dev: d.name, route: label, overflow, scrollW: res.scrollW, clientW: res.clientW, bad: res.bad });
        console.log(`✗ ${d.name} ${label} 文档宽=${res.scrollW}/${res.clientW} 越界元素=${res.badCount}`);
        res.bad.forEach((b) => console.log(`    ${b.tag}.${b.cls} left=${b.l} right=${b.r} w=${b.w}`));
      }
      if (res.small.length) console.log(`  · ${d.name} ${label} 小触摸目标: ${res.small.map((s) => s.t + '(' + s.h + ')').join(' ')}`);
    }

    // 每个机型截首屏 + 详批
    await page.evaluate(() => { location.hash = '#chart'; });
    await new Promise((r) => setTimeout(r, 500));
    await page.screenshot({ path: `${SHOTS}/v-${d.name}-chart.png` });
    await page.evaluate(() => { location.hash = '#analysis'; });
    await new Promise((r) => setTimeout(r, 500));
    await page.screenshot({ path: `${SHOTS}/v-${d.name}-analysis.png` });
  }

  await browser.close();
  console.log(`\n=== 汇总：${totalBad ? totalBad + ' 处问题' : '全部通过'} ===`);
  if (totalBad) require('fs').writeFileSync(`${SHOTS}/report.json`, JSON.stringify(report, null, 1));
})();
