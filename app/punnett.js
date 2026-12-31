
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
