(() => {
  const journeys=globalThis.valeMapas.journeys;
  const data=player.adventure;
  function dictionary(value){return value&&typeof value==='object'&&!Array.isArray(value)?value:{}}
  const journal=player.adventure={
    contracts:dictionary(data?.contracts), landmarks:dictionary(data?.landmarks),
    relics:dictionary(data?.relics), rewards:dictionary(data?.rewards), tracked:data?.tracked||null,
  };
  const contracts=new Map(), markers={}, colors={explore:'#a7e5df',trial:'#e5b870',passage:'#c9b4fa'};
  const serviceNames={alchemy:'Alquimista',smith:'Ferreiro'};
  const materialNames={ore:'minério',herb:'ervas'};
  let trial=null;

  for(const [area,details] of Object.entries(journeys)){
    const region=regions[area], base=30+region.min*9, xp=50+region.min*16;
    const size=world[area].scale;
    const points=details.marcos.map(([name,x,z],i)=>({
      id:area+':marco'+i,name,kind:'explore',...valeMapas.nearbyFree(world[area],x*size,z*size,.70),
    }));
    const [supplyName,material,quantity]=details.entrega;
    const [huntName,enemy,huntGoal]=details.caca;
    const [trialName,tx,tz,seconds,trialGoal]=details.prova;
    const entries=[
      {kind:'explore',name:details.inspecao,goal:points.length,
        text:'Investigue '+points.map(p=>p.name).join(' e ')+'.',gold:base,xp},
      {kind:'supply',name:supplyName,goal:quantity,material,npc:material==='ore'?'smith':'alchemy',
        text:'Colete '+quantity+' de '+materialNames[material]+' nesta região e entregue ao '+serviceNames[material==='ore'?'smith':'alchemy']+'.',
        gold:Math.round(base*1.3),xp:Math.round(xp*1.15)},
      {kind:'hunt',name:huntName,goal:huntGoal,enemy,repeat:true,
        text:'Derrote '+huntGoal+' de '+types[enemy].name+' nesta região. Contrato repetível.',
        gold:Math.round(base*1.15),xp:Math.round(xp*1.28)},
      {kind:'trial',name:trialName,goal:trialGoal,seconds,
        text:'Ative o sinal e derrote '+trialGoal+' criaturas da região em até '+seconds+' s.',
        gold:Math.round(base*1.6),xp:Math.round(xp*1.7)},
    ];
    for(const e of entries) {
      e.zone=area;
      e.id=area+':'+e.kind;
      contracts.set(e.id,e);
    }
    markers[area]=[...points,{
      ...valeMapas.nearbyFree(world[area],tx*size,tz*size,.88),
      id:area+':trial',name:trialName,kind:'trial',
    }];
  }
  for(const [id,d] of Object.entries(dgInfo)) {
    if(d.expedition&&player.clears[id]>0) journal.relics[id]=true;
  }

  const lootMarks=[
    {count:2,name:'Pingente das Primeiras Rotas',slot:'charm',tier:12,quality:'rare'},
    {count:4,name:'Escudo dos Arquivos Antigos',slot:'shield',tier:22,quality:'epic'},
    {count:6,name:'Arma da Alvorada do Eclipse',slot:'weapon',tier:33,quality:'legend'},
  ];
  const model=(kind)=>{
    const m=new Mesh(), gold=colors[kind];
    if(kind==='passage'){
      portal(m,0,0,true);
      artGem(m,0,2.68,0,.32,gold);
      disk(m,1.45,'#6c6084',24,1.4);
    }else{
      box(m,0,.13,0,.92,.26,.84,'#485562',.47);
      box(m,0,.36,0,.66,.22,.62,'#86909a',.47);
      tube(m,[0,.45,0],[0,kind==='trial'?1.36:1.04,0],.24,.14,'#647582',8);
      artBand(m,0,1,0,.24,.13,'#ae946a',9);
      artGem(m,0,kind==='trial'?1.45:1.15,0,.23,gold);
    }
    return m.finish();
  };
  const modelsByKind=Object.fromEntries(Object.keys(colors).map(kind=>[kind,model(kind)]));

  function active(e) {
    const record=journal.contracts[e.id];
    return record?.status==='active'?record:null;
  }

  function surveyed(e) {
    return markers[e.zone].filter(p=>p.kind==='explore'&&journal.landmarks[p.id]===true).length;
  }

  function score(e) {
    if(e.kind==='explore')return surveyed(e);
    if(e.kind==='trial'&&trial?.id===e.id) return trial.kills;
    return Math.min(e.goal,Math.max(0,Number(active(e)?.count)||0));
  }

  function canAccept(e){
    if(active(e)||journal.contracts[e.id]?.status==='claimed'&&!e.repeat)return false;
    return player.level>=regions[e.zone].min;
  }

  function accept(e) {
    if(!canAccept(e))return;
    journal.contracts[e.id]={status:'active',count:0,times:journal.contracts[e.id]?.times||0};
    journal.tracked=e.id;
    toast('Contrato aceito · '+e.name,'gold');
    playSound('ui');
    save();
    refreshService();
  }

  function claim(e,npc) {
    const record=active(e);
    if(!record||score(e)<e.goal) return;
    if(e.kind==='supply'){
      if(npc!==e.npc||player.materials[e.material]<e.goal) return;
      player.materials[e.material]-=e.goal;
    }
    record.status='claimed';
    record.times=(record.times||0)+1;
    player.gold+=e.gold;
    gainXp(e.xp);
    if(journal.tracked===e.id)journal.tracked=null;
    toast('Contrato concluído · +'+e.gold+' moedas','gold');
    playSound('loot');
    save();
    refreshService();
  }

  function recordGather(type,amount){
    const e=contracts.get(zone+':supply'), p=e&&active(e);
    if(p&&type===e.material&&p.count<e.goal){
      p.count=Math.min(e.goal,p.count+amount);
      if(p.count===e.goal) toast('Suprimentos prontos · procure '+serviceNames[e.npc],'gold');
    }
  }

  function recordKill(m){
    if(m.training)return;
    const e=contracts.get(zone+':hunt'), p=e&&active(e);
    if(p&&m.type===e.enemy&&p.count<e.goal){
      p.count++;
      if(p.count===e.goal)toast('Caçada encerrada · resgate no Diário','gold');
    }
    if(trial&&trial.zone===zone&&trial.until>clock){
      const challenge=contracts.get(trial.id), record=active(challenge);
      if(record&&++trial.kills>=challenge.goal){
        record.count=challenge.goal;
        trial=null;
        toast('Prova concluída · resgate no Diário','gold');
        playSound('level');
      }
    }
    const d=dgInfo[zone];
    if(d?.expedition&&m.type===d.boss&&!journal.relics[zone]){
      journal.relics[zone]=true;
      toast('Relíquia obtida · '+d.relic,'gold');
      playSound('level');
    }
    if(d?.boss===m.type&&world[zone].exit)toast('Uma passagem se abriu além do salão','gold');
  }

  function tick(){
    if(!trial)return;
    if(dead||zone!==trial.zone||clock>=trial.until){
      trial=null;
      if(!dead)toast('Prova interrompida. Você pode tentar de novo.','red');
    }
  }

  function atPassage(src){
    return 'Descer · '+dgInfo[src.to].name;
  }

  function sites() {
    const passage=world[zone].exit;
    if(passage) return [{...passage,kind:'passage',name:atPassage(passage)}];
    return markers[zone]||[];
  }

  function near() {
    return sites().map(p=>[p,dist(p,player)]).filter(([p,d])=>d<(p.kind==='passage'?2.65:1.85))
      .sort((a,b)=>a[1]-b[1])[0]?.[0];
  }

  function interact(){
    const target=near();
    if(!target)return false;
    if(target.kind==='passage'){
      changeZone(target.to);
    }else if(target.kind==='explore'){
      if(!journal.landmarks[target.id]){
        journal.landmarks[target.id]=true;
        const survey=contracts.get(zone+':explore');
        toast('Marco descoberto · '+target.name,'gold');
        if(active(survey)&&surveyed(survey)===survey.goal)toast('Inspeção concluída · resgate no Diário','gold');
        globalThis.valeMotion?.pulse('loot',target,colors.explore);
        save();
      } else toast(target.name+' · marco já registrado');
    }else {
      const e=contracts.get(target.id);
      const record=active(e);
      if(journal.contracts[e.id]?.status==='claimed'||record&&record.count>=e.goal){
        toast('Prova concluída · confira o Diário');return true;
      }
      if(!record){
        if(!canAccept(e)){toast('Nível insuficiente para esta prova.','red');return true;}
        accept(e);
      }
      if(trial?.id===e.id){toast('A prova já está em andamento.');return true;}
      trial={id:e.id,zone,kills:0,until:clock+e.seconds};
      journal.tracked=e.id;
      globalThis.valeMotion?.pulse('portal',target,colors.trial);
      toast('Prova iniciada · '+e.seconds+' segundos','gold');
      save();
    }
    return true;
  }

  function drawMarkers() {
    for(const p of sites()){
      const screen=project(p.x,0,p.z);
      if(screen.x<-115||screen.x>innerWidth+115||screen.y<-70||screen.y>innerHeight+100)continue;
      const flash=p.kind==='explore'&&journal.landmarks[p.id]===true?0:.12+Math.sin(clock*2.2+p.x)*.085;
      draw(modelsByKind[p.kind],p.x,0,p.z,0,1,1,1,flash);
    }
  }
  const originalOverlay=renderOverlay;
  renderOverlay=function(){
    originalOverlay();
    for(const p of sites()){
      const n=dist(player,p), t=p.kind==='passage';
      if(n>15)continue;
      const marked=p.kind==='explore'&&journal.landmarks[p.id]===true;
      const c=colors[p.kind];
      ellipseRing(p.x,p.z,(t?1.18:.49)+Math.sin(clock*3)*.043,c,2,marked?.38:.82);
      if(n<(t?8.5:5.8)){
        const pos=project(p.x,t?2.95:p.kind==='trial'?1.81:1.53,p.z);
        textAt(marked?'✓ '+p.name:p.name,pos.x,pos.y,c,11,750);
      }
    }
    const boss=monsters.find(m=>!m.dead&&types[m.type]?.tint);
    if(boss)ellipseRing(boss.x,boss.z,.82+Math.sin(clock*5)*.085,types[boss.type].tint,2,.64);
  };

  const originalMap=drawMap;
  drawMap=function(){
    originalMap();
    const w=world[zone],k=Math.min(452/(w.bounds.x*2),372/(w.bounds.z*2));
    for(const p of sites()){
      const x=240+p.x*k,y=200+p.z*k;
      mini.save();
      mini.translate(x,y);
      mini.rotate(Math.PI/4);
      mini.fillStyle=colors[p.kind];
      mini.strokeStyle='#242533';
      mini.lineWidth=2;
      mini.fillRect(-4,-4,8,8);
      mini.strokeRect(-4,-4,8,8);
      mini.restore();
    }
  };

  const tracker=document.createElement('div');
  tracker.id='contractTracker';
  tracker.hidden=true;
  tracker.innerHTML='<b></b><small></small>';
  $('objective').after(tracker);
  const originalUI=updateUI;
  updateUI=function(){
    originalUI();
    const d=dgInfo[zone];
    if(started&&d?.expedition){
      const label=$('objective');
      label.innerHTML=dgWave===1
        ? `<strong>${d.rooms[dgStage]}</strong><br>Defensores restantes: ${monsters.filter(m=>!m.dead).length}`
        : dgWave===2 ? '<strong>Guardião do segundo andar</strong><br>Observe os avisos de ataque.'
        : '<strong>Expedição concluída</strong><br>Confira a relíquia no Diário.';
    }
    const e=contracts.get(journal.tracked), show=!!(e&&active(e)&&started&&!dead);
    tracker.hidden=!show;
    if(show){
      tracker.firstChild.textContent=e.name;
      tracker.lastChild.textContent=trial?.id===e.id
        ? score(e)+'/'+e.goal+' · '+Math.max(0,Math.ceil(trial.until-clock))+' s'
        : score(e)+'/'+e.goal+(score(e)>=e.goal?(e.kind==='supply'?' · Entregar na vila':' · Pronto para resgatar'):'');
    }
    if(!started||dead||paused||nearestDrop()||nearbyNPC())return;
    const p=near();
    if(p){
      const prompt=$('prompt');
      prompt.style.display='block';
      prompt.textContent='F · '+(p.kind==='passage'?p.name:p.kind==='trial'?'Ativar prova':'Investigar '+p.name);
    }
  };

  function expeditionCard(id,d){
    const level='Nível recomendado '+d.level+'+';
    const foot=d.expedition ? `<p>${d.rooms.join(' · ')}<br>Relíquia: ${d.relic}</p>`
      : world[id].exit ? `<p>Passagem inferior: ${dgInfo[world[id].exit.to].name}</p>` : '';
    return card(d.name,`<p>${level} · ${types[d.boss].name}<br>Vitórias: ${player.clears[id]||0}</p>`+foot,
      btn('Entrar',()=>{closeV3('v4Modal');changeZone(id)}));
  }

  function contractCards(){
    return [...contracts.values()].reduce((html,e)=>{
      const p=active(e), record=journal.contracts[e.id];
      const status=p ? score(e)+' / '+e.goal
        : record?.status==='claimed' ? (e.repeat?'Concluído '+record.times+' vez(es)':'Concluído') : 'Nível '+regions[e.zone].min+'+';
      let actions='';
      if(p){
        if(e.kind!=='supply'&&score(e)>=e.goal)actions+=btn('Resgatar',()=>claim(e));
        if(journal.tracked!==e.id)actions+=' '+btn('Acompanhar',()=>{journal.tracked=e.id;save();refreshService()});
      }else if(canAccept(e))actions+=btn(record?.status==='claimed'?'Repetir':'Aceitar',()=>accept(e));
      return html+card(e.name,`<small>${regions[e.zone].name} · ${status}</small><p>${e.text}</p><small>${e.gold} ◆ · ${e.xp} EXP</small>`,actions);
    },'');
  }

  function supplierCards(npc){
    let html='';
    for(const e of contracts.values()){
      if(e.npc!==npc||!active(e)||score(e)<e.goal)continue;
      const ready=player.materials[e.material]>=e.goal;
      html+=card(e.name,`<p>Entrega de ${e.goal} de ${materialNames[e.material]}. Disponível: ${player.materials[e.material]}.</p>`,
        btn(ready?'Entregar materiais':'Materiais insuficientes',()=>claim(e,npc),ready));
    }
    return html;
  }

  function relicCards(){
    const floors=Object.entries(dgInfo).filter(([,d])=>d.expedition);
    const count=floors.filter(([id])=>journal.relics[id]===true).length;
    let html='';
    for(const [id,d] of floors){
      html+=card(d.relic,`<p>${d.name}</p><small>${journal.relics[id]===true?'Na coleção':'A descobrir'}</small>`);
    }
    for(const prize of lootMarks){
      const enough=count>=prize.count, collected=journal.rewards[prize.count]===true;
      html+=card(prize.name,`<p>${count}/${prize.count} relíquias · ${rarity[prize.quality].label}</p>`,
        btn(collected?'Resgatado':enough?'Resgatar equipamento':'Bloqueado',()=>{
          if(journal.rewards[prize.count]||count<prize.count)return;
          if(player.bag.length>=BAG_CAPACITY){toast('Libere espaço na mochila para resgatar.','red');return;}
          const item=makeItem(prize.slot,prize.tier,prize.quality);
          item.name=prize.name;
          player.bag.push(item);
          journal.rewards[prize.count]=true;
          save();
          toast(prize.name+' adicionado à mochila','gold');
          playSound('loot');
          refreshService();
        },enough&&!collected));
    }
    return html;
  }

  globalThis.valeJornadas={tick,interact,recordGather,recordKill,drawMarkers,near,expeditionCard,contractCards,supplierCards,relicCards};
})();
