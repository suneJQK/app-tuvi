"""Nén ảnh chụp màn hình và in ra dưới dạng các annotation (mỗi cái ≤4000 ký tự, tối đa 9)."""
import base64, io, sys
from PIL import Image

path, api = sys.argv[1], sys.argv[2]
im = Image.open(path).convert("RGB")
for width, q in [(540, 55), (480, 45), (420, 40), (360, 35), (320, 30)]:
    img = im.copy()
    img.thumbnail((width, width * 3))
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=q)
    b64 = base64.b64encode(buf.getvalue()).decode()
    if len(b64) <= 9 * 4000:
        break
parts = [b64[i:i + 4000] for i in range(0, len(b64), 4000)][:9]
for i, p in enumerate(parts):
    print(f"::notice title=shot-{api}-part_{i:02d}::{p}")
