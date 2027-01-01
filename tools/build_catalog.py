#!/usr/bin/env python3
"""Build frozen browser assets from saved TickerInside holdings JSON files.
No networking. Preserve original benchmark assets. Input snapshots must be reviewed."""
import argparse, collections, hashlib, json, math, re
from pathlib import Path
P=argparse.ArgumentParser()
P.add_argument('input',type=Path,help='directory containing reviewed holdings captures and optional risk.json')
P.add_argument('--site',type=Path,default=Path(__file__).resolve().parents[1])
P.add_argument('--stock-limit',type=int,default=1500,help='direct stock identifiers including legacy identities; 0 means all')
A=P.parse_args()
def readjs(name):
    return json.loads((A.site/'assets'/name).read_text().split('=',1)[1].strip().rstrip(';'))
base={}
for i in range(1,4):base.update(readjs(f'funds-{i}.js'))
oldstocks=readjs('stocks.js')
aliases={'GOOG':'GOOGL','BRK-B':'BRK.B','BRK/B':'BRK.B','BRK.A':'BRK.B'}
canon=lambda t:aliases.get(t,t)
ticker_re=re.compile(r'[A-Z0-9][A-Z0-9.\-&*]{0,24}\Z')
def good(t):return isinstance(t,str) and bool(ticker_re.fullmatch(t)) and any(c.isalpha() for c in t) and t not in {'CASH','USD','EUR','JPY','GBP','NAN','NONE','N/A'}
def numbers(v):
    return {k:float(x) for k,x in (v or {}).items() if isinstance(k,str) and isinstance(x,(int,float)) and math.isfinite(x) and x>=0}
def source(d):
    l=(d.get('source') or {}).get('links',[{}])[0]
    provider=l.get('api_url') or d.get('page_url')
    orig=(d.get('sec_filing') or {}).get('filing_url') or (l.get('source_file') or {}).get('url') or provider
    if not provider or not orig:raise ValueError(f"No source URL for {d['ticker']}")
    return orig,provider
raw={}; manifest=[]
for p in sorted(A.input.glob('*.json')):
    b=p.read_bytes();d=json.loads(b)
    if not all(k in d for k in ('ticker','holdings_as_of','category','holdings','source')):continue
    if not d.get('holdings_as_of') or not isinstance(d['category'],dict):continue
    t=d['ticker']
    if not good(t):raise ValueError(t)
    if t in raw:raise ValueError(f'Duplicate snapshot {t}; choose one explicitly')
    raw[t]=d
    manifest.append({'ticker':t,'file':p.name,'sha256':hashlib.sha256(b).hexdigest(),'date':d['holdings_as_of'],'reused_legacy':t in base,'source':source(d)[0],'provider':source(d)[1]})
allfunds=set(raw)|set(base)
funds={}; candidates=collections.defaultdict(list)
special={'NTSX','NTSI','GDE','RSSB','RSST'}
for t,d in sorted(raw.items()):
    asset=d['category']['asset_class'];facets=d['category'].get('facets',{})
    breakdown=d.get('breakdown') or {}
    src,provider=source(d)
    positions=d['holdings']
    if any(not isinstance(x.get('weight_pct'),(int,float)) or not math.isfinite(x['weight_pct']) for x in positions):raise ValueError(t)
    nested=sorted({x['ticker'] for x in positions if x['ticker'] in allfunds and x['ticker']!=t}) if t in {'RSSB','RSST'} else []
    stocks=[[x['ticker'],x['weight_pct']] for x in positions if good(x.get('ticker')) and x['weight_pct']>0 and x['ticker'] not in allfunds]
    child=[[x['ticker'],x['weight_pct']] for x in positions if x['ticker'] in nested and x['weight_pct']>0]
    # Stock selection only from conventional equity snapshots with no reported other funds.
    if asset=='equity' and t not in special and breakdown.get('other_funds_pct')==0:
        for ticker,w in stocks:candidates[canon(ticker)].append((t,w,d['holdings_as_of'],provider))
    if t in base:continue
    category=asset if asset in ('equity','bond','derivative_based') else 'derivative_based'
    group='Fixed Income' if category=='bond' else 'US Equity' if facets.get('region')=='us' else 'International Equity' if facets.get('region')=='international' else 'Global Equity' if category=='equity' else 'Alternative'
    # Unknown nested allocations: do not treat fund identifiers as direct equity.
    unknown_nested=bool(breakdown.get('other_funds_pct',0)>0 and not child and t not in special)
    funds[t]={'name':d['name'],'category':category,'group':group,'date':d['holdings_as_of'],'reported':d.get('positions'),'rows':len(positions),'source':src,'providerSource':provider,'sourceType':d['holdings_source'],'nav':(d.get('sec_filing') or {}).get('net_assets_usd'),'nested':unknown_nested,'children':child if category=='equity' else [],'stocks':stocks if category=='equity' else [],'sectors':numbers(breakdown.get('sectors_pct')) if not child and category=='equity' else {},'countries':numbers(breakdown.get('countries_pct')) if not child and category=='equity' else {},'bondTypes':numbers({x['label']:x['pct'] for x in d.get('what_it_holds',[])}) if category=='bond' else {},'bondCountries':numbers({x['country']:x['pct'] for x in d.get('by_country',[])}) if category=='bond' else {},'duration':d.get('duration_years') if category=='bond' else None,'derivatives':None,'strategy':'Capital-efficient / overlay not measured' if t in special else d['category'].get('label','Archived ETF'),'excludedAmbiguousTickers':sorted({x['ticker'] for x in positions if x['ticker'] in allfunds and x['ticker'] not in nested and x['weight_pct']>0}), 'snapshotCoveragePct':round(sum(w for _,w in stocks+child),5) if category=='equity' else None}
    if category=='equity' and sum(w for _,w in stocks+child)>102:raise ValueError(f'{t}: equity rows exceed 102%; review gross exposure')
