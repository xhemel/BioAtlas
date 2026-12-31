"use strict";
// app/core.js
const $=id=>document.getElementById(id);
const pick = (pool,previous) => {
 const choices = pool.filter(item => item !== previous);
 return choices[Math.floor(Math.random()*choices.length)] ?? previous;
};
const hubEl=$('studyHub'), detail=$('termDetail');
const escapeCardText=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let noticeTimer;
function notice(s){
 $('studyNotice').textContent=s;
 clearTimeout(noticeTimer);
 noticeTimer=setTimeout(()=>$('studyNotice').textContent='',1700);
}
const ico=name=>`<svg class="icon" aria-hidden="true"><use href="#${name}"/></svg>`;
const sprout='<svg class="sprout" aria-hidden="true" viewBox="0 0 230 180"><use href="#sprout"/></svg>';
function showChoiceMarks(group){
 group.querySelectorAll('button.good,button.bad,button.correct,button.wrong').forEach(button=>{
  const ok=button.matches('.good,.correct');
  const label=Array.from(button.childNodes,node=>node.textContent.trim()).filter(Boolean).join(' ');
  button.insertAdjacentHTML('beforeend',ico(ok?'tick':'close'));
  button.setAttribute('aria-label',label+(ok?' · Correct answer':' · Your answer, incorrect'));
 });
}
function resultText(ok){
 return `<div class="cardResult ${ok?'':'missed'}">${ico(ok?'known':'close')}${ok?'Correct':'Incorrect<span>Saved to Mistakes</span>'}</div>`;
}
const data=JSON.parse($('course-data').textContent);
$('course-data').remove();
const {terms,topics,units,unitsCN,lessons}=data, topicIds=Object.keys(topics);
const esc=escapeCardText;
const choose=(en,cn)=>zh?cn:en;
const lessonLang=()=>choose('en','zh-CN');
const tr=pair=>choose(...pair);
const plain=s=>s.replace(/<\/?(?:i|dfn)>/g,'');
function topicName(id) {
 const l=lessons[id];return choose(l.en,l.zh);
}
for(const [id,t] of Object.entries(topics))t.paragraphs=lessons[id].blocks.map(b=>[b.english,b.text]);
const byLesson=new Map(), byTopic=new Map();
for(const id of topicIds) {
 const refs=topics[id].lessons;
 for(const ref of refs) {
  if(!byLesson.has(ref))byLesson.set(ref,[]);
  byLesson.get(ref).push(id);
 }
 byTopic.set(id,new Set(refs));
}
const low=s=>s.toLowerCase();
const reEscape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
let T,byTerm,termRegex;
// Use the course context for polysemous words, and keep units case sensitive.
const exactLabels=new Set(['cM','Km','Kₘ','Pq','Pc','Fd','Pᵢ','PPᵢ','CI','CAP','CoA','Met','His','Gly','Phe','Val','Glu','Leu','Ser','Ala','Trp','Lys','Tyr','mRNA','tRNA','rRNA','pH','cAMP','CRP']);
exactLabels.add('mL');
const acceptedSymbols=new Set(['cM','Km','Kₘ','pH','mL']);
function indexTerms(){
 T=Object.fromEntries(terms.map(t=>[t.name,t]));byTerm=new Map();
 for(const t of terms)byTerm.set(low(t.name),t);
 for(const t of terms)for(const a of t.aliases)if(a&&!byTerm.has(low(a)))byTerm.set(low(a),t);
 const vocab=[...new Set(terms.flatMap(t=>[t.name,...t.aliases]).filter(a=>a&&(a.length>1||a==='Ψ')))].sort((a,b)=>b.length-a.length);
 termRegex=new RegExp('(?<![A-Za-z0-9])('+vocab.map(reEscape).join('|')+')(?![A-Za-z0-9])','gi')
}
function readTerm(spelling,location,sentence,index=0){
 const v=low(spelling),target=byTerm.get(v);
 if(!target)return;
 const forms=[target.name,...target.aliases];
 if(!forms.includes(spelling)&&forms.some(a=>low(a)===v&&(exactLabels.has(a)||a.length<=4&&/^[A-Z]{2,}$/.test(a))))return;
 const sample=sentence.slice(Math.max(0,index-65),index+spelling.length+65),ch=location?.chapter;
 if(/^bands?$/.test(v)&&/\bcolou?red\s+$/i.test(sentence.slice(0,index)))return;
 if(target.basic){
  const before=sentence.slice(0,index),after=sentence.slice(index+spelling.length);
  if(v==='leaves'&&/\b(?:it|this|that|which|water|air|energy|blood|oxygen|dioxide|gas|molecule|particle|electron|parent|child|individual|flood|carbon|organism|cell|bird|seed|light|group|one|insertion|life|material|drawing|kJ|mRNA)\s*$/i.test(before))return;
  if(v==='leaves'&&/^\s*(?:在此是动词|判断货物|(?:the|a|an|more|fewer|only|each|as|downstream|out|by|half)\b)/i.test(after))return;
  if(v==='individual'&&/^\s+[a-z]/i.test(after)&&!/^\s+(?:of|in|from|is|has|with|that|would|can|will|does|was|on|and|or|to|who)\b/i.test(after))return;
  if(v==='plant'&&/^\s+(?:cell|hormone|tissue|species|structure|response|material|growth|development)s?\b/i.test(after))return;
  if(v==='draw'&&/^\s+(?:one|an?|from)\s+(?:sample|conclusion|population|bag|card)\b/i.test(after))return;
  if(v==='unit'&&/^\s+\d/.test(after))return;
  if(v==='light'&&(/^[ -]+(?:color|fur|coat|body|background)\b/i.test(after)||/\bhybrid DNA|heavy DNA|heavy nitrogen|lighter DNA|同位素|轻链|重链/i.test(sample)))return;
  if(v==='heat'&&/^\s+(?:up|the|a|an)\b/i.test(after))return;
  if(v==='gas'&&/\b(?:constant|law)\b/i.test(after.slice(0,14)))return;
  if(v==='vein'||v==='veins'){
   if(/\bleaf\b|\bleaves\b|叶片|水分|植物|叶脉/i.test(sample))return T['leaf vein']
  }
 }
 if(/^bases?$/.test(v)){
  if(/\b(?:pH|acid|alkaline|buffer|proton)\b|酸碱|接受质子/i.test(sample))return T.base;
  if(['16','17','18','19','V'].includes(ch)||/\b(?:DNA|RNA|genome|nucleotide|codon|strand|adenine|thymine)\b|核苷酸|碱基/i.test(sample))return T['nitrogenous base'];
  if(/\b(base of|at (the )?base|base level|base year)\b/i.test(sample)&&ch!=='3')return
 }
 if(/^carriers?$/.test(v)){
  if(['9','10'].includes(ch)||/(electrons?|photosystem|NADH|氧化还原|转交电子)/i.test(sample))return T['electron carrier'];
  if(ch==='7'||/(transport(er)?|lipid|pore|转运|过膜)/i.test(sample))return T['carrier protein']
 }
 if(v==='transduction'&&(ch==='11'||/signal|受体|receptor/i.test(sample)))return T['signal transduction'];
 if(v==='fixation'&&(ch==='10'||/(calvin|carbon|rubisco|CO₂|固碳)/i.test(sample)))return T['carbon fixation'];
 if(v==='fixation'&&/(nitrogen|N₂|固氮)/i.test(sample))return T['nitrogen fixation'];
 if(v==='assimilation'&&(ch==='B'||/(energy|food|consumer|摄食|同化量)/i.test(sample)))return T['assimilated energy'];
 if(/^roots?$/.test(v)&&(ch==='E'&&/clade|descend|phylogen|branch|共同起点|演化树/i.test(sample)))return T['root of a tree'];
 if(v==='distribution'&&/geograph|range of a species|geographic|地理/i.test(sample))return T['geographic range'];
 if(v==='negative control'&&ch==='18')return T['negative control of transcription'];
 if(v==='mean'&&/\b(does|did|can|might|could|would|must|doesn't|not|to)\s+(this\s+)?mean\b/i.test(sample)&&!/arithmetic mean|standard error of the mean/i.test(sample))return;
 return target
}
function* vocabularyIn(s,location){
 const source=String(s);
 for(const m of source.matchAll(termRegex)){
  const t=readTerm(m[0],location,source,m.index);if(t)yield {m,t}
 }
}
indexTerms();
const allIds=terms.map((_,i)=>i),wordName=i=>terms[i].name,wordKey=i=>low(wordName(i));
const wordIds=new Map(allIds.map(i=>[wordKey(i),i]));
for(const [a,t] of byTerm)wordIds.set(a,wordIds.get(low(t.name)));
const lexicon=terms.map(t=>[[t.name,...t.aliases],t.zh,t.desc,t.usage.zh]);
const topicWords=new Map(),wordTopics=new Map();
function topicTerms(id){
 if(!topicWords.has(id)){
  const lesson=topics[id], words=new Set();
  const add=w=>{const i=wordIds.get(low(w));if(i!=null)words.add(i)};
  if(id==='14.2') ['locus','allele','gene','gamete','Punnett square','genotype','phenotype','law of segregation'].forEach(add);
  for(const ref of lesson.lessons) [...lessons[ref].terms,...(lessons[ref].basics||[])].forEach(add);
  for(const text of [...lesson.goals,...lesson.paragraphs,lesson.heading,...lesson.quotes.map(q=>[q.en,q.zh])].flat()){
   for(const {t} of vocabularyIn(plain(text),lessons[lesson.lessons[0]]))add(t.name);
  }
  topicWords.set(id,[...words]);
 }
 return topicWords.get(id);
}
function preferredTerms(){return profile.last?topicTerms(profile.last):[]}
function topicLink(id){return '<a class="link" href="#lesson/'+id+'">Lesson '+id+' '+ico('arrow')+'</a>'}
function markTerms(root){
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes=[];
 while(walker.nextNode())if(!walker.currentNode.parentElement.closest('button,select,textarea,svg,summary,a,script,kbd,code,.goals h2,.entryExample b,.entryMeaning strong,.quoted small,.sourceList'))nodes.push(walker.currentNode);
 for(const node of nodes){
  const ref=node.parentElement.closest('[data-ref]')?.dataset.ref||topics[currentLesson]?.lessons[0];
  const frag=document.createDocumentFragment();let start=0;
  for(const {m,t} of vocabularyIn(node.data,lessons[ref])){
   const b=document.createElement('button');
   b.className=t.basic?'gloss basicTerm':'gloss';b.lang='en';b.dataset.key=low(t.name);
   b.setAttribute('aria-controls','termPop');b.setAttribute('aria-expanded','false');
   b.textContent=m[0];frag.append(node.data.slice(start,m.index));
   start=m.index+m[0].length;
   const end=node.data.slice(start).match(/^(?:[’']s)?[.,!?。，；：！？、]?/)[0];
   if(end){
    const cluster=document.createElement('span');cluster.className='wordEnd';
    cluster.append(b,end);frag.append(cluster);start+=end.length;
   }else frag.append(b);
  }
  if(start){frag.append(node.data.slice(start));node.replaceWith(frag)}
 }
}

// app/progress.js
const studyKey='bioatlas.progress.v2';
let serverSync=null, saved={},frozen=false,revision=0,storageOK=true;
function storageProblem(text){
 const warning=$('storageIssue');
 warning.hidden=false;warning.textContent=text+' ';
 const button=document.createElement('button');
 button.textContent='Export progress';button.onclick=downloadBackup;warning.append(button);
}
try {
 saved=JSON.parse(localStorage.getItem(studyKey)||'{}');
 if(!saved||typeof saved!=='object'||(saved.format&&saved.format!==studyKey))throw Error();
 revision=saved.rev||0;
}catch{
 saved={};storageOK=false;storageProblem('Storage unavailable. This session is temporary.');
}
const flags={},profile={},attempts=new Map();
let zh=false;
function hydrateStudy(value){
 saved=value;
 revision=value.rev||0;
for(const key of ['starred','learned','queued']){
 flags[key]=new Set((Array.isArray(saved[key])?saved[key]:[]).filter(x=>wordIds.has(x)));
}
profile.last=topicIds.includes(saved.last)?saved.last:null;
for(const key of ['position','scores','notes','days','completed','read'])profile[key]=saved[key]||{};
zh=saved.language==='zh';
attempts.clear();
 for(const [k,v] of Array.isArray(saved.errors)?saved.errors:[])attempts.set(k,v);
}
hydrateStudy(saved);
function snapshot(){
 const history=Object.fromEntries(Object.entries(progress).filter(([,p])=>p.passed.length||p.misses||p.review));
 return {format:studyKey,rev:revision,language:zh?'zh':'en',...profile,
  ...Object.fromEntries(Object.entries(flags).map(([k,v])=>[k,[...v]])),
  errors:[...attempts],schedule,progress:history};
}
function freezeWrites(){
 frozen=true;
 storageProblem('Progress changed in a different tab. Reload before continuing.');
}
function persist(value){
 if(frozen||!storageOK)return false;
 try{
  const prev=JSON.parse(localStorage.getItem(studyKey)||'{}');
  if((prev.rev||0)!==revision){freezeWrites();return false}
  value.rev=revision+1;
  localStorage.setItem(studyKey,JSON.stringify(value));
  revision=value.rev;serverSync?.stored();return true;
 }catch{storageProblem('Could not save progress. Check available space.');return false}
}
function saveStudy(){return persist(snapshot())}
window.addEventListener('storage',e=>{
 if(e.key===studyKey&&JSON.parse(e.newValue||'{}').rev!==revision)freezeWrites();
});
function dayRecord(){return profile.days[localDay()]??={ms:0,terms:[],n:0,right:0}}
function countAttempt(correct){
 const day=dayRecord();day.n++;if(correct)day.right++;
}
function recordVocab(i,correct,mode){
 const day=dayRecord(),key=wordKey(i);
 if(!day.terms.includes(key))day.terms.push(key);
 if(['meaning','term','context'].includes(mode))countAttempt(correct);
}
function recordAnswer(key,selected,correct){
 const score=profile.scores[key]??={n:0,right:0};
 score.n++;if(correct)score.right++;
 countAttempt(correct);
 const prev=attempts.get(key);
 if(!correct||prev){
  attempts.delete(key);
  attempts.set(key,{last:correct?prev.last:selected,count:(prev?.count||0)+(correct?0:1),done:correct});
 }
 saveStudy();
}
// Count visible study with a 90 s inactivity cutoff. Idle tabs never catch up.
let lastActivity=0,lastTick=0,dirty=false;
function tick(force=false){
 const now=Date.now(),delta=Math.min(now,lastActivity+90000)-lastTick;
 if(lastTick&&delta>0&&delta<30000){dayRecord().ms+=delta;dirty=true}
 lastTick=document.hidden?0:now;
 if(force&&dirty){dirty=false;saveStudy()}
}
for(const name of ['pointerdown','keydown','wheel','touchmove']){
 document.addEventListener(name,()=>{
  if(!lastTick||Date.now()-lastActivity>90000)lastTick=Date.now();
  lastActivity=Date.now();
 },{passive:true});
}
document.addEventListener('visibilitychange',()=>tick(true));
window.addEventListener('pagehide',()=>{
 if(frozen||serverSync?.starting)return;
 tick();if(currentLesson)captureReading();
 if(dirty||currentLesson)saveStudy();
 serverSync?.flush();
});
setInterval(()=>{
 tick(true);
 if(!$('dashboard').hidden)renderStats();
},10000);
function downloadFile(blob,name){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(blob);a.download=name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
function downloadBackup(){
 tick();downloadFile(new Blob([JSON.stringify(snapshot())],{type:'application/json'}),'BioAtlas-'+new Date().toISOString().slice(0,10)+'.json');
}
function fromLegacy(input){
 const old=input.profile;
 if(input.format!=='bioatlas-backup'||input.schema!==1||old?.version!==1||!old.scores)throw Error();
 const out={format:studyKey,language:'en',last:byLesson.get(old.last)?.[0]||null,notes:{},completed:{},
  starred:[],queued:[],learned:[],progress:{},scores:{},errors:[]};
 for(const id of topicIds){
  if(topics[id].lessons.every(ref=>old.done?.[ref]))out.completed[id]=true;
  const notes=topics[id].lessons.map(ref=>old.notes?.['lesson_'+ref]).filter(n=>typeof n==='string'&&n);
  if(notes.length)out.notes[id]=notes.join('\n\n').slice(0,12000);
 }
 for(const i of allIds){
  const key=wordKey(i),w=wordName(i);
  if(old.stars?.[w])out.starred.push(key);
  const passed=[];
  for(const dim of [0,1]){
   const k=dim+'|'+w;
   if(old.scores[k]?.grade>=2)passed.push(dim?'context':'meaning');
   if(old.pin?.[k]||old.cards?.[k]||old.errors?.[k]&&!old.errors[k].fixed)out.queued.push(key);
  }
  if(passed.length)out.progress[key]={passed};
 }
 out.queued=[...new Set(out.queued)];
 for(const [id,q] of bank){
  const k='4|'+(id.startsWith('mc_')?q.lesson:id);
  const s=old.scores[k],err=old.errors?.[k];
  if(s)out.scores[id]={n:s.n,right:s.hit};
  if(err)out.errors.push([id,{count:err.tries||1,last:null,done:!!err.fixed}]);
 }
 return out;
}
function validateImport(p){
 const int=n=>Number.isSafeInteger(n)&&n>=0;
 const obj=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
 const test=(ok)=>{if(!ok)throw Error('Invalid backup')};
 const fields=(o,valid)=>test(o===undefined||obj(o)&&Object.entries(o).every(([k,v])=>valid(k,v)));
 const word=w=>typeof w==='string'&&wordIds.has(w)&&wordKey(wordIds.get(w))===w;
 const known=k=>bank.has(k)||isPrediction(k);
 test(p?.format===studyKey&&(!p.last||topicIds.includes(p.last))&&['en','zh'].includes(p.language));
 test([p.learned,p.queued,p.starred].every(a=>Array.isArray(a)&&a.every(word)));
 fields(p.notes,(k,v)=>topicIds.includes(k)&&typeof v==='string'&&v.length<=12000);
 fields(p.completed,(k,v)=>topicIds.includes(k)&&typeof v==='boolean');
 fields(p.read,(k,v)=>topicIds.includes(k)&&int(v)&&v<=100);
 fields(p.position,(k,v)=>topicIds.includes(k)&&obj(v)&&int(v.index)&&Number.isFinite(v.offset)&&Math.abs(v.offset)<100000);
 fields(p.schedule,(k,v)=>word(k)&&int(v.due)&&int(v.step)&&v.step<intervals.length);
 fields(p.progress,(k,v)=>word(k)&&obj(v)&&Array.isArray(v.passed)&&v.passed.every(f=>formats.includes(f))&&(!v.review||obj(v.review)&&Array.isArray(v.review.plan)&&Array.isArray(v.review.passed)));
 fields(p.scores,(k,v)=>known(k)&&int(v.n)&&int(v.right)&&v.right<=v.n);
 fields(p.days,(k,v)=>/^\d+$/.test(k)&&int(v.ms)&&Array.isArray(v.terms)&&v.terms.every(word)&&int(v.n)&&int(v.right)&&v.right<=v.n);
 test(Array.isArray(p.errors)&&p.errors.every(([k,v])=>known(k)&&int(v.count)&&typeof v.done==='boolean'&&(v.last===null||int(v.last)&&v.last<(bank.get(k)?.options?.length||4))));
 return p;
}
function dataPanel(){
 const box=$('transfer');
 box.innerHTML=`<div class="between"><h2 id="backupTitle">Study data</h2><button class="toolBtn" aria-label="Close">${ico('close')}</button></div>
 <p>Progress is stored in this browser. Export a backup before moving your file or changing devices.</p>
 <section><button class="link" id="backup">Export progress ${ico('arrow')}</button></section>
 <section><label class="link">Import backup <input type="file" accept=".json,application/json" id="importFile"></label>
 <p id="statusText" role="status"></p><button id="replace" class="primary" hidden>Replace local progress</button></section>`;
 box.querySelector('.toolBtn').onclick=()=>box.close();
 $('backup').onclick=downloadBackup;
 const apply=$('replace'),status=$('statusText');
 $('importFile').onchange=async e=>{
  const f=e.target.files[0];apply.hidden=true;if(!f)return;
  try{
   if(f.size>180*1024*1024)throw Error();
   const raw=JSON.parse(await f.text()),legacy=raw.format==='bioatlas-backup';
   const incoming=validateImport(legacy?fromLegacy(raw):raw);
   status.textContent=(legacy?'Version 1.x. Transfers matching lesson notes, completion, word flags, passed types and built-in question scores. Attachments, custom questions, schedules, exam history and old activity charts stay in your original backup. ':'')+
    `${incoming.learned.length} learned terms and ${incoming.errors.length} mistakes. This will replace progress in this browser. ${serverSync?'The change will also sync to this site. ':''} Export your current data first.`;
   apply.hidden=false;apply.onclick=()=>{
    if(persist(incoming)){frozen=true;location.reload()}
    else status.textContent='Could not replace data. Export and reload.';
   };
  }catch{status.textContent='This file is not a valid BioAtlas backup. Your progress is unchanged.'}
 };
 serverSync?.mount(box);
 if(typeof mountCourseStorage==="function")mountCourseStorage(box);
 box.showModal();
}
$('dataTools').onclick=dataPanel;

// app/glossary.js
let anchor=null,lookupY=0;
const pop=$('termPop');
function hideTerm(){
 if(anchor){
  anchor.setAttribute('aria-expanded','false');
  anchor.closest('.quoted')?.querySelectorAll('.paired').forEach(b=>b.classList.remove('paired'));
 }
 anchor=null;
 pop.hidden=true;
}
// Keep the entire sentence visible when there is room. On small screens
// reserve the current line before reducing the height of the lookup.
function sentenceBox(term,rect){
 const root=term.closest('p,blockquote,li,h2,h3,figcaption');
 if(!root||root.querySelector('svg,textarea,select'))return rect;
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 const sentence=document.createRange();sentence.selectNodeContents(root);
 let pastTerm=false;
 while(walker.nextNode()){
  const node=walker.currentNode;
  if(term.contains(node)){pastTerm=true;continue}
  const marks=node.data.matchAll(/[。！？!?]|\.(?=\s|$)/g);
  for(const match of marks){
   if(pastTerm){sentence.setEnd(node,match.index+1);return sentence.getBoundingClientRect()}
   sentence.setStart(node,match.index+1);
  }
 }
 return pastTerm?sentence.getBoundingClientRect():rect;
}
function positionTerm(){
 if(!anchor)return;
 pop.classList.remove('compact');pop.style.maxHeight='';
 const a=anchor.getBoundingClientRect(), w=pop.offsetWidth,h=pop.offsetHeight;
 const left=Math.max(16,Math.min(a.left+a.width/2-w/2,document.documentElement.clientWidth-w-16));
 const ceiling=document.querySelector('header').offsetHeight+(shortScreen.matches?46:0);
 const sentence=sentenceBox(anchor,a);
 const area=(sentence.top-h-16>=ceiling||sentence.bottom+20+h<=innerHeight)?sentence:a;
 const below=area.top-h-16<ceiling;
 if(h>=window.innerHeight-31 || (below && area.bottom+12+h>window.innerHeight-8)){
  pop.classList.add('compact');
  pop.style.left=left+'px';
  const above=a.top-ceiling,under=innerHeight-a.bottom;
  const onTop=above>under;
  const room=Math.max(80,(onTop?above:under)-22);
  pop.style.maxHeight=room+'px';
  pop.style.top=(onTop?a.top-pop.offsetHeight-12:a.bottom+12)+'px';
  return;
 }
 pop.classList.toggle('below',below);
 pop.style.left=left+'px';
 pop.style.top=(below?area.bottom+12:area.top-h-12)+'px';
 pop.style.setProperty('--anchor',Math.min(w-24,Math.max(24,a.left+a.width/2-left))+'px');
}

// A compact lookup above the selected word and a full dictionary entry on the right.
let lookupId=null,backTo=null,places=[];
function figureFor(i){
 i=["locus","allele","genotype","phenotype","gene","homologous chromosomes","chromosome","gamete","law of segregation","punnett square","fertilization","dominant allele","recessive allele","meiosis","heterozygous","homozygous","testcross","dna"].indexOf(wordKey(i));if(i<0)return "";
 const text=(x,y,t,size=18)=>`<text x="${x}" y="${y}" fill="#204c37" font-size="${size}" text-anchor="middle">${t}</text>`;
 const line=(x1,y1,x2,y2)=>`<path stroke="#76a184" stroke-width="1.8" d="M${x1} ${y1}L${x2} ${y2}"/>`;
 const cell=(x,y,t,c='#f8df85')=>`<circle cx="${x}" cy="${y}" r="22" fill="${c}" stroke="#859565"/>${text(x,y+6,t)}`;
 let svg='',alt='';
 if([0,1,4,5,6].includes(i)){
  alt='两条同源染色体上，同一位置的基因版本分别为 Y 和 y。';
  svg=[90,228].map((x,j)=>`<rect x="${x}" y="17" width="22" height="114" rx="11" fill="${j?'#84b7b3':'#80b98b'}"/>
   <path d="M${x} 49h22M${x} 90h22M${x} 102h22" stroke="#fff" stroke-width="3" opacity=".56"/>
   <rect x="${x-2}" y="61" width="26" height="14" rx="3" fill="${j?'#28754c':'#edb342'}"/>${text(j?268:71,74,j?'y':'Y',21)}`).join('')+
   '<path stroke="#527658" stroke-dasharray="4 3" d="M115 68H225"/>'+text(170,55,'locus',16);
 }else if([7,8,13].includes(i)){
  alt='一对等位基因分开，配子分别携带 Y 或 y。';
  svg=line(102,74,216,35)+line(102,74,216,113)+cell(92,74,'Yy','#cde3c1')+cell(220,35,'Y')+cell(220,113,'y','#acd389')+text(279,41,'½',23)+text(279,119,'½',23);
 }else if(i===10){
  alt='两个携带 y 的配子结合后形成 yy。';
  svg=cell(44,74,'y','#b1d790')+text(90,80,'+')+cell(136,74,'y','#b1d790')+text(199,82,'→',30)+cell(263,74,'yy','#b1d790');
 }else if(i===9||i===16){
  const test=i===16;
  alt=test?'Yy 与 yy 杂交，半数后代预计为 yy。':'Yy 与 Yy 杂交，四种等可能的组合中有一种为 yy。';
  svg=text(66,69,test?'y':'Y')+text(66,116,'y')+text(143,26,'Y')+text(231,26,'y')+
   cross('Yy',test?'yy':'Yy').map((pair,n)=>`<rect x="${101+n%2*88}" y="${41+Math.floor(n/2)*47}" width="84" height="43" rx="7" fill="${pair==='yy'?'#acd389':'#fae8a7'}"/>${text(143+n%2*88,69+Math.floor(n/2)*47,pair)}`).join('');
 }else if(i===17){
  alt='两条互补的 DNA 链中 A 与 T 配对，C 与 G 配对。';
  svg=line(36,32,304,32)+line(36,116,304,116)+[...'ACGTCA'].map((x,n)=>{
   const a=55+n*46;return line(a,64,a,85)+text(a,56,x)+text(a,106,({A:'T',T:'A',G:'C',C:'G'})[x]);
  }).join('');
 }else{
  alt='YY 和 Yy 的种子呈黄色，yy 的种子呈绿色。';
  svg=['YY','Yy','yy'].map((s,n)=>{
   const x=70+n*100;
   return `<circle cx="${x}" cy="58" r="28" fill="${n===2?'#84b856':'#edc751'}" stroke="${n===2?'#629347':'#c2a038'}" stroke-width="1.5"/><path d="M${x-16} 53q4-13 16-13" stroke="white" opacity=".56" stroke-linecap="round" stroke-width="5" fill="none"/>`+text(x,116,s,22);
  }).join('');
 }
 return `<svg class="termFigure" viewBox="0 0 340 148" role="img" lang="zh-CN" aria-label="${alt}">${svg}</svg>`;
}
// Keep the source and short lookup fixed. If the right edge is occupied,
// use the opposite edge, or the free space above/below on narrow displays.
function dockDefinition(){
 detail.classList.remove('fromLeft','sheet','above');
 if(!backTo?.isConnected)return;
 const source=backTo.getBoundingClientRect(),bubble=anchor===backTo&&!pop.hidden?pop.getBoundingClientRect():source;
 const w=document.documentElement.clientWidth,h=innerHeight;
 const left=Math.min(source.left,bubble.left),right=Math.max(source.right,bubble.right);
 if(w-right>=476)return;
 if(left>=476){detail.classList.add('fromLeft');return}
 const top=Math.min(source.top,bubble.top),bottom=h-Math.max(source.bottom,bubble.bottom);
 let above=top>bottom,room=Math.max(top,bottom)-10;
 if(room<Math.min(245,h*.36)){
  above=source.top>h-source.bottom;
  room=Math.max(source.top,h-source.bottom)-14;
 }
 detail.classList.add('sheet');detail.classList.toggle('above',above);
 detail.style.setProperty('--room',Math.max(135,room)+'px');
}
// Follow terms inside an example without losing the original lookup or scroll.
let detailTrail=[],initialWord=null;
function drawDetail(i){
 lookupId=i;
 detail.innerHTML=entryMarkup(i,'drawer');
 const main=detail.querySelector('.entry');
 main.dataset.ref=terms[i].lesson;
 for(const el of main.querySelectorAll('.entryExample p,.entryMeaning p'))markTerms(el);
 for(const link of main.querySelectorAll('.gloss')){
  if(link.dataset.key===wordKey(i)){link.replaceWith(link.textContent);continue}
  link.removeAttribute('aria-controls');link.removeAttribute('aria-expanded');
  link.dataset.related=link.dataset.key;
 }
 if(detailTrail.length){
  const back=document.createElement('button');
  back.className='link wordBack';back.textContent='← '+wordName(detailTrail.at(-1).i);
  main.querySelector('.eyebrow').replaceWith(back);back.onclick=returnDefinition;
 }
}
function returnDefinition(){
 const prev=detailTrail.pop();drawDetail(prev.i);
 detail.scrollTop=prev.scroll;
 const focus=detail.querySelectorAll('[data-related]')[prev.index];
 focus?.focus({preventScroll:true});
}
function openDetail(i,origin){
 initialWord=i;detailTrail=[];backTo=origin;
 if(anchor!==origin)hideTerm();
 drawDetail(i);dockDefinition();
 detail.showModal();detail.scrollTop=0;
}
detail.addEventListener('cancel',e=>{
 if(detailTrail.length){e.preventDefault();returnDefinition()}
});
detail.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(b?.dataset.related){
  e.stopPropagation();
  const index=[...detail.querySelectorAll('[data-related]')].indexOf(b);
  detailTrail.push({i:lookupId,scroll:detail.scrollTop,index});
  drawDetail(wordIds.get(b.dataset.related));detail.scrollTop=0;
  detail.querySelector('.wordBack').focus({preventScroll:true});
  return;
 }
 if(b?.dataset.location!=null){hideTerm();jumpWord(places[+b.dataset.location]);return}
 const r=detail.getBoundingClientRect();
 const outside=e.target===detail&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);
 if(b?.hasAttribute('data-close')||outside)detail.close();
});
detail.addEventListener('close',()=>{
 lookupId=initialWord;detailTrail=[];
 if(backTo?.isConnected)backTo.focus({preventScroll:true});
 if(hubIs('vocabulary')&&!deck&&wordFilter!=='All'&&backTo){
  const filter=({'Starred':'starred','In review':'queued','Learned':'learned'})[wordFilter];
  if(!hasWord(lookupId,filter)){hideTerm();renderRows()}
 }
 backTo=null;
});
window.addEventListener('resize',()=>{if(detail.open)dockDefinition()});

document.addEventListener('click',e=>{
 const b=e.target.closest('.gloss');
 if(!b)return;
 if(anchor===b){hideTerm();return}
 hideTerm();
 const i=wordIds.get(b.dataset.key);
 if(i==null)return;
 anchor=b;lookupId=i;lookupY=scrollY;
 b.closest('.quoted')?.querySelectorAll('.gloss').forEach(term=>{
  if(term!==b&&term.dataset.key===b.dataset.key)term.classList.add('paired');
 });
 $('termName').textContent=wordName(i);
 const ref=b.closest('[data-ref]')?.dataset.ref||topics[currentLesson]?.lessons[0];
 $('termDef').innerHTML='<strong>'+esc(terms[i].zh)+'</strong>'+esc(data.senses[ref]?.[wordName(i)]||definition(i));
 $('popActions').innerHTML=flagBtn(i,'starred')+`<button class="toolBtn" id="closeTerm" aria-label="Close definition">${ico('close')}</button>`;
 $('closeTerm').onclick=()=>{anchor?.focus({preventScroll:true});hideTerm()};
 $('popQueue').innerHTML=flagBtn(i,'queued',true);
 b.setAttribute('aria-expanded','true');pop.hidden=false;positionTerm();
});
$('moreTerm').onclick=()=>openDetail(lookupId,anchor);
document.addEventListener('click',e=>{if(anchor&&!detail.open&&!e.composedPath().includes(detail)&&!e.composedPath().includes(pop)&&!e.target.closest('.gloss'))hideTerm()});
document.addEventListener('keydown',e=>{
 if(!anchor||detail.open)return;
 if(e.key==='Escape'){anchor.focus({preventScroll:true});hideTerm()}
 else if(e.key==='Tab'&&e.target===anchor&&!e.shiftKey){e.preventDefault();$('popActions').firstElementChild.focus({preventScroll:true})}
 else if(e.key==='Tab'&&e.target===$('moreTerm')&&!e.shiftKey){anchor.focus({preventScroll:true});hideTerm()}
});
window.addEventListener('resize',positionTerm);
window.addEventListener('scroll',()=>{
 if(!anchor||detail.open)return;
 if(Math.abs(scrollY-lookupY)>14)hideTerm();else positionTerm();
},{passive:true});

function locationsFor(i){
 const term=terms[i],key=wordKey(i),list=[];
 const add=(id,ref,snippet,at)=>list.push({id,ref,key,at,label:id+' '+topicName(id),snippet:snippet.replaceAll('//',' ').slice(0,220)});
 if(!wordTopics.has(i))wordTopics.set(i,topicIds.filter(id=>topicTerms(id).includes(i)));
 const ids=[...new Set([currentLesson,...(wordTopics.get(i).includes(profile.last)?[profile.last]:[]),...wordTopics.get(i),...byLesson.get(term.lesson)||[]])].filter(Boolean);
 for(const id of ids){
  const t=topics[id],sample=[...t.goals,...t.paragraphs,...t.quotes.map(q=>[q.en,q.zh])].map(tr).map(plain).find(s=>[...vocabularyIn(s,lessons[t.lessons[0]])].some(v=>v.t===term));
  if(id===currentLesson){
   const hits=Array.from($('selectedCourse').querySelectorAll('button.gloss')).filter(b=>b.dataset.key===key&&b.getClientRects().length);
   for(const [at,b] of hits.slice(0,2).entries())add(id,null,b.closest('p,li,h2,figcaption,blockquote')?.textContent||sample||term.usage.en,at);
   if(hits.length)continue;
  }
  if(sample||id==='14.2'&&topicTerms(id).includes(i)&&figureFor(i))add(id,null,sample||term.usage.en,0);
  else{
   const ref=t.lessons.find(k=>k===term.lesson||lessons[k].terms.includes(term.name)||lessons[k].basics?.includes(term.name));
   if(ref)add(id,ref,term.usage.en,0);
  }
  if(list.length>=6)break;
 }
 return list;
}
let pendingWord;
function jumpWord(place){
 if(!place)return;
 if(detail.open)detail.close();
 hideTerm();pendingWord=place;
 if(currentLesson===place.id)focusWord();else location.hash='lesson/'+place.id;
}
function focusWord(){
 const target=pendingWord;if(!target)return;
 pendingWord=null;
 const area=$('selectedCourse');
 const hits=Array.from(area.querySelectorAll('.gloss')).filter(b=>b.dataset.key===target.key&&b.getClientRects().length);
 const b=hits[target.at]||hits[0]||$('lessonTitle');
 b.scrollIntoView({block:'center',behavior:'instant'});b.focus({preventScroll:true});
 b.classList.add('found');setTimeout(()=>b.classList.remove('found'),2200);
}

// app/words.js
// Shared card and dictionary state. Keys are always the canonical term, never
// the order of a chapter, a search result or a randomized distractor.
const hasWord=(i,flag)=>flags[flag].has(wordKey(i));
const flagInfo={
 starred:['star','Star','Unstar','Starred','Removed from starred'],

 queued:['plus','Add to review','Remove from review','Added to review','Removed from review']
};
function flagContent(i,flag,label){
 const active=hasWord(i,flag), info=flagInfo[flag];
 return ico(flag==='queued'&&active?'tick':info[0])+(label?(active?'In review':info[1]):'');
}
function flagBtn(i,flag,label=false){
 const on=hasWord(i,flag),title=flagInfo[flag][on?2:1];
 return `<button class="toolBtn" data-flag="${flag}" data-term="${i}" data-label="${+label}" aria-label="${escapeCardText(wordName(i))} · ${title}" title="${title}" aria-pressed="${on}">${flagContent(i,flag,label)}</button>`;
}
let wordFilter='All',query='',deck=null,missFilter='All',retry=null;
const hubIs=name=>location.hash==='#'+name;
function syncFlags(i){
 document.querySelectorAll(`[data-flag][data-term="${i}"]`).forEach(el=>{
  const flag=el.dataset.flag,on=hasWord(i,flag);
  el.title=flagInfo[flag][on?2:1];
  el.setAttribute('aria-label',wordName(i)+' · '+el.title);
  el.setAttribute('aria-pressed',on);
  el.innerHTML=flagContent(i,flag,el.dataset.label==='1');
 });
 if(hubIs('vocabulary')&&!deck){
  updateBand();
  if(!detail.open&&wordFilter!=='All'){
   if(!anchor)renderRows();
   else if(!hasWord(i,({'Starred':'starred','In review':'queued','Learned':'learned'})[wordFilter])){
    hideTerm();renderRows();
   }
  }
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-flag]');
 if(!el)return;
 const i=Number(el.dataset.term),flag=el.dataset.flag,key=wordKey(i),list=flags[flag];
 if(list.has(key))list.delete(key);else list.add(key);
 if(!detail.open)notice(flagInfo[flag][list.has(key)?3:4]);
 saveStudy();syncFlags(i);
});
function tabs(labels,active){
 return `<div class="studyTabs">${labels.map(x=>`<button data-filter="${x}" aria-pressed="${active===x}">${x}</button>`).join('')}</div>`;
}
function updateBand(){
 const n=flags.learned.size,exact=100*n/lexicon.length;
 $('nLearned').textContent=n;
 $('nLearned').toggleAttribute('data-long',n>999);
 $('wordPct').textContent=Number(exact.toFixed(1))+'%';
 $('wordFill').style.width=exact+'%';
 const count=dueIds().length;
 $('reviewN').textContent=count?' ('+count+')':'';
}
const wordPageSize=40;
let wordPage=0,wordScope='';
const foldWord=s=>s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[‐‑–—]/g,'-').replace(/[’′]/g,"'").replace(/β/g,'beta');
const wordsIndex=terms.map(t=>({
  forms:[t.name,...t.aliases].map(foldWord),
  text:foldWord([t.zh,t.desc,t.usage.en,t.usage.translation,t.usage.zh].join(' '))
}));
function wordsMatching(filter,search){
 const exact=[],prefix=[],inName=[],context=[];
 for(const i of allIds){
  if(filter&&!hasWord(i,filter))continue;
  const {forms,text}=wordsIndex[i];
  if(!search)exact.push(i);
  else if(forms.includes(search)||terms[i].zh===search)exact.push(i);
  else if(forms.some(v=>v.startsWith(search)))prefix.push(i);
  else if(forms.some(v=>v.includes(search)))inName.push(i);
  else if(text.includes(search))context.push(i);
 }
 return [...exact,...prefix,...inName,...context];
}
function showVocabulary(){
 if(deck){showSession();return}
 hubEl.innerHTML=`<h1>Vocabulary</h1>
  <div class="studyBand wordBand">
   <div><small>Terms learned</small><div class="digits"><span id="nLearned"></span><em>/ ${lexicon.length}</em></div>
    <button class="primary" data-study="learn">Learn ${ico('arrow')}</button></div>
   ${sprout}
   <div><small>Overall progress</small>
    <div class="wordProgress"><div class="bar" aria-hidden="true"><i id="wordFill"></i></div><span id="wordPct"></span></div>
    <button class="link" data-study="review"><span>Review<span id="reviewN"></span></span> ${ico('arrow')}</button></div>
  </div>
  <div class="studyTools">${tabs(['All','Starred','In review','Learned'],wordFilter)}
   <label class="searchWords">${ico('find')}<input type="search" id="wordSearch" placeholder="Search terms" aria-label="Search terms" autocomplete="off"></label>
  </div><div id="wordRows"></div>`;
 $('wordSearch').value=query;
 $('wordSearch').oninput=e=>{query=e.target.value;hideTerm();renderRows()};
 updateBand();renderRows();
}
function renderRows(){
 const filter={'Starred':'starred','In review':'queued','Learned':'learned'}[wordFilter];
 const search=foldWord(query.trim()),scope=wordFilter+'|'+search;
 if(wordScope!==scope){wordScope=scope;wordPage=0}
 const ids=wordsMatching(filter,search);
 const empty=search?'No matching terms':({'Starred':'Star a term to find it here.','In review':'Use + to add a term to review.','Learned':'Pass Meaning, Term and Spelling to learn a term.'})[wordFilter];
 const maxPage=Math.max(0,Math.ceil(ids.length/wordPageSize)-1);
 wordPage=Math.min(wordPage,maxPage);
 const begin=wordPage*wordPageSize,end=Math.min(begin+wordPageSize,ids.length);
 const pager=maxPage?`<div class="wordsPager">
   <button class="link" data-word-page="-1" ${wordPage?'':'disabled'}>${ico('arrow')} Previous</button>
   <span aria-live="polite">${begin+1}–${end} of ${ids.length}</span>
   <button class="link" data-word-page="1" ${wordPage<maxPage?'':'disabled'}>Next ${ico('arrow')}</button>
  </div>`:'';
 $('wordRows').innerHTML=ids.length?ids.slice(begin,end).map((i,n)=>`<div class="wordRow">
   <span class="idx">${String(begin+n+1).padStart(2,'0')}</span>
   <button class="gloss" data-key="${escapeCardText(wordKey(i))}" aria-controls="termPop" aria-expanded="false">${escapeCardText(wordName(i))}</button>
   <button class="meaning" lang="zh-CN" data-detail="${i}" aria-label="More about ${escapeCardText(wordName(i))}">${escapeCardText(definition(i))}</button>
   <div class="wordTools">${wordStatus(i)}${flagBtn(i,'queued')}${flagBtn(i,'starred')}</div>
  </div>`).join('')+pager:`<div class="nothing"><p>${empty}</p><button class="primary" data-study="all">Show all terms</button></div>`;
}
hubEl.addEventListener('click',e=>{
 const button=e.target.closest('[data-word-page]');
 if(!button||button.disabled)return;
 wordPage+=Number(button.dataset.wordPage);
 hideTerm();renderRows();
 hubEl.querySelector('.studyTools').scrollIntoView({block:'start'});
 $('wordRows').querySelector('button')?.focus({preventScroll:true});
});
// New terms are due tomorrow. Correct recall advances an interval and a miss resets it.
const sessionSize=5, intervals=[1,3,7,14,30];
const schedule={};
function restoreSchedule(){
for(const key of Object.keys(schedule))delete schedule[key];
for(const id of allIds){
 const k=wordKey(id),r=saved.schedule?.[k];
 if(r&&Number.isSafeInteger(r.due)&&Number.isInteger(r.step)&&intervals[r.step]!==undefined)schedule[k]={due:r.due,step:r.step};
}

}
restoreSchedule();
function localDay(){
 const d=new Date();
 return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
}
function scheduleWord(i,correct){
 const key=wordKey(i),r=schedule[key];
 // Voluntary early practice cannot postpone a review by repeatedly
 // selecting "Know it". A miss always returns to the one-day interval.
 const today=localDay();
 if(correct&&r?.due>today)return r.due-today;
 const step=correct&&r?Math.min(intervals.length-1,r.step+1):0;
 const days=intervals[step];
 schedule[key]={due:today+days,step};
 return days;
}
function dueIds(){
 const day=localDay();
 return allIds.filter(i=>hasWord(i,'queued')||(schedule[wordKey(i)]?.due??Infinity)<=day)
 .sort((a,b)=>Number(hasWord(b,'queued'))-Number(hasWord(a,'queued'))||(schedule[wordKey(a)]?.due??0)-(schedule[wordKey(b)]?.due??0));
}
function shuffleIds(xs){
 const out=xs.slice();
 for(let n=out.length-1;n>0;n--){
  const j=Math.floor(Math.random()*(n+1));
  [out[n],out[j]]=[out[j],out[n]];
 }
 return out;
}
const formats=['meaning','term','context'];
const formatLabel={meaning:'Meaning',term:'Term',context:'Spelling'};
const definition=i=>lexicon[i][2];

// The compiler validates the prompt against all aliases. Some definitions
// intentionally mention an alias in an explanation, so test using the separate
// cue in that case. Highlight or blank every occurrence in the same source.
const wordClue=i=>terms[i].clue||definition(i);
function wordExample(i,blank){
 const {en,spans}=terms[i].usage;
 let text='',offset=0;
 for(const [a,b] of spans){
  text+=escapeCardText(en.slice(offset,a));
  text+=blank?'<span class="hintGap" role="img" aria-label="blank"></span>':'<b>'+escapeCardText(en.slice(a,b))+'</b>';
  offset=b;
 }
 return text+escapeCardText(en.slice(offset));
}
const wordGroups=new Map();
for(const i of allIds){
 const lesson=terms[i].lesson;
 for(const group of [lesson,lesson.split('.')[0]]){
  if(!wordGroups.has(group))wordGroups.set(group,[]);
  wordGroups.get(group).push(i);
 }
}
const wordFormRegex=new Map();
function mentionsWord(i,text){
 if(!wordFormRegex.has(i)){
  const patterns=wordsIndex[i].forms.map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/[\s-]+/g,'[\\s-]+'));
  wordFormRegex.set(i,new RegExp('(?:^|[^a-z0-9])(?:'+patterns.join('|')+')(?![a-z0-9])'));
 }
 return wordFormRegex.get(i).test(foldWord(text));
}
function wordChoices(i){
 const choices=[i],lesson=terms[i].lesson;
 for(const group of [wordGroups.get(lesson),wordGroups.get(lesson.split('.')[0]),allIds]){
  for(const j of shuffleIds(group)){
   if(choices.some(k=>k===j||terms[k].zh===terms[j].zh||wordClue(k)===wordClue(j)))continue;
   if(mentionsWord(i,wordClue(j))||mentionsWord(j,wordClue(i)))continue;
   choices.push(j);
   if(choices.length===4)return shuffleIds(choices);
  }
 }
 return shuffleIds(choices);
}

