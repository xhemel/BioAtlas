#!/usr/bin/env python3
"""Compile BioAtlas without a network connection or a package manager (Python 3.10+)."""
from __future__ import annotations
import base64, json, re, hashlib, html, sys, unicodedata
from pathlib import Path
ROOT=Path(__file__).resolve().parent
APP=ROOT/'app'; CONTENT=ROOT/'content'; LIB=ROOT/'library'
def read(p): return p.read_text(encoding='utf-8')
def dump(data):return json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c').replace('\u2028',r'\u2028').replace('\u2029',r'\u2029')
def base(p):return base64.b64encode(p.read_bytes()).decode()
def refs(s,docs):
    output=[]
    for ref in s.split(','):
        m=re.fullmatch(r'([a-z0-9]+):(\d+)(?:-(\d+))?',ref.strip())
        if not m: raise ValueError('引用应写成 c1:3-10,review:1 → '+s)
        key,a,b=m.groups();a=int(a);b=int(b or a)
        assert 1<=a<=b<=len(docs[key]['pages']),ref
        output.append([key,a,b])
    return output
def regular(s):
    return unicodedata.normalize('NFKC',s.lower()).translate(str.maketrans('−–‐‑—’′‘',"-----'''"))
def bare(s):
    return ''.join(c for c in unicodedata.normalize('NFKD',s).lower() if c.isalnum())
def spans_for(t,en):
    # Preserve original classroom typography, even for superscripts and ligatures.
    idx=[i for i,c in enumerate(en) for _ in regular(c)]
    forms=sorted({regular(a) for a in [t['name'],*t['aliases']] if a},key=len,reverse=True)
    variants=[re.escape(a).replace(r'\ ',r'[\s-]+').replace(r'\-',r'[\s-]+') for a in forms]
    pat=r'(?<![a-z0-9])(?:'+'|'.join(variants)+r')(?![a-z0-9])'
    return [[idx[m.start()],idx[m.end()-1]+1] for m in re.finditer(pat,regular(en))]
def examples(terms,docs,lines):
    rows=0
    for i,row in enumerate(lines,1):
        if not row.strip() or row.startswith('//'):continue
        try:
            targets,source,en,zh=map(str.strip,row.split('|'))
            assert targets and source and en and zh and re.search('[一-鿿]',zh)
            ref=None
            if source!='-':
                ref,=refs(source,docs)
                k,a,b=ref
                assert a==b and bare(en) and bare(en) in bare(docs[k]['pages'][a-1]),'原句不在标注页内'
            for w in targets.split(';'):
                t=terms[w.casefold()]
                assert t['name']==w and 'usage' not in t,'词名大小写或重复 '+w
                spans=spans_for(t,en)
                assert spans,'没有出现词名或别名 '+w
                t['usage']=dict(en=en,ref=ref,zh=zh,spans=spans)
            rows+=1
        except Exception as e:raise ValueError(f'usage.txt:{i} {row[:80]} {e!r}') from e
    print('usage rows',rows,'guided terms',sum('usage' in t for t in terms.values()))
