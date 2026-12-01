"""Vale das Folhas — servidor cooperativo de teste (aiohttp)."""
import asyncio, json, math, os, random, re, secrets, time
from pathlib import Path
from aiohttp import web, WSMsgType
from aventura import free_point, load_world
from combate import area_hit, multiplier, phase, prepare_boss
ROOT=Path(__file__).parent
DATA=load_world()
T=DATA['types']; MAP=DATA['maps']; DG=DATA['dgInfo']; REG=DATA['regions']; CLS=DATA['classes']
COMBAT=DATA['combate']
BAL={'warrior':(2.15,.46,1,1.12),'mage':(6.5,.60,.98,.86),'archer':(7.4,.52,.94,.92),'rogue':(1.85,.39,.90,.94)}
BOSSES={d['boss'] for d in DG.values()}; ROOMS={}; MAX_ROOMS=40; MAX_PLAYERS=8
SK={'q':(3.5,10),'e':(6.5,17),'r':(28,34)}
SLOTS={'weapon','armor','boots','charm','helmet','shield'}; QUAL={'common','uncommon','rare','epic','legend'}; SETS={'forest','crystal','spore','shadow','dragon'}

def num(v,lo,hi,default=0):
    if not isinstance(v,(int,float)) or isinstance(v,bool) or not math.isfinite(v): return default
    return max(lo,min(hi,v))
def gap(a,b):return math.hypot(a['x']-b['x'],a['z']-b['z'])
def angle(a,b):return math.atan2(b['x']-a['x'],b['z']-a['z'])
def face(dx,dz,a,c):return (dx*math.sin(a)+dz*math.cos(a))/(math.hypot(dx,dz) or 1)>c
def free(z,x,y,r=.25):
    return free_point(MAP[z],x,y,r)
def move(z,m,dx,dz):
    if free(z,m['x']+dx,m['z']):m['x']+=dx
    if free(z,m['x'],m['z']+dz):m['z']+=dz

def newmon(spec,elite=False):
    k=spec['type'];t=T[k];l=spec['level'];hp=t['hp']*(1+(l-1)*.18);dmg=t['dmg']*(1+(l-1)*.13)
    if k in BOSSES and k not in {'boss','crystalKing','emberKing'}:hp*=1+l*.055;dmg*=1+l*.035
    elif k not in {'green','blue','pink','purple','mush','badger','boss','crystalKing','emberKing','dummy'}:hp*=1+l*.042;dmg*=1+l*.028
    if elite:hp*=1.84;dmg*=1.36
    return dict(spec,id=secrets.token_hex(8),homeX=spec['x'],homeZ=spec['z'],hp=round(hp),maxHp=round(hp),dmg=dmg,rot=0,wind=0,stun=0,flash=0,phase=random.random()*6.28,aggro=False,block=0,blockCd=8,attackCd=.9,step=0,walking=0,hitAnim=0,dead=False,elite=elite,contributors={},strikes=0,training=k=='dummy')

def makezone(z):
    specs=MAP[z]['monsters'] if z!='village' else [{'type':'dummy','x':0,'z':-5*MAP[z]['scale'],'level':1}]
    return {'m':[newmon(s,z in REG and random.random()<.11) for s in specs],'wave':1 if z in DG else 0,'stage':0,'respawn':[],'hazards':[],'empty':0,'eventAt':time.monotonic()+95,'night':False}
def area(r,z):
    if z not in r['zones']:r['zones'][z]=makezone(z)
    return r['zones'][z]
def spawnpoint(z):
    spawn=MAP[z]['spawn']
    return spawn['x'],spawn['z']

def visual_eq(v):
    out={}
    if not isinstance(v,dict):return out
    for k,d in v.items():
        if k not in SLOTS or not isinstance(d,dict) or not isinstance(d.get('q'),str) or d.get('q') not in QUAL:continue
        out[k]={'slot':k,'q':d['q'],'tier':int(num(d.get('tier'),1,40,1)),'id':'start_'+k if str(d.get('id','')).startswith('start_') else 'remote_'+k,'stats':{}}
        if isinstance(d.get('set'),str) and d.get('set') in SETS:out[k]['set']=d['set']
    return out

