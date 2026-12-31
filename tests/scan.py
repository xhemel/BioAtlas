from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys,time
out=Path('evidence')/sys.argv[1];out.mkdir(exist_ok=True)
url=Path('release/BioAtlas.html').resolve().as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch()
 p=b.new_page(reduced_motion='reduce',offline=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(e.stack[:350]))
 p.on('request',lambda r:errors.append('Unwanted network') if r.url.startswith('http') else None)
 p.goto(url)
 ev=p.evaluate
 assert not errors,errors
 ev("""()=>{
 window.problems=[];window.total={lessons:0,drawings:0,models:0,stages:0,stills:0,questions:0,home:0};
 window.check=(id,v,more='')=>{if(!v)problems.push([id,innerWidth,zh,more])};
 window.widthCheck=id=>{
  if(document.documentElement.scrollWidth>innerWidth+1)check(id,false,
  [...document.querySelectorAll('main:not([hidden]) *')].filter(el=>el.getBoundingClientRect().right>innerWidth+2).slice(0,3).map(e=>e.outerHTML.slice(0,80)));
 };
 window.go=hash=>{history.replaceState(null,'','#'+hash);route()};
 window.scan=(id,interact)=>{
  go('lesson/'+id);total.lessons++;
  const root=$('selectedCourse'),t=topics[id],l=lessons[id];
  check(id,currentLesson===id&&root.querySelectorAll('.gloss').length&&root.querySelectorAll('.quoted').length===t.quotes.length&&root.querySelectorAll('.lessonCard').length>=2,'content');
  check(id,root.querySelectorAll('.sectionText[data-block]').length===l.blocks.length,'complete');
  check(id,root.querySelectorAll('.still svg').length===data.narrative[id].stills.length,'illustrations');
  check(id,!root.querySelector('.still [data-a],.still [tabindex]'),'no fake buttons');
  check(id,root.querySelector('[data-kind=practice]'),'objective exercise');
  check(id,root.querySelectorAll('[data-card-slot] .lessonCard').length===t.story.filter(n=>n.card).length,'active cards');
  check(id,!root.textContent.includes('<dfn>')&&!root.textContent.replaceAll('is undefined.', '').replaceAll('DI undefined.', '').includes('undefined'),'content text');
  check(id,!root.querySelector('.goals h2 .gloss,.geneFigure [data-key=band]'),'no UI or color labels');
  check(id,!root.querySelector('.question textarea,.question input[type=checkbox]'),'no self assessment');
  widthCheck(id);
  if(!interact)return;
  total.stills+=root.querySelectorAll('.still svg').length;
  total.models+=root.querySelectorAll('.bioTools').length;
  for(const button of root.querySelectorAll('.bioTools button')){
   button.click();total.stages++;
   check(id,button.getAttribute('aria-pressed')==='true'&&root.querySelector('.bioArt svg'),'model');
  }
  const area=$('sceneHere'),slider=area.querySelector('.frameStepper input');
  for(let n=0;n<=+slider.max;n++){
   slider.value=n;slider.dispatchEvent(new Event('input'));
   const art=area.querySelector('.notesFigure svg.diagram');
   check(id,art&&!area.innerHTML.includes('NaN')&&area.querySelector('.frameText p').textContent.length>0,'diagram '+n);
   check(id,art.getBoundingClientRect().width<=area.clientWidth+1,'cropped art');
   check(id,area.querySelector('.bookInput').scrollWidth<=area.clientWidth+1,'wide controls');
   total.drawings++;
  }
  widthCheck(id);
 };
 check('outline',document.querySelectorAll('#unitOverview .chapterTag').length===26&&lessonLinks.size===229);
}""")
 for w,h in [(1360,900),(820,1180),(390,844),(320,680)]:
  if len(sys.argv)>2 and str(w) not in sys.argv[2:]:continue
  p.set_viewport_size({'width':w,'height':h})
  if w==320:ev("document.documentElement.style.fontSize='20px'")
  for zh in [False,True]:
   ev("value=>{zh=value;applyLanguage();go('catalog');widthCheck('catalog');go('ap');widthCheck('ap')}",zh)
   for j in range(0,229,10):
    ev("([j,grade])=>{for(const id of topicIds.slice(j,j+10))scan(id,grade)}",[j,w==390 and not zh])
   print(w,zh,ev("[total,problems.length,problems.slice(0,1)]"),errors[:1],flush=True)
 ev("document.documentElement.style.fontSize=''")
 if len(sys.argv)==2 or 'bank' in sys.argv:
  p.set_viewport_size({'width':320,'height':680})
  ev("""()=>{
   go('ap');
   for(const [id,t] of examEntries){
    const el=$('exam-'+id);
    el.open=true;
    check(id,t.main.length&&testItems('ap/'+id).length&&el.querySelector('.primary').hash==='#practice/ap/'+id,'coverage');
    widthCheck('ap/'+id);el.open=false;
   }
   total.coverage=examEntries.size;
   const seen=new Set(topicIds.flatMap(id=>testItems(id)));
   check('bank',seen.size===bank.size,[seen.size,bank.size]);
   for(const id of bank.keys()){
    const q=question(id);
    check(id,topicIds.includes(lessonForAttempt(id))&&q.q&&q.why&&q.options[q.answer]&&['mcq','sorting','matching'].includes(q.type),'bank');
   }
   const words=new Set(topicIds.flatMap(topicTerms));
   check('terms',words.size===terms.length,words.size);
   for(const i of allIds)check('term '+i,wordIds.get(wordKey(i))===i&&terms[i].usage.en&&terms[i].desc,'definition');
   total.terms=terms.length;total.bank=bank.size;
   go('practice');
   window.answer=key=>{
    const root=$('bankCard'),q=question(key);
    if(q.type==='mcq')root.querySelector('[data-choice="'+q.answer+'"]').click();
    else{
     for(const i of [0,1,2]){
      root.querySelector('[data-token="'+i+'"]').click();
      root.querySelector('[data-position="'+i+'"]').click();
     }
     root.querySelector('.checkPairs').click();
    }
    check(key,root.querySelector('.cardResult:not(.missed)')&&profile.scores[key]?.right>0,'bank controls');
    widthCheck(key);
    total.questions++;root.querySelector('.cardFoot button').click();
   };
  }""")
  for zh in [False,True]:
   ev("value=>{zh=value;applyLanguage();showPractice(true)}",zh)
   for j in range(0,ev("bank.size"),20):
    ev("j=>practiceItems.slice(j,j+20).forEach(answer)",j)
   print('graded',zh,ev("[total,problems.slice(0,2)]"),flush=True)
  ev("go('')")
  for w in (320,390,820,1360):
   p.set_viewport_size({'width':w,'height':850})
   ev("""()=>{
    for(const lang of [false,true]){
     zh=lang;applyLanguage();
     for(const id of topicIds){
      profile.last=id;renderContinue();total.home++;
      const title=document.querySelector('#dashboard .lesson h1');
      check(id,title.scrollWidth<=title.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1,'home text');
     }
    }
   }""")
 report={'browser':b.version,'total':ev('total'),'issues':ev('problems'),'errors':errors}
 (out/'counts.json').write_text(json.dumps(report,ensure_ascii=False,indent=1))
 print(report['total'],len(report['issues']),report['issues'][:2],errors[:2])
 assert not report['issues'] and not errors
 b.close()