def parse(docs,partial=False):
    units=json.loads(read(CONTENT/'outline.json'))
    chapters={ch[0]:dict(unit=u+1,key=ch[0],zh=ch[1],en=ch[2],tag=ch[3] if len(ch)>3 else '') for u,(_,_,chap) in enumerate(units) for ch in chap}
    lessons={}; terms={}
    for source in sorted(CONTENT.glob('*.bio')):
        for i,raw in enumerate(read(source).splitlines(),1):
            line=raw.strip()
            if not line or line.startswith('//'):continue
            try:
                mark,rest=line.split(' ',1)
                parts=[t.strip() for t in rest.split('|')]
                if mark=='##':
                    key,zh,en,r,p,lab=parts
                    assert key not in lessons and re.fullmatch(r'[A-Z0-9]+\.\d+',key)
                    ch=key.split('.')[0];assert ch in chapters
                    lesson=lessons[key]=dict(id=key,chapter=ch,unit=chapters[ch]['unit'],zh=zh,en=en,refs=refs(r,docs),pre=p.split(),lab=lab,blocks=[],terms=[],pairs=[],readings=[])
                elif mark=='?':lesson['ask']=rest
                elif mark in ('@','+'):
                    if mark=='@':
                        src,title,body=parts
                        a=refs(src,docs)[0]
                    else:title,body=parts;a=None
                    lesson['blocks'].append(dict(ref=a,title=title,text=body))
                elif mark=='>':
                    src,en,zh=parts
                    lesson['readings'].append(dict(ref=refs(src,docs)[0],en=en,zh=zh))
                elif mark==':':
                    word,zh,meaning,*more=parts
                    assert word.casefold() not in terms, '重复词条 '+word
                    assert len(more)<=1
                    terms[word.casefold()]=dict(name=word,zh=zh,desc=meaning,aliases=[s.strip() for s in more[0].split(';')] if more and more[0] else [],lesson=key)
                    lesson['terms'].append(word)
                elif mark=='&':lesson['terms'].extend(parts)
                elif mark=='~':
                    assert len(parts)==2
                    lesson['pairs'].append(parts)
                elif mark=='=':
                    assert len(parts)==2
                    lesson['concept']=parts
                elif mark=='^':
                    q,chain,a=parts;items=[s.strip() for s in chain.split('→')]
                    assert len(items)>=3 and len(set(items))==len(items) and all(items)
                    lesson['chain']=[q,items,a]
                elif mark=='*':
                    q,right,b,c,d,expl=parts
                    assert len(set([right,b,c,d]))==4
                    lesson['apply']=[q,[right,b,c,d],expl]
                else:raise ValueError('未知标记 '+mark)
            except Exception as e:raise RuntimeError(f'{source.name}:{i} {raw[:100]} {e!r}') from e
    lessons=sorted(lessons.values(),key=lambda l:(list(chapters).index(l['chapter']),int(l['id'].split('.')[1])))
    for row in read(CONTENT/'clues.txt').splitlines():
        if not row or row.startswith('//'):continue
        word, clue=row.split('|')
        t=terms[word.casefold()]
        assert 'clue' not in t and clue
        t['clue']=clue
    for t in terms.values():
        for name in [t['name'],*t['aliases']]:
            pattern=r'(?<![A-Za-z0-9])'+re.escape(name)+r'(?![A-Za-z0-9])'
            assert not re.search(pattern,t.get('clue',t['desc']),re.I), '提示含答案，请提供独立提示 '+t['name']
    examples(terms,docs,read(CONTENT/'usage.txt').splitlines())
    if not partial:
        unplaced=[t['name'] for t in terms.values() if not t.get('usage')]
        assert not unplaced,('核心术语缺少英文例句和中文拆读',unplaced)
    ids={l['id'] for l in lessons}
    coverage={k:set() for k in docs}
    for l in lessons:
        for k in ('zh','en','ask','refs','blocks','terms','pairs','readings','concept','chain','apply'):assert l.get(k),(l['id'],k)
        assert all(w.casefold() in terms for w in l['terms']),(l['id'],l['terms'])
        if not partial: assert all(p in ids for p in l['pre']),(l['id'],l['pre'])
        for doc,s,e in l['refs']:coverage[doc].update(range(s,e+1))
        for b in l['blocks']+l['readings']:
            if b['ref']:
                k,s,e=b['ref'];assert any(d==k and s>=start and e<=end for d,start,end in l['refs']),(l['id'],b)
    if not partial:
        assert set(l['chapter'] for l in lessons)==set(chapters)
        missed={k:sorted(set(range(1,len(docs[k]['pages'])+1))-v) for k,v in coverage.items() if len(v)<len(docs[k]['pages'])}
        assert not missed,missed
    # Only trusted site data can add links. User imports never populate this
    # index. Titles identify the exact paragraph, including in peek mode.
    links={}
    for row in read(CONTENT/'supplement-links.txt').splitlines():
        if not row or row.startswith('//'):continue
        target,title,credit,url=row.split('|')
        assert url.startswith('https://') and credit,row
        if partial and target not in ids:continue
        found=[i for l in lessons if l['id']==target for i,b in enumerate(l['blocks']) if b['title']==title]
        assert len(found)==1,row
        dest=links.setdefault(target,{}).setdefault(found[0],[])
        assert all(v[1]!=url for v in dest), row
        dest.append([credit,url])
    extras={(l['id'],b['title']):(b,i) for l in lessons for i,b in enumerate(l['blocks']) if not b['ref']}
    for row in read(CONTENT/'supplement-kinds.txt').splitlines():
        if not row or row.startswith('//'):continue
        target,title,kind=row.split('|')
        if partial and target not in ids:continue
        b,_=extras[target,title]
        assert kind in {'算例','读图','练习','类比'} and 'kind' not in b,row
        b['kind']=kind
    # The bibliography supports the principle. Numeric exercises and
    # analogies remain clearly identifiable as teaching examples.
    if not partial:
        missing=[k for k,(_,i) in extras.items() if not links.get(k[0],{}).get(i)]
        assert not missing,('补充讲解缺依据',missing)
        print('supplements',len(extras),'tagged activities',sum('kind' in b for b,_ in extras.values()),'source links',sum(len(l) for d in links.values() for l in d.values()))
    corrections=[]
    for row in read(CONTENT/'corrections.txt').splitlines():
        if not row.strip() or row.startswith('//'):continue
        target,src,title,details,check,link=row.split('|')
        assert link.startswith('https://')
        if not partial: assert set(target.split())<=ids,target
        corrections.append(dict(lessons=target.split(),ref=refs(src,docs)[0],title=title,text=details,check=check,url=link))
    figures={}
    for file,label in [('figures.txt','原图拆读'),('page-guides.txt','原页自测')]:
        for row in read(CONTENT/file).splitlines():
            if not row.strip() or row.startswith('//'):continue
            src,keywords,question,answer=row.split('|')
            (k,p,end),=refs(src,docs)
            assert src not in figures and p==end and src==f'{k}:{p}' and keywords and question and answer,row
            figures[src]=dict(keywords=keywords,q=question,a=answer,kind=label)
    # Exclude chapter-level page spans when checking whether a specific
    # passage, reading or guided question can be shown by the PDF reader.
    linked={f'{k}:{p}' for l in lessons for b in l['blocks']+l['readings'] if b['ref']
            for k,i,j in [b['ref']] for p in range(i,j+1)}
    if not partial:
        expected={f'{k}:{p}' for k,pages in coverage.items() for p in pages}
        assert expected==linked|figures.keys(), sorted(expected-linked-figures.keys())
    print('page guides',len(figures),'specific text references',len(linked),'total guided pages',len(linked|figures.keys()))
    print('lessons',len(lessons),'terms',len(terms),'pages',sum(map(len,coverage.values())),'corrections',len(corrections))
    return dict(links=links,units=units,chapters=chapters,lessons=lessons,terms=list(terms.values()),corrections=corrections,docs=docs,figures=figures)
