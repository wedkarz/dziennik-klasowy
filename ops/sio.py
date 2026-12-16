"""Convert the 2025 national SIO spreadsheet to UTF-8 CSV on stdout."""
import csv
import hashlib
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
import zipfile

source = Path(sys.argv[1])
if hashlib.sha256(source.read_bytes()).hexdigest() != 'e69447119ba916919451b976d912b8c1223df3b9458bc5f708946a86f9571a68':
    raise ValueError('Niezgodna suma pliku SIO z 30.09.2025')
out = csv.writer(sys.stdout)
out.writerow(['rspo', 'name', 'city', 'address', 'kind', 'region', 'site'])
with zipfile.ZipFile(source) as workbook:
    strings = [''.join(node.itertext()) for node in ET.parse(workbook.open('xl/sharedStrings.xml')).getroot()]
    for _, row in ET.iterparse(workbook.open('xl/worksheets/sheet1.xml')):
        if not row.tag.endswith('}row'):
            continue
        values = {}
        for cell in row:
            key = cell.get('r').rstrip('0123456789')
            value = cell.findtext('{*}v') or ''
            values[key] = strings[int(value)] if cell.get('t') == 's' and value else value
        row.clear()
        if values.get('O','').isdigit() and values.get('T') and values.get('I'):
            address = ' '.join(values.get(k,'') for k in ['U','V']).strip()
            region = ', '.join(values.get(k,'') for k in ['C','E','G'])
            out.writerow([values['O'],values['T'],values['I'],address,values.get('Q',''),region,values.get('Z','')])