// Accept ordinary keyboard characters for scientific typography while
// keeping meaningful digits, charge and percent signs in the spelling.
const lettersOnly=value=>value.normalize('NFKD').replace(/β/ig,'beta').replace(/[^a-zA-Z0-9+%]/g,'');
const partsFor=i=>wordName(i).split(/[\s‐‑–—-]+/).map(lettersOnly).filter(Boolean);
const spellingFor=i=>partsFor(i).join('');
function acceptsTerm(i,s){
 return lettersOnly(s).toLowerCase()===spellingFor(i).toLowerCase();
}
function spacedText(i,input){
 let n=0;
 const groups=partsFor(i).map(part=>{
  const chunk=input.slice(n,n+part.length);
  n+=part.length;
  return chunk;
 });
 // Do not silently truncate a typo or the tail of a long paste.
 return groups.filter(Boolean).join(' ')+input.slice(n);
}

function letterGrid(i){
 const parts=partsFor(i);
 const count=spellingFor(i).length;
 const boxes=parts.map(part=>`<span class="letterGroup">${Array.from(part,()=>'<span class="letterCell"></span>').join('')}</span>`).join('');
 const counts=parts.map(p=>p.length).join(', ');
 const multiline=count>20;
 return `<div class="spellBox" lang="en">
  <${multiline?'textarea rows="1"':'input type="text"'} id="typedTerm" maxlength="120" aria-label="English term, ${counts} characters" aria-describedby="spellDefinition" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="none" inputmode="text" enterkeyhint="done">${multiline?'</textarea>':''}
  <div class="letterLine" aria-hidden="true" style="--letters:${count};--spaces:${parts.length-1}">${boxes}</div>
 </div>`;
}
function spellingView(i,q){
 const translation=terms[i].usage.translation;
 const gloss=zh&&translation&&!mentionsWord(i,translation)?`<span class="hintTranslation" lang="zh-CN">${escapeCardText(translation)}</span>`:'';
 const hint=wordExample(i,true)+gloss;
 return `<form id="writeWord">
  <div class="spellMain">
   ${letterGrid(i)}
   <label id="spellDefinition" lang="zh-CN" for="typedTerm">${escapeCardText(wordClue(i))}</label>
   <p id="spellHint" lang="en" ${q.hint?'':'hidden'}>${hint}<small>Use the dictionary form. Keep digits and + or % signs.</small></p>
   <small id="spellOverflow" role="status" hidden>Too many characters</small>
  </div>
 </form>`;
}
function toggleSpellingHint(){
 if(!deck||deck.answer||deck.question?.mode!=='context')return;
 const hint=$('spellHint'),field=$('typedTerm');
 deck.question.hint=!deck.question.hint;
 hint.hidden=!deck.question.hint;
 $('hintSpelling').setAttribute('aria-expanded',String(!hint.hidden));
 field.setAttribute('aria-describedby',hint.hidden?'spellDefinition':'spellDefinition spellHint');
 field.focus({preventScroll:true});
}
function syncStudyHeight(){
 // iPad's software keyboard changes the visual viewport without changing 100vh.
 const viewport=window.visualViewport;
 if(!hubEl.hidden&&hubEl.querySelector('.roundHead')){
  const height=viewport&&Math.abs(viewport.scale-1)<.03?Math.round(viewport.height):window.innerHeight;
  hubEl.style.setProperty('--study-height',height+'px');
  hubEl.classList.toggle('shortStudy',height<500);
  if($('typedTerm'))$('typedTerm').fitSpelling?.();
 }
}
window.addEventListener('resize',syncStudyHeight);
window.visualViewport?.addEventListener('resize',syncStudyHeight);
function bindSpelling(field){
 const form=$('writeWord'),box=field.parentElement,i=deck.queue[0];
 const cells=Array.from(box.querySelectorAll('.letterCell'));
 const question=deck.question,submit=$('checkSpelling'),overflow=$('spellOverflow');
 const countAt=n=>lettersOnly(field.value.slice(0,n)).length;
 const position=(str,n)=>n===0?0:spacedText(i,lettersOnly(str).slice(0,n)).length;
 const ctx=document.createElement('canvas').getContext('2d');
 if(field.tagName==='TEXTAREA'){
  field.onkeydown=e=>{
   if(e.key!=='Enter'||e.isComposing||e.keyCode===229)return;
   e.preventDefault();
   if(!e.repeat)form.requestSubmit();
  };
 }
 // Measure the headword offscreen so the type size stays stable while typing.
 field.fitSpelling=()=>{
  const style=getComputedStyle(field),width=field.clientWidth-16;
  if(width<=0)return;
  const target=Math.min(68,Math.max(43,Math.round(window.innerWidth*.052)));
  ctx.font=`${style.fontWeight} 100px ${style.fontFamily}`;
  const maxWidth=Math.max(ctx.measureText(wordName(i)).width,ctx.measureText(field.value).width,1);
  field.style.fontSize=Math.max(16,Math.min(target,Math.floor(100*width/maxWidth)))+'px';
  if(field.tagName==='TEXTAREA'){
   field.style.height='auto';
   field.style.height=Math.max(64,field.scrollHeight)+'px';
  }
 };
 function draw(){
  const a=countAt(field.selectionStart),b=countAt(field.selectionEnd);
  const filled=lettersOnly(field.value).length;
  cells.forEach((cell,n)=>{
   cell.classList.toggle('filled',n<filled);
   cell.classList.toggle('marked',a!==b&&n>=a&&n<b);
   cell.classList.toggle('editing',a===b&&n===a);
  });
  submit.disabled=filled!==cells.length;
  overflow.hidden=filled<=cells.length;
  box.classList.toggle('empty',!filled);
  box.classList.toggle('complete',!submit.disabled);
 }
 function sync(){
  const raw=field.value,a=countAt(field.selectionStart),b=countAt(field.selectionEnd);
  const formatted=spacedText(i,lettersOnly(raw));
  if(formatted!==raw){
   field.value=formatted;
   field.setSelectionRange(position(formatted,a),position(formatted,b));
  }
  question.draft=formatted;
  field.fitSpelling();
  draw();
 }
 field.value=question.draft||'';
 if(question.hint)field.setAttribute('aria-describedby','spellDefinition spellHint');
 field.oninput=e=>{if(!e.isComposing)sync()};
 field.oncompositionend=sync;
 field.onkeyup=field.onselect=field.onfocus=field.onselectionchange=draw;
 field.onbeforeinput=e=>{
  if(e.isComposing||field.selectionStart!==field.selectionEnd)return;
  const n=field.selectionStart;
  if(e.inputType==='deleteContentBackward'&&field.value[n-1]===' '){
   field.setSelectionRange(n-2,n);
  }else if(e.inputType==='deleteContentForward'&&field.value[n]===' '){
   field.setSelectionRange(n,n+2);
  }
 };
 box.querySelector('.letterLine').onpointerdown=e=>{
  e.preventDefault();
  const index=cells.indexOf(e.target.closest('.letterCell'));
  field.focus({preventScroll:true});
  let pos=index<0?field.value.length:position(field.value,index);
  if(field.value[pos]===' ')pos++;
  field.setSelectionRange(pos,Math.min(pos+1,field.value.length));
  draw();
 };
 $('hintSpelling').onclick=toggleSpellingHint;
 form.onsubmit=e=>{e.preventDefault();sync();if(!submit.disabled)submitContext()};
 sync();
}


