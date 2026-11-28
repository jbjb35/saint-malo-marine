import re,json,datetime,requests
import pymupdf as fitz
from bs4 import BeautifulSoup
from urllib.parse import urljoin
URL='https://www.edf.fr/usine-maremotrice-rance/marees-en-rance'
from pathlib import Path
import os
from datetime import timedelta
from zoneinfo import ZoneInfo
local=Path('edf.pdf')
source=''
if local.exists():
    content=local.read_bytes();source='./edf.pdf'
else:
    today=datetime.datetime.now(ZoneInfo('Europe/Paris')).date()
    base='https://www.edf.fr/sites/groupe/files/dpi-rance/pdf/'
    candidates=[os.environ.get('EDF_PDF_URL','')]
    # The known publication starts on Saturday; try current and previous edition.
    saturday=today-timedelta(days=(today.weekday()-5)%7)
    for offset in (0,7,14):
        a=saturday-timedelta(days=offset);b=a+timedelta(days=20)
        candidates.append(base+f'courbes-Rance-{a:%Y%m%d}-au-{b:%Y%m%d}.pdf')
    content=None
    for link in filter(None,candidates):
        if not link.startswith(base):continue
        try:
            r=requests.get(link,timeout=40);r.raise_for_status()
            if not r.content.startswith(b'%PDF-'):continue
            content=r.content;source=link;break
        except requests.RequestException as exc:print(exc)
    if content is None:raise SystemExit('EDF inaccessible. Telecharger le PDF officiel dans Safari et deposer edf.pdf a la racine du depot.')
doc=fitz.open(stream=content,filetype='pdf');days={}
for page in doc:
 text=page.get_text();date=re.search(r'journali.res\s*-\s*(\d{2}/\d{2}/\d{4})',text,re.I)
 if not date:continue
 rows=re.findall(r'(?m)^\s*(\d{2})h\s+(\d+(?:[.,]\d+)?)\s+(\d+(?:[.,]\d+)?)\s*$',text)
 if len(rows)!=24:
  rows=[]
  for line in page.get_text(sort=True).splitlines():
   rows.extend(re.findall(r'\b(\d{2})h\s+(\d+(?:[.,]\d+)?)\s+(\d+(?:[.,]\d+)?)',line))
 if len(rows)!=24 or sorted(int(a) for a,b,c in rows)!=list(range(24)):raise ValueError('Table des hauteurs non reconnue '+date[1])
 rows.sort();locks=['unknown']*24
 # Match the chart's hour labels below the lock heading; use only recognized solid colors.
 words=page.get_text('words');heading=page.search_for('Horaires'); bottom=max((v.y1 for v in heading),default=page.rect.height)
 labels=[w for w in words if w[1]>bottom and re.fullmatch(r'\d{2}h',w[4])]
 drawings=page.get_drawings()
 for w in labels:
  h=int(w[4][:2]);cx=(w[0]+w[2])/2;cy=(w[1]+w[3])/2
  candidates=[]
  for dr in drawings:
   fill=dr.get('fill');b=dr['rect']
   if not fill or len(fill)!=3 or not (b.x0<=cx<=b.x1) or b.width>page.rect.width/5 or b.height<3:continue
   if b.y0<bottom or min(abs(b.y0-cy),abs(b.y1-cy))>35:continue
   rr,g,bb=fill
   key='unknown'
   if rr>.65 and g>.65 and bb<.25:key='sas' if g>rr else 'uncertain'
   elif rr>.8 and g<.55 and bb<.35:key='closed'
   elif bb>.5 and g>.45 and rr<.45:key='request'
   if key!='unknown':candidates.append((min(abs(b.y0-cy),abs(b.y1-cy)),key))
  if candidates:locks[h]=min(candidates)[1]
 day=datetime.datetime.strptime(date[1],'%d/%m/%Y').date().isoformat();days[day]={'mer':[float(b.replace(',','.')) for a,b,c in rows],'rance':[float(c.replace(',','.')) for a,b,c in rows],'locks':locks}
assert len(days)>=20,'Export incomplet'
# Unvalidated automatic color mapping must not be presented as official passage authorization.
for d in days.values():d['locks']=['unknown']*24
assert max(days)>=datetime.datetime.now(ZoneInfo('Europe/Paris')).date().isoformat(),'Export expire'
json.dump({'source':source,'fetched':datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='minutes'),'days':days},open('rance.json','w'),ensure_ascii=False)
