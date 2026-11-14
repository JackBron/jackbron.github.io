"""Create web-sized facsimiles without changing the original recipe scans.

Usage: python recipes/tools/import-scans.py <scan-directory>
Requires Pillow. Re-running preserves stable IDs and the edited catalog.
"""
import hashlib
import json
import sys
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw

root = Path(sys.argv[1]).resolve()
project = Path(__file__).resolve().parents[1]
assets = project / 'assets'
assets.mkdir(exist_ok=True)
scans = []
exclusion_file = project / 'data/excluded-sources.json'
excluded = {row['source'] for row in json.loads(exclusion_file.read_text(encoding='utf-8'))} if exclusion_file.exists() else set()
previous_file = project / 'data/scans.json'
previous = {row['id']: row for row in json.loads(previous_file.read_text(encoding='utf-8'))} if previous_file.exists() else {}
for source in sorted(root.rglob('*')):
    if source.suffix.lower() not in {'.jpg', '.jpeg', '.png', '.tif', '.tiff'}:
        continue
    relative = source.relative_to(root).as_posix()
    if relative in excluded:
        continue
    scan_id = hashlib.sha256(relative.encode()).hexdigest()[:12]
    image = ImageOps.exif_transpose(Image.open(source)).convert('RGB')
    original_size = image.size
    image.thumbnail((2400, 2400), Image.Resampling.LANCZOS)
    output = assets / f'{scan_id}.webp'
    if not output.exists():
        image.save(output, 'WEBP', quality=86, method=4)
    thumb = image.copy()
    thumb.thumbnail((380, 260), Image.Resampling.LANCZOS)
    thumb.save(assets / f'{scan_id}-thumb.webp', 'WEBP', quality=75)
    category = source.parent.name.replace('_', ' & ') if source.parent != root else 'Unfiled'
    category = {'Vegatables': 'Vegetables', 'Xmas': 'Christmas', 'JellO': 'Jell-O', 'Equivalent': 'Equivalents'}.get(category, category)
    category = {'Breads & Sweet':'Sweet Breads', 'Breads & Yeast':'Breads & Biscuits', 'Quick & Meals':'Quick Meals', 'Beef & Ham & Chicken':'Meat & Poultry', 'Spice & Fruit':'Spices & Fruit'}.get(category, category)
    scans.append(dict(id=scan_id, source=relative, category=category,
                      image=f'assets/{scan_id}.webp', thumbnail=f'assets/{scan_id}-thumb.webp',
                      width=image.width, height=image.height, originalWidth=original_size[0], originalHeight=original_size[1]))
    for field in ('title', 'ocr'):
        if field in previous.get(scan_id, {}):
            scans[-1][field] = previous[scan_id][field]
    if len(scans) % 50 == 0:
        print(f'Prepared {len(scans)} scans', flush=True)
(project / 'data/scans.json').write_text(json.dumps(scans, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
# Contact sheets are local review aids, excluded from the published site.
review = project.parent / '.recipe-work'
review.mkdir(exist_ok=True)
for start in range(0, len(scans), 24):
    sheet = Image.new('RGB', (1600, 6 * 250), '#e8e4da')
    draw = ImageDraw.Draw(sheet)
    for j, scan in enumerate(scans[start:start+24]):
        x, y = (j % 4) * 400, (j // 4) * 250
        thumb = Image.open(project / scan['thumbnail'])
        sheet.paste(thumb, (x + (400-thumb.width)//2, y + 24))
        draw.text((x+10, y+5), f"{start+j:03d} {scan['source']}", fill='black')
    sheet.save(review / f'contact-{start//24:02d}.jpg', quality=85)
print(f'Prepared all {len(scans)} scans')
