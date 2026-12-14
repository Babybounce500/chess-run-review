# Ausschnitte des Stichs für die Stationskarten (rote Ringmarke an der Station)
import json, os
from PIL import Image, ImageDraw
d = 'data/duesseldorf-1758'; os.makedirs(d + '/img', exist_ok=True); im = Image.open(d + '/plan.jpg').convert('RGB')
for i, s in enumerate(json.load(open(d + '/sights.json', encoding='utf-8'))):
    x, y = s['px']; c = im.crop((x - 110, y - 75, x + 110, y + 75)).resize((440, 300), Image.LANCZOS); g = ImageDraw.Draw(c); g.ellipse((195, 125, 245, 175), outline=(160, 36, 24), width=4); c.save(f'{d}/img/{i}.jpg', quality=82)
print('Ausschnitte', i + 1)
