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
