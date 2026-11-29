import sys, time, json, math
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1])); import server as s
now=time.monotonic()
def player(x,z,zone='dg'):
 p=dict(id='p',name='Test',cls='warrior',zone=zone,x=x,z=z,rot=0,walk=0,dead=False,events=[],cd={},combo=0,comboUntil=0,mana=60,mpMax=60,invul=0,anim=0,petAt=now+1000,lastMove=now,lastTravel=0)
 s.profile(p,dict(level=15,atk=55,defense=10,crit=0));return p
for k in sorted(s.BOSSES):
 z=next(z for z,d in s.DG.items() if d['boss']==k); p=player(0,-5,z); m=s.newmon(dict(type=k,level=s.DG[z]['level']+2,x=0,z=-7)); m['attackCd']=0
 r=dict(players={'p':p},zones={z:dict(m=[m],wave=2,respawn=[],empty=0)},strikes=[],created=now,last=now)
 for i in range(120):
  # repeat stagger attacks while the boss is preparing its attacks
  if i%5==0 and m['hp']>100:s.damage(r,z,m,p,.03,'attack',.5)
  s.tick(r,.05,now+i*.05)
 hits=[e for e in p['events'] if e['kind']=='hurt'];assert hits,(k,m);print(k,'hits',len(hits),'damage',[e['amount'] for e in hits])
 assert all(e['amount']>0 for e in hits)
# Explicit dodge and hit boundaries, separate invulnerability
p=player(0,0);m=s.newmon(dict(type='fenrir',level=15,x=0,z=0));m['strikes']=2;p['z']=4;s.prepare(m,p,True);assert m['warnShape']=='line' and s.warning(m,p);p['x']=4;assert not s.warning(m,p);p['x']=0;p['invul']=now+1;assert not s.hurt_player(p,m,now);p['invul']=0;assert s.hurt_player(p,m,now)
print('server checks passed')
