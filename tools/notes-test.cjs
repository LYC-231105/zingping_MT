/* 三视图 + 断事笔记 功能验收（两套各跑一遍） */
const puppeteer = require('puppeteer-core');
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const TARGETS = [
  { label: 'PC 版', base: 'http://127.0.0.1:4317', vp: { width: 1440, height: 900 } },
  { label: '移动版', base: 'http://127.0.0.1:4318', vp: { width: 390, height: 844, isMobile: true, hasTouch: true } },
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const out = [];
  for (const t of TARGETS) {
    const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--hide-scrollbars'] });
    const ctx = await b.createBrowserContext();
    const p = await ctx.newPage();
    await p.setViewport(t.vp);
    const errs = [];
    p.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
    const T = [];
    const rec = (n, ok, x = '') => T.push({ n, ok: !!ok, x });

    await p.goto(t.base + '/#chart', { waitUntil: 'networkidle2' });
    await p.evaluate(() => document.querySelector('[data-action="demo"]')?.click());
    await sleep(900);

    // 三个视图
    const tabs = await p.evaluate(() => [...document.querySelectorAll('[data-chart-view]')].map((b) => b.textContent.trim()));
    rec('三个视图标签齐全', tabs.length === 3 && tabs.join() === '基本排盘,专业细盘,断事笔记', tabs.join('|'));

    // 基本排盘四柱
    const colsBasic = await p.evaluate(() => document.querySelectorAll('.chart-table thead th').length - 1);
    rec('基本排盘四列', colsBasic === 4, `${colsBasic} 列`);

    // 专业细盘六列 + 不横滑
    await p.evaluate(() => document.querySelector('[data-chart-view="pro"]')?.click());
    await sleep(600);
    const pro = await p.evaluate(() => {
      const w = document.querySelector('.pro-wrap');
      const ths = document.querySelectorAll('.pro-table thead th').length - 1;
      return { cols: ths, scrollW: w?.scrollWidth, clientW: w?.clientWidth, docW: document.documentElement.scrollWidth, winW: window.innerWidth };
    });
    rec('专业细盘六列', pro.cols === 6, `${pro.cols} 列`);
    rec('专业细盘一屏放下（无横滑）', pro.scrollW <= pro.clientW + 2, `${pro.scrollW}/${pro.clientW}`);
    rec('页面无横向溢出', pro.docW <= pro.winW + 1, `${pro.docW}/${pro.winW}`);

    // 断事笔记
    await p.evaluate(() => document.querySelector('[data-chart-view="notes"]')?.click());
    await sleep(600);
    const notesShown = await p.evaluate(() => ({ view: !!document.querySelector('.notes-view'), fields: document.querySelectorAll('[data-feedback]').length, save: !!document.querySelector('[data-note-save]') }));
    rec('断事笔记视图', notesShown.view && notesShown.fields === 6 && notesShown.save, `${notesShown.fields} 字段`);

    // 填写并自动保存
    await p.evaluate(() => {
      const ta = document.querySelector('[data-feedback="career"]');
      ta.value = '2015 年入职互联网公司做后端，2021 年转管理。';
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await sleep(1600);
    const autoSaved = await p.evaluate(() => {
      const all = JSON.parse(localStorage.getItem('ziping.chartNotes') || localStorage.getItem('chartNotes') || '{}');
      return Object.values(all).some((v) => (v.fields?.career || '').includes('2015'));
    });
    rec('输入后自动存本机', autoSaved);

    // 手动保存
    await p.evaluate(() => document.querySelector('[data-note-save]')?.click());
    await sleep(500);
    const savedTxt = await p.evaluate(() => document.querySelector('#notes-saved')?.textContent || '');
    rec('手动保存有回执', /已保存/.test(savedTxt), savedTxt);

    // 增删事件
    await p.evaluate(() => document.querySelector('[data-note-add]')?.click());
    await sleep(500);
    const hasRow = await p.evaluate(() => document.querySelectorAll('.notes-event').length);
    await p.evaluate(() => {
      const y = document.querySelector('[data-event-year="0"]');
      const x = document.querySelector('[data-event-text="0"]');
      y.value = '2019'; y.dispatchEvent(new Event('input', { bubbles: true }));
      x.value = '换城市工作'; x.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await sleep(1600);
    await p.evaluate(() => document.querySelector('[data-note-save]')?.click());
    await sleep(400);
    rec('关键事件可添加', hasRow === 1, `${hasRow} 行`);

    // 刷新后仍在
    await p.reload({ waitUntil: 'networkidle2' });
    await sleep(800);
    await p.evaluate(() => document.querySelector('[data-chart-view="notes"]')?.click());
    await sleep(700);
    const persisted = await p.evaluate(() => ({
      career: document.querySelector('[data-feedback="career"]')?.value || '',
      ev: document.querySelector('.notes-event input[data-event-year="0"]')?.value || '',
    }));
    rec('刷新后笔记还在', persisted.career.includes('2015') && persisted.ev === '2019', `${persisted.career.slice(0, 10)}|${persisted.ev}`);

    // 师傅点评
    await p.evaluate(() => document.querySelector('[data-notes-tab="master"]')?.click());
    await sleep(500);
    rec('师傅点评页有内容', await p.evaluate(() => !!document.querySelector('.notes-master') && document.body.innerText.includes('没有真人师傅席位')));

    // 删除事件
    await p.evaluate(() => document.querySelector('[data-notes-tab="owner"]')?.click());
    await sleep(400);
    await p.evaluate(() => document.querySelector('[data-note-del="0"]')?.click());
    await sleep(500);
    rec('关键事件可删除', (await p.evaluate(() => document.querySelectorAll('.notes-event').length)) === 0);

    // 切回基本排盘
    await p.evaluate(() => document.querySelector('[data-chart-view="basic"]')?.click());
    await sleep(500);
    rec('可切回基本排盘', await p.evaluate(() => !!document.querySelector('.chart-table') && !document.querySelector('.notes-view')));

    rec('无 JS 异常', errs.length === 0, errs.join('|'));
    await b.close();
    out.push({ label: t.label, T });
    console.log(`\n===== ${t.label} =====`);
    T.forEach((x) => console.log(`${x.ok ? '✓' : '✗'} ${x.n}${x.x ? '  [' + x.x + ']' : ''}`));
  }

  console.log('\n===== 对比 =====');
  let diff = 0;
  out[0].T.forEach((x, i) => {
    const y = out[1].T[i];
    if (x.ok !== y.ok) { diff++; console.log(`差异：${x.n}  PC=${x.ok ? '通过' : '失败'}  移动=${y.ok ? '通过' : '失败'}`); }
  });
  console.log(`PC ${out[0].T.filter((x) => x.ok).length}/${out[0].T.length}；移动 ${out[1].T.filter((x) => x.ok).length}/${out[1].T.length}；差异 ${diff}`);
})();