def profile(p,d):
    l=int(num(d.get('level'),1,60,1));p['level']=l
    # Bounds limit obvious malformed values; client-owned progression is not anti-cheat secure.
    p['atk']=num(d.get('atk'),1,22+11*l,12);p['crit']=num(d.get('crit'),0,60,5);p['defense']=num(d.get('defense'),0,15+12*l,1)
    p['mpMax']=num(d.get('mpMax'),30,150+20*l,60);p['mana']=min(p['mana'],p['mpMax']);p['focus']=num(d.get('focus'),0,3);p['agility']=num(d.get('agility'),0,3);p['talents']={k:num(d.get(k),0,3) for k in ['cleave','thorn','storm']}
    p['equip']=visual_eq(d.get('equip'));p['setCounts']={k:sum(it.get('set')==k for it in p['equip'].values()) for k in SETS}
    pet=d.get('pet');p['pet']=pet if isinstance(pet,str) and pet in DATA['petDefs'] else None;p['petLevel']=int(num(d.get('petLevel'),1,20,1))
    clears=d.get('clears')
    if isinstance(clears,list):
        p.setdefault('clears',set()).update(z for z in clears if isinstance(z,str) and z in DG)

def emit(p,e):
    if len(p['events'])<128:p['events'].append(e)
def zoneevent(r,z,e,exclude=None):
    for p in r['players'].values():
        if p['zone']==z and p['id']!=exclude:emit(p,e)

def now_stagger(m):
    now=time.monotonic()
    if now<m.get('staggerAt',0):return False
    m['staggerAt']=now+1.3;return True

def damage(r,z,m,p,mult,source,stun=0):
    if m['dead']:return
    crit=source not in ('pet','poison','burn') and random.random()*100<p['crit'];amount=round(p['atk']*mult*(1.65 if crit else 1)*random.uniform(.94,1.06)) if source not in ('pet','poison','burn') else round(mult)
    if source in ('q','e','r'):amount=round(amount*(1+p['talents'][{'q':'cleave','e':'thorn','r':'storm'}[source]]*(.13 if source=='r' else .12)))
    if source=='dash':return
    if source=='e' and p['setCounts']['crystal']>=4:amount=round(amount*1.15)
    if source in SK and p['setCounts']['dragon']>=2:amount=round(amount*1.08)
    if m['block']>0 and source!='r':amount=round(amount*.36)
    amount=max(1,amount);actual=min(m['hp'],amount);m['hp']-=amount;m['flash']=.16;m['aggro']=True;m['stun']=max(m['stun'],stun*(.4 if m['type'] in BOSSES else 1));m['contributors'][p['id']]=time.monotonic()
    if m['type'] in BOSSES:
        m['stun']=0  # bosses cannot be permanently stun-locked
    elif m['wind']>0:m['stun']=0
    elif stun>.15:
        m['stun']=min(m['stun'],.24) if now_stagger(m) else 0
    zoneevent(r,z,{'kind':'hit','x':m['x'],'z':m['z'],'type':m['type'],'amount':actual,'crit':crit,'source':source,'by':p['id']})
    if m['training']:m['hp']=m['maxHp'];return
    if source not in ('pet','poison','burn'):
        if p['setCounts']['spore']>=4 and random.random()<.2:m['poison']={'by':p['id'],'left':4,'next':time.monotonic()+1}
        if p['setCounts']['dragon']>=4 and random.random()<.2:m['burn']={'by':p['id'],'left':3,'next':time.monotonic()+1}
    if m['hp']<=0:
        m['dead']=True;a=area(r,z);boss=m['type'] in BOSSES
        for q in r['players'].values():
            if q['zone']==z and (q['id'] in m['contributors'] or (not q['dead'] and gap(q,m)<7)):
                if boss and z in DG:q.setdefault('clears',set()).add(z)
                emit(q,{'kind':'reward','monster':{k:m[k] for k in ('type','id','x','z','homeX','homeZ','level','elite') }|{'event':m.get('event',False)},'zone':z})
        if z in REG and not boss and not m.get('event'):a['respawn'].append((time.monotonic()+18,{k:m[k] for k in ('type','level')}|{'x':m['homeX'],'z':m['homeZ']}))
        if boss:
            a['hazards']=[h for h in a.get('hazards',[]) if h['sourceId']!=m['id']]
            if z in DG:a['wave']=3

