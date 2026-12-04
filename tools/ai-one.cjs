const puppeteer=require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const base=process.argv[2]||'http://127.0.0.1:4317';
  const mobile=process.argv[3]==='mt';
  const b=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--hide-scrollbars']});
  const p=await b.newPage();
  await p.setViewport(mobile?{width:390,height:844,isMobile:true,hasTouch:true}:{width:1440,height:900});
  p.on('response',r=>{if(r.url().includes('/api/ai/chat'))console.log('[chat]',r.status())});
  await p.goto(base+'/#chart',{waitUntil:'networkidle2'});
  await p.evaluate(()=>document.querySelector('[data-action="demo"]')?.click());
  await sleep(800);
  await p.evaluate(()=>{location.hash='#ai'});await sleep(900);
  if(await p.$('#ai-pass')){await p.type('#ai-pass','Lyc');await p.click('#ai-gate-form button[type="submit"]');await sleep(1600);}
  await p.type('#ai-input','一句话说这张盘日主强弱。');
  await p.keyboard.press('Enter');
  let prev='';
  for(let i=0;i<60;i++){
    await sleep(2000);
    const st=await p.evaluate(()=>{
      const ms=[...document.querySelectorAll('#ai-thread .ai-msg.bot')];
      const last=ms.length?ms[ms.length-1]:null;
      return {t:last?last.innerText:'',status:(document.querySelector('#ai-status')||{}).textContent||'',busy:!!document.querySelector('[data-ai-stop], .ai-stop')};
    });
    if(st.t!==prev){console.log(i*2+'s',st.t.replace(/\n/g,' ').slice(0,120));prev=st.t;}
    if(st.t.length>150&&!/正在推理/.test(st.t)){console.log('✓ 完成',st.t.length,'字');break;}
    if(st.status&&/失败|错误|超时|频繁/.test(st.status)){console.log('✗ 状态:',st.status);break;}
  }
  await b.close();
})();