const uniqueFormats=a=>formats.filter(f=>Array.isArray(a)&&a.includes(f));
const progress={};
function restorePlan(plan,passed,late,misses){
 const done=uniqueFormats(passed).filter(f=>plan.includes(f));
 const deferred=Array.isArray(late)?[...new Set(late)].filter(f=>plan.includes(f)&&!done.includes(f)):[];
 return {plan:[...plan],passed:done,late:deferred,misses:Number.isSafeInteger(misses)&&misses>0?misses:0};
}
function remaining(p){
 return p.plan.filter(f=>!p.passed.includes(f)).sort((a,b)=>p.late.indexOf(a)-p.late.indexOf(b));
}
function restoreMastery(){
for(const i of allIds){
 const key=wordKey(i),r=saved.progress?.[key]||{},mastered=hasWord(i,'learned');
 const p=progress[key]=restorePlan(formats,mastered?formats:r.passed,r.late,r.misses);
 if(!remaining(p).length)flags.learned.add(key);
 const old=r.review;
 if(old){
  const plan=uniqueFormats(old.plan).filter(f=>hasWord(i,'learned')||!p.passed.includes(f)||old.passed?.includes?.(f));
  const round=restorePlan(plan,old.passed,old.late,old.misses);
  if(remaining(round).length)p.review=round;
 }
}
}
restoreMastery();
const statsOf=i=>progress[wordKey(i)];
const activePlan=i=>deck.review?statsOf(i).review:statsOf(i);
function typeSteps(p,active=''){
 return `<div class="typeSteps">${p.plan.map(f=>{
  const done=p.passed.includes(f),current=f===active;
  return `<span class="${done?'passed':current?'current':''}" ${current?'aria-current="step"':''} aria-label="${formatLabel[f]}${done?', passed':current?', current':', pending'}">${done?ico('tick'):'<i></i>'}${formatLabel[f]}</span>`;
 }).join('')}</div>`;
}
function wordStatus(i,full=false){
 const p=statsOf(i),mastered=hasWord(i,'learned');
 const text=mastered?'Learned':`Passed ${p.passed.length} of ${formats.length} types · Remaining: ${remaining(p).map(f=>formatLabel[f]).join(', ')}`;
 if(full)return mastered?`<span class="learnedBadge">${ico('known')} Learned</span>`:typeSteps(p);
 return `<span class="wordStatus ${mastered?'mastered':''}" title="${text}" aria-label="${text}">${mastered?ico('known'):p.passed.length+'/'+formats.length}</span>`;
}
function nextQuestion(i){
 const mode=remaining(activePlan(i))[0];
 if(mode==='context')return {mode,choices:[]};
 return {mode,choices:wordChoices(i)};
}
function startDeck(mode,launchTerm=null,lesson=null){
 const review=mode==='review';
 const source=lesson?[...topicTerms(lesson)]:[...new Set([...preferredTerms(),...allIds])];
 let ids;
 if(review){
  ids=dueIds();
  if(!ids.length){
   ids=source.filter(i=>hasWord(i,'learned')||statsOf(i).review||statsOf(i).passed.length||statsOf(i).misses);
   if(!ids.length)ids=source;
   ids.sort((a,b)=>(schedule[wordKey(a)]?.due??0)-(schedule[wordKey(b)]?.due??0));
  }
  if(launchTerm!=null&&terms[launchTerm]){
   ids=ids.filter(i=>i!==launchTerm);
   ids.splice(Math.min(ids.length,sessionSize-1),0,launchTerm);
  }
 }else{
  ids=source.filter(i=>!hasWord(i,'learned'));
  const started=i=>statsOf(i).passed.length||statsOf(i).misses||statsOf(i).review?1:0;
  ids.sort((a,b)=>started(b)-started(a)||Number(hasWord(b,'starred'))-Number(hasWord(a,'starred')));
 }
 ids=ids.slice(0,sessionSize);
 deck={ids,lesson,queue:[...ids],review,results:[],misses:new Map(),question:null,answer:null};
 refreshRound();
}
function rateTerm(rating){
 if(!deck?.review||deck.answer||deck.question||!deck.queue.length||!['known','unsure','forgot'].includes(rating))return;
 const i=deck.queue[0],key=wordKey(i),p=statsOf(i);
 if(p.review)return;
 if(rating==='known'){
  const days=scheduleWord(i,hasWord(i,'learned'));
  flags.queued.delete(key);
  deck.results.push({i,label:'Known',misses:0,days});
  deck.queue.shift();
 }else{
  // Review has its own checklist. Never use a self-rating as a learning credit.
  const open=hasWord(i,'learned')?formats:remaining(p);
  const subset=rating==='unsure'?open.slice(0,2):open;
  p.review=restorePlan(subset,[],[],0);
  flags.queued.add(key);
 }
 recordVocab(i,rating==='known',rating);
 saveStudy();refreshRound();
}
function recordType(plan,mode,correct){
 if(!plan||!plan.plan.includes(mode)||plan.passed.includes(mode))return;
 if(correct)plan.passed.push(mode);
 else plan.misses++;
 plan.late=plan.late.filter(f=>f!==mode);
 if(!correct)plan.late.push(mode);
}
function pickTerm(id){
 if(!deck?.question?.choices.includes(id))return;
 assess(id===deck.queue[0],{pick:id});
}
function submitContext(){
 if(!deck||deck.answer||deck.question?.mode!=='context')return;
 const field=$('typedTerm'),i=deck.queue[0];
 const typed=lettersOnly(field.value);
 if(typed.length!==spellingFor(i).length){field.focus();return}
 assess(acceptsTerm(i,typed),{typed:spacedText(i,typed)});
}
function assess(correct,choice){
 if(!deck||deck.answer||!deck.question)return;
 const i=deck.queue[0],key=wordKey(i),p=statsOf(i),review=deck.review,plan=activePlan(i);
 const mode=deck.question.mode;
 if(!plan||remaining(plan)[0]!==mode)return;
 if(!correct)deck.misses.set(i,(deck.misses.get(i)||0)+1);
 if(review)recordType(plan,mode,correct);
 if(!hasWord(i,'learned')){
  recordType(p,mode,correct);
  if(!remaining(p).length)flags.learned.add(key);
 }
 // Switching back to Learn shares all prior successes for unfinished words.
 if(!review&&p.review){
  recordType(p.review,mode,correct);
  if(!remaining(p.review).length){delete p.review;flags.queued.delete(key)}
 }
 const complete=!remaining(plan).length;
 if(complete){
  const days=scheduleWord(i,false),misses=deck.misses.get(i)||0;
  const label=misses?`${misses} ${misses===1?'miss':'misses'}`:'Correct';
  deck.results.push({i,label,misses,days});
  if(review){delete p.review;flags.queued.delete(key)}
  if(hasWord(i,'learned'))p.misses=0;
 }
 deck.answer={correct,...choice,complete};
 recordVocab(i,correct,mode);
 saveStudy();refreshRound();
}
function advanceTerm(){
 if(!deck?.answer)return;
 const i=deck.queue.shift();
 if(!deck.answer.complete){
  const n=deck.queue.length;
  deck.queue.splice(n>2?n-Math.floor(Math.random()*2):n,0,i);
 }
 deck.question=null;deck.answer=null;
 refreshRound();
}
function questionView(i){
 const q=deck.question??=nextQuestion(i);
 if(q.mode==='context')return spellingView(i,q);
 const meaning=q.mode==='meaning';
 return `<div class="promptArea"><h2 class="${meaning?'wordQuestion':'textQuestion'}" lang="${meaning?'en':'zh-CN'}">${escapeCardText(meaning?wordName(i):wordClue(i))}</h2></div>
 <div class="choiceList ${meaning?'meanings':'terms'}">${q.choices.map((id,n)=>`
  <button class="studyChoice" data-pick="${id}" aria-keyshortcuts="${n+1}">
   <span lang="${meaning?'zh-CN':'en'}">${escapeCardText(meaning?wordClue(id):wordName(id))}</span>
   <kbd>${n+1}</kbd>
  </button>`).join('')}</div>`;
}
function recallView(i){
 return `<div class="promptArea"><h2 class="wordQuestion" lang="en">${escapeCardText(wordName(i))}</h2></div>`;
}


