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
