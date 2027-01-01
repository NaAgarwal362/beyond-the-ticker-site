#!/usr/bin/env python3
"""Offline extract of a reviewed ETF universe from SEC quarterly N-PORT and series/class CSV.
Never requests the network. Exact series + ticker evidence, actual reported percentage of NAV,
only positive long physical common-equity/debt exposures; no prices, sector or duration inferred.
"""
import argparse, csv, io, zipfile, pathlib, datetime, collections, math, re, json, hashlib
P=argparse.ArgumentParser()
P.add_argument('--nport',type=pathlib.Path)
P.add_argument('--series',type=pathlib.Path)
P.add_argument('--output',type=pathlib.Path,required=True)
P.add_argument('--site',type=pathlib.Path,default=pathlib.Path(__file__).resolve().parents[1])
P.add_argument('--count',type=int,default=158)
P.add_argument('--stage',choices=['prepare','build','render','all'],default='all')
A=P.parse_args();
if A.stage!='render' and (A.nport is None or A.series is None):P.error('--nport and --series are required for prepare/build/all')
A.output.mkdir(parents=True,exist_ok=True)
# Reviewed research coverage priorities, not recommendations; alternatives are not promoted when opaque.
PRIORITY="""IVV SCHB ITOT SPLG SPY DIA VUG VTV IWF IWD VONG VONV VO IWR IWS IWP VOE VOT IJR SCHA IJS IJT SLYV VBR VBK VTWO VXF MDY IJJ IJK SPYG SPYV SCHG SCHV VIG DGRO VYM HDV DVY DGRW FDVV SDY SPHD NOBL RSP QUAL USMV MTUM VLUE SIZE IUSV IUSG MOAT COWZ CALF SPMO SPHQ SPHB QVAL VFMF AVUV DFSV DFAT AVUS DFAC DFUS DFUV QUS IQLT EFAV IMTM IDV VIGI VYMI SCHY AVDV DLS FNDF DFE DGS DFEA AVDE DFIC DISV DFIS IEUR EUSC EWG EWU EWL EWC EWA EWH EWY EWT EWS EWM EZA EWW EWZ EPI INDA SMIN MCHI FXI KWEB CQQQ IEMG EEM SPEM SCHE AVES DFEV EDIV AIA ACWX IXUS CWI ACWI AOA AOR AOM AOK IOO VEU URTH ACWV DGT AAXJ GXC VPL EPP VSS XLK XLF XLY XLP XLE XLI XLB XLU XLV XLC XLRE VGT VFH VCR VDC VDE VIS VAW VPU VHT VOX VNQ SCHH IYR REET VNQI IYT IHI IBB XBI IHF IHE SMH SOXX XSD IGV SKYY HACK CIBR BOTZ ROBO AIQ ICLN TAN FAN LIT PAVE ITA XAR XME GDX GDXJ REM KRE KBE IAT XRT XHB ITB IAI IYF IYW IYH IYE IYK IYC IYM IYZ IYJ IYZ FTEC FHLC FNCL FDIS FSTA FENY FIDU FMAT FUTY FCOM FREL SHY IEF IEI GOVT SCHO SCHR SCHQ BSV BIV BLV VGSH VGLT EDV SPTI SPTS SPTL VCSH VCIT VCLT LQD IGSB IGIB IGLB HYG JNK USHY SHYG HYS HYLB SJNK ANGL SRLN BKLN FLRN FLOT TFLO USFR SGOV BIL SHV VTIP STIP SCHP SPIP MUB VTEB TFI HYD HYMB VTES VWOB EMB EMLC IAGG IGOV VTC MBB VMBS CMBS SPAB SCHZ FBND BOND TOTL BINC PIMIX GSY JPST MINT NEAR ICSH LDUR USTB JAAA JBBB CLOA CLOI CLOZ PAAA IUSB BSV SPHY CGCB CGUI CGCP JPIE TCAF JEPI JEPQ DIVO QYLD XYLD RYLD SPYI QQQI PFFA PFF PGX PFFD""".split()
rank={t:i for i,t in enumerate(dict.fromkeys(PRIORITY))}
BULK_URL='https://www.sec.gov/files/dera/data/form-n-port-data-sets/2026q3_nport.zip'
SERIES_URL='https://www.sec.gov/files/investment/data/other/investment-company-series-class-information/investment-company-series-class-2026.csv'
def readjs(path):return json.loads(path.read_text().split('=',1)[1].strip().rstrip(';'))
existing={}
for n in ['funds-1','funds-2','funds-3','expanded-funds']:existing.update(readjs(A.site/'assets'/f'{n}.js'))
def read_tsv(z,n):
    return csv.DictReader(io.TextIOWrapper(z.open(n),encoding='utf-8-sig',errors='replace',newline=''),delimiter='\t')