def primer(data,partial):
    basics=json.loads(read(CONTENT/'basics.json'))
    credits=json.loads(read(CONTENT/'primer-sources.json'))
    lessons={l['id']:l for l in data['lessons']}
    reserved={regular(a) for t in data['terms'] for a in [t['name'],*t['aliases']]}
    result=[]
    for t in basics:
        k=t['name'];links=[t['lesson'],*t['also']]
        if partial and t['lesson'] not in lessons:continue
        assert len(set(links))==len(links) and (partial or set(links)<=lessons.keys()),(k,links)
        forms={regular(a) for a in [k,*t['aliases']]}
        assert all(forms) and not forms&reserved,(k,forms&reserved)
        reserved|=forms
        assert t['guide'] and t['zh'] and t['desc'] and not spans_for(t,t['desc']),k
        en=t.pop('en');spans=spans_for(t,en)
        assert spans and len(en.split())>4,k
        t['usage']=dict(en=en,zh=t.pop('guide'),ref=None,spans=spans)
        t['basic']=True
        keys=t.pop('source').split()
        t['sources']=[credits[a] for a in keys]
        assert t['sources'] and all(name and url.startswith('https://') for name,url in t['sources']),k
        result.append(t)
        for lesson in links:
            if lesson in lessons:lessons[lesson].setdefault('basics',[]).append(k)
    print('optional basics',len(result),'primer lessons',sum('basics' in l for l in lessons.values()))
    return result
