from urllib.request import Request, urlopen
import json
from models import Package

URL = 'http://127.0.0.1:5173/api/demo/packages'

def catalog():
    with urlopen(URL, timeout=3) as response:
        data = json.load(response)
    items = [Package(**{k:v for k,v in item.items() if k != 'shop'}) for item in data['packages']]
    # Web seçimi liste başında görünür. Bütçe ve saat filtresi her zaman korunur.
    items.sort(key=lambda p: p.id != data['selected'])
    return items

def report(package):
    payload = json.dumps(dict(kind='assistant', id=package.id)).encode()
    req = Request(URL, data=payload, headers={'Origin':'http://127.0.0.1:5173','Content-Type':'application/json'})
    try:
        with urlopen(req, timeout=2) as response:
            return response.status == 200
    except OSError:
        print('Öneri CRM ekranına iletilemedi.')
        return False
