from openpyxl import load_workbook
from pathlib import Path
import html
src=Path('tests/orders.xlsx')
header,*data=load_workbook(src,data_only=True).active.values
order=[0,2,3,7,8,9,5,6,4,1]
def table(name,rows,indices):
    def row(v,tag):
        return '<tr>'+''.join(f'<{tag}>{html.escape(str(v[i]))}</{tag}>' for i in indices)+'</tr>'
    return f'<table><caption>{name}</caption><thead>'+row(header,'th')+'</thead><tbody>'+''.join(row(r,'td') for r in rows)+'</tbody></table>'
if __name__=='__main__':
    sample='<meta charset="utf-8"><title>AURÉLLE Order Desk</title>'+table('Store orders',data,order)+table('Refunds',[r for r in data if r[8]],[0,3,7,8,9])
    sample+=''.join(f'<a href="/orders/{r[0]}">Order {r[0]}</a> ' for r in data)
    Path('tests/store.html').write_text(sample,encoding='utf8')