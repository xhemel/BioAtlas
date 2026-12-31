'use strict';
;
const CARD_FRAME="\u003c!doctype html>\u003chtml lang=\"en\">\u003chead>\n\u003cmeta charset=\"utf-8\">\n\u003cmeta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'\">\n\u003cmeta name=\"referrer\" content=\"no-referrer\">\n\u003cmeta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n\u003cstyle>\n*{box-sizing:border-box}body{margin:0;font:16px/1.5 -apple-system,BlinkMacSystemFont,\"Segoe UI\",sans-serif;color:#233d30;overflow-wrap:anywhere}\n#root{display:flow-root;padding:4px;max-width:100%}\nbutton,select,input{font:inherit;color:inherit}button{cursor:pointer}button:disabled{cursor:default}\n:focus-visible{outline:3px solid #d59738;outline-offset:2px}\nimg,svg,canvas{max-width:100%}[hidden]{display:none!important}\n\u003c/style>\u003c/head>\n\u003cbody>\u003cdiv id=\"root\">\u003c/div>\n\u003cscript>\n'use strict';\naddEventListener('message',function initialize(e){\n if(e.source!==parent||e.data?.format!=='learn-card/1'||e.ports.length!==1)return;\n removeEventListener('message',initialize);\n const port=e.ports[0],input=e.data,root=document.getElementById('root');\n const send=(kind,detail)=>port.postMessage({kind,detail});\n const pending=new Map();\n let step=input.position||0,listener,serial=0;\n const api=Object.freeze({\n  version:1,root,language:input.language,params:input.params,assets:input.assets,state:input.state,\n  get position(){return step},\n  onFrame(fn){listener=fn;fn(step)},\n  seek(index){send(\"seek\",index)},\n  caption(title,body){send('caption',{title,body})},\n  status(label){send('status',String(label))},\n  save(value){send('save',value)},\n  capabilities:Object.freeze(input.capabilities),\n  terms:Object.freeze(input.terms),\n  lookup(id,element){\n   if(!Object.hasOwn(input.terms,id))return;\n   const {left,top,width,height}=element.getBoundingClientRect();\n   send('lookup',{id,left,top,width,height});\n  },\n  questions:Object.freeze(input.items),\n  submit(id,selection){\n   if(!Object.hasOwn(input.items,id))return Promise.reject(Error('Question unavailable'));\n   const token=++serial;\n   return new Promise((resolve,reject)=>{\n    pending.set(token,{resolve,reject});\n    send('submit',{id,selection,token});\n   });\n  }\n });\n port.onmessage=({data})=>{\n  if(data.kind==='frame'){step=data.detail;listener?.(step)}\n  if(data.kind==='result'){\n   const r=data.detail,request=pending.get(r.token);pending.delete(r.token);\n   if(request)r.failed?request.reject(Error('Invalid response')):request.resolve(r);\n  }\n };\n document.documentElement.lang=input.language==='zh'?'zh-CN':'en';\n const css=document.createElement('style');\n css.textContent=input.style;document.head.append(css);\n const size=()=>send('resize',Math.ceil(root.getBoundingClientRect().height)+2);\n new ResizeObserver(size).observe(root);\n addEventListener('error',()=>send('error'));\n addEventListener('unhandledrejection',()=>send('error'));\n Object.defineProperty(window,'LearnCard',{value:api});\n const script=document.createElement('script');\n script.textContent='(function(api){\\n\"use strict\";\\n'+input.code+'\\n})(window.LearnCard);';\n document.body.append(script);\n size();send('ready');\n});\n\u003c/script>\u003c/body>\u003c/html>\n";
;
// The host loads its resource adapter before this script.
;
const $ = (id) => document.getElementById(id);
const pick = (pool, previous) => {
  const choices = pool.filter((item) => item !== previous);
  return choices[Math.floor(Math.random() * choices.length)] ?? previous;
};
const hubEl = $('studyHub'),
  detail = $('termDetail');
const escapeCardText = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
let noticeTimer;
function notice(s) {
  $('studyNotice').textContent = s;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($('studyNotice').textContent = ''), 1700);
}
const ico = (name) => `<svg class="icon" aria-hidden="true"><use href="#${name}"/></svg>`;
const sprout = '<svg class="sprout" aria-hidden="true" viewBox="0 0 230 180"><use href="#sprout"/></svg>';
function showChoiceMarks(group) {
  group.querySelectorAll('button.good,button.bad,button.correct,button.wrong').forEach((button) => {
    const ok = button.matches('.good,.correct');
    const label = Array.from(button.childNodes, (node) => node.textContent.trim())
      .filter(Boolean)
      .join(' ');
    button.insertAdjacentHTML('beforeend', ico(ok ? 'tick' : 'close'));
    button.setAttribute('aria-label', label + (ok ? ' · Correct answer' : ' · Your answer, incorrect'));
  });
}
function resultText(ok) {
  return `<div class="cardResult ${ok ? '' : 'missed'}">${ico(ok ? 'known' : 'close')}${ok ? 'Correct' : 'Incorrect' + (enabled.mistakes ? '<span>Saved to Mistakes</span>' : '') + ''}</div>`;
}
const data = JSON.parse($('course-data').textContent);
$('course-data').remove();

;
// One read-only subject. No transport, filename, chapter number or position acts as an identity.
const platform = data.platform,
  enabled = platform.modules,
  subject = platform.subject || platform.name;
const distribution = platform.distribution || {},
  backupFormat = distribution.backup || platform.id + '-backup';
const syncPrefix = distribution.header || 'X-Learn',
  examTitle = platform.exams?.title || 'Exam review';
const esc = escapeCardText,
  low = (s) => s.toLowerCase();
const choose = (en, cn) => (zh && cn != null ? cn : en);
const lessonLang = () => choose('en', 'zh-CN');
const tr = (pair) => choose(...pair);
const localeText = (value, lang) => (typeof value === 'string' ? value : (value?.[lang] ?? value?.en ?? ''));
const localized = (value) => localeText(value, zh ? 'zh' : 'en');
const pairOf = (value) => ['en', 'zh'].map((lang) => localeText(value, lang));
const scratch = document.createElement('template');
function plain(markup) {
  scratch.innerHTML = markup || '';
  return scratch.content.textContent.trim();
}
const lessons = data.lessons || {},
  topics = lessons,
  terms = data.terms || [];
const numberOf = (id) => lessons[id]?.number || id;
const unitIds = (data.units || []).map((unit) => unit.items);
data.unitIds = unitIds;
const topicIds = unitIds.flat(),
  byLesson = new Map(),
  byTopic = new Map();
function unitLabels(code) {
  return (data.units || []).map((u) => [
    localeText(u.title, code),
    u.items.map((id) => localeText(lessons[id].title, code)),
  ]);
}
const units = unitLabels('en'),
  unitsCN = unitLabels('zh');
function topicName(id) {
  return localized(lessons[id]?.title);
}
function topicLink(id) {
  return enabled.lessons && lessons[id]
    ? `<a class="link" href="#lesson/${id}">Lesson ${esc(numberOf(id))} ${ico('arrow')}</a>`
    : '';
}
for (const id of topicIds) {
  const lesson = lessons[id],
    en = lesson.document.en,
    cn = lesson.document.zh || en;
  byLesson.set(id, [id]);
  byTopic.set(id, new Set([id]));
  lesson.lessons = [id];
  lesson.goals = [];
  lesson.paragraphs = [];
  lesson.quotes = [];
  lesson.heading = pairOf(lesson.prompt);
  for (const [i, node] of en.entries()) {
    if (node.kind === 'goals') {
      const items = (html) => {
        scratch.innerHTML = html;
        return [...scratch.content.querySelectorAll('li')].map((li) => li.textContent);
      };
      const first = items(node.html),
        other = items(cn[i].html);
      first.forEach((s, j) => lesson.goals.push([s, other[j] || s]));
    } else if (node.kind === 'quote') {
      lesson.quotes.push({ en: plain(node.html), zh: plain(cn[i].html) });
    } else if (node.kind === 'section') {
      lesson.paragraphs.push([plain(node.html), plain(cn[i].html)]);
    }
  }
}
const termById = new Map(terms.map((t) => [t.id, t]));
for (const term of terms) {
  term.lesson = term.lessons?.[0] || '';
  term.usage = term.examples[0];
  term.usage.zh ??= term.usage.translation || '';
  term.usage.spans ??= [];
  term.desc = localeText(term.definition, 'zh');
  term.aliases = [...new Set([...term.aliases, ...(term.forms || [])])];
}
const bank = new Map(
  Object.entries(data.questions || {}).map(([id, q]) => {
    const passage = data.passages?.[q.passage] || {};
    const item = {
      ...passage,
      ...q,
      id,
      q: q.prompt,
      lesson: q.lessons?.[0] || '',
      type: q.type === 'ap' ? 'mcq' : q.type,
    };
    if (item.labels)
      item.pairs = item.labels.map((label, i) => [label, item.slots?.[i] || 'Position ' + (i + 1)]);
    return [id, item];
  })
);
const activeQuestions = [...bank.keys()].filter((k) => bank.get(k).scope !== 'embedded');
const exam = data.exam || {},
  examEntries = new Map(
    [
      ...(exam.topics || []),
      ...(exam.skills || []).map((s) => ({ ...s, id: (exam.skillPrefix || 'skill-') + s.id })),
    ].map((t) => [t.id, t])
  );