def action(r,p,d,now):
    z=p['zone'];a=area(r,z);k=d.get('skill');cls=p['cls'];reach,rate,_,_=BAL[cls]
    if not isinstance(k,str) or k not in {'attack','q','e','r','dash'} or p['dead']:return
    if now<p['cd'].get(k,0)-.035:return
    rot=num(d.get('rot'),-7,7,p['rot']);p['rot']=rot;o={'x':p['x'],'z':p['z']};distance=num(d.get('distance'),0,6,4);target={'x':o['x']+math.sin(rot)*distance,'z':o['z']+math.cos(rot)*distance}
    visual={'kind':'action','id':p['id'],'skill':k,'cls':cls,'x':o['x'],'z':o['z'],'rot':rot,'distance':distance}
    if k=='dash':
        p['cd'][k]=now+3.2*(1-.09*p.get('agility',0))*(.85 if p['setCounts']['shadow']>=4 else 1)
        p['invul']=now+.46
        p['anim']=now+.36
        p['animKind']=k
        zoneevent(r,z,visual,p['id'])
        return
    if k in SK:
        cd,cost=SK[k]
        if p['mana']<cost-1:return
        p['mana']=max(0,p['mana']-cost);p['cd'][k]=now+cd*(1-.04*p['focus'])
    else:p['cd'][k]=now+rate
    p['anim']=now+(.32 if k=='attack' else .7 if k=='r' else .42);p['animKind']=k
    zoneevent(r,z,visual,p['id'])
    def hit(center,radius,mult,stun=0,filter=lambda m:True,delay=.15):
        r['strikes'].append((now+delay,p['id'],z,center,radius,mult,stun,k,filter))
    def line(mult,radius,width):hit(o,radius,mult,.35,lambda m:face(m['x']-o['x'],m['z']-o['z'],rot,.76) and abs((m['x']-o['x'])*math.cos(rot)-(m['z']-o['z'])*math.sin(rot))<width,.24)
    if k=='attack':
        targets=[m for m in a['m'] if not m['dead'] and gap(m,o)<=reach+.22 and face(m['x']-o['x'],m['z']-o['z'],rot,-.1)]
        if not targets:p['combo']=0;return
        m=min(targets,key=lambda m:gap(m,o));p['combo']=p['combo']%3+1 if now<p['comboUntil'] else 1;p['comboUntil']=now+1.3;n=p['combo'];mid=m['id'];hit(o,reach+.75,[1,1.15,1.45][n-1],.38 if n==3 else .10,lambda m:m['id']==mid,.20 if reach>3 else .10);return
    if cls=='warrior':
        if k=='q':hit(o,3,1.8,.5,delay=.14)
        elif k=='e':p['invul']=now+.25;line(2,4.4,1.4)
        else:hit(o,5.1,3.8,1.1,delay=.32)
    elif cls=='mage':
        if k=='q':hit(target,2.1,1.8,.2,delay=.26)
        elif k=='e':hit(target,2.7,1.65,1.5,delay=.26)
        else:
            for i in range(3):hit(target,4.6,1.25,.15,delay=.32+i*.25)
    elif cls=='archer':
        if k=='q':hit(o,7,1.75,.25,lambda m:face(m['x']-o['x'],m['z']-o['z'],rot,.84),.26)
        elif k=='e':line(2.2,8,1)
        else:
            for i in range(3):hit(target,4.4,1.25,.15,delay=.3+i*.24)
    else:
        if k=='q':
            for i in range(2):hit(o,2.4,.95,.2,delay=.12+i*.16)
        elif k=='e':p['invul']=now+.4;line(2.15,4.8,1.25)
        else:
            for i in range(4):hit(o,3.4,1,.2,delay=.18+i*.17)

