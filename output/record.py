"""Optional Kokoro voice previews. The shipped game uses src/radio.js."""
import numpy as np, json, lameenc, hashlib
from kokoro_onnx import Kokoro
from pathlib import Path
k=Kokoro('output/kokoro-v1.0.int8.onnx','output/voices-v1.0.bin')
archive=json.loads(Path('src/voices/manifest.json').read_text(encoding='utf8'))
v={clip['speaker']:clip['voice'] for clip in archive.values()}
preview=Path('output/recordings')
preview.mkdir(exist_ok=True)
manifest={}
for name,(by,line,limit,_) in json.loads(Path('src/dialogue.json').read_text(encoding='utf8')).items():
    path=preview/(name+'.mp3')
    transcript=line
    line=line.replace('UNIT-2','Unit Two').replace('Khadki','Kud kee').replace('Jabalpur','Juh bull poor').replace('Prakash','Pra kaash')
    speed=1.09
    for _ in range(3):
        a,s=k.create(line,voice=v[by],speed=speed,lang='en-gb' if v[by].startswith('b') else 'en-us')
        idx=np.where(abs(a)>.009)[0]
        a=a[max(0,idx[0]-850):idx[-1]+1800]
        if len(a)/s<limit-.08:break
        speed=min(1.43,speed*len(a)/s/(limit-.1))
    if len(a)/s>limit-.08:
        a=np.interp(np.linspace(0,len(a)-1,int((limit-.08)*s)),np.arange(len(a)),a)
    a=np.tanh(a*min(12,.23/np.sqrt(np.mean(a*a))))
    print(name,round(len(a)/s,2),round(speed,2),flush=True)
    enc=lameenc.Encoder()
    enc.set_bit_rate(80)
    enc.set_in_sample_rate(s)
    enc.set_channels(1)
    enc.set_quality(2)
    path.write_bytes(enc.encode((a*30000).astype('int16').tobytes())+enc.flush())
    manifest[name]={'speaker':by,'voice':v[by],'text':transcript,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
(preview/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')
