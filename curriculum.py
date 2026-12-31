"""Compile the reading order. Blocks own content, cards own only references and settings."""
from collections import Counter,defaultdict
from itertools import permutations
import re
def prepare(data,j,tx):
    lessons,outline=data['lessons'],data['units']
    ids=[[k for k,l in lessons.items() if l['unit']==u] for u in range(1,len(outline)+1)]
    assert len(ids)==8 and len(data['chapters'])==26 and sum(ids,[])==list(lessons)
    for name,field,n in [('units','en',1),('unitsCN','zh',0)]:
        data[name]=[[row[n],[lessons[k][field] for k in part]] for row,part in zip(outline,ids)]
    data['unitIds']=ids
    en,sources,models,inserts=(j('data/'+p+'.json') for p in ['english','sources','models','inserts'])
    assert set(en)==set(lessons) and (sources.keys()|models.keys()|inserts.keys())<=lessons.keys()
    translations=j("data/goals.json")
    assert translations.keys()==lessons.keys()
    extras=data['extras']
    for p in ['extra','mendel-questions','cases','past','challenges']:
        extras.extend(j('data/'+p+'.json'))
    pools=defaultdict(lambda:defaultdict(list))
    seen=set()
    for q in extras:
        k=q['id']
        assert k not in seen and q['lesson'] in lessons
        seen.add(k)
        if q['type'] in ('matching','sorting'):
            assert len(q['pairs'])==3 and len(set(v[1] for v in q['pairs']))==3
            q['options']=list(permutations(range(3)))
            q['answer']=0
        else:
            assert q['type']=='mcq' and 0<=q['answer']<len(q['options'])==4
        assert q.get('explain') and q['q']
        if q.get('group')=='ap':
            # A typography break only. The stem is still a verbatim sequence of words.
            original=q['q']
            split=re.split(r'(?<=\.) (?=(?:Which of the following|Based on |What is |In which of the following))',original)
            if len(split)>1:
                q['q'],q['stimulus']=split[-1],' '.join(split[:-1])
                assert q['stimulus']+' '+q['q']==original
        q.setdefault('group','case')
        pools[q['lesson']][q['group']].append(k)
    topics=data['topics']={}
    cards=set()
    def make_card(uid,kind,title,category,**kwargs):
        assert uid not in cards,uid
        cards.add(uid)
        return dict(id=uid,type=category,title=title,content=dict(kind=kind,**kwargs))
    for ref,l in lessons.items():
        a=en[ref]
        n=len(l['blocks'])
        assert n==len(a['blocks']) and len(a['goals'])==2
        quotes=[dict(en=r['en'],zh=r['translation'],ref=r['ref'],guide=r['zh']) for r in l['readings']]
        for q in sources.get(ref,[]):
            d,start,end=q['ref']
            assert tx.bare(q['en']) in tx.bare(' '.join(data['docs'][d]['pages'][start-1:end])),(ref,q)
            if not any(tx.bare(r['en'])==tx.bare(q['en']) for r in quotes):quotes.append(q)
        story=[]
        assert len(translations[ref])==2
        goals=list(zip(a['goals'],translations[ref]))
        topics[ref]=dict(lessons=[ref],goals=goals,heading=[a['ask'],l['ask']],quotes=quotes,story=story)
        place=defaultdict(list)
        key=ref.replace('.','-')
        def add(index,card):
            assert -1<=index<n,(ref,index)
            place[index].append(dict(card=card))
        route=data['narrative'][ref]
        for i,q in enumerate(quotes):
            doc,start,end=q['ref']
            matches=[j for j,b in enumerate(l['blocks']) if b['ref'] and doc==b['ref'][0] and start<=b['ref'][2] and end>=b['ref'][1]]
            pos=matches[0] if matches else min(i,n-1)
            place[pos].append(dict(quote=i))
        for pos,step in route['stills']:
            assert 0<=pos<n
            place[pos].append(dict(still=step))
        moving=ref in ('1.1','6.3','9.4','10.4','11.4','12.3','13.5','16.6','17.8','C.12','C.13')
        kind,category=('animation','animation') if moving else ('sequence','experiment')
        add(route['main'],make_card('notes-'+l['lab'],kind,'Illustrated guide',category,ref=ref))
        if ref in models:
            fig=models[ref]
            kind='simulation' if fig in ['7.5','8.2','8.4'] else 'interactive'
            pos=n-2 if route['main']!=n-2 else n-1
            add(pos,make_card('model-'+key,'figure','Explore',kind,model=fig))
        assigned=set()
        for item in inserts.get(ref,[]):
            ins=item.copy()
            pos,kind=ins.pop('after'),ins.pop('kind')
            if kind=='illustration':
                place[pos].append(ins)
                continue
            assigned.update(ins.get('items',[]))
            add(pos,make_card(ins.pop('id'),kind,ins.pop('title'),ins.pop('type'),**ins))
        pool=pools[ref]
        for group,title,category in [('challenge','Try it yourself','interactive'),('ap','AP question','ap'),('case','Apply what you learned','mcq')]:
            qs=[k for k in pool[group] if k not in assigned]
            if not qs:continue
            if group=='challenge':category=next(q['type'] for q in extras if q['id']==qs[0])
            pos=n-1 if group!='challenge' else n//2
            add(pos,make_card(group+'-'+key,'practice',title,category,items=qs))
        if not any(pool.values()):
            add(n-1,make_card('apply-'+key,'practice','Apply what you learned','mcq',items=['mc_'+ref]))
        story.extend(place[-1])
        for i,(b,(title,text)) in enumerate(zip(l['blocks'],a['blocks'])):
            assert title and text and not re.search("[一-龥]",title+text)
            b.update(heading=title,english=text)
            story.append(dict(block=i))
            story.extend(place[i])
        for node in story:
            for k in node.get('card',{}).get('content',{}).get('items',[]):
                assert k=='mc_'+ref or any(k in keys for keys in pool.values()),(k,ref)
    print('Units',len(ids),'chapters',len(data['chapters']),'lessons',len(topics),'blocks',sum(len(l['blocks']) for l in lessons.values()))
    print('Quotes',sum(len(t['quotes']) for t in topics.values()),'cards',len(cards),'stills',sum(len(x['stills']) for x in data['narrative'].values()))
    print('Bank',len(lessons)+len(extras),Counter(q['group'] for q in extras),len(lessons),'foundations')
