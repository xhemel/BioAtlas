"""Build a self-contained BioAtlas reader. No dependencies beyond Python 3.10+."""
from pathlib import Path
import argparse, hashlib, json, re, shutil, sys
# Resolve only sibling source files even under python -I
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
import textbook as tx
def read(name):
    return (ROOT/name).read_text(encoding='utf8')
def j(name):
    return json.loads(read(name))
def compile_data():
    data=tx.parse(j('library/index.json'))
    data['extras']=j('content/practice.json')
    tx.check_practice(data,False)
    data['guides']=tx.prompt_help(data,False)
    data['terms'].extend(tx.primer(data,False))
    examples=j('data/examples.json')
    for term in data['terms']:
        u=term['usage']
        if u['ref']:u['translation']=examples[u['en']]
    data['senses']=j('content/senses.json')
    for key in ['narrative','captions','captionEdits']: data[key]=j('content/'+key+'.json')
    data['ap']=tx.syllabus_map(data,False)
    copy=j('content/reading.json')
    passages=j('data/passages.json')
    clean=lambda s: re.sub(r'\s+','',tx.unicodedata.normalize('NFKC',s.replace('\uf0a2','′')))
    for lesson in data['lessons']:
        for item in lesson['readings']:
            line=passages[item['en']]
            d,a,b=item['ref']
            assert clean(line['en']) in clean(' '.join(data['docs'][d]['pages'][a-1:b])),(d,a,line)
            item.update(en=line['en'],translation=line['zh'])
        for b in lesson['blocks']:
            b['text']=copy.get(b['text'],b['text'])
    data['lessons']={l['id']:l for l in data['lessons']}
    for doc in data['docs'].values():
        assert hashlib.sha256((ROOT/'library'/(doc['id']+'.pdf')).read_bytes()).hexdigest()==doc['sha']
    return data
from curriculum import prepare
def build(hosted=False):
    data=compile_data()
    review={}
    for line in read('data/review.txt').splitlines():
        key,title,goal=line.split('|')
        assert key not in review and title and goal
        review[key]=(title,goal)
    for group,prefix in [('topics',''),('skills','SP')]:
        for t in data['ap'][group]:
            t['title'],t['objective']=review.pop(prefix+t['id'])
    assert not review
    prepare(data,j,tx)
    data['controlText']=j('data/control-text.json')
    assert len(data['controlText'])>=866 and all(value.strip() and not re.search('[一-鿿]',value) for value in data['controlText'].values())
    css='\n'.join(read('app/'+n+'.css') for n in ['prototype','words','diagrams','lab','reader'])
    assert not re.search(r'(?m)^\s*(?:let|const|function)\s',css)
    assert '#lessonTitle' in css and '#courseBody' in css
    if hosted:css+="\n"+read("app/hosted.css")
    js='\n'.join('// '+n+'\n'+read('app/'+n+'.js') for n in ['core','progress','glossary','words','diagrams','external' if hosted else 'embedded','materials','challenges','quiz','punnett','reader','home','routes'])
    js+='\n'+'\n'.join(tx.read(f) for f in sorted((ROOT/'figures').glob('*.js')))
    if hosted:js+='\n'+read('app/hosted.js')
    js+='\n'+read('app/startup.js')
    assert '</script' not in js.lower()
    payload={'maple':'library/maple.png','pdf':'vendor/pdf.mjs','worker':'vendor/worker.mjs',**{k:'library/'+k+'.pdf' for k in data['docs']}}
    binaries='' if hosted else ''.join(f'<script type="application/octet-stream" id="bin-{k}">{tx.base(ROOT/name)}</script>' for k,name in payload.items())
    html=read('app/template.html').replace('/*STYLES*/',css)
    html+='<script type="text/plain" id="pdfjs-license">'+read('vendor/pdfjs.LICENSE')+'</script>'
    html+=binaries+'\n<script type="application/json" id="course-data">'+tx.dump(data)+'</script>\n<script>\n"use strict";\n'+js+'\n</script></body></html>\n'
    if hosted:
        root=ROOT/'dist'
        for key,path in payload.items():
            file=Path(path)
            dest=root/('books' if file.suffix=='.pdf' else 'assets')/file.name
            dest.parent.mkdir(exist_ok=True,parents=True)
            shutil.copyfile(ROOT/path,dest)
        dest=root/'index.html'
    else:
        dest=ROOT/'release'/'BioAtlas.html'
        dest.parent.mkdir(exist_ok=True)
        shutil.copyfile(ROOT/'vendor/pdfjs.LICENSE',dest.parent/'pdfjs.LICENSE')
        shutil.copyfile(ROOT/'USAGE.md',dest.parent/'使用说明.md')
    dest.write_text(html,encoding='utf8')
    print('HTML',dest.stat().st_size,hashlib.sha256(dest.read_bytes()).hexdigest())
if __name__=='__main__':
    arg=argparse.ArgumentParser(description=__doc__)
    arg.add_argument('--hosted',action='store_true',help='Build for an authenticated same-origin service with a progress API')
    build(arg.parse_args().hosted)
