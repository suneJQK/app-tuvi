#!/usr/bin/env python3
"""Tạo chỉ mục đoạn sách theo tiêu đề sao/cung, từ bản PDF người dùng cung cấp.

Chạy: python scripts/extract-nam-phai-source.py /path/to/book.pdf
Cần PyMuPDF. Không tự tải tài liệu. Kết quả cần đối chiếu thủ công trước khi
coi là chính xác; tiêu đề và các phát biểu trong sách có thể mâu thuẫn.
"""
import hashlib, json, re, sys, unicodedata
from pathlib import Path
try:
    import pymupdf as fitz
except ImportError:
    import fitz

ROOT = Path(__file__).resolve().parent.parent
CHAPTERS = [
 ('Tử vi',102,149),('Thiên cơ',150,190),('Thái dương',191,231),('Vũ khúc',232,268),
 ('Thiên đồng',269,299),('Liêm trinh',300,340),('Thiên phủ',341,369),('Thái âm',370,406),
 ('Tham lang',407,445),('Cự môn',446,482),('Thiên tướng',483,511),('Thiên lương',512,547),
 ('Thất sát',548,582),('Phá quân',583,614),('Thiên mã',724,729),
 ('Hóa lộc',730,744),('Hóa quyền',745,752),('Hóa khoa',753,762),('Hóa kỵ',763,778),
 ('Thiên hình',779,783),('Thiên diêu',784,788),('Hồng loan',790,795),('Thiên hỉ',796,796),
]
HOUSES = {'menh':'Mệnh','huynh de':'Huynh đệ','phu the':'Phu thê','tu nu':'Tử nữ',
 'tai bach':'Tài bạch','tat ach':'Tật ách','thien di':'Thiên di','boc dich':'Nô bộc',
 'no boc':'Nô bộc','quan loc':'Quan lộc','dien trach':'Điền trạch','phuc duc':'Phúc đức',
 'phu mau':'Phụ mẫu'}

def plain(s):
    s = unicodedata.normalize('NFD',s.lower().replace('đ','d'))
    return ''.join(c for c in s if unicodedata.category(c) != 'Mn').replace('hoa ki','hoa ky')

# Một cấp đánh số: bỏ qua các mục con 5.1.1, 5.1.2 và nội dung thân bài.
START = re.compile(r'^(?:2|3|4|5|6)\.\d{1,2}\.?\s*(.*?)\s+nh[aậ]p\s+cung\s+(.+?)\s*:?\s*$',re.I)

def extract(pdf):
    if len(pdf) != 1000:
        raise ValueError('Tài liệu không đúng bản đối chiếu 1000 trang')
    chapters=[]
    for expected,start,end in CHAPTERS:
        # Mỗi ký tự đều có nguồn trang: không đoán vị trí trong PDF.
        texts=[pdf[n-1].get_text(sort=True) for n in range(start,end+1)]
        whole=''; pages=[]
        for n,text in enumerate(texts,start):
            pages.append((len(whole),len(whole)+len(text),n))
            whole += text + '\n'
        prefix = '6' if expected == 'Hóa kỵ' else '3' if expected in ('Thiên hình','Thiên diêu','Hồng loan') else '2' if expected == 'Thiên hỉ' else '5'
        special = r'|4\.12\.(?=\s*Liêm Trinh nhập cung Phụ Mẫu)' if expected == 'Liêm trinh' else ''
        top = re.compile(r'^\s*(?:' + prefix + r'\.\d{1,2}(?:\.(?!\d)|(?=\s))' + special + r')\s*[^\n]{0,160}$', re.M | re.I)
        headings=list(top.finditer(whole)); entries=[]
        for i,h in enumerate(headings):
            line=h.group(0).strip(); match=START.match(line)
            if not match: continue
            star, raw_house = match.group(1).strip(), match.group(2).strip(' :')
            begin_page=next(n for a,b,n in pages if a <= h.start() < b)
            note=''
            if expected=='Thiên đồng' and begin_page==298 and plain(star)=='thien co':
                note='Tiêu đề PDF ghi Thiên Cơ; chương và nội dung ghi Thiên Đồng. Cần đối chiếu bản gốc.'
            elif expected=='Thiên diêu' and begin_page==786 and plain(star)=='van khuc':
                note='Tiêu đề PDF ghi Văn Khúc; chương và nội dung ghi Thiên Diêu. Cần đối chiếu bản gốc.'
            elif plain(star) != plain(expected):
                continue
            elif expected=='Liêm trinh' and line.startswith('4.12.'):
                note='Sách đánh số mục này là 4.12 giữa chuỗi 5.x; nội dung ghi Liêm Trinh tại Phụ Mẫu.'
            house_key=plain(raw_house)
            house=HOUSES.get(house_key)
            if not house: continue
            stop = headings[i+1].start() if i+1<len(headings) else len(whole)
            chunks=[]
            for a,b,n in pages:
                left,right=max(a,h.start()),min(b,stop)
                if left<right:
                    piece=whole[left:right].strip()
                    if piece: chunks.append({'page':n,'text':piece})
            if chunks: entries.append({'star':expected,'house':house,'heading':line,'note':note,'pages':chunks})
        chapters.extend(entries)
    return chapters

if __name__=='__main__':
    if len(sys.argv)!=2: raise SystemExit('Cần đường dẫn PDF làm tham số')
    path=Path(sys.argv[1]); data=path.read_bytes()
    if hashlib.sha256(data).hexdigest() != 'e8319189b4ae35a13492492607f7506e4ece4b176fff57c43992efebae4376f9':
        raise SystemExit('Không đúng bản PDF đã đối chiếu (SHA-256 không khớp).')
    pdf=fitz.open(stream=data,filetype='pdf')
    entries=extract(pdf)
    result={'title':'Mệnh Lý Thiên Cơ – Tử Vi Nam Phái', 'pdfPages':len(pdf),
      'sha256':hashlib.sha256(data).hexdigest(), 'entries':entries}
    out=ROOT/'web/js/nam-phai-source-data.js'
    out.write_text('// Tự tạo bằng scripts/extract-nam-phai-source.py từ PDF người dùng cung cấp.\nexport default '+json.dumps(result,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
    pages = [pdf[i].get_text(sort=True).strip() for i in range(len(pdf))]
    page_out = ROOT/'web/js/nam-phai-page-data.js'
    page_out.write_text('// Tự tạo bằng scripts/extract-nam-phai-source.py từ PDF người dùng cung cấp.\nexport default '+json.dumps({'title':result['title'], 'pages':pages},ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
    print(f'{len(entries)} mục sao/cung; {len({e["star"] for e in entries})} sao; {out.stat().st_size:,} bytes; {sum(bool(x) for x in pages)}/{len(pages)} trang có chữ')
    for star,_,_ in CHAPTERS:
        houses=[e['house'] for e in entries if e['star']==star]
        print(f'{star}: {len(houses)} ' + ', '.join(houses))
