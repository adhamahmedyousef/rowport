from fixture import data, header, order
from openpyxl import load_workbook
from zipfile import ZipFile,ZIP_DEFLATED
from pathlib import Path
import json
sheet=load_workbook('preview/Store-orders.xlsx').active
values=list(sheet.values)
assert values[0]==tuple(header[i] for i in order)
expected=[tuple(str(row[i]) if i==0 else row[i] for i in order) for row in data]
assert values[1:]==expected
assert sheet.auto_filter.ref=='A1:J30' and sheet.freeze_panes=='A2'
assert sum(r[5] for r in expected)==4850 and sum(r[4] for r in expected)==285
edge=load_workbook('tests/edge.xlsx').active
assert list(edge.values)==[('Code','Items / Name','Items / Cost'),('0019','=1+1',9.5),('0020','مصر & جدة',-30)]
assert edge['B2'].data_type=='s'
result=list(load_workbook('tests/filtered.xlsx').active.values)
assert result[1:]==[('200',260,260,0),('207',165,25,140)]
assert list(load_workbook('tests/demo.xlsx').active.values)[1:]==[r for r in expected if r[0]=='207']
print('Verified all 290 cells including IDs, 4850 net and 285 refunded, plus sorted refunds, safe strings, Arabic, leading zeros and demo filter.')
path='preview/Rowport-0.2.0.zip'
with ZipFile(path,'w',ZIP_DEFLATED) as z:
    for f in sorted(Path('extension').rglob('*')):
        if f.is_file():z.write(f,f.relative_to('extension'))
with ZipFile(path) as z:
    assert not z.testzip()
    manifest=json.loads(z.read('manifest.json'))
    assert 'host_permissions' not in manifest and manifest['permissions']==['activeTab','scripting','storage']
    print('Package verified',len(z.namelist()),'files')