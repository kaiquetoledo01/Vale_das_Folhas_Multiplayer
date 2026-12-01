(() => {
  const tracks = new Map(), dropsSeen = new WeakMap(), resourceFx = new Map();
  const pulses = [], casts = [], defeated = [], steps = [];
  const colors = {warrior:'#ffcf83', mage:'#9fd7ff', archer:'#d2eda3', rogue:'#e9a9fb'};
  const mageColors = {q:'#ffac69', e:'#8ee1ff', r:'#ff8d63'};
  const interactionColors = {npc:'#f2d093', portal:'#84efda', rest:'#ffbe70', chest:'#ffd182', ore:'#a5d6f5', herb:'#c4ed9f', loot:'#f4d18c', equip:'#a9d8ff'};
  const heavy = new Set(['titan','iceGolem','sandGolem','sentinel','yeti','mummy','dummy']);
  const liquid = new Set(['green','blue','pink','purple','toxic','magma','crystalKing','frog','frogKing']);
  const flying = new Set(['owl','astral','nightshade','celestial']);
  let elapsed = 0, currentZone;
  const age = e => elapsed - e.at;
  const wave = (v, a, b) => {
    const r = clamp((v-a)/(b-a),0,1);
    return r*r*(3-2*r);
  };
  const key = (actor, type) => type + (actor.id ?? '');
  const soundAt = (kind, target, extra = {}) => globalThis.valeAudio?.event(kind,{source:target,...extra});
  const facingX = rot => Math.sin((rot||0)+ART_YAW);

  function sample(actor, type, dt) {
    const k = key(actor,type);
    let s = tracks.get(k);
    if (!s) {
      s = {x:actor.x,z:actor.z, phase:0, strength:0, step:0, hp:actor.hp, wind:0, hit:-10, strike:-10};
      tracks.set(k,s);
    }
    const moved = Math.hypot(actor.x-s.x,actor.z-s.z);
    const speed = moved > 2 ? 0 : moved / Math.max(dt,.016);
    const strength = clamp(speed / (type === 'hero' || type === 'peer' ? 3.3 : 1.15),0,1);
    s.strength = lerp(s.strength,strength,Math.min(1,dt*17));
    if(speed > .065) s.phase += Math.max(moved*2.6,dt*.9);
    const foot = Math.floor(s.phase / Math.PI);
    if (foot > s.step && s.strength > .4 && !dashing(actor) && (type === 'hero' || type === 'peer' || heavy.has(actor.type))) {
      const surface = ['village','forest','ice'].includes(zone) ? 'snow' : isDG(zone) ? 'stone' : zone === 'swamp' ? 'mud' : 'earth';
      soundAt('step',actor,{surface,volume:type==='hero'?.78:type==='peer'?.46:.50,pitch:type==='monster'?.76:.96});
      if (type!=='monster'||dist(actor,player)<8) {
        const side=(foot%2?.17:-.17)*(types[actor.type]?.size||1);
        steps.push({x:actor.x+Math.cos(actor.rot)*side,z:actor.z-Math.sin(actor.rot)*side,
          at:elapsed,life:surface==='snow'?1.3:.41,surface});
      }
    }
    s.step = foot;
    if (s.hp-actor.hp>=.7) {
      s.hit = elapsed;
      if (type === 'monster') soundAt('monsterPain',actor,{type:actor.type,boss:isBoss(actor),volume:.42});
    }
    const wind = Math.max(0,actor.wind || 0);
    if (type === 'monster' && !actor.training) {
      if (wind > 0 && s.wind <= 0 && !actor.dead) {
        soundAt('monsterTell',actor,{type:actor.type,boss:isBoss(actor),volume:.83});
      }
      if (wind <= 0 && s.wind > 0 && !actor.dead && (s.wind < .28 || actor.hitAnim > .12) && !(actor.stun > 0)) {
        s.strike = elapsed;
        soundAt('monsterStrike',actor,{type:actor.type,boss:isBoss(actor)});
      }
      if (actor.dead&&!s.dead) down(actor);
    }
    Object.assign(s,{x:actor.x,z:actor.z,hp:actor.hp,wind,dead:actor.dead,seen:elapsed});
    return s;
  }

  function reset() {
    currentZone = zone;
    tracks.clear();
    pulses.length = casts.length = defeated.length = steps.length = 0;
    resourceFx.clear();
  }

  function tick(dt) {
    elapsed += dt;
    if (currentZone !== zone) reset();
    if (!started) return;
    sample(player,'hero',dt);
    sample(pet,'pet',dt);
    if (net.mode) for (const peer of net.peers.values()) sample(peer,'peer',dt);
    for (const m of monsters) sample(m,'monster',dt);
    for (const [id,s] of tracks) if (elapsed-s.seen>1.6) tracks.delete(id);
    for (const list of [pulses,casts,defeated,steps]) {
      for (let i=list.length-1;i>=0;i--) if (age(list[i])>list[i].life) list.splice(i,1);
    }
    for (const [res,e] of resourceFx) if (age(e)>e.life) resourceFx.delete(res);
  }

  function hitProgress(state) {
    return clamp(1-(elapsed-(state?.hit ?? -10))/.29,0,1);
  }

  function dashing(actor) {
    return actor.dashTime>0||actor.animKind==='dash'&&actor.attackAnim>0;
  }

  function actorPose(actor) {
    const state = tracks.get(key(actor,actor.id==null?'hero':'peer'));
    if (actor.id==null&&dead) {
      const fall=wave(elapsed-(state?.hit??elapsed),0,.57);
      return {pose:null,y:.02,reach:0,width:1+fall*.22,height:1-fall*.73,tilt:fall*.75,flash:(1-fall)*.27};
    }
    const walk = state?.strength || 0, phase = state?.phase || 0;
    const stride = Math.sin(phase)*walk;
    const dash = dashing(actor);
    const t = actor.attackAnim>0&&!dash ? clamp(1-actor.attackAnim/(actor.animDuration||.42),0,1) : 1;
    const prep = wave(t,0,.23)*(1-wave(t,.23,.43));
    const follow = wave(t,.20,.46)*(1-wave(t,.51,1));
    const hurt = hitProgress(state);
    const dir = facingX(actor.rot);
    const swingSide = Math.abs(dir)>.2 ? Math.sign(dir) : (actor.combo ? 1 : -1);
    const melee = actor.cls==='warrior'||actor.cls==='rogue';
    const reach = (follow*(melee?.22:.11)-prep*.09)*swingSide;
    const bend = (follow*.09-prep*.061+dash*.115-hurt*.053)*swingSide;
    return {
      pose: walk>.065||t<1||dash||hurt ? [.104*stride,.155*stride,reach,bend] : null,
      y: Math.abs(stride)*.061+Math.sin(elapsed*2.8)*.016+dash*.055,
      width: 1+prep*.027+follow*(melee?.065:.025)+hurt*.04,
      height: 1+Math.cos(elapsed*2.8)*.018-follow*(melee?.052:-.048)-hurt*.055,
      tilt: dir*(prep*.075-follow*.12-dash*.12)+stride*.027,
      reach: follow*(melee?.23:.065)+dash*.10,
      flash: hurt*.34 + (actor.invul>0&&!dash?.11:0),
    };
  }

  function monsterPose(m) {
    const s = tracks.get(key(m,'monster'));
    const stride = Math.sin(s?.phase||0)*(s?.strength||0);
    const dir = facingX(m.rot);
    const cast = m.wind>0 ? clamp(1-m.wind/(m.windTotal||types[m.type].wind),0,1) : 0;
    const wind = wave(cast,0,.66), strike = Math.max(0,1-(elapsed-(s?.strike??-10))/.28);
    const hit = hitProgress(s);
    const float = flying.has(m.type);
    const squash = liquid.has(m.type);
    const thump = squash ? Math.abs(stride)*.11 : Math.abs(stride)*.039;
    const stagger = hit*Math.sin(elapsed*26)*.075;
    const on = Math.abs(stride)>.065||wind||strike||hit;
    return {
      pose: on ? [stride*(squash?.033:.097),stride*(squash?.04:.13),dir*(strike*.15-wind*.072),dir*(strike*.091-wind*.083)-stagger] : null,
      y: (float?.09+.07*Math.sin(elapsed*4+m.x):thump)+strike*.05,
      reach: (strike*.42-wind*.14) * (m.training?0:1),
      width: 1+wind*.115+squash*Math.abs(stride)*.095+hit*.06,
      height: 1+Math.sin(elapsed*(squash?5:3)+m.x)*.032-wind*.105+strike*.092-hit*.085,
      tilt: (float?.05*Math.sin(elapsed*4+m.x):stride*.047) + dir*(wind*.10-strike*.14)+stagger,
      flash: Math.max(m.flash>0?.19:0,hit*.3),
    };
  }

  function point(x,y,pose) {
    const [stride,lift,reach,bend] = pose;
    const foot = 1-wave(y,.05,.47);
    const side = clamp(x*6.4,-1,1);
    const chest = wave(y,.32,.88), hand = wave(Math.abs(x),.08,.44)*wave(y,.22,.44)*(1-wave(y,.69,.91));
    return [x+stride*side*foot+bend*chest+reach*hand, y+Math.max(0,lift*side)*foot-reach*.28*hand];
  }

  // The Canvas path uses the same deformed points as the sprite vertex shader.
  function canvasPose(s, width, height) {
    if (!s.rect || !s.pose) return false;
    const [sx,sy,sw,sh] = s.rect;
    const pose = [s.pose[0]*s.flip,s.pose[1]*s.flip,s.pose[2]*s.flip,s.pose[3]*s.flip];
    const points = spriteRows.map(y=>spriteCols.map(x=>{
      const [dx,dy] = point(x,y,pose);
      return [dx*width,-dy*height];
    }));
    function triangle(o,u,v,dx,dy,ix,iy,left,top,w,h,clip){
      const a=(u[0]-o[0])/dx,b=(u[1]-o[1])/dx,c=(v[0]-o[0])/dy,d=(v[1]-o[1])/dy;
      softCtx.save();
      softCtx.beginPath();
      for(let j=0;j<3;j++) {
        const q=clip[j];
        if(j===0) softCtx.moveTo(q[0],q[1]);
        else softCtx.lineTo(q[0],q[1]);
      }
      softCtx.closePath();
      softCtx.clip();
      softCtx.transform(a,b,c,d,o[0]-a*ix-c*iy,o[1]-b*ix-d*iy);
      softCtx.drawImage(s.sprite,sx+(left+.5)*sw,sy+(1-top)*sh,w*sw,h*sh,left*width,-top*height,w*width,h*height);
      softCtx.restore();
    }
    for(let j=0;j<spriteRows.length-1;j++) for(let i=0;i<spriteCols.length-1;i++){
      const x0=spriteCols[i],x1=spriteCols[i+1],y0=spriteRows[j],y1=spriteRows[j+1],w=x1-x0,h=y1-y0;
      const bl=points[j][i],br=points[j][i+1],tl=points[j+1][i],tr=points[j+1][i+1];
      triangle(bl,br,tl,w*width,-h*height,x0*width,-y0*height,x0,y1,w,h,[bl,br,tl]);
      triangle(tr,tl,br,-w*width,h*height,x1*width,-y1*height,x0,y1,w,h,[tr,tl,br]);
    }
    return true;
  }

  function pulse(kind, target, color) {
    const x=target.x,z=target.z;
    pulses.push({kind,x,z,color:color||interactionColors[kind]||'#e6f5cf',at:elapsed,life:kind==='chest'||kind==='portal'?.87:.61});
    soundAt(kind,target);
  }

  function cast(cls, skill, target, rot) {
    const kind = skill === 'dash' ? 'dash' : 'cast';
    soundAt(kind,target,{cls,skill});
    const color = cls==='mage' ? mageColors[skill]||colors.mage : colors[cls];
    casts.push({cls,skill,x:target.x,z:target.z,rot,color,at:elapsed,life:skill==='r'?.82:.42});
  }

  function gather(r) {
    resourceFx.set(r,{at:elapsed,life:r.type==='chest'?.72:.39});
    pulse(r.type,r);
  }

  function takeDrop(d) {
    pulse('loot',d,d.item ? rarity[d.item.q]?.color : '#e99882');
  }

  function dropY(d) {
    if (!dropsSeen.has(d)) dropsSeen.set(d,elapsed);
    const t=clamp((elapsed-dropsSeen.get(d))/.5,0,1);
    return .15+Math.sin(Math.PI*t)*.48 + Math.sin(elapsed*3.5+d.x)*.05;
  }

  function down(m) {
    if (m.training || defeated.some(e=>e.actor.id===m.id)) return;
    defeated.push({actor:{...m,wind:0,rot:m.rot||0},at:elapsed,life:.63});
    soundAt('monsterDown',m,{type:m.type,boss:isBoss(m)});
  }

  function drawAftermath() {
    const winter=globalThis.arteInvernal;
    for (const [r,e] of resourceFx) winter?.resource(r,clamp(age(e)/e.life,0,1));
    for (const e of defeated) winter?.vanish(e.actor,clamp(age(e)/e.life,0,1));
  }

  function petPose(hit) {
    const state=tracks.get('pet');
    const stride=Math.sin(state?.phase||0)*(state?.strength||0);
    return Math.abs(stride)>.07||hit>0?[stride*.09,stride*.1,hit*.32,stride*.032]:null;
  }

  function interaction(kind, target) {
    const e=pulses.find(p=>p.kind===kind&&p.x===target.x&&p.z===target.z);
    return e ? Math.sin(clamp(age(e)/e.life,0,1)*Math.PI) : 0;
  }

  function nearby() {
    const loot = nearestDrop();
    if (loot) return [loot,loot.item ? rarity[loot.item.q]?.color : '#f1a48a',.55];
    const npc=nearbyNPC(), node=nearbyResource(), w=world[zone];
    if (npc) return [npc,interactionColors.npc,.59];
    if (node) return [node,interactionColors[node.type],.57];
    if (dist(player,w.portal)<3) return [w.portal,interactionColors.portal,1.34];
    if (w.camp&&dist(player,w.camp)<3.5) return [w.camp,interactionColors.rest,1.12];
    return null;
  }

  function worldLights() {
    const w=world[zone], portal=w.portal;
    const p=project(portal.x,1.19,portal.z);
    if (p.x>-100&&p.x<innerWidth+100&&p.y>-100&&p.y<innerHeight+100) {
      ctx.save();
      ctx.globalCompositeOperation='screen';
      for(let i=0;i<13;i++){
        const f=(elapsed*.88+i/13)%1, a=i*2.399+elapsed*3.1, radius=(1-f)*scale*.47;
        ctx.globalAlpha=Math.sin(f*Math.PI)*.64;
        ctx.fillStyle=i%4?'#63d7c5':'#d6fff6';
        ctx.beginPath();
        ctx.ellipse(p.x+Math.cos(a)*radius,p.y+Math.sin(a)*radius*1.29,1.1+f,1.4+f,0,0,TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    if (globalThis.valeSettings?.value('sceneryParticles')===false) return;
    const lights=globalThis.arteInvernal?.lights(w)||[];
    for(const t of w.camp ? [...lights,{...w.camp,y:.35}] : lights){
      const v=project(t.x,t.y,t.z);
      if(v.x<-45||v.y<-45||v.x>innerWidth+45||v.y>innerHeight+45) continue;
      ctx.save();
      ctx.globalCompositeOperation='screen';
      for(let i=0;i<5;i++){
        const n=(elapsed*(.55+.013*i)+i*.223)%1;
        ctx.globalAlpha=Math.sin(n*Math.PI)*(.34+i*.053);
        ctx.fillStyle=i%2?'#f29045':'#ffe2a1';
        ctx.beginPath();
        ctx.ellipse(v.x+Math.sin(elapsed*2+i)*n*9,v.y-n*scale*.44,.65+i*.19,1.3+i*.28,-.27,0,TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function overlay() {
    worldLights();
    ctx.save();
    for(const e of steps){
      const t=clamp(age(e)/e.life,0,1),p=project(e.x,.015,e.z);
      const size=scale*.085;
      if(e.surface==='snow'){
        ctx.fillStyle='#344e63';
        ctx.globalAlpha=(1-t)*.24;
        ctx.beginPath();
        ctx.ellipse(p.x,p.y,size*.72,size*.36,0,0,TAU);
        ctx.fill();
      }
      if(t<.55){
        ctx.fillStyle=e.surface==='snow'?'#d9eeff':'#baa68d';
        ctx.globalAlpha=(.55-t)*.58;
        for(let i=0;i<3;i++){
          ctx.beginPath();
          ctx.ellipse(p.x+Math.sin(i*2.4)*t*18,p.y-t*(4+i*6),size*(.28+i*.09),size*.22,0,0,TAU);
          ctx.fill();
        }
      }
    }
    ctx.restore();
    if (started&&!paused&&!dead&&globalThis.valeSettings?.value('interactionHints')!==false) {
      const focused=nearby();
      if(focused){
        const [a,col,r]=focused;
        ellipseRing(a.x,a.z,r*(1+Math.sin(elapsed*5)*.09),col,2,.6+Math.sin(elapsed*5)*.17);
      }
    }
    for(const e of pulses){
      const t=clamp(age(e)/e.life,0,1), opacity=(1-t)**1.4;
      ellipseRing(e.x,e.z,.32+t*(e.kind==='portal'?2.5:1.25),e.color,1.8,opacity*.94);
      for(let i=0;i<9;i++){
        const a=i*2.399,r=.20+t*(.46+i%3*.19);
        const x=e.kind==='loot'?lerp(e.x,player.x,t*t):e.x,z=e.kind==='loot'?lerp(e.z,player.z,t*t):e.z;
        const p=project(x+Math.sin(a)*r*(1-t*.58),.22+Math.sin(t*Math.PI)*(.45+i*.09),z+Math.cos(a)*r*(1-t*.58));
        ctx.save();
        ctx.globalAlpha=opacity;
        ctx.fillStyle=e.color;
        ctx.translate(p.x,p.y);
        ctx.rotate(t*3+i);
        ctx.fillRect(-1.35,-1.35,2.7,2.7);
        ctx.restore();
      }
    }
    for(const e of casts){
      const t=clamp(age(e)/e.life,0,1), a=(1-t)**1.7;
      const melee=e.cls==='warrior'||e.cls==='rogue';
      if(e.skill==='dash'){
        worldArc(e.x,e.z,.45+t*1.5,e.rot+Math.PI,.9,e.color,3,a*.7);
      }else if(melee){
        const size=e.skill==='r'?2.65:e.skill==='q'?1.8:1.09;
        const rot=e.rot+(t-.35)*(e.cls==='rogue'?-1:1)*1.5;
        worldArc(e.x,e.z,size*(.66+t*.48),rot,e.skill==='r'?2.95:1.05,e.color,2.5,a*.82);
        worldArc(e.x,e.z,size*(.43+t*.46),rot-.32,.62,'#fff5d6',2,a*.86);
      }else{
        const origin=project(e.x,.82,e.z);
        const radius=scale*(.15+t*(e.skill==='r'?.71:.39));
        ctx.save();
        ctx.strokeStyle=e.color;
        ctx.globalAlpha=a*.8;
        ctx.translate(origin.x,origin.y);
        ctx.rotate(t*2.8);
        ctx.lineWidth=1.6;
        ctx.beginPath();
        for(let i=0;i<8;i++){
          const d=i*TAU/8;
          ctx.moveTo(Math.cos(d)*radius*.72,Math.sin(d)*radius*.72);
          ctx.lineTo(Math.cos(d)*radius,Math.sin(d)*radius);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
    for(const m of monsters){
      if(m.dead||!(m.stun>0)) continue;
      const top=globalThis.arteInvernal?.monsterLabel(m)??types[m.type].size*1.3;
      const p=project(m.x,top+.45,m.z);
      if(p.x<-50||p.y<-50||p.x>innerWidth+50||p.y>innerHeight+50) continue;
      for(let i=0;i<3;i++){
        const a=elapsed*8+i*TAU/3;
        ctx.save();
        ctx.fillStyle='#ffe095';
        ctx.translate(p.x+Math.cos(a)*18,p.y+Math.sin(a)*5);
        ctx.rotate(a*.75);
        ctx.fillRect(-2,-2,4,4);
        ctx.restore();
      }
    }
  }

  const oldOverlay=renderOverlay;
  renderOverlay=function(){oldOverlay();overlay()};
  globalThis.valeMotion = {tick,reset,actorPose,monsterPose,canvasPose,cast,pulse,gather,takeDrop,dropY,down,drawAftermath,petPose,interaction};
})();
