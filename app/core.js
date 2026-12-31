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
