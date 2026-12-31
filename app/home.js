let warmup,homeResponse={},wordId,launch=null;
function renderWord(){
 const name=wordName(wordId),word=terms[wordId];
 $('english').textContent=name;
 $('english').dataset.key=wordKey(wordId);
 $('english').classList.toggle('longTerm',name.length>14);
 $('definition').lang=lessonLang();
 $('definition').textContent=zh?word.desc:word.usage.en;
}
function swapWord(){
 const due=dueIds();
 wordId=pick(due.length>1||due.length===1&&due[0]!==wordId?due:allIds,wordId);
 hideTerm();renderWord();
}
$('swap').onclick=swapWord;
$('startWords').onclick=()=>{launch={mode:'review',id:wordId};location.hash='vocabulary'};
$('startErrors').onclick=()=>{launch={mode:'errors'};location.hash='mistakes'};
function openShortcut(){
 const action=launch;launch=null;
 if(!action)return false;
 if(action.mode==='errors'&&hubIs('mistakes')){
  const keys=missedKeys(),id=keys.find(k=>!attempts.get(k).done)??keys[0];
  missFilter='All';if(id){retryAction(id);return true}
 }else if(hubIs('vocabulary')){
  startDeck(action.mode,action.id,action.lesson);return true;
 }
 return false;
}
function renderStats(){
 const days=Array.from({length:7},(_,j)=>localDay()+j-6);
 const rows=days.map(k=>profile.days[k]||{ms:0,n:0,right:0,terms:[]});
 const sum=k=>rows.reduce((n,d)=>n+d[k],0);
 const mins=rows.map(v=>Math.floor(v.ms/60000)),max=Math.max(1,...mins);
 $('totalTime').textContent=sum('ms')>0&&sum('ms')<60000?'<1 min':Math.floor(sum('ms')/60000)+' min';
 $('totalWords').textContent=new Set(rows.flatMap(r=>r.terms)).size;
 $('totalAccuracy').textContent=sum('n')?Math.round(100*sum('right')/sum('n'))+'%':'Not tested';
 $('totals').textContent=`${sum('right')} of ${sum('n')} correct this week · ${Object.values(profile.completed).filter(Boolean).length} of ${topicIds.length} lessons completed`;
 document.querySelector('.week').innerHTML=days.map((day,i)=>{
  const label=new Date(day*86400000).toLocaleDateString('en-US',{weekday:'short',timeZone:'UTC'});
  return `<span>${mins[i]}<i style="height:${mins[i]*105/max}px"></i>${label}</span>`;
 }).join('');
}
function renderContinue(){
 const id=profile.last||topicIds[0],unit=lessons[id].unit,section=document.querySelector('.lesson');
 section.querySelector('.label').lastChild.textContent='AP Biology · Unit '+unit+' · '+choose(units,unitsCN)[unit-1][0];
 section.querySelector('h1').textContent=id+' '+topicName(id);
 const desc=section.querySelector('p');
 desc.dataset.ref=id;desc.textContent=tr(topics[id].goals[0]);
 markTerms(desc);
 const pct=profile.completed[id]?100:profile.read[id]||0;
 section.querySelector('strong').textContent=pct+'%';
 section.querySelector('.bar i').style.width=pct+'%';
 const go=section.querySelector('.primary');
 go.href='#lesson/'+id;go.firstChild.textContent=profile.last?'Continue':'Start lesson';
}
const quickPool=[...bank].filter(([id,q])=>q.type==='mcq'&&!q.table&&!q.stimulus&&q.q.length<165&&q.options.every(x=>x.length<69)).map(([k])=>k);
function shuffleReview(){
 const pool=Math.random()<.67?quickPool:topicIds;
 warmup=pick(pool,warmup);homeResponse={};showReview();
}
$('next').onclick=shuffleReview;
function showReview(){
 const prompt=$('prompt'),options=$('options'),topic=$('reviewTopic'),explain=$('explain');
 const s=homeResponse;
 options.replaceChildren();explain.replaceChildren();topic.replaceChildren();
 const conceptual=topicIds.includes(warmup);
 topic.hidden=!conceptual;
 prompt.lang=conceptual?lessonLang():'en';
 if(conceptual){
  prompt.dataset.ref=explain.dataset.ref=warmup;
  const lesson=topics[warmup];topic.textContent=topicName(warmup);
  prompt.textContent=tr(lesson.heading);markTerms(prompt);
  explain.innerHTML=`<button class="expandReason" aria-expanded="${!!s.open}" aria-controls="quickReason">${s.open?'Hide':'Show'} explanation ${ico('chevron')}</button>
   <div id="quickReason" ${s.open?'':'hidden'}>${lesson.paragraphs.map(p=>'<p>'+esc(plain(tr(p)).replaceAll('//',' '))+'</p>').join('')}${topicLink(warmup)}</div>`;
  explain.querySelector('button').onclick=()=>{s.open=!s.open;showReview();explain.querySelector('button').focus({preventScroll:true})};
  markTerms($('quickReason'));return;
 }
 const q=question(warmup);prompt.dataset.ref=explain.dataset.ref=q.lesson;
 prompt.textContent=q.q;markTerms(prompt);
 options.innerHTML=q.options.map((x,j)=>`<button class="option ${s.graded?j===q.answer?'good':j===s.pick?'bad':'':''}" data-choice="${j}" ${s.graded?'disabled':''}><b>${'ABCDEF'[j]}</b>${esc(x)}</button>`).join('');
 if(s.graded){
  explain.innerHTML=feedbackFor(warmup,s)+topicLink(lessonForAttempt(warmup));
  markTerms(explain);
 }
 bindResponse(options,warmup,s,()=>{
  showReview();
  if(explain.getBoundingClientRect().bottom>innerHeight)explain.scrollIntoView({block:'nearest'});
 });
}