def warning(m,p):
    if m.get('attackAreas'):
        return any(area_hit(a,p) for a in m['attackAreas'])
    t=T[m['type']];shape=m.get('warnShape','circle');r=m.get('warnR',t['range']+.52);a=m.get('lockRot',m['rot']);x=p['x']-m.get('warnX',m['x']);z=p['z']-m.get('warnZ',m['z']);along=x*math.sin(a)+z*math.cos(a);cross=abs(x*math.cos(a)-z*math.sin(a));d=math.hypot(x,z)
    return -.15<=along<=r and cross<=m.get('warnWidth',.95) if shape=='line' else d<=r and (d<.25 or face(x,z,a,.5)) if shape=='cone' else d<=r

def prepare(m,p,boss,party=()):
    if boss:
        prepare_boss(m,p,party,T[m['type']],COMBAT)
        return
    t=T[m['type']];m['strikes']+=1;phase=2 if m['hp']<=m['maxHp']*.25 else 1 if m['hp']<=m['maxHp']*.5 else 0
    special=boss and (m['strikes']%(2 if phase else 3)==0 or gap(m,p)>t['range'])
    shape=t.get('pattern','circle') if special or not boss else 'circle'
    r=(3.0 if boss else 1.45) if shape=='target' else (6.5 if boss else 4.0) if shape=='line' else t['range']+(.52 if not special else 1.65)
    m.update(special=special,warnShape=shape,warnR=r,warnWidth=1.3 if boss else .85,warnX=p['x'] if shape=='target' else m['x'],warnZ=p['z'] if shape=='target' else m['z'],lockRot=angle(m,p),wind=t['wind']*(1.15 if special else 1),windTotal=t['wind']*(1.15 if special else 1),targetX=p['x'],targetZ=p['z'],stun=0)

def hurt_player(p,m,now,factor=None):
    if p['dead'] or now<p['invul'] or now<p.get('hurtAt',0):return False
    boss=m['type'] in BOSSES
    attack=(1.19 if m.get('special') else 1) if factor is None else factor
    raw=m['dmg']*attack*(multiplier(m,COMBAT) if boss else 1)
    defense=p.get('defense',0);amount=max(2,round(raw*max(.49 if boss else .42,100/(100+defense*2.5))))
    p['hurtAt']=now+.24;emit(p,{'kind':'hurt','amount':amount,'monster':m['type'],'resolved':True,'boss':boss});return True

def tick_hazards(a, alive, dt, now):
    hazards=a.get('hazards',[])
    if not hazards:return
    owners={m['id']:m for m in a['m'] if not m['dead']}
    for h in hazards:
        source=owners.get(h['sourceId'])
        if source is None:
            h['life']=0
            continue
        h['warning']-=dt
        if h['warning']>0:continue
        h['life']-=dt
        h['next']-=dt
        if h['life']>0 and h['next']<=0:
            h['next']=h['interval']
            for p in alive:
                if area_hit(h,p):hurt_player(p,source,now,h['factor'])
    a['hazards']=[h for h in hazards if h['life']>0]

def pursue(z,m,p,v,dt):
    a=angle(m,p);ox,oz=m['x'],m['z'];move(z,m,math.sin(a)*v*dt,math.cos(a)*v*dt)
    if math.hypot(m['x']-ox,m['z']-oz)<v*dt*.3:
        for shift in (1.1,-1.1,1.8,-1.8):
            move(z,m,math.sin(a+shift)*v*dt,math.cos(a+shift)*v*dt)
            if math.hypot(m['x']-ox,m['z']-oz)>v*dt*.25:break

