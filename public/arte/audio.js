(() => {
  const scores = {
    menu: {bpm: 70, chords: [[50,57,60,65],[46,53,57,62],[53,60,64,69],[48,55,58,64]], motif: [[0,69,2],[2.5,72,1],[4,74,2],[7,69,1],[8,67,2],[11,65,1.5],[13,62,2.8]]},
    village: {bpm: 82, chords: [[50,57,62,65],[46,53,57,62],[53,60,65,69],[48,55,60,64]], motif: [[0,74,1],[1.5,77,.65],[2.5,76,.5],[3,74,.9],[4,72,1.4],[6,69,1],[8,72,.75],[9,74,.8],[10,77,1.25],[12,76,1.5],[14,72,.65],[15,69,.85]]},
    field: {bpm: 73, chords: [[45,52,57,60],[41,48,53,57],[48,55,60,64],[43,50,55,57]], motif: [[0,64,1.6],[2,67,.8],[3.25,69,1],[5,72,1.4],[7,69,.8],[8,67,1.7],[10.5,64,1],[12,62,.9],[14,60,1.8]]},
    dungeon: {bpm: 61, chords: [[38,45,50,53],[39,46,51,55],[34,41,46,50],[36,43,48,51]], motif: [[1,62,1.5],[3,65,.8],[5,63,1.9],[8,58,2],[10.5,60,.7],[13,63,1.4],[15,60,.8]]},
    combat: {bpm: 110, chords: [[38,45,50,53],[38,45,50,55],[34,41,46,53],[36,43,48,55]], motif: [[0,62,.65],[1,65,.65],[2,69,1.7],[4,67,.9],[5.5,65,.7],[6.5,62,1.4],[8,65,.6],[9,67,.6],[10,70,1.6],[12,67,1.35],[14,65,.6],[15,62,.75]]},
  };
  const attacks = {
    warrior: [
      [[520,170,.16,.21,'bandpass',1.2,0],[1960,630,.17,.042,'triangle',.052]],
      [[1550,320,.34,.24,'bandpass',.7,0],[420,112,.27,.068,'triangle',.13],[1170,460,.19,.034,'sine',.15]],
      [[560,160,.29,.26,'bandpass',.64,0],[100,45,.28,.16,'sine',.16]],
      [[420,80,.63,.32,'bandpass',.66,0],[93,38,.72,.13,'triangle',.14],[330,460,.3,.05,'triangle',.22],[680,400,.35,.035,'sine',.31]],
    ],
    mage: [
      [[430,835,.25,.071,'triangle',0],[2700,860,.21,.11,'bandpass',2,.07],[880,520,.22,.032,'sine',.1]],
      [[800,410,.53,.26,'lowpass',.75,0],[210,54,.39,.12,'triangle',.2],[480,180,.3,.048,'sine',.31]],
      [[1750,4500,.43,.15,'bandpass',4,0],[660,1050,.34,.072,'sine',0],[1135,810,.48,.061,'triangle',.14],[1730,1370,.49,.036,'sine',.2]],
      [[1300,230,.71,.28,'lowpass',.7,.12],[136,38,.85,.14,'triangle',.22],[340,68,.31,.07,'sine',.38],[1130,150,.49,.16,'bandpass',1.1,.39]],
    ],
    archer: [
      [[2520,1120,.1,.14,'bandpass',4,0],[370,205,.12,.12,'triangle',.025],[5200,1050,.18,.085,'bandpass',2,.055]],
      [[465,198,.11,.09,'triangle',0],[597,268,.11,.076,'triangle',.073],[582,219,.12,.072,'triangle',.146],[4400,1230,.31,.15,'bandpass',2.1,.04]],
      [[2700,470,.22,.23,'bandpass',3,0],[388,175,.15,.1,'triangle',.08],[6190,1800,.24,.12,'bandpass',1.6,.12]],
      [[560,930,.3,.064,'triangle',0],[4800,850,.44,.20,'bandpass',1.25,.15],[2520,630,.28,.16,'bandpass',2,.38],[1400,360,.31,.13,'bandpass',1.6,.6]],
    ],
    rogue: [
      [[2550,570,.125,.19,'bandpass',1.9,0],[960,390,.10,.045,'triangle',.04]],
      [[2600,615,.17,.19,'bandpass',2,0],[3600,830,.18,.21,'bandpass',1.8,.12],[1130,510,.16,.045,'triangle',.13]],
      [[810,225,.25,.23,'bandpass',1.2,0],[182,56,.28,.105,'triangle',.04],[1560,620,.18,.084,'bandpass',2,.15]],
      [[2500,340,.26,.21,'bandpass',1.4,0],[3300,540,.27,.19,'bandpass',2,.15],[2850,470,.26,.19,'bandpass',1.5,.31],[1960,315,.31,.25,'bandpass',1.3,.46]],
    ],
  };
  const creature = {
    slime: [188,78,680,225], wolf: [94,59,530,315], toad: [125,65,310,175],
    wood: [202,78,1300,310], stone: [76,38,680,150], beast: [106,49,620,205],
    wing: [284,110,2300,460], spirit: [364,143,1850,470], ember: [163,48,1730,390],
  };
  const voices = {
    green:'slime', blue:'slime', pink:'slime', purple:'slime', toxic:'slime', crystalKing:'slime',
    wolf:'wolf', fenrir:'wolf', frog:'toad', frogKing:'toad', mush:'wood', plant:'wood', emberKing:'ember',
    iceGolem:'stone', sandGolem:'stone', titan:'stone', sentinel:'stone', dummy:'wood',
    dragon:'wing', owl:'wing', ignarius:'ember', fire:'ember', magma:'ember',
    astral:'spirit', nightshade:'spirit', celestial:'spirit', mummy:'spirit',
  };
  const cues = {
    ui: [[850,520,.053,.068,'sine',0]],
    loot: [[2240,980,.105,.09,'bandpass',2.5,0],[587,590,.16,.073,'triangle',0],[880,874,.23,.059,'sine',.065]],
    equip: [[1420,650,.12,.13,'bandpass',2.5,0],[505,334,.18,.068,'triangle',.06]],
    ore: [[2140,680,.15,.19,'bandpass',1.6,0],[780,440,.31,.072,'triangle',.045]],
    herb: [[2390,720,.20,.20,'bandpass',1,0],[550,659,.16,.036,'sine',.07]],
    chest: [[870,310,.28,.20,'bandpass',.78,0],[202,86,.26,.088,'triangle',.16],[659,782,.31,.067,'sine',.24],[988,988,.42,.044,'sine',.34]],
    npc: [[270,330,.16,.075,'triangle',0],[494,420,.22,.034,'sine',.08]],
    rest: [[292,294,.56,.065,'sine',0],[440,442,.57,.053,'triangle',.1],[587,589,.66,.041,'sine',.24]],
    portal: [[195,398,.45,.057,'triangle',0],[392,784,.6,.049,'sine',.08],[1510,910,.52,.14,'bandpass',2.8,.10]],
    potion: [[635,216,.32,.095,'lowpass',2,0],[295,167,.12,.082,'sine',.08],[554,725,.36,.054,'sine',.2]],
    dash: [[760,160,.24,.25,'bandpass',1.3,0],[105,50,.17,.085,'sine',.02]],
    hurt: [[116,50,.26,.13,'triangle',0],[650,230,.16,.17,'bandpass',1.2,0]],
    hit: [[810,250,.10,.20,'bandpass',1.5,0],[113,53,.13,.095,'triangle',0]],
    critical: [[1750,390,.16,.23,'bandpass',1.4,0],[225,75,.19,.13,'triangle',0],[890,460,.21,.04,'triangle',.04]],
    level: [[392,393,.27,.067,'triangle',0],[523,525,.29,.064,'triangle',.115],[659,659,.43,.068,'triangle',.23],[784,780,.58,.042,'sine',.37]],
    defeat: [[208,125,.42,.062,'triangle',0],[147,74,.8,.069,'sine',.24]],
    pet: [[530,365,.13,.05,'triangle',0],[1260,470,.15,.09,'bandpass',2.7,.025]],
  };
  const steps = {
    snow: [1080,520,.105,.15], stone: [620,310,.087,.13],
    mud: [420,190,.115,.15], earth: [800,290,.098,.13],
  };
  let engine, mutePreference = false;
  let scene, nextBeat = 0, subdivision = 0, lastAmbient = 0;
  const limits = new Map();
  const note = n => 440 * 2 ** ((n - 69) / 12);
  const mixLevel = name => (globalThis.valeSettings.value(name)/100)**1.55;
  try { mutePreference = localStorage.getItem('valeSom') === 'mudo'; } catch {}

  function bus(c, value, target) {
    const gain = c.createGain();
    gain.gain.value = value;
    gain.connect(target);
    return gain;
  }

  function makeEngine(c) {
    const compressor = c.createDynamicsCompressor();
    compressor.threshold.value = -20;
    compressor.ratio.value = 5;
    compressor.connect(c.destination);
    const main = bus(c, sound ? .76*mixLevel('master') : 0, compressor);
    const musicMix = bus(c, .43*mixLevel('music'), main), music = bus(c, 1, musicMix);
    const fx = bus(c, .8*mixLevel('effects'), main), amb = bus(c, .8*mixLevel('ambient'), main);
    const ui = bus(c, .8*mixLevel('interface'), main);
    const echo = c.createDelay(.5);
    echo.delayTime.value = .27;
    const feedback = bus(c, .27, echo);
    const wet = bus(c, .21, musicMix);
    echo.connect(feedback);
    echo.connect(wet);
    music.connect(echo);

    const noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = noise.getChannelData(0);
    const random = seeded(49331);
    for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;

    const wind = c.createBufferSource();
    wind.buffer = noise;
    wind.loop = true;
    const windFilter = c.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 390;
    const windLevel = bus(c, .0001, amb);
    wind.connect(windFilter).connect(windLevel);
    wind.start();
    return {c, main, music, musicMix, fx, amb, ui, noise, windFilter, windLevel};
  }

  function unlock() {
    if (!engine) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      try { engine = makeEngine(new Audio()); } catch { return; }
    }
    if (engine.c.state === 'suspended') engine.c.resume().catch(() => {});
  }

  function shape(gain, time, length, volume, attack = .013) {
    const a = Math.min(attack, length * .45);
    gain.setValueAtTime(.0001, time);
    gain.exponentialRampToValueAtTime(Math.max(.0001, volume), time + a);
    gain.exponentialRampToValueAtTime(.0001, time + length);
  }

  function tone(out, t, a, b, length, volume, type = 'sine', onset = .013, detune = 0) {
    const {c} = engine;
    const voice = c.createOscillator(), env = c.createGain();
    voice.type = type;
    voice.detune.value = detune;
    voice.frequency.setValueAtTime(a, t);
    voice.frequency.exponentialRampToValueAtTime(b, t + length);
    shape(env.gain, t, length, volume, onset);
    voice.connect(env).connect(out);
    voice.start(t);
    voice.stop(t + length + .015);
  }

  function gust(out, t, a, b, length, volume, type = 'bandpass', q = 1.2) {
    const {c, noise} = engine;
    const voice = c.createBufferSource(), filter = c.createBiquadFilter(), env = c.createGain();
    voice.buffer = noise;
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(a, t);
    filter.frequency.exponentialRampToValueAtTime(b, t + length);
    shape(env.gain, t, length, volume, length * .11);
    voice.connect(filter).connect(env).connect(out);
    voice.start(t, Math.random() * .9);
    voice.stop(t + length + .015);
  }

  function spatial(data, duration, channel) {
    if (!data?.source || !Number.isFinite(data.source.x)) return {out: channel, volume: 1};
    const {source} = data;
    const dx = source.x - player.x, dz = source.z - player.z;
    const d = Math.hypot(dx, dz);
    const volume = d > 26 ? 0 : Math.max(0, 1 - d / 26) ** 1.65;
    if (!volume || !engine.c.createStereoPanner) return {out: channel, volume};
    const out = engine.c.createStereoPanner();
    out.pan.value = clamp(artX(dx, dz) / 9, -.88, .88);
    out.connect(channel);
    return {out, volume, dispose: () => setTimeout(() => out.disconnect(), (duration + .1) * 1000)};
  }

  function event(kind, data = {}) {
    const isInterface = kind === 'ui';
    if (!sound || !mixLevel('master') || !mixLevel(isInterface?'interface':'effects')) return;
    if (!engine) unlock();
    if (!engine || engine.c.state !== 'running') return;
    const t = engine.c.currentTime;
    const id = data.source?.id ?? data.type ?? '';
    const cooldown = kind === 'critical' || kind === 'hit' ? .045 : kind.startsWith('monster') ? .125 : .02;
    const key = kind === 'cast' ? [kind,id,data.cls,data.skill].join(':') : kind + id;
    if ((limits.get(key) ?? -1) > t) return;
    if (limits.size > 160) for (const [k, end] of limits) if (end < t) limits.delete(k);
    limits.set(key, t + cooldown);
    const spatialized = spatial(data, 1.4, isInterface ? engine.ui : engine.fx);
    const {out, volume} = spatialized;
    if (!volume) return;
    const scaleVolume = volume * (data.volume ?? 1);
    const variation = data.pitch ?? (.95 + Math.random() * .1);
    if (kind === 'step') {
      const [a,b,d,v] = steps[data.surface] || steps.earth;
      gust(out,t,a*variation,b*variation,d,v*scaleVolume,'bandpass',.95);
      tone(out,t,122*variation,53*variation,.10,.047*scaleVolume,'sine');
    } else if (kind.startsWith('monster')) {
      const family=voices[types[data.type]?.form||data.type];
      const [a,b,air,tail] = creature[family || 'beast'];
      const defeat = kind === 'monsterDown', tell = kind === 'monsterTell';
      const length = defeat ? .5 : tell ? .37 : .24;
      const pitch = (data.boss ? .78 : 1) * variation;
      const amount = scaleVolume * (data.boss ? 1.24 : .77);
      tone(out,t,a*pitch,(tell?a*1.38:b)*pitch,length,.13*amount,'triangle',tell?.08:.018);
      tone(out,t+.017,a*pitch*2.04,(defeat?b*.92:b*1.85)*pitch,length*.86,.054*amount,'sawtooth',.042);
      gust(out,t,air*pitch,tail*pitch,length+.11,(tell?.15:.26)*amount,'bandpass',1.75);
      if (family === 'slime') tone(out,t+.10,b*2.4,b*4.2,length*.52,.105*amount,'sine',.03);
    } else {
      const index = ['attack','q','e','r'].indexOf(data.skill);
      const layers = kind === 'cast' ? (attacks[data.cls] || attacks.warrior)[Math.max(0,index)] : cues[kind];
      for (const [a,b,length,level,type,x,y] of layers || []) {
        if (y !== undefined) gust(out,t+y,a*variation,b*variation,length,level*scaleVolume,type,x);
        else tone(out,t+x,a*variation,b*variation,length,level*scaleVolume,type);
      }
    }
    spatialized.dispose?.();
  }

  function instrument(midi, time, length, type, dynamics = 1) {
    const hz = note(midi), out = engine.music;
    if (type === 'lute') {
      tone(out,time,hz*1.002,hz,length,.13*dynamics,'triangle',.008);
      tone(out,time,hz*2,hz*2,length*.5,.055*dynamics,'sine',.007);
      tone(out,time,hz*3.01,hz*3.01,length*.24,.033*dynamics,'sine',.009);
      gust(out,time,1750,650,.063,.044*dynamics,'bandpass',1.5);
    } else if (type === 'bow') {
      tone(out,time,hz,hz,length,.076*dynamics,'triangle',length*.28,-4);
      tone(out,time,hz,hz,length,.062*dynamics,'sine',length*.34,5);
      tone(out,time,hz*2,hz*2,length*.9,.022*dynamics,'sine',length*.33);
    } else {
      tone(out,time,hz*.997,hz,length,.135*dynamics,'sine',.085);
      tone(out,time,hz*2,hz*2.001,length*.9,.026*dynamics,'triangle',.09);
      gust(out,time,1000+hz,700+hz,length*.8,.052*dynamics,'bandpass',2.3);
    }
  }

  function schedule(t) {
    const score = scores[scene], beat = 60 / score.bpm;
    const part = subdivision / 4, beatInBar = part % 4, bar = Math.floor(part / 4);
    const chord = score.chords[bar];
    if (beatInBar === 0) {
      for (const midi of [chord[0]-12,chord[1],chord[2],chord[3]]) instrument(midi,t,beat*4.3,'bow',.72);
    }
    if (subdivision % (scene === 'combat' ? 2 : 4) === 0) {
      const order = [0,2,1,3,1,2,0,3];
      instrument(chord[order[(subdivision / 2) % 8]],t,beat*(scene==='combat'?.45:.85),'lute',.73);
    }
    for (const [start,midi,dur] of score.motif) if (start === part) {
      instrument(midi,t,dur*beat,scene==='combat'?'bow':'flute',scene==='dungeon'?.63:.96);
    }
    if (scene === 'combat' && [0,1.5,2,3.5].includes(beatInBar)) {
      tone(engine.music,t,95,39,beat*.62,.21,'sine');
      gust(engine.music,t,720,230,.11,.13,'bandpass',.7);
    }
    if (scene === 'dungeon' && beatInBar === 2 && bar % 2 === 1) {
      tone(engine.music,t,377,358,1.7,.072,'sine',.04);
    }
    subdivision = (subdivision + 1) % 64;
    nextBeat += beat / 4;
  }

  function update() {
    if (!engine || engine.c.state !== 'running') return;
    const {c, amb, windFilter, windLevel} = engine, now = c.currentTime;
    if (now - lastAmbient < .075) return;
    lastAmbient = now;
    if (!sound||!mixLevel('master')) return;
    const threat = started && monsters.some(m=>!m.dead&&!m.training&&m.aggro&&dist(m,player)<(isBoss(m)?18:6));
    const desired = !started ? 'menu' : threat ? 'combat' : zone === 'village' ? 'village' : isDG(zone) ? 'dungeon' : 'field';
    if (!scene || nextBeat < now - .4 || desired !== scene && (subdivision % 16 === 0 || desired === 'combat')) {
      scene = desired;
      nextBeat = Math.max(now + .035, nextBeat > now + .2 ? 0 : nextBeat);
      subdivision = 0;
    }
    if (mixLevel('music')) while (nextBeat < now + .18) schedule(nextBeat);
    const camp = world[zone]?.camp;
    const byFire = started && camp && dist(camp,player)<8;
    windFilter.frequency.setTargetAtTime(desired === 'dungeon' ? 165 : ['ice','sky'].includes(zone) ? 565 : 345, now, .55);
    windLevel.gain.setTargetAtTime(started ? desired === 'dungeon' ? .074 : .115 : .055, now, .55);
    if (mixLevel('ambient')&&byFire&&Math.random()<.18) gust(amb,now,2160,650,.1,.078,'bandpass',1.4);
  }

  function applyMix() {
    if (!engine) return;
    const t=engine.c.currentTime;
    engine.main.gain.setTargetAtTime(sound ? .76*mixLevel('master') : 0,t,.04);
    engine.musicMix.gain.setTargetAtTime(.43*mixLevel('music'),t,.075);
    engine.fx.gain.setTargetAtTime(.8*mixLevel('effects'),t,.034);
    engine.amb.gain.setTargetAtTime(.8*mixLevel('ambient'),t,.075);
    engine.ui.gain.setTargetAtTime(.8*mixLevel('interface'),t,.034);
  }

  function preview(name) {
    if(!sound) return;
    unlock();
    applyMix();
    if (name==='effects') event('loot');
    else if (name==='interface') event('ui');
  }

  sound = !mutePreference;
  const soundBtn = $('soundBtn');
  function soundLabel() {
    soundBtn.textContent = sound ? 'Som ✓' : 'Som ×';
    soundBtn.setAttribute('aria-pressed', String(sound));
  }
  soundLabel();
  function setMuted(muted) {
    sound = !muted;
    try { localStorage.setItem('valeSom', sound ? 'ligado' : 'mudo'); } catch {}
    soundLabel();
    if (sound) unlock();
    applyMix();
    globalThis.valeSettings.refresh();
  }
  soundBtn.onclick = () => {
    setMuted(sound);
    if (sound) event('ui');
  };
  document.addEventListener('click', e => {
    const control = e.target.closest?.('button, .slot:not(.empty)');
    if (!sound || !control || control.disabled || control === soundBtn) return;
    unlock();
    event('ui');
  },true);
  window.addEventListener('pointerdown', () => { if(sound) unlock(); }, {passive:true});
  window.addEventListener('keydown', e => { if(sound&&!e.repeat) unlock(); }, {passive:true});

  globalThis.valeAudio = {event, update, applyMix, setMuted, preview};
})();
