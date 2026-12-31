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