function footerView(recall,answer,finish){
 if(recall)return `<div class="sessionFoot ratings">
  <button data-rate="known" aria-keyshortcuts="q">Know it <kbd>Q</kbd></button>
  <button data-rate="unsure" aria-keyshortcuts="w">Unsure <kbd>W</kbd></button>
  <button data-rate="forgot" aria-keyshortcuts="e">Forgot <kbd>E</kbd></button>
 </div>`;
 const action=answer?'next':'reveal',label=answer?(finish?'Finish':'Next'):'Show answer';

 if(!answer&&deck.question.mode==='context')return `<div class="sessionFoot spellFoot">
  <button data-study="reveal" aria-label="Show answer" aria-keyshortcuts="?" title="Show answer (?)">
   ${ico('revealEye')}<span>Show answer</span><kbd>?</kbd>
  </button>
  <button id="hintSpelling" aria-label="Hint" aria-expanded="${!!deck.question.hint}" aria-controls="spellHint" aria-keyshortcuts="Alt+t" title="Toggle example (Alt + T)">
   ${ico('hintLamp')}<span>Hint</span><kbd>Alt T</kbd>
  </button>
  <button id="checkSpelling" aria-label="Check" form="writeWord" type="submit" aria-keyshortcuts="Enter" title="Check (Enter)" disabled>
   ${ico('tick')}<span>Check</span><kbd>Enter</kbd>
  </button>
 </div>`;


 return `<div class="sessionFoot"><button data-study="${action}" aria-keyshortcuts="Space">${label} <kbd>Space</kbd></button></div>`;
}
function finishView(){
 const button=`<button class="primary" data-study="exit">Continue <kbd>Space</kbd></button>`;
 if(!deck.results.length)return `<div class="nothing"><h2>${deck.lesson?'All terms in this lesson learned':'All terms learned'}</h2>${button}</div>`;
 const rows=deck.ids.map(i=>{
  const {label,misses}=deck.results.find(r=>r.i===i);
  const days=schedule[wordKey(i)].due-localDay();
  const when=days<1||hasWord(i,'queued')?'Now':`In ${days} ${days===1?'day':'days'}`;
  return `<tr><td>${escapeCardText(wordName(i))}</td>
   <td><span class="res ${misses?'resultWrong':'resultRight'}">${ico(misses?'close':'tick')}${label}</span></td>
   <td>${when}</td></tr>`;
 }).join('');
 return `<div class="sessionDone"><h1>Session complete</h1>
  <table><thead><tr><th>Term</th><th>Result</th><th>Next review</th></tr></thead><tbody>${rows}</tbody></table>
  ${button}</div>`;
}
function showSession(){
 const {ids,queue,review,answer,results}=deck,i=queue[0];
 if(i==null){hubEl.innerHTML=finishView();return}
 const recall=review&&!activePlan(i)&&!answer;
 const content=answer?entryMarkup(i,review?'review':'learn',answer):recall?recallView(i):questionView(i);
 const canStar=answer||recall||deck.question?.mode==='meaning';
 const controls=canStar?`<div class="starControl">${flagBtn(i,'starred')}<kbd>C</kbd></div>`:'';
 const head=`<div class="roundHead">
  <div class="backCount"><button data-study="exit" aria-label="Back to Vocabulary" title="Back to Vocabulary (Esc)" aria-keyshortcuts="Escape">${ico('chevron')}</button>
   <span>${review?'Review':'Learn'}</span><span class="roundCount" aria-label="Terms completed">${results.length} / ${ids.length}</span></div>
  <div class="roundTools">${controls}${$('language').parentElement.outerHTML.replace('id="language"','id="roundLanguage"')}</div>
 </div>`;
 hubEl.innerHTML=`${head}<div class="sessionInner ${recall?'recall':answer?'graded':'testing'}">${content}</div>${footerView(recall,answer,results.length===ids.length)}`;
 const select=$('roundLanguage');
 select.value=$('language').value;
 select.onchange=()=>{
  $('language').value=select.value;
  $('language').onchange();
  focusStudy();
 };
 const field=$('typedTerm');
 if(field)bindSpelling(field);
 syncStudyHeight();
}
function focusStudy(){
 const current=hubEl.querySelector('.sessionInner,.sessionDone,.nothing');
 if(!current)return;
 current.tabIndex=-1;
 const entry=$('typedTerm');
 if(entry&&matchMedia('(pointer:fine)').matches)entry.focus({preventScroll:true});
 else current.focus({preventScroll:true});
}
function refreshRound(){
 hideTerm();showSession();window.scrollTo({top:0,behavior:'instant'});
 focusStudy();
}
function studyAction(action){
 if(action==='learn'||action==='review'){startDeck(action);return}
 if(action==='exit'||action==='all'){
  hubEl.classList.remove('shortStudy');hubEl.style.removeProperty('--study-height');
  if(action==='all'){query='';wordFilter='All'}
  deck=null;showVocabulary();window.scrollTo({top:0,behavior:'instant'});return;
 }
 if(action==='next')advanceTerm();
 if(action==='reveal')assess(false,{skipped:true});
}
// Keep the shortcuts local to the visible round. Native editing and Tab navigation
// stay available. A held key cannot submit a second step or skip the explanation.
document.addEventListener('keydown',e=>{
 if(!deck||!hubIs('vocabulary')||hubEl.hidden||document.querySelector("dialog[open]")||anchor||e.defaultPrevented||
    e.isComposing||e.keyCode===229||e.metaKey||e.ctrlKey||e.target.closest('select,textarea:not(#typedTerm),[contenteditable=true]'))return;
 const k=e.key.toLowerCase(),button=e.target.closest('button,summary,a');
 const typed=$('typedTerm');
 if(e.altKey){
  if(typed&&e.code==='KeyT'){
   e.preventDefault();if(!e.repeat)toggleSpellingHint();
  }
  return;
 }
 if(typed&&k==='?'){
  e.preventDefault();
  if(!e.repeat)studyAction('reveal');
  return;
 }
 if(e.target===typed&&k!=='escape'){
  if(k==='enter'&&e.repeat)e.preventDefault();
  return;
 }
 if(e.repeat){if(k===' '||k==='enter')e.preventDefault();return}
 if(k==='escape'){e.preventDefault();studyAction('exit');return}
 if(button&&(k==='enter'||k===' ')&&button.matches(':focus-visible'))return;
 let action;
 if(!deck.queue.length){
  if(k===' '||k==='enter')action=()=>studyAction('exit');
 }else if(k==='c'&&hubEl.querySelector('.starControl')){
  action=()=>hubEl.querySelector('.starControl button').click();
 }else if(deck.answer){
  if(k===' '||k==='enter')action=advanceTerm;
 }else if(!deck.question){
  const value={q:'known',w:'unsure',e:'forgot'}[k];
  if(value)action=()=>rateTerm(value);
 }else if(typed){
  if(k==='enter')action=submitContext;
  else if(e.key.length===1&&!button){
   typed.focus();
   if(k!==' '){typed.value+=e.key;typed.dispatchEvent(new Event('input',{bubbles:true}))}
   e.preventDefault();return;
  }
 }else if(/^[1-4]$/.test(k)){
  action=()=>pickTerm(deck.question.choices[+k-1]);
 }else if(k===' ')action=()=>studyAction('reveal');
 if(action){e.preventDefault();action()}
});