def tick(r,dt,now):
    pending=[]
    for at,pid,z,o,radius,mult,stun,k,flt in r['strikes']:
        if at>now:pending.append((at,pid,z,o,radius,mult,stun,k,flt));continue
        p=r['players'].get(pid)
        if p and p['zone']==z and not p['dead']:
            for m in area(r,z)['m']:
                if not m['dead'] and gap(m,o)<=radius and flt(m):damage(r,z,m,p,mult,k,stun)
    r['strikes']=pending
    for p in r['players'].values():p['mana']=min(p['mpMax'],p['mana']+dt*(COMBAT['mana']+.45*p['focus']))
    for z,a in list(r['zones'].items()):
        ps=[p for p in r['players'].values() if p['zone']==z];alive=[p for p in ps if not p['dead']]
        if not ps:
            if not a['empty']:a['empty']=now
            if now-a['empty']>30:del r['zones'][z]
            continue
        a['empty']=0
        if z in REG:
            night=int((now-r['created'])/75)%2==1
            if night and not a['night']:
                p=ps[0];x=p['x']+5;y=p['z'];
                if free(z,x,y):a['m'].append(newmon({'type':'nightshade','x':x,'z':y,'level':REG[z]['min']+2}))
            a['night']=night
            if now>a['eventAt']:
                p=ps[0];d=REG[z];x=p['x']-5;y=p['z']+3
                if free(z,x,y):
                    k=d.get('boss') if d.get('boss') and random.random()<.3 else random.choice(d['mob']);m=newmon({'type':k,'x':x,'z':y,'level':d['min']+3},k not in BOSSES);m['event']=True;a['m'].append(m);zoneevent(r,z,{'kind':'notice','text':'Evento: criatura invasora!'})
                a['eventAt']=now+150
        tick_hazards(a,alive,dt,now)
        for m in a['m']:
            if m['dead'] or m['training']:continue
            for status,factor in [('poison',.075),('burn',.10)]:
                dot=m.get(status)
                if dot and now>=dot['next']:
                    owner=r['players'].get(dot['by']);dot['next']=now+1;dot['left']-=1
                    if owner and owner['zone']==z:damage(r,z,m,owner,owner['atk']*factor,status)
                    if dot['left']<=0:m.pop(status,None)
            if m['dead']:continue
            t=T[m['type']];boss=m['type'] in BOSSES
            for k in ('flash','hitAnim','stun','attackCd','block'):m[k]=max(0,m[k]-dt)
            m['blockCd']-=dt;m['walking']=0;m['step']+=dt*2
            if m['stun']>0 and m['wind']<=0 and not boss:continue
            stage=phase(m,COMBAT) if boss else 0
            if stage:m['enraged']=True
            if m['wind']>0:
                m['wind']-=dt
                if m['wind']<=0:
                    for p in alive:
                        if warning(m,p):hurt_player(p,m,now)
                    if m.get('aftershock'):
                        a.setdefault('hazards',[]).append({**m.pop('aftershock'),'sourceId':m['id'],'next':0})
                    m['hitAnim']=.38;m['attackCd']=t['cd']*(1-.13*stage);m['special']=False
                    m.pop('attackAreas',None)
                continue
            if not alive:continue
            p=min(alive,key=lambda q:gap(q,m));d=gap(p,m);m['aggro']=d<(16 if boss else 9 if z in DG else 6.9) or m['aggro'] and d<(27 if boss else 19)
            if not m['aggro']:continue
            arot=angle(m,p);m['rot']=arot
            if m['type']=='boss' and m['blockCd']<0 and d<4:m['block']=1.6;m['blockCd']=10
            pattern=t.get('pattern','circle');reach=8.95 if boss else (4.2 if pattern=='target' else 3.6 if pattern=='line' else t['range'])
            if d<=reach and m['attackCd']<=0:prepare(m,p,boss,alive);continue
            if d>t['range']*.85:
                v=t['speed']*(1.17 if m.get('enraged') else 1)*(.75 if m['block']>0 else 1);pursue(z,m,p,v,dt);m['walking']=1;m['step']+=dt*6
        for p in alive:
            if p['pet'] and now>=p['petAt']:
                targets=[m for m in a['m'] if not m['dead'] and not m['training'] and m['aggro'] and gap(p,m)<4.7]
                if targets:
                    m=min(targets,key=lambda m:gap(p,m));factor=DATA['petDefs'][p['pet']]['factor'];damage(r,z,m,p,(2+1.15*(p['petLevel']-1))*factor,'pet');p['petAt']=now+1.65
        a['m']=[m for m in a['m'] if not m['dead']]
        if z in DG and a['wave']==1 and not a['m']:
            d=DG[z]; second=MAP[z].get('secondWave')
            if second and a['stage']==0:
                a['stage']=1
                a['m']=[newmon(spec) for spec in second]
                zoneevent(r,z,{'kind':'notice','text':d['rooms'][1]+' · derrote os defensores'})
            else:
                a['wave']=2
                m=newmon({'type':d['boss'],'level':d['level']+2,**MAP[z]['bossSpawn']})
                scale=1+.58*(len(ps)-1);m['hp']=m['maxHp']=round(m['maxHp']*scale)
                a['m'].append(m)
                zoneevent(r,z,{'kind':'notice','text':T[d['boss']]['name']+' despertou!'})
        ready=[s for at,s in a['respawn'] if at<=now];a['respawn']=[(at,s) for at,s in a['respawn'] if at>now];a['m'].extend(newmon(s,random.random()<.08) for s in ready)

