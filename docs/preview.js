// Original public examples. Preview answers have no connection to personal records.
(() => {
  const el = id => document.getElementById(id);
  const terms = [
    ["allele", "One version of a gene at a particular position on a chromosome.", "等位基因。同一个基因可以有不同版本。豌豆从亲本各得到一个决定种子形状的 allele。"],
    ["genotype", "The combination of alleles an organism carries at one or more genetic sites.", "基因型。观察某个基因时，两个亲本传来的版本可以相同，也可以不同。Rr 就是一种 genotype。"],
    ["phenotype", "An observable or measurable trait shaped by genes and the environment.", "表型。植株的高度、花的颜色都属于能观察或测量的特征。相同基因型的植株也可能因光照不同而长得不同。"],
    ["osmosis", "Net movement of water across a selectively permeable membrane from higher to lower water potential.", "渗透。膜允许水通过，水会向两个方向运动。总体上，水从水势较高的一侧流向水势较低的一侧。"],
    ["enzyme", "A biological catalyst that speeds up a reaction by lowering its activation energy.", "酶。反应启动需要越过能量门槛，enzyme 能降低这道门槛，反应结束后还能再次发挥作用。"],
    ["stoma", "A pore in a plant’s epidermis whose opening is regulated by guard cells.", "气孔。两个保卫细胞调节这个小孔的开合，影响二氧化碳进入叶片和水分散失。"]
  ];
  const questions = [
    ["Mendelian genetics", "In peas, round seeds (R) are dominant to wrinkled seeds (r). A round-seeded plant crossed with an rr plant produces 51 round and 49 wrinkled seeds. Which conclusion best fits these data?",
     ["The round parent is RR.", "The round parent is Rr.", "The round parent is rr.", "Round seeds require two R alleles."], 1,
     "Every offspring receives r from the rr parent. A wrinkled offspring must have received a second r. The round parent also has an R, so it is Rr. Equal chances of passing R or r predict the observed ratio."],
    ["Water movement", "Equal potato strips gain 4% in mass in 0.1 M sucrose and lose 6% in 0.3 M sucrose. The cells remain intact. Which follow-up would best estimate the concentration at which the strips show no net mass change?",
     ["Repeat only the 0.3 M condition.", "Remove the membranes before weighing.", "Test several concentrations between 0.1 M and 0.3 M.", "Change the temperature of each solution."], 2,
     "The positive and negative changes bracket a zero crossing. Test intermediate concentrations with replicates, keeping strip size, time and temperature constant. Water still moves both ways at the zero crossing."],
    ["Energy in ecosystems", "In a sealed, illuminated pond chamber, dissolved oxygen rises during the day and falls after dark. Temperature stays constant. What is the best explanation?",
     ["During the day, photosynthesis releases oxygen faster than respiration consumes it.", "The organisms respire only in darkness.", "Photosynthesis consumes oxygen after dark.", "The light causes all respiration to stop."], 0,
     "Oxygen concentration records the net balance. Respiration continues throughout the day. During daylight, oxygen released by photosynthesis can exceed oxygen used in respiration. In darkness, oxygen production stops while consumption continues."],
    ["Experimental design", "An enzyme produces 18 units of product per minute at pH 7 and 3 units per minute at pH 4. Which comparison would best distinguish a reversible pH effect from permanent loss of enzyme activity?",
     ["Double the enzyme amount at pH 4.", "Test an unrelated enzyme at pH 7.", "Measure the pH 4 mixture for twice as long.", "Return an exposed sample to pH 7 and compare it with an untreated sample at pH 7."], 3,
     "Measure both samples under identical conditions using fresh substrate. Recovery of the original rate supports a reversible effect. A persistent reduction after returning to pH 7 supports lasting loss of activity."]
  ];
  let ti = Math.floor(Math.random()*terms.length), qi = 0;
  function word(show = false) {
    const [term, definition, meaning] = terms[ti];
    el("sampleWord").textContent = term;
    el("sampleWord").setAttribute("aria-expanded",String(show));
    el("definition").textContent = definition;
    el("termMeaning").hidden = !show;
    el("termMeaning").textContent = meaning;
    el("sampleDefine").firstChild.textContent = show ? "Hide meaning " : "Show meaning ";
  }
  function question() {
    const [topic,prompt,choices,answer,why] = questions[qi];
    el("reviewTopic").textContent = topic;
    el("prompt").textContent = prompt;
    el("options").replaceChildren();
    el("explain").replaceChildren();
    choices.forEach((choice,index)=>{
      const button = document.createElement("button"), letter = document.createElement("b");
      button.className = "option";
      letter.textContent = "ABCD"[index];
      button.append(letter,choice);
      button.onclick = ()=>{
        const correct = index === answer;
        Array.from(el("options").children).forEach((b,i)=>{
          b.disabled = true;
          if (i===answer || i===index) {
            b.classList.add(i===answer?"good":"bad");
            b.setAttribute("aria-label",b.textContent + (i===answer?" · Correct answer":" · Your answer, incorrect"));
          }
        });
        const result=document.createElement("strong");
        result.textContent=correct ? "Correct" : "Incorrect · The answer is " + "ABCD"[answer];
        if(!correct) result.className="retry";
        el("explain").append(result,why);
      };
      el("options").append(button);
    });
  }
  el("sampleSwap").onclick = ()=>{ti=(ti+1+Math.floor(Math.random()*(terms.length-1)))%terms.length;word()};
  el("sampleDefine").onclick = el("sampleWord").onclick = ()=>word(el("termMeaning").hidden);
  el("another").onclick = ()=>{qi=(qi+1)%questions.length;question();el("prompt").scrollIntoView({block:"center"})};
  el("sampleNext").onclick = ()=>{qi=(qi+1+Math.floor(Math.random()*(questions.length-1)))%questions.length;question()};
  word();
  question();
})();