function entryMarkup(i,mode,result){
 const example=terms[i].usage.zh,drawer=mode==='drawer';
 const sources=locationsFor(i);
 if(drawer)places=sources;
 else deck.sources=sources;
 const status=drawer?`<span class="eyebrow">Vocabulary</span>`:result.skipped?'<span class="verdict shown">Answer revealed</span>':
   `<span class="verdict ${result.correct?'':'missed'}">${ico(result.correct?'known':'close')}${result.correct?'Correct':'Incorrect'}</span>`;
 let feedback='';
 if(result&&!result.correct&&!result.skipped){
  const meaning=deck.question.mode==='meaning';
  const response=result.typed!=null?escapeCardText(result.typed):escapeCardText(meaning?wordClue(result.pick):wordName(result.pick));
  feedback=`<div class="chosen">Your answer · <span lang="${meaning?'zh-CN':'en'}">${response}</span></div>`;
 }
 const heading=`<h2 class="entryTitle" ${drawer?'id="detailTitle"':''}>${escapeCardText(wordName(i))}</h2>`;
 const actions=drawer?`<div class="row">${flagBtn(i,'starred')}<button class="toolBtn" data-close aria-label="Close details">${ico('close')}</button></div>`:
  `<div class="row entryActions">${flagBtn(i,'queued',true)}</div>`;
 const usage=terms[i].usage;
 const exampleText=`<p lang="en">${wordExample(i,false)}</p>`;
 const guide=usage.translation?
  `<p lang="zh-CN">${escapeCardText(usage.translation)}</p><details class="readingNote"><summary>Reading note</summary><p lang="zh-CN">${escapeCardText(example)}</p></details>`:
  `<p lang="zh-CN">${escapeCardText(example)}</p>`;
 const source=usage.ref?sourceButton(usage.ref):'<small lang="en" class="wordSource">Practice example</small>';
 const sourceLinks=sources.map((place,n)=>`<button class="place" data-location="${n}"><span>${escapeCardText(place.label)}<small lang="${lessonLang()}">${escapeCardText(place.snippet)}</small></span>${ico('arrow')}</button>`).join('');
 const firstHeading=drawer?'<h3>Where it appears</h3>':'<summary>Where it appears</summary>';
 return `<article class="entry">
  ${drawer?'':heading}
  <div class="between">${status}${actions}</div>
  ${drawer?heading+`<div class="row entryActions">${flagBtn(i,'queued',true)}${wordStatus(i,true)}</div>`:''}
  ${feedback}
  <section class="entryMeaning" lang="zh-CN"><p><strong>${escapeCardText(terms[i].zh)}</strong> · ${escapeCardText(definition(i))}</p></section>
  <div class="entryExample">${figureFor(i)}<div>${exampleText}${guide}${source}</div></div>
  ${sources.length?(drawer?`<section>${firstHeading}${sourceLinks}</section>`:`<details class="courseRefs">${firstHeading}${sourceLinks}</details>`):''}
 </article>`;
}

// portal/reader.js
// The course package is always local. Only the PDF.js runtime comes from Pages.
const localEdition = window.bioatlasEdition;
delete window.bioatlasEdition;
function packageBytes(id) {
  const value = localEdition.resources.get(id);
  if (!value) throw Error("Missing course resource.");
  const bytes = new Uint8Array(value.size);
  let at = 0;
  for (const part of value.parts) {
    const decoded = atob(part);
    for (let j = 0; j < decoded.length; ++j) bytes[at++] = decoded.charCodeAt(j);
  }
  return bytes.subarray(0,at);
}
const resource = id => id === "maple"
  ? URL.createObjectURL(new Blob([packageBytes(id)], {type:"image/png"}))
  : new URL("assets/" + id + ".mjs", location.href).href;
const sourceBytes = async id => packageBytes(id);
function downloadMaterial(id, doc) {
  downloadFile(new Blob([packageBytes(id)], {type:"application/pdf"}),doc.name);
}
function mountCourseStorage(box) {
  if (!localEdition.remembered) return;
  const panel = document.createElement("section");
  const forget = document.createElement("button");
  forget.className = "link forget";
  forget.textContent = "Forget course file on this device";
  const text = document.createElement("p");
  text.textContent = "Your study progress and original file will be kept.";
  forget.onclick = async () => {
    forget.disabled = true;
    try {
      await localEdition.remove();
      localEdition.remembered = false;
      forget.remove();
      text.textContent = "Course file removed. Choose it again the next time you open BioAtlas.";
    } catch {
      text.textContent = "Could not remove the saved course. Check browser storage and try again.";
      forget.disabled = false;
    }
  };
  panel.append(forget,text);
  box.append(panel);
}