def snapshot(r,p,now):
    a=area(r,p['zone']);others=[]
    for q in r['players'].values():
        if q['zone']!=p['zone'] or q is p:continue
        anim_kind=q.get('animKind','attack')
        duration={'r':.7,'dash':.36,'attack':.32}.get(anim_kind,.42)
        others.append({k:q[k] for k in ('id','name','x','z','rot','cls','level','equip','walk','dead','pet','petLevel')}|{'attackAnim':max(0,q['anim']-now),'animDuration':duration,'animKind':anim_kind})
    ev=p['events'];p['events']=[]
    return {'type':'snapshot','zone':p['zone'],'self':{'x':p['x'],'z':p['z']},'players':others,'count':len(r['players']),'monsters':[{k:v for k,v in m.items() if k not in ('contributors','poison','burn','aftershock')} for m in a['m']],'wave':a['wave'],'stage':a['stage'],'hazards':a['hazards'],'events':ev,'night':a['night']}

async def engine(app):
    last=time.monotonic();n=0
    while True:
        await asyncio.sleep(.05);now=time.monotonic();dt=min(.15,now-last);last=now;n+=1
        for code,r in list(ROOMS.items()):
            if not r['players']:
                if now-r['last']>60:ROOMS.pop(code,None)
                continue
            r['last']=now;tick(r,dt,now)
            if n%2==0:
                for p in list(r['players'].values()):
                    if not p['ws'].closed:
                        try:await asyncio.wait_for(p['ws'].send_json(snapshot(r,p,now)),.20)
                        except (Exception,):await p['ws'].close()

