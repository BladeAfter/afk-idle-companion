"""Analyze original alpha/color pixels. Writes geometry only; does not edit artwork."""
import json
from pathlib import Path
from PIL import Image, ImageChops

ROOT=Path(__file__).resolve().parents[1]
flying_enemies={15,16,19,23,28,38,45,46,49,62,64,76,81,86,93}
flying_bosses={4,6,14,15,19,20,23,27}
result={}
files=list((ROOT/'public/combat/units').glob('*.png'))
files += [ROOT/'public/combat/assets/dragon-ball'/name for name in ['goku-kamehameha-pose.png','goku-genki-dama-pose.png','majin-boo-cookie.png']]
for path in files:
    im=Image.open(path).convert('RGBA');w,h=im.size;r,g,b,a=im.split()
    high=ImageChops.lighter(ImageChops.lighter(r,g),b);low=ImageChops.darker(ImageChops.darker(r,g),b)
    colored=ImageChops.lighter(ImageChops.subtract(high,low).point(lambda p:255 if p>20 else 0),high.point(lambda p:255 if p>115 else 0))
    solid=ImageChops.multiply(colored,a.point(lambda p:255 if p>155 else 0))
    bounds=a.point(lambda p:255 if p>15 else 0).getbbox() or (0,0,w,h)
    expected=h*.93;x=(bounds[0]+bounds[2])/2
    if path.stem.startswith('hero-'):
        profile=ROOT/f'public/combat/rigs/{path.stem[5:]}.json'
        if profile.exists():
            feet=json.loads(profile.read_text())['foot_anchors'];x=sum(p[0] for p in feet.values())/len(feet);expected=max(p[1] for p in feet.values())
    elif path.stem.startswith('form-'):
        profile=ROOT/f'public/combat/rigs/{path.stem[5:]}.json'
        if profile.exists():
            feet=json.loads(profile.read_text())['foot_anchors'];x=sum(p[0] for p in feet.values())/len(feet);expected=max(p[1] for p in feet.values())
    flying=(path.stem.startswith('clover-enemy-') and int(path.stem.split('-')[-1]) in flying_enemies) or (path.stem.startswith('clover-boss-') and int(path.stem.split('-')[-1]) in flying_bosses)
    left=max(bounds[0],round(x-w*.28));right=min(bounds[2],round(x+w*.28))
    top=max(bounds[1],round(expected-h*.16));bottom=min(h,round(expected+h*.08))
    stripe=solid.crop((left,top,right,bottom));box=stripe.getbbox()
    ground=top+box[3] if box else bounds[3]
    # Solid lowest rows identify soles while excluding the gray baked shadow.
    if flying: ground=(solid.getbbox() or bounds)[3]
    ground=max(bounds[1]+h*.25,min(h,ground))
    if not flying:
        soles=solid.crop((left,max(0,round(ground-h*.055)),right,ground)).getbbox()
        if soles:x=left+(soles[0]+soles[2])/2
    # Keep painted accessories/glow intact, including pixels below the sole plane.
    result[path.name]={'width':w,'height':h,'bounds':[round(v/(w if i%2==0 else h),6) for i,v in enumerate(bounds)],'foot':[round(x/w,6),round(ground/h,6)],'flying':bool(flying)}
out=ROOT/'src/game/heroes/spriteGrounding.json';out.write_text(json.dumps(result,indent=2),encoding='utf-8')
pub=ROOT/'public/combat/assets/rigs/sprite-grounding.json';pub.write_text(json.dumps(result,indent=2),encoding='utf-8')
print(f'Grounding metadata: {len(result)} sprites, {sum(p["flying"] for p in result.values())} authored flying creatures. Original PNGs unchanged.')
