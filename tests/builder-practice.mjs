import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const browser=await chromium.launch();
try {
 for(const [width,height] of [[320,568],[390,844],[844,390],[1366,768]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000});
  const errors=[], external=new Set();
  page.on('pageerror', e=>errors.push(e.message));
  await page.route('https://**/*', route=>{
   external.add(route.request().url());
   return route.abort(); // Exercise the in-app math fallback without requiring the existing CDN.
  });
  await page.goto(new URL('../index.html',import.meta.url).href);
  await page.evaluate(()=>startAt('build','basic',0));
  const choose=selector=>page.locator(selector).first().click();
  // Route by the authored choice index because math spans have a separate presentation.
  const completeBuild=()=>page.evaluate(()=>{
   while(!completed()){
    const step=cur().steps[state.step];
    const choices=ordered([{txt:step.correct,correct:true},...step.wrong.map(txt=>({txt,correct:false}))],state.step*9);
    document.querySelectorAll('#work .choice')[choices.findIndex(choice=>choice.correct)].click();
   }
  });
  const wrongFirst=()=>page.evaluate(()=>{
   const step=cur().steps[state.step];
   const choices=ordered([{txt:step.correct,correct:true},...step.wrong.map(txt=>({txt,correct:false}))],state.step*9);
   document.querySelectorAll('#work .choice')[choices.findIndex(choice=>!choice.correct)].click();
  });
  const snap=()=>page.evaluate(()=>practice.snapshot());
  await choose('#problem details summary');
  await page.waitForFunction(()=>practice.snapshot().hintsUsed===1);
  await completeBuild();
  assert.equal((await snap()).hintCorrect,1);
  await page.evaluate(()=>startAt('build','basic',1));
  await wrongFirst();
  await completeBuild();
  assert.equal((await snap()).retryCorrect,1);
  await page.evaluate(()=>startAt('build','basic',2));
  await wrongFirst();
  await wrongFirst();
  await completeBuild();
  assert.equal((await snap()).answersViewed,1);
  assert.equal((await snap()).rate,2/3);
  await page.evaluate(()=>startAt('find','basic',0));
  await page.evaluate(()=>document.querySelectorAll('#work .proof-line.clickable')[cur().wrong].click());
  assert.equal((await snap()).problems,0);
  await page.evaluate(()=>{
   const d=cur();
   const choices=ordered([{txt:FIND_REASON[d.id],correct:true},...ordered(FIND_DISTRACTORS,99).slice(0,3).map(txt=>({txt,correct:false}))],133);
   document.querySelectorAll('#work .choice')[choices.findIndex(choice=>choice.correct)].click();
  });
  assert.equal((await snap()).problems,0);
  await page.evaluate(()=>{
   const d=cur();
   const choices=ordered([{txt:d.fix,correct:true},{txt:d.lines[d.wrong],correct:false},...FIX_DISTRACTORS[d.id].map(txt=>({txt,correct:false}))],191);
   document.querySelectorAll('#work .choice')[choices.findIndex(choice=>choice.correct)].click();
  });
  assert.equal((await snap()).selfCorrect,1);
  assert.equal(await page.evaluate(()=>completeRate('basic').find),1);
  await page.reload();
  await page.evaluate(()=>continueGame());
  assert.equal(await page.evaluate(()=>completeRate('basic').find),1);
  assert.equal(await page.evaluate(()=>practice),null);
  await page.evaluate(()=>startAt('build','advanced',0,2));
  assert.equal(await page.evaluate(()=>practice),null);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));
  assert([...external].every(url=>/^https:\/\/cdn\.jsdelivr\.net\/npm\/katex@0\.19\.1\/dist\/katex\.min\.(?:css|js)$/.test(url)));
  assert.deepEqual(errors,[]);
  console.log('PASS',width,height);
  await page.close();
 }
} finally {
 await browser.close();
}
