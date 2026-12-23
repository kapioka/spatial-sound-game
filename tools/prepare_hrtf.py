"""Build compact HUTUBS profiles from the exact source files recorded in hrtf-data.mjs.
Usage: pip install numpy h5py; python tools/prepare_hrtf.py /path/to/downloaded/sofa
Only anonymized impulse responses & directional coordinates are exported.
"""
import hashlib, json, pathlib, sys
import h5py
import numpy as np
src=pathlib.Path(sys.argv[1]); root=pathlib.Path(__file__).resolve().parent.parent
out=root/'hrtf'; out.mkdir(exist_ok=True)
old=json.loads((root/'hrtf-data.mjs').read_text().split('export const models=')[1].strip().removesuffix(';'))
profile_specs=[(2,.48623179413874784),(15,.5937394038157102),(44,.37051737021347897)]
models=[]; p0=None
for (num,gain),prior in zip(profile_specs,old):
    path=src/f'pp{num}.sofa'
    digest=hashlib.sha256(path.read_bytes()).hexdigest()
    assert digest==prior['inputSha256'], f'Unexpected input hash: {path}'
    with h5py.File(path,'r') as f:
        pos=f['SourcePosition'][:,:2]; x=f['Data.IR'][:]*gain
        assert f.attrs['License'].decode().startswith('cc-by 4.0')
        assert x.shape==(440,2,256) and np.isfinite(x).all()
        assert np.allclose(f['Data.Delay'][:],0) and f['Data.SamplingRate'][0]==44100
    if p0 is None: p0=pos
    else: assert np.allclose(p0,pos)
    scale=float(np.max(abs(x))/32767); data=np.rint(x/scale).astype('<i2')
    asset=out/f'pp{num}.i16'; content=data.tobytes(); sha=hashlib.sha256(content).hexdigest()
    assert sha==prior['sha256'], 'Converted asset mismatch'
    asset.write_bytes(content)
    models.append(dict(id=f'pp{num}',file=f'hrtf/pp{num}.i16',scale=scale,source=prior['source'],inputSha256=digest,sha256=sha,gain=gain))
(root/'hrtf-data.mjs').write_text('export const taps=256, sampleRate=44100;\nexport const positions='+json.dumps(p0.tolist(),separators=(',',':'))+';\nexport const models='+json.dumps(models,separators=(',',':'))+';\n')
