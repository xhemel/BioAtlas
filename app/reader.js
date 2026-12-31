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