const examLabel = exam.prefix || 'Exam';
const shuffleIds = (xs) => {
  const copy = xs.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

;
const reEscape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const allIds = terms.map((_, i) => i),
  wordName = (i) => terms[i].name,
  wordKey = (i) => terms[i].legacyKey || terms[i].id;
const wordIds = new Map(),
  termIndex = new Map(),
  byTerm = new Map();
for (const i of allIds) {
  const term = terms[i];
  termIndex.set(term.id, i);
  byTerm.set(low(term.name), term);
  wordIds.set(low(term.name), i);
}
for (const i of allIds)
  for (const form of terms[i].aliases) {
    if (!byTerm.has(low(form))) byTerm.set(low(form), terms[i]);
    if (!wordIds.has(low(form))) wordIds.set(low(form), i);
  }
for (const i of allIds) wordIds.set(wordKey(i), i);
const lookup = data.lookup || {},
  exactLabels = new Set(lookup.exact || []),
  rulesByForm = new Map();
for (const rule of lookup.rules || []) {
  for (const form of rule.forms) {
    if (!rulesByForm.has(form)) rulesByForm.set(form, []);
    rulesByForm.get(form).push(rule);
  }
}
const vocab = [
  ...new Set(
    [...terms.flatMap((t) => [t.name, ...t.aliases]), ...rulesByForm.keys()].filter(
      (s) => s && (s.length > 1 || lookup.single?.includes(s))
    )
  ),
].sort((a, b) => b.length - a.length);
const termRegex = vocab.length
  ? new RegExp('(?<![A-Za-z0-9])(' + vocab.map(reEscape).join('|') + ')(?![A-Za-z0-9])', 'gi')
  : null;
const lexicon = terms.map((t) => [[t.name, ...t.aliases], t.zh || '', t.desc, t.usage.zh]);
function readTerm(spelling, location, sentence, index = 0) {
  const key = low(spelling),
    term = byTerm.get(key),
    forms = term ? [term.name, ...term.aliases] : [];
  if (
    !forms.includes(spelling) &&
    forms.some(
      (a) =>
        low(a) === key &&
        (term.caseSensitive || exactLabels.has(a) || (a.length <= 4 && /^[A-Z]{2,}$/.test(a)))
    )
  )
    return;
  const rules = rulesByForm.get(key);
  if (!rules) return term;
  const before = low(sentence.slice(Math.max(0, index - 65), index)).trimEnd();
  const after = low(sentence.slice(index + spelling.length, index + spelling.length + 65)).trimStart();
  const sample = before + ' ' + key + ' ' + after;
  for (const rule of rules) {
    if (rule.except?.some((x) => sample.includes(x)) || rule.notChapters?.includes(location?.chapter))
      continue;
    const tests = [];
    if (rule.before) tests.push(rule.before.some((x) => before.endsWith(x)));
    if (rule.after) tests.push(rule.after.some((x) => after.startsWith(x)));
    if (rule.context) tests.push(rule.context.some((x) => sample.includes(x)));
    if (rule.chapters) tests.push(rule.chapters.includes(location?.chapter));
    if (rule.combine === 'all' ? tests.every(Boolean) : tests.some(Boolean)) return termById.get(rule.target);
  }
  return term;
}
function* vocabularyIn(s, location) {
  if (!termRegex) return;
  const source = String(s);
  for (const m of source.matchAll(termRegex)) {
    const t = readTerm(m[0], location, source, m.index);
    if (t) yield { m, t };
  }
}
const topicWords = new Map(),
  wordTopics = new Map();
function topicTerms(id) {
  if (!topicWords.has(id)) {
    const l = lessons[id],
      words = new Set();
    const add = (key) => {
      if (termIndex.has(key)) words.add(termIndex.get(key));
    };
    for (const key of [...l.highlights, ...l.terms]) add(key);
    for (const value of [
      ...l.goals,
      ...l.paragraphs,
      l.heading,
      ...l.quotes.map((q) => [q.en, q.zh]),
    ].flat()) {
      for (const { t } of vocabularyIn(value, l)) add(t.id);
    }
    for (const node of l.document.en) {
      for (const match of (node.html || '').matchAll(/data-term-id="([^"]+)"/g)) add(match[1]);
    }
    topicWords.set(id, [...words]);
  }
  return topicWords.get(id);
}
function preferredTerms() {
  return profile.last ? topicTerms(profile.last) : [];
}
function linkTermButtons(root) {
  for (const b of root.querySelectorAll('[data-term-id]')) {
    const i = termIndex.get(b.dataset.termId);
    if (i != null) b.dataset.key = wordKey(i);
    else b.replaceWith(b.textContent);
  }
}

function markTerms(root) {
  if (!enabled.vocabulary) return;
  linkTermButtons(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT),
    nodes = [];
  while (walker.nextNode())
    if (
      !walker.currentNode.parentElement.closest(
        'button,select,textarea,svg,math,summary,a,script,kbd,code,.goals h2,.entryExample b,.entryMeaning strong,.quoted small,.sourceList'
      )
    )
      nodes.push(walker.currentNode);
  for (const node of nodes) {
    const ref = node.parentElement.closest('[data-ref]')?.dataset.ref || topics[currentLesson]?.lessons[0];
    const frag = document.createDocumentFragment();
    let start = 0;
    for (const { m, t } of vocabularyIn(node.data, lessons[ref])) {
      const b = document.createElement('button');
      b.className = t.basic ? 'gloss basicTerm' : 'gloss';
      b.lang = 'en';
      b.dataset.key = wordKey(termIndex.get(t.id));
      b.setAttribute('aria-controls', 'termPop');
      b.setAttribute('aria-expanded', 'false');
      b.textContent = m[0];
      frag.append(node.data.slice(start, m.index));
      start = m.index + m[0].length;
      const end = node.data.slice(start).match(/^(?:[’']s)?[.,!?。，；：！？、]?/)[0];
      if (end) {
        const cluster = document.createElement('span');
        cluster.className = 'wordEnd';
        cluster.append(b, end);
        frag.append(cluster);
        start += end.length;
      } else frag.append(b);
    }
    if (start) {
      frag.append(node.data.slice(start));
      node.replaceWith(frag);
    }
  }
}

;
// Calendar days avoid 23/25 hour errors at daylight-saving transitions.
// A same-day correction closes a mistake. Only later retrievals advance the ladder.
function localDay(time = Date.now()) {
  const d = new Date(time);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}
function createReviewService(options = {}) {
  const terms = Object.freeze(options.terms || [1, 3, 7, 14, 30]);
  const questions = Object.freeze(options.questions || [1, 3, 7, 14, 30, 60]);
  function advance(previous, correct, intervals, today = localDay()) {
    if (correct && previous?.due > today) return { step: previous.step, due: previous.due };
    const step = correct && previous ? Math.min(intervals.length - 1, previous.step + 1) : 0;
    return { step, due: today + intervals[step] };
  }
  function answer(previous, selection, correct, time = Date.now(), source = 'practice', revision = 1) {
    const day = localDay(time);
    const old = previous || {},
      correcting = old.corrected === false;
    const delayed = !!(
      correct &&
      !correcting &&
      old.due != null &&
      old.due <= day &&
      old.lastAt != null &&
      localDay(old.lastAt) < day
    );
    const next = correct
      ? advance(correcting ? null : old.due != null ? old : null, true, questions, day)
      : { step: 0, due: day };
    const delayedStreak = correct ? (old.delayedStreak || 0) + Number(delayed) : 0;
    const right = (old.right || 0) + Number(correct),
      n = (old.n || 0) + 1,
      misses = n - right;
    const mastery = !correct
      ? 'retry'
      : delayedStreak >= 3
        ? 'mastered'
        : delayedStreak
          ? 'retaining'
          : misses
            ? 'corrected'
            : 'learning';
    const event = { at: time, selection, correct, delayed, source, revision };
    return {
      ...old,
      ...next,
      n,
      right,
      misses,
      lastAt: time,
      lastSelection: selection,
      history: [...(old.history || []), event],
      wrongOptions: correct ? old.wrongOptions || [] : [...(old.wrongOptions || []), selection],
      corrected: correct,
      correctedAt: correct && correcting ? time : correct ? old.correctedAt : null,
      streak: correct ? (old.streak || 0) + 1 : 0,
      delayedStreak,
      mastery,
    };
  }
  function due(scores, allowed, today = localDay()) {
    return allowed
      .filter((key) => scores[key]?.due <= today)
      .sort((a, b) => scores[a].due - scores[b].due || (scores[a].lastAt || 0) - (scores[b].lastAt || 0));
  }
  function isVariant(a, b) {
    return !!a?.id && !!b?.id && a.id !== b.id && (a.variantOf || a.id) === (b.variantOf || b.id);
  }
  // Banks are immutable within an edition. Index each bank only once so
  // opening a long notebook does not scan every question for every row.
  const indexes = new WeakMap();
  function variant(key, questions, scores) {
    const q = questions.get(key);
    if (!q) return null;
    let catalog = indexes.get(questions);
    if (!catalog || catalog.size !== questions.size) {
      const tags = new Map();
      for (const [id, item] of questions) {
        if (item.scope === 'embedded') continue;
        for (const tag of item.concepts) {
          if (!tags.has(tag)) tags.set(tag, []);
          tags.get(tag).push(id);
        }
      }
      catalog = { tags, size: questions.size };
      indexes.set(questions, catalog);
    }
    const candidates = new Set(q.concepts.flatMap((tag) => catalog.tags.get(tag) || []));
    let best = null,
      priority = -1,
      overlap = -1,
      tried = Infinity;
    for (const id of candidates) {
      const v = questions.get(id);
      if (id === key || v.prompt === q.prompt) continue;
      const direct = Number((v.variantOf || id) === (q.variantOf || key));
      const shared =
        v.concepts.filter((k) => q.concepts.includes(k)).length +
        Number(v.concepts[0] === q.concepts[0]) +
        Number(v.lessons?.some((k) => q.lessons?.includes(k))) * 2;
      const n = scores[id]?.n || 0;
      if (
        direct > priority ||
        (direct === priority && (shared > overlap || (shared === overlap && n < tried)))
      ) {
        best = id;
        priority = direct;
        overlap = shared;
        tried = n;
      }
    }
    return best;
  }
  return Object.freeze({ advance, terms, questions, answer, due, isVariant, variant });
}
const reviewService = createReviewService(platform.scheduler);
function dueQuestions() {
  return enabled.questions ? reviewService.due(profile.scores, [...bank.keys()]) : [];
}

;
// Schema 3 is additive. A transport envelope may have a different version.
const STATE_VERSION = 3;
const studyKey = platform.storageKey || platform.id + '.study';
// A host can run two reader generations on one origin. Keep portable
// backup identifiers independent from the browser storage slot.
const progressSlot = typeof localStudySlot === 'string' ? localStudySlot : studyKey;
const archiveKey = progressSlot + '.restore';
const badKeys = new Set(['__proto__', 'prototype', 'constructor']);
function safeTree(value, depth = 0) {
  if (depth > 40) throw Error('Progress is too deeply nested.');
  if (!value || typeof value !== 'object') return;
  for (const [key, item] of Object.entries(value)) {
    if (badKeys.has(key)) throw Error('Invalid progress key.');
    safeTree(item, depth + 1);
  }
}
function mappedKey(kind, key) {
  const table = data.aliases?.[kind] || {};
  const next = Object.hasOwn(table, key) ? table[key] : key;
  if (kind === 'term' && termIndex.has(next)) return wordKey(termIndex.get(next));
  return next;
}
function remap(value, kind) {
  const entries = Object.entries(value || {}).map(([k, v]) => [mappedKey(kind, k), v]);
  const result = Object.fromEntries(entries);
  if (Object.keys(result).length !== entries.length) throw Error('Overlapping progress identities.');
  return result;
}
function migrateRecord(p) {
  safeTree(p);
  if (typeof p !== 'object' || !p || Array.isArray(p) || (p.schema != null && ![2, 3].includes(p.schema)))
    throw Error('Unsupported progress version.');
  if (p.format !== studyKey && !platform.legacyKeys?.includes(p.format)) throw Error('Different platform.');
  const out = { ...p, schema: STATE_VERSION, format: studyKey };
  const lesson = (x) => mappedKey('lesson', x),
    term = (x) => mappedKey('term', x),
    question = (x) => mappedKey('question', x);
  if (p.last) out.last = lesson(p.last);
  if (p.lastQuestion) out.lastQuestion = question(p.lastQuestion);
  const ids = (a) => a.map(question);
  if (p.examRuns)
    out.examRuns = p.examRuns.map((r) => ({
      ...r,
      ...(r.items ? { items: ids(r.items) } : {}),
      ...(r.missed ? { missed: ids(r.missed) } : {}),
    }));
  if (p.examSession)
    out.examSession = {
      ...p.examSession,
      items: ids(p.examSession.items),
      answers: remap(p.examSession.answers, 'question'),
      revisions: remap(p.examSession.revisions, 'question'),
    };
  for (const k of ['notes', 'read', 'position', 'completed']) out[k] = remap(p[k], 'lesson');
  for (const k of ['schedule', 'progress']) out[k] = remap(p[k], 'term');
  for (const k of ['learned', 'queued', 'starred']) out[k] = [...new Set(p[k].map(term))];
  out.errors = p.errors.map(([key, value]) => [question(key), value]);
  out.cards = remap(p.cards, 'card');
  for (const [id, value] of Object.entries(out.cards)) {
    const q = value?.value?.question;
    if (q) out.cards[id] = { ...value, value: { ...value.value, question: question(q) } };
  }
  out.scores = remap(p.scores, 'question');
  out.days = Object.fromEntries(
    Object.entries(p.days || {}).map(([key, value]) => [key, { ...value, terms: value.terms.map(term) }])
  );
  // Old backups contain counts and the last wrong option, but no timestamps.
  // Keep these aggregates distinct from actual timestamped retrieval events.
  const errors = new Map(out.errors);
  for (const [key, score] of Object.entries(out.scores)) {
    if (score.history) continue;
    const missed = errors.get(key);
    out.scores[key] = {
      ...score,
      legacy: { n: score.n, right: score.right, lastWrong: missed?.last ?? null },
      history: [],
      wrongOptions: [],
      misses: score.n - score.right,
      streak: 0,
      delayedStreak: 0,
      corrected: missed ? !!missed.done : true,
      mastery: missed ? (missed.done ? 'corrected' : 'retry') : 'learning',
      step: 0,
      due: localDay() + Number(!missed || missed.done),
    };
  }
  return out;
}
function validateImport(value) {
  const test = (ok) => {
    if (!ok) throw Error('Invalid backup');
  };
  const int = (n) => Number.isSafeInteger(n) && n >= 0;
  const obj = (o) => o && typeof o === 'object' && !Array.isArray(o);
  const id = (s) =>
    typeof s === 'string' &&
    /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/.test(s) &&
    !Object.hasOwn(Object.prototype, s);
  const fields = (o, valid) =>
    test(o === undefined || (obj(o) && Object.entries(o).every(([k, v]) => valid(k, v))));
  const word = (w) => typeof w === 'string' && w.length > 0 && w.length <= 256 && !badKeys.has(w);
  const selection = (s) =>
    s === null ||
    int(s) ||
    (typeof s === 'string' && s.length <= 160) ||
    (Array.isArray(s) && s.length <= 24 && s.every(int));
  const checkFlags = (a) => Array.isArray(a) && a.every(word);
  test(
    value && [value.learned, value.queued, value.starred].every(checkFlags) && Array.isArray(value.errors)
  );
  for (const field of [
    'days',
    'progress',
    'schedule',
    'notes',
    'position',
    'read',
    'completed',
    'cards',
    'scores',
  ]) {
    test(value[field] === undefined || obj(value[field]));
  }
  const p = migrateRecord(value);
  test(
    (p.rev == null || int(p.rev)) &&
      (!p.last || id(p.last)) &&
      (!p.lastQuestion || id(p.lastQuestion)) &&
      ['en', 'zh'].includes(p.language)
  );
  fields(p.notes, (k, v) => id(k) && typeof v === 'string' && v.length <= 12000);
  fields(p.completed, (k, v) => id(k) && typeof v === 'boolean');
  fields(p.read, (k, v) => id(k) && int(v) && v <= 100);
  fields(
    p.position,
    (k, v) => id(k) && obj(v) && int(v.index) && Number.isFinite(v.offset) && Math.abs(v.offset) < 100000
  );
  fields(p.schedule, (k, v) => word(k) && obj(v) && int(v.due) && int(v.step) && v.step < 64);
  const types = (v) => Array.isArray(v) && v.every((f) => ['meaning', 'term', 'context'].includes(f));
  fields(
    p.progress,
    (k, v) =>
      word(k) &&
      obj(v) &&
      types(v.passed) &&
      (!v.review || (obj(v.review) && types(v.review.plan) && types(v.review.passed)))
  );
  fields(
    p.scores,
    (k, v) =>
      id(k) &&
      obj(v) &&
      int(v.n) &&
      int(v.right) &&
      v.right <= v.n &&
      int(v.due) &&
      int(v.step) &&
      v.step < 64 &&
      int(v.streak) &&
      int(v.delayedStreak) &&
      int(v.misses) &&
      v.misses === v.n - v.right &&
      typeof v.corrected === 'boolean' &&
      Array.isArray(v.wrongOptions) &&
      v.wrongOptions.every(selection) &&
      Array.isArray(v.history) &&
      v.history.every(
        (a) =>
          obj(a) &&
          int(a.at) &&
          selection(a.selection) &&
          typeof a.correct === 'boolean' &&
          (a.delayed === undefined || typeof a.delayed === 'boolean') &&
          (a.revision === undefined || int(a.revision))
      ) &&
      (v.legacy == null ||
        (obj(v.legacy) && int(v.legacy.n) && int(v.legacy.right) && v.legacy.right <= v.legacy.n)) &&
      (v.lastAt == null || int(v.lastAt)) &&
      (v.correctedAt == null || int(v.correctedAt)) &&
      v.wrongOptions.length === v.history.filter((a) => !a.correct).length &&
      ['retry', 'learning', 'retaining', 'corrected', 'mastered'].includes(v.mastery) &&
      v.history.length + (v.legacy?.n || 0) === v.n &&
      v.history.filter((a) => a.correct).length + (v.legacy?.right || 0) === v.right
  );
  fields(
    p.days,
    (k, v) =>
      /^\d+$/.test(k) &&
      obj(v) &&
      int(v.ms) &&
      checkFlags(v.terms) &&
      int(v.n) &&
      int(v.right) &&
      v.right <= v.n
  );
  const validState = (state) =>
    obj(state) &&
    JSON.stringify(state).length <= 65536 &&
    (state.pos == null || int(state.pos)) &&
    (state.index == null || int(state.index)) &&
    (state.question == null || id(state.question)) &&
    (state.custom == null || obj(state.custom)) &&
    (state.response == null ||
      (obj(state.response) &&
        ['tokenOrder', 'slots'].every(
          (k) =>
            state.response[k] == null ||
            (Array.isArray(state.response[k]) &&
              state.response[k].length <= 24 &&
              state.response[k].every((x) => int(x) || x === null))
        )));
  fields(
    p.cards,
    (k, v) =>
      (id(k) || (k.startsWith('inline-') && id(k.slice(7)))) &&
      obj(v) &&
      int(v.version) &&
      validState(v.value)
  );
  test(
    p.errors.every(
      ([key, v]) => id(key) && obj(v) && int(v.count) && typeof v.done === 'boolean' && selection(v.last)
    )
  );
  test(new Set(p.errors.map(([k]) => k)).size === p.errors.length);
  const ids = (a) => Array.isArray(a) && a.every(id) && a.length === new Set(a).size;
  if (p.examRuns)
    test(
      Array.isArray(p.examRuns) &&
        p.examRuns.every(
          (r) =>
            int(r.at) &&
            int(r.total) &&
            int(r.right) &&
            r.right <= r.total &&
            (!r.items || (ids(r.items) && r.items.length === r.total)) &&
            (!r.missed || (ids(r.missed) && r.missed.length === r.total - r.right))
        )
    );
  if (p.examSession) {
    const e = p.examSession;
    test(
      ids(e.items) &&
        e.items.length &&
        validState(e.state) &&
        int(e.state.pos) &&
        e.state.pos < e.items.length &&
        obj(e.answers)
    );
    fields(e.answers, (k, v) => e.items.includes(k) && typeof v === 'boolean');
    fields(e.revisions, (k, v) => e.items.includes(k) && int(v));
  }
  return p;
}
function archiveRecords() {
  try {
    const list = JSON.parse(localStorage.getItem(archiveKey) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
function checkpoint(reason) {
  try {
    const current = localStorage.getItem(progressSlot);
    if (!current) return;
    const data = JSON.parse(current);
    if (data.format !== studyKey) return;
    const records = [{ reason, at: Date.now(), data }, ...archiveRecords()].slice(0, 3);
    while (records.length) {
      try {
        localStorage.setItem(archiveKey, JSON.stringify(records));
        return true;
      } catch {
        records.pop();
      }
    }
  } catch {}
  return false;
}
function historyControls(box) {
  const area = document.createElement('section'),
    save = document.createElement('button');
  save.className = 'link';
  save.textContent = 'Save local version';
  save.onclick = () => {
    if (!saveStudy() || !checkpoint('Manual save')) {
      $('statusText').textContent = 'Version not saved. Export your current progress before leaving.';
      storageProblem('Version could not be saved. Export a backup.');
      return;
    }
    $('statusText').textContent = 'Version saved on this device.';
    historyControls(box);
  };
  area.id = 'localVersions';
  area.append(save);
  const list = document.createElement('details');
  list.innerHTML = '<summary>Previous local versions</summary>';
  for (const row of archiveRecords()) {
    const b = document.createElement('button');
    b.className = 'link';
    b.textContent = 'Restore · ' + new Date(row.at).toLocaleString('en-US') + ' · ' + row.reason;
    b.onclick = () => {
      const apply = $('replace');
      try {
        const p = validateImport(row.data);
        $('statusText').textContent =
          'Restore this saved version? This replaces the current progress' +
          (serverSync ? ' and syncs to this site.' : '.');
        apply.hidden = false;
        apply.onclick = () => replaceStudy(p);
        apply.focus();
      } catch {
        $('statusText').textContent = 'This version is unreadable. Your progress is unchanged.';
        apply.hidden = true;
      }
    };
    list.append(b);
  }
  if (list.querySelector('button')) area.append(list);
  if ($('localVersions')) $('localVersions').replaceWith(area);
  else box.append(area);
}
function replaceStudy(incoming) {
  if (writePending || !storageOK || frozen) {
    $('statusText').textContent = 'Export your unsaved progress before reloading to restore a version.';
    return;
  }
  checkpoint('Before restore');
  if (persist(incoming)) {
    frozen = true;
    location.reload();
  } else $('statusText').textContent = 'Could not replace data. Export and reload.';
}

;
let serverSync = null,
  saved = {},
  frozen = false,
  revision = 0,
  storageOK = true,
  persistedText = null,
  writePending = false;
function storageProblem(text) {
  const warning = $('storageIssue');
  warning.hidden = false;
  warning.textContent = text + ' ';
  const button = document.createElement('button');
  button.textContent = 'Export progress';
  button.onclick = downloadBackup;
  warning.append(button);
}
try {
  const current = localStorage.getItem(progressSlot);
  const inherited = current === null && progressSlot !== studyKey ? localStorage.getItem(studyKey) : null;
  persistedText = current;
  saved = JSON.parse(current || inherited || '{}');
  if (
    !saved ||
    typeof saved !== 'object' ||
    Array.isArray(saved) ||
    (!saved.format && Object.keys(saved).length)
  )
    throw Error();
  if (saved.format) {
    const previous = saved.schema !== STATE_VERSION;
    saved = validateImport(saved);
    if (inherited !== null) {
      // Freeze the initial copy after validation. An older client can no
      // longer overwrite or downgrade subsequent study data on this origin.
      if (localStorage.getItem(progressSlot) !== null) throw Error();
      localStorage.setItem(progressSlot, inherited);
      persistedText = inherited;
    }
    if (previous) checkpoint('Before upgrade');
  }
  revision = saved.rev || 0;
} catch {
  saved = {};
  storageOK = false;
  storageProblem('Storage unavailable. This session is temporary.');
}
const flags = {},
  profile = {},
  attempts = new Map();
let zh = false;
const cardStates = new Map();
function hydrateStudy(value) {
  saved = value;
  revision = value.rev || 0;
  for (const key of ['starred', 'learned', 'queued']) {
    flags[key] = new Set((Array.isArray(saved[key]) ? saved[key] : []).filter((x) => wordIds.has(x)));
  }
  profile.last = topicIds.includes(saved.last) ? saved.last : null;
  for (const key of ['position', 'scores', 'notes', 'days', 'completed', 'read', 'cards'])
    profile[key] = saved[key] || {};
  profile.lastQuestion = saved.lastQuestion || null;
  profile.examRuns = saved.examRuns || [];
  profile.examSession = saved.examSession || null;
  cardStates.clear();
  zh = platform.languages.includes('zh') && (saved.language || platform.locale) === 'zh';
  attempts.clear();
  for (const [k, v] of Array.isArray(saved.errors) ? saved.errors : []) attempts.set(k, v);
}
hydrateStudy(saved);
function snapshot() {
  const keep = (object, kind) =>
    Object.fromEntries(Object.entries(object || {}).filter(([k]) => !kind.has(k)));
  const history = Object.fromEntries(
    Object.entries(progress).filter(([, p]) => p.passed.length || p.misses || p.review)
  );
  const preserved = Object.fromEntries(
    Object.entries(flags).map(([k, v]) => [k, [...v, ...(saved[k] || []).filter((x) => !wordIds.has(x))]])
  );
  return {
    ...saved,
    format: studyKey,
    schema: STATE_VERSION,
    rev: revision,
    language: zh ? 'zh' : 'en',
    ...profile,
    last: profile.last || saved.last || null,
    ...preserved,
    errors: [...attempts],
    schedule: { ...keep(saved.schedule, wordIds), ...schedule },
    progress: { ...keep(saved.progress, wordIds), ...history },
  };
}
function freezeWrites() {
  frozen = true;
  storageProblem('Progress changed in a different tab. Reload before continuing.');
}
function persist(value, currentStudy = false) {
  if (frozen || !storageOK) return false;
  try {
    if (localStorage.getItem(progressSlot) !== persistedText) {
      freezeWrites();
      return false;
    }
    value.rev = revision + 1;
    const encoded = JSON.stringify(value);
    localStorage.setItem(progressSlot, encoded);
    persistedText = encoded;
    revision = value.rev;
    const recovered = currentStudy && writePending;
    if (recovered) {
      writePending = false;
      $('storageIssue').hidden = true;
    }
    serverSync?.stored(recovered);
    return true;
  } catch {
    if (currentStudy) {
      writePending = true;
      serverSync?.blocked();
    }
    storageProblem('Progress could not be saved. Export before leaving or free space and try again.');
    return false;
  }
}
function saveStudy() {
  return persist(snapshot(), true);
}
// A browser may deliver an earlier page's events after a reload. Compare
// the live slot with the last value this page read or saved. This also
// notices two concurrent writers that chose the same revision number.
function checkOtherWriter() {
  if (frozen || !storageOK) return;
  try {
    if (localStorage.getItem(progressSlot) !== persistedText) freezeWrites();
  } catch {
    storageOK = false;
    storageProblem('Storage unavailable. This session is temporary.');
  }
}
window.addEventListener('storage', (event) => {
  if (event.key === null || event.key === progressSlot) checkOtherWriter();
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) checkOtherWriter();
});
function dayRecord() {
  return (profile.days[localDay()] ??= { ms: 0, terms: [], n: 0, right: 0 });
}
function countAttempt(correct) {
  const day = dayRecord();
  day.n++;
  if (correct) day.right++;
}
function recordVocab(i, correct, mode) {
  const day = dayRecord(),
    key = wordKey(i);
  if (!day.terms.includes(key)) day.terms.push(key);
  if (['meaning', 'term', 'context'].includes(mode)) countAttempt(correct);
}
function recordAnswer(key, selected, correct) {
  const surface = hubIs('mistakes')
    ? 'mistakes'
    : currentLesson
      ? 'lesson'
      : location.hash === '#exam'
        ? 'exam'
        : location.hash === '#practice/due'
          ? 'review'
          : location.hash.startsWith('#practice')
            ? 'practice'
            : 'home';
  profile.scores[key] = reviewService.answer(
    profile.scores[key],
    selected,
    correct,
    Date.now(),
    surface,
    bank.get(key)?.revision || 1
  );
  if (surface === 'practice') profile.lastQuestion = key;
  countAttempt(correct);
  const prev = attempts.get(key);
  if ((enabled.mistakes || prev) && (!correct || prev)) {
    attempts.delete(key);
    attempts.set(key, {
      last: correct ? prev.last : selected,
      count: (prev?.count || 0) + (correct ? 0 : 1),
      done: correct,
    });
  }
  saveStudy();
}
// Count visible study with a 90 s inactivity cutoff. Idle tabs never catch up.
let lastActivity = 0,
  lastTick = 0,
  dirty = false;
function tick(force = false) {
  const now = Date.now(),
    delta = Math.min(now, lastActivity + 90000) - lastTick;
  if (lastTick && delta > 0 && delta < 30000) {
    dayRecord().ms += delta;
    dirty = true;
  }
  lastTick = document.hidden ? 0 : now;
  if (force && dirty) {
    dirty = false;
    saveStudy();
  }
}
for (const name of ['pointerdown', 'keydown', 'wheel', 'touchmove']) {
  document.addEventListener(
    name,
    () => {
      if (!lastTick || Date.now() - lastActivity > 90000) lastTick = Date.now();
      lastActivity = Date.now();
    },
    { passive: true }
  );
}
document.addEventListener('visibilitychange', () => tick(true));
window.addEventListener('pagehide', () => {
  if (frozen || serverSync?.starting) return;
  tick();
  if (currentLesson) captureReading();
  if (dirty || currentLesson) saveStudy();
  serverSync?.flush();
});
setInterval(() => {
  tick(true);
  if (!$('dashboard').hidden) renderStats();
}, 10000);
function downloadFile(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function downloadBackup() {
  tick();
  downloadFile(
    new Blob([JSON.stringify(snapshot())], { type: 'application/json' }),
    platform.name + '-' + new Date().toISOString().slice(0, 10) + '.json'
  );
}
function fromLegacy(input) {
  const old = input.profile;
  if (input.format !== backupFormat || input.schema !== 1 || old?.version !== 1 || !old.scores) throw Error();
  const out = {
    format: studyKey,
    language: 'en',
    last: byLesson.get(old.last)?.[0] || null,
    notes: {},
    completed: {},
    starred: [],
    queued: [],
    learned: [],
    progress: {},
    scores: {},
    errors: [],
  };
  for (const id of topicIds) {
    if (topics[id].lessons.every((ref) => old.done?.[ref])) out.completed[id] = true;
    const notes = topics[id].lessons
      .map((ref) => old.notes?.['lesson_' + ref])
      .filter((n) => typeof n === 'string' && n);
    if (notes.length) out.notes[id] = notes.join('\n\n').slice(0, 12000);
  }
  for (const i of allIds) {
    const key = wordKey(i),
      w = wordName(i);
    if (old.stars?.[w]) out.starred.push(key);
    const passed = [];
    for (const dim of [0, 1]) {
      const k = dim + '|' + w;
      if (old.scores[k]?.grade >= 2) passed.push(dim ? 'context' : 'meaning');
      if (old.pin?.[k] || old.cards?.[k] || (old.errors?.[k] && !old.errors[k].fixed)) out.queued.push(key);
    }
    if (passed.length) out.progress[key] = { passed };
  }
  out.queued = [...new Set(out.queued)];
  for (const [id, q] of bank) {
    const k = '4|' + (q.legacyKey || id);
    const s = old.scores[k],
      err = old.errors?.[k];
    if (s) out.scores[id] = { n: s.n, right: s.hit };
    if (err) out.errors.push([id, { count: err.tries || 1, last: null, done: !!err.fixed }]);
  }
  return out;
}
function dataPanel() {
  const box = $('transfer');
  box.innerHTML = `<div class="between"><h2 id="backupTitle">Study data</h2><button class="toolBtn" aria-label="Close">${ico('close')}</button></div>
 <p>Progress is stored in this browser. Export a backup before moving your file or changing devices.</p>
 <section><button class="link" id="backup">Export progress ${ico('arrow')}</button></section>
 <section><label class="link">Import backup <input type="file" accept=".json,application/json" id="importFile"></label>
 <p id="statusText" role="status"></p><button id="replace" class="primary" hidden>Replace local progress</button></section>`;
  box.querySelector('.toolBtn').onclick = () => box.close();
  $('backup').onclick = downloadBackup;
  const apply = $('replace'),
    status = $('statusText');
  $('importFile').onchange = async (e) => {
    const f = e.target.files[0];
    apply.hidden = true;
    if (!f) return;
    try {
      if (f.size > 180 * 1024 * 1024) throw Error();
      const raw = JSON.parse(await f.text()),
        legacy = raw.format === backupFormat;
      if (legacy && ![1, 2].includes(raw.schema)) throw Error('Unknown backup version');
      const incoming = validateImport(legacy ? (raw.schema === 1 ? fromLegacy(raw) : raw.study) : raw);
      status.textContent =
        (legacy && raw.schema === 1
          ? 'Version 1.x. Transfers matching lesson notes, completion, word flags, passed types and built-in question scores. Attachments, custom questions, schedules, exam history and old activity charts stay in your original backup. '
          : '') +
        `${incoming.learned.length} learned terms and ${incoming.errors.length} mistakes. This will replace progress in this browser. ${serverSync ? 'The change will also sync to this site. ' : ''} Export your current data first.`;
      apply.hidden = false;
      apply.onclick = () => replaceStudy(incoming);
    } catch {
      status.textContent = 'This file is not a valid study backup. Your progress is unchanged.';
    }
  };
  historyControls(box);
  serverSync?.mount(box);
  if (typeof mountCourseStorage === 'function') mountCourseStorage(box);
  box.showModal();
}
$('dataTools').onclick = dataPanel;

;
// Shared card and dictionary state. Keys are always the canonical term, never
// the order of a chapter, a search result or a randomized distractor.
const hasWord = (i, flag) => flags[flag].has(wordKey(i));
const flagInfo = {
  starred: ['star', 'Star', 'Unstar', 'Starred', 'Removed from starred'],

  queued: ['plus', 'Add to review', 'Remove from review', 'Added to review', 'Removed from review'],
};
function flagContent(i, flag, label) {
  const active = hasWord(i, flag),
    info = flagInfo[flag];
  return (
    ico(flag === 'queued' && active ? 'tick' : info[0]) + (label ? (active ? 'In review' : info[1]) : '')
  );
}
function flagBtn(i, flag, label = false) {
  const on = hasWord(i, flag),
    title = flagInfo[flag][on ? 2 : 1];
  return `<button class="toolBtn" data-flag="${flag}" data-term="${i}" data-label="${+label}" aria-label="${escapeCardText(wordName(i))} · ${title}" title="${title}" aria-pressed="${on}">${flagContent(i, flag, label)}</button>`;
}
let wordFilter = 'All',
  query = '',
  deck = null,
  missFilter = 'All',
  retry = null;
const hubIs = (name) => location.hash === '#' + name;
function syncFlags(i) {
  document.querySelectorAll(`[data-flag][data-term="${i}"]`).forEach((el) => {
    const flag = el.dataset.flag,
      on = hasWord(i, flag);
    el.title = flagInfo[flag][on ? 2 : 1];
    el.setAttribute('aria-label', wordName(i) + ' · ' + el.title);
    el.setAttribute('aria-pressed', on);
    el.innerHTML = flagContent(i, flag, el.dataset.label === '1');
  });
  if (hubIs('vocabulary') && !deck) {
    updateBand();
    if (!detail.open && wordFilter !== 'All') {
      if (!anchor) renderRows();
      else if (!hasWord(i, { Starred: 'starred', 'In review': 'queued', Learned: 'learned' }[wordFilter])) {
        hideTerm();
        renderRows();
      }
    }
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-flag]');
  if (!el) return;
  const i = Number(el.dataset.term),
    flag = el.dataset.flag,
    key = wordKey(i),
    list = flags[flag];
  if (list.has(key)) list.delete(key);
  else list.add(key);
  if (!detail.open) notice(flagInfo[flag][list.has(key) ? 3 : 4]);
  saveStudy();
  syncFlags(i);
});
function tabs(labels, active) {
  return `<div class="studyTabs">${labels.map((x) => `<button data-filter="${x}" aria-pressed="${active === x}">${x}</button>`).join('')}</div>`;
}
function updateBand() {
  const n = flags.learned.size,
    exact = (100 * n) / lexicon.length;
  $('nLearned').textContent = n;
  $('nLearned').toggleAttribute('data-long', n > 999);
  $('wordPct').textContent = Number(exact.toFixed(1)) + '%';
  $('wordFill').style.width = exact + '%';
  const count = dueIds().length;
  $('reviewN').textContent = count ? ' (' + count + ')' : '';
}
const wordPageSize = 40;
let wordPage = 0,
  wordScope = '';
const foldWord = (s) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[‐‑–—]/g, '-')
    .replace(/[’′]/g, "'")
    .replace(/β/g, 'beta');
const wordsIndex = terms.map((t) => ({
  forms: [t.name, ...t.aliases].map(foldWord),
  text: foldWord([t.zh, t.desc, t.usage.en, t.usage.translation, t.usage.zh].join(' ')),
}));
function wordsMatching(filter, search) {
  const exact = [],
    prefix = [],
    inName = [],
    context = [];
  for (const i of allIds) {
    if (filter && !hasWord(i, filter)) continue;
    const { forms, text } = wordsIndex[i];
    if (!search) exact.push(i);
    else if (forms.includes(search) || terms[i].zh === search) exact.push(i);
    else if (forms.some((v) => v.startsWith(search))) prefix.push(i);
    else if (forms.some((v) => v.includes(search))) inName.push(i);
    else if (text.includes(search)) context.push(i);
  }
  return [...exact, ...prefix, ...inName, ...context];
}
function showVocabulary() {
  if (deck) {
    showSession();
    return;
  }
  hubEl.innerHTML = `<h1>Vocabulary</h1>
  <div class="studyBand wordBand">
   <div><small>Terms learned</small><div class="digits"><span id="nLearned"></span><em>/ ${lexicon.length}</em></div>
    <button class="primary" data-study="learn">Learn ${ico('arrow')}</button></div>
   ${sprout}
   <div><small>Overall progress</small>
    <div class="wordProgress"><div class="bar" aria-hidden="true"><i id="wordFill"></i></div><span id="wordPct"></span></div>
    <button class="link" data-study="review"><span>Review<span id="reviewN"></span></span> ${ico('arrow')}</button></div>
  </div>
  <div class="studyTools">${tabs(['All', 'Starred', 'In review', 'Learned'], wordFilter)}
   <label class="searchWords">${ico('find')}<input type="search" id="wordSearch" placeholder="Search terms" aria-label="Search terms" autocomplete="off"></label>
  </div><div id="wordRows"></div>`;
  $('wordSearch').value = query;
  $('wordSearch').oninput = (e) => {
    query = e.target.value;
    hideTerm();
    renderRows();
  };
  updateBand();
  renderRows();
}
function renderRows() {
  const filter = { Starred: 'starred', 'In review': 'queued', Learned: 'learned' }[wordFilter];
  const search = foldWord(query.trim()),
    scope = wordFilter + '|' + search;
  if (wordScope !== scope) {
    wordScope = scope;
    wordPage = 0;
  }
  const ids = wordsMatching(filter, search);
  const empty = search
    ? 'No matching terms'
    : {
        Starred: 'Star a term to find it here.',
        'In review': 'Use + to add a term to review.',
        Learned: 'Pass Meaning, Term and Spelling to learn a term.',
      }[wordFilter];
  const maxPage = Math.max(0, Math.ceil(ids.length / wordPageSize) - 1);
  wordPage = Math.min(wordPage, maxPage);
  const begin = wordPage * wordPageSize,
    end = Math.min(begin + wordPageSize, ids.length);
  const pager = maxPage
    ? `<div class="wordsPager">
   <button class="link" data-word-page="-1" ${wordPage ? '' : 'disabled'}>${ico('arrow')} Previous</button>
   <span aria-live="polite">${begin + 1}–${end} of ${ids.length}</span>
   <button class="link" data-word-page="1" ${wordPage < maxPage ? '' : 'disabled'}>Next ${ico('arrow')}</button>
  </div>`
    : '';
  $('wordRows').innerHTML = ids.length
    ? ids
        .slice(begin, end)
        .map(
          (i, n) => `<div class="wordRow">
   <span class="idx">${String(begin + n + 1).padStart(2, '0')}</span>
   <button class="gloss" data-key="${escapeCardText(wordKey(i))}" aria-controls="termPop" aria-expanded="false">${escapeCardText(wordName(i))}</button>
   <button class="meaning" lang="zh-CN" data-detail="${i}" aria-label="More about ${escapeCardText(wordName(i))}">${escapeCardText(definition(i))}</button>
   <div class="wordTools">${wordStatus(i)}${flagBtn(i, 'queued')}${flagBtn(i, 'starred')}</div>
  </div>`
        )
        .join('') + pager
    : `<div class="nothing"><p>${empty}</p><button class="primary" data-study="all">Show all terms</button></div>`;
}
hubEl.addEventListener('click', (e) => {
  const button = e.target.closest('[data-word-page]');
  if (!button || button.disabled) return;
  wordPage += Number(button.dataset.wordPage);
  hideTerm();
  renderRows();
  hubEl.querySelector('.studyTools').scrollIntoView({ block: 'start' });
  $('wordRows').querySelector('button')?.focus({ preventScroll: true });
});
// New terms are due tomorrow. Correct recall advances an interval and a miss resets it.
const sessionSize = 5,
  intervals = reviewService.terms;
const schedule = {};
function restoreSchedule() {
  for (const key of Object.keys(schedule)) delete schedule[key];
  for (const id of allIds) {
    const k = wordKey(id),
      r = saved.schedule?.[k];
    if (r && Number.isSafeInteger(r.due) && Number.isInteger(r.step))
      schedule[k] = { due: r.due, step: Math.min(intervals.length - 1, r.step) };
  }
}
restoreSchedule();
function scheduleWord(i, correct) {
  const key = wordKey(i);
  schedule[key] = reviewService.advance(schedule[key], correct, intervals);
  return schedule[key].due - localDay();
}
function dueIds() {
  const day = localDay();
  return allIds
    .filter((i) => hasWord(i, 'queued') || (schedule[wordKey(i)]?.due ?? Infinity) <= day)
    .sort(
      (a, b) =>
        Number(hasWord(b, 'queued')) - Number(hasWord(a, 'queued')) ||
        (schedule[wordKey(a)]?.due ?? 0) - (schedule[wordKey(b)]?.due ?? 0)
    );
}
const formats = ['meaning', 'term', 'context'];
const formatLabel = { meaning: 'Meaning', term: 'Term', context: 'Spelling' };
const definition = (i) => lexicon[i][2];

// The compiler validates the prompt against all aliases. Some definitions
// intentionally mention an alias in an explanation, so test using the separate
// cue in that case. Highlight or blank every occurrence in the same source.
const wordClue = (i) => terms[i].clue || definition(i);
function wordExample(i, blank) {
  const { en, spans } = terms[i].usage;
  const chars = Array.from(en);
  let text = '',
    offset = 0;
  if (!spans.length && blank) return escapeCardText(wordClue(i));
  for (const [a, b] of spans) {
    text += escapeCardText(chars.slice(offset, a).join(''));
    text += blank
      ? '<span class="hintGap" role="img" aria-label="blank"></span>'
      : '<b>' + escapeCardText(chars.slice(a, b).join('')) + '</b>';
    offset = b;
  }
  return text + escapeCardText(chars.slice(offset).join(''));
}
const wordGroups = new Map();
for (const i of allIds) {
  const lesson = terms[i].lesson;
  for (const group of [lesson, 'chapter:' + (lessons[lesson]?.chapter || '')]) {
    if (!wordGroups.has(group)) wordGroups.set(group, []);
    wordGroups.get(group).push(i);
  }
}
const wordFormRegex = new Map();
function mentionsWord(i, text) {
  if (!wordFormRegex.has(i)) {
    const patterns = wordsIndex[i].forms.map((s) =>
      s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[\s-]+/g, '[\\s-]+')
    );
    wordFormRegex.set(i, new RegExp('(?:^|[^a-z0-9])(?:' + patterns.join('|') + ')(?![a-z0-9])'));
  }
  return wordFormRegex.get(i).test(foldWord(text));
}
function distinctClues(i, j) {
  return (
    i !== j &&
    (!terms[i].zh || terms[i].zh !== terms[j].zh) &&
    wordClue(i) !== wordClue(j) &&
    !mentionsWord(i, wordClue(j)) &&
    !mentionsWord(j, wordClue(i))
  );
}
// A tiny dictionary may not have any honest distractor. Unlock choice
// formats when appropriate distractors are added without losing spelling credit.
const availableTypes = allIds.map((i) => (allIds.some((j) => distinctClues(i, j)) ? formats : ['context']));
function wordChoices(i) {
  const choices = [i],
    lesson = terms[i].lesson;
  for (const group of [
    wordGroups.get(lesson),
    wordGroups.get('chapter:' + (lessons[lesson]?.chapter || '')),
    allIds,
  ]) {
    for (const j of shuffleIds(group)) {
      if (
        choices.some(
          (k) => k === j || (terms[k].zh && terms[k].zh === terms[j].zh) || wordClue(k) === wordClue(j)
        )
      )
        continue;
      if (!distinctClues(i, j)) continue;
      choices.push(j);
      if (choices.length === 4) return shuffleIds(choices);
    }
  }
  return shuffleIds(choices);
}

// Accept ordinary keyboard characters for scientific typography while
// keeping meaningful digits, charge and percent signs in the spelling.
const lettersOnly = (value) =>
  value
    .normalize('NFKD')
    .replace(/β/gi, 'beta')
    .replace(/[^a-zA-Z0-9+%]/g, '');
const partsFor = (i) =>
  wordName(i)
    .split(/[\s‐‑–—-]+/)
    .map(lettersOnly)
    .filter(Boolean);
const spellingFor = (i) => partsFor(i).join('');
function acceptsTerm(i, s) {
  return lettersOnly(s).toLowerCase() === spellingFor(i).toLowerCase();
}
function spacedText(i, input) {
  let n = 0;
  const groups = partsFor(i).map((part) => {
    const chunk = input.slice(n, n + part.length);
    n += part.length;
    return chunk;
  });
  // Do not silently truncate a typo or the tail of a long paste.
  return groups.filter(Boolean).join(' ') + input.slice(n);
}

function letterGrid(i) {
  const parts = partsFor(i);
  const count = spellingFor(i).length;
  const boxes = parts
    .map(
      (part) =>
        `<span class="letterGroup">${Array.from(part, () => '<span class="letterCell"></span>').join('')}</span>`
    )
    .join('');
  const counts = parts.map((p) => p.length).join(', ');
  const multiline = count > 20;
  return `<div class="spellBox" lang="en">
  <${multiline ? 'textarea rows="1"' : 'input type="text"'} id="typedTerm" maxlength="120" aria-label="English term, ${counts} characters" aria-describedby="spellDefinition" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="none" inputmode="text" enterkeyhint="done">${multiline ? '</textarea>' : ''}
  <div class="letterLine" aria-hidden="true" style="--letters:${count};--spaces:${parts.length - 1}">${boxes}</div>
 </div>`;
}
function spellingView(i, q) {
  const translation = terms[i].usage.translation;
  const gloss =
    zh && translation && !mentionsWord(i, translation)
      ? `<span class="hintTranslation" lang="zh-CN">${escapeCardText(translation)}</span>`
      : '';
  const hint = wordExample(i, true) + gloss;
  return `<form id="writeWord">
  <div class="spellMain">
   ${letterGrid(i)}
   <label id="spellDefinition" lang="zh-CN" for="typedTerm">${escapeCardText(wordClue(i))}</label>
   <p id="spellHint" lang="en" ${q.hint ? '' : 'hidden'}>${hint}<small>Use the dictionary form. Keep digits and + or % signs.</small></p>
   <small id="spellOverflow" role="status" hidden>Too many characters</small>
  </div>
 </form>`;
}
function toggleSpellingHint() {
  if (!deck || deck.answer || deck.question?.mode !== 'context') return;
  const hint = $('spellHint'),
    field = $('typedTerm');
  deck.question.hint = !deck.question.hint;
  hint.hidden = !deck.question.hint;
  $('hintSpelling').setAttribute('aria-expanded', String(!hint.hidden));
  field.setAttribute('aria-describedby', hint.hidden ? 'spellDefinition' : 'spellDefinition spellHint');
  field.focus({ preventScroll: true });
}
function syncStudyHeight() {
  // iPad's software keyboard changes the visual viewport without changing 100vh.
  const viewport = window.visualViewport;
  if (!hubEl.hidden && hubEl.querySelector('.roundHead')) {
    const height =
      viewport && Math.abs(viewport.scale - 1) < 0.03 ? Math.round(viewport.height) : window.innerHeight;
    hubEl.style.setProperty('--study-height', height + 'px');
    hubEl.classList.toggle('shortStudy', height < 500);
    if ($('typedTerm')) $('typedTerm').fitSpelling?.();
  }
}
window.addEventListener('resize', syncStudyHeight);
window.visualViewport?.addEventListener('resize', syncStudyHeight);
function bindSpelling(field) {
  const form = $('writeWord'),
    box = field.parentElement,
    i = deck.queue[0];
  const cells = Array.from(box.querySelectorAll('.letterCell'));
  const question = deck.question,
    submit = $('checkSpelling'),
    overflow = $('spellOverflow');
  const countAt = (n) => lettersOnly(field.value.slice(0, n)).length;
  const position = (str, n) => (n === 0 ? 0 : spacedText(i, lettersOnly(str).slice(0, n)).length);
  const ctx = document.createElement('canvas').getContext('2d');
  if (field.tagName === 'TEXTAREA') {
    field.onkeydown = (e) => {
      if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      if (!e.repeat) form.requestSubmit();
    };
  }
  // Measure the headword offscreen so the type size stays stable while typing.
  field.fitSpelling = () => {
    const style = getComputedStyle(field),
      width = field.clientWidth - 16;
    if (width <= 0) return;
    const target = Math.min(68, Math.max(43, Math.round(window.innerWidth * 0.052)));
    ctx.font = `${style.fontWeight} 100px ${style.fontFamily}`;
    const maxWidth = Math.max(ctx.measureText(wordName(i)).width, ctx.measureText(field.value).width, 1);
    field.style.fontSize = Math.max(16, Math.min(target, Math.floor((100 * width) / maxWidth))) + 'px';
    if (field.tagName === 'TEXTAREA') {
      field.style.height = 'auto';
      field.style.height = Math.max(64, field.scrollHeight) + 'px';
    }
  };
  function draw() {
    const a = countAt(field.selectionStart),
      b = countAt(field.selectionEnd);
    const filled = lettersOnly(field.value).length;
    cells.forEach((cell, n) => {
      cell.classList.toggle('filled', n < filled);
      cell.classList.toggle('marked', a !== b && n >= a && n < b);
      cell.classList.toggle('editing', a === b && n === a);
    });
    submit.disabled = filled !== cells.length;
    overflow.hidden = filled <= cells.length;
    box.classList.toggle('empty', !filled);
    box.classList.toggle('complete', !submit.disabled);
  }
  function sync() {
    const raw = field.value,
      a = countAt(field.selectionStart),
      b = countAt(field.selectionEnd);
    const formatted = spacedText(i, lettersOnly(raw));
    if (formatted !== raw) {
      field.value = formatted;
      field.setSelectionRange(position(formatted, a), position(formatted, b));
    }
    question.draft = formatted;
    field.fitSpelling();
    draw();
  }
  field.value = question.draft || '';
  if (question.hint) field.setAttribute('aria-describedby', 'spellDefinition spellHint');
  field.oninput = (e) => {
    if (!e.isComposing) sync();
  };
  field.oncompositionend = sync;
  field.onkeyup = field.onselect = field.onfocus = field.onselectionchange = draw;
  field.onbeforeinput = (e) => {
    if (e.isComposing || field.selectionStart !== field.selectionEnd) return;
    const n = field.selectionStart;
    if (e.inputType === 'deleteContentBackward' && field.value[n - 1] === ' ') {
      field.setSelectionRange(n - 2, n);
    } else if (e.inputType === 'deleteContentForward' && field.value[n] === ' ') {
      field.setSelectionRange(n, n + 2);
    }
  };
  box.querySelector('.letterLine').onpointerdown = (e) => {
    e.preventDefault();
    const index = cells.indexOf(e.target.closest('.letterCell'));
    field.focus({ preventScroll: true });
    let pos = index < 0 ? field.value.length : position(field.value, index);
    if (field.value[pos] === ' ') pos++;
    field.setSelectionRange(pos, Math.min(pos + 1, field.value.length));
    draw();
  };
  $('hintSpelling').onclick = toggleSpellingHint;
  form.onsubmit = (e) => {
    e.preventDefault();
    sync();
    if (!submit.disabled) submitContext();
  };
  sync();
}

const uniqueFormats = (a) => formats.filter((f) => Array.isArray(a) && a.includes(f));
const progress = {};
function restorePlan(plan, passed, late, misses) {
  const done = uniqueFormats(passed).filter((f) => plan.includes(f));
  const deferred = Array.isArray(late)
    ? [...new Set(late)].filter((f) => plan.includes(f) && !done.includes(f))
    : [];
  return {
    plan: [...plan],
    passed: done,
    late: deferred,
    misses: Number.isSafeInteger(misses) && misses > 0 ? misses : 0,
  };
}
function remaining(p) {
  return p.plan.filter((f) => !p.passed.includes(f)).sort((a, b) => p.late.indexOf(a) - p.late.indexOf(b));
}
function restoreMastery() {
  for (const i of allIds) {
    const key = wordKey(i),
      r = saved.progress?.[key] || {},
      mastered = hasWord(i, 'learned');
    const credited = mastered ? uniqueFormats(r.plan || formats) : uniqueFormats(r.passed);
    const expected = formats.filter((f) => availableTypes[i].includes(f) || credited.includes(f));
    const p = (progress[key] = restorePlan(expected, credited, r.late, r.misses));
    if (!remaining(p).length) flags.learned.add(key);
    else flags.learned.delete(key);
    const old = r.review;
    if (old) {
      const plan = uniqueFormats(old.plan).filter(
        (f) =>
          availableTypes[i].includes(f) &&
          (hasWord(i, 'learned') || !p.passed.includes(f) || old.passed?.includes?.(f))
      );
      const round = restorePlan(plan, old.passed, old.late, old.misses);
      if (remaining(round).length) p.review = round;
    }
  }
}
restoreMastery();
const statsOf = (i) => progress[wordKey(i)];
const activePlan = (i) => (deck.review ? statsOf(i).review : statsOf(i));
function typeSteps(p, active = '') {
  return `<div class="typeSteps">${p.plan
    .map((f) => {
      const done = p.passed.includes(f),
        current = f === active;
      return `<span class="${done ? 'passed' : current ? 'current' : ''}" ${current ? 'aria-current="step"' : ''} aria-label="${formatLabel[f]}${done ? ', passed' : current ? ', current' : ', pending'}">${done ? ico('tick') : '<i></i>'}${formatLabel[f]}</span>`;
    })
    .join('')}</div>`;
}
function wordStatus(i, full = false) {
  const p = statsOf(i),
    mastered = hasWord(i, 'learned');
  const text = mastered
    ? 'Learned'
    : `Passed ${p.passed.length} of ${p.plan.length} types · Remaining: ${remaining(p)
        .map((f) => formatLabel[f])
        .join(', ')}`;
  if (full) return mastered ? `<span class="learnedBadge">${ico('known')} Learned</span>` : typeSteps(p);
  return `<span class="wordStatus ${mastered ? 'mastered' : ''}" title="${text}" aria-label="${text}">${mastered ? ico('known') : p.passed.length + '/' + p.plan.length}</span>`;
}
function nextQuestion(i) {
  const mode = remaining(activePlan(i))[0];
  if (mode === 'context') return { mode, choices: [] };
  return { mode, choices: wordChoices(i) };
}
function startDeck(mode, launchTerm = null, lesson = null) {
  const review = mode === 'review';
  const source = lesson ? [...topicTerms(lesson)] : [...new Set([...preferredTerms(), ...allIds])];
  let ids;
  if (review) {
    ids = dueIds();
    if (!ids.length) {
      ids = source.filter(
        (i) => hasWord(i, 'learned') || statsOf(i).review || statsOf(i).passed.length || statsOf(i).misses
      );
      if (!ids.length) ids = source;
      ids.sort((a, b) => (schedule[wordKey(a)]?.due ?? 0) - (schedule[wordKey(b)]?.due ?? 0));
    }
    if (launchTerm != null && terms[launchTerm]) {
      ids = ids.filter((i) => i !== launchTerm);
      ids.splice(Math.min(ids.length, sessionSize - 1), 0, launchTerm);
    }
  } else {
    ids = source.filter((i) => !hasWord(i, 'learned'));
    const started = (i) => (statsOf(i).passed.length || statsOf(i).misses || statsOf(i).review ? 1 : 0);
    ids.sort(
      (a, b) => started(b) - started(a) || Number(hasWord(b, 'starred')) - Number(hasWord(a, 'starred'))
    );
  }
  ids = ids.slice(0, sessionSize);
  deck = {
    ids,
    lesson,
    queue: [...ids],
    review,
    results: [],
    misses: new Map(),
    question: null,
    answer: null,
  };
  refreshRound();
}
function rateTerm(rating) {
  if (
    !deck?.review ||
    deck.answer ||
    deck.question ||
    !deck.queue.length ||
    !['known', 'unsure', 'forgot'].includes(rating)
  )
    return;
  const i = deck.queue[0],
    key = wordKey(i),
    p = statsOf(i);
  if (p.review) return;
  if (rating === 'known') {
    const days = scheduleWord(i, hasWord(i, 'learned'));
    flags.queued.delete(key);
    deck.results.push({ i, label: 'Known', misses: 0, days });
    deck.queue.shift();
  } else {
    // Review has its own checklist. Never use a self-rating as a learning credit.
    const open = hasWord(i, 'learned') ? availableTypes[i] : remaining(p);
    const subset = rating === 'unsure' ? open.slice(0, 2) : open;
    p.review = restorePlan(subset, [], [], 0);
    flags.queued.add(key);
  }
  recordVocab(i, rating === 'known', rating);
  saveStudy();
  refreshRound();
}
function recordType(plan, mode, correct) {
  if (!plan || !plan.plan.includes(mode) || plan.passed.includes(mode)) return;
  if (correct) plan.passed.push(mode);
  else plan.misses++;
  plan.late = plan.late.filter((f) => f !== mode);
  if (!correct) plan.late.push(mode);
}
function pickTerm(id) {
  if (!deck?.question?.choices.includes(id)) return;
  assess(id === deck.queue[0], { pick: id });
}
function submitContext() {
  if (!deck || deck.answer || deck.question?.mode !== 'context') return;
  const field = $('typedTerm'),
    i = deck.queue[0];
  const typed = lettersOnly(field.value);
  if (typed.length !== spellingFor(i).length) {
    field.focus();
    return;
  }
  assess(acceptsTerm(i, typed), { typed: spacedText(i, typed) });
}
function assess(correct, choice) {
  if (!deck || deck.answer || !deck.question) return;
  const i = deck.queue[0],
    key = wordKey(i),
    p = statsOf(i),
    review = deck.review,
    plan = activePlan(i);
  const mode = deck.question.mode;
  if (!plan || remaining(plan)[0] !== mode) return;
  if (!correct) deck.misses.set(i, (deck.misses.get(i) || 0) + 1);
  if (review) recordType(plan, mode, correct);
  if (!hasWord(i, 'learned')) {
    recordType(p, mode, correct);
    if (!remaining(p).length) flags.learned.add(key);
  }
  // Switching back to Learn shares all prior successes for unfinished words.
  if (!review && p.review) {
    recordType(p.review, mode, correct);
    if (!remaining(p.review).length) {
      delete p.review;
      flags.queued.delete(key);
    }
  }
  const complete = !remaining(plan).length;
  if (complete) {
    const days = scheduleWord(i, false),
      misses = deck.misses.get(i) || 0;
    const label = misses ? `${misses} ${misses === 1 ? 'miss' : 'misses'}` : 'Correct';
    deck.results.push({ i, label, misses, days });
    if (review) {
      delete p.review;
      flags.queued.delete(key);
    }
    if (hasWord(i, 'learned')) p.misses = 0;
  }
  deck.answer = { correct, ...choice, complete };
  recordVocab(i, correct, mode);
  saveStudy();
  refreshRound();
}
function advanceTerm() {
  if (!deck?.answer) return;
  const i = deck.queue.shift();
  if (!deck.answer.complete) {
    const n = deck.queue.length;
    deck.queue.splice(n > 2 ? n - Math.floor(Math.random() * 2) : n, 0, i);
  }
  deck.question = null;
  deck.answer = null;
  refreshRound();
}
function questionView(i) {
  const q = (deck.question ??= nextQuestion(i));
  if (q.mode === 'context') return spellingView(i, q);
  const meaning = q.mode === 'meaning';
  return `<div class="promptArea"><h2 class="${meaning ? 'wordQuestion' : 'textQuestion'}" lang="${meaning ? 'en' : 'zh-CN'}">${escapeCardText(meaning ? wordName(i) : wordClue(i))}</h2></div>
 <div class="choiceList ${meaning ? 'meanings' : 'terms'}">${q.choices
   .map(
     (id, n) => `
  <button class="studyChoice" data-pick="${id}" aria-keyshortcuts="${n + 1}">
   <span lang="${meaning ? 'zh-CN' : 'en'}">${escapeCardText(meaning ? wordClue(id) : wordName(id))}</span>
   <kbd>${n + 1}</kbd>
  </button>`
   )
   .join('')}</div>`;
}
function recallView(i) {
  return `<div class="promptArea"><h2 class="wordQuestion" lang="en">${escapeCardText(wordName(i))}</h2></div>`;
}

function footerView(recall, answer, finish) {
  if (recall)
    return `<div class="sessionFoot ratings">
  <button data-rate="known" aria-keyshortcuts="q">Know it <kbd>Q</kbd></button>
  <button data-rate="unsure" aria-keyshortcuts="w">Unsure <kbd>W</kbd></button>
  <button data-rate="forgot" aria-keyshortcuts="e">Forgot <kbd>E</kbd></button>
 </div>`;
  const action = answer ? 'next' : 'reveal',
    label = answer ? (finish ? 'Finish' : 'Next') : 'Show answer';

  if (!answer && deck.question.mode === 'context')
    return `<div class="sessionFoot spellFoot">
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
function finishView() {
  const button = `<button class="primary" data-study="exit">Continue <kbd>Space</kbd></button>`;
  if (!deck.results.length)
    return `<div class="nothing"><h2>${deck.lesson ? 'All terms in this lesson learned' : 'All terms learned'}</h2>${button}</div>`;
  const rows = deck.ids
    .map((i) => {
      const { label, misses } = deck.results.find((r) => r.i === i);
      const days = schedule[wordKey(i)].due - localDay();
      const when = days < 1 || hasWord(i, 'queued') ? 'Now' : `In ${days} ${days === 1 ? 'day' : 'days'}`;
      return `<tr><td>${escapeCardText(wordName(i))}</td>
   <td><span class="res ${misses ? 'resultWrong' : 'resultRight'}">${ico(misses ? 'close' : 'tick')}${label}</span></td>
   <td>${when}</td></tr>`;
    })
    .join('');
  return `<div class="sessionDone"><h1>Session complete</h1>
  <table><thead><tr><th>Term</th><th>Result</th><th>Next review</th></tr></thead><tbody>${rows}</tbody></table>
  ${button}</div>`;
}
function showSession() {
  const { ids, queue, review, answer, results } = deck,
    i = queue[0];
  if (i == null) {
    hubEl.innerHTML = finishView();
    return;
  }
  const recall = review && !activePlan(i) && !answer;
  const content = answer
    ? entryMarkup(i, review ? 'review' : 'learn', answer)
    : recall
      ? recallView(i)
      : questionView(i);
  const canStar = answer || recall || deck.question?.mode === 'meaning';
  const controls = canStar ? `<div class="starControl">${flagBtn(i, 'starred')}<kbd>C</kbd></div>` : '';
  const head = `<div class="roundHead">
  <div class="backCount"><button data-study="exit" aria-label="Back to Vocabulary" title="Back to Vocabulary (Esc)" aria-keyshortcuts="Escape">${ico('chevron')}</button>
   <span>${review ? 'Review' : 'Learn'}</span><span class="roundCount" aria-label="Terms completed">${results.length} / ${ids.length}</span></div>
  <div class="roundTools">${controls}${$('language').parentElement.outerHTML.replace('id="language"', 'id="roundLanguage"')}</div>
 </div>`;
  hubEl.innerHTML = `${head}<div class="sessionInner ${recall ? 'recall' : answer ? 'graded' : 'testing'}">${content}</div>${footerView(recall, answer, results.length === ids.length)}`;
  const select = $('roundLanguage');
  select.value = $('language').value;
  select.onchange = () => {
    $('language').value = select.value;
    $('language').onchange();
    focusStudy();
  };
  const field = $('typedTerm');
  if (field) bindSpelling(field);
  syncStudyHeight();
}
function focusStudy() {
  linkTermButtons(hubEl);
  const current = hubEl.querySelector('.sessionInner,.sessionDone,.nothing');
  if (!current) return;
  current.tabIndex = -1;
  const entry = $('typedTerm');
  if (entry && matchMedia('(pointer:fine)').matches) entry.focus({ preventScroll: true });
  else current.focus({ preventScroll: true });
}
function refreshRound() {
  hideTerm();
  showSession();
  window.scrollTo({ top: 0, behavior: 'instant' });
  focusStudy();
}
function studyAction(action) {
  if (action === 'learn' || action === 'review') {
    startDeck(action);
    return;
  }
  if (action === 'exit' || action === 'all') {
    hubEl.classList.remove('shortStudy');
    hubEl.style.removeProperty('--study-height');
    if (action === 'all') {
      query = '';
      wordFilter = 'All';
    }
    deck = null;
    showVocabulary();
    window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }
  if (action === 'next') advanceTerm();
  if (action === 'reveal') assess(false, { skipped: true });
}
// Keep the shortcuts local to the visible round. Native editing and Tab navigation
// stay available. A held key cannot submit a second step or skip the explanation.
document.addEventListener('keydown', (e) => {
  if (
    !deck ||
    !hubIs('vocabulary') ||
    hubEl.hidden ||
    document.querySelector('dialog[open]') ||
    anchor ||
    e.defaultPrevented ||
    e.isComposing ||
    e.keyCode === 229 ||
    e.metaKey ||
    e.ctrlKey ||
    e.target.closest('select,textarea:not(#typedTerm),[contenteditable=true]')
  )
    return;
  const k = e.key.toLowerCase(),
    button = e.target.closest('button,summary,a');
  const typed = $('typedTerm');
  if (e.altKey) {
    if (typed && e.code === 'KeyT') {
      e.preventDefault();
      if (!e.repeat) toggleSpellingHint();
    }
    return;
  }
  if (typed && k === '?') {
    e.preventDefault();
    if (!e.repeat) studyAction('reveal');
    return;
  }
  if (e.target === typed && k !== 'escape') {
    if (k === 'enter' && e.repeat) e.preventDefault();
    return;
  }
  if (e.repeat) {
    if (k === ' ' || k === 'enter') e.preventDefault();
    return;
  }
  if (k === 'escape') {
    e.preventDefault();
    studyAction('exit');
    return;
  }
  if (button && (k === 'enter' || k === ' ') && button.matches(':focus-visible')) return;
  let action;
  if (!deck.queue.length) {
    if (k === ' ' || k === 'enter') action = () => studyAction('exit');
  } else if (k === 'c' && hubEl.querySelector('.starControl')) {
    action = () => hubEl.querySelector('.starControl button').click();
  } else if (deck.answer) {
    if (k === ' ' || k === 'enter') action = advanceTerm;
  } else if (!deck.question) {
    const value = { q: 'known', w: 'unsure', e: 'forgot' }[k];
    if (value) action = () => rateTerm(value);
  } else if (typed) {
    if (k === 'enter') action = submitContext;
    else if (e.key.length === 1 && !button) {
      typed.focus();
      if (k !== ' ') {
        typed.value += e.key;
        typed.dispatchEvent(new Event('input', { bubbles: true }));
      }
      e.preventDefault();
      return;
    }
  } else if (/^[1-4]$/.test(k)) {
    action = () => pickTerm(deck.question.choices[+k - 1]);
  } else if (k === ' ') action = () => studyAction('reveal');
  if (action) {
    e.preventDefault();
    action();
  }
});

function entryMarkup(i, mode, result) {
  const example = terms[i].usage.zh,
    drawer = mode === 'drawer';
  const sources = locationsFor(i);
  if (drawer) places = sources;
  else deck.sources = sources;
  const status = drawer
    ? `<span class="eyebrow">Vocabulary</span>`
    : result.skipped
      ? '<span class="verdict shown">Answer revealed</span>'
      : `<span class="verdict ${result.correct ? '' : 'missed'}">${ico(result.correct ? 'known' : 'close')}${result.correct ? 'Correct' : 'Incorrect'}</span>`;
  let feedback = '';
  if (result && !result.correct && !result.skipped) {
    const meaning = deck.question.mode === 'meaning';
    const response =
      result.typed != null
        ? escapeCardText(result.typed)
        : escapeCardText(meaning ? wordClue(result.pick) : wordName(result.pick));
    feedback = `<div class="chosen">Your answer · <span lang="${meaning ? 'zh-CN' : 'en'}">${response}</span></div>`;
  }
  const heading = `<h2 class="entryTitle" ${drawer ? 'id="detailTitle"' : ''}>${escapeCardText(wordName(i))}</h2>`;
  const actions = drawer
    ? `<div class="row">${flagBtn(i, 'starred')}<button class="toolBtn" data-close aria-label="Close details">${ico('close')}</button></div>`
    : `<div class="row entryActions">${flagBtn(i, 'queued', true)}</div>`;
  const usage = terms[i].usage;
  const exampleText = `<p lang="en">${wordExample(i, false)}</p>`;
  const guide = usage.translation
    ? `<p lang="zh-CN">${escapeCardText(usage.translation)}</p><details class="readingNote"><summary>Reading note</summary><p lang="zh-CN">${escapeCardText(example)}</p></details>`
    : `<p lang="zh-CN">${escapeCardText(example)}</p>`;
  const source = usage.ref
    ? sourceButton(usage.ref)
    : '<small lang="en" class="wordSource">Practice example</small>';
  const sourceLinks = sources
    .map(
      (place, n) =>
        `<button class="place" data-location="${n}"><span>${escapeCardText(place.label)}<small lang="${lessonLang()}">${escapeCardText(place.snippet)}</small></span>${ico('arrow')}</button>`
    )
    .join('');
  const firstHeading = drawer ? '<h3>Where it appears</h3>' : '<summary>Where it appears</summary>';
  return `<article class="entry">
  ${drawer ? '' : heading}
  <div class="between">${status}${actions}</div>
  ${drawer ? heading + `<div class="row entryActions">${flagBtn(i, 'queued', true)}${wordStatus(i, true)}</div>` : ''}
  ${feedback}
  <section class="entryMeaning" lang="zh-CN"><p><strong>${escapeCardText(terms[i].zh || wordName(i))}</strong> · ${escapeCardText(definition(i))}</p></section>
  <div class="entryExample">${figureFor(i)}<div>${exampleText}${guide}${source}</div></div>
  ${termReading(i, drawer)}
  ${sources.length ? (drawer ? `<section>${firstHeading}${sourceLinks}</section>` : `<details class="courseRefs">${firstHeading}${sourceLinks}</details>`) : ''}
 </article>`;
}

function termReading(i, drawer) {
  const term = terms[i],
    html = localized(term.explanation);
  const links = term.related
    .filter((id) => termById.has(id))
    .map(
      (id) =>
        `<button class="gloss" data-key="${esc(wordKey(termIndex.get(id)))}" aria-controls="termPop" aria-expanded="false">${esc(termById.get(id).name)}</button>`
    );
  const extra = term.examples
    .slice(1)
    .map(
      (x) =>
        `<p lang="en">${esc(x.en)}</p>${[x.translation, x.zh]
          .filter(Boolean)
          .map((v) => `<p lang="zh-CN">${esc(v)}</p>`)
          .join('')}${sourceButton(x.ref)}`
    )
    .join('');
  const refs = (term.sources || []).map(sourceButton).join(' ');
  const mentions = (term.mentions || []).map(sourceButton).filter(Boolean).join(' ');
  const pages = mentions ? `<p lang="en" class="wordSource">Term on page ${mentions}</p>` : '';
  let context = '';
  if (term.excerpt && enabled.lessons) {
    const book = lessons[term.excerpt.lesson],
      section = localized(book.document).find((n) => n.id === term.excerpt.section);
    scratch.innerHTML = section.html;
    const paragraphs = [...scratch.content.querySelectorAll('p')].map((p) => p.outerHTML).join('');
    context = `<p class="wordSource" lang="en">In context ${topicLink(book.id)}</p>${paragraphs}`;
  }
  if (term.contextFigure && enabled.lessons) {
    const book = lessons[term.contextFigure.lesson],
      figure = localized(book.document).find((n) => n.id === term.contextFigure.figure);
    if (term.excerpt?.lesson !== book.id)
      context += `<p class="wordSource" lang="en">In context ${topicLink(book.id)}</p>`;
    context += `<figure class="still notesFigure">${figure.image}<figcaption>${figure.caption || figure.html || ''}${sourceButton(book.refs[figure.ref])}</figcaption></figure>`;
  }
  const body = `<div class="prose termReading" lang="${lessonLang()}">${html}${extra}${context}${links.length ? `<p class="keyList">${links.join(' ')}</p>` : ''}${refs}${pages}</div>`;
  return drawer ? body : `<details class="readingNote"><summary>Learn more</summary>${body}</details>`;
}

;
let anchor = null,
  lookupY = 0;
const pop = $('termPop');
function hideTerm() {
  if (anchor) {
    anchor.setAttribute('aria-expanded', 'false');
    anchor
      .closest('.quoted')
      ?.querySelectorAll('.paired')
      .forEach((b) => b.classList.remove('paired'));
  }
  anchor = null;
  pop.hidden = true;
}
// Keep the entire sentence visible when there is room. On small screens
// reserve the current line before reducing the height of the lookup.
function sentenceBox(term, rect) {
  const root = term.closest('p,blockquote,li,h2,h3,figcaption');
  if (!root || root.querySelector('svg,textarea,select')) return rect;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const sentence = document.createRange();
  sentence.selectNodeContents(root);
  let pastTerm = false;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (term.contains(node)) {
      pastTerm = true;
      continue;
    }
    const marks = node.data.matchAll(/[。！？!?]|\.(?=\s|$)/g);
    for (const match of marks) {
      if (pastTerm) {
        sentence.setEnd(node, match.index + 1);
        return sentence.getBoundingClientRect();
      }
      sentence.setStart(node, match.index + 1);
    }
  }
  return pastTerm ? sentence.getBoundingClientRect() : rect;
}
function positionTerm() {
  if (!anchor) return;
  pop.classList.remove('compact');
  pop.style.maxHeight = '';
  const a = anchor.getBoundingClientRect(),
    w = pop.offsetWidth,
    h = pop.offsetHeight;
  const left = Math.max(
    16,
    Math.min(a.left + a.width / 2 - w / 2, document.documentElement.clientWidth - w - 16)
  );
  const ceiling = document.querySelector('header').offsetHeight + (shortScreen.matches ? 46 : 0);
  const sentence = sentenceBox(anchor, a);
  const area = sentence.top - h - 16 >= ceiling || sentence.bottom + 20 + h <= innerHeight ? sentence : a;
  const below = area.top - h - 16 < ceiling;
  if (h >= window.innerHeight - 31 || (below && area.bottom + 12 + h > window.innerHeight - 8)) {
    pop.classList.add('compact');
    pop.style.left = left + 'px';
    const above = a.top - ceiling,
      under = innerHeight - a.bottom;
    const onTop = above > under;
    const room = Math.max(80, (onTop ? above : under) - 22);
    pop.style.maxHeight = room + 'px';
    pop.style.top = (onTop ? a.top - pop.offsetHeight - 12 : a.bottom + 12) + 'px';
    return;
  }
  pop.classList.toggle('below', below);
  pop.style.left = left + 'px';
  pop.style.top = (below ? area.bottom + 12 : area.top - h - 12) + 'px';
  pop.style.setProperty('--anchor', Math.min(w - 24, Math.max(24, a.left + a.width / 2 - left)) + 'px');
}

// A compact lookup above the selected word and a full dictionary entry on the right.
let lookupId = null,
  backTo = null,
  places = [];
function figureFor(i) {
  const item = terms[i];
  return item.illustration
    ? `<figure class="termFigure"><img alt="${esc(item.name)}" src="${item.illustration}"></figure>`
    : '';
}
function dockDefinition() {
  detail.classList.remove('fromLeft', 'sheet', 'above');
  if (!backTo?.isConnected) return;
  const source = backTo.getBoundingClientRect(),
    bubble = anchor === backTo && !pop.hidden ? pop.getBoundingClientRect() : source;
  const w = document.documentElement.clientWidth,
    h = innerHeight;
  const left = Math.min(source.left, bubble.left),
    right = Math.max(source.right, bubble.right);
  if (w - right >= 476) return;
  if (left >= 476) {
    detail.classList.add('fromLeft');
    return;
  }
  const top = Math.min(source.top, bubble.top),
    bottom = h - Math.max(source.bottom, bubble.bottom);
  let above = top > bottom,
    room = Math.max(top, bottom) - 10;
  if (room < Math.min(245, h * 0.36)) {
    above = source.top > h - source.bottom;
    room = Math.max(source.top, h - source.bottom) - 14;
  }
  detail.classList.add('sheet');
  detail.classList.toggle('above', above);
  detail.style.setProperty('--room', Math.max(135, room) + 'px');
}
// Follow terms inside an example without losing the original lookup or scroll.
let detailTrail = [],
  initialWord = null;
function drawDetail(i) {
  lookupId = i;
  detail.innerHTML = entryMarkup(i, 'drawer');
  const main = detail.querySelector('.entry');
  main.dataset.ref = terms[i].lesson;
  linkTermButtons(main);
  for (const el of main.querySelectorAll('.entryExample p,.entryMeaning p,.termReading p')) markTerms(el);
  for (const link of main.querySelectorAll('.gloss')) {
    if (link.dataset.key === wordKey(i)) {
      link.replaceWith(link.textContent);
      continue;
    }
    link.removeAttribute('aria-controls');
    link.removeAttribute('aria-expanded');
    link.dataset.related = link.dataset.key;
  }
  if (detailTrail.length) {
    const back = document.createElement('button');
    back.className = 'link wordBack';
    back.textContent = '← ' + wordName(detailTrail.at(-1).i);
    main.querySelector('.eyebrow').replaceWith(back);
    back.onclick = returnDefinition;
  }
}
function returnDefinition() {
  const prev = detailTrail.pop();
  drawDetail(prev.i);
  detail.scrollTop = prev.scroll;
  const focus = detail.querySelectorAll('[data-related]')[prev.index];
  focus?.focus({ preventScroll: true });
}
function openDetail(i, origin) {
  initialWord = i;
  detailTrail = [];
  backTo = origin;
  if (anchor !== origin) hideTerm();
  drawDetail(i);
  dockDefinition();
  detail.showModal();
  detail.scrollTop = 0;
}
detail.addEventListener('cancel', (e) => {
  if (detailTrail.length) {
    e.preventDefault();
    returnDefinition();
  }
});
detail.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b?.dataset.related) {
    e.stopPropagation();
    const index = [...detail.querySelectorAll('[data-related]')].indexOf(b);
    detailTrail.push({ i: lookupId, scroll: detail.scrollTop, index });
    drawDetail(wordIds.get(b.dataset.related));
    detail.scrollTop = 0;
    detail.querySelector('.wordBack').focus({ preventScroll: true });
    return;
  }
  if (b?.dataset.location != null) {
    hideTerm();
    jumpWord(places[+b.dataset.location]);
    return;
  }
  const r = detail.getBoundingClientRect();
  const outside =
    e.target === detail &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
  if (b?.hasAttribute('data-close') || outside) detail.close();
});
detail.addEventListener('close', () => {
  lookupId = initialWord;
  detailTrail = [];
  if (backTo?.isConnected) backTo.focus({ preventScroll: true });
  if (hubIs('vocabulary') && !deck && wordFilter !== 'All' && backTo) {
    const filter = { Starred: 'starred', 'In review': 'queued', Learned: 'learned' }[wordFilter];
    if (!hasWord(lookupId, filter)) {
      hideTerm();
      renderRows();
    }
  }
  backTo = null;
});
window.addEventListener('resize', () => {
  if (detail.open) dockDefinition();
});

document.addEventListener('click', (e) => {
  const b = e.target.closest('.gloss');
  if (!b) return;
  if (anchor === b) {
    hideTerm();
    return;
  }
  hideTerm();
  const i = wordIds.get(b.dataset.key);
  if (i == null) return;
  anchor = b;
  lookupId = i;
  lookupY = scrollY;
  b.closest('.quoted')
    ?.querySelectorAll('.gloss')
    .forEach((term) => {
      if (term !== b && term.dataset.key === b.dataset.key) term.classList.add('paired');
    });
  $('termName').textContent = wordName(i);
  const ref = b.closest('[data-ref]')?.dataset.ref || topics[currentLesson]?.lessons[0];
  $('termDef').innerHTML =
    '<strong>' +
    esc(terms[i].zh || wordName(i)) +
    '</strong>' +
    esc(localeText(terms[i].contexts?.[ref], 'zh') || definition(i));
  $('popActions').innerHTML =
    flagBtn(i, 'starred') +
    `<button class="toolBtn" id="closeTerm" aria-label="Close definition">${ico('close')}</button>`;
  $('closeTerm').onclick = () => {
    anchor?.focus({ preventScroll: true });
    hideTerm();
  };
  $('popQueue').innerHTML = flagBtn(i, 'queued', true);
  b.setAttribute('aria-expanded', 'true');
  pop.hidden = false;
  positionTerm();
});
$('moreTerm').onclick = () => openDetail(lookupId, anchor);
document.addEventListener('click', (e) => {
  if (
    anchor &&
    !detail.open &&
    !e.composedPath().includes(detail) &&
    !e.composedPath().includes(pop) &&
    !e.target.closest('.gloss')
  )
    hideTerm();
});
document.addEventListener('keydown', (e) => {
  if (!anchor || detail.open) return;
  if (e.key === 'Escape') {
    anchor.focus({ preventScroll: true });
    hideTerm();
  } else if (e.key === 'Tab' && e.target === anchor && !e.shiftKey) {
    e.preventDefault();
    $('popActions').firstElementChild.focus({ preventScroll: true });
  } else if (e.key === 'Tab' && e.target === $('moreTerm') && !e.shiftKey) {
    anchor.focus({ preventScroll: true });
    hideTerm();
  }
});
window.addEventListener('resize', positionTerm);
window.addEventListener(
  'scroll',
  () => {
    if (!anchor || detail.open) return;
    if (Math.abs(scrollY - lookupY) > 14) hideTerm();
    else positionTerm();
  },
  { passive: true }
);

function locationsFor(i) {
  const term = terms[i],
    key = wordKey(i),
    list = [];
  const add = (id, ref, snippet, at) =>
    list.push({
      id,
      ref,
      key,
      at,
      label: numberOf(id) + ' ' + topicName(id),
      snippet: snippet.replaceAll('//', ' ').slice(0, 220),
    });
  if (!wordTopics.has(i))
    wordTopics.set(
      i,
      topicIds.filter((id) => topicTerms(id).includes(i))
    );
  const ids = [
    ...new Set([
      currentLesson,
      ...(wordTopics.get(i).includes(profile.last) ? [profile.last] : []),
      ...wordTopics.get(i),
      ...(term.lessons || []),
    ]),
  ].filter(Boolean);
  for (const id of ids) {
    const t = topics[id],
      sample = [...t.goals, ...t.paragraphs, ...t.quotes.map((q) => [q.en, q.zh])]
        .map(tr)
        .map(plain)
        .find((s) => [...vocabularyIn(s, lessons[t.lessons[0]])].some((v) => v.t === term));
    if (id === currentLesson) {
      const hits = Array.from($('selectedCourse').querySelectorAll('button.gloss')).filter(
        (b) => b.dataset.key === key && b.getClientRects().length
      );
      for (const [at, b] of hits.slice(0, 2).entries())
        add(id, null, b.closest('p,li,h2,figcaption,blockquote')?.textContent || sample || term.usage.en, at);
      if (hits.length) continue;
    }
    if (sample || (topicTerms(id).includes(i) && figureFor(i))) add(id, null, sample || term.usage.en, 0);
    else {
      const ref = t.lessons.find((k) => term.lessons?.includes(k) || lessons[k].terms.includes(term.id));
      if (ref) add(id, ref, term.usage.en, 0);
    }
    if (list.length >= 6) break;
  }
  return list;
}
let pendingWord;
function jumpWord(place) {
  if (!place) return;
  if (detail.open) detail.close();
  hideTerm();
  pendingWord = place;
  if (currentLesson === place.id) focusWord();
  else location.hash = 'lesson/' + place.id;
}
function focusWord() {
  const target = pendingWord;
  if (!target) return;
  pendingWord = null;
  const area = $('selectedCourse');
  const hits = Array.from(area.querySelectorAll('.gloss')).filter(
    (b) => b.dataset.key === target.key && b.getClientRects().length
  );
  const b = hits[target.at] || hits[0] || $('lessonTitle');
  b.scrollIntoView({ block: 'center', behavior: 'instant' });
  b.focus({ preventScroll: true });
  b.classList.add('found');
  setTimeout(() => b.classList.remove('found'), 2200);
}

;
let pdfEngine = null,
  docPromises = new Map();
function pdfAPI() {
  if (!pdfEngine)
    pdfEngine = import(resource('pdf', 'text/javascript')).then((m) => {
      m.GlobalWorkerOptions.workerSrc = resource('worker', 'text/javascript');

      // In a local file, PDF.js normally starts a wrapper that imports a second
      // blob URL. Some engines reject that nested import on opaque file origins.
      // Start the bundled worker directly and wait for PDF.js to announce readiness.
      // We own one port for the page. Each document destroys its own transport.
      if (location.protocol === 'file:')
        return (async () => {
          const src = m.GlobalWorkerOptions.workerSrc;
          let port;
          try {
            port = new Worker(src, { type: 'module' });
            await new Promise((resolve, reject) => {
              const stop = () => {
                clearTimeout(timer);
                port.removeEventListener('message', ready);
                port.removeEventListener('error', fail);
              };
              function ready(e) {
                if (e.data?.action !== 'ready') return;
                stop();
                resolve();
              }
              function fail() {
                stop();
                reject(new Error('PDF worker unavailable'));
              }
              const timer = setTimeout(fail, 4500);
              port.addEventListener('message', ready);
              port.addEventListener('error', fail);
            });
            const worker = new m.PDFWorker({ port, verbosity: 0 });
            return { getDocument: (options) => m.getDocument({ ...options, worker }) };
          } catch {
            port?.terminate();
            // Use the built-in local decoder on the main thread if workers are disabled.
            await import(src);
            return m;
          }
        })();
      return m;
    });
  return pdfEngine;
}
async function openPDF(a) {
  const pdf = await pdfAPI();
  const task = pdf.getDocument({
    data: a,
    useSystemFonts: true,
    isEvalSupported: false,
    enableScripting: false,
    useWasm: false,
    stopAtErrors: false,
    verbosity: 0,
  });
  try {
    return await task.promise;
  } catch (err) {
    await task.destroy().catch(() => {});
    throw err;
  }
}
// In the bundled PDF.js 6 the loading task owns the worker.
const closePDF = (doc) => doc.loadingTask.destroy();
// Evict workers as well as document data, but let visible, in-flight pages
// finish. Entries are retired by object identity, including after a restore.
function retirePDF(record) {
  record.retired = true;
  if (!record.refs && !record.closing) {
    record.closing = true;
    record.ready.then(closePDF).catch(() => {});
  }
}
function clearBooks() {
  for (const v of docPromises.values()) retirePDF(v);
  docPromises.clear();
}
function borrowPDF(k) {
  let rec = docPromises.get(k);
  if (rec) docPromises.delete(k);
  else {
    rec = { refs: 0, retired: false, closing: false };
    rec.ready = sourceBytes(k)
      .then(openPDF)
      .catch((e) => {
        if (docPromises.get(k) === rec) docPromises.delete(k);
        throw e;
      });
  }
  rec.refs++;
  docPromises.set(k, rec);
  while (docPromises.size > 4) {
    const [old, doc] = docPromises.entries().next().value;
    docPromises.delete(old);
    retirePDF(doc);
  }
  return rec;
}
async function drawPage(el) {
  const item = borrowPDF(el.dataset.pdf);
  try {
    const pdf = await item.ready;
    if (!el.isConnected) return;
    const p = await pdf.getPage(+el.dataset.page);
    const v = p.getViewport({ scale: 1 });
    const target = el.dataset.big
      ? Math.min(3600, Math.max(1150, el.parentNode.clientWidth * Math.min(2, devicePixelRatio || 1)))
      : Math.min(880, Math.max(420, el.parentNode.clientWidth * 1.8));
    // Course figures may select a rectangle in page coordinates. Crop at
    // render time to keep the same original in the reader and the lab.
    const [x, y, w, h] = el.dataset.box ? el.dataset.box.split(',').map(Number) : [0, 0, v.width, v.height];
    if (!(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= v.width + 0.01 && y + h <= v.height + 0.01))
      throw Error('超出原图范围');
    const scale = target / w;
    const vp = p.getViewport({ scale, offsetX: -x * scale, offsetY: -y * scale });
    el.width = Math.round(w * scale);
    el.height = Math.round(h * scale);
    await p.render({ canvasContext: el.getContext('2d'), viewport: vp, background: 'white' }).promise;
    el.classList.add('loaded');
    el.parentNode.classList.add('ready');
  } finally {
    if (--item.refs === 0 && item.retired) retirePDF(item);
  }
}
const docLabel = (d) => esc(data.docs[d].label);
function sourceButton(ref) {
  if (!ref) return '';
  if (ref.length === 2)
    return `<a class="source" target="_blank" rel="noopener noreferrer" href="${esc(ref[1])}">${esc(ref[0])} ↗</a>`;
  const [d, p, e] = ref;
  if (!data.docs?.[d]) {
    if (!data.sourceLabels?.[d]) return '';
    return `<small class="printSource" lang="en">${esc(data.sourceLabels[d])} · p. ${p}${e && e !== p ? '–' + e : ''}</small>`;
  }
  return `<button class="source" data-source="${d}:${p}" lang="en" aria-label="Open ${docLabel(d)}, page ${p}">${ico('book')} ${docLabel(d)} · p. ${p}${e && e !== p ? '–' + e : ''}</button>`;
}
const material = $('material');
function openPage(d, p) {
  const doc = data.docs[d],
    n = doc.pages;
  const guide = data.figures[d + ':' + p];
  const corrections = data.corrections.filter((c) => c.ref[0] === d && c.ref[1] <= p && c.ref[2] >= p);
  material.innerHTML = `<div class="between"><h2 id="bookTitle">${docLabel(d)}</h2><button class="toolBtn" aria-label="Close source">${ico('close')}</button></div>
 <div class="between pager"><button class="link" ${p <= 1 ? 'disabled' : ''}>← Previous</button>
 <label>Page <input type="number" value="${p}" min="1" max="${n}"> / ${n}</label>
 <button class="link" ${p === n ? 'disabled' : ''}>Next →</button></div>
 <div class="paper"><small>Opening page…</small><canvas aria-label="${docLabel(d)} · Page ${p}" data-big="1" data-pdf="${d}" data-page="${p}"></canvas></div>
 ${guide ? `<details><summary>Check your understanding</summary><p lang="zh-CN">${esc(guide.q)}</p><details><summary>Show answer</summary><p lang="zh-CN">${esc(guide.a)}</p></details></details>` : ''}
 ${corrections.map((c) => `<details open><summary>Source note · ${esc(c.title)}</summary><p lang="zh-CN">${esc(c.text)}</p><a target="_blank" rel="noopener noreferrer" href="${esc(c.url)}">${esc(c.check)} ↗</a></details>`).join('')}
 <button class="link download">Download PDF ${ico('arrow')}</button>`;
  if (!material.open) material.showModal();
  material.scrollTop = 0;
  material.querySelector('.toolBtn').onclick = () => material.close();
  const [prev, next] = material.querySelectorAll('.pager button');
  prev.onclick = () => openPage(d, p - 1);
  next.onclick = () => openPage(d, p + 1);
  const input = material.querySelector('input');
  input.onchange = () => {
    if (input.value && input.validity.valid) openPage(d, +input.value);
    else input.value = p;
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter') input.blur();
  };
  material.querySelector('.download').onclick = () => downloadMaterial(d, doc);
  const canvas = material.querySelector('canvas'),
    status = canvas.previousElementSibling;
  drawPage(canvas)
    .then(() => status.remove())
    .catch(() => (status.textContent = 'Preview unavailable. Use Download PDF below.'));
}
document.addEventListener('click', (event) => {
  const cite = event.target.closest('[data-citation]');
  if (cite) {
    const item = cite.dataset.termRef
      ? termById.get(cite.dataset.termRef)
      : lessons[cite.dataset.lessonRef || currentLesson];
    const r = item?.refs[cite.dataset.citation];
    if (r?.length === 3 && data.docs?.[r[0]]) openPage(r[0], r[1]);
    else if (r?.length === 2) window.open(r[1], '_blank', 'noopener,noreferrer');
    return;
  }
  const b = event.target.closest('button[data-source]');
  if (!b) return;
  const [d, p] = b.dataset.source.split(':');
  openPage(d, Number(p));
});
for (const modal of [material, $('transfer')])
  modal.addEventListener('click', (e) => {
    const r = modal.getBoundingClientRect();
    if (
      e.target === modal &&
      (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    )
      modal.close();
  });

;
// One objective grader is shared by practice, cards, retrieval, exams and the notebook.
function question(id) {
  const item = bank.get(id);
  if (!item) throw Error('Unknown question ' + id);
  const text = zh && item.zh ? item.zh : item;
  return { ...item, ...text, why: text.why || item.explain };
}
function lessonForAttempt(key) {
  return bank.get(key)?.lesson || '';
}
function testItems(topic) {
  if (!topic) return activeQuestions;
  if (topic === 'due') return dueQuestions();
  if (topic.startsWith('one/')) return bank.has(topic.slice(4)) ? [topic.slice(4)] : [];
  if (topic.startsWith('concept/'))
    return activeQuestions.filter((k) => bank.get(k).concepts.includes(topic.slice(8)));
  const entry = topic.startsWith('ap/') ? examEntries.get(topic.slice(3)) : null;
  return activeQuestions.filter((key) => {
    const q = bank.get(key);
    return entry
      ? entry.questions?.includes(key) ||
          q.concepts.includes(entry.id) ||
          q.lessons?.some((l) => entry.main?.includes(l))
      : q.lessons?.includes(topic);
  });
}
function correctAnswer(q, selection) {
  if (q.type === 'mcq') return Number.isSafeInteger(selection) && selection === q.answer;
  if (q.type === 'short') {
    if (typeof selection !== 'string' || !selection.trim() || selection.length > 160) return false;
    const norm = (s) => (q.caseSensitive ? s : s.toLowerCase()).normalize('NFC').trim();
    if (q.tolerance != null) {
      const value = selection.trim();
      return (
        /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(value) &&
        Number.isFinite(Number(value)) &&
        q.answer.some((x) => Math.abs(Number(value) - Number(x)) <= q.tolerance)
      );
    }
    return q.answer.some((x) => norm(x) === norm(selection));
  }
  return (
    Array.isArray(selection) &&
    selection.length === q.answer.length &&
    selection.every((v, i) => v === q.answer[i])
  );
}
function validSelection(q, value) {
  if (q.type === 'mcq') return Number.isInteger(value) && value >= 0 && value < q.options.length;
  if (q.type === 'short') return typeof value === 'string' && value.trim().length > 0 && value.length <= 160;
  return (
    Array.isArray(value) &&
    value.length === q.answer.length &&
    new Set(value).size === q.answer.length &&
    value.every((i) => Number.isInteger(i) && i >= 0 && i < q.answer.length)
  );
}
function scoreQuestion(key, selection) {
  const q = question(key);
  if (!validSelection(q, selection)) throw Error('Invalid response');
  const correct = correctAnswer(q, selection);
  recordAnswer(key, selection, correct);
  return { pick: selection, correct, graded: true };
}
function tableFor(q) {
  const image = q.image
    ? `<figure class="questionImage"><img alt="${esc(q.alt)}" src="${esc(q.image)}">${q.caption ? `<figcaption>${esc(q.caption)}</figcaption>` : ''}</figure>`
    : '';
  if (!q.table) return image;
  return (
    image +
    '<div class="qtable" role="region" aria-label="Question data" tabindex="0"><table>' +
    q.table
      .map(
        (row, i) =>
          '<tr>' +
          row
            .map((v, j) => {
              const tag = !i || !j ? 'th' : 'td';
              return '<' + tag + '>' + esc(v) + '</' + tag + '>';
            })
            .join('') +
          '</tr>'
      )
      .join('') +
    '</table></div>'
  );
}
function examGuide(key) {
  const rows = bank.get(key)?.guide;
  if (!rows?.length) return '';
  return (
    '<details class="examGuide"><summary>Read the question in English</summary>' +
    rows
      .map(([en, cn]) => '<p><b>' + esc(en) + '</b> <span lang="zh-CN">' + esc(cn) + '</span></p>')
      .join('') +
    '</details>'
  );
}
function responseMarkup(q, s, mode) {
  if (q.type === 'short') {
    return `<form class="shortAnswer"><label>Answer <input type="text" maxlength="160" autocomplete="off" autocapitalize="off" required value="${esc(s.pick ?? '')}" ${s.graded ? 'disabled' : ''}> ${esc(q.unit || '')}</label>
  ${s.graded ? `<strong>Accepted answer · ${esc(q.answer[0])} ${esc(q.unit || '')}</strong>` : '<button class="primary">Check answer</button>'}</form>`;
  }
  if (q.type !== 'mcq') return challengeMarkup(q, s);
  return `<div class="${mode === 'retry' ? 'tryOptions' : 'cardOptions'} ${q.options.some((v) => v.length > 25) ? 'long' : ''}" role="group" aria-label="Answer choices">${q.options.map((x, j) => `<button class="option ${s.graded ? (j === q.answer ? 'good' : j === s.pick ? 'bad' : '') : ''}" data-choice="${j}" data-answer="${j}" ${s.graded ? 'disabled' : ''}><b>${String.fromCharCode(65 + j)}</b><span>${esc(x)}</span></button>`).join('')}</div>`;
}
function bindResponse(root, key, s, finish, track = () => {}) {
  const q = question(key);
  if (s.graded) {
    showChoiceMarks(root);
    return;
  }
  function grade(value) {
    if (s.graded || !validSelection(q, value)) return;
    Object.assign(s, scoreQuestion(key, value));
    finish(true);
  }
  if (q.type === 'short') {
    const form = root.querySelector('.shortAnswer'),
      field = form.querySelector('input');
    form.onsubmit = (e) => {
      e.preventDefault();
      grade(field.value.trim());
    };
    field.oninput = () => {
      s.pick = field.value;
      track();
    };
  } else if (q.type !== 'mcq') bindChallenge(root, q, s, grade, track);
  else
    for (const btn of root.querySelectorAll('[data-choice]'))
      btn.onclick = () => grade(Number(btn.dataset.choice));
}
function feedbackFor(key, s) {
  if (!s.graded) return '';
  const q = question(key),
    status = s.viewing ? '<div class="cardResult missed">Previous attempt</div>' : resultText(s.correct);
  return status + `<p class="reason">${esc(q.why)}</p>` + examGuide(key);
}
function questionIntro(q) {
  return `${q.source && q.origin !== 'legacy' && q.group !== 'foundation' ? `<small class="questionSource">${esc(q.source)}</small>` : ''}
 ${q.stimulus ? `<p class="stimulus">${esc(q.stimulus)}</p>` : ''}
 <h3 class="cardPrompt" tabindex="-1">${esc(q.q)}</h3>${tableFor(q)}`;
}
function nextFocus(root, selector) {
  const next = root.querySelector(selector);
  if (!next) return;
  next.focus({ preventScroll: true });
  if (next.getBoundingClientRect().bottom > innerHeight - 12)
    next.scrollIntoView({ block: 'nearest', behavior: 'instant' });
}

;
function challengeMarkup(q, s) {
  const labels = q.pairs.map((p) => p[0]);
  s.tokenOrder ??= shuffleIds(labels.map((_, i) => i));
  if (s.tokenOrder.join() === q.answer.join()) s.tokenOrder.reverse();
  const places = s.graded
    ? Array.isArray(s.pick)
      ? s.pick
      : previousPlacement(s.pick, q.answer.length)
    : (s.slots ??= Array(labels.length).fill(null));
  return `<div class="challenge">
 ${s.graded ? '' : `<div class="tokens">${s.tokenOrder.map((i) => `<button draggable="true" class="token" aria-pressed="${s.selected === i}" data-token="${i}">${esc(labels[i])}</button>`).join('')}</div>`}
 <div class="positions">${q.pairs
   .map((p, i) => {
     const a = places[i];
     return `<div class="targetRow"><button class="target ${s.graded ? (a === q.answer[i] ? 'good' : 'bad') : ''}" aria-label="Position ${i + 1} · ${esc(labels[a] || 'Empty')}" data-position="${i}" ${s.graded ? 'disabled' : ''}>${esc(labels[a] || 'Place here')}</button>
  <span>${esc(p[1])}${s.graded && a !== q.answer[i] ? `<strong>${esc(labels[q.answer[i]])}</strong>` : ''}</span></div>`;
   })
   .join('')}</div>
 ${s.graded ? '' : `<button class="primary checkPairs" ${places.includes(null) ? 'disabled' : ''}>Check answer</button>`}</div>`;
}
function bindChallenge(root, q, s, grade, track) {
  const wrapper = root.querySelector('.challenge'),
    tokens = [...wrapper.querySelectorAll('[data-token]')],
    rows = [...wrapper.querySelectorAll('[data-position]')];
  const check = wrapper.querySelector('.checkPairs');
  function paint() {
    for (const b of tokens) {
      const i = +b.dataset.token;
      b.setAttribute('aria-pressed', i === s.selected);
      b.classList.toggle('placed', s.slots.includes(i));
    }
    rows.forEach((b, i) => {
      b.textContent = q.pairs[s.slots[i]]?.[0] || 'Place here';
      b.setAttribute('aria-label', 'Position ' + (i + 1) + ' · ' + b.textContent);
    });
    check.disabled = s.slots.includes(null);
  }
  function assign(index, value) {
    const old = s.slots.indexOf(value);
    if (old >= 0) s.slots[old] = s.slots[index];
    s.slots[index] = value ?? null;
    s.selected = null;
    paint();
    track();
  }
  tokens.forEach((b) => {
    const i = +b.dataset.token;
    b.onclick = () => {
      s.selected = s.selected === i ? null : i;
      paint();
    };
    b.ondragstart = (e) => {
      e.dataTransfer.setData('text/plain', String(i));
      s.selected = i;
      paint();
    };
  });
  rows.forEach((b, i) => {
    b.onclick = () => assign(i, s.selected);
    b.ondragover = (e) => e.preventDefault();
    b.ondrop = (e) => {
      e.preventDefault();
      if (s.selected != null) assign(i, s.selected);
    };
  });
  check.onclick = () => {
    if (!s.slots.includes(null)) grade([...s.slots]);
  };
  paint();
}
// Legacy backups stored a zero-based permutation rank.
function previousPlacement(rank, count) {
  if (!Number.isInteger(rank) || rank < 0) return [];
  const remaining = Array.from({ length: count }, (_, i) => i),
    indices = [];
  for (let radix = 1; radix <= count; radix++) {
    indices.unshift(rank % radix);
    rank = Math.floor(rank / radix);
  }
  return rank ? [] : indices.map((i) => remaining.splice(i, 1)[0]);
}

;
// A card renderer never owns the study record or page navigation.
const cardRenderers = new Map(),
  cardCleanup = new Map();
let stopPlayback = () => {};
function disposeCards(area) {
  for (const [el, dispose] of cardCleanup) {
    if (!el.isConnected || area?.contains(el)) {
      dispose();
      cardCleanup.delete(el);
    }
  }
}
function cardState(card) {
  const key = card.id,
    version = card.stateVersion || card.revision || 1;
  const prior = profile.cards[key];
  if (!cardStates.has(key))
    cardStates.set(key, prior?.version === version ? structuredClone(prior.value) : {});
  return cardStates.get(key);
}
function saveCard(card, value, defer = false) {
  safeTree(value);
  const raw = JSON.stringify(value);
  if (raw.length > 65536) return false;
  profile.cards[card.id] = { version: card.stateVersion || card.revision || 1, value: JSON.parse(raw) };
  return defer || saveStudy();
}
function mountCard(slot, card, instance, append = false) {
  const render = cardRenderers.get(card.mode),
    interactive = card.mode !== 'practice';
  if (!render) throw Error('Unknown card renderer ' + card.mode);
  if (!append) disposeCards(slot);
  const el = document.createElement('section');
  const name = document.getElementById(card.id) ? 'slot-' + card.id + '-' + slot.dataset.cardSlot : card.id;
  el.id = name;
  el.className = 'card lessonCard ' + (interactive ? 'interactive' : 'question');
  el.dataset.type = card.type;
  el.dataset.kind = card.mode;
  el.dataset.cardId = card.id;
  el.setAttribute('aria-labelledby', name + '-title');
  el.innerHTML = `<div class="labHeading"><span class="labType" title="${interactive ? 'Interactive' : 'Question'}">${ico(interactive ? 'sliders' : 'note')}</span>
  <h2 class="labTitle" id="${name}-title">${esc(localized(card.title))}</h2><span class="step"></span></div><div class="cardContent cardBody"></div>`;
  if (append) slot.append(el);
  else slot.replaceChildren(el);
  const state = instance || cardState(card);
  const persist = (defer = false) => (instance ? card.change?.(state) : saveCard(card, state, defer));
  const cleanup = render(el.querySelector('.cardContent'), card, state, persist);
  if (typeof cleanup === 'function') cardCleanup.set(el, cleanup);
  return el;
}
function questionCard(key) {
  const item = bank.get(key);
  return {
    mode: 'practice',
    id: 'inline-' + key,
    type: item.type,
    title: 'Try it yourself',
    items: [key],
    revision: item.revision || 1,
  };
}
cardRenderers.set('practice', (root, card, state, persist) => {
  const { items } = card;
  if (!Number.isSafeInteger(state.pos) || !items[state.pos]) state.pos = 0;
  state.response ??= {};
  function draw() {
    const key = items[state.pos],
      q = question(key),
      more = state.pos + 1 < items.length;
    if (state.question !== key || state.revision !== (q.revision || 1)) {
      state.question = key;
      state.response = {};
      state.revision = q.revision || 1;
    }
    const s = state.response;
    root.dataset.ref = q.lesson;
    root.closest('.lessonCard').querySelector('.step').textContent =
      `Question ${state.pos + 1} of ${items.length}`;
    root.innerHTML =
      questionIntro(q) +
      responseMarkup(q, s, 'card') +
      `<div role="status">${feedbackFor(key, s)}</div>
  ${s.graded ? `<div class="cardFoot">${root.closest('#practice') ? topicLink(q.lesson) : ''}<button class="${more ? 'primary' : 'link restart'}">${more ? 'Next question' : card.end ? 'Finish' : 'Start over'} ${ico(more ? 'arrow' : 'again')}</button></div>${card.review ? reviewNote(key) : ''}` : ''}`;
    root.querySelectorAll('.stimulus,.cardPrompt,.reason,.examGuide p').forEach(markTerms);
    bindResponse(
      root,
      key,
      s,
      () => {
        card.scored?.(key, s);
        persist();
        draw();
        nextFocus(root, '.cardFoot button');
      },
      persist
    );
    if (s.graded)
      root.querySelector('.cardFoot button').onclick = () => {
        if (!more && card.end) {
          card.end();
          return;
        }
        state.pos = more ? state.pos + 1 : 0;
        state.response = {};
        state.question = items[state.pos];
        card.move?.(items[state.pos]);
        draw();
        persist();
        root.querySelector('.cardPrompt').focus({ preventScroll: true });
        if (root.getBoundingClientRect().top < 150)
          root.closest('.lessonCard').scrollIntoView({ block: 'start', behavior: 'instant' });
      };
  }
  draw();
});

;
// The controls and caption stay in the parent document so keyboard navigation,
// word lookup and the reader's typography are shared by every frame source.
function timeline(root, card, state, persist, change) {
  const frames = card.frames;
  const control = document.createElement('div');
  control.className = 'frameStepper';
  control.innerHTML = `<button class="link" aria-label="Previous step">←</button>
 <input type="range" aria-label="Figure step" min="0" max="${frames.length - 1}">
 <button class="link" aria-label="Next step">→</button>`;
  root.append(control);
  const [prev, next] = control.querySelectorAll('button'),
    slider = control.querySelector('input');
  const text = document.createElement('div');
  text.className = 'frameText';
  text.setAttribute('aria-live', 'polite');
  root.append(text);
  control.hidden = frames.length < 2;
  function caption(title, body) {
    text.innerHTML =
      (title ? '<h4>' + esc(title) + '</h4>' : '') +
      (body || '')
        .split('//')
        .filter(Boolean)
        .map((x) => '<p>' + esc(x) + '</p>')
        .join('');
    markTerms(text);
    if (state.pos >= 0) slider.setAttribute('aria-valuetext', title || `Step ${state.pos + 1}`);
  }
  function draw(i, save = true) {
    if (!frames[i]) i = 0;
    state.pos = i;
    slider.value = i;
    prev.disabled = i === 0;
    next.disabled = i === frames.length - 1;
    root.closest('.lessonCard').querySelector('.step').textContent = `Step ${i + 1} of ${frames.length}`;
    const frame = frames[i];
    caption(localized(frame.label), localized(frame.caption));
    change(i, frame);
    if (save) persist();
  }
  prev.onclick = () => draw(state.pos - 1);
  next.onclick = () => draw(state.pos + 1);
  slider.oninput = () => draw(+slider.value);
  let stop = () => {};
  if (card.type === 'animation' && frames.length > 1) {
    const play = document.createElement('button');
    play.className = 'link playSteps';
    play.textContent = 'Play';
    play.type = 'button';
    control.insertBefore(play, slider);
    let timer;
    stop = () => {
      clearInterval(timer);
      timer = null;
      play.textContent = 'Play';
      play.setAttribute('aria-pressed', 'false');
    };
    play.onclick = () => {
      if (timer) {
        stop();
        return;
      }
      stopPlayback();
      stopPlayback = stop;
      if (state.pos === frames.length - 1) draw(0);
      play.textContent = 'Pause';
      play.setAttribute('aria-pressed', 'true');
      timer = setInterval(() => {
        if (
          !root.isConnected ||
          document.hidden ||
          document.querySelector('dialog[open]') ||
          anchor ||
          state.pos >= frames.length - 1
        ) {
          stop();
          return;
        }
        draw(state.pos + 1);
        if (state.pos === frames.length - 1) stop();
      }, card.durationMs || 2600);
    };
    root.addEventListener(
      'click',
      (e) => {
        if (!play.contains(e.target)) stop();
      },
      true
    );
    root.addEventListener('input', stop, true);
  }
  draw(Number.isInteger(state.pos) ? state.pos : 0, false);
  return { caption, stop, draw };
}
cardRenderers.set('frames', (root, card, state, persist) => {
  const figure = document.createElement('div');
  figure.className = 'notesFigure';
  root.append(figure);
  return timeline(root, card, state, persist, (_, frame) => {
    figure.hidden = !frame.image;
    if (frame.image)
      figure.innerHTML = `<img alt="${esc(localized(frame.alt || frame.caption))}" src="${frame.image}">`;
  }).stop;
});
cardRenderers.set('model', (root, card, state, persist) => {
  const model = card.model,
    states = model.states;
  root.innerHTML = `<div class="modelFigure"><p class="modelPrompt">${esc(localized(card.prompt))}</p>
 <div class="modelArt"></div><div><div class="modelTools" role="group" aria-label="${esc(localized(card.prompt))}"></div>
 <p class="modelWhy" aria-live="polite"></p></div></div>`;
  const tools = root.querySelector('.modelTools'),
    caption = root.querySelector('.modelWhy');
  const labels = states.map((v) => localized(v.label)),
    min = model.min ?? 0,
    step = model.step ?? 1;
  const presets =
    model.control === 'range'
      ? model.presets || []
      : labels.map((label, i) => ({ label, value: min + i * step }));
  tools.innerHTML = presets
    .map((item, i) => `<button data-preset="${i}">${esc(localized(item.label))}</button>`)
    .join('');
  tools
    .querySelectorAll('button')
    .forEach((b, i) => (b.onclick = () => draw(Math.round((presets[i].value - min) / step), true)));
  if (model.control === 'range') {
    const axis = esc(localized(model.axis || 'Value'));
    tools.insertAdjacentHTML(
      'afterend',
      `<label class="modelDial"><span>${axis}</span><output></output>
   <input type="range" aria-label="${axis}" min="${min}" max="${min + (states.length - 1) * step}" step="${step}"></label>`
    );
    root.querySelector('input').oninput = (e) =>
      draw(Math.round((Number(e.target.value) - min) / step), true);
  }
  function draw(index, save) {
    if (!Number.isInteger(index) || !states[index]) index = 0;
    state.index = index;
    const item = states[index];
    root.querySelector('.modelArt').innerHTML =
      `<img alt="${esc(labels[index])}" src="${esc(localized(item.image))}">`;
    tools
      .querySelectorAll('button')
      .forEach((b, i) =>
        b.setAttribute('aria-pressed', String(Math.abs(presets[i].value - min - index * step) < 1e-9))
      );
    if (model.control === 'range') {
      root.querySelector('input').value = min + index * step;
      root.querySelector('input').setAttribute('aria-valuetext', labels[index]);
      root.querySelector('output').textContent = labels[index];
    }
    caption.textContent = localized(item.caption);
    markTerms(caption);
    if (save) persist();
  }
  draw(Number.isInteger(state.index) ? state.index : model.initial || 0, false);
  markTerms(root.querySelector('.modelPrompt'));
});

;
// All user-supplied code runs in a separate opaque origin. A MessagePort is
// transferred only to this instance, never shared between cards or lessons.
cardRenderers.set('custom', (root, card, state, persist) => {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.setAttribute('referrerpolicy', 'no-referrer');
  frame.setAttribute(
    'allow',
    "camera 'none'; microphone 'none'; geolocation 'none'; fullscreen 'none'; clipboard-read 'none'; clipboard-write 'none'"
  );
  frame.title = localized(card.title);
  frame.className = 'customCard';
  let disposed = false,
    started = false,
    ready = false;
  const channel = new MessageChannel(),
    port = channel.port1;
  const send = (kind, detail) => port.postMessage({ kind, detail });
  const controls = card.frames?.length
    ? timeline(root, card, state, persist, (i) => {
        if (ready) send('frame', i);
      })
    : null;
  const items = {},
    termLabels = {};
  if (enabled.vocabulary)
    for (const key of card.terms || []) {
      const term = termById.get(key);
      if (term) termLabels[key] = [term.name, ...term.aliases];
    }
  let proxy;
  function lookup(detail) {
    if (
      !detail ||
      !Object.hasOwn(termLabels, detail.id) ||
      ![detail.left, detail.top, detail.width, detail.height].every(Number.isFinite)
    )
      return;
    const box = frame.getBoundingClientRect();
    if (detail.left < 0 || detail.top < 0 || detail.left > box.width || detail.top > box.height) return;
    proxy?.remove();
    proxy = document.createElement('button');
    proxy.className = 'gloss frameAnchor';
    proxy.tabIndex = -1;
    proxy.setAttribute('aria-hidden', 'true');
    proxy.dataset.key = wordKey(termIndex.get(detail.id));
    const bounds = root.getBoundingClientRect();
    Object.assign(proxy.style, {
      top: box.top - bounds.top + detail.top + 'px',
      left: box.left - bounds.left + detail.left + 'px',
      width: Math.min(box.width - detail.left, detail.width) + 'px',
      height: Math.min(box.height - detail.top, detail.height) + 'px',
    });
    root.append(proxy);
    proxy.click();
  }
  for (const id of card.items || []) {
    const q = question(id);
    items[id] = {
      id,
      prompt: q.q,
      type: q.type,
      options: q.options,
      labels: q.labels,
      slots: q.slots,
      stimulus: q.stimulus,
      table: q.table,
    };
  }
  const libs = (card.libraries || []).map((k) => data.libraries[k]);
  const failure = () => {
    if (disposed) return;
    frame.hidden = true;
    let hint = root.querySelector('.unavailable');
    if (!hint) {
      hint = document.createElement('p');
      hint.className = 'unavailable';
      root.prepend(hint);
    }
    hint.textContent = 'This interactive activity could not load. You can continue reading.';
  };
  let lastSave = 0,
    flush = 0;
  function save() {
    clearTimeout(flush);
    flush = 0;
    lastSave = Date.now();
    persist();
  }
  function acceptMessage({ data: message }) {
    if (disposed || !root.isConnected || !message) return;
    const { kind, detail } = message;
    if (kind === 'ready') {
      ready = true;
      frame.dataset.ready = 'true';
      clearTimeout(timer);
      if (controls && frame.dataset.pos !== String(state.pos)) send('frame', state.pos);
    } else if (kind === 'resize' && Number.isFinite(detail)) {
      frame.style.height = Math.min(3200, Math.max(42, Math.ceil(detail))) + 'px';
    } else if (kind === 'save') {
      if (!detail || typeof detail !== 'object' || Array.isArray(detail)) return;
      try {
        const raw = JSON.stringify(detail);
        if (raw.length > 60000) return;
        const value = JSON.parse(raw);
        safeTree(value);
        state.custom = value;
        if (Date.now() - lastSave > 150) save();
        else {
          // Keep snapshots current even when a slider or a quick answer is
          // followed by pagehide before the trailing disk write.
          persist(true);
          if (!flush) flush = setTimeout(save, 160);
        }
      } catch {}
    } else if (kind === 'lookup') {
      lookup(detail);
    } else if (
      kind === 'caption' &&
      controls &&
      typeof detail?.title === 'string' &&
      typeof detail.body === 'string'
    ) {
      controls.caption(detail.title.slice(0, 400), detail.body.slice(0, 16000));
    } else if (
      kind === 'seek' &&
      controls &&
      Number.isInteger(detail) &&
      card.frames[detail] &&
      detail !== state.pos
    ) {
      controls.draw(detail);
    } else if (kind === 'status' && typeof detail === 'string') {
      root.closest('.lessonCard').querySelector('.step').textContent = detail.slice(0, 80);
    } else if (kind === 'submit' && Number.isInteger(detail?.token) && typeof detail.id === 'string') {
      const { id, selection, token } = detail;
      if (!Object.hasOwn(items, id) || !validSelection(question(id), selection)) {
        send('result', { failed: true, token });
        return;
      }
      const { correct } = scoreQuestion(id, selection);
      const q = question(id);
      send('result', { token, correct, answer: q.answer, explanation: q.why });
    } else if (kind === 'error') failure();
  }
  port.onmessage = acceptMessage;
  const timer = setTimeout(() => {
    if (!ready) failure();
  }, 20000);
  frame.onload = () => {
    if (disposed || started) return;
    started = true;
    const shared = (type) =>
      libs
        .filter((item) => item.type === type)
        .map((item) => item.text)
        .join('\n');
    frame.dataset.pos = String(state.pos);
    const input = {
      format: 'learn-card/1',
      language: zh ? 'zh' : 'en',
      position: state.pos || 0,
      params: card.params || {},
      capabilities: {
        questions: Object.keys(items).length > 0,
        mistakes: !!enabled.mistakes && Object.keys(items).length > 0,
        vocabulary: Object.keys(termLabels).length > 0,
      },
      state: state.custom || {},
      items,
      terms: termLabels,
      assets: card.resources || {},
      style: shared('text/css') + '\n' + (card.css || ''),
      code: shared('text/javascript') + '\n' + card.script,
    };
    frame.contentWindow.postMessage(input, '*', [channel.port2]);
  };
  if (typeof cardFrameURL === 'string') frame.src = cardFrameURL;
  else frame.srcdoc = CARD_FRAME;
  root.prepend(frame);
  return () => {
    if (flush) save();
    clearTimeout(timer);
    disposed = true;
    port.close();
    controls?.stop();
  };
});

;
const missedKeys = () => [...attempts.keys()].filter((k) => bank.has(k)).reverse();
function retryAction(key) {
  if (key === 'practice') {
    location.hash = 'practice';
    return;
  }
  retry = key === 'close' ? null : { key, order: missedKeys() };
  if (retry && missFilter === 'Corrected' && !attempts.get(key).done) missFilter = 'All';
  showMistakes();
  if (retry) keepRetryVisible(key);
}
function keepRetryVisible(key) {
  const row = $('miss-' + key);
  if (!row) return;
  const box = row.getBoundingClientRect();
  if (box.top < document.querySelector('header').offsetHeight || box.bottom > innerHeight)
    row.scrollIntoView({ block: 'start', behavior: 'instant' });
}
function showMistakes() {
  const keys = missedKeys(),
    pending = keys.filter((k) => !attempts.get(k).done);
  const shown = keys.filter(
    (k) =>
      k === retry?.key ||
      missFilter === 'All' ||
      (attempts.get(k).done ? missFilter === 'Corrected' : missFilter === 'To retry')
  );
  if (retry) shown.sort((a, b) => retry.order.indexOf(a) - retry.order.indexOf(b));
  const recent = retry?.key || pending[0] || keys[0];
  hubEl.innerHTML = `<h1>Mistakes</h1>
  <div class="studyBand mistakeBand">
   <div><div class="missMetric"><small>To retry</small><span>${pending.length}${keys.length ? ' <span class="outOf">/ ' + keys.length + '</span>' : ''}</span></div>
   <button class="primary" data-retry="${pending[0] || 'practice'}">${pending.length ? 'Retry' : 'Practice'} ${ico('arrow')}</button></div>
   ${sprout}
   <div><div class="missMetric"><small>Corrected</small><span>${keys.length - pending.length}</span><div class="bar" aria-hidden="true"><i style="width:${keys.length ? (100 * (keys.length - pending.length)) / keys.length : 0}%"></i></div></div>
   ${topicLink(recent ? lessonForAttempt(recent) : profile.last || topicIds[0])}</div>
  </div>
  ${keys.length ? `<div class="studyTools">${tabs(['All', 'To retry', 'Corrected'], missFilter)}<small>${shown.length} ${shown.length === 1 ? 'question' : 'questions'}</small></div>` : ''}
  ${dueLink()}<div id="mistakeList">${
    shown
      .map((k) => {
        const record = attempts.get(k),
          q = question(k),
          open = retry?.key === k;
        const other = pending.find((x) => x !== k);
        return `<section class="missRow" data-ref="${q.lesson}" id="miss-${k}">
    <div class="missTitle" data-expand="${open ? 'close' : k}">
    <span class="missCopy">
    ${q.stimulus ? `<span class="missContext">${esc(q.stimulus)}</span>` : ''}
    <strong id="question-${k}">${esc(q.q)}</strong>
    <small class="missMeta"><span class="missState ${record.done ? 'corrected' : ''}">${record.done ? 'Corrected' : 'To retry'}</span>${lessonForAttempt(k) ? `<span>Lesson ${esc(numberOf(lessonForAttempt(k)))}</span>` : ''}<span>${record.count} ${record.count === 1 ? 'miss' : 'misses'}</span>${reviewDate(k)}</small></span>
    <button class="link" data-retry="${open ? 'close' : k}" aria-expanded="${open}" aria-describedby="question-${k}">${open ? 'Close' : record.done ? 'Revisit' : 'Retry'} ${ico('chevron')}</button></div>
    ${
      open
        ? `<div class="retryContent">${tableFor(q)}${responseMarkup(q, retry, 'retry')}
    ${
      retry.graded
        ? `<div class="retryResult" role="status">${feedbackFor(k, retry)}</div>
     <div class="missFoot">${!retry.correct ? `<button class="primary" data-retry="${k}">Try again</button>` : ''}
      <button class="${retry.correct ? 'primary' : 'link'}" data-retry="${other || 'close'}">${other ? 'Next question' : 'Done'} ${ico('arrow')}</button>
      ${topicLink(lessonForAttempt(k))}</div>${reviewNote(k)}`
        : `<div class="missFoot"><button class="link" data-solution>${record.last == null ? 'Show explanation' : 'Show previous answer & explanation'}</button></div>`
    }</div>`
        : ''
    }
   </section>`;
      })
      .join('') ||
    `<div class="nothing">${ico('known')}<h2>${!keys.length ? 'No mistakes yet' : missFilter === 'Corrected' ? 'No corrections yet' : 'All caught up'}</h2><p>${!keys.length ? 'Missed questions will appear here.' : missFilter === 'Corrected' ? 'Retry a missed question to move it here.' : 'You’ve corrected every missed question.'}</p></div>`
  }</div>`;
  hubEl.querySelectorAll('.missTitle strong,.missContext,.reason').forEach(markTerms);
  if (!retry) return;
  const key = retry.key,
    root = hubEl.querySelector('.retryContent');
  bindResponse(root, key, retry, (graded) => {
    showMistakes();
    keepRetryVisible(key);
    nextFocus(hubEl, '.missFoot button');
  });
  const view = root.querySelector('[data-solution]');
  if (view)
    view.onclick = () => {
      const last = attempts.get(key).last;
      Object.assign(retry, { pick: last, viewing: true, graded: true });
      showMistakes();
      keepRetryVisible(key);
    };
}

;
const practice = $('practice');
let practiceFilter = '',
  practiceTopic = null,
  practiceState = {},
  practiceItems = [];
function dueLink() {
  const count = dueQuestions().length;
  return count
    ? `<a class="link dueLink" href="#practice/due">Review due · ${count} ${ico('arrow')}</a>`
    : '';
}
function reviewDate(key) {
  const score = profile.scores[key];
  if (!score?.corrected) return '';
  const days = score.due - localDay();
  return `<span class="nextReview">${days < 1 ? 'Due today' : days === 1 ? 'Review tomorrow' : 'Review in ' + days + ' days'}</span>`;
}
function reviewNote(key) {
  const score = profile.scores[key];
  if (!score) return '';
  const related = reviewService.variant(key, bank, profile.scores);
  const action = reviewService.isVariant(bank.get(key), bank.get(related))
    ? 'Try a variation'
    : 'Try a related question';
  return `<div class="reviewNote">${hubIs('mistakes') ? '' : reviewDate(key)}
 ${related ? `<a class="link" href="#practice/one/${related}">${action} ${ico('arrow')}</a>` : ''}
 <details><summary>Attempt history · ${score.right} / ${score.n} correct</summary>
 <small>${score.streak} in a row · ${score.delayedStreak} delayed checks · ${esc(score.mastery)}</small>
 ${score.legacy ? `<p>Earlier version · ${score.legacy.right} / ${score.legacy.n} correct</p>` : ''}
 ${score.history
   .slice()
   .reverse()
   .map(
     (a) =>
       `<p>${esc(new Date(a.at).toLocaleString('en-US'))} · ${a.correct ? 'Correct' : 'Incorrect'} · ${esc(answerLabel(key, a.selection))}</p>`
   )
   .join('')}</details></div>`;
}
function answerLabel(key, s) {
  const q = question(key);
  if (q.type === 'mcq') return String.fromCharCode(65 + s);
  if (Array.isArray(s)) return s.map((i) => q.pairs?.[i]?.[0] || i).join(' → ');
  return s ?? '';
}
const groupOf = (q) => q.group || q.type;
const groupLabels = platform.questionGroups || {};
const rank = (q) => {
  const i = Object.keys(groupLabels).indexOf(groupOf(q));
  return i < 0 ? 100 : i;
};
function showPractice(reset = false) {
  const path = location.hash.slice(10);
  const isExam = path.startsWith('ap/') && examEntries.has(path.slice(3));
  const due = path === 'due',
    one = path.startsWith('one/') && bank.has(path.slice(4));
  const concept =
    path.startsWith('concept/') && activeQuestions.some((k) => bank.get(k).concepts.includes(path.slice(8)));
  const topic = isExam || due || one || concept || topicIds.includes(path) ? path : '';
  const label = isExam
    ? examLabel + ' ' + topic.slice(3)
    : due
      ? 'Review due'
      : one
        ? 'Related question'
        : concept
          ? topic.slice(8)
          : topic
            ? topicName(topic)
            : subject;
  if (practiceTopic !== topic) {
    practiceFilter = '';
    practiceTopic = topic;
    reset = true;
  }
  const base = testItems(topic);
  const groups = [...new Set(base.map((k) => groupOf(bank.get(k))))];
  if (reset || !practiceItems.length) {
    practiceState = {};
    practiceItems = base.filter((k) => !practiceFilter || groupOf(bank.get(k)) === practiceFilter);
    if (!due)
      practiceItems.sort(
        (a, b) =>
          (profile.scores[a]?.n || 0) - (profile.scores[b]?.n || 0) || rank(bank.get(a)) - rank(bank.get(b))
      );
    if (!topic && !practiceFilter && practiceItems.includes(profile.lastQuestion)) {
      const n = practiceItems.indexOf(profile.lastQuestion);
      practiceItems = practiceItems.slice(n).concat(practiceItems.slice(0, n));
    }
  }
  const dest = isExam
    ? '#' + topic
    : lessons[topic]
      ? '#lesson/' + topic
      : due || one || concept
        ? '#practice'
        : enabled.lessons
          ? '#catalog'
          : '#';
  const back = isExam
    ? label
    : lessons[topic]
      ? 'Lesson ' + numberOf(topic)
      : due || one || concept
        ? 'Practice'
        : enabled.lessons
          ? 'Catalog'
          : 'Home';
  const scopes = topicIds
    .filter((id) => testItems(id).length)
    .map((id) => [id, numberOf(id) + ' ' + topicName(id)]);
  if (!enabled.lessons)
    for (const tag of new Set(activeQuestions.flatMap((k) => bank.get(k).concepts)))
      scopes.push(['concept/' + tag, tag]);
  if (isExam) scopes.push([topic, label + ' · ' + examEntries.get(topic.slice(3)).title]);
  practice.innerHTML = `<a href="${esc(dest)}" class="link">← ${esc(back)}</a>
 <h1>${due ? 'Review due' : 'Practice'}</h1><div class="practiceTools">
 ${!due && !one && scopes.length ? `<select aria-label="Topic" id="scope"><option value="">All ${enabled.lessons ? 'lessons' : 'topics'}</option>${scopes.map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('')}</select>` : ''}
 ${!due && !one && groups.length > 1 ? `<select id="typeFilter" aria-label="Question type"><option value="">All questions</option>${groups.map((k) => `<option value="${esc(k)}">${esc(groupLabels[k] || k)}</option>`).join('')}</select>` : ''}
 ${practiceItems.length > 1 ? `<button class="link" id="mix">${ico('shuffle')} Shuffle</button>` : ''}
 ${!topic ? dueLink() : ''}
 ${enabled.exams && !topic ? '<a class="link" href="#exam">Mock exam</a>' : ''}</div>
 <div id="bankCard"></div>`;
  if ($('scope')) {
    $('scope').value = topic;
    $('scope').onchange = (e) => (location.hash = 'practice' + (e.target.value ? '/' + e.target.value : ''));
  }
  if ($('typeFilter')) {
    $('typeFilter').value = practiceFilter;
    $('typeFilter').onchange = (e) => {
      practiceFilter = e.target.value;
      showPractice(true);
    };
  }
  if ($('mix'))
    $('mix').onclick = () => {
      practiceItems = shuffleIds(practiceItems);
      practiceState = {};
      showPractice();
    };
  if (!practiceItems.length) {
    $('bankCard').innerHTML = due
      ? '<p>All caught up. Your next review will appear here.</p>'
      : '<p>No questions for this filter.</p>';
    return;
  }
  const options = {
    type: 'question',
    title: label,
    id: 'practiceCard',
    mode: 'practice',
    items: practiceItems,
    review: true,
    move: (key) => {
      if (!topic && !practiceFilter) {
        profile.lastQuestion = key;
        saveStudy();
      }
    },
  };
  if (due) options.end = () => showPractice(true);
  mountCard($('bankCard'), options, practiceState);
}

;
function showExam(keep = false) {
  const opened = keep ? [...practice.querySelectorAll('.examRow[open]')].map((el) => el.id.slice(5)) : [];
  const reading = keep
    ? [...practice.querySelectorAll('.examRow')].find((el) => el.getBoundingClientRect().bottom > 105)
    : null;
  const offset = reading?.getBoundingClientRect().top;
  const focus = location.hash.slice(4),
    studied = (id) => !!profile.completed[id];
  const entries = [...examEntries.values()];
  const count = (exam.topics || []).filter((t) => t.main?.length && t.main.every(studied)).length;
  let previous = '';
  const rows = entries
    .map((t) => {
      const { id, main = [], more = [], targets = [] } = t;
      const link = (k) =>
        `<a class="lessonRow" href="#lesson/${k}"><span class="no">${esc(numberOf(k))}</span><strong>${esc(topicName(k))}</strong>${studied(k) ? ico('known') : ''}</a>`;
      const keys = testItems('ap/' + id);
      const attempts = keys.reduce((n, k) => n + (profile.scores[k]?.n || 0), 0);
      const right = keys.reduce((n, k) => n + (profile.scores[k]?.right || 0), 0);
      const heading =
        t.section && previous !== t.section ? `<h2 class="unitName">${esc(t.section)}</h2>` : '';
      previous = t.section;
      return `${heading}<details class="examRow" id="exam-${id}" ${(keep ? opened.includes(id) : focus === id) ? 'open' : ''}>
   <summary>${id} · ${esc(choose(t.title, t.zh))} ${main.length ? `<small>${main.filter(studied).length} / ${main.length}</small>` : ''}</summary>
   <p lang="${lessonLang()}">${esc(choose(t.objective, t.goal ? [t.goal, t.scope].filter(Boolean).join(' ') : t.objective))}</p>
   ${t.en ? `<p><small>Key terms · ${esc(t.en)}</small></p>` : ''}
   ${targets.length ? `<small>Learning objectives · ${esc(targets.join(' · '))}</small>` : ''}
   ${main.map(link).join('')}
   ${more.length ? `<details><summary>Related lessons</summary>${more.map(link).join('')}</details>` : ''}
   ${keys.length ? `<p>${attempts ? right + ' of ' + attempts + ' correct' : 'No attempts yet'}</p>` : ''}
   <div class="between">${keys.length ? `<a class="primary" href="#practice/ap/${id}">Practice · ${keys.length} ${ico('arrow')}</a>` : ''}
   ${exam.url && t.page ? `<a class="source" rel="noopener noreferrer" target="_blank" href="${esc(exam.url)}#page=${esc(t.page)}">Course description · p. ${esc(t.page)} ↗</a>` : ''}</div>
  </details>`;
    })
    .join('');
  practice.innerHTML = `<a href="${enabled.lessons ? '#catalog' : '#'}" class="link">← ${enabled.lessons ? 'Catalog' : 'Home'}</a><h1>${esc(examTitle)}</h1>
 ${enabled.lessons && exam.topics?.length ? `<p>${count} of ${exam.topics.length} topics have all core lessons completed.</p>` : ''}
 ${exam.note ? `<p>${esc(exam.note)}</p>` : ''}
 ${enabled.questions ? `<p><a class="link" href="#exam">Mock exam ${ico('arrow')}</a></p>` : ''}
 <div class="examRows">${rows}</div>`;
  const el = document.getElementById('exam-' + focus);
  if (reading && $(reading.id)) {
    window.scrollBy({ top: $(reading.id).getBoundingClientRect().top - offset, behavior: 'instant' });
    return;
  }
  if (el) el.scrollIntoView({ block: 'start', behavior: 'instant' });
  else window.scrollTo({ top: 0, behavior: 'instant' });
}
let mock = null;
function showMock() {
  if (!enabled.questions) {
    showExam();
    return;
  }
  const length = Math.min(platform.exams?.length || 10, activeQuestions.length);
  const prior = profile.examRuns.at(-1);
  const savedExam = profile.examSession;
  const compatible =
    savedExam &&
    savedExam.items.every((id) => bank.has(id) && (bank.get(id).revision || 1) === savedExam.revisions[id]);
  if (!mock && compatible) mock = savedExam;
  const back = examEntries.size ? '#ap' : '#practice';
  practice.innerHTML = `<a class="link" href="${back}">← ${esc(examEntries.size ? examTitle : 'Practice')}</a><h1>Mock exam</h1><div id="mockBody"></div>`;
  const area = $('mockBody');
  if (!mock) {
    area.innerHTML = `${savedExam && !compatible ? '<p>The question bank changed. Your previous attempts are saved. Start a new exam to use the updated questions.</p>' : ''}
   <p>${length} automatically scored questions. Each response counts once.</p>
   ${prior ? `<p>Last result · ${prior.right} of ${prior.total} correct</p>` : ''}
   <button class="primary">Start exam ${ico('arrow')}</button>`;
    area.querySelector('button').onclick = () => {
      const sample = shuffleIds(activeQuestions).sort((a, b) => rank(bank.get(a)) - rank(bank.get(b)));
      const items = sample.slice(0, length);
      mock = profile.examSession = {
        items,
        state: { pos: 0 },
        answers: {},
        revisions: Object.fromEntries(items.map((k) => [k, bank.get(k).revision || 1])),
      };
      saveStudy();
      showMock();
    };
  } else {
    mountCard(
      area,
      {
        id: 'examCard',
        title: subject,
        mode: 'practice',
        type: 'question',
        items: mock.items,
        change: () => saveStudy(),
        scored: (key, s) => {
          mock.answers[key] = s.correct;
        },
        end: () => {
          const right = Object.values(mock.answers).filter(Boolean).length,
            missed = mock.items.filter((k) => !mock.answers[k]);
          const total = mock.items.length;
          profile.examRuns.push({ at: Date.now(), total, right, items: mock.items, missed });
          mock = profile.examSession = null;
          saveStudy();
          area.innerHTML = `<h2 tabindex="-1">${right} of ${total} correct</h2>
     ${missed.length ? `<p>${missed.length} to review.</p>${enabled.mistakes ? '<a class="link" href="#mistakes">Review mistakes</a>' : ''}` : ''}
     <p><button class="primary">Finish</button></p>`;
          area.querySelector('button').onclick = () => (location.hash = back);
          area.querySelector('h2').focus();
        },
      },
      mock.state
    );
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

;
function quoteMarkup(first, second, l) {
  const translation =
    second && second !== first
      ? `<details ${zh ? 'open' : ''}><summary>Translation</summary><div lang="zh-CN">${second.html}</div></details>`
      : '';
  const guide = second?.guide || first.guide;
  return `<div class="quoted" data-anchor="${first.id}">
  <div class="between"><small>Original text</small>${sourceButton(l.refs[first.ref])}</div>
  <blockquote lang="en">${first.html}</blockquote>${translation}
  ${guide ? `<details><summary>Reading guide</summary><div lang="zh-CN">${guide}</div></details>` : ''}
 </div>`;
}
function renderLesson(id) {
  const l = lessons[id],
    content = $('courseBody');
  stopPlayback();
  disposeCards(content);
  content.lang = lessonLang();
  content.dataset.lesson = content.dataset.ref = id;
  const en = l.document.en,
    cn = l.document.zh,
    story = choose(en, cn);
  let block = 0;
  const nodeHTML = (node, index) => {
    const citation = node.ref ? sourceButton(l.refs[node.ref]) : '';
    const anchor = `data-anchor="${node.id}"`;
    switch (node.kind) {
      case 'card':
      case 'question':
        return `<div data-card-slot="${index}"></div>`;
      case 'quote':
        return quoteMarkup(en[index], cn?.[index], l);
      case 'goals':
        return `<section class="goals" ${anchor}><h2>${$('goalIcon').innerHTML} Learning goals</h2>${node.html}</section>`;
      case 'figure':
        return `<figure class="still notesFigure" ${anchor}>${node.image}${node.html ? `<figcaption>${node.html}${citation}</figcaption>` : citation}</figure>`;
      case 'inset':
        return `<section class="prose sectionText illustrated" ${anchor}><figure class="sideFigure">${node.image}<figcaption>${node.caption}</figcaption></figure>${node.html}${citation}</section>`;
      case 'aside':
      case 'tip':
      case 'note':
        return `<aside class="prose lessonNote" ${anchor}><strong>${node.kind === 'tip' ? 'Tip' : 'Note'}</strong>${node.html}${citation}</aside>`;
      case 'reading':
        return `<div class="prose reasoning" ${anchor}>${node.html}${citation}</div>`;
      default:
        return `<section class="prose sectionText" data-block="${block++}" ${anchor}>${node.html}${citation}</section>`;
    }
  };
  const keyTerms = enabled.vocabulary ? l.terms.filter((k) => termById.has(k)) : [];
  const keyList = keyTerms.length
    ? `<h3>Key terms</h3><p class="keyList">${keyTerms.map((key) => `<button class="gloss" data-term-id="${key}" aria-expanded="false" aria-controls="termPop">${esc(termById.get(key).name)}</button>`).join('')}</p>`
    : '';
  const extra = l.guide
    ? `<div class="prose reasoning" lang="zh-CN" data-anchor="guide">${l.guide}</div>`
    : '';
  content.innerHTML =
    story.map(nodeHTML).join('') +
    (extra && !zh
      ? `<details class="reasonHelp"><summary>Step-by-step explanation in Chinese</summary>${extra}</details>`
      : extra) +
    keyList;
  markTerms(content);
  for (const slot of content.querySelectorAll('[data-card-slot]')) {
    const n = story[+slot.dataset.cardSlot],
      card = n.kind === 'card' ? l.cards[n.id] : questionCard(n.id);
    const el = mountCard(slot, card);
    el.dataset.anchor = 'card-' + card.id;
  }
  const next = topicIds[topicIds.indexOf(id) + 1];
  const tests = enabled.questions ? testItems(id) : [];
  const review = enabled.exams
    ? [...examEntries].filter(([, entry]) => entry.main?.includes(id) || entry.more?.includes(id))
    : [];
  const refs = Object.values(l.refs).map(sourceButton).filter(Boolean);
  const links = [
    tests.length
      ? `<a class="link" href="#practice/${id}">${ico('note')} Practice · ${tests.length}</a>`
      : '',
    enabled.vocabulary && topicTerms(id).length
      ? `<button class="link" id="lessonWords">${ico('book')} Learn terms</button>`
      : '',
    ...review.map(([k]) => `<a class="link" href="#ap/${k}">${esc(examLabel)} ${esc(k)} ${ico('arrow')}</a>`),
  ].filter(Boolean);
  $('moreReading').innerHTML = `${links.length ? `<div class="readingLinks">${links.join('')}</div>` : ''}
 ${refs.length ? `<details><summary>Sources</summary><div class="sourceList">${refs.join('')}</div></details>` : ''}
 <details id="myNotes"><summary>My notes</summary><textarea aria-label="Lesson notes" placeholder="Write a note for this lesson…" maxlength="12000" rows="5">${esc(profile.notes[id] || '')}</textarea></details>
 <div class="between chapterEnd"><button class="link" id="complete"></button>
 <a class="primary" href="${next ? '#lesson/' + next : '#catalog'}">${next ? 'Next lesson' : 'Catalog'} ${ico('arrow')}</a></div>`;
  $('myNotes').querySelector('textarea').oninput = (e) => {
    profile.notes[id] = e.target.value;
    saveStudy();
  };
  if ($('lessonWords'))
    $('lessonWords').onclick = () => {
      launch = { mode: 'learn', lesson: id };
      location.hash = 'vocabulary';
    };
  const status = () => {
    $('complete').innerHTML =
      ico(profile.completed[id] ? 'known' : 'tick') + (profile.completed[id] ? 'Completed' : 'Mark complete');
    $('complete').setAttribute('aria-pressed', !!profile.completed[id]);
  };
  $('complete').onclick = () => {
    profile.completed[id] = !profile.completed[id];
    status();
    saveStudy();
    updateCatalog();
  };
  status();
}

function readingAnchors() {
  return [
    ...$('selectedCourse').querySelectorAll(
      '.lessonHead,.goals,.sectionText,.still,.quoted,.lessonCard,.reasoning,.keyList,#moreReading,.chapterEnd'
    ),
  ].filter((el) => el.getClientRects().length);
}
function bookmark() {
  const nodes = readingAnchors(),
    limit = document.querySelector('header').offsetHeight + (shortScreen.matches ? 48 : 0);
  let index = nodes.findIndex((el) => el.getBoundingClientRect().bottom > limit);
  if (index < 0) index = nodes.length - 1;
  return { index, key: nodes[index]?.dataset.anchor, offset: nodes[index]?.getBoundingClientRect().top || 0 };
}
function restoreReading(pos) {
  if (!pos) return;
  const nodes = readingAnchors(),
    el =
      (pos.key && nodes.find((el) => el.dataset.anchor === pos.key)) ||
      nodes[Math.min(nodes.length - 1, pos.index)];
  if (el) window.scrollBy({ top: el.getBoundingClientRect().top - pos.offset, behavior: 'instant' });
}
let readingTimer;
function captureReading() {
  const id = currentLesson;
  if (!id || catalog.hidden || location.hash !== '#lesson/' + id) return;
  const mark = bookmark();
  profile.position[id] = mark;
  const distance = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  profile.read[id] = Math.max(profile.read[id] || 0, Math.min(99, Math.round((scrollY / distance) * 100)));
}
window.addEventListener(
  'scroll',
  () => {
    if (!currentLesson) return;
    captureReading();
    clearTimeout(readingTimer);
    readingTimer = setTimeout(saveStudy, 500);
  },
  { passive: true }
);
function updateCatalog() {
  for (const link of document.querySelectorAll('.lessonRow')) {
    const id = link.hash.slice(8),
      last = profile.last === id;
    link.querySelector('.resumeLabel')?.remove();
    link.classList.toggle('resume', last);
    if (last || profile.completed[id])
      link.insertAdjacentHTML(
        'beforeend',
        `<span class="resumeLabel" lang="en">${profile.completed[id] ? 'Completed' : 'Continue'}</span>`
      );
  }
}

;
function renderStats() {
  if (!enabled.statistics) return;
  const days = Array.from({ length: 7 }, (_, j) => localDay() + j - 6);
  const rows = days.map((k) => profile.days[k] || { ms: 0, n: 0, right: 0, terms: [] });
  const sum = (k) => rows.reduce((n, d) => n + d[k], 0);
  const mins = rows.map((v) => Math.floor(v.ms / 60000)),
    max = Math.max(1, ...mins);
  $('totalTime').textContent =
    sum('ms') > 0 && sum('ms') < 60000 ? '<1 min' : Math.floor(sum('ms') / 60000) + ' min';
  $('totalWords').textContent = new Set(rows.flatMap((r) => r.terms)).size;
  $('totalAccuracy').textContent = sum('n')
    ? Math.round((100 * sum('right')) / sum('n')) + '%'
    : 'Not tested';
  $('totals').textContent = [
    enabled.questions || enabled.vocabulary ? sum('right') + ' of ' + sum('n') + ' correct this week' : '',
    enabled.lessons
      ? topicIds.filter((id) => profile.completed[id]).length +
        ' of ' +
        topicIds.length +
        ' lessons completed'
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
  document.querySelector('.week').innerHTML = days
    .map((day, i) => {
      const label = new Date(day * 86400000).toLocaleDateString('en-US', {
        weekday: 'short',
        timeZone: 'UTC',
      });
      return `<span>${mins[i]}<i style="height:${(mins[i] * 105) / max}px"></i>${label}</span>`;
    })
    .join('');
}

;
let warmup,
  homeResponse = {},
  wordId,
  launch = null;
function configureShell() {
  const hide = (selector, condition) => {
    for (const el of document.querySelectorAll(selector)) {
      el.hidden = !!condition;
      el.inert = !!condition;
    }
  };
  hide('#catalogTab', !enabled.lessons);
  hide('[data-panel=Vocabulary],.card.word,#totalWords', !enabled.vocabulary);
  hide('[data-panel=Mistakes],#startErrors', !enabled.mistakes);
  hide('#stats,header a[href="#stats"]', !enabled.statistics);
  hide('.languageChoice', platform.languages.length === 1);
  hide('#reviewNav,#catalogExam', !enabled.exams);
  hide('#practiceNav,#catalogPractice,.quickLinks a[href="#practice"]', !enabled.questions);
  hide('.quickLinks', !enabled.questions);
  hide('.card.review', !enabled.questions && !enabled.lessons);
  if (!enabled.statistics) {
    const actions = document.createElement('div');
    actions.className = 'dataFoot';
    actions.append($('dataTools'));
    $('dashboard').append(actions);
  }
  if (!enabled.lessons && enabled.questions) {
    const tab = document.createElement('button');
    tab.innerHTML = ico('cards') + 'Practice';
    tab.onclick = () => (location.hash = 'practice');
    tab.id = 'practiceTab';
    document.querySelector('nav').prepend(tab);
    if (enabled.exams) {
      const a = document.createElement('a');
      a.className = 'link';
      a.href = examEntries.size ? '#ap' : '#exam';
      a.textContent = examEntries.size ? examTitle : 'Mock exam';
      document.querySelector('.quickLinks').append(a);
    }
  }
  if (!enabled.vocabulary) {
    document.querySelector('#home .top').classList.add('single');
    $('totalWords').parentElement.hidden = true;
  }
  if (!enabled.questions && !enabled.vocabulary) $('totalAccuracy').parentElement.hidden = true;
  if (!enabled.statistics) $('dashboard').classList.add('withoutStats');
}
function renderWord() {
  if (!enabled.vocabulary || wordId == null) return;
  const name = wordName(wordId),
    word = terms[wordId];
  $('english').textContent = name;
  $('english').dataset.key = wordKey(wordId);
  $('english').classList.toggle('longTerm', name.length > 14);
  $('definition').lang = lessonLang();
  $('definition').textContent = zh ? word.desc : word.usage.en;
}
function swapWord() {
  if (!enabled.vocabulary) return;
  const due = dueIds();
  wordId = pick(due.length > 1 || (due.length === 1 && due[0] !== wordId) ? due : allIds, wordId);
  hideTerm();
  renderWord();
}
$('swap').onclick = swapWord;
$('startWords').onclick = () => {
  launch = { mode: 'review', id: wordId };
  location.hash = 'vocabulary';
};
$('startErrors').onclick = () => {
  launch = { mode: 'errors' };
  location.hash = 'mistakes';
};
function openShortcut() {
  const action = launch;
  launch = null;
  if (!action) return false;
  if (action.mode === 'errors' && hubIs('mistakes')) {
    const keys = missedKeys(),
      id = keys.find((k) => !attempts.get(k).done) ?? keys[0];
    missFilter = 'All';
    if (id) {
      retryAction(id);
      return true;
    }
  } else if (hubIs('vocabulary')) {
    startDeck(action.mode, action.id, action.lesson);
    return true;
  }
  return false;
}
function renderContinue() {
  const section = document.querySelector('#dashboard .lesson'),
    go = section.querySelector('.primary');
  const desc = section.querySelector('p'),
    label = section.querySelector('.label').lastChild;
  let pct = 0;
  if (enabled.lessons) {
    const id = profile.last || topicIds[0],
      unit = lessons[id].unit;
    label.textContent = subject + ' · Unit ' + unit + ' · ' + choose(units, unitsCN)[unit - 1][0];
    section.querySelector('h1').textContent = numberOf(id) + ' ' + topicName(id);
    desc.dataset.ref = id;
    desc.textContent = tr(topics[id].goals[0] || topics[id].heading);
    markTerms(desc);
    pct = profile.completed[id] ? 100 : profile.read[id] || 0;
    go.href = '#lesson/' + id;
    go.firstChild.textContent = profile.last ? 'Continue' : 'Start lesson';
  } else if (enabled.questions) {
    const count = activeQuestions.filter((k) => profile.scores[k]?.n).length;
    const due = dueQuestions().length;
    label.textContent = subject + ' · Practice';
    section.querySelector('h1').textContent = profile.lastQuestion ? 'Continue practice' : 'Question bank';
    desc.textContent = `${count} of ${activeQuestions.length} questions attempted. ${due} due for review.`;
    pct = Math.floor((100 * count) / activeQuestions.length);
    go.href = '#practice';
    go.firstChild.textContent = count ? 'Continue' : 'Start practice';
  } else {
    label.textContent = subject;
    section.querySelector('h1').textContent = 'Vocabulary';
    desc.textContent = `${flags.learned.size} of ${terms.length} learned. ${dueIds().length} due for review.`;
    pct = Math.floor((100 * flags.learned.size) / terms.length);
    go.href = '#vocabulary';
    go.firstChild.textContent = 'Study words';
  }
  section.querySelector('strong').textContent = pct + '%';
  section.querySelector('.bar i').style.width = pct + '%';
  document.querySelector('.quickLinks .dueLink')?.remove();
  if (enabled.questions) document.querySelector('.quickLinks').insertAdjacentHTML('afterbegin', dueLink());
}
const quickPool = activeQuestions.filter((id) => {
  const q = question(id);
  return (
    q.type === 'mcq' &&
    !q.table &&
    !q.stimulus &&
    !q.image &&
    q.q.length < 165 &&
    q.options.every((x) => x.length < 69)
  );
});
function shuffleReview() {
  const questions = quickPool.length ? quickPool : activeQuestions;
  const concept = topicIds.length && (!questions.length || Math.random() >= 0.67);
  const pool = concept ? topicIds : questions;
  warmup = { concept: !!concept, key: pick(pool, warmup?.key) };
  homeResponse = {};
  showReview();
}
$('next').onclick = shuffleReview;
function showReview() {
  if (!warmup?.key) return;
  const prompt = $('prompt'),
    options = $('options'),
    topic = $('reviewTopic'),
    explain = $('explain');
  const { key, concept } = warmup,
    s = homeResponse;
  options.replaceChildren();
  explain.replaceChildren();
  topic.replaceChildren();
  $('next').hidden = topicIds.length + activeQuestions.length < 2;
  topic.hidden = !concept;
  prompt.lang = concept ? lessonLang() : 'en';
  if (concept) {
    prompt.dataset.ref = explain.dataset.ref = key;
    const lesson = topics[key];
    topic.textContent = topicName(key);
    prompt.textContent = tr(lesson.heading);
    markTerms(prompt);
    explain.innerHTML = `<button class="expandReason" aria-expanded="${!!s.open}" aria-controls="quickReason">${s.open ? 'Hide' : 'Show'} explanation ${ico('chevron')}</button>
   <div id="quickReason" ${s.open ? '' : 'hidden'}>${lesson.paragraphs.map((p) => '<p>' + esc(tr(p)) + '</p>').join('')}${topicLink(key)}</div>`;
    explain.querySelector('button').onclick = () => {
      s.open = !s.open;
      showReview();
      explain.querySelector('button').focus({ preventScroll: true });
    };
    markTerms($('quickReason'));
    return;
  }
  const q = question(key);
  prompt.dataset.ref = explain.dataset.ref = q.lesson;
  prompt.textContent = q.q;
  markTerms(prompt);
  if (q.table || q.image || q.stimulus || q.type !== 'mcq') {
    options.innerHTML = `<div class="fullReview">${q.stimulus ? `<p>${esc(q.stimulus)}</p>` : ''}${tableFor(q)}${responseMarkup(q, s, 'home')}</div>`;
  } else {
    options.innerHTML = q.options
      .map(
        (x, j) =>
          `<button class="option ${s.graded ? (j === q.answer ? 'good' : j === s.pick ? 'bad' : '') : ''}" data-choice="${j}" ${s.graded ? 'disabled' : ''}><b>${String.fromCharCode(65 + j)}</b>${esc(x)}</button>`
      )
      .join('');
  }
  if (s.graded) {
    explain.innerHTML = feedbackFor(key, s) + topicLink(lessonForAttempt(key));
    markTerms(explain);
  }
  bindResponse(options, key, s, () => {
    showReview();
    renderStats();
    renderContinue();
    if (explain.getBoundingClientRect().bottom > innerHeight) explain.scrollIntoView({ block: 'nearest' });
  });
}

;
const shortScreen = matchMedia('(max-width:740px)');
let activeIndex = -1,
  currentLesson = '',
  savedPosition = null;
const catalog = $('catalogView');
const blocks = [],
  unitButtons = [],
  outlines = [],
  lessonLinks = new Map();

// Expand inline without changing the current lesson or collapsing other units.
function setOpen(section, open, animate = false) {
  const list = section.lastElementChild;
  const button = section.querySelector('button');
  button.setAttribute('aria-expanded', String(open));
  list.hidden = !open;
  list.classList.toggle('unfold', animate && open);
}
function chapterName(ch) {
  const c = data.chapters[ch];
  return 'Chapter ' + c.number + ' · ' + choose(c.en, c.zh);
}
function buildUnit(i, compact) {
  const [name, topics] = units[i],
    n = i + 1;
  const section = document.createElement('section');
  section.className = compact ? 'outlineUnit' : 'unitBlock';
  const listId = (compact ? 'outline-' : 'lessons-') + n;
  const heading =
    '<button aria-controls="' +
    listId +
    '" aria-expanded="true"><span>Unit ' +
    n +
    '</span>' +
    esc(name) +
    '</button>';
  section.innerHTML = compact
    ? '<h2 class="smallUnit">' + heading + '</h2>'
    : '<div class="unitHead"><h2 class="unitName">' + heading + '</h2></div>';
  const list = document.createElement('div');
  list.id = listId;
  topics.forEach((title, j) => {
    const id = data.unitIds[i][j],
      ch = lessons[id].chapter,
      link = document.createElement('a');
    if (j === 0 || lessons[data.unitIds[i][j - 1]].chapter !== ch) {
      const tag = document.createElement('h3');
      tag.className = 'chapterTag';
      tag.dataset.chapter = ch;
      tag.textContent = chapterName(ch);
      list.append(tag);
    }
    link.href = '#lesson/' + id;
    link.className = compact ? 'topicBtn' : 'lessonRow';
    link.innerHTML = compact
      ? '<span>' + esc(numberOf(id)) + '</span>' + esc(title)
      : '<span class="no">' + esc(numberOf(id)) + '</span><strong>' + esc(title) + '</strong>';
    if (!compact && link.hash === '#lesson/' + profile.last) {
      link.classList.add('resume');
      link.insertAdjacentHTML('beforeend', '<span class="resumeLabel" lang="en">Continue</span>');
    }
    if (compact) {
      lessonLinks.set(id, link);
      link.onclick = collapseRail;
    }
    list.append(link);
  });
  section.append(list);
  section.querySelector('button').onclick = () => {
    setOpen(section, list.hidden, true);
    if (!compact) followScroll();
  };
  return section;
}
units.forEach(([name], i) => {
  const button = document.createElement('button');
  button.className = 'unitBtn';
  button.setAttribute('aria-label', 'Unit ' + (i + 1) + ' ' + name);
  button.innerHTML = '<span>Unit ' + (i + 1) + '</span>';
  button.onclick = () => (currentLesson ? locateUnit(i) : jumpToUnit(i));
  $('unitLinks').append(button);
  unitButtons.push(button);
  blocks.push(buildUnit(i, false));
  outlines.push(buildUnit(i, true));
});
$('unitOverview').append(...blocks);
$('topicLinks').append(...outlines);
function collapseRail() {
  $('mobileMenu').setAttribute('aria-expanded', 'false');
}
$('mobileMenu').onclick = () => {
  const menu = $('mobileMenu'),
    open = menu.getAttribute('aria-expanded') !== 'true';
  menu.setAttribute('aria-expanded', String(open));
  if (open && currentLesson) locateUnit(activeIndex);
};
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') collapseRail();
});
document.addEventListener('click', (event) => {
  if (!$('rail').contains(event.target)) collapseRail();
});
function highlightUnit(i) {
  if (i === activeIndex) return;
  activeIndex = i;
  unitButtons.forEach((b, j) => {
    if (j === i) b.setAttribute('aria-current', 'location');
    else b.removeAttribute('aria-current');
    if (currentLesson) b.title = b.getAttribute('aria-label');
    else b.removeAttribute('title');
  });
  if (!currentLesson) $('mobileLabel').textContent = 'Unit ' + (i + 1) + ' · ' + choose(units, unitsCN)[i][0];
  const rail = $('unitsNav'),
    btn = unitButtons[i];
  if (!shortScreen.matches) {
    const b = btn.getBoundingClientRect(),
      r = rail.getBoundingClientRect();
    if (b.top < r.top || b.bottom > r.bottom) rail.scrollTop += b.top - r.top - r.height / 2;
  }
}
function jumpToUnit(i) {
  collapseRail();
  setOpen(blocks[i], true);
  blocks[i].scrollIntoView({ block: 'start', behavior: 'instant' });
  highlightUnit(i);
}
function followScroll() {
  if (catalog.hidden || currentLesson) return;
  const limit = document.querySelector('header').offsetHeight + (shortScreen.matches ? 125 : 115);
  let index = 0;
  for (const [i, block] of blocks.entries()) {
    if (block.getBoundingClientRect().top > limit) break;
    index = i;
  }
  highlightUnit(index);
}
window.addEventListener('scroll', followScroll, { passive: true });
window.addEventListener('resize', followScroll);
function enter(el) {
  el.classList.remove('enter');
  void el.offsetWidth;
  el.classList.add('enter');
}

// Dots jump through the outline. The active dot tracks the open lesson.
function locateUnit(i) {
  const rail = $('topicsNav');
  const unit = outlines[i];
  setOpen(unit, true);
  if (!rail.clientHeight) return;
  rail.scrollTop += unit.getBoundingClientRect().top - rail.getBoundingClientRect().top - (i === 0 ? 72 : 46);
  if (activeIndex === i) revealLesson(true);
}
function revealLesson(opening = false) {
  const rail = $('topicsNav'),
    link = lessonLinks.get(currentLesson);
  if (!link || !rail.clientHeight) return;
  const box = rail.getBoundingClientRect(),
    target = link.getBoundingClientRect();
  if (opening && target.bottom > box.bottom) {
    const tag = rail.querySelector('[data-chapter="' + lessons[currentLesson].chapter + '"]');
    const start = tag.getBoundingClientRect().top;
    const offset = target.bottom - start < box.height - 85 ? start - 50 : target.top - box.height / 2;
    rail.scrollTop += offset - box.top;
    return;
  }
  if (target.bottom > box.bottom) rail.scrollTop += target.bottom - box.bottom + 16;
  if (target.top < box.top + 38) rail.scrollTop += target.top - box.top - 48;
}
function showLesson(id) {
  const i = lessons[id].unit - 1,
    j = data.unitIds[i].indexOf(id),
    topics = choose(units, unitsCN)[i][1];
  const first = !currentLesson;
  if (first && activeIndex >= 0) {
    savedPosition = { unit: i, offset: blocks[i].getBoundingClientRect().top, side: $('unitsNav').scrollTop };
  }
  lessonLinks.get(currentLesson)?.removeAttribute('aria-current');
  currentLesson = id;
  catalog.classList.add('reading');
  $('unitOverview').hidden = true;
  $('topicsNav').hidden = $('selectedCourse').hidden = false;
  $('mobileLabel').textContent = numberOf(id) + ' · ' + topics[j];
  if (first) {
    activeIndex = -1;
    $('unitsNav').scrollTop = 0;
  }
  highlightUnit(i);
  outlines.forEach((unit, k) => unit.classList.toggle('current', k === i));
  setOpen(outlines[i], true);
  lessonLinks.get(id).setAttribute('aria-current', 'page');
  $('lessonTitle').innerHTML = '<span>' + esc(numberOf(id)) + '</span>' + esc(topics[j]);

  document.title = numberOf(id) + ' ' + topics[j] + ' · ' + platform.name;
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (first) locateUnit(i);
  else revealLesson();
  enter($('selectedCourse'));
  profile.last = id;
  renderLesson(id);
  updateCatalog();
  $('lessonTitle').focus({ preventScroll: true });
  if (pendingWord) focusWord();
  else restoreReading(profile.position[id]);
  saveStudy();
}
$('unitsNav').addEventListener('transitionend', (e) => {
  if (e.propertyName === 'width' && currentLesson) revealLesson();
});
function showOverview() {
  const previous = currentLesson;
  currentLesson = '';
  activeIndex = -1;
  catalog.classList.remove('reading');
  $('unitOverview').hidden = false;
  $('topicsNav').hidden = $('selectedCourse').hidden = true;
  document.title = 'Catalog · ' + platform.name;
  const i = previous ? lessons[previous].unit - 1 : 0;
  const position = savedPosition;
  savedPosition = null;
  if (previous && position?.unit === i) {
    window.scrollBy({ top: blocks[i].getBoundingClientRect().top - position.offset, behavior: 'instant' });
    $('unitsNav').scrollTop = position.side;
  } else if (previous) {
    setOpen(blocks[i], true);
    $('unitOverview')
      .querySelector('[href="#lesson/' + previous + '"]')
      .scrollIntoView({ block: 'center', behavior: 'instant' });
  } else jumpToUnit(i);
  followScroll();
  if (previous) {
    const link = $('unitOverview').querySelector('[href="#lesson/' + previous + '"]');
    link?.focus({ preventScroll: true });
    enter($('unitOverview'));
  }
}
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
function route() {
  stopPlayback();
  if (currentLesson) {
    clearTimeout(readingTimer);
    saveStudy();
    if (location.hash !== '#lesson/' + currentLesson) disposeCards($('courseBody'));
  }
  tick();
  if (material.open) material.close();
  if ($('transfer').open) $('transfer').close();
  hideTerm();
  catalog.classList.remove('focusMode');
  $('toggleOutline').setAttribute('aria-expanded', 'true');
  $('toggleOutline').title = 'Hide outline';
  const hash = location.hash;
  const previous = data.aliases?.lesson?.[hash.slice(8)];
  if (hash.startsWith('#lesson/') && previous) {
    location.replace('#lesson/' + previous);
    return;
  }
  const id = hash.slice(8),
    lesson = hash.startsWith('#lesson/') && topicIds.includes(id);
  const inCatalog = enabled.lessons && (hash === '#catalog' || lesson);
  collapseRail();
  if (detail.open) detail.close();
  const inHub = (enabled.vocabulary && hubIs('vocabulary')) || (enabled.mistakes && hubIs('mistakes'));
  const inExam = enabled.exams && (hash === '#ap' || hash.startsWith('#ap/') || hash === '#exam');
  const inPractice = inExam || (enabled.questions && (hash === '#practice' || hash.startsWith('#practice/')));
  practice.hidden = !inPractice;
  hubEl.hidden = !inHub;
  retry = null;
  document.querySelectorAll('[data-panel]').forEach((btn) => {
    if (hubIs(btn.dataset.panel.toLowerCase())) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  const wasHidden = catalog.hidden;
  $('dashboard').hidden = inCatalog || inHub || inPractice;
  document.body.classList.toggle('browsing', inCatalog || inHub || inPractice);
  catalog.hidden = !inCatalog;
  if (inCatalog) {
    $('catalogTab').setAttribute('aria-current', 'page');
    if (wasHidden) {
      activeIndex = -1;
      currentLesson = '';
      savedPosition = null;
    }
    if (lesson) showLesson(id);
    else showOverview();
  } else {
    $('catalogTab').removeAttribute('aria-current');
    currentLesson = '';
    if (inExam && hash === '#exam') {
      document.title = 'Mock exam · ' + platform.name;
      showMock();
      return;
    }
    if (inExam) {
      document.title = examTitle + ' · ' + platform.name;
      showExam();
      return;
    }
    if (inPractice) {
      document.title = 'Practice · ' + platform.name;
      showPractice();
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    if (inHub) {
      document.title = (hubIs('vocabulary') ? 'Vocabulary' : 'Mistakes') + ' · ' + platform.name;
      if (openShortcut()) return;
      showHub();
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    renderContinue();
    renderStats();
    showReview();
    document.title = platform.name + ' · ' + subject;
    const target = hash === '#stats' ? $('stats') : hash === '#review' ? $('prompt') : null;
    if (target && !target.hidden) target.scrollIntoView({ block: 'center', behavior: 'instant' });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }
}
$('catalogTab').onclick = () => {
  if (location.hash === '#catalog') jumpToUnit(0);
  else location.hash = 'catalog';
};
$('toggleOutline').onclick = () => {
  const hidden = catalog.classList.toggle('focusMode');
  $('toggleOutline').setAttribute('aria-expanded', String(!hidden));
  $('toggleOutline').title = hidden ? 'Show outline' : 'Hide outline';
  if (!hidden) revealLesson();
};
function updateTitles(oldTop) {
  const data = choose(units, unitsCN);
  for (const [i, [name, titles]] of data.entries()) {
    const label = 'Unit ' + (i + 1) + ' ' + name;
    unitButtons[i].setAttribute('aria-label', label);
    if (currentLesson) unitButtons[i].title = label;
    for (const section of [blocks[i], outlines[i]]) {
      section.lang = lessonLang();
      section.querySelector('button').lastChild.textContent = name;
      section
        .querySelectorAll('.chapterTag')
        .forEach((tag) => (tag.textContent = chapterName(tag.dataset.chapter)));
      [...section.querySelectorAll('a')].forEach((link, j) => {
        (link.querySelector('strong') || link.lastChild).textContent = titles[j];
      });
    }
  }
  if (currentLesson) {
    const u = lessons[currentLesson].unit,
      title = topicName(currentLesson);
    $('lessonTitle').lang = lessonLang();
    $('lessonTitle').lastChild.textContent = title;
    $('mobileLabel').textContent = numberOf(currentLesson) + ' · ' + title;
    document.title = numberOf(currentLesson) + ' ' + title + ' · ' + platform.name;
    if (oldTop != null) $('topicsNav').scrollTop += outlines[u - 1].getBoundingClientRect().top - oldTop;
    revealLesson();
  } else if (activeIndex >= 0)
    $('mobileLabel').textContent = 'Unit ' + (activeIndex + 1) + ' · ' + data[activeIndex][0];
}

;
hubEl.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) {
    const title = e.target.closest('[data-expand]');
    if (title) retryAction(title.dataset.expand);
    return;
  }
  const d = b.dataset;
  if (d.filter) {
    if (hubIs('vocabulary')) {
      wordFilter = d.filter;
      showVocabulary();
    } else {
      retry = null;
      missFilter = d.filter;
      showMistakes();
    }
  } else if (d.rate) rateTerm(d.rate);
  else if (d.pick != null) pickTerm(+d.pick);
  else if (d.location != null && deck) {
    lookupId = deck.queue[0];
    jumpWord(deck.sources[+d.location]);
  } else if (d.study) studyAction(d.study);
  else if (d.retry) retryAction(d.retry);
  else if (d.detail != null) openDetail(+d.detail, b);
});
function showHub() {
  if (hubIs('vocabulary')) showVocabulary();
  else if (hubIs('mistakes')) showMistakes();
}
document.querySelectorAll('[data-panel]').forEach(
  (button) =>
    (button.onclick = () => {
      const dest = button.dataset.panel.toLowerCase();
      if (hubIs(dest)) {
        deck = retry = null;
        showHub();
        window.scrollTo(0, 0);
      } else location.hash = dest;
    })
);
function applyLanguage() {
  hideTerm();
  const rail = $('topicsNav');
  const top =
    currentLesson && rail.clientHeight
      ? outlines[lessons[currentLesson].unit - 1].getBoundingClientRect().top
      : null;
  document.body.classList.toggle('chinese', zh);
  $('language').value = zh ? 'zh' : 'en';
  updateTitles(top);
  if (currentLesson) renderLesson(currentLesson);
  if (!$('dashboard').hidden) {
    renderContinue();
    renderWord();
    showReview();
  }
  if (!practice.hidden)
    location.hash === '#exam'
      ? showMock()
      : location.hash.startsWith('#ap')
        ? showExam(true)
        : showPractice();
  if (!hubEl.hidden) showHub();
}
$('language').onchange = () => {
  const pos = currentLesson ? bookmark() : null;
  const ref =
    !catalog.hidden && !currentLesson
      ? [...document.querySelectorAll('.lessonRow')].find((el) => el.getBoundingClientRect().bottom > 160)
      : null;
  const y = ref?.getBoundingClientRect().top;
  zh = $('language').value === 'zh';
  applyLanguage();
  saveStudy();
  if (pos) restoreReading(pos);
  if (ref) window.scrollBy({ top: ref.getBoundingClientRect().top - y, behavior: 'instant' });
};
function startStudy() {
  configureShell();
  swapWord();
  shuffleReview();
  updateCatalog();
  $('language').value = zh ? 'zh' : 'en';
  document.body.classList.toggle('chinese', zh);
  updateTitles();
  renderWord();
  if (data.preview?.lesson && !location.hash)
    history.replaceState(null, '', '#lesson/' + data.preview.lesson);
  if (data.preview?.term && !location.hash) history.replaceState(null, '', '#vocabulary');
  window.addEventListener('hashchange', route);
  route();
  if (data.preview?.term && termIndex.has(data.preview.term))
    openDetail(termIndex.get(data.preview.term), null);

  document.body.dataset.ready = 'true';
}
if (serverSync) serverSync.start().then(startStudy);
else startStudy();
