"""Recompute the December 12 research tables from the local, dated downloads."""
from pathlib import Path
from collections import Counter,defaultdict
from decimal import Decimal as D,ROUND_HALF_UP
import csv,re
from pypdf import PdfReader
from openpyxl import load_workbook
src=Path('sources')
ev=Path('evidence')
ev.mkdir(exist_ok=True)

def table(name,columns,rows):
    with (ev/(name+'.csv')).open('w',newline='') as f:
        writer=csv.writer(f)
        writer.writerow(columns.split())
        writer.writerows(rows)

# Read displayed rates and reproduce the comparison on the visible sheet only.
rates=[]
pct=lambda x: (D(str(x))*100).quantize(D('1'),rounding=ROUND_HALF_UP)
yes=lambda flag:'yes' if flag else 'no'
for region,name in [('TX','tx.xlsx'),('CA','ca.xlsx')]:
    with (src/name).open('rb') as f:
        sheet=load_workbook(f,read_only=True,data_only=True).worksheets[0]
        for n,r in enumerate(sheet.iter_rows(max_col=16,values_only=True),1):
            if region=='TX':
                code,payer,fee,medicare,ratio,claims=r[1],r[6],*r[11:15]
                conditions=f'age {r[7]}-{r[8]}, modifier {r[2] or "none"}'
            else:
                code,payer,fee,medicare,ratio,claims=r[0],r[3],*r[5:9]
                conditions=f'{r[1]}, {r[2]}'
            if type(ratio) not in [int,float]:continue
            delta=abs(fee/medicare-ratio)
            rates.append([region,2025,n,code,payer,conditions,fee,medicare,round(ratio*100,5),round(fee/medicare*100,5),'',yes(delta<=.0005),'',claims])
for page,p in enumerate(PdfReader(src/'dc.pdf').pages,1):
    code=''
    lines=p.extract_text().splitlines()
    for idx,line in enumerate(lines):
        m=re.match(r'^(\d{5}) ',line)
        if m:code=m[1]
        m=re.search(r'Nurse Practitioner \$([.0-9]+) \$([.0-9]+) (\d+)%',line)
        if not m:continue
        category=next((v for v in ('Obstetrics and Gynecological','High Risk Population','Primary Care') if v in line),None)
        if not category:
            assert 'Certified Providers' in line
            category='Outpatient MH/SUD, '+('non-certified' if lines[idx-1].strip().endswith('Non') else 'DBH certified')
        x,y,rate=map(D,m.groups())
        direct,adjusted=pct(x/y),pct(x/(y*D('0.85')))
        rates.append(['DC',2026,'page '+str(page),code,'Nurse Practitioner',category,x,y,rate,direct,adjusted,yes(rate==direct),yes(rate==adjusted),''])
for row in rates:
    published=str(row[3])
    proxy=row[0]=='TX' and published.endswith('¹')
    row[3:4]=[published.removesuffix('¹') if proxy else published,published,'comparable benefit' if proxy else 'listed']
table('rates','region rate_year row code source_code basis provider context medicaid medicare_displayed report_pct unadjusted_pct adjusted_pct matches_displayed matches_adjusted claims',rates)