def syllabus_map(data,partial):
    ap=json.loads(read(CONTENT/'ap-map.json'))
    index={x['id']:x for x in data['lessons']}
    topics,skills=ap['topics'],ap['skills']
    expected=[f'{i}.{j}' for i,n in enumerate([7,10,5,6,5,8,12,7],1) for j in range(1,n+1)]
    assert [v['id'] for v in topics]==expected
    assert [v['id'] for v in skills]==list('123456')
    assert all(ap[k].startswith('https://apcentral.collegeboard.org/') for k in ['url','home','updates'])
    assert [v['page'] for v in topics]==sorted({v['page'] for v in topics})
    assert sum(len(v['targets']) for v in topics)==97
    for v in topics+skills:
        k=v['id'];is_topic='.' in k
        assert all(v[x] for x in ['id','zh','en','goal','scope','main','page'])
        if is_topic:
            assert v['skills'] and set(v['skills'])<=set('123456')
            assert v['targets'] and v['targets']==[k+'.'+s for s in 'ABCD'[:len(v['targets'])]]
            assert 39<=v['page']<=170
        else:assert v['page']==(19 if int(k)<=3 else 20)
        refs=v['main']+v.get('more',[])
        assert len(refs)==len(set(refs)),k
        for lesson in refs:
            if partial and lesson not in index:continue
            assert lesson in index,(k,lesson)
            index[lesson].setdefault('ap',[]).append(k if is_topic else 'SP'+k)
        if partial:
            for name in ('main','more'):
                if name in v:v[name]=[a for a in v[name] if a in index]
    print('AP topics',len(topics),'practices',len(skills),'linked lessons',sum('ap' in v for v in index.values()))
    return ap
def check_practice(data,partial):
    ids={l['id'] for l in data['lessons']}
    taken=ids|{'mc_'+k for k in ids}
    stems=set()
    covered=set()
    extras=data['extras']
    for q in extras:
        k=q['id'];lesson=q['lesson']
        assert re.fullmatch(r'[a-zA-Z0-9_.-]{1,90}',k) and k not in taken,k
        assert (lesson in ids or partial) and q['q'].strip() and q['q'] not in stems and q['explain'].strip(),k
        assert q['type']=='mcq'
        assert 2<=len(q['options'])<=6 and len(set(q['options']))==len(q['options']) and 0<=q['answer']<len(q['options']),k
        if 'table' in q:
            rows=q['table']
            assert 2<=len(rows)<=120 and all(2<=len(x)==len(rows[0])<=10 and all(isinstance(v,(str,int,float)) for v in x) for x in rows),k
        taken.add(k);stems.add(q['q']);covered.add(lesson)
    assert covered<=ids

def prompt_help(data,partial):
    """Pair after-answer hints with the exact stem, including lesson MCQs."""
    stems={'mc_'+l['id']:l['apply'][0] for l in data['lessons']}
    stems.update({q['id']:q['q'] for q in data['extras']})
    result={}
    for num,line in enumerate(read(CONTENT/'prompt-reading.txt').splitlines(),1):
        key,*cells=map(str.strip,line.split('|'))
        if partial and key not in stems:continue
        assert key in stems and key not in result and len(cells) in (4,6,8),(num,key)
        stem=stems[key];pos=0;pairs=[]
        for en,zh in zip(cells[::2],cells[1::2]):
            start=stem.find(en,pos)
            assert start>=0 and en and len(zh)>=7 and re.search('[一-鿿]',zh),(num,key,en)
            pos=start+len(en)
            assert (start==0 or not stem[start-1].isalpha()) and (pos==len(stem) or not stem[pos].isalpha()),(num,key,en)
            pairs.append([en,zh])
        result[key]=pairs
    assert result.keys()==stems.keys(),stems.keys()-result.keys()
    print('English question guides',len(result),'excerpts',sum(map(len,result.values())))
    return result
