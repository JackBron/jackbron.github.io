"""Make JPEG inputs for Windows OCR, whose decoder may not support WebP."""
import json
from pathlib import Path
from PIL import Image

project = Path(__file__).resolve().parents[1]
output = project.parent / '.recipe-work/ocr-images'
output.mkdir(parents=True, exist_ok=True)
scans = json.loads((project / 'data/scans.json').read_text(encoding='utf-8'))
for scan in scans:
    target = output / f"{scan['id']}.jpg"
    if not target.exists():
        image = Image.open(project / scan['image']).convert('RGB')
        image.thumbnail((2200, 2200))
        image.save(target, quality=88)
print(f'Prepared {len(scans)} local OCR inputs')