# Choose by number of source observations then max weight, balanced between qualified and unqualified identifiers.
# Listing suffix is NOT an issuer-country classification.
candidates={k:v for k,v in candidates.items() if k not in oldstocks and k not in allfunds and good(k)}
def ranking(k):return (-len(candidates[k]),-max(v[1] for v in candidates[k]),k)
a=sorted([t for t in candidates if re.search(r'\.[A-Z]{2}$',t)],key=ranking)
b=sorted(set(candidates)-set(a),key=ranking)
limit=max(0,A.stock_limit-len(oldstocks)) if A.stock_limit else len(candidates)
chosen=[]
while len(chosen)<limit and (a or b):
    for group in [a,b]:
        if group and len(chosen)<limit:chosen.append(group.pop(0))
stocks={}
for t in sorted(chosen):
    obs=sorted(candidates[t],key=lambda x:(x[2],x[1],x[0]),reverse=True)
    fund,_,date,url=obs[0]
    stocks[t]={'name':t,'country':None,'region':'Issuer country unverified','date':date,'source':f'{fund} archived equity constituent','sourceUrl':url,'observedIn':sorted({x[0] for x in obs}),'identityStatus':'Archived equity identifier; name, issuer country, sector and listing status unverified'}
risk=None
rp=A.input/'risk.json'
if rp.exists():
    b=rp.read_bytes();r=json.loads(b).get('structuredContent',{})
    cov=r.get('covariance_annualised_pct2',{});labels=cov.get('labels',[]);rows=cov.get('rows',[])
    if r.get('computed') and labels and len(set(labels))==len(labels)==len(rows) and all(len(row)==len(labels) and all(isinstance(v,(int,float)) and math.isfinite(v) for v in row) for row in rows) and all(abs(rows[i][j]-rows[j][i])<.001 for i in range(len(rows)) for j in range(len(rows))) and all(t in allfunds for t in labels):
        risk={'computed':True,'weeks_used':r['weeks_used'],'prices_as_of':r['prices_as_of'],'covariance_annualised_pct2':cov,'source':r.get('source'),'sha256':hashlib.sha256(b).hexdigest()}
catalog={'version':'0.27','fundCount':len(base)+len(funds),'stockCount':len(oldstocks)+len(stocks),'qualifiedStockCount':sum(bool(re.search(r'\.[A-Z]{2}$',t)) for t in stocks),'candidateCount':len(candidates)+len(oldstocks),'legacyFunds':sorted(base),'risk':risk,'manifest':manifest,'license':'TickerInside, CC BY 4.0; transformed archived data'}
def js(name,globalname,d):
    (A.site/'assets'/name).write_text('/* Frozen, generated by tools/build_catalog.py. TickerInside CC BY 4.0. */\nglobalThis.'+globalname+' = '+json.dumps(d,ensure_ascii=False,separators=(',',':'),sort_keys=True)+';\n')
js('catalog.js','BTT_CATALOG',catalog)
js('expanded-funds.js','BTT_EXPANDED_FUNDS',funds)
# Split stock identities into shards to keep data and deployment manageable.
for i in range(6):
    keys=list(stocks)[i*math.ceil(len(stocks)/6):(i+1)*math.ceil(len(stocks)/6)]
    js(f'expanded-stocks-{i+1}.js',f'BTT_EXPANDED_STOCKS_{i+1}',[[k,stocks[k]['source'].split()[0],stocks[k]['observedIn']] for k in keys])
(A.site/'assets'/'catalog-manifest.json').write_text(json.dumps(catalog,indent=2,ensure_ascii=False)+'\n')
print(f"Built {catalog['fundCount']} ETFs, {catalog['stockCount']} direct equity identifiers; {catalog['candidateCount']} candidate identities; new covariance {len(risk['covariance_annualised_pct2']['labels']) if risk else 0} funds")