// app/materials.js
let pdfEngine=null,docPromises=new Map();
function pdfAPI(){
 if(!pdfEngine)pdfEngine=import(resource('pdf','text/javascript')).then(m=>{
  m.GlobalWorkerOptions.workerSrc=resource('worker','text/javascript');

// In a local file, PDF.js normally starts a wrapper that imports a second
// blob URL. Some engines reject that nested import on opaque file origins.
// Start the bundled worker directly and wait for PDF.js to announce readiness.
// We own one port for the page. Each document destroys its own transport.
if(location.protocol==='file:')return (async()=>{
 const src=m.GlobalWorkerOptions.workerSrc;
 let port;
 try{
  port=new Worker(src,{type:'module'});
  await new Promise((resolve,reject)=>{
   const stop=()=>{
    clearTimeout(timer);
    port.removeEventListener('message',ready);
    port.removeEventListener('error',fail)
   };
   function ready(e){
    if(e.data?.action!=='ready')return;
    stop();resolve()
   }
   function fail(){stop();reject(new Error('PDF worker unavailable'))}
   const timer=setTimeout(fail,4500);
   port.addEventListener('message',ready);port.addEventListener('error',fail)
  });
  const worker=new m.PDFWorker({port,verbosity:0});
  return {getDocument:options=>m.getDocument({...options,worker})}
 }catch{
  port?.terminate();
  // Use the built-in local decoder on the main thread if workers are disabled.
  await import(src);
  return m
 }
})();
  return m
 });
 return pdfEngine
}
async function openPDF(a){
 const pdf=await pdfAPI();
 const task=pdf.getDocument({data:a,useSystemFonts:true,isEvalSupported:false,enableScripting:false,useWasm:false,stopAtErrors:false,verbosity:0});
 try{return await task.promise}
 catch(err){await task.destroy().catch(()=>{});throw err}
}
// In the bundled PDF.js 6 the loading task owns the worker.
const closePDF=doc=>doc.loadingTask.destroy();
// Evict workers as well as document data, but let visible, in-flight pages
// finish. Entries are retired by object identity, including after a restore.
function retirePDF(record){
 record.retired=true;
 if(!record.refs&&!record.closing){
  record.closing=true;record.ready.then(closePDF).catch(()=>{})
 }
}
function clearBooks(){
 for(const v of docPromises.values())retirePDF(v);
 docPromises.clear()
}
function borrowPDF(k){
 let rec=docPromises.get(k);
 if(rec)docPromises.delete(k);
 else{
  rec={refs:0,retired:false,closing:false};
  rec.ready=sourceBytes(k).then(openPDF).catch(e=>{
   if(docPromises.get(k)===rec)docPromises.delete(k);throw e
  })
 }
 rec.refs++;docPromises.set(k,rec);
 while(docPromises.size>4){
  const [old,doc]=docPromises.entries().next().value;docPromises.delete(old);retirePDF(doc)
 }
 return rec
}
async function drawPage(el){
 const item=borrowPDF(el.dataset.pdf);
 try{
 const pdf=await item.ready;if(!el.isConnected)return;
 const p=await pdf.getPage(+el.dataset.page);
 const v=p.getViewport({scale:1});
 const target=el.dataset.big?Math.min(3600,Math.max(1150,el.parentNode.clientWidth*Math.min(2,devicePixelRatio||1))):Math.min(880,Math.max(420,el.parentNode.clientWidth*1.8));
 // Course figures may select a rectangle in page coordinates. Crop at
 // render time to keep the same original in the reader and the lab.
 const [x,y,w,h]=el.dataset.box?el.dataset.box.split(',').map(Number):[0,0,v.width,v.height];
 if(!(x>=0&&y>=0&&w>0&&h>0&&x+w<=v.width+.01&&y+h<=v.height+.01))throw Error('超出原图范围');
 const scale=target/w;
 const vp=p.getViewport({scale,offsetX:-x*scale,offsetY:-y*scale});
 el.width=Math.round(w*scale);el.height=Math.round(h*scale);
 await p.render({canvasContext:el.getContext('2d'),viewport:vp,background:'white'}).promise;
 el.classList.add('loaded');el.parentNode.classList.add('ready');
 }finally{if(--item.refs===0&&item.retired)retirePDF(item)}
}
const docLabel=d=>d==='review'?'Review notes':d==='chi'?'Chi-square':'Ch. '+d.slice(1);
function sourceButton(ref){
 if(!ref)return '';
 const [d,p,e]=ref;
 return `<button class="source" data-source="${d}:${p}" lang="en" aria-label="Open ${docLabel(d)}, page ${p}">${ico('book')} ${docLabel(d)} · p. ${p}${e&&e!==p?'–'+e:''}</button>`;
}
const material=$('material');
function openPage(d,p){
 const doc=data.docs[d],n=doc.pages.length;
 const guide=data.figures[d+':'+p];
 const corrections=data.corrections.filter(c=>c.ref[0]===d&&c.ref[1]<=p&&c.ref[2]>=p);
 material.innerHTML=`<div class="between"><h2 id="bookTitle">${docLabel(d)}</h2><button class="toolBtn" aria-label="Close source">${ico('close')}</button></div>
 <div class="between pager"><button class="link" ${p<=1?'disabled':''}>← Previous</button>
 <label>Page <input type="number" value="${p}" min="1" max="${n}"> / ${n}</label>
 <button class="link" ${p===n?'disabled':''}>Next →</button></div>
 <div class="paper"><small>Opening page…</small><canvas aria-label="${docLabel(d)} · Page ${p}" data-big="1" data-pdf="${d}" data-page="${p}"></canvas></div>
 ${guide?`<details><summary>Check your understanding</summary><p lang="zh-CN">${esc(guide.q)}</p><details><summary>Show answer</summary><p lang="zh-CN">${esc(guide.a)}</p></details></details>`:''}
 ${corrections.map(c=>`<details open><summary>Source note · ${esc(c.title)}</summary><p lang="zh-CN">${esc(c.text)}</p><a target="_blank" rel="noopener noreferrer" href="${esc(c.url)}">${esc(c.check)} ↗</a></details>`).join('')}
 <button class="link download">Download PDF ${ico('arrow')}</button>`;
 if(!material.open)material.showModal();
 material.scrollTop=0;
 material.querySelector('.toolBtn').onclick=()=>material.close();
 const [prev,next]=material.querySelectorAll('.pager button');
 prev.onclick=()=>openPage(d,p-1);next.onclick=()=>openPage(d,p+1);
 const input=material.querySelector('input');
 input.onchange=()=>{if(input.value&&input.validity.valid)openPage(d,+input.value);else input.value=p};
 input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
 material.querySelector('.download').onclick=()=>downloadMaterial(d,doc);
 const canvas=material.querySelector('canvas'),status=canvas.previousElementSibling;
 drawPage(canvas).then(()=>status.remove()).catch(()=>status.textContent='Preview unavailable. Use Download PDF below.');
}
document.addEventListener('click',event=>{
 const b=event.target.closest('button[data-source]');if(!b)return;
 const [d,p]=b.dataset.source.split(':');openPage(d,Number(p));
});
for(const modal of [material,$('transfer')])modal.addEventListener('click',e=>{
 const r=modal.getBoundingClientRect();
 if(e.target===modal&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))modal.close();
});
// Textbook figures share the reader's card contract. Each is an illustrated
// sequence with an English stepper, independent of graded answers.
function diagramFrom(markup){
 const template=document.createElement('template');
 template.innerHTML=markup;
 const svg=template.content.querySelector('svg.diagram');
 if(!svg)return null;
 for(const node of svg.querySelectorAll('foreignObject,script'))node.remove();
 return svg;
}
let stopPlayback=()=>{};
function drawSequence(root,card,state){
 const frames=BookArt.getFrames(card.content.ref);
 state.pos??=0;
 root.innerHTML=`<div class="notesFigure"></div><div class="bookInput" lang="en"></div><div class="frameStepper">
 <button class="link" aria-label="Previous step">←</button>
 <input type="range" aria-label="Figure step" min="0" max="${frames.length-1}" value="${state.pos}">
 <button class="link" aria-label="Next step">→</button></div>
 <div aria-live="polite" class="frameText"></div>`;
 const [prev,next]=root.querySelectorAll('.frameStepper button'),slider=root.querySelector('.frameStepper input');
 const text=root.querySelector('.frameText'),container=root.querySelector('.notesFigure');
 root.querySelector('.frameStepper').hidden=frames.length<2;
 const controls=root.querySelector('.bookInput');
 const guide=BookArt.interactive(card.content.ref,state,controls,()=>draw(state.pos));
 function draw(i){
  const frame=guide.frame(i),art=diagramFrom(frame.svg);
  if(!art)throw Error('Missing figure '+card.content.ref+' '+i);
  state.pos=i;
  slider.value=i;prev.disabled=i===0;next.disabled=i===frames.length-1;
  root.closest('.lessonCard').querySelector('.step').textContent=`Step ${i+1} of ${frames.length}`;
  container.replaceChildren(art);
  text.innerHTML=`<h4>${esc(frame.title)}</h4>${frame.body.split('//').map(x=>'<p lang="zh-CN">'+esc(x)+'</p>').join('')}`;
  markTerms(text);
 }
 prev.onclick=()=>draw(state.pos-1);next.onclick=()=>draw(state.pos+1);slider.oninput=()=>draw(+slider.value);
 if(card.content.kind==='animation'&&frames.length>1){
  const play=document.createElement('button');
  play.className='link playSteps';play.textContent='Play';play.type='button';
  root.querySelector('.frameStepper').insertBefore(play,slider);
  let timer;
  const stop=()=>{clearInterval(timer);timer=null;play.textContent='Play';play.setAttribute('aria-pressed','false')};
  play.onclick=()=>{
   if(timer){stop();return}
   stopPlayback();stopPlayback=stop;
   if(state.pos===frames.length-1)draw(0);
   play.textContent='Pause';play.setAttribute('aria-pressed','true');
   timer=setInterval(()=>{
    if(!root.isConnected||document.hidden||document.querySelector('dialog[open]')||anchor||state.pos>=frames.length-1){stop();return}
    draw(state.pos+1);
    if(state.pos===frames.length-1)stop();
   },2600);
  };
  root.addEventListener('click',e=>{if(!play.contains(e.target))stop()},true);
  root.addEventListener('input',stop,true);
 }
 draw(state.pos);
}

// app/challenges.js
// Same numeric answer contract as multiple choice. A permutation encodes one complete arrangement.
function challengeMarkup(q,s){
 const labels=q.pairs.map(p=>p[0]);
 s.tokenOrder??=shuffleIds([0,1,2]);
 if(s.tokenOrder.join()==='0,1,2')s.tokenOrder.reverse();
 const places=s.graded?q.options[s.pick]||[]:s.slots??=[null,null,null];
 return `<div class="challenge">
 ${s.graded?'':`<div class="tokens">${s.tokenOrder.map(i=>`<button draggable="true" class="token" aria-pressed="${s.selected===i}" data-token="${i}">${esc(labels[i])}</button>`).join('')}</div>`}
 <div class="positions">${q.pairs.map((p,i)=>{
  const a=places[i];
  return `<div class="targetRow"><button class="target ${s.graded?a===i?'good':'bad':''}" aria-label="Position ${i+1} · ${esc(labels[a]||'Empty')}" data-position="${i}" ${s.graded?'disabled':''}>${esc(labels[a]||'Place here')}</button>
  <span>${esc(p[1])}${s.graded&&a!==i?`<strong>${esc(labels[i])}</strong>`:''}</span></div>`
 }).join('')}</div>
 ${s.graded?'':`<button class="primary checkPairs" ${places.includes(null)?'disabled':''}>Check answer</button>`}</div>`;
}
function bindChallenge(root,q,s,grade){
 const wrapper=root.querySelector('.challenge'),tokens=[...wrapper.querySelectorAll('[data-token]')],rows=[...wrapper.querySelectorAll('[data-position]')];
 const check=wrapper.querySelector('.checkPairs');
 function paint(){
  for(const b of tokens){
   const i=+b.dataset.token;
   b.setAttribute('aria-pressed',i===s.selected);
   b.classList.toggle('placed',s.slots.includes(i));
  }
  rows.forEach((b,i)=>{
   b.textContent=q.pairs[s.slots[i]]?.[0]||'Place here';
   b.setAttribute('aria-label','Position '+(i+1)+' · '+b.textContent);
  });
  check.disabled=s.slots.includes(null);
 }
 function assign(index,value){
  const old=s.slots.indexOf(value);
  if(old>=0)s.slots[old]=s.slots[index];
  s.slots[index]=value??null;s.selected=null;paint();
 }
 tokens.forEach(b=>{
  const i=+b.dataset.token;
  b.onclick=()=>{s.selected=s.selected===i?null:i;paint()};
  b.ondragstart=e=>{e.dataTransfer.setData('text/plain',String(i));s.selected=i;paint()};
 });
 rows.forEach((b,i)=>{
  b.onclick=()=>assign(i,s.selected);
  b.ondragover=e=>e.preventDefault();
  b.ondrop=e=>{e.preventDefault();if(s.selected!=null)assign(i,s.selected)};
 });
 check.onclick=()=>{
  const value=q.options.findIndex(p=>p.every((v,i)=>s.slots[i]===v));
  if(value>=0)grade(value);
 };
 paint();
}
const rank=q=>['ap','case','challenge','foundation'].indexOf(q.group);
const examEntries=new Map([...data.ap.topics,...data.ap.skills.map(s=>({...s,id:'SP'+s.id}))].map(t=>[t.id,t]));
function showExam(keep=false){
 const opened=keep?[...practice.querySelectorAll('.examRow[open]')].map(el=>el.id.slice(5)):[];
 const reading=keep?[...practice.querySelectorAll('.examRow')].find(el=>el.getBoundingClientRect().bottom>105):null;
 const offset=reading?.getBoundingClientRect().top;
 const focus=location.hash.slice(4),studied=id=>!!profile.completed[id];
 const entries=[...examEntries.values()];
 const count=data.ap.topics.filter(t=>t.main.every(studied)).length;
 const rows=entries.map((t,index)=>{
  const {id,main,more=[],targets=[]}=t;
  const link=k=>`<a class="lessonRow" href="#lesson/${k}"><span class="no">${k}</span><strong>${esc(topicName(k))}</strong>${studied(k)?ico('known'):''}</a>`;
  const keys=testItems('ap/'+id);
  const attempts=keys.reduce((n,k)=>n+(profile.scores[k]?.n||0),0);
  const right=keys.reduce((n,k)=>n+(profile.scores[k]?.right||0),0);
  const group=id.includes('.')?'Unit '+id.split('.')[0]:'Science practices';
  const heading=index===0||id==='SP1'||id.endsWith('.1')?`<h2 class="unitName">AP ${group}</h2>`:'';
  return `${heading}<details class="examRow" id="exam-${id}" ${(keep?opened.includes(id):focus===id)?'open':''}>
   <summary>${id} · ${esc(choose(t.title,t.zh))} <small>${main.filter(studied).length} / ${main.length}</small></summary>
   <p lang="${lessonLang()}">${esc(choose(t.objective,t.goal+' '+t.scope))}</p>
   <p><small>Key terms · ${esc(t.en)}</small></p>
   ${targets.length?`<small>Learning objectives · ${targets.join(' · ')}</small>`:''}
   ${main.map(link).join('')}
   ${more.length?`<details><summary>Related lessons</summary>${more.map(link).join('')}</details>`:''}
   <p>${attempts?right+' of '+attempts+' correct':'No attempts yet'}</p>
   <div class="between"><a class="primary" href="#practice/ap/${id}">Practice · ${keys.length} ${ico('arrow')}</a>
   <a class="source" rel="noopener noreferrer" target="_blank" href="${esc(data.ap.url)}#page=${t.page}">Course description · p. ${t.page} ↗</a></div>
  </details>`;
 }).join('');
 practice.innerHTML=`<a href="#catalog" class="link">← Catalog</a><h1>AP review</h1>
 <p>${count} of ${data.ap.topics.length} topics have all core lessons completed.</p>
 <p>AP topic numbers follow the College Board course description. Lesson numbers follow your textbook.</p>
 <div class="examRows">${rows}</div>`;
 const el=document.getElementById('exam-'+focus);
 if(reading){window.scrollBy({top:$(reading.id).getBoundingClientRect().top-offset,behavior:'instant'});return}
 if(el)el.scrollIntoView({block:'start',behavior:'instant'});else window.scrollTo({top:0,behavior:'instant'});
}

