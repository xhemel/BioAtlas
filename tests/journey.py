from playwright.sync_api import sync_playwright
from pathlib import Path
import json,sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from course import open_reader,after_navigation
out=Path('evidence')/sys.argv[1];out.mkdir(exist_ok=True)
def flow(browser,w,h,touch):
 p=browser.new_page(viewport={'width':w,'height':h},has_touch=touch,offline=True,service_workers='block',accept_downloads=True,reduced_motion='reduce')
 p.set_default_timeout(4000)
 errors=[];shots=[]
 p.on('pageerror',lambda e:errors.append(e.stack[:450]))
 p.add_init_script("let seed=426;Math.random=()=>((seed=seed*16807%2147483647)/2147483647)")
 ev=p.evaluate;key=p.keyboard.press
 def step(name,snap=True):
  p.wait_for_timeout(110)
  assert not errors,errors
  assert ev("document.documentElement.scrollWidth<=innerWidth+1"),name
  if snap:p.screenshot(path=out/f'{w}-{name}.png')
  print(w,name,ev("[location.hash,Math.round(scrollY),attempts.size,dayRecord().n]"),flush=True);shots.append(name)
 def c(sel):
  b=p.locator(sel).first
  if touch:b.tap()
  else:b.click()
 def go(s):
  ev('s=>location.hash=s',s);p.wait_for_timeout(100)
 def lang(v):p.select_option('#language',v)
 def center(s):
  p.locator(s).first.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
  p.wait_for_timeout(140);return ev("scrollY")
 def restore(backup):
  p.locator('#importFile').set_input_files({'name':'sample.json','mimeType':'application/json','buffer':json.dumps(backup).encode()})
  p.wait_for_timeout(120)
 open_reader(p,errors);step('home')
 assert ev("!profile.last&&!attempts.size&&$('totalAccuracy').textContent==='Not tested'&&document.querySelector('.lesson strong').textContent==='0%'")
 c('[data-panel=Mistakes]');step('empty');c('.logo')
 c('#swap');c('#english');c('#moreTerm');p.wait_for_selector('dialog#termDetail[open]');key('Escape');key('Escape')
 for _ in range(20):
  if ev("!!document.querySelector('.expandReason')"):break
  c('#next')
 c('.expandReason');assert ev("!$('quickReason').hidden");lang('zh');assert ev("!$('quickReason').hidden");lang('en')
 for _ in range(20):
  c('#next')
  if ev("!!document.querySelector('#options .option')"):break
 c('#options [data-choice="'+str(ev('(question(warmup).answer+1)%question(warmup).options.length'))+'"]')
 lang('zh');lang('en');assert ev("attempts.size===1&&dayRecord().n===1")
 step('quick')
 c('#startErrors');p.wait_for_selector('.retryContent');c('[data-solution]');assert ev('dayRecord().n===1')
 c('.missFoot button');c('.retryContent [data-answer="'+str(ev('question(retry.key).answer'))+'"]')
 c('[data-filter=Corrected]');assert ev("attempts.get(warmup).done")
 c('#catalogTab');p.wait_for_selector('#unitOverview')
 if w<=740:c('#mobileMenu')
 c('.unitBtn:nth-child(5)');c('.unitBlock:nth-child(5) button');assert ev("$('lessons-5').hidden")
 c('.unitBlock:nth-child(5) button');step('catalog')
 c('.lessonRow[href="#lesson/14.2"]');p.wait_for_selector('#courseBody');step('lesson')
 if w>740:
  c('#toggleOutline');assert ev("catalog.classList.contains('focusMode')");c('#toggleOutline')
 else:
  c('#mobileMenu');step('outline');c('#mobileMenu')
 lang('zh');step('lesson-zh')
 target='#courseBody .sectionText [data-key=locus]'
 y=center(target);c(target);p.wait_for_timeout(150);step('lookup')
 assert ev("""()=>{const a=anchor.getBoundingClientRect(),b=pop.getBoundingClientRect();const r=sentenceBox(anchor,a);return !pop.hidden&&(b.bottom<a.top||b.top>a.bottom)&&(b.bottom<=r.top||b.top>=r.bottom)&&b.bottom<=innerHeight+1&&b.top>=0}""")
 c('#popQueue button');c('#popActions [data-flag=starred]');c('#moreTerm');step('drawer')
 assert ev("hasWord(lookupId,'queued')&&hasWord(lookupId,'starred')&&wordKey(lookupId)==='locus'")
 c('#termDetail [data-related]');assert ev("lookupId!==wordIds.get('locus')&&detailTrail.length===1")
 step('related');key('Escape');p.wait_for_timeout(70)
 assert ev("detail.open&&lookupId===wordIds.get('locus')&&!detailTrail.length")
 c('#termDetail .source');p.wait_for_selector('#material .loaded',timeout=12000)
 step('pdf');c('.pager button:last-child');p.wait_for_selector('#material .loaded');key('Escape');key('Escape');key('Escape')
 assert abs(ev('scrollY')-y)<6,(ev('scrollY'),y)
 p.select_option('.firstParent','yy');c('.square button');c('#crossLab .labOptions button');step('punnett')
 assert ev("attempts.has('p0-yy-Yy')")
 lang('en');assert ev("document.querySelector('.firstParent').value==='yy'&&dayRecord().n===3")
 c('.labNext');c('.labOptions button');assert ev("attempts.has('p1-yy-Yy')")
 c('#seedPractice [data-choice="0"]');step('feedback')
 c('#seedPractice .cardFoot button');c('#seedPractice [data-choice="0"]')
 assert ev("attempts.size===5")
 c('#sceneHere .frameStepper button:last-child');step('notes')
 c('#myNotes summary');p.fill('#myNotes textarea','Two possibilities for each parent.');c('#complete')
 assert ev("profile.completed['14.2']")
 y=center('.geneSample p [data-key=locus]');print('before home',y,ev('profile.position'));c('.logo')
 p.wait_for_selector('#home');assert ev("document.querySelector('.lesson strong').textContent==='100%'")
 p.reload();after_navigation(p);c('.lesson .primary');p.wait_for_selector('#courseBody');p.wait_for_timeout(240)
 print('resumed',ev('[profile.position,scrollY]'));assert abs(ev('scrollY')-y)<8,(ev('scrollY'),y)
 assert ev("currentLesson==='14.2'&&$('myNotes').querySelector('textarea').value.startsWith('Two')&&attempts.size===5")
 step('resume')
 c('[data-panel=Mistakes]');c('[data-filter="To retry"]');c('.mistakeBand button');step('retry')
 for _ in range(4):
  c('.retryContent [data-answer="'+str(ev('question(retry.key).answer'))+'"]')
  c('.missFoot button')
 c('[data-filter="Corrected"]')
 assert ev("[...attempts.values()].every(r=>r.done)")
 step('corrected')
 go('practice/1.1');p.select_option('#typeFilter','challenge')
 def arrange(prefix,order):
  for i,t in enumerate(order):
   c(f'{prefix} [data-token="{t}"]');c(f'{prefix} [data-position="{i}"]')
  c(prefix+' .checkPairs')
 arrange('#bankCard',[1,0,2]);assert ev("attempts.size===6")
 step('sort')
 c('[data-panel=Mistakes]');c('.mistakeBand button');c('[data-solution]')
 assert p.locator('.retryContent .bad').count()==2
 c('.missFoot button');arrange('.retryContent',[0,1,2])
 assert ev("attempts.get(retry.key).done");step('reordered')
 go('ap/5.3');assert ev("document.getElementById('exam-5.3').open")
 assert p.locator('[id="exam-5.3"] [href="#lesson/14.2"]').count()
 step('exam')
 c('[id="exam-5.3"] .primary');p.wait_for_selector('#scope')
 assert ev("practiceTopic==='ap/5.3'&&practiceItems.length>0")
 p.select_option('#typeFilter','ap')
 assert ev("practiceItems.length>0")
 step('ap-question')
 c('[data-panel=Vocabulary]');c('[data-filter=Starred]');p.fill('#wordSearch','基因座');c('.wordRow .meaning');step('details')
 c('#termDetail .place');p.wait_for_selector('#selectedCourse')
 assert ev("currentLesson==='14.2'")
 c('#lessonWords');p.wait_for_selector('.sessionInner')
 assert ev("!deck.answer&&deck.question.mode==='meaning'&&wordKey(deck.queue[0])==='locus'")
 step('learn')
 def answer(correct=True):
  mode=ev("deck.question.mode")
  if mode=='context':
   p.fill('#typedTerm',ev('wordName(deck.queue[0])'));key('Enter')
  else:
   j=ev("deck.question.choices.indexOf(deck.queue[0])")
   key(str(1+(j if correct else (j+1)%4)))
  assert ev("deck.answer?.correct")==correct
 answer();step('answered')
 key('Space');p.reload();after_navigation(p);c('[data-study=learn]')
 assert ev("wordKey(deck.queue[0])==='locus'&&deck.question.mode==='term'")
 answer(False);key('Space')
 for j in range(24):
  if ev('!deck.queue.length'):break
  assert ev('!statsOf(deck.queue[0]).passed.includes(deck.question.mode)')
  if ev("deck.question.mode==='context'") and 'spelling' not in shots:
   c('#hintSpelling');step('spelling')
  answer();key('Space')
 assert ev("!deck.queue.length&&deck.results.length===5&&flags.learned.size===5")
 step('learn-complete');key('Space');c('[data-study=review]');step('recall')
 key('w')
 for j in range(22):
  if ev('!deck.queue.length'):break
  if ev('!deck.question'):key('q');continue
  answer();key('Space')
 assert ev("!deck.queue.length&&deck.results.length>0");step('review-complete')
 key('Space');go('stats');step('stats')
 assert ev("dayRecord().terms.length>=5&&dayRecord().right>0")
 c('#dataTools')
 with p.expect_download() as download:c('#backup')
 archive=json.loads(download.value.path().read_text())
 assert len(archive['learned'])==5
 restore({'format':'fake'});assert p.locator('#replace').is_hidden()
 legacy={'format':'bioatlas-backup','schema':1,'profile':{'version':1,'last':'14.2','notes':{'lesson_14.2':'A pea'},'scores':{'4|14.1':{'n':2,'hit':1},'0|locus':{'grade':3}},'errors':{'4|14.1':{'tries':1,'fixed':False}}}}
 restore(legacy)
 with p.expect_navigation():c('#replace')
 after_navigation(p)
 assert ev("attempts.size===1&&profile.notes['14.2']==='A pea'&&flags.learned.size===0&&statsOf(wordIds.get('locus')).passed[0]==='meaning'")
 c('#dataTools');restore(archive)
 with p.expect_navigation():c('#replace')
 after_navigation(p)
 assert ev("attempts.size===6&&flags.learned.size===5&&profile.completed['14.2']")
 step('restored',False)
 print('PASS',w,len(shots),flush=True)
 p.close()
with sync_playwright() as pw:
 b=pw.chromium.launch()
 for w,h,t in [(1360,900,False),(820,1180,True),(390,844,True)]:
  if len(sys.argv)<3 or str(w) in sys.argv:flow(b,w,h,t)
 b.close()
