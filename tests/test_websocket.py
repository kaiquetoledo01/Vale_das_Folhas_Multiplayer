import asyncio, sys, time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]));import server as s
from aiohttp.test_utils import TestServer,TestClient
async def test():
 async with TestClient(TestServer(s.app)) as c:
  a=await c.ws_connect('/ws');b=await c.ws_connect('/ws');
  for ws in (a,b):await ws.send_json({'type':'join','room':'TEST66','name':'Teste','cls':'warrior','level':15,'atk':65,'defense':25});print('joined',await ws.receive_json())
  await a.send_json({'type':'action','skill':'dash','rot':0.5})
  async with asyncio.timeout(4):
   while True:
    snap=await b.receive_json()
    dash=next((e for e in snap.get('events',[]) if e['kind']=='action' and e.get('skill')=='dash'),None)
    if dash:
     peer=next(p for p in snap['players'] if p['id']==dash['id'])
     assert peer['animKind']=='dash' and peer['animDuration']==.36
     break
  for ws in (a,b):await ws.send_json({'type':'travel','zone':'frost','level':15,'atk':65,'defense':25})
  await asyncio.sleep(.25);r=s.ROOMS['TEST66'];zone=r['zones']['frost'];m=s.newmon({'type':'fenrir','level':15,'x':0,'z':-7});m['attackCd']=0;zone['m']=[m];zone['wave']=2
  for p in r['players'].values():p.update(x=0,z=-4,invul=0,dead=False)
  for ws in (a,b):
   for i in range(65):
    snap=await ws.receive_json(timeout=8)
    if snap.get('zone')=='frost' and any(e['kind']=='hurt' and e.get('resolved') and e['amount']>0 for e in snap['events']):
     print('shared boss damage',[(e['monster'],e['amount']) for e in snap['events'] if e['kind']=='hurt']);break
   else:raise AssertionError('no hurt event')
  await a.close();await b.close()
asyncio.run(test())