// app/quiz.js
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

// app/punnett.js

function cross(a,b){
 return [...b].flatMap(row=>[...a].map(col=>[row,col].sort().join('')));
}
const predictionChoices=[0,25,50,100];
cardRenderers.set('punnett',(root,card,state)=>{
 const reset=()=>{state.parents=[...card.content.parents];state.stage=0;state.picked=null;state.trace=null};
 if(!state.parents)reset();
 const shell=root.closest('.lessonCard'), field=name=>root.querySelector('.'+name);
 root.append($('punnettBody').content.cloneNode(true));
 const [a,b]=root.querySelectorAll('select');
 const table=field('square'),options=field('labOptions'),next=field('labNext'),feedback=field('feedback');
 const question=field('labQuestion'),guide=field('labGuide'),hint=field('squareHint');
 question.id=card.id+'-prompt';options.setAttribute('aria-labelledby',question.id);
 guide.lang=hint.lang=lessonLang();
 guide.textContent=choose('Each parent passes on one allele. Combine the letter above a square with the letter to its left. Each of the four squares is equally likely.',
 '每个亲本传递一个 allele。把方格上方和左侧的字母组合起来，就得到后代的一种 genotype。计算概率时，每个格子的权重相同。');
 markTerms(guide);
 const buttons=[...table.querySelectorAll('tbody td')].map((cell,k)=>{
  const btn=document.createElement('button');
  btn.type='button';
  cell.append(btn);
  btn.onpointerenter=e=>{if(e.pointerType==='mouse')trace(k)};
  btn.onpointerleave=()=>trace(state.trace);
  btn.onclick=()=>{state.trace=state.trace===k?null:k;trace(state.trace)};
  return btn;
 });
 // Highlight the two source letters. Looking at a square never submits a prediction.
 function trace(index){
  const row=Math.floor(index/2),column=index%2;
  for(let k=0;k<2;k++){
   table.rows[0].cells[k+1].classList.toggle('source',index!=null&&k===column);
   table.rows[k+1].cells[0].classList.toggle('source',index!=null&&k===row);
  }
  buttons.forEach((btn,k)=>{
   btn.classList.toggle('tracing',index===k);
   btn.setAttribute('aria-pressed',String(state.trace===k));
  });
  if(index==null){
   if(state.picked===null)hint.textContent=choose('Select a square to trace both letters.','点一个方格，查看两个字母分别来自哪个亲本。');
   else hint.textContent=table.querySelector('.match')?choose('Check marks show which squares match.','打勾的方格符合题目条件。'):choose('No square matches.','没有符合题目条件的方格。');
   return;
  }
  const x=a.value[column],y=b.value[row],pair=cross(a.value,b.value)[index];
  hint.textContent=choose(`Parent 1 gives ${x} and Parent 2 gives ${y}, forming ${pair}.`,`亲本 1 传递 ${x}，亲本 2 传递 ${y}，组合成 ${pair}。`);
 }
 function draw(){
  [a.value,b.value]=state.parents;
  const {stage,picked}=state,graded=picked!==null;
  const outcomes=cross(a.value,b.value),match=stage===0?'yy':'Yy',count=outcomes.filter(g=>g===match).length,pct=count*25;
  for(let k=0;k<2;k++){
   table.rows[0].cells[k+1].textContent=a.value[k];
   table.rows[k+1].cells[0].textContent=b.value[k];
  }
  outcomes.forEach((pair,k)=>{
   const btn=buttons[k],color=pair==='yy'?'green':'yellow';
   btn.className=graded?color+(match===pair?' match':''):'';
   btn.textContent=pair;
   btn.setAttribute('aria-label',pair+', row '+(1+Math.floor(k/2))+', column '+(1+k%2)+(graded?', '+color+' seed'+(pair===match?', matches the prediction target':''):''));
   if(graded){
    const pea=document.createElement('span');pea.className='pea';pea.setAttribute('aria-hidden','true');btn.prepend(pea);
   }
  });
  trace(state.trace);
  shell.querySelector('.step').textContent=`Prediction ${stage+1} of 2`;
  question.lang=lessonLang();
  question.textContent=stage===0?choose('What is the probability of a green seed?','后代种子呈绿色的概率是多少？'):choose('What is the probability of a yellow seed that carries the green allele?','后代种子呈黄色、同时携带绿色 allele 的概率是多少？');
  markTerms(question);
  options.replaceChildren();
  predictionChoices.forEach((value,i)=>{
   const choice=document.createElement('button');
   choice.textContent=value+'%';choice.disabled=graded;
   if(graded)choice.className=value===pct?'correct':picked===value?'wrong':'';
   choice.onclick=()=>{
    if(state.picked!==null)return;
    state.picked=value;state.trace=null;
    const key=`p${stage}-${a.value}-${b.value}`;
    recordAnswer(key,i,value===pct);
    draw();
    next.focus({preventScroll:true});
    if(next.getBoundingClientRect().bottom>innerHeight)next.scrollIntoView({block:'nearest'});
   };
   options.append(choice);
  });
  next.hidden=!graded;
  next.className=stage===0?'labNext primary':'labNext link restart';
  next.innerHTML=stage===0?'Next prediction '+ico('arrow'):'Start over '+ico('again');
  if(graded){
   showChoiceMarks(options);
   const why=stage===0?choose('Only yy seeds are green.','只有 yy 的种子才呈绿色。'):choose('A Yy seed looks yellow but carries y.','Yy 的种子呈黄色，同时携带一份 y。');
   const result=count===0?choose(`None of the four squares contains ${match}.`,`四个方格中都没有 ${match}。`):
    count===4?choose(`All four squares contain ${match}.`,`四个方格都是 ${match}。`):
    choose(`${count===1?'One of the four squares contains':'Two of the four squares contain'} ${match}.`,`四个方格中有 ${count} 个是 ${match}。`);
   feedback.innerHTML=resultText(picked===pct)+`<div class="calculation">${count} / 4 = ${pct}%</div><p lang="${lessonLang()}"></p>`;
   const text=feedback.querySelector('p');
   text.textContent=why+(zh?'':' ')+result;
   markTerms(text);
  }else{
   feedback.replaceChildren();
   const tip=document.createElement('p');tip.lang=lessonLang();
   tip.textContent=choose('Change either parent to try a different cross.','改变任一亲本的 genotype，看看后代有哪些可能。');
   markTerms(tip);feedback.append(tip);
  }
 }
 a.onchange=b.onchange=()=>{state.parents=[a.value,b.value];state.picked=null;state.trace=null;draw()};
 next.onclick=()=>{
  if(state.stage===1)reset();else{state.stage=1;state.picked=null;state.trace=null}
  draw();
  options.firstElementChild.focus({preventScroll:true});
  const cutoff=document.querySelector('header').offsetHeight+(shortScreen.matches?46:0);
  if(field('experiment').getBoundingClientRect().top<cutoff)shell.scrollIntoView({block:'start'});
 };
 draw();
});

// app/reader.js
cardRenderers.set('figure',(root,card,state)=>BioFigures.mount(root,card.content.model,zh,state));
cardRenderers.set('sequence',drawSequence);
cardRenderers.set('animation',drawSequence);
function quoteMarkup({en,zh:cn,ref,guide}){
 return `<div class="quoted">
  <div class="between"><small>Original text</small>${sourceButton(ref)}</div>
  <blockquote lang="en">${esc(en)}</blockquote>
  <details ${zh?'open':''}><summary>Translation</summary><p lang="zh-CN">${esc(cn)}</p></details>
  ${guide?`<details><summary>Reading guide</summary><p lang="zh-CN">${esc(guide)}</p></details>`:''}
 </div>`;
}
function stillMarkup(id,step,index){
 const route=data.narrative[id],lab=lessons[id].lab;
 const i=route.available.length?route.available.indexOf(step):step;
 const frame=BookArt.getFrames(id)[i](),svg=diagramFrom(frame.svg);
 for(const node of svg.querySelectorAll('[data-dock]')){
  if(lab==='nicheOverlap')node.querySelector('rect')?.remove();else node.remove();
 }
 for(const item of svg.querySelectorAll('[data-a],[tabindex],.svg-act,[role=button],[data-piece],[data-dock]')){
  for(const attr of ['data-a','data-v','data-piece','data-dock','aria-label','tabindex','role'])item.removeAttribute(attr);
  item.classList.remove('svg-act');
 }
 // Local identifiers keep gradients and arrowheads independent of the moving figure.
 let markup=svg.outerHTML;
 for(const el of svg.querySelectorAll('[id]')){
  const uid='still-'+index+'-'+el.id;
  markup=markup.replaceAll('id="'+el.id+'"','id="'+uid+'"').replaceAll('#'+el.id+')','#'+uid+')').replaceAll('href="#'+el.id+'"','href="#'+uid+'"');
 }
 const caption=zh&&data.captions[lab+':'+step+':title']||frame.title;
 return `<figure class="still notesFigure">${markup}<figcaption>${esc(caption)}</figcaption></figure>`;
}
function extraReading(l){
 return `<div class="prose reasoning" lang="zh-CN"><h2>${esc(l.concept[0])}</h2><p>${esc(l.concept[1])}</p>
 ${l.pairs.map(([k,v])=>`<h3>${esc(k)}</h3><p>${esc(v)}</p>`).join('')}
 <h3>${esc(l.chain[0])}</h3><ol>${l.chain[1].map(x=>'<li>'+esc(x)+'</li>').join('')}</ol><p>${esc(l.chain[2])}</p></div>`;
}
function drawBlock(l,index){
 const b=l.blocks[index],title=choose(b.heading,b.title);
 const links=data.links[l.id]?.[index]||[];
 return `<section class="prose sectionText" data-block="${index}">
 <h2>${esc(title)}</h2>${choose(b.english,b.text).split('//').map(s=>'<p>'+esc(s)+'</p>').join('')}
 ${b.ref?sourceButton(b.ref):links.map(([title,url])=>`<a class="source" target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(title)} ↗</a>`).join(' ')}</section>`;
}
function illustration(template){
 return `<section class="prose sectionText geneSample">${$(template).innerHTML}
 <h2>${choose('From flower color to seed color','从花色换到种子的颜色')}</h2>
 <p>${choose('Try the same reasoning with a different gene. For seed color, Y gives yellow seeds and is dominant to y, which gives green seeds in yy plants. The two bands mark the locus, the address of the gene on each homologous chromosome.','换一个 gene 来检验同一套推理。种子颜色用 Y 和 y 表示，Y 对 y 显性。YY 和 Yy 都是黄色，只有 yy 是绿色。图中两条色带标出 locus，也就是这个 gene 在一对 homologous chromosomes 上的位置。')}</p>
 <p>${choose('A Yy plant makes two kinds of gametes. Start with two Yy parents in the seed color model below, then change one parent and predict the new probability.','一株 Yy 植株能产生两种 gametes。稍后在种子颜色模型里先试两个 Yy 亲本，再改动一个，预测概率会怎么变。')}</p></section>`;
}
function renderLesson(id){
 const t=topics[id],l=lessons[id],content=$('courseBody');
 stopPlayback();content.lang=lessonLang();content.dataset.lesson=content.dataset.ref=id;
 const nodeHTML=(node,index)=>{
  if(node.block!=null)return drawBlock(l,node.block);
  if(node.still!=null)return stillMarkup(id,node.still,index);
  if(node.quote!=null)return quoteMarkup(t.quotes[node.quote]);
  if(node.template)return illustration(node.template);
  return `<div ${['sequence','animation'].includes(node.card.content.kind)?'id="sceneHere"':''} data-card-slot="${index}"></div>`;
 };
 const terms=[...new Set([...l.terms,...(l.basics||[])])];
 content.innerHTML=`<section class="goals"><h2>${$('goalIcon').innerHTML} Learning goals</h2>
 <ul>${t.goals.map(g=>'<li>'+esc(tr(g))+'</li>').join('')}</ul></section>
 ${t.story.map(nodeHTML).join('')}
 ${zh?extraReading(l):'<details class="reasonHelp"><summary>Step-by-step explanation in Chinese</summary>'+extraReading(l)+'</details>'}
 <h3>Key terms</h3><p class="keyList">${terms.map(w=>`<button class="gloss" data-key="${esc(low(w))}" aria-expanded="false" aria-controls="termPop">${esc(w)}</button>`).join('')}</p>`;
 if($('geneTitle')){
  $('geneTitle').textContent=choose('Two alleles at the same locus','同一个 locus 上的两个 alleles');
  $('geneDesc').textContent=choose('Homologous chromosomes carry Y and y at matching positions.','两条 homologous chromosomes 在对应位置分别携带 Y 和 y。');
  $('locusLabel').textContent=choose('Same locus','同一 locus');
  content.querySelector('.geneFigure figcaption').textContent=choose('One gene, two versions. The colored bands mark the same position on each chromosome.','同一个 locus 上的两个 alleles 分别是 Y 和 y。');
 }
 markTerms(content);
 for(const slot of content.querySelectorAll('[data-card-slot]'))mountCard(slot,t.story[+slot.dataset.cardSlot].card);
 const next=topicIds[topicIds.indexOf(id)+1];
 $('moreReading').innerHTML=`<div class="readingLinks">
 <a class="link" href="#practice/${id}">${ico('note')} Practice · ${testItems(id).length}</a>
 <button class="link" id="lessonWords">${ico('book')} Learn terms</button>
 ${l.ap.map(k=>`<a class="link" href="#ap/${k}">AP ${k} ${ico('arrow')}</a>`).join('')}</div>
 <details><summary>Sources</summary><div class="sourceList">${l.refs.map(sourceButton).join('')}</div></details>
 <details id="myNotes"><summary>My notes</summary><textarea aria-label="Lesson notes" placeholder="Write a note for this lesson…" maxlength="12000" rows="5">${esc(profile.notes[id]||'')}</textarea></details>
 <div class="between chapterEnd"><button class="link" id="complete"></button>
 <a class="primary" href="${next?'#lesson/'+next:'#catalog'}">${next?'Next lesson':'Catalog'} ${ico('arrow')}</a></div>`;

 $('myNotes').querySelector('textarea').oninput=e=>{profile.notes[id]=e.target.value;saveStudy()};
 $('lessonWords').onclick=()=>{launch={mode:'learn',lesson:id};location.hash='vocabulary'};
 const status=()=>{
  $('complete').innerHTML=ico(profile.completed[id]?'known':'tick')+(profile.completed[id]?'Completed':'Mark complete');
  $('complete').setAttribute('aria-pressed',!!profile.completed[id]);
 };
 $('complete').onclick=()=>{
  profile.completed[id]=!profile.completed[id];status();saveStudy();updateCatalog();
 };status();
}
function readingAnchors(){
 return [...$('selectedCourse').querySelectorAll('.lessonHead,.goals,.sectionText,.still,.quoted,.lessonCard,.reasoning,.keyList,#moreReading,.chapterEnd')].filter(el=>el.getClientRects().length);
}
function bookmark(){
 const nodes=readingAnchors(),limit=document.querySelector('header').offsetHeight+(shortScreen.matches?48:0);
 let index=nodes.findIndex(el=>el.getBoundingClientRect().bottom>limit);
 if(index<0)index=nodes.length-1;
 return {index,offset:nodes[index]?.getBoundingClientRect().top||0};
}
function restoreReading(pos){
 if(!pos)return;
 const nodes=readingAnchors(),el=nodes[Math.min(nodes.length-1,pos.index)];
 if(el)window.scrollBy({top:el.getBoundingClientRect().top-pos.offset,behavior:'instant'});
}
let readingTimer;
function captureReading(){
 const id=currentLesson;if(!id||catalog.hidden||location.hash!=='#lesson/'+id)return;
 const mark=bookmark();profile.position[id]=mark;
 const distance=Math.max(1,document.documentElement.scrollHeight-innerHeight);
 profile.read[id]=Math.max(profile.read[id]||0,Math.min(99,Math.round(scrollY/distance*100)));
}
window.addEventListener('scroll',()=>{
 if(!currentLesson)return;
 captureReading();clearTimeout(readingTimer);readingTimer=setTimeout(saveStudy,500);
},{passive:true});
function updateCatalog(){
 for(const link of document.querySelectorAll('.lessonRow')){
  const id=link.hash.slice(8),last=profile.last===id;
  link.querySelector('.resumeLabel')?.remove();link.classList.toggle('resume',last);
  if(last||profile.completed[id])link.insertAdjacentHTML('beforeend',`<span class="resumeLabel" lang="en">${profile.completed[id]?'Completed':'Continue'}</span>`);
 }
}

