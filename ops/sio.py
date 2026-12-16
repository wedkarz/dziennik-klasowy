"""Join the official 2025 school directory and institution contacts by RSPO."""
import csv
import hashlib
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
import zipfile


def rows(filename, checksum):
    source = Path(filename)
    if hashlib.sha256(source.read_bytes()).hexdigest() != checksum:
        raise ValueError('Niezgodna suma pliku ' + source.name)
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
            yield values


contacts = {}
if len(sys.argv) > 2:
    source = rows(sys.argv[2], 'b91ca0b80716da88efbf43e7e466d5abaac7fb139317eb578d4f4fb9dec3b5f1')
    header = next(source)
    if [header[k] for k in ('I', 'Q', 'S')] != ['RSPO', 'Numer telefonu', 'Adres email']:
        raise ValueError('Nieznane kolumny kontaktowe')
    for item in source:
        contacts[item.get('I')] = (item.get('Q', ''), item.get('S', ''))

out = csv.writer(sys.stdout)
out.writerow(['rspo', 'name', 'city', 'address', 'kind', 'region', 'site', 'phone', 'email'])
for values in rows(sys.argv[1], 'e69447119ba916919451b976d912b8c1223df3b9458bc5f708946a86f9571a68'):
    if values.get('O','').isdigit() and values.get('T') and values.get('I'):
        address = ' '.join(values.get(k,'') for k in ['U','V']).strip()
        region = ', '.join(values.get(k,'') for k in ['C','E','G'])
        phone, email = contacts.get(values['O'], ('', ''))
        out.writerow([values['O'],values['T'],values['I'],address,values.get('Q',''),region,values.get('Z',''),phone,email])
