"""Checks for links, wrong choices, keyboard input, animations, and data isolation."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json,sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from course import open_reader
out=Path('evidence')/sys.argv[1];out.mkdir(exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch()
 p=b.new_page(offline=True,service_workers='block',viewport={'width':1024,'height':768})
 errors=[];p.on('pageerror',lambda e:errors.append(e.stack[:260]))
 p.set_default_timeout(5000)
 open_reader(p,errors)
 ev=p.evaluate
 def click(s):p.locator(s).first.click()
 def go(h):ev("h=>location.hash=h",h);p.wait_for_timeout(400)
 def shot(n):p.screenshot(path=out/(n+'.png'))
 ev("""()=>{
  for(const i of allIds){
   const options=wordChoices(i);
   if(!spellingFor(i)||!acceptsTerm(i,wordName(i))||acceptsTerm(i,wordName(i)+'X')||options.length!==4||
    new Set(options).size!==4||!options.includes(i)||!wordExample(i,true).includes('hintGap')||
    !topicTerms(terms[i].lesson).includes(i))throw Error(wordName(i));
  }
 }""")
 print('1811 terms, spelling, distractors, examples and home lesson checked',flush=True)
 click('#catalogTab');click('#reviewNav');p.wait_for_selector('.examRows')
 assert ev("document.querySelectorAll('.examRow').length===66")
 go('lesson/1.1')
 slider=p.locator('#sceneHere .frameStepper input')
 caption=p.locator('#sceneHere .frameText').inner_text()
 expect(slider).to_have_value('0')
 click('.playSteps')
 expect(slider).to_have_value('1',timeout=5800)
 assert p.locator('#sceneHere .frameText').inner_text()!=caption
 click('.playSteps');p.wait_for_timeout(300)
 assert ev("!dayRecord().n&&document.querySelector('.playSteps').textContent==='Play'")
 shot('steps')
 go('lesson/14.2')
 root='#challenge-14-2'
 for j in (0,1,2):
  p.locator(root+' [data-token="'+str(j)+'"]').drag_to(p.locator(root+' [data-position="'+str(j)+'"]'))
 click(root+' .checkPairs')
 assert ev("profile.scores['matching_14.2'].right===1")
 print('Playback and native drag/drop passed')
 go('lesson/14.4')
 id=ev("testItems('14.4').find(id=>bank.get(id).group==='ap')")
 assert id
 el=p.locator('#ap-14-4')
 answer=ev('k=>question(k).answer',id)
 el.locator('[data-choice="'+str((answer+1)%4)+'"]').click()
 assert ev('k=>attempts.has(k)',id)
 go('mistakes');click('.mistakeBand button')
 click('.retryContent [data-choice="'+str(answer)+'"]')
 assert ev('k=>attempts.get(k).done&&profile.scores[k].right===1&&profile.scores[k].n===2',id)
 click('.missFoot a');p.wait_for_selector('#lessonTitle')
 assert ev("currentLesson==='14.4'")
 print('AP item corrected, original lesson restored',id)
 go('lesson/1.1');click('#lessonWords');p.wait_for_selector('.sessionInner')
 assert ev("deck.ids.length&&deck.ids.every(i=>topicTerms('1.1').includes(i))")
 p.keyboard.press('Escape')
 ev("""()=>{
  const i=0,key=wordKey(i),today=localDay();
  flags.learned.add(key);
  schedule[key]={due:today,step:0};
  for(const days of [3,7,14,30,30]){
   if(scheduleWord(i,true)!==days||scheduleWord(i,true)!==days||dueIds().includes(i))throw Error('due');
   schedule[key].due=today;
  }
  scheduleWord(i,false);if(schedule[key].step!==0||schedule[key].due!==today+1)throw Error('reset');
 }""")
 print('Lesson-scoped learn and spaced schedule passed',flush=True)
 go('practice')
 ev("""()=>{
  for(const [id,q] of bank){
   if(q.type!=='mcq')continue;
   const host=document.createElement('div');
   const s={};host.innerHTML=responseMarkup(q,s,'card');
   bindResponse(host,id,s,()=>{});
   const wrong=host.querySelector('[data-choice="'+((q.answer+1)%q.options.length)+'"]');
   const count=profile.scores[id]?.n||0;
   wrong.click();wrong.click();
   if(!attempts.has(id)||attempts.get(id).done||profile.scores[id].n!==count+1)throw Error('retry '+id);
  }
  validateImport(snapshot());
 }""")
 print('Every MCQ logs a miss, repeated click ignored, backup valid',flush=True)
 assert not errors,errors
 b.close()