// app/home.js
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

// app/routes.js
const shortScreen = matchMedia('(max-width:740px)');
let activeIndex=-1, currentLesson='', savedPosition=null;
const catalog=$('catalogView');
const blocks=[], unitButtons=[], outlines=[], lessonLinks=new Map();

// Expand inline without changing the current lesson or collapsing other units.
function setOpen(section,open,animate=false){
 const list=section.lastElementChild;
 const button=section.querySelector('button');
 button.setAttribute('aria-expanded',String(open));
 list.hidden=!open;
 list.classList.toggle('unfold',animate && open);
}
function chapterName(ch){
 const c=data.chapters[ch];
 return 'Chapter '+ch+' · '+choose(c.en,c.zh);
}
function buildUnit(i,compact){
 const [name,topics]=units[i], n=i+1;
 const section=document.createElement('section');
 section.className=compact?'outlineUnit':'unitBlock';
 const listId=(compact?'outline-':'lessons-')+n;
 const heading='<button aria-controls="'+listId+'" aria-expanded="true"><span>Unit '+n+'</span>'+name+'</button>';
 section.innerHTML=compact
  ? '<h2 class="smallUnit">'+heading+'</h2>'
  : '<div class="unitHead"><h2 class="unitName">'+heading+'</h2></div>';
 const list=document.createElement('div');
 list.id=listId;
 topics.forEach((title,j)=>{
  const id=data.unitIds[i][j],ch=lessons[id].chapter,link=document.createElement('a');
  if(j===0||lessons[data.unitIds[i][j-1]].chapter!==ch){
   const tag=document.createElement('h3');tag.className='chapterTag';tag.dataset.chapter=ch;
   tag.textContent=chapterName(ch);list.append(tag);
  }
  link.href='#lesson/'+id;
  link.className=compact?'topicBtn':'lessonRow';
  link.innerHTML=compact?'<span>'+id+'</span>'+title
   :'<span class="no">'+id+'</span><strong>'+title+'</strong>';
  if(!compact && link.hash===document.querySelector('#dashboard .lesson .primary').hash){
   link.classList.add('resume');
   link.insertAdjacentHTML('beforeend','<span class="resumeLabel" lang="en">Continue</span>');
  }
  if(compact){
   lessonLinks.set(id,link);
   link.onclick=collapseRail;
  }
  list.append(link);
 });
 section.append(list);
 section.querySelector('button').onclick=()=>{
  setOpen(section,list.hidden,true);
  if(!compact)followScroll();
 };
 return section;
}
units.forEach(([name],i)=>{
 const button=document.createElement('button');
 button.className='unitBtn';
 button.setAttribute('aria-label','Unit '+(i+1)+' '+name);
 button.innerHTML='<span>Unit '+(i+1)+'</span>';
 button.onclick=()=>currentLesson?locateUnit(i):jumpToUnit(i);
 $('unitLinks').append(button);
 unitButtons.push(button);
 blocks.push(buildUnit(i,false));
 outlines.push(buildUnit(i,true));
});
$('unitOverview').append(...blocks);
$('topicLinks').append(...outlines);
function collapseRail(){
 $('mobileMenu').setAttribute('aria-expanded','false');
}
$('mobileMenu').onclick=()=>{
 const menu=$('mobileMenu'), open=menu.getAttribute('aria-expanded')!=='true';
 menu.setAttribute('aria-expanded',String(open));
 if(open && currentLesson) locateUnit(activeIndex);
};
document.addEventListener('keydown',event=>{if(event.key==='Escape') collapseRail()});
document.addEventListener('click',event=>{if(!$('rail').contains(event.target)) collapseRail()});
function highlightUnit(i){
 if(i===activeIndex) return;
 activeIndex=i;
 unitButtons.forEach((b,j)=>{
  if(j===i)b.setAttribute('aria-current','location');
  else b.removeAttribute('aria-current');
  if(currentLesson)b.title=b.getAttribute('aria-label');
  else b.removeAttribute('title');
 });
 if(!currentLesson)$('mobileLabel').textContent='Unit '+(i+1)+' · '+choose(units,unitsCN)[i][0];
 const rail=$('unitsNav'),btn=unitButtons[i];
 if(!shortScreen.matches){
  const b=btn.getBoundingClientRect(),r=rail.getBoundingClientRect();
  if(b.top<r.top || b.bottom>r.bottom) rail.scrollTop+=b.top-r.top-r.height/2;
 }
}
function jumpToUnit(i){
 collapseRail();
 setOpen(blocks[i],true);
 blocks[i].scrollIntoView({block:'start',behavior:'instant'});
 highlightUnit(i);
}
function followScroll(){
 if(catalog.hidden || currentLesson) return;
 const limit=document.querySelector('header').offsetHeight+(shortScreen.matches?125:115);
 let index=0;
 for(const [i,block] of blocks.entries()){
  if(block.getBoundingClientRect().top>limit)break;
  index=i;
 }
 highlightUnit(index);
}
window.addEventListener('scroll',followScroll,{passive:true});
window.addEventListener('resize',followScroll);
function enter(el){
 el.classList.remove('enter');
 void el.offsetWidth;
 el.classList.add('enter');
}

// Dots jump through the outline. The active dot tracks the open lesson.
function locateUnit(i){
 const rail=$('topicsNav');
 const unit=outlines[i];
 setOpen(unit,true);
 if(!rail.clientHeight)return;
 rail.scrollTop+=unit.getBoundingClientRect().top-rail.getBoundingClientRect().top-(i===0?72:46);
 if(activeIndex===i)revealLesson(true);
}
function revealLesson(opening=false){
 const rail=$('topicsNav'),link=lessonLinks.get(currentLesson);
 if(!link || !rail.clientHeight)return;
 const box=rail.getBoundingClientRect(),target=link.getBoundingClientRect();
 if(opening&&target.bottom>box.bottom){
  const tag=rail.querySelector('[data-chapter="'+lessons[currentLesson].chapter+'"]');
  const start=tag.getBoundingClientRect().top;
  const offset=target.bottom-start<box.height-85?start-50:target.top-box.height/2;
  rail.scrollTop+=offset-box.top;return;
 }
 if(target.bottom>box.bottom)rail.scrollTop+=target.bottom-box.bottom+16;
 if(target.top<box.top+38)rail.scrollTop+=target.top-box.top-48;
}
function showLesson(id){
 const i=lessons[id].unit-1,j=data.unitIds[i].indexOf(id),topics=choose(units,unitsCN)[i][1];
 const first=!currentLesson;
 if(first && activeIndex>=0){
  savedPosition={unit:i,offset:blocks[i].getBoundingClientRect().top,side:$('unitsNav').scrollTop};
 }
 lessonLinks.get(currentLesson)?.removeAttribute('aria-current');
 currentLesson=id;
 catalog.classList.add('reading');
 $('unitOverview').hidden=true;
 $('topicsNav').hidden=$('selectedCourse').hidden=false;
 $('mobileLabel').textContent=id+' · '+topics[j];
 if(first){activeIndex=-1;$('unitsNav').scrollTop=0;}
 highlightUnit(i);
 outlines.forEach((unit,k)=>unit.classList.toggle('current',k===i));
 setOpen(outlines[i],true);
 lessonLinks.get(id).setAttribute('aria-current','page');
 $('lessonTitle').innerHTML='<span>'+id+'</span>'+topics[j];

 document.title=id+' '+topics[j]+' · BioAtlas';
 window.scrollTo({top:0,behavior:'instant'});
 if(first)locateUnit(i);
 else revealLesson();
 enter($('selectedCourse'));
 profile.last=id;
 renderLesson(id);
 updateCatalog();
 $('lessonTitle').focus({preventScroll:true});
 if(pendingWord)focusWord();else restoreReading(profile.position[id]);
 saveStudy();
}
$('unitsNav').addEventListener('transitionend',e=>{
 if(e.propertyName==='width' && currentLesson)revealLesson();
});
function showOverview(){
 const previous=currentLesson;
 currentLesson='';
 activeIndex=-1;
 catalog.classList.remove('reading');
 $('unitOverview').hidden=false;
 $('topicsNav').hidden=$('selectedCourse').hidden=true;
 document.title='Catalog · BioAtlas';
 const i=previous?lessons[previous].unit-1:0;
 const position=savedPosition;
 savedPosition=null;
 if(previous && position?.unit===i){
  window.scrollBy({top:blocks[i].getBoundingClientRect().top-position.offset,behavior:'instant'});
  $('unitsNav').scrollTop=position.side;
 }else if(previous){
  setOpen(blocks[i],true);$('unitOverview').querySelector('[href="#lesson/'+previous+'"]').scrollIntoView({block:'center',behavior:'instant'});
 }else jumpToUnit(i);
 followScroll();
 if(previous){
  const link=$('unitOverview').querySelector('[href="#lesson/'+previous+'"]');
  link?.focus({preventScroll:true});
  enter($('unitOverview'));
 }
}
if('scrollRestoration' in history) history.scrollRestoration='manual';
function route(){
 stopPlayback();
 if(currentLesson){
  clearTimeout(readingTimer);saveStudy();
 }
 tick();
 if(material.open)material.close();
 if($('transfer').open)$('transfer').close();
 hideTerm();
 catalog.classList.remove('focusMode');
 $('toggleOutline').setAttribute('aria-expanded','true');
 $('toggleOutline').title='Hide outline';
 const hash=location.hash;
 const id=hash.slice(8),lesson=hash.startsWith('#lesson/')&&topicIds.includes(id);
 const inCatalog=hash==='#catalog'||lesson;
 collapseRail();
 if(detail.open)detail.close();
 const inHub=hubIs('vocabulary')||hubIs('mistakes');
 const inExam=hash==='#ap'||hash.startsWith('#ap/');
 const inPractice=inExam||hash==='#practice'||hash.startsWith('#practice/');
 practice.hidden=!inPractice;
 hubEl.hidden=!inHub;
 retry=null;
 document.querySelectorAll('[data-panel]').forEach(btn=>{
  if(hubIs(btn.dataset.panel.toLowerCase()))btn.setAttribute('aria-current','page');
  else btn.removeAttribute('aria-current');
 });
 const wasHidden=catalog.hidden;
 $('dashboard').hidden=inCatalog||inHub||inPractice;
 document.body.classList.toggle('browsing',inCatalog||inHub||inPractice);
 catalog.hidden=!inCatalog;
 if(inCatalog){
  $('catalogTab').setAttribute('aria-current','page');
  if(wasHidden){activeIndex=-1;currentLesson='';savedPosition=null;}
  if(lesson)showLesson(id);else showOverview();
 }else{
  $('catalogTab').removeAttribute('aria-current');
  currentLesson='';
  if(inExam){document.title='AP review · BioAtlas';showExam();return}
  if(inPractice){
   document.title='Practice · BioAtlas';showPractice();window.scrollTo({top:0,behavior:'instant'});return;
  }
  if(inHub){
   document.title=(hubIs('vocabulary')?'Vocabulary':'Mistakes')+' · BioAtlas';
   if(openShortcut())return;
   showHub();
   window.scrollTo({top:0,behavior:'instant'});return;
  }
  renderContinue();renderStats();showReview();
  document.title='BioAtlas · AP Biology';
  const target=hash==='#stats'?$('stats'):hash==='#review'?$('prompt'):null;
  if(target)target.scrollIntoView({block:'center',behavior:'instant'});
  else window.scrollTo({top:0,behavior:'instant'});
 }
}
$('catalogTab').onclick=()=>{if(location.hash==='#catalog')jumpToUnit(0);else location.hash='catalog'};
$('toggleOutline').onclick=()=>{
 const hidden=catalog.classList.toggle('focusMode');
 $('toggleOutline').setAttribute('aria-expanded',String(!hidden));
 $('toggleOutline').title=hidden?'Show outline':'Hide outline';
 if(!hidden)revealLesson();
};
function updateTitles(oldTop){
 const data=choose(units,unitsCN);
 for(const [i,[name,titles]] of data.entries()){
  const label='Unit '+(i+1)+' '+name;
  unitButtons[i].setAttribute('aria-label',label);
  if(currentLesson)unitButtons[i].title=label;
  for(const section of [blocks[i],outlines[i]]){
   section.lang=lessonLang();
   section.querySelector('button').lastChild.textContent=name;
   section.querySelectorAll('.chapterTag').forEach(tag=>tag.textContent=chapterName(tag.dataset.chapter));
   [...section.querySelectorAll('a')].forEach((link,j)=>{(link.querySelector('strong')||link.lastChild).textContent=titles[j]});
  }
 }
 if(currentLesson){
  const u=lessons[currentLesson].unit,title=topicName(currentLesson);
  $('lessonTitle').lang=lessonLang();
  $('lessonTitle').lastChild.textContent=title;
  $('mobileLabel').textContent=currentLesson+' · '+title;
  document.title=currentLesson+' '+title+' · BioAtlas';
  if(oldTop!=null)$('topicsNav').scrollTop+=outlines[u-1].getBoundingClientRect().top-oldTop;
  revealLesson();
 }else if(activeIndex>=0)$('mobileLabel').textContent='Unit '+(activeIndex+1)+' · '+data[activeIndex][0];
}
