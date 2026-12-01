(() => {
  const source = $('valeAventuraDados');
  const data = JSON.parse(source.textContent);
  source.remove();
  const borderCache = new Map(), fieldMeshes = new Map();
  const fieldColors = {
    village: ['#8099b0','#778fa6','#6b819a','#354960'],
    forest: ['#8199ad','#718ba2','#668198','#354b61'],
    ice: ['#98b7cc','#8aaac2','#779ab8','#45677d'],
    swamp: ['#32463c','#304d53','#355965','#283f4c'],
    desert: ['#a68961','#ad926a','#9e8563','#62574c'],
    volcano: ['#5d4046','#513943','#3c2d38','#271f2b'],
    sky: ['#82849e','#8295b0','#a5bad0','#637e9d'],
  };

  function distance(w, x, z) {
    const size=w.scale||1;
    x/=size; z/=size;
    const [corner,rough,phase,bend] = w.edge;
    const dx = Math.abs(x - bend*Math.sin(z*.17+phase)) - w.bounds.x/size + corner;
    const dz = Math.abs(z) - w.bounds.z/size + corner;
    return size*(Math.hypot(Math.max(dx,0),Math.max(dz,0))+Math.min(Math.max(dx,dz),0)-corner
      +rough*Math.sin(x*.28+phase)*Math.cos(z*.24-phase));
  }

  function isFree(w,x,z,r=.5) {
    return distance(w,x,z)<-r && !w.obs.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+r);
  }

  function nearbyFree(w,x,z,r=.52) {
    if (isFree(w,x,z,r)) return {x,z};
    for (let radial=1;radial<=22;radial++) for(let dir=0;dir<24;dir++) {
      const a=dir*TAU/24, px=x+Math.cos(a)*radial*.45,pz=z+Math.sin(a)*radial*.45;
      if (isFree(w,px,pz,r)) return {x:px,z:pz};
    }
    return {...w.spawn};
  }

  Object.assign(types,data.types);
  Object.assign(dgInfo,data.dungeons);
  Object.assign(artPalette,{
    roothall:['#777c67','#334035','#a79f7c','#bda361'],
    sporehall:['#846557','#412f30','#af896d','#d09f7b'],
  });
  artImages.roothall=artImages.hall;
  artImages.sporehall=artImages.boghall;
  for (const [id,w] of Object.entries(data.maps)) {
    if (!world[id]) {
      const floor=dgInfo[id];
      artThemes[id]=floor.theme;
      world[id]={mesh:new Mesh().finish(),bg:artPalette[floor.theme][1],color:artPalette[floor.theme][0]};
      bossKinds.push(floor.boss);
    }
    Object.assign(world[id],w);
  }
  for(const n of npcs) {
    n.x*=world.village.scale;
    n.z*=world.village.scale;
  }

  freePoint = (x,z,r=.5) => isFree(world[zone],x,z,r);
  move = (obj,dx,dz,r=.32) => {
    if (freePoint(obj.x+dx,obj.z,r)) obj.x+=dx;
    if (freePoint(obj.x,obj.z+dz,r)) obj.z+=dz;
  };
  const previousRandom = randomPoint;
  randomPoint = (x,z,min,max) => {
    const p=previousRandom(x,z,min,max);
    return freePoint(p.x,p.z) ? p : nearbyFree(world[zone],p.x,p.z);
  };

  function rim(id) {
    if (borderCache.has(id)) return borderCache.get(id);
    const w=world[id], points=[];
    for(let i=0;i<88;i++) {
      const a=i*TAU/88,dirX=Math.cos(a),dirZ=Math.sin(a);
      let lo=0,hi=Math.hypot(w.bounds.x,w.bounds.z)+5;
      for(let j=0;j<16;j++) {
        const r=(lo+hi)/2;
        if(distance(w,r*dirX,r*dirZ)<0) lo=r;
        else hi=r;
      }
      points.push({x:lo*dirX,z:lo*dirZ,dx:dirX,dz:dirZ});
    }
    borderCache.set(id,points);
    return points;
  }

  function vertex(p,space,h) {
    return [p.x+p.dx*space,h,p.z+p.dz*space];
  }

  function buildFields(id) {
    const m=new Mesh(), points=rim(id), random=seeded(73442+id.length*553+id.charCodeAt(0));
    const ridged=['forest','ice','village','volcano','desert'].includes(id);
    const winter=['forest','ice','village'].includes(id);
    for(let i=0;i<points.length;i++){
      const a=points[i];
      if(i%2!==0) continue;
      const [x,,z]=vertex(a,1.1+random()*2.6,0);
      if (id==='swamp') {
        for(let j=0;j<3;j++){
          const ox=x+(random()-.5)*1.2,oz=z+(random()-.5)*1.2;
          tube(m,[ox,.05,oz],[ox+.1,.48+random()*.66,oz],.033,.008,'#677a4b',5);
          leaf(m,ox,.1,oz,.18,.44,'#475e45',random()*TAU,.44);
        }
      } else if (id==='sky') {
        ell(m,x,.18,z,.92,.25,.67,'#939ab8',7,4,i*.28);
        if(i%6===0) crystal(m,x,z,.88+random()*1.4,'#91a4df');
      } else {
        const snowy=id==='ice'||id==='forest'||id==='village';
        const size=.38+random()*(winter?.74:1.12);
        stone(m,x,z,size,snowy?'#7e95a9':id==='volcano'?'#483640':'#ab8d68');
        if(i%6===0&&id==='volcano') crystal(m,x+1,z, .42+random()*1.42,'#e4835d');
        if(i%5===0&&snowy) ell(m,x,.4*size,z,.4*size,.07*size,.32*size,'#c2d4e1',7,3);
      }
      if(i%4===0&&ridged) {
        const [ox,,oz]=vertex(a,8+random()*6,0);
        const size=1.2+random()*2.5;
        ell(m,ox,size*.33,oz,size,size*.49,size*.77,id==='volcano'?'#402d39':id==='desert'?'#ac916c':'#7d94ac',8,5,i*.47);
        if(winter)ell(m,ox,size*.69,oz,size*.56,size*.17,size*.48,'#a1b7ca',8,4,i*.47);
      }
    }
    return m.finish();
  }

  function surfaceFor(id){
    const w=world[id], bx=w.bounds.x+34, bz=w.bounds.z+34, colors=fieldColors[id].map(hex);
    const surface=document.createElement('canvas');
    const density=7;
    surface.width=bx*2*density;
    surface.height=bz*2*density;
    const c=surface.getContext('2d'), image=c.createImageData(surface.width,surface.height), pixels=image.data;
    const random=seeded(id.charCodeAt(0)*13+7391);
    const smooth=(a,b,n)=>{const t=clamp((n-a)/(b-a),0,1);return t*t*(3-2*t)};
    for(let row=0;row<surface.height;row++){
      const z=(row+.5)/density-bz;
      for(let col=0;col<surface.width;col++){
        const x=(col+.5)/density-bx, d=distance(w,x,z);
        if(d<-4.7)continue;
        const drift=Math.sin(x*.31+z*.12+Math.cos(z*.32))*.55+Math.cos(z*.27-x*.19)*.45;
        const alpha=smooth(-3.9+drift*.74,3.45+drift*.8,d);
        const position=clamp((d+drift*4.6)/8.8,0,2.999), band=Math.floor(position);
        const strata=smooth(0,1,position-band);
        const ripples=Math.sin(x*1.73-z*.94+Math.sin(x*.92+z*.53)*1.7)*Math.cos(z*1.12+x*.68);
        const shade=244+drift*18+ripples*(id==='swamp'?8:4)+random()*16;
        const flare=id==='volcano'&&d>3 ? smooth(.79,.97,drift)*smooth(3,6,d)*12 : 0;
        const t=(row*surface.width+col)*4;
        pixels[t]=lerp(colors[band][0],colors[band+1][0],strata)*shade+flare;
        pixels[t+1]=lerp(colors[band][1],colors[band+1][1],strata)*shade+flare*.31;
        pixels[t+2]=lerp(colors[band][2],colors[band+1][2],strata)*shade;
        pixels[t+3]=alpha*255;
      }
    }
    c.putImageData(image,0,0);
    if(software) return {surface,bx,bz};
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,surface);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const layer=new Mesh(), y=.029;
    layer.quad([-bx,y,-bz],[-bx,y,bz],[bx,y,bz],[bx,y,-bz],'#ffffff');
    return {texture,bx,bz,plane:layer.finish()};
  }

  function drawRim() {
    if(isDG(zone)) return;
    let cached=fieldMeshes.get(zone);
    if(!cached){
      if (fieldMeshes.size>=3) {
        const first=fieldMeshes.keys().next().value;
        const old=fieldMeshes.get(first);
        gl.deleteBuffer?.(old.mesh.b);
        if(old.plane) gl.deleteBuffer(old.plane.b);
        if(old.texture) gl.deleteTexture(old.texture);
        fieldMeshes.delete(first);
      }
      const mesh=buildFields(zone);
      cached={...surfaceFor(zone),mesh,triangles:software?softTriangles(mesh,0,0,0,0,1,1,1,0,1,false):null};
      fieldMeshes.set(zone,cached);
    }
    if(!software){
      gl.depthMask(false);
      draw(cached.plane);
      gl.depthMask(true);
      draw(cached.mesh);
      return;
    }
    const x=artX(cam.x,cam.z), y=cam.y*.79-artZ(cam.x,cam.z)*.613;
    const rx=innerWidth/(2*scale)+.4, ry=innerHeight/(2*scale)+.4;
    for(const t of cached.triangles) if(t.maxx>x-rx&&t.minx<x+rx&&t.maxy>y-ry&&t.miny<y+ry) softDynamic.push(t);
  }

  function hallFloor(m,id,color) {
    const outline=rim(id).map(p=>vertex(p,.83,0)), n=outline.length;
    for(let ring=0;ring<11;ring++){
      for(let i=0;i<n;i++){
        const a=outline[i],b=outline[(i+1)%n],part=ring/11,outer=(ring+1)/11;
        const p=[a[0]*part,0,a[2]*part],q=[b[0]*part,0,b[2]*part];
        const r=[a[0]*outer,0,a[2]*outer],s=[b[0]*outer,0,b[2]*outer];
        m.quad(p,q,s,r,color,1);
      }
    }
  }

  function hallWalls(m,id,palette) {
    const outline=rim(id), [base,dark,light,gold]=palette, theme=artThemes[id];
    const rough=['roothall','sporehall','crystalhall','boghall','frosthall','firehall'].includes(theme);
    const random=seeded(id.split('').reduce((a,c)=>a*17+c.charCodeAt(0),31));
    for(let i=0;i<outline.length;i+=2) {
      const a=vertex(outline[i],.83,0),b=vertex(outline[(i+2)%outline.length],.83,0);
      const x=(a[0]+b[0])/2,z=(a[2]+b[2])/2,length=Math.hypot(b[0]-a[0],b[2]-a[2]);
      const angle=-Math.atan2(b[2]-a[2],b[0]-a[0]), foreground=artZ(x,z)>3;
      const height=foreground?.37+random()*.12:1.15+random()*(rough?1.4:.5);
      if (rough) {
        box(m,x,height*.43,z,length+.32,height*.86,.86,base,angle);
        const s=.78+random()*.6;
        ell(m,x,height*.68,z,length*.55,height*.41,.65*s,i%4?dark:light,5,3,angle);
        if(!foreground&&i%6===0) {
          if(theme==='frosthall'||theme==='crystalhall') crystal(m,x,z,height+.43,i%3?'#7db3cc':'#a6aed8');
          else if(theme==='roothall'||theme==='boghall') tube(m,[x,.04,z],[x-.25,height+.52,z],.21,.078,'#63533d',6);
        }
      } else {
        artWall(m,x,z,length+.03,height,palette,angle);
        if(!foreground&&i%6===0) artColumn(m,x,z,height+.78,palette,.37);
      }
      box(m,x,.03,z,length+.05,.035,.085,i%4?dark:gold,angle);
    }
    if(world[id].secondWave){
      const centers=[6*world[id].scale,-5*world[id].scale,world[id].bossSpawn.z];
      for(let k=0;k<centers.length;k++)for(let i=0;i<32;i++){
        const a=i*TAU/32,b=(i+1)*TAU/32,R=2.1+k*.68,z=centers[k];
        const at=(t,r)=>[Math.sin(t)*r,.038,z+Math.cos(t)*r];
        m.quad(at(a,R-.10),at(b,R-.10),at(b,R),at(a,R),k===2?gold:light,.88);
      }
    }
  }

  const groundStyle=textureGround;
  textureGround=function(dx,dy){
    if(!isDG(zone)){
      groundStyle(dx,dy);
      const border=fieldMeshes.get(zone);
      if(border?.surface){
        softCtx.save();
        softCtx.transform(ART_COS*scale,-ART_SIN*.613*scale,ART_SIN*scale,ART_COS*.613*scale,dx,dy);
        softCtx.drawImage(border.surface,-border.bx,-border.bz,border.bx*2,border.bz*2);
        softCtx.restore();
      }
      return;
    }
    softCtx.save();
    softCtx.beginPath();
    rim(zone).forEach((point,i)=>{
      const p=project(point.x+point.dx*.81,0,point.z+point.dz*.81);
      if(i===0) softCtx.moveTo(p.x,p.y); else softCtx.lineTo(p.x,p.y);
    });
    softCtx.closePath();
    softCtx.clip();
    groundStyle(dx,dy);
    softCtx.restore();
  };

  function miniPath(k,cx,cz) {
    mini.beginPath();
    rim(zone).forEach((p,i)=>{
      const x=cx+p.x*k,z=cz+p.z*k;
      if(i===0)mini.moveTo(x,z);
      else mini.lineTo(x,z);
    });
    mini.closePath();
  }

  function rimTexture(model){
    const field=fieldMeshes.get(zone);
    return field?.plane===model?field:null;
  }
  globalThis.valeMapas={journeys:data.journeys, combat:data.combat, rim, distance, nearbyFree, drawRim, hallFloor, hallWalls, miniPath,rimTexture};
})();