def iso(x):
    try:return datetime.datetime.strptime(x,'%d-%b-%Y').date().isoformat()
    except (TypeError,ValueError):return ''
def num(x):
    try:
        v=float(x);return v if math.isfinite(v) else None
    except (TypeError,ValueError):return None
def digest(p):
    h=hashlib.sha256()
    with open(p,'rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
    return h.hexdigest()
def save_json(p,d):p.write_text(json.dumps(d,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
def dump_tsv(p,rows):
    if not rows:return
    with open(p,'w',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]),delimiter='\t');w.writeheader();w.writerows(rows)
def prepare():
    z=zipfile.ZipFile(A.nport)
    series=collections.defaultdict(list)
    with open(A.series,encoding='utf-8-sig',errors='replace',newline='') as f:
        for r in csv.DictReader(f):
            t=r['Class Ticker'].strip().upper()
            if t and re.fullmatch(r'[A-Z][A-Z0-9.-]{0,9}',t) and re.search(r'\bETF\b|exchange.traded fund',r['Series Name']+' '+r['Class Name'],re.I):
                series[t].append(r)
    # One distinct series for each ticker; retain explicit ETF class evidence.
    series={t:rs[0] for t,rs in series.items() if len({r['Series ID'] for r in rs})==1 and t not in existing and rs[0]['Entity Org Type']=='30'}
    ids=set(r['Series ID'] for r in series.values())
    sub={r['ACCESSION_NUMBER']:r for r in read_tsv(z,'SUBMISSION.tsv') if r['SUB_TYPE'] in ('NPORT-P','NPORT-P/A')}
    reg={r['ACCESSION_NUMBER']:r for r in read_tsv(z,'REGISTRANT.tsv')}
    latest={}
    for r in read_tsv(z,'FUND_REPORTED_INFO.tsv'):
        sid=r['SERIES_ID'];acc=r['ACCESSION_NUMBER']
        if sid not in ids or acc not in sub or acc not in reg:continue
        s=sub[acc];rd=iso(s['REPORT_DATE']);fd=iso(s['FILING_DATE']);nav=num(r['NET_ASSETS'])
        if not rd or not fd or rd>'2026-09-30' or rd<'2026-03-31' or not nav or nav<=0 or s['IS_LAST_FILING']=='Y':continue
        key=(rd,fd,acc)
        if sid not in latest or key>latest[sid][0]:latest[sid]=(key,r,s,reg[acc])
    candidates=[]
    for t,r in series.items():
        if r['Series ID'] not in latest:continue
        key,fi,s,regr=latest[r['Series ID']]
        if str(int(regr['CIK']))!=str(int(r['CIK Number'])):continue
        candidates.append({'ticker':t,'name':r['Series Name'],'class_name':r['Class Name'],'series_id':r['Series ID'],'class_id':r['Class ID'],'cik':regr['CIK'],'accession':fi['ACCESSION_NUMBER'],'date':key[0],'filed':key[1],'nav':num(fi['NET_ASSETS']),'source':f"https://www.sec.gov/Archives/edgar/data/{int(regr['CIK'])}/{fi['ACCESSION_NUMBER'].replace('-','')}/",'series_row':r,'fund_row':fi,'submission_row':s,'registrant_row':regr})
    # Up to one ETF ticker per portfolio series, selected by explicit priority then lexical.
    candidates.sort(key=lambda r:(rank.get(r['ticker'],100000),r['ticker']))
    uniq={}
    for c in candidates:uniq.setdefault(c['series_id'],c)
    candidates=sorted(uniq.values(),key=lambda c:(rank.get(c['ticker'],100000),-c['nav'],c['ticker']))
    # Bound extraction: review many more candidates than the release needs, emphasizing known categories and liquidity of series (not ETF class AUM).
    # Include all priority maps plus largest remaining series, avoid obviously leveraged/inverse/defined-outcome structures.
    bad=re.compile(r'daily\s+(?:[123]x|bull|bear)|\b(?:leveraged|inverse|buffer|defined outcome|target outcome|bitcoin|ethereum|ultra(?:short|pro)?|2x|3x)\b',re.I)
    ordered=[c for c in candidates if not bad.search(c['name']+' '+c['class_name'])]
    priority=[c for c in ordered if c['ticker'] in rank]
    remaining=sorted([c for c in ordered if c['ticker'] not in rank],key=lambda c:(-c['nav'],c['ticker']))
    chosen=priority+remaining[:max(0,470-len(priority))]
    need={c['accession']:c for c in chosen}
    print('Explicit candidate ETF tickers with matched recent report:',len(candidates),'screened:',len(chosen),'priority:',len(priority),flush=True)
    save_json(A.output/'candidates.json',chosen)
    fieldnames=None;count=0;codes=collections.Counter();issuer=collections.Counter()
    with open(A.output/'candidate_holdings.tsv','w',encoding='utf-8',newline='') as f:
        reader=read_tsv(z,'FUND_REPORTED_HOLDING.tsv');w=csv.DictWriter(f,fieldnames=reader.fieldnames,delimiter='\t');w.writeheader()
        for row in reader:
            if row['ACCESSION_NUMBER'] in need:
                w.writerow(row);count+=1;codes[row['ASSET_CAT']]+=1;issuer[row['ISSUER_TYPE']]+=1
    print('Candidate rows',count,'asset codes',codes,'issuer types',issuer,flush=True)
    save_json(A.output/'source-provenance.json',{'nport_url':BULK_URL,'series_url':SERIES_URL,'nport_sha256':digest(A.nport),'series_sha256':digest(A.series),'nport_bytes':A.nport.stat().st_size,'series_bytes':A.series.stat().st_size,'identity_reference_as_of':'2026-06-01','nport_quarter':'2026 Q3','candidate_count':len(candidates),'candidate_extraction_count':len(chosen)})
if A.stage in ['prepare','all']:prepare()

BOND_CATS={'DBT','ABS-MBS','ABS-O','ABS-CBDO','ABS-ABCP','LON','SN'}
FUND_ISSUERS={'RF','PF'}
COUNTRY=re.compile(r'[A-Z]{2}\Z')
def is_long(r):return (r['PAYOFF_PROFILE']=='Long' and (num(r.get('PERCENTAGE')) or 0)>0 and not r['DERIVATIVE_CAT'])
def is_equity(r):return is_long(r) and r['ASSET_CAT']=='EC' and r['ISSUER_TYPE'] not in FUND_ISSUERS
def is_bond(r):return is_long(r) and r['ASSET_CAT'] in BOND_CATS and r['ISSUER_TYPE'] not in FUND_ISSUERS
def summarize(path,candidates):
    stats=collections.defaultdict(lambda:{'rows':0,'equity':0.,'bond':0.,'equity_country':0.,'us_equity':0.,'derivatives':0,'nested':0,'short':0,'mismatch':0})
    byacc={c['accession']:c for c in candidates}
    with open(path,encoding='utf-8',newline='') as f:
        for r in csv.DictReader(f,delimiter='\t'):
            if r['ACCESSION_NUMBER'] not in byacc:continue
            k=r['ACCESSION_NUMBER'];s=stats[k];s['rows']+=1;w=num(r['PERCENTAGE'])
            if r['DERIVATIVE_CAT'] or r['ASSET_CAT'] in {'DCO','DCR','DE','DFE','DIR','DO'}:s['derivatives']+=1
            if r['PAYOFF_PROFILE']=='Short':s['short']+=1
            if r['ISSUER_TYPE'] in FUND_ISSUERS and r['ASSET_CAT']=='EC':s['nested']+=1
            if is_equity(r):
                s['equity']+=w
                if COUNTRY.fullmatch(r['INVESTMENT_COUNTRY']):
                    s['equity_country']+=w
                    if r['INVESTMENT_COUNTRY']=='US':s['us_equity']+=w
            if is_bond(r):s['bond']+=w
            if is_equity(r) or is_bond(r):
                # Cross-check weight against filed USD value / NAV. No recomputation replaces SEC's percentage.
                v=num(r['CURRENCY_VALUE'])
                if v is not None and abs(v*100/byacc[k]['nav']-w)>max(.05,.02*w):s['mismatch']+=1
    return stats
def classification(s):
    # Conservative majority direct physical asset classification; no leverage attribution inferred.
    if s['equity']>=75 and s['equity']<=105 and s['equity_country']>=.8*s['equity'] and s['bond']<20:
        u=s['us_equity']/s['equity_country']
        return 'US Equity' if u>=.9 else 'International Equity' if u<=.1 else 'Global Equity'
    if s['bond']>=75 and s['bond']<=115 and s['equity']<20:return 'Fixed Income'
    return None
MANDATORY=set("""IVV SCHB ITOT VUG VTV VO VBR VBK IJR QUAL USMV MTUM VIG DGRO VYM HDV AVUV DFAC IEMG IXUS ACWI VEU URTH IOO VPL EWJ EWY EWT EWG EWU INDA MCHI EWC EWZ XLF XLK XLY XLP XLE XLI XLB XLU XLV XLC XLRE VGT VHT VNQ SMH SOXX XBI ITA ICLN HACK PAVE IEF SHY GOVT BSV VCIT VCSH LQD HYG JNK SGOV BIL VTIP SCHP MUB VTEB EMB VWOB MBB JAAA FBND BINC""".split())
def choose():
    candidates=json.loads((A.output/'candidates.json').read_text())
    stats=summarize(A.output/'candidate_holdings.tsv',candidates)
    elig=collections.defaultdict(list)
    for c in candidates:
        s=stats[c['accession']]
        group=classification(s)
        if not group or s['mismatch']>0:continue
        c['stats']=s;c['group']=group;elig[group].append(c)
    print('Eligible by class', {g:len(v) for g,v in elig.items()},flush=True)
    quota={'US Equity':82,'International Equity':30,'Global Equity':12,'Fixed Income':34}
    if A.count!=158:raise ValueError('v0.28 reviewed selection targets exactly 158 new ETFs')
    selected=[]
    for g,n in quota.items():
        rows=sorted(elig[g],key=lambda c:(c['ticker'] not in MANDATORY, rank.get(c['ticker'],100000),-c['nav'],c['ticker']))
        selected+=rows[:n]
    if len(selected)<A.count:
        # If one sleeve has too few eligible filings, backfill from other conservative eligible sleeves.
        selected_ids={c['ticker'] for c in selected}
        rest=sorted([c for rows in elig.values() for c in rows if c['ticker'] not in selected_ids],key=lambda c:(c['ticker'] not in MANDATORY,rank.get(c['ticker'],100000),-c['nav'],c['ticker']))
        selected+=rest[:A.count-len(selected)]
    if len(selected)!=A.count:raise ValueError(f'Only {len(selected)} usable candidates')
    selected.sort(key=lambda c:c['ticker'])
    save_json(A.output/'selected.json',selected)
    print('Selected class counts',dict(collections.Counter(c['group'] for c in selected)),flush=True)
    for g in quota:print(g,' '.join(c['ticker'] for c in selected if c['group']==g),flush=True)
    return selected

def extract_selected(selected):
    keep={c['accession'] for c in selected};ids=set();rawrows=0
    with open(A.output/'candidate_holdings.tsv',encoding='utf-8',newline='') as f,open(A.output/'selected_holdings.tsv','w',encoding='utf-8',newline='') as out:
        rd=csv.DictReader(f,delimiter='\t');w=csv.DictWriter(out,fieldnames=rd.fieldnames,delimiter='\t');w.writeheader()
        for r in rd:
            if r['ACCESSION_NUMBER'] in keep:
                w.writerow(r);rawrows+=1
                if is_equity(r):ids.add(r['HOLDING_ID'])
    z=zipfile.ZipFile(A.nport)
    print('Retaining',rawrows,'as-filed holdings rows; matching',len(ids),'direct equity holding IDs',flush=True)
    count=0
    with open(A.output/'selected_identifiers.tsv','w',encoding='utf-8',newline='') as f:
        rd=read_tsv(z,'IDENTIFIERS.tsv');w=csv.DictWriter(f,fieldnames=rd.fieldnames,delimiter='\t');w.writeheader()
        for r in rd:
            if r['HOLDING_ID'] in ids:w.writerow(r);count+=1
    print('Retained identifier rows',count,flush=True)
if A.stage in ['build','all']:
    selected=choose()
    extract_selected(selected)

def valid_cusip(v):return bool(re.fullmatch(r'[A-Z0-9]{9}',v or '') and len(set(v))>1 and not v.startswith('000000'))
def valid_isin(v):return bool(re.fullmatch(r'[A-Z]{2}[A-Z0-9]{9}[0-9]',v or '') and len(set(v))>1)
def clean_ticker(v):
    v=v.strip().upper()
    # Preserve only an explicitly filed simple exchange symbol; no inferred suffix.
    if re.fullmatch(r'[A-Z][A-Z0-9.-]{0,9}',v):return v
    if v in ('BRK/B','BRK B'):return 'BRK.B'
    if v in ('BRK/A','BRK A'):return 'BRK.A'
    return None
def canonical(t):return {'GOOG':'GOOGL','BRK-B':'BRK.B','BRK/B':'BRK.B','BRK.A':'BRK.B'}.get(t,t)
def debt_label(r):
    a=r['ASSET_CAT'];i=r['ISSUER_TYPE']
    if a=='ABS-MBS':return 'Agency mortgage-backed securities' if i in {'USGA','USGSE'} else 'Mortgage-backed securities (other issuer types)'
    if a=='ABS-O':return 'Asset-backed securities'
    if a=='ABS-CBDO':return 'Collateralized debt and loan obligations'
    if a=='ABS-ABCP':return 'Asset-backed commercial paper'
    if a=='LON':return 'Loans'
    if a=='SN':return 'Structured notes'
    return {'UST':'US Treasury notes and bonds','USGA':'US agency debt','USGSE':'US government-sponsored debt','MUN':'Municipal bonds','NUSS':'Foreign government debt','CORP':'Corporate debt'}.get(i,'Debt (other issuer types)')
def render():
    selected=json.loads((A.output/'selected.json').read_text());provenance=json.loads((A.output/'source-provenance.json').read_text())
    if len(selected)!=158 or len({c['ticker'] for c in selected})!=158:raise ValueError('Invalid selected set')
    holdings=collections.defaultdict(list)
    with open(A.output/'selected_holdings.tsv',encoding='utf-8',newline='') as f:
        for r in csv.DictReader(f,delimiter='\t'):holdings[r['ACCESSION_NUMBER']].append(r)
    idrows=collections.defaultdict(list)
    with open(A.output/'selected_identifiers.tsv',encoding='utf-8',newline='') as f:
        for r in csv.DictReader(f,delimiter='\t'):idrows[r['HOLDING_ID']].append(r)
    allfunds=set(existing)|{c['ticker'] for c in selected}
    # Direct issuer identity resolution: use source CUSIP-to-ticker evidence only
    # if it agrees across selected filings and is not ambiguous across CUSIPs.
    ticker_by_cusip=collections.defaultdict(set);cusip_by_ticker=collections.defaultdict(set)
    isin_by_cusip=collections.defaultdict(set)
    for rr in holdings.values():
        for r in rr:
            if not is_equity(r):continue
            cusip=r['ISSUER_CUSIP'].strip().upper()
            if not valid_cusip(cusip):continue
            for idr in idrows[r['HOLDING_ID']]:
                isin=idr['IDENTIFIER_ISIN'].strip().upper()
                if valid_isin(isin):isin_by_cusip[cusip].add(isin)
                t=clean_ticker(idr['IDENTIFIER_TICKER'])
                if t and r['INVESTMENT_COUNTRY']=='US' and t not in allfunds:
                    ticker_by_cusip[cusip].add(t);cusip_by_ticker[t].add(cusip)
    def identity(r):
        cusip=r['ISSUER_CUSIP'].strip().upper();ct=r['INVESTMENT_COUNTRY']
        # Do not map unqualified non-US local tickers to a US ticker. Instead preserve security IDs.
        if ct=='US' and valid_cusip(cusip):
            ts=ticker_by_cusip[cusip]
            if len(ts)==1:
                t=next(iter(ts))
                if len(cusip_by_ticker[t])==1:return t
        isins={x['IDENTIFIER_ISIN'].strip().upper() for x in idrows[r['HOLDING_ID']] if valid_isin(x['IDENTIFIER_ISIN'].strip().upper())}
        if valid_cusip(cusip):isins|=isin_by_cusip[cusip]
        if len(isins)==1:return 'ISIN:'+next(iter(isins))
        if valid_cusip(cusip):return 'CUSIP:'+cusip
        return None
    secfunds={};labels=collections.defaultdict(collections.Counter);manifest=[]
    selected_stats=summarize(A.output/'selected_holdings.tsv',selected)
    for c in selected:
        t=c['ticker'];acc=c['accession'];rows=holdings[acc];stats=selected_stats[acc]
        if classification(stats)!=c['group'] or stats!=c['stats']:raise ValueError(f'Selected input changed {t}')
        equity=c['group']!='Fixed Income';weights=collections.defaultdict(float);countries=collections.defaultdict(float);bt=collections.defaultdict(float);bc=collections.defaultdict(float)
        named_source_rows=0;unresolved=0
        for r in rows:
            w=num(r['PERCENTAGE']);country=r['INVESTMENT_COUNTRY']
            if equity and is_equity(r):
                if COUNTRY.fullmatch(country):countries[country]+=w
                k=identity(r)
                if k:
                    weights[k]+=w;named_source_rows+=1
                    name=r['ISSUER_NAME'].strip()
                    if name:labels[canonical(k)][name]+=w
                else:unresolved+=w
            if not equity and is_bond(r):
                bt[debt_label(r)]+=w
                if COUNTRY.fullmatch(country):bc[country]+=w
        kept=sorted(weights.items(),key=lambda x:(-x[1],x[0]))[:500]
        kept=[(k,round(v,8)) for k,v in kept if round(v,8)>0]
        named=sum(w for _,w in kept)
        strategy='SEC physical equity holdings' if equity else 'SEC physical fixed income holdings'
        if stats['derivatives'] or stats['short']:strategy+=' · overlay not measured'
        rounded=lambda d:{k:round(v,8) for k,v in sorted(d.items())}
        secfunds[t]={'name':c['name'],'category':'equity' if equity else 'bond','group':c['group'],'date':c['date'],'filingDate':c['filed'],'reported':stats['rows'],'rows':len(kept) if equity else sum(is_bond(r) for r in rows),'source':c['source'],'providerSource':BULK_URL,'sourceType':'SEC Form N-PORT (bulk as filed)','nav':c['nav'],'nested':False,'children':[],'stocks':kept,'sectors':{},'countries':rounded(countries),'bondTypes':rounded(bt),'bondCountries':rounded(bc),'duration':None,'derivatives':None,'strategy':strategy,'reportedEquityPct':round(stats['equity'],8),'reportedBondPct':round(stats['bond'],8),'snapshotCoveragePct':round(named,8) if equity else None,'wholeEquityIdentityPct':round(sum(weights.values()),8) if equity else None,'unresolvedEquityPct':round(unresolved,8),'nestedUnresolved':stats['nested'],'derivativeRows':stats['derivatives'],'shortRows':stats['short'],'seriesId':c['series_id'],'classId':c['class_id'],'accession':acc,'countryBasis':'SEC Item C.5 issuer organization country; positive long reported positions only','sectorBasis':'Not provided by this N-PORT extraction'}
        manifest.append({k:c[k] for k in ('ticker','name','class_name','series_id','class_id','cik','accession','date','filed','nav','source','group') }|{'report_rows':stats['rows'],'retained_rows':secfunds[t]['rows'],'common_equity_pct_nav':secfunds[t]['reportedEquityPct'],'direct_debt_pct_nav':secfunds[t]['reportedBondPct'],'identified_equity_pct_nav':secfunds[t]['snapshotCoveragePct'],'issuer_country_attributed_pct_nav':round(sum(countries.values()) if equity else sum(bc.values()),8),'derivative_rows_not_measured':stats['derivatives'],'short_rows_not_measured':stats['short'],'registered_or_private_fund_equity_rows_not_expanded':stats['nested'],'weight_crosscheck_mismatch_rows':stats['mismatch']})
    # Labels for retained identifiers only; they are reported names, not independent verification.
    ids={canonical(k) for d in secfunds.values() for k,_ in d['stocks']}
    labelmap={k:sorted(labels[k].items(),key=lambda x:(-x[1],x[0]))[0][0] for k in sorted(ids) if labels[k]}
    # Shard into reasonably small static JS assets; no browser fetch/SEC connections.
    def shard(prefix,global_prefix,items,max_bytes=75000):
        shards=[];arr={};used=0
        for k,v in items.items():
            b=len(json.dumps([k,v],ensure_ascii=False,separators=(',',':')).encode())
            if arr and used+b>max_bytes:shards.append(arr);arr={};used=0
            arr[k]=v;used+=b
        if arr:shards.append(arr)
        paths=[]
        for i,d in enumerate(shards,1):
            path=f'{prefix}-{i:02d}.js'
            (A.site/'assets'/path).write_text('/* SEC Form N-PORT frozen public as-filed data, transformed offline. */\nglobalThis.'+global_prefix+str(i)+' = '+json.dumps(d,ensure_ascii=False,separators=(',',':'),sort_keys=True)+';\n',encoding='utf-8')
            paths.append(path)
        return paths
    fund_shards=shard('sec-funds','BTT_SEC_FUNDS_',secfunds)
    label_shards=shard('sec-labels','BTT_SEC_LABELS_',labelmap)
    source_hashes={name:digest(A.output/name) for name in ['selected.json','selected_holdings.tsv','selected_identifiers.tsv','source-provenance.json']}
    meta={'version':'0.28','secFundCount':len(secfunds),'fundCount':len(existing)+len(secfunds),'stockCount':1500,'fundShardCount':len(fund_shards),'labelShardCount':len(label_shards),'fundShards':fund_shards,'labelShards':label_shards,'source':provenance,'sourceSubsetSHA256':source_hashes,'selection':'158 unique recent series + ETF class tickers; explicit major research-use priorities, quota by directly observed common equity/debt and issuer country; not ranked investment recommendations.','manifest':manifest}
    (A.site/'assets'/'sec-catalog.js').write_text('/* SEC archival catalog provenance; no live requests. */\nglobalThis.BTT_SEC_CATALOG = '+json.dumps({k:v for k,v in meta.items() if k!='manifest'},ensure_ascii=False,separators=(',',':'),sort_keys=True)+';\n')
    (A.site/'assets'/'sec-manifest.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
    print('Generated SEC funds:',len(secfunds),'stock identifiers:',len(labelmap),'fund shards:',len(fund_shards),'label shards:',len(label_shards),'total catalog:',meta['fundCount'],flush=True)
    print('Named equity range',min(d['snapshotCoveragePct'] for d in secfunds.values() if d['category']=='equity'),max(d['snapshotCoveragePct'] for d in secfunds.values() if d['category']=='equity'),flush=True)
    # Exact selected input archive is a subset of the downloaded SEC files, including source hashes and untouched row values.
    with zipfile.ZipFile(A.output/'sec-2026q3-selected-inputs.zip','w',zipfile.ZIP_DEFLATED,compresslevel=7) as z:
        for name in sorted(source_hashes):
            # Deterministic timestamp/entries, only the selected source subset. Full bulk source accessible at provenance URL.
            info=zipfile.ZipInfo(name,(2026,12,31,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED
            z.writestr(info,(A.output/name).read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=7)

if A.stage in ['render','all','build']:render()
