"""Ajoute le bloc « Questions fréquentes » et son JSON-LD aux fiches de gels, dans les 6 langues.
Source : tools/faq-gels.json. Écrit aussi les clés dans i18n-product.js (puis lancer node tools/build-i18n.js).
Relançable sans doublon."""
import json,re,html
D=json.load(open('tools/faq-gels.json',encoding='utf8'))
LANGS=['fr','en','de','es','it','pt']
e=lambda t:html.escape(t,quote=False)
src=open('i18n-product.js',encoding='utf8',newline='').read()
dic={l:{} for l in LANGS}
def titre(l):
    p=('' if l=='fr' else l+'/')+'gel-lubrifiant-anal-bio.html'
    return html.unescape(re.search(r'data-i18n="analbio_h2_faq">(.*?)<',open(p,encoding='utf8').read())[1])
for f,d in D.items():
    k=d['cle']
    for l in LANGS:
        p=f if l=='fr' else f'{l}/{f}'
        s=open(p,encoding='utf8',newline='').read()
        s=re.sub(r'<!-- faq-gels -->.*?<!-- /faq-gels -->\n?','',s,flags=re.S)
        t=titre(l)
        b=f'<!-- faq-gels --><hr class="separator">\n<h2 class="section-title" data-i18n="analbio_h2_faq">{e(t)}</h2>\n'
        for i,(a,r) in enumerate(d[l],1):
            b+=f'<h3 class="faq-q" data-i18n="{k}_q{i}" style="font-size:16px;font-weight:400;margin:22px 0 8px;">{e(a)}</h3>\n<p class="product-description" data-i18n="{k}_a{i}">{e(r)}</p>\n'
            dic[l][f'{k}_q{i}']=e(a);dic[l][f'{k}_a{i}']=e(r)
        b+='<!-- /faq-gels -->\n'
        s,n=re.subn(r'([ \t]*</div>\s*</div>\s*</section>\s*(?:<p class="lien-gamme"|<section class="related-products"))',lambda m:b+m[1],s)
        assert n==1,(p,n)
        ld={"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":a,"acceptedAnswer":{"@type":"Answer","text":r}} for a,r in d[l]]}
        s=s.replace('</head>','<!-- faq-gels --><script type="application/ld+json">'+json.dumps(ld,ensure_ascii=False,separators=(',',':'))+'</script><!-- /faq-gels -->\n</head>',1)
        open(p,'w',encoding='utf8',newline='').write(s)
src=re.sub(r'  /\* faq-gels \*/.*?/\* /faq-gels \*/\r?\n','',src,flags=re.S)
bloc='  /* faq-gels */ var DQ='+json.dumps(dic,ensure_ascii=False,separators=(',',':'))+'; for(var lq in DQ){ if(!D[lq]) D[lq]={}; for(var kq in DQ[lq]) D[lq][kq]=DQ[lq][kq]; } /* /faq-gels */\n'
assert src.count('  var G=')==1
src=src.replace('  var G=',bloc+'  var G=')
open('i18n-product.js','w',encoding='utf8',newline='').write(src)
