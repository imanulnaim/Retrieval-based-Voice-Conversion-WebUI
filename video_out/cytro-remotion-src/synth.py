import numpy as np, wave, sys
SR=44100; D=88.0; N=int(SR*D); t=np.arange(N)/SR
rng=np.random.default_rng(7)
L=np.zeros(N); R=np.zeros(N)
def env_at(a,b,att=2.0,rel=2.0):
    e=np.clip((t-a)/att,0,1)*np.clip((b-t)/rel,0,1); return e
def _unused(x,a):
    y=np.empty_like(x); acc=0.0
    # vectorized-ish via scipy-less filter
    from numpy import frompyfunc
    for i in range(len(x)): acc+=a*(x[i]-acc); y[i]=acc
    return y
# --- drone pad (sum of detuned sines with harmonics), section-dependent
def pad(freqs, a, b, vol):
    global L,R
    e=env_at(a,b,1.5,1.5)*vol
    for f in freqs:
        for det,pan in ((0.997,0.3),(1.003,0.7)):
            ph=rng.uniform(0,6.28)
            sig=np.sin(2*np.pi*f*det*t+ph)+0.35*np.sin(2*np.pi*2*f*det*t+ph)+0.12*np.sin(2*np.pi*3*f*det*t)
            lfo=0.75+0.25*np.sin(2*np.pi*0.13*t+ph)
            L+=sig*e*lfo*(1-pan); R+=sig*e*lfo*pan
pad([55,82.41,110,130.81],0,20.5,0.05)        # Am
pad([43.65,87.31,130.81,174.61],19.5,42.5,0.05) # F
pad([65.41,98,130.81,164.81,196],41.5,68.5,0.045) # C
pad([49,98,146.83,196,246.94],67.5,81.8,0.05)  # G
pad([55,110,164.81,220,261.63],81.2,88,0.06)   # Am
# --- kick
def kick(at,vol=0.9):
    i=int(at*SR); n=int(0.45*SR); tt=np.arange(n)/SR
    f=45+110*np.exp(-tt*28); ph=2*np.pi*np.cumsum(f)/SR
    s=np.sin(ph)*np.exp(-tt*7.5)*vol
    s[:60]+=rng.normal(0,0.3,60)*np.linspace(1,0,60)
    j=min(N,i+n); L[i:j]+=s[:j-i]; R[i:j]+=s[:j-i]
def hat(at,vol=0.12,dec=60):
    i=int(at*SR); n=int(0.08*SR); tt=np.arange(n)/SR
    s=rng.normal(0,1,n); s=np.diff(np.concatenate([[0],s]))*np.exp(-tt*dec)*vol
    j=min(N,i+n); L[i:j]+=s[:j-i]*0.8; R[i:j]+=s[:j-i]
def boom(at,vol=1.0):
    i=int(at*SR); n=int(2.2*SR); tt=np.arange(n)/SR
    f=30+70*np.exp(-tt*6); ph=2*np.pi*np.cumsum(f)/SR
    s=np.sin(ph)*np.exp(-tt*1.8)*vol
    nz=rng.normal(0,1,n)*np.exp(-tt*9)*0.35*vol
    j=min(N,i+n); L[i:j]+=(s+nz)[:j-i]; R[i:j]+=(s+nz*0.9)[:j-i]
def riser(end,dur=1.0,vol=0.25):
    a=int((end-dur)*SR); n=int(dur*SR); tt=np.arange(n)/SR
    nz=rng.normal(0,1,n)
    # crude highpass sweep: difference with increasing mix
    hp=np.diff(np.concatenate([[0],nz]))
    s=(hp*0.6+nz*0.4)*(tt/dur)**2.5*vol
    L[a:a+n]+=s; R[a:a+n]+=s[::-1]*0.0+s
def tick(at,vol=0.18):
    i=int(at*SR); n=int(0.03*SR); tt=np.arange(n)/SR
    s=np.sin(2*np.pi*2400*tt)*np.exp(-tt*150)*vol
    L[i:i+n]+=s; R[i:i+n]+=s
bpm=120; beat=60/bpm
# B1: ticking clock feel
for k in range(int(6/0.5)): tick(0.2+k*0.5, 0.12)
# kicks 6-81 with variation; sparse in B2, full later
b=6.0
while b<81.4:
    if b<20: 
        if int(round((b-6)/beat))%2==0: kick(b,0.7)
    else:
        kick(b,0.8)
        hat(b+beat/2, 0.10 if b<42 else 0.14)
        if b>=42: hat(b+beat/4,0.05); hat(b+3*beat/4,0.05)
    b+=beat
for x in [0.0,3.3,6,20,42,68,81.5,83.5,85.5]: boom(x, 1.1 if x in (3.3,85.5) else 0.9)
for x in [6,20,42,68,81.5]: riser(x,1.2 if x!=81.5 else 2.0)
# count ticks
for at,d in [(20.4,1.4),(24.8,1.2),(31.0,1.0),(44.9,1.3),(46.5,1.3),(50.9,1.3),(56.9,1.3),(58.5,1.3),(63.4,1.3)]:
    k=at
    while k<at+d: tick(k,0.07); k+=0.06
# master
mix=np.stack([L,R],1)
mix=np.tanh(mix*1.3)
fade=np.clip((D-t)/1.2,0,1)[:,None]; mix*=fade
mix/=np.max(np.abs(mix))*1.12
out=(mix*32767).astype(np.int16)
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out.tobytes()); w.close()
print('done')
