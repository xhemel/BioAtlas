function prediction(key){
 const [task,a,b]=key.split('-'),green=task==='p0',match=green?'yy':'Yy',outcomes=cross(a,b);
 const n=outcomes.filter(x=>x===match).length;
 const q=green?choose('What is the probability of a green seed?','后代种子呈绿色的概率是多少？'):choose('What is the probability of a yellow seed carrying the green allele?','后代种子呈黄色、同时携带绿色 allele 的概率是多少？');
 const reason=green?choose('Only yy produces green seeds.','只有 yy 才会产生绿色种子。'):choose('A yellow seed carrying y must have genotype Yy.','黄色种子要携带 y，genotype 必须是 Yy。');
 const why=reason+choose(` The four equally likely outcomes are ${outcomes.join(', ')}. ${n} of 4 match, giving ${n*25}%.`,`四种等可能的组合是 ${outcomes.join('、')}，其中 ${n} 种符合条件，所以概率是 ${n*25}%。`);
 return {q:`${a} × ${b} · ${q}`,answer:[0,1,2,4].indexOf(n),options:['0%','25%','50%','100%'],why};
}
// One identity per prompt across all learning surfaces.
const bank=new Map(),cardRenderers=new Map(),cardStates=new Map();
const isPrediction=k=>/^p[01]-(YY|Yy|yy)-(YY|Yy|yy)$/.test(k);
for(const l of Object.values(lessons)){
 const [q,options,explain]=l.apply;
 // Stable order protects the identity of past answers across reloads.
 const order=options.map((_,i)=>i);
 let seed=Array.from(l.id).reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0),13);
 for(let i=order.length-1;i>0;i--){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const j=Math.floor(seed/4294967296*(i+1));[order[i],order[j]]=[order[j],order[i]];
 }
 bank.set('mc_'+l.id,{type:'mcq',lesson:l.id,group:'foundation',q,options:order.map(i=>options[i]),answer:order.indexOf(0),explain});
}
for(const item of data.extras)bank.set(item.id,item);
function question(id){
 if(isPrediction(id))return {...prediction(id),type:'mcq',lesson:'14.2'};
 const item=bank.get(id),text=zh&&item.zh?item.zh:item;
 return {...item,...text,why:text.why||item.explain};
}
function lessonForAttempt(key){
 return question(key).lesson;
}
function testItems(topic){
 const keys=topic?.startsWith('ap/')?examEntries.get(topic.slice(3))?.main:topic?[topic]:null;
 return [...bank].filter(([,q])=>!keys||keys.includes(q.lesson)).map(([key])=>key);
}
function tableFor(q){
 if(!q.table)return '';
 return '<div class="qtable" role="region" aria-label="Question data" tabindex="0"><table>'+q.table.map((row,i)=>'<tr>'+row.map((v,j)=>{
  const tag=(!i||!j)?'th':'td';return '<'+tag+'>'+esc(v)+'</'+tag+'>';
 }).join('')+'</tr>').join('')+'</table></div>';
}
function examGuide(key){
 const rows=data.guides[key];if(!rows)return '';
 return '<details class="examGuide"><summary>Read the question in English</summary>'+
  rows.map(([en,cn])=>'<p><b>'+esc(en)+'</b> <span lang="zh-CN">'+esc(cn)+'</span></p>').join('')+'</details>';
}
function responseMarkup(q,s,mode){
 if(q.type!=='mcq')return challengeMarkup(q,s);
 return `<div class="${mode==='retry'?'tryOptions':'cardOptions'} ${q.options.some(v=>v.length>25)?'long':''}" role="group" aria-label="Answer choices">${q.options.map((x,j)=>`<button class="option ${s.graded?j===q.answer?'good':j===s.pick?'bad':'' :''}" data-choice="${j}" data-answer="${j}" ${s.graded?'disabled':''}><b>${String.fromCharCode(65+j)}</b><span>${esc(x)}</span></button>`).join('')}</div>`;
}
function bindResponse(root,key,s,finish){
 const q=question(key);
 if(s.graded){showChoiceMarks(root);return}
 if(q.type!=='mcq'){bindChallenge(root,q,s,index=>grade(index));return}
 function grade(index){
  if(s.graded)return;
  s.pick=index;s.correct=index===q.answer;s.graded=true;
  recordAnswer(key,s.pick,s.correct);finish(true);
 }
 for(const btn of root.querySelectorAll('[data-choice]')){
  btn.onclick=()=>grade(Number(btn.dataset.choice));
 }
}
function feedbackFor(key,s){
 if(!s.graded)return '';
 const q=question(key);
 let status=s.viewing?'<div class="cardResult missed">Previous attempt</div>':resultText(s.correct);
 return status+`<p class="reason">${esc(q.why)}</p>`+examGuide(key);
}
function questionIntro(q){
 return `${q.source?`<small class="questionSource">${esc(q.source)}</small>`:''}
 ${q.stimulus?`<p class="stimulus">${esc(q.stimulus)}</p>`:''}
 <h3 class="cardPrompt" tabindex="-1">${esc(q.q)}</h3>${tableFor(q)}`;
}
function nextFocus(root,selector){
 const next=root.querySelector(selector);if(!next)return;
 next.focus({preventScroll:true});
 if(next.getBoundingClientRect().bottom>innerHeight-12)next.scrollIntoView({block:'nearest',behavior:'instant'});
}
cardRenderers.set('practice',(root,card,state)=>{
 const {items}=card.content;
 state.pos??=0;state.response??={};
 function draw(){
  const key=items[state.pos],q=question(key),s=state.response,more=state.pos+1<items.length;
  root.dataset.ref=q.lesson;
  root.closest('.lessonCard').querySelector('.step').textContent=`Question ${state.pos+1} of ${items.length}`;
  root.innerHTML=questionIntro(q)+responseMarkup(q,s,'card')+`<div role="status">${feedbackFor(key,s)}</div>
  ${s.graded?`<div class="cardFoot">${root.closest("#practice")?topicLink(q.lesson):""}<button class="${more?'primary':'link restart'}">${more?'Next question':'Start over'} ${ico(more?'arrow':'again')}</button></div>`:''}`;
  root.querySelectorAll('.stimulus,.cardPrompt,.reason,.examGuide p').forEach(markTerms);
  bindResponse(root,key,s,done=>{draw();nextFocus(root,'.cardFoot button')});
  if(s.graded)root.querySelector('.cardFoot button').onclick=()=>{
   state.pos=more?state.pos+1:0;state.response={};draw();
   root.querySelector('.cardPrompt').focus({preventScroll:true});
   if(root.getBoundingClientRect().top<150)root.closest('.lessonCard').scrollIntoView({block:'start',behavior:'instant'});
  };
 }
 draw();
});
function mountCard(slot,card,instance,append=false){
 const render=cardRenderers.get(card.content.kind),interactive=card.content.kind!=='practice';
 if(!render)throw Error('Unknown card renderer '+card.content.kind);
 const el=document.createElement('section');
 el.id=card.id;el.className='card lessonCard '+(interactive?'interactive':'question');el.dataset.type=card.type;
 el.dataset.kind=card.content.kind;
 el.setAttribute('aria-labelledby',card.id+'-title');
 el.innerHTML=`<div class="labHeading"><span class="labType" title="${interactive?'Interactive':'Question'}">${ico(interactive?'sliders':'note')}</span>
  <h2 class="labTitle" id="${card.id}-title">${esc(card.title)}</h2><span class="step"></span></div><div class="cardContent cardBody"></div>`;
 if(append)slot.append(el);else slot.replaceChildren(el);
 const state=instance||cardStates.get(card.id)||{};
 if(!instance)cardStates.set(card.id,state);
 render(el.querySelector('.cardContent'),card,state);
}
const missedKeys=()=>[...attempts.keys()].reverse();
function retryAction(key){
 if(key==='practice'){location.hash='practice';return}
 retry=key==='close'?null:{key,order:missedKeys()};
 if(retry&&missFilter==='Corrected'&&!attempts.get(key).done)missFilter='All';
 showMistakes();if(retry)keepRetryVisible(key);
}
function keepRetryVisible(key){
 const row=$('miss-'+key);if(!row)return;
 const box=row.getBoundingClientRect();
 if(box.top<document.querySelector('header').offsetHeight||box.bottom>innerHeight)row.scrollIntoView({block:'start',behavior:'instant'});
}
function showMistakes(){
 const keys=missedKeys(),pending=keys.filter(k=>!attempts.get(k).done);
 const shown=keys.filter(k=>k===retry?.key||missFilter==='All'||(attempts.get(k).done?missFilter==='Corrected':missFilter==='To retry'));
 if(retry)shown.sort((a,b)=>retry.order.indexOf(a)-retry.order.indexOf(b));
 const recent=retry?.key||pending[0]||keys[0];
 hubEl.innerHTML=`<h1>Mistakes</h1>
  <div class="studyBand mistakeBand">
   <div><div class="missMetric"><small>To retry</small><span>${pending.length}${keys.length?' <span class="outOf">/ '+keys.length+'</span>':''}</span></div>
   <button class="primary" data-retry="${pending[0]||'practice'}">${pending.length?'Retry':'Practice'} ${ico('arrow')}</button></div>
   ${sprout}
   <div><div class="missMetric"><small>Corrected</small><span>${keys.length-pending.length}</span><div class="bar" aria-hidden="true"><i style="width:${keys.length?100*(keys.length-pending.length)/keys.length:0}%"></i></div></div>
   ${topicLink(recent?lessonForAttempt(recent):profile.last||topicIds[0])}</div>
  </div>
  ${keys.length?`<div class="studyTools">${tabs(['All','To retry','Corrected'],missFilter)}<small>${shown.length} ${shown.length===1?'question':'questions'}</small></div>`:''}
  <div id="mistakeList">${shown.map(k=>{
   const record=attempts.get(k),q=question(k),open=retry?.key===k;
   const other=pending.find(x=>x!==k);
   return `<section class="missRow" data-ref="${q.lesson}" id="miss-${k}">
    <div class="missTitle" data-expand="${open?'close':k}">
    <span class="missCopy">
    ${q.stimulus?`<span class="missContext">${esc(q.stimulus)}</span>`:''}
    <strong id="question-${k}">${esc(q.q)}</strong>
    <small class="missMeta"><span class="missState ${record.done?'corrected':''}">${record.done?'Corrected':'To retry'}</span><span>Lesson ${lessonForAttempt(k)}</span><span>${record.count} ${record.count===1?'miss':'misses'}</span></small></span>
    <button class="link" data-retry="${open?'close':k}" aria-expanded="${open}" aria-describedby="question-${k}">${open?'Close':record.done?'Revisit':'Retry'} ${ico('chevron')}</button></div>
    ${open?`<div class="retryContent">${tableFor(q)}${responseMarkup(q,retry,'retry')}
    ${retry.graded?`<div class="retryResult" role="status">${feedbackFor(k,retry)}</div>
     <div class="missFoot">${!retry.correct?`<button class="primary" data-retry="${k}">Try again</button>`:''}
      <button class="${retry.correct?'primary':'link'}" data-retry="${other||'close'}">${other?'Next question':'Done'} ${ico('arrow')}</button>
      ${topicLink(lessonForAttempt(k))}</div>`:
     `<div class="missFoot"><button class="link" data-solution>${record.last==null?'Show explanation':'Show previous answer & explanation'}</button></div>`}</div>`:''}
   </section>`;
  }).join('')||`<div class="nothing">${ico('known')}<h2>${!keys.length?'No mistakes yet':missFilter==='Corrected'?'No corrections yet':'All caught up'}</h2><p>${!keys.length?'Missed questions from lessons, Quick review and practice will appear here.':missFilter==='Corrected'?'Retry a missed question to move it here.':'You’ve corrected every missed question.'}</p></div>`}</div>`;
 hubEl.querySelectorAll('.missTitle strong,.missContext,.reason').forEach(markTerms);
 if(!retry)return;
 const key=retry.key,root=hubEl.querySelector('.retryContent');
 bindResponse(root,key,retry,graded=>{
  showMistakes();keepRetryVisible(key);
  nextFocus(hubEl,'.missFoot button');
 });
 const view=root.querySelector('[data-solution]');
 if(view)view.onclick=()=>{
  const last=attempts.get(key).last;
  Object.assign(retry,{pick:last,viewing:true,graded:true});
  showMistakes();keepRetryVisible(key);
 };
}
const practice=$('practice');
let practiceFilter='',practiceTopic=null,practiceState={},practiceItems=[];
function showPractice(reset=false){
 const id=location.hash.slice(10),exam=id.startsWith('ap/')&&examEntries.has(id.slice(3)),topic=exam||topicIds.includes(id)?id:'';
 if(practiceTopic!==topic){practiceFilter='';practiceTopic=topic;reset=true}
 if(reset||!practiceItems.length){
  practiceState={};
  practiceItems=testItems(topic).filter(k=>!practiceFilter||bank.get(k).group===practiceFilter);
  practiceItems.sort((a,b)=>(profile.scores[a]?.n||0)-(profile.scores[b]?.n||0)||rank(bank.get(a))-rank(bank.get(b)));
 }
 practice.innerHTML=`<a href="${exam?'#'+id:topic?'#lesson/'+topic:'#catalog'}" class="link">← ${exam?'AP '+id.slice(3):topic?'Lesson '+topic:'Catalog'}</a>
 <h1>Practice</h1><div class="practiceTools"><select aria-label="Topic" id="scope"><option value="">All lessons</option>${exam?`<option value="${id}">AP ${id.slice(3)} · ${esc(examEntries.get(id.slice(3)).title)}</option>`:''}${topicIds.map(id=>`<option value="${id}">${id} ${esc(topicName(id))}</option>`).join('')}</select>
 <select id="typeFilter" aria-label="Question type"><option value="">All questions</option><option value="ap">AP questions</option><option value="case">Applied reasoning</option><option value="challenge">Matching &amp; sorting</option><option value="foundation">Foundations</option></select>
 <button class="link" id="mix">${ico('shuffle')} Shuffle</button></div>
 <div id="bankCard"></div>`;
 $('scope').value=topic;$('typeFilter').value=practiceFilter;
 $('scope').onchange=e=>location.hash='practice'+(e.target.value?'/'+e.target.value:'');
 $('typeFilter').onchange=e=>{practiceFilter=e.target.value;showPractice(true)};
 $('mix').onclick=()=>{practiceItems=shuffleIds(practiceItems);practiceState={};showPractice()};
 if(!practiceItems.length){$('bankCard').textContent='No questions for this filter.';return}
 mountCard($('bankCard'),{type:'question',title:exam?'AP '+id.slice(3):topic?topicName(topic):'AP Biology',id:'practiceCard',content:{kind:'practice',items:practiceItems}},practiceState);
}
