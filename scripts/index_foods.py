"""Build offline USDA, MiniLM and CLIP indexes. Only needed to regenerate bundled data."""
import csv, json, re, sys
from pathlib import Path
from collections import defaultdict
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

fdc, models = map(Path, sys.argv[1:])
out = Path('public/models')
def rows(table):
    return csv.DictReader((fdc / (table+'.csv')).open(encoding='utf-8-sig'))
def dump(name, data):
    (out / name).write_text(json.dumps(data, separators=(',',':')))
# USDA nutrient numbers, order matches src/food.ts.
codes='208 203 205 204 291 269 606 307 601 306 301 303 304 320 401 328 323 430 415 418 435 309'.split()
names = {r['fdc_id']:r['description'] for r in rows('food')}
nut = defaultdict(dict)
for r in rows('food_nutrient'):
    if r['nutrient_id'] in codes:
        n = float(r['amount'])
        nut[r['fdc_id']][r['nutrient_id']] = int(n) if n.is_integer() else n
portions = defaultdict(dict)
for r in sorted(rows('food_portion'), key=lambda r:int(r['seq_num'])):
    label, w = r['portion_description'],float(r['gram_weight'])
    if w > 0 and (label.startswith('1 ') or label=='Quantity not specified'):
        portions[r['fdc_id']][label[2:] if label.startswith('1 ') else 'serving']=w
# Friendly names for frequently logged preparations and aliases for recognition.
common = {
 9215:'Apple',9224:'Banana',7154:'Boiled egg|egg|poached egg|hard boiled egg',5968:'Grilled chicken breast|chicken|chicken breast|grilled chicken',
 8408:'White rice|rice|cooked rice|cooked white rice',5423:'Greek yogurt|plain Greek yogurt',9223:'Avocado',8381:'Oatmeal|oats|porridge',
 5824:'Beef steak|steak|grilled steak',5509:'Milkshake|milk shake|vanilla milkshake|strawberry milkshake',5508:'Chocolate milkshake',
 5513:'Fruit smoothie|smoothie',5515:'Protein smoothie|protein shake',5385:'Whole milk|milk',5424:'Nonfat Greek yogurt',
 5709:'Cheddar cheese|cheese',6287:'Grilled salmon|salmon',6286:'Baked salmon',6888:'Cheeseburger',6920:'Hamburger|burger',
 7155:'Fried egg',7198:'Scrambled eggs|omelette|omelet',7486:'Almonds',7537:'Peanut butter',7599:'Toast|white toast',7709:'Whole wheat bread',
 7710:'Whole wheat toast',8304:'Pancakes',8357:'Cooked pasta|pasta',8400:'Quinoa',8414:'Brown rice',8616:'Cheese pizza|pizza|pizza slice',
 9171:'Orange',9237:'Grapes',9275:'Blueberries',9283:'Strawberries',9456:'French fries|fries',9524:'Baked potato|potato',
 9591:'Caesar salad without dressing',9614:'Spinach',9643:'Broccoli',9660:'Carrot',9719:'Tomato',9822:'Garden salad without dressing|salad|green salad',
 10186:'Olive oil',10281:'Honey',10375:'Black coffee|coffee', 8638:'Pepperoni pizza'
}
db=[]
for key in sorted(names, key=lambda k:list(common).index(int(k)-2700000) if int(k)-2700000 in common else 1000):
    raw = names[key]
    if '208' not in nut[key] or re.search(r'\b(baby food|babyfood|infant|human milk|toddler)\b',raw,re.I): continue
    name=re.sub(r',?\s*\b(?:NFS|NS as to [^,]+|NS regarding [^,]+)(?=,|$)','',raw).strip(', ')
    if not name: continue
    forms = common.get(int(key)-2700000, name).split('|')
    weights=portions[key]
    weight=weights.pop('serving',100)
    weight = {2707198:55,2708616:119,2708638:124,2707599:25,2707710:28,2707709:32,2709223:150}.get(int(key),weight)
    db.append(dict(id=key,name=forms[0],other=forms[1:],desc=raw,grams=weight,units=weights,n=[nut[key].get(c) for c in codes]))
dump('foods.json',db)
print(len(db),'foods',flush=True)
def encode(kind, model, texts):
    cfg = ort.SessionOptions()
    cfg.intra_op_num_threads = 2
    sess = ort.InferenceSession(str(model), cfg)
    tok = Tokenizer.from_file(str(models/(kind+'.json')))
    tok.enable_truncation(max_length=64)
    tok.enable_padding(pad_id=49407 if kind=='clip' else 0)
    vectors=[]
    for i in range(0,len(texts),32):
        batch=tok.encode_batch(texts[i:i+32])
        ids=np.array([x.ids for x in batch],dtype=np.int64)
        inputs={'input_ids':ids}
        if kind=='mini':
            mask=np.array([x.attention_mask for x in batch],dtype=np.int64)
            inputs.update(attention_mask=mask,token_type_ids=np.zeros_like(ids))
        vec=sess.run(None,inputs)[0]
        if kind=='mini': vec=(vec*mask[:,:,None]).sum(1)
        vectors.append(vec/np.linalg.norm(vec,axis=1,keepdims=True))
        if i%512==0: print(kind,i,flush=True)
    # Unit vectors quantized independently with a constant scale.
    np.clip(np.rint(np.vstack(vectors)*300),-127,127).astype('int8').tofile(out/(kind+'.bin'))
encode('mini',out/'mini.onnx',[r['name'] for r in db])
# Avoid asking vision to guess hidden attributes such as the amount of salt.
photos={}
for i,r in enumerate(db):
    label=r['name'].split(',')[0].strip().lower()
    if label.startswith(("pizza with", "topping from")): continue
    if len(label)<3 or re.search(r'formula|substitute|powder|supplement|imitation|mixture|seasoning|sauce$|sugar free|dried|dressing$|reduced|fat free|low fat|flour|alcoholic|yeast|baking|without|nutritional', label):continue
    if label in ['beef','chicken','pork','meat','fish','egg','rice','potato','potatoes','coffee','bread','yogurt','milk shake','pasta','pizza','fruit','vegetables','beverage','sandwich','lettuce','water','ice','turkey','lamb']:
        continue
    photos.setdefault(label,i)
for i,r in enumerate(db[:len(common)]):
    photos[r['name'].split(' without')[0].lower()]=i
for name, key in {'pepperoni pizza':8638,'a slice of pizza':8616,'a vanilla milkshake in a glass':5509,'a strawberry milkshake':5509,'a grilled steak':5824,'ribeye steak':5828,'a bowl of fresh green salad':9822,'a strawberry smoothie':5513,'a cup of coffee':10375,'a red apple':9215,'a green apple':9215,'a bowl of white rice':8408,'a soft boiled egg':7154,'a chicken breast':5968}.items():
    photos[name]=next(i for i,r in enumerate(db) if int(r['id'])-2700000==key)
for label in ['a non-food object','a person','a landscape','an animal','a room','a car','a blank image','a document','a nutrition label']:
    photos[label]=-1
dump('photos.json',list(photos.values()))
print(len(photos),'photo labels',flush=True)
encode('clip',models/'text.onnx',['a photo of '+label+'.' for label in photos])
