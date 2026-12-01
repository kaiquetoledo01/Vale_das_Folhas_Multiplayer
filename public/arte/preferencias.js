(() => {
  const storageKey = 'valePreferencias_v1';
  const volumes = [
    ['master', 'Geral', 'Volume de todo o jogo'],
    ['music', 'Música', 'Trilha do menu, das áreas e do combate'],
    ['ambient', 'Ambiente', 'Vento, fogueiras e sons do cenário'],
    ['effects', 'Efeitos', 'Habilidades, monstros, passos e interações'],
    ['interface', 'Interface', 'Cliques e navegação nos menus'],
  ];
  const gameOptions = [
    ['combatNumbers', 'Números de combate', 'Mostra o dano e a cura sobre os personagens.'],
    ['interactionHints', 'Dicas de interação', 'Mostra o comando e o destaque do alvo próximo.'],
    ['holdAttack', 'Ataque contínuo', 'Repete o ataque básico ao manter o botão esquerdo pressionado.'],
  ];
  const zoomLevels = [
    [.85, 'Mais afastada'], [1, 'Padrão'], [1.20, 'Mais próxima'],
  ];
  const defaults = {master:100, music:100, ambient:100, effects:100, interface:100,
    combatNumbers:true, interactionHints:true, holdAttack:true, zoom:1, sceneryParticles:true};
  let stored;
  try { stored = JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch {}
  const values = {...defaults, music:player.music===false ? 0 : defaults.music};
  for (const [id] of volumes) {
    if (Number.isFinite(stored?.[id])) values[id] = clamp(Math.round(stored[id]),0,100);
  }
  for (const id of [...gameOptions.map(([key])=>key),'sceneryParticles']) {
    if (typeof stored?.[id]==='boolean') values[id] = stored[id];
  }
  if (zoomLevels.some(([zoom])=>zoom===stored?.zoom)) values.zoom=stored.zoom;

  function persist() {
    try { localStorage.setItem(storageKey,JSON.stringify(values)); } catch {}
  }

  const checkbox=(id,label,description) => `
    <label class="pause-option" for="pref-${id}">
      <span><b>${label}</b>${description?'<small>'+description+'</small>':''}</span>
      <input id="pref-${id}" name="${id}" type="checkbox">
    </label>`;
  const dropdown=(id,label,description,options) => `
    <label class="pause-option" for="pref-${id}">
      <span><b>${label}</b><small>${description}</small></span>
      <select id="pref-${id}" name="${id}">${options.map(([val,title])=>`<option value="${val}">${title}</option>`).join('')}</select>
    </label>`;
  const slider=([id,label,description]) => `
    <div class="pause-volume">
      <label for="pref-${id}"><b>${label}</b><small id="desc-${id}">${description}</small></label>
      <input id="pref-${id}" name="${id}" type="range" min="0" max="100" step="1" aria-describedby="desc-${id}">
      <output id="level-${id}" for="pref-${id}" aria-hidden="true"></output>
    </div>`;

  const menu=document.createElement('div');
  menu.id='pauseMenu';
  menu.className='modalShade';
  menu.innerHTML=`
    <div class="panel modal" role="dialog" aria-modal="true" aria-labelledby="pauseTitle">
      <header class="pause-header">
        <h2 id="pauseTitle">Menu da aventura</h2>
        <button type="button" class="pause-close" data-pause="resume" aria-label="Fechar menu">×</button>
      </header>
      <div id="pauseHome">
        <p id="pauseNote"></p>
        <div class="pause-actions">
          <button type="button" class="pause-primary" data-pause="continue">Continuar aventura</button>
          <button type="button" data-pause="settings">Configurações</button>
          <button type="button" data-pause="inventory">Inventário</button>
          <button type="button" data-pause="help">Comandos do jogo</button>
          <button type="button" data-pause="save">Salvar progresso</button>
        </div>
      </div>
      <div id="pauseSettings" hidden>
        <nav class="pause-tabs" role="tablist" aria-label="Configurações do jogo">
          <button type="button" id="pref-tab-audio" data-tab="audio" role="tab" aria-controls="pref-panel-audio">Áudio</button>
          <button type="button" id="pref-tab-game" data-tab="game" role="tab" aria-controls="pref-panel-game">Jogo</button>
          <button type="button" id="pref-tab-visual" data-tab="visual" role="tab" aria-controls="pref-panel-visual">Visual</button>
        </nav>
        <div class="pause-options" id="pref-panel-audio" role="tabpanel" aria-labelledby="pref-tab-audio">
          ${checkbox('muted','Silenciar tudo','')}
          <div class="pause-mixer">${volumes.map(slider).join('')}</div>
        </div>
        <div class="pause-options" id="pref-panel-game" role="tabpanel" aria-labelledby="pref-tab-game" hidden>
          ${dropdown('filter','Filtro de saque','Raridade mínima dos itens exibidos no chão.',qualityOrder.map((id,i)=>[id,i?rarity[id].label+' ou melhor':'Todos os saques']))}
          ${gameOptions.map(row=>checkbox(...row)).join('')}
        </div>
        <div class="pause-options" id="pref-panel-visual" role="tabpanel" aria-labelledby="pref-tab-visual" hidden>
          ${dropdown('zoom','Distância da câmera','Ajusta quanto do mapa aparece na tela.',zoomLevels)}
          ${dropdown('heroArt','Aparência do personagem','Escolha como os personagens são desenhados.',[['sprites','Ilustrada'],['3d','Equipamento 3D']])}
          ${checkbox('sceneryParticles','Partículas do cenário','Mostra neve, brasas e partículas decorativas.')}
        </div>
        <footer class="pause-footer">
          <button type="button" data-pause="back" id="pauseBack">Voltar ao menu</button>
          <button type="button" data-pause="reset" id="pauseReset">Restaurar áudio</button>
        </footer>
        <p id="pauseSaved" class="pause-saved" role="status">As alterações são salvas neste navegador.</p>
      </div>
    </div>`;
  document.body.append(menu);

  const controls=Object.fromEntries(Array.from(menu.querySelectorAll('input, select'),el=>[el.name,el]));
  const tabs=Array.from(menu.querySelectorAll('[role="tab"]'));
  let tab='audio', previousFocus, returnToJournal=false, helpFromMenu=false;

  function refreshVolume(id) {
    const percentage=values[id]+'%';
    const input=controls[id];
    if (input.valueAsNumber!==values[id]) input.value=values[id];
    input.style.setProperty('--volume',percentage);
    input.setAttribute('aria-valuetext',percentage);
    $('level-'+id).textContent=percentage;
  }

  function refresh() {
    for (const [id] of volumes) refreshVolume(id);
    for (const [id] of gameOptions) controls[id].checked=values[id];
    controls.sceneryParticles.checked=values.sceneryParticles;
    controls.muted.checked=!sound;
    controls.filter.value=qualityOrder.includes(player.filter)?player.filter:'common';
    controls.zoom.value=values.zoom;
    controls.heroArt.value=globalThis.arteInvernal.appearance();
  }

  function applyGameSettings() {
    document.documentElement.classList.toggle('hide-interaction-hints',!values.interactionHints);
    if (!values.holdAttack) mouse.down=false;
  }

  function selectTab(id, focus=false) {
    tab=id;
    for (const button of tabs) {
      const active=button.dataset.tab===id;
      button.setAttribute('aria-selected',String(active));
      button.tabIndex=active?0:-1;
      $(button.getAttribute('aria-controls')).hidden=!active;
      if (focus&&active) button.focus();
    }
    $('pauseReset').textContent={audio:'Restaurar áudio',game:'Restaurar jogo',visual:'Restaurar visual'}[id];
    $('pauseSaved').textContent='As alterações são salvas neste navegador.';
  }

  function showScreen(settings, focusAction='continue') {
    $('pauseHome').hidden=settings;
    $('pauseSettings').hidden=!settings;
    $('pauseTitle').textContent=settings?'Configurações':'Menu da aventura';
    menu.classList.toggle('settings-open',settings);
    $('pauseBack').textContent=returnToJournal?'Voltar ao diário':'Voltar ao menu';
    if (settings) {
      refresh();
      selectTab(tab,true);
    } else {
      $('pauseNote').textContent=net.mode?'A partida online continua com o menu aberto.':'A aventura solo está pausada.';
      menu.querySelector(`[data-pause="${focusAction}"]`).focus();
    }
  }

  function open(settings=false) {
    const from=document.activeElement;
    if (!openV3('pauseMenu')) return;
    previousFocus=from;
    returnToJournal=settings;
    showScreen(settings);
  }

  function close(restoreFocus=true) {
    closeV3('pauseMenu');
    if (restoreFocus&&previousFocus?.isConnected&&previousFocus!==document.body) previousFocus.focus();
  }

  function back() {
    if ($('pauseSettings').hidden) close();
    else if (returnToJournal) {
      close(false);
      openService('journal');
      $('v4Close').focus();
    } else showScreen(false,'settings');
  }

  function changeSetting(input) {
    const id=input.name;
    if (input.type==='range') {
      values[id]=input.valueAsNumber;
      persist();
      refreshVolume(id);
      globalThis.valeAudio?.applyMix();
    } else if (id==='muted') globalThis.valeAudio?.setMuted(input.checked);
    else if (id==='filter') {
      player.filter=input.value;
      save();
    } else if (id==='heroArt') globalThis.arteInvernal.setAppearance(input.value);
    else {
      values[id]=input.type==='checkbox'?input.checked:Number(input.value);
      if (id==='zoom') resize();
      applyGameSettings();
      persist();
    }
  }

  menu.addEventListener('input',e=>{
    if (e.target.type==='range') changeSetting(e.target);
  });
  menu.addEventListener('change',e=>{
    const input=e.target;
    if (!controls[input.name]) return;
    if (input.type==='range') globalThis.valeAudio?.preview(input.name);
    else changeSetting(input);
  });

  function resetTab() {
    if (tab==='audio') {
      for (const [id] of volumes) values[id]=defaults[id];
      globalThis.valeAudio?.setMuted(false);
    } else if (tab==='game') {
      for (const [id] of gameOptions) values[id]=defaults[id];
      player.filter='common';
      save();
    } else {
      values.zoom=defaults.zoom;
      values.sceneryParticles=defaults.sceneryParticles;
      globalThis.arteInvernal.setAppearance('sprites');
      resize();
    }
    applyGameSettings();
    persist();
    refresh();
    $('pauseSaved').textContent='Padrões restaurados para esta aba.';
  }

  menu.addEventListener('click',e=>{
    const button=e.target.closest?.('button');
    if (!button||dead) return;
    if (button.dataset.tab) {
      selectTab(button.dataset.tab);
      return;
    }
    switch(button.dataset.pause) {
      case 'settings': showScreen(true); break;
      case 'back': back(); break;
      case 'reset': resetTab(); break;
      case 'resume':
      case 'continue': close(); break;
      case 'inventory': close(false); openInv(); break;
      case 'help': close(false); helpFromMenu=true; openHelp(); break;
      case 'save': save(true); break;
    }
  });

  const previousCloseHelp=closeHelp;
  closeHelp=function(){
    previousCloseHelp();
    if (helpFromMenu) {
      helpFromMenu=false;
      if (started&&!dead) open();
    }
  };
  $('closeHelp').onclick=closeHelp;
  $('helpBtn').onclick=()=>open();
  $('helpBtn').textContent='ESC · Menu';

  window.addEventListener('keydown',e=>{
    if (!started||dead) return;
    if (e.key==='Escape'&&(menu.classList.contains('open')||!document.querySelector('.modalShade.open'))) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) {
        if (menu.classList.contains('open')) back();
        else open();
      }
      return;
    }
    if (!menu.classList.contains('open')) return;
    if (e.key==='Tab') {
      const visible=Array.from(menu.querySelectorAll('button, input, select'))
        .filter(el=>el.tabIndex>=0&&!el.disabled&&el.getClientRects().length);
      const first=visible[0], last=visible.at(-1);
      if (e.shiftKey&&document.activeElement===first||!e.shiftKey&&document.activeElement===last) {
        e.preventDefault();
        (e.shiftKey?last:first).focus();
      } else if (!menu.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    } else if (!menu.contains(e.target)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);
  menu.addEventListener('keydown',e=>{
    const index=tabs.indexOf(e.target);
    const step={ArrowRight:1,ArrowLeft:-1}[e.key];
    if (index>=0&&(step||e.key==='Home'||e.key==='End')) {
      e.preventDefault();
      const next=step?(index+step+tabs.length)%tabs.length:(e.key==='Home'?0:tabs.length-1);
      selectTab(tabs[next].dataset.tab,true);
    }
    e.stopPropagation();
  });

  globalThis.valeSettings={
    value:id=>values[id], refresh, openFromJournal:()=>open(true),
    closeOnDeath:()=>{if(menu.classList.contains('open'))close(false)},
  };
  applyGameSettings();
  resize();
})();