async def socket(req):
    # Same-origin browser connection; private room code, no public account authentication.
    origin=req.headers.get('Origin');host=req.headers.get('Host','')
    if origin and origin.split('://')[-1]!=host:return web.Response(status=403,text='Origem inválida')
    ws=web.WebSocketResponse(heartbeat=20,max_msg_size=32768);await ws.prepare(req);p=None;r=None;rateAt=time.monotonic();messages=0
    try:
        async for msg in ws:
            if msg.type!=WSMsgType.TEXT:continue
            now=time.monotonic();messages+=1
            if now-rateAt>1:rateAt=now;messages=0
            if messages>45:await ws.close(code=1008,message=b'rate limit');break
            try:d=json.loads(msg.data)
            except ValueError:continue
            if not isinstance(d,dict):continue
            k=d.get('type')
            if p is None:
                if k!='join':continue
                code=str(d.get('room','')).upper();name=re.sub(r'[^\w .-]','',str(d.get('name','Aventureiro')),flags=re.UNICODE).strip()[:20] or 'Aventureiro';cls=d.get('cls')
                if not re.fullmatch('[A-Z0-9]{4,12}',code) or not isinstance(cls,str) or cls not in BAL:await ws.send_json({'type':'error','text':'Sala inválida: 4–12 letras/números.'});continue
                if code not in ROOMS:
                    if len(ROOMS)>=MAX_ROOMS:await ws.send_json({'type':'error','text':'Servidor lotado.'});continue
                    ROOMS[code]={'players':{},'zones':{},'strikes':[],'created':now,'last':now}
                r=ROOMS[code]
                if len(r['players'])>=MAX_PLAYERS:await ws.send_json({'type':'error','text':'Sala cheia (8 jogadores).'});continue
                pid=secrets.token_hex(6);p={'id':pid,'name':name,'cls':cls,'zone':'village','x':0,'z':0,'rot':0,'walk':0,'dead':False,'ws':ws,'events':[],'cd':{},'combo':0,'comboUntil':0,'mana':60,'mpMax':60,'invul':now+2,'anim':0,'petAt':now+1,'lastMove':now,'lastTravel':0};profile(p,d);p['mana']=p['mpMax'];r['players'][pid]=p;area(r,'village');await ws.send_json({'type':'joined','id':pid,'room':code});continue
            if k=='state':
                if d.get('zone')!=p['zone']:continue
                profile(p,d);cls=d.get('cls');
                if isinstance(cls,str) and cls in BAL and p['zone']=='village' and cls!=p['cls']:p['cls']=cls;p['combo']=0
                bounds=MAP[p['zone']]['bounds']
                x=num(d.get('x'),-bounds['x']-5,bounds['x']+5,p['x'])
                z=num(d.get('z'),-bounds['z']-5,bounds['z']+5,p['z'])
                elapsed=min(.75,max(.04,now-p['lastMove']));p['lastMove']=now
                if gap(p,{'x':x,'z':z})<=17*elapsed+.65 and free(p['zone'],x,z,.12):p['x']=x;p['z']=z
                p['rot']=num(d.get('rot'),-7,7,p['rot']);p['walk']=num(d.get('walk'),-100000,100000);p['dead']=d.get('dead') is True
            elif k=='travel':
                z=d.get('zone');
                if not isinstance(z,str) or z not in MAP:continue
                if z==p['zone'] and not p['dead']:continue
                if now-p['lastTravel']<.5:emit(p,{'kind':'rejectTravel','zone':p['zone'],'text':'Aguarde antes de viajar novamente.'});continue
                profile(p,d)
                p['lastTravel']=now;p['zone']=z;p['x'],p['z']=spawnpoint(z);p['dead']=False;p['invul']=now+1.5;p['combo']=0;p['lastMove']=now;area(r,z)
                if z=='village':p['mana']=p['mpMax']
            elif k=='action':action(r,p,d,now)
    finally:
        if p and r:r['players'].pop(p['id'],None)
    return ws

async def index(req):return web.FileResponse(ROOT/'public'/'index.html')
async def health(req):return web.json_response({'ok':True,'rooms':len(ROOMS),'players':sum(len(r['players']) for r in ROOMS.values())})
async def life(app):
    task=asyncio.create_task(engine(app));yield;task.cancel()
    try:await task
    except asyncio.CancelledError:pass
app=web.Application();app.router.add_get('/',index);app.router.add_get('/ws',socket);app.router.add_get('/health',health);app.cleanup_ctx.append(life)
if __name__=='__main__':web.run_app(app,host='0.0.0.0',port=int(os.environ.get('PORT','8080')))
