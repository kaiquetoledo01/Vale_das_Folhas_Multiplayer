(() => {
  const sprites = new Map();
  const winterAreas = new Set(['village', 'forest', 'ice']);
  const layouts = new Map();
  const images = new Map();
  const foreground = [];
  const eightViews = Array.from({length: 8}, (_, i) => i);
  const heroViews = {
    warrior: [0, 3, 2, 1],
    mage: [0, 3, 2, 1],
    archer: eightViews,
    rogue: [0, 3, 2, 1],
  };
  const wolfViews = [4, 5, 6, 7, 0, 1, 2, 3];
  const guardViews = [1, 1, 7, 4, 5, 6, 3, 0];
  const enemies = {
    green: ['green', .85], blue: ['blue', .85], pink: ['pink', .85],
    purple: ['purple', .85], toxic: ['toxic', .91], magma: ['magma', .91],
    mush: ['mush', 1.14], badger: ['badger', 1.27], boss: ['boss', 1.21],
    crystalKing: ['crystalKing', 1.18], emberKing: ['emberKing', 1.37],
    frog: ['frog', .82], plant: ['plant', 1.16], wolf: ['wolf', .99, wolfViews],
    yeti: ['yeti', 1.36], iceGolem: ['iceGolem', 1.31], scorpion: ['scorpion', .91],
    mummy: ['mummy', 1.62], sandGolem: ['sandGolem', 1.33],
    dragon: ['dragon', 1.2], fire: ['fire', 1.47], astral: ['astral', .88],
    owl: ['owl', 1.14], sentinel: ['sentinel', 1.62], nightshade: ['nightshade', 1.38],
    frogKing: ['frogKing', 1.12], fenrir: ['fenrir', 1.21],
    titan: ['titan', 1.43, eightViews], scorpKing: ['scorpKing', 1.16],
    ignarius: ['ignarius', 1.37], celestial: ['celestial', 1.44], dummy: ['dummy', 1.52],
  };
  const gear = {armor: 'pelt', boots: 'boots', charm: 'amulet', helmet: 'hood', shield: 'shield'};
  const weapons = {warrior: 'sword', mage: 'staff', archer: 'bow', rogue: 'daggers'};
  const nodes = {ore: ['ore', .52], herb: ['herb', .42], chest: ['chest', .63]};
  function imageSource(data, name) {
    const encoded = atob(data[name]);
    const bytes = new Uint8Array(encoded.length);
    for (let i = 0; i < encoded.length; i++) bytes[i] = encoded.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], {type: 'image/webp'}));
  }

  function loadImage(url, name) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('Falha ao decodificar a arte: ' + name));
      im.src = url;
    });
  }

  async function loadAtlas(data, name, [width, height, frames]) {
    const im = await loadImage(imageSource(data, name), name);
    if (im.naturalWidth !== width || im.naturalHeight !== height) {
      throw new Error('Dimensões incorretas no atlas: ' + name);
    }
    const page = {im, width, height};
    if (!software) {
      page.tex = gl.createTexture();
      if (!page.tex) throw new Error('Falha ao criar a textura: ' + name);
      gl.bindTexture(gl.TEXTURE_2D, page.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (gl.getError() !== gl.NO_ERROR) throw new Error('Falha ao carregar a textura: ' + name);
    }
    images.set(name, page);
    for (const [key, rect] of Object.entries(frames)) {
      const [x, y, w, h] = rect;
      sprites.set(key, {page, rect, uv: [(x + .5) / width, (y + .5) / height, (w - 1) / width, (h - 1) / height]});
    }
  }

  let snow;
  const ready = key => sprites.get(key);

  async function prepareArt() {
    const startButtons = [$('soloBtn'), $('startBtn')];
    const status = document.createElement('p');
    status.id = 'estadoArte';
    status.className = 'small';
    status.setAttribute('role', 'status');
    status.textContent = 'Carregando personagens, cenários e itens…';
    $('onlineStatus').before(status);
    for (const button of startButtons) button.disabled = true;
    try {
      const source = $('invernoImagens');
      const data = JSON.parse(source.textContent);
      source.remove();
      document.documentElement.style.setProperty('--capa-inverno', 'url("' + imageSource(data, 'posto-nevado') + '")');
      await Promise.all(Object.entries(globalThis.invernoAtlas).map(([name, atlas]) => loadAtlas(data, name, atlas)));
      snow = await loadImage(imageSource(data, 'neve'), 'neve');
      artImages.inverno = snow;
    } catch (error) {
      console.error(error);
      status.dataset.erro = '';
      status.textContent = 'A arte da partida não carregou. Recarregue a página para tentar novamente.';
      return;
    }
    renderStartClasses();
    status.remove();
    for (const button of startButtons) button.disabled = false;
  }

  function direction(rot, views) {
    const i = Math.round((rot + ART_YAW) * views.length / TAU);
    return views[(i % views.length + views.length) % views.length];
  }

  function paint(sprite, x, y, z, size, {flip = 1, flash = 0, tilt = 0, sx = 1, sy = 1, opacity = 1, pose = null} = {}) {
    const screenHeight = size * .79;
    return billboard(sprite, x, y, z, screenHeight * sx * sprite.rect[2] / sprite.rect[3], screenHeight * sy, flip, flash, tilt, opacity, pose);
  }

  let clipId = 0;
  function icon(key, className = 'winter-item') {
    return spriteIcon(ready(key), className);
  }

  function spriteIcon(sprite, className = 'winter-item') {
    if (!sprite) return '';
    const {page, rect: [x, y, w, h]} = sprite;
    const clip = 'arte-recorte-' + ++clipId;
    return `<svg class="${className}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><clipPath id="${clip}"><rect width="${w}" height="${h}"/></clipPath></defs><image clip-path="url(#${clip})" href="${page.im.src}" x="${-x}" y="${-y}" width="${page.width}" height="${page.height}"/></svg>`;
  }

  function paintIcon(key, x, y, size) {
    const sprite = ready(key);
    if (!sprite) return false;
    const [sx, sy, sw, sh] = sprite.rect;
    const k = size / Math.max(sw, sh);
    ctx.drawImage(sprite.page.im, sx, sy, sw, sh, x + (size - sw * k) / 2, y + (size - sh * k) / 2, sw * k, sh * k);
    return true;
  }

  function itemKey(item) {
    return item.slot === 'weapon' ? weapons[player.cls] : gear[item.slot];
  }

  let useSprites = true;
  try { useSprites = localStorage.getItem('valeHeroArt') !== '3d'; } catch {}
  const toggle = $('visualBtn');
  function updateToggle() {
    toggle.textContent = useSprites ? 'Ver equipamento 3D' : 'Ver personagens ilustrados';
    toggle.setAttribute('aria-pressed', String(!useSprites));
  }
  const appearance = () => useSprites ? 'sprites' : '3d';
  function setAppearance(mode) {
    useSprites = mode !== '3d';
    try { localStorage.setItem('valeHeroArt', appearance()); } catch {}
    updateToggle();
    globalThis.valeSettings?.refresh();
  }
  toggle.style.display = '';
  toggle.onclick = () => setAppearance(useSprites ? '3d' : 'sprites');
  updateToggle();

  function hero(p) {
    if (!useSprites || !heroViews[p.cls]) return false;
    const sprite = ready(p.cls + direction(p.rot, heroViews[p.cls]));
    if (!sprite) return false;
    const motion = globalThis.valeMotion.actorPose(p);
    softShadow(p.x, p.z, .4, .31);
    paint(sprite, p.x+Math.sin(p.rot)*motion.reach, motion.y, p.z+Math.cos(p.rot)*motion.reach, 2.04, {
      tilt: motion.tilt, flash: motion.flash, sx: motion.width, sy: motion.height, pose: motion.pose,
    });
    if (p.dashTime > 0) draw(models.blueRing, p.x, .027, p.z, 0, .65, 1, .65, 0, .65);
    return true;
  }

  function creature(type, rot) {
    const spec = enemies[type] || enemies[types[type]?.form];
    if (!spec) return null;
    const [key, height, views] = spec;
    const sprite = ready(views ? key + direction(rot, views) : key);
    return sprite ? {sprite, height, flip: views || Math.sin(rot + ART_YAW) < 0 ? 1 : -1} : null;
  }

  function monsterLabel(m) {
    const a = creature(m.type, m.rot);
    return a ? a.height * types[m.type].size + .25 + (m.hitAnim || 0) * .2 : null;
  }

  function monster(m) {
    const a = creature(m.type, m.rot);
    if (!a) return false;
    const size = types[m.type].size, motion = globalThis.valeMotion.monsterPose(m);
    softShadow(m.x, m.z, size * .5, size * .43);
    paint(a.sprite, m.x+Math.sin(m.rot)*motion.reach, motion.y, m.z+Math.cos(m.rot)*motion.reach, a.height * size, {
      flip: m.training ? 1 : a.flip, flash: motion.flash,
      sx: motion.width, sy: motion.height, tilt: motion.tilt, pose: motion.pose,
    });
    if (m.elite || m.enraged) draw(models.ring, m.x, .035, m.z, 0, size * .55, 1, size * .55, 0, .65);
    if (m.block > 0) draw(models.greenRing, m.x, .035, m.z, 0, size * .65, 1, size * .65, 0, .75);
    return true;
  }

  function vanish(m,t) {
    const a = creature(m.type,m.rot);
    if (!a) return;
    paint(a.sprite,m.x,.012,m.z,a.height*types[m.type].size,{
      flip:a.flip, tilt:(a.flip===1?-.66:.66)*t, sx:1+.24*t, sy:1-.89*t, opacity:(1-t)**1.65,
    });
  }

  function companion(id, x, z, rot, y = .04, hit = 0) {
    const a = creature(petDefs[id]?.model, rot);
    if (!a) return false;
    softShadow(x, z, .22, .18);
    return paint(a.sprite, x, y+.025*Math.sin(clock*4.5+x), z, Math.min(.72, a.height * .56), {
      flip: a.flip, tilt: Math.sin(clock*4+x)*.044-hit*.58,
      sy: 1 + hit * .2, sx: 1 + Math.cos(clock*4+x)*.036,
      pose: x===pet.x&&z===pet.z ? globalThis.valeMotion.petPose(hit) : null,
    });
  }

  function npc(n) {
    const focus = Math.hypot(n.x - player.x, n.z - player.z) < 3.4;
    const rot = focus ? Math.atan2(player.x - n.x, player.z - n.z) : -.25;
    const sprite = ready(n.id === 'gate' ? 'guard' + direction(rot, guardViews) : n.id);
    if (!sprite) return false;
    softShadow(n.x, n.z, .38, .31);
    const wave = focus ? (1+Math.sin(clock*4+n.x))*.23 : 0;
    const greeting = Math.min(1,wave+globalThis.valeMotion.interaction('npc',n));
    return paint(sprite, n.x, Math.sin(clock * 2 + n.x) * .013, n.z, 1.85, {
      flip: n.id !== 'gate' && focus && Math.sin(rot + ART_YAW) > .5 ? -1 : 1,
      sy: 1+Math.sin(clock*2.1+n.x)*.022-greeting*.035,
      tilt:greeting*.035*Math.sign(player.x-n.x),
      pose:greeting>.1?[0,0,greeting*.034,greeting*.032*Math.sign(player.x-n.x)]:null,
    });
  }

  function resource(r, collected) {
    const [key, height] = nodes[r.type] || [];
    const sprite = ready(key);
    if (!sprite) return false;
    softShadow(r.x, r.z, .25, .2);
    const t = collected || 0;
    if (r.type==='chest'&&collected!==undefined) {
      const {page,rect:[x,y,w,h]}=sprite;
      const seam=Math.round(h*.43);
      const slice=(top,span)=>({
        page,rect:[x,y+top,w,span],
        uv:[(x+.5)/page.width,(y+top+.5)/page.height,(w-1)/page.width,(span-1)/page.height],
      });
      const open = Math.sin(Math.PI*Math.min(1,t*1.2))*.28;
      const opacity = 1-clamp((t-.52)/.48,0,1);
      paint(slice(seam,h-seam),r.x,.02,r.z,height*(h-seam)/h,{opacity});
      return paint(slice(0,seam),r.x,.02+height*(h-seam)/h+open,r.z,height*seam/h,{
        tilt:-open*.72, opacity, sy:1-open*.63,
      });
    }
    return paint(sprite, r.x, .02+Math.sin(t*Math.PI)*.29, r.z, height, {
      tilt: r.type==='herb'?Math.sin(clock*2.2+r.x)*.05+t*.34:t*.17,
      sx: 1+t*.09, sy: 1-.70*t, opacity:(1-t)**1.6,
    });
  }

  function road(x, z) {
    const mapSize=world[zone].scale||1;
    x/=mapSize; z/=mapSize;
    if (zone === 'village') {
      return Math.min(Math.abs(z) - 1.5, Math.abs(x) - 1.52, Math.abs(Math.abs(z) - 4) - .95, Math.hypot(x, z) - 3.15);
    }
    if (zone === 'forest') {
      return Math.min(Math.abs(z - (.20 * x - 1 + .45 * Math.sin(x * .32))) - 1.7,
        z < 3 ? Math.abs(x - (9 - .18 * z + .35 * Math.sin(z * .4))) - 1.55 : Infinity,
        Math.hypot(x + 17, z - 11) - 3.5);
    }
    return Math.abs(x - 2 * Math.sin(z * .13)) - 1.7;
  }

  function terrainColor() {
    const light = hex(zone === 'ice' ? '#c9dfeb' : '#b5c8dc');
    const dark = hex(zone === 'ice' ? '#8b9fae' : '#77888f');
    const route = hex(zone === 'ice' ? '#899eaa' : '#756b64');
    return (x, z) => {
      const scatter = Math.sin(x * 2.3 + z * .73) * Math.cos(z * 1.4 - x * .81) * .11;
      const drift = .6 + .15 * Math.sin(x * .42 + z * .58) + scatter;
      const path = clamp(.47 - road(x, z) * .65 + scatter * 2 + .15 * Math.sin(x * 1.06 + z * .59), 0, 1);
      return light.map((c, i) => lerp(lerp(dark[i], c, drift), route[i], path * .79));
    };
  }

  function surfaceImage(bx, bz, color) {
    const surface = document.createElement('canvas');
    const density = 9;
    surface.width = bx * 2 * density;
    surface.height = bz * 2 * density;
    const layer = surface.getContext('2d');
    const pixels = layer.createImageData(surface.width, surface.height);
    const grain = seeded(3287);
    for (let row = 0; row < surface.height; row++) {
      const z = (row + .5) / density - bz;
      for (let col = 0; col < surface.width; col++) {
        const x = (col + .5) / density - bx;
        const [r, g, b] = color(x, z);
        const blend = Math.sin(x * 4.3 + z * 6.2 + Math.cos(x * 2.1 - z * 3.4))
          * Math.sin(x * 10.3 - z * 6.2 + Math.cos(x * 4.2 + z * 4.3));
        const shade = 248 + blend * 8 + grain() * 13;
        const i = (row * surface.width + col) * 4;
        pixels.data[i] = r * shade;
        pixels.data[i + 1] = g * shade;
        pixels.data[i + 2] = b * shade;
        pixels.data[i + 3] = 255;
      }
    }
    layer.putImageData(pixels, 0, 0);
    return {surface, bx, bz};
  }

  function buildTerrain(w) {
    const m = new Mesh();
    const bx = w.bounds.x + 10, bz = w.bounds.z + 10, step = .82;
    const color = terrainColor();
    if (!ready('gateArch')) portal(m, w.portal.x, w.portal.z, false);
    if (software) {
      w.winterSurface = surfaceImage(bx, bz, color);
      return m.finish();
    }
    const sample = (x, z) => [x, 0, z, 0, 1, 0, ...color(x, z)];
    let row = [];
    for (let z = -bz; z <= bz + step; z += step) row.push(sample(-bx, z));
    for (let x = -bx; x < bx; x += step) {
      const next = row.map(v => sample(x + step, v[2]));
      for (let j = 0; j < row.length - 1; j++) {
        m.v.push(...row[j], ...row[j + 1], ...next[j], ...row[j + 1], ...next[j + 1], ...next[j]);
      }
      row = next;
    }
    return m.finish();
  }

  function buildLayout(w) {
    const objects = [], lamps = [];
    const add = (key, x, z, size, flip = 1) => objects.push({key, x, z, size, flip});
    const lantern = (x, z) => {
      add('lantern', x, z, 2.25);
      lamps.push({x, z, y: 1.37});
    };
    const brazier = (x, z) => {
      add('brazier', x, z, .96);
      lamps.push({x, z, y: .8});
    };
    const mapSize=w.scale||1;
    const addAt=(key,x,z,size)=>add(key,x*mapSize,z*mapSize,size);
    const lanternAt=(x,z)=>lantern(x*mapSize,z*mapSize);
    const random = seeded(zone === 'forest' ? 4105 : zone === 'ice' ? 8426 : 7218);
    const trees = ['pine', 'spruce', 'fir', 'bare', 'sapling'];
    for (const o of w.obs) {
      const variant = random();
      const x0=o.x/mapSize, z0=o.z/mapSize;
      const atX=value=>Math.abs(x0-value)<.001;
      if (zone === 'village' && o.r >= .75) {
        if (o.r > 1) {
          add(atX(-7) || atX(3) ? 'refuge' : 'stable', o.x, o.z, 4.07);
          lamps.push({x: o.x, z: o.z, y: 1.15});
        } else {
          add(atX(-7) ? 'cart' : atX(-2) ? 'logs' : atX(3) ? 'fenceCorner' : 'crates', o.x, o.z, atX(-7) ? 1.38 : 1.04);
        }
      } else if (zone === 'forest' && atX(-19) && Math.abs(z0-9)<.001) {
        add('stable', o.x, o.z, 3.38);
        lamps.push({x: o.x, z: o.z, y: .9});
      } else if (zone === 'forest' && atX(-15.5) && Math.abs(z0-9.8)<.001) {
        add('crates', o.x, o.z, .91);
      } else {
        const key = pickSeed(random, trees);
        const size = (zone === 'village' ? 3.95 : 4.25) * clamp(o.r * 2.1, .53, 1.25);
        add(key, o.x, o.z, size, variant < .5 ? 1 : -1);
        if (variant < .76) {
          add(variant < .21 ? 'stump' : variant < .43 ? 'brush' : 'rock', o.x - .65, o.z + .38, .45 + variant * .55);
        }
      }
    }
    if (zone === 'village') {
      for (const [x, z] of [[-10,-1.85],[10,-1.85],[-4.6,-2.1],[5.6,-2.1],[-5.25,2.2],[6,2.15],[0,5.2]]) lanternAt(x, z);
      for (const x of [-10.8,-7.8,-4.8,4.8,7.8,10.8]) {
        addAt(x === 4.8 ? 'fenceGate' : x > 0 ? 'fenceShort' : 'fence', x, -11, 1.03);
      }
      addAt('axeStump', -8.4, -5.55, .73);
      addAt('weaponRack', 1.72, -5.3, 1.36);
      addAt('barrels', 4.1, -5.8, .86);
      addAt('crate', 9.7, 5.6, .55);
      addAt('cart', -11.2, 5.7, 1.55);
      addAt('logs', -11.5, -6.8, 1.05);
      for (const x of [-12,-9,-6,-3,3,6,9,12]) {
        addAt(pickSeed(random, trees), x, -12.45 - random(), 3.2 + random() * 1.5);
      }
    } else if (zone === 'forest') {
      lanternAt(-16.1, 8.4);
      addAt('logs', -19.7, 10.8, .85);
      addAt('fenceShort', -20.3, 12.4, .87);
      add('campfire', w.camp.x, w.camp.z, .95);
    }
    add('gateArch', w.portal.x, w.portal.z, 2.52);
    for (const side of [-1, 1]) {
      brazier(w.portal.x + side * 2.1, w.portal.z - .2);
      if (zone !== 'village') lantern(w.portal.x + side * 2.4, w.portal.z - 2);
    }
    globalThis.valeMapas.rim(zone).forEach((p,i)=>{
      if(i%2!==0) return;
      const offset=1.75+random()*3.2;
      add(pickSeed(random,trees),p.x+p.dx*offset,p.z+p.dz*offset,2.8+random()*2.25);
    });
    for (let i = 0; i < (zone === 'village' ? 164 : 430); i++) {
      const x = (random() * 2 - 1) * (w.bounds.x - .25);
      const z = (random() * 2 - 1) * (w.bounds.z - .25);
      if (road(x, z) < .39 || dist({x, z}, w.portal) < 2.9 ||
          zone === 'village' && npcs.some(n => dist(n, {x, z}) < 2.1)) continue;
      add(pickSeed(random, ['brush', 'berries', 'rock', 'boulder', 'stump']), x, z, .18 + random() * .68, random() < .5 ? 1 : -1);
    }
    return {objects, lamps};
  }

  function hasScenery(id) {
    return winterAreas.has(id) && images.has('cenario');
  }

  function ground(w) {
    if (!hasScenery(zone)) return null;
    return w.winterMesh ||= buildTerrain(w);
  }

  function layout(w) {
    if (!layouts.has(zone)) layouts.set(zone, buildLayout(w));
    return layouts.get(zone);
  }

  function scenery(w) {
    foreground.length = 0;
    if (!hasScenery(zone)) return;
    const feet = project(player.x, 0, player.z);
    const head = project(player.x, 2, player.z);
    const depth = artZ(player.x, player.z);
    for (const {key, x, z, size, flip} of layout(w).objects) {
      const p = project(x, 0, z), radius = size * scale;
      if (p.x + radius < 0 || p.x - radius > innerWidth || p.y < -30 || p.y - radius > innerHeight) continue;
      const sprite = ready(key);
      if (!sprite) continue;
      const halfWidth = radius * .395 * sprite.rect[2] / sprite.rect[3];
      if (size > 2.3 && artZ(x, z) > depth && Math.abs(p.x - feet.x) < halfWidth + 5 &&
          p.y >= head.y && p.y - radius * .79 <= feet.y - 9) {
        foreground.push({sprite, x, z, size, flip});
      } else {
        paint(sprite, x, .012, z, size, {flip});
      }
    }
  }

  function paintForeground() {
    if (!foreground.length) return;
    if (!software) gl.depthMask(false);
    for (const {sprite, x, z, size, flip} of foreground) {
      paint(sprite, x, .012, z, size, {flip, opacity: .43});
    }
    if (!software) gl.depthMask(true);
  }

  function groundTexture(dx, dy) {
    if (!hasScenery(zone)) return false;
    const terrain = world[zone].winterSurface;
    if (!terrain) return false;
    const {surface, bx, bz} = terrain;
    softCtx.save();
    softCtx.transform(ART_COS * scale, -ART_SIN * scale * .613, ART_SIN * scale, ART_COS * scale * .613, dx, dy);
    softCtx.drawImage(surface, -bx, -bz, bx * 2, bz * 2);
    softCtx.restore();
    if (!snow?.naturalWidth) return true;
    const pat = softCtx.createPattern(snow, 'repeat');
    if (!pat) return true;
    const k = 8 * scale / snow.width;
    pat.setTransform(new DOMMatrix([k * ART_COS, -k * ART_SIN * .613, k * ART_SIN, k * ART_COS * .613, dx, dy]));
    softCtx.save();
    softCtx.globalCompositeOperation = 'soft-light';
    softCtx.globalAlpha = .52;
    softCtx.fillStyle = pat;
    softCtx.fillRect(0, 0, innerWidth, innerHeight);
    softCtx.restore();
    return true;
  }

  function flakes(c, width, height) {
    if (!hasScenery(zone)||globalThis.valeSettings?.value('sceneryParticles')===false) return;
    c.save();
    c.globalCompositeOperation = 'screen';
    for (let i = 0; i < Math.min(110, Math.ceil(width * height / 9800)); i++) {
      const layer = i % 3, drift = clock * (5 + layer * 6);
      const x = ((i * 121.73 + drift + Math.sin(clock * .8 + i) * 10) % width + width) % width;
      const y = (i * 53.91 + clock * (8 + 6 * layer)) % height;
      c.globalAlpha = .14 + layer * .09;
      c.fillStyle = '#dcecff';
      c.beginPath();
      c.ellipse(x, y, .65 + layer * .4, .66 + layer * .31, 0, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  let skillClass = '';
  const previousUI = updateUI;
  updateUI = function () {
    previousUI();
    if (!ready('potion') || skillClass === player.cls) return;
    skillClass = player.cls;
    for (const [id, key] of [['attack', weapons[player.cls]], ['potion', 'potion']]) {
      const svg = icon(key);
      if (svg) $('skill-' + id).querySelector('svg').outerHTML = svg;
    }
  };

  globalThis.arteInvernal = {
    appearance, setAppearance,
    hasScenery, ground, scenery, paintForeground, groundTexture, flakes,
    hasProp: key => hasScenery(zone) && !!ready(key),
    lights: w => hasScenery(zone) ? layout(w).lamps : w.artTorches || [],
    hero, npc, resource, monster, monsterLabel, companion, vanish,
    portrait: cls => icon(cls + '0', 'classPortrait'),
    petPortrait: id => spriteIcon(creature(petDefs[id]?.model, -ART_YAW)?.sprite),
    item: item => icon(itemKey(item)),
    drawDrop: (item, x, y, size) => paintIcon(item ? itemKey(item) : 'potion', x, y, size),
  };
  prepareArt();
})();
