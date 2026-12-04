const puppeteer=require('puppeteer-core');
const EXE='C:/Program Files/Google/Chrome/Application/chrome.exe';
async function shoot(base,label,vp,out){
  const b=await puppeteer.launch({executablePath:EXE,headless:'new',args:['--hide-scrollbars']});
  const p=await b.newPage();
  await p.setViewport(vp);
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,120)));
  await p.goto(base+'/#chart',{waitUntil:'networkidle2'});
  await p.evaluate(()=>document.querySelector('[data-action="demo"]')?.click());
  await new Promise(r=>setTimeout(r,900));
  const tabs=await p.$$('[data-chart-view]');
  console.log(label,'tab 数:',tabs.length, await p.evaluate(()=>[...document.querySelectorAll('[data-chart-view]')].map(b=>b.textContent).join('|')));
  for(const [key,name] of [['basic','基本'],['pro','专业'],['notes','笔记']]){
    await p.evaluate(k=>document.querySelector(`[data-chart-view="${k}"]`)?.click(),key);
    await new Promise(r=>setTimeout(r,600));
    const info=await p.evaluate(()=>({
      body:(document.querySelector('#chart-body')?.className||''),
      wrap:document.querySelector('.pro-wrap')?{sw:document.querySelector('.pro-wrap').scrollWidth,cw:document.querySelector('.pro-wrap').clientWidth}:null,
      table:document.querySelector('.pro-table')?document.querySelector('.pro-table').getBoundingClientRect().width:null,
      docW:document.documentElement.scrollWidth,winW:window.innerWidth,
    }));
    console.log(' ',name,JSON.stringify(info));
    await p.evaluate(()=>document.querySelector('#chart-body')?.scrollIntoView({block:'start'}));
    await new Promise(r=>setTimeout(r,300));
    await p.screenshot({path:`./验收截图_移动端/${out}-${name}.png`});
  }
  console.log(label,'异常:',errs.length?errs:'无');
  await b.close();
}
(async()=>{
  await shoot('http://127.0.0.1:4318','移动 390',{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true},'390-844_三视图');
  await shoot('http://127.0.0.1:4317','PC 1440',{width:1440,height:900},'1440_PC三视图');
})();
