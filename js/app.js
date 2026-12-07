/* Rede Segura · protótipo HTML (Sprint 3)
   Roteador com pilha de histórico real, estado em memória e todas as telas.
   Correções da avaliação heurística marcadas como HExx nos comentários. */

(() => {
'use strict';

/* ================= utilidades ================= */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const ic = (n, cls = '') => `<span class="ms ${cls}" aria-hidden="true">${n}</span>`;
const clone = (o) => JSON.parse(JSON.stringify(o));
const km = (l) => l.online && l.km == null ? 'online' : (l.km != null ? String(l.km).replace('.', ',') + ' km' : '');
const ratio = (c) => c[0] / c[1];

/* ================= estado ================= */
const FILTROS_PADRAO = { tipo: 'todos', esp: null, convenio: null, seg: [], dist: 20, origem: 'minha', ordem: 'dist' };

function estadoInicial() {
  return {
    busca: { q: '', nome: '' },
    filtros: clone(FILTROS_PADRAO),
    modo: 'lista',
    mapaSel: null,
    salvos: [],
    confirmados: [],
    avisos: [],
    avaliacao: null,
    minhasAvals: [],
    meusServicos: [clone(COLETIVO_SEMENTE)],
    servicoDraft: null,
    reivDraft: null,
    profDraft: null,
    priv: { discreto: false, notif: true, pin: null, pinAtivo: false, prints: false },
    online: true,
    cidade: 'Porto Alegre',
    reivindicados: []
  };
}
let S = estadoInicial();

function todosLugares() { return [...LUGARES, ...S.meusServicos]; }
function lugar(id) { return todosLugares().find(l => l.id === id); }

/* ================= busca e filtros ================= */
function resolverBusca(q) {
  const n = norm(q);
  if (!n) return { esp: null, nome: '' };
  const regras = [
    [/endo|horm|endocrino/, 'Endocrinologia'],
    [/psic|terap|saude mental/, 'Psicologia'],
    [/gine|uro|gineco/, 'Gineco / Uro'],
    [/fono|voz/, 'Fonoaudiologia'],
    [/jurid|advog|retific|defensor/, 'Jurídico'],
    [/^sus$|ambulat/, 'SUS']
  ];
  for (const [re, esp] of regras) if (re.test(n)) return { esp, nome: '' };
  return { esp: null, nome: n };
}

function passaFiltros(l, f) {
  if (f.esp && !(l.esp || []).includes(f.esp)) return false;
  if (S.busca.nome && !norm(l.nome).includes(S.busca.nome)) return false;
  if (f.tipo === 'sus' && l.tipo !== 'sus') return false;
  if (f.tipo === 'convenio' && !(l.tipo === 'prof' && l.convenios.length)) return false;
  if (f.convenio && l.tipo === 'prof' && !l.convenios.includes(f.convenio)) return false;
  for (const s of f.seg) {
    if (s === 'online' && !l.online) return false;
    if (l.tipo !== 'prof') continue;
    if (s === '5+' && l.avals < 5) return false;
    if (s === 'nome' && (l.avals < 5 || ratio(l.crit.nome) < 0.9)) return false;
    if (s === 'pron' && (l.avals < 5 || ratio(l.crit.pron) < 0.9)) return false;
  }
  if (!l.online && l.km != null && l.km > f.dist) return false;
  return true;
}

function resultados(f = S.filtros) {
  const r = todosLugares().filter(l => l.tipo !== 'ong' || l.esp.length).filter(l => passaFiltros(l, f));
  r.sort(f.ordem === 'avals'
    ? (a, b) => (b.avals || 0) - (a.avals || 0)
    : (a, b) => (a.km ?? 0.5) - (b.km ?? 0.5));
  return r;
}

const SEG_LABEL = { nome: 'Usa nome social', pron: 'Usa pronomes corretos', '5+': '5+ avaliações', online: 'Atende online' };
function chipsAtivos() {
  const f = S.filtros, c = [];
  if (f.esp) c.push(['esp', f.esp]);
  if (f.tipo !== 'todos') c.push(['tipo', f.tipo === 'sus' ? 'Só SUS' : 'Só convênio']);
  if (f.convenio) c.push(['convenio', f.convenio]);
  f.seg.forEach(s => c.push(['seg:' + s, SEG_LABEL[s]]));
  if (f.dist !== 20) c.push(['dist', 'Até ' + f.dist + ' km']);
  return c;
}

/* ================= roteador ================= */
const TAB_ROOT = { buscar: 'H01', mapa: 'H04', salvos: 'H15', contribuir: 'H11', perfil: 'H16' };
let stack = [{ id: 'H01', params: {} }];
let overlays = [];
let animDir = '';

function top() { return stack[stack.length - 1]; }

function go(id, params = {}, opts = {}) {
  if (opts.replace) stack.pop();
  stack.push({ id, params });
  animDir = 'in';
  onScreenChange();
}
function back() {
  if (overlays.length) { closeOverlay(); return; }
  if (stack.length > 1) {
    const saiu = stack.pop();
    if (saiu.id === 'H08' || saiu.id === 'H09') { /* voltar de dentro da avaliação não descarta sozinho */ }
    animDir = 'back';
    onScreenChange('back');
    return;
  }
  if (top().id !== 'H01') { stack = [{ id: 'H01', params: {} }]; animDir = 'back'; onScreenChange('back'); }
}
/* tira da pilha as telas de um fluxo concluído (HE02, HE14) */
function popWhile(ids) { while (stack.length > 1 && ids.includes(top().id)) stack.pop(); }
function goTab(tab) {
  overlays = [];
  if (tab === 'contribuir') iniciarCadastro();
  stack = [{ id: TAB_ROOT[tab], params: {} }];
  animDir = '';
  onScreenChange();
}
function resetTo(id) { overlays = []; stack = [{ id, params: {} }]; animDir = 'back'; onScreenChange('back'); }

function openOverlay(id, params = {}) { overlays.push({ id, params }); window.Teste?.log('overlay', id); render(); }
function swapOverlay(id, params = {}) { overlays.pop(); overlays.push({ id, params }); window.Teste?.log('overlay', id); render(); }
function closeOverlay() { const o = overlays.pop(); window.Teste?.log('fechar', o?.id); render(); }
function closeAll() { overlays = []; render(); }

function onScreenChange(dir) {
  overlays = [];
  window.Teste?.log(dir === 'back' ? 'voltar_tela' : 'tela', top().id);
  render(true);
}

/* ================= toasts (não modais, HE13) ================= */
let toastTimer = null;
function toast(msg, acao) {
  const layer = $('#toasts');
  clearTimeout(toastTimer);
  layer.innerHTML = `<div class="toast" role="status"><span class="msg">${msg}</span>${acao ? `<button class="btn text" data-act="toast-acao">${acao.label}</button>` : ''}<button class="icon-btn" data-act="toast-x" aria-label="Fechar aviso">${ic('close', 's20')}</button></div>`;
  layer._acao = acao?.fn;
  toastTimer = setTimeout(() => { layer.innerHTML = ''; }, acao ? 5000 : 3500);
}

/* ================= componentes ================= */
function appbar({ left = 'back', title = '', step = '', right = '', leftAct }) {
  const icon = left === 'close' ? 'close' : 'arrow_back';
  const label = left === 'close' ? 'Fechar' : 'Voltar';
  const act = leftAct || 'back';
  return `<header class="appbar">${left ? `<button class="icon-btn" data-act="${act}" aria-label="${label}">${ic(icon)}</button>` : ''}
    <div class="title">${title}</div>${step ? `<div class="step">${step}</div>` : ''}${right}</header>`;
}
function navbar(active) {
  const tabs = [['buscar', 'search', 'Buscar'], ['mapa', 'map', 'Mapa'], ['salvos', 'favorite', 'Salvos'], ['contribuir', 'add_location_alt', 'Contribuir'], ['perfil', 'person', 'Perfil']];
  return `<nav class="navbar">${tabs.map(([k, i, l]) => `<button data-act="tab" data-tab="${k}" ${active === k ? 'aria-current="page"' : ''}><span class="ind">${ic(i)}</span>${l}</button>`).join('')}</nav>`;
}
function selo(tipo, clicavel = true, curto = false) {
  const m = {
    comunitario: ['warning', curto ? 'Comunitário' : 'Comunitário · não verificado'],
    confirmado: ['verified', curto ? 'Confirmado' : 'Confirmado por 3 pessoas'],
    oficial: ['verified_user', curto ? 'Oficial' : 'Oficial · dados do serviço']
  }[tipo];
  const inner = `${ic(m[0], 'fill')}${m[1]}${clicavel ? ic('info', 's16') : ''}`;
  return clicavel
    ? `<button class="selo ${tipo}" data-act="ov" data-ov="O8" aria-label="${m[1]}: o que significa">${inner}</button>`
    : `<span class="selo ${tipo}">${inner}</span>`;
}
function cardLugar(l, opts = {}) {
  if (l.tipo === 'prof') {
    const crit = l.avals >= 5
      ? `<div class="avals">${ic('group', 's20')}${l.avals} avaliações de acolhimento</div>
         <div class="chips">${ratio(l.crit.nome) >= .9 ? `<span class="mini-chip">${ic('check')}nome social ${l.crit.nome[0]}/${l.crit.nome[1]}</span>` : `<span class="mini-chip neutral">nome social ${l.crit.nome[0]}/${l.crit.nome[1]}</span>`}
         ${ratio(l.crit.pron) >= .9 ? `<span class="mini-chip">${ic('check')}pronomes ${l.crit.pron[0]}/${l.crit.pron[1]}</span>` : `<span class="mini-chip neutral">pronomes ${l.crit.pron[0]}/${l.crit.pron[1]}</span>`}</div>`
      : `<div class="chips"><span class="mini-chip neutral">${ic('lock')}${l.avals} avaliações · nota oculta até 5</span></div>`;
    const conv = l.convenios.length ? l.convenios.join(', ') : l.preco;
    return `<button class="card" data-act="abrir" data-id="${l.id}"><div class="row1"><span class="name">${l.nome}</span><span class="dist">${km(l)}</span></div>
      <div class="meta">${l.esp[0]} · ${conv}</div>${crit}</button>`;
  }
  return `<div class="card" data-act="abrir" data-id="${l.id}" role="button" tabindex="0"><div class="row1"><span class="name">${l.nome}</span><span class="dist">${km(l)}</span></div>
    <div style="margin-top:8px">${selo(l.selo || 'comunitario')}</div>
    <div class="meta">${l.resumo}</div>
    ${l.oferece?.length ? `<div class="ofer-title">Oferece</div><div class="chips">${l.oferece.map(o => `<span class="mini-chip">${o}</span>`).join('')}</div>` : `<div class="meta">Oferece: nada informado ainda</div>`}</div>`;
}
function mapa(lista, sel) {
  const pins = lista.filter(l => l.pos).map(l => {
    const cls = l.tipo === 'sus' ? 'sus' : l.tipo === 'ong' ? 'ong' : '';
    const i = l.tipo === 'sus' ? 'add_box' : l.tipo === 'ong' ? 'groups' : 'person';
    return `<button class="pin ${cls} ${sel === l.id ? 'sel' : ''}" style="left:${l.pos.x}px;top:${l.pos.y}px" data-act="pino" data-id="${l.id}" aria-label="${esc(l.nome)}">${ic(i, 'fill')}</button>`;
  }).join('');
  const selL = lista.find(l => l.id === sel);
  return `<div class="map" data-act="mapa-fundo">
    <div class="block" style="left:0;top:0;width:412px;height:600px"></div>
    <div class="park" style="left:236px;top:40px;width:140px;height:110px"></div>
    <div class="water" style="left:0;top:330px;width:150px;height:300px"></div>
    ${[60, 150, 250, 400].map(y => `<div class="road" style="left:0;top:${y}px;width:412px;height:${y === 250 ? 18 : 12}px"></div>`).join('')}
    ${[70, 150, 210, 360].map(x => `<div class="road" style="left:${x}px;top:0;width:${x === 150 ? 18 : 12}px;height:600px"></div>`).join('')}
    <div class="label" style="left:230px;top:18px">Rodoviária</div>
    <div class="me" style="left:180px;top:200px" title="Você"></div>
    ${pins}
    <button class="icon-btn" style="position:absolute;right:8px;top:8px;background:rgba(255,255,255,.8)" data-act="ov" data-ov="O8" aria-label="Legenda do mapa">${ic('info')}</button>
    ${selL ? `<div class="map-card">${cardLugar(selL)}</div>` : `<div class="map-card note" style="box-shadow:var(--shadow-3)">${ic('touch_app')}Toque num pino para ver o serviço.</div>`}
  </div>`;
}
function offlineBanner() {
  if (S.online) return '';
  const tentando = S._tentando;
  const txt = S._aindaOffline ? 'Ainda sem internet. Mostrando os dados salvos em 07/10.' : 'Sem internet. Mostrando dados salvos em 07/10.';
  return `<div class="offline-banner" role="status">${ic('cloud_off', 's20')}<span class="txt">${txt}</span>
    ${tentando ? `<span class="spinner small" style="margin:0 12px"></span>` : `<button class="btn text" data-act="retry">Tentar de novo</button>`}</div>`;
}
function sw(on) { return `<span class="switch"><input type="checkbox" tabindex="-1" ${on ? 'checked' : ''} style="pointer-events:none"><span class="track"></span><span class="thumb"></span></span>`; }

/* ================= telas ================= */
const SCREENS = {};

/* H01 Início */
SCREENS.H01 = {
  tab: 'buscar', render: () => `
  ${offlineBanner()}
  <div class="scroll"><div class="pad">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px">
      <div style="display:flex;align-items:center;gap:8px;color:var(--primary);font-size:22px">${ic('shield', 'fill')}Rede Segura</div>
      <button class="chip assist" data-act="ov" data-ov="CIDADE" aria-label="Cidade: ${S.cidade}. Trocar cidade">${ic('location_on', 'fill')}${S.cidade}${ic('arrow_drop_down', 's20')}</button>
    </div>
    <h1 class="h-display" style="margin:24px 0 16px">O que você procura?</h1>
    <form data-submit="buscar" role="search"><label class="searchbar">${ic('search')}<input name="q" id="q-home" placeholder="Especialidade, nome ou serviço" autocomplete="off" enterkeyhint="search"></label></form>
    <div class="section-label" style="font-weight:400;color:var(--on-surface-variant);font-size:14px">Atalhos</div>
    <div class="chips">
      ${['Endocrinologia', 'Psicologia', 'Gineco / Uro', 'Fonoaudiologia', 'Jurídico'].map(e => `<button class="chip" data-act="atalho" data-esp="${e}">${e}</button>`).join('')}
      <button class="chip" data-act="abrir" data-id="amb">Serviços SUS</button>
    </div>
    <div class="note mint" style="display:block;margin-top:24px;padding:16px">
      <div class="t-title-m" style="display:flex;align-items:center;gap:8px">${ic('add_box', 'fill s20')}Você sabia?</div>
      <p class="t-body-m" style="margin:10px 0 4px">O Ambulatório Trans (SUS) não é só hormonização: também oferece acompanhamento psicológico e encaminhamento para cirurgias.</p>
      <button class="btn text" style="margin-left:-12px" data-act="abrir" data-id="amb">Saiba como acessar</button>
    </div>
    <button class="tile-row" style="margin-top:16px;padding:16px" data-act="contribuir">${ic('add_location_alt', 'fill')}<span class="txt"><span class="l1" style="display:block">Conhece um serviço que não está aqui?</span><span class="l2">Adicione ao mapa. Seu nome não aparece.</span></span>${ic('chevron_right')}</button>
  </div></div>${navbar('buscar')}`
};

/* E3 Carregando */
SCREENS.E3 = {
  tab: 'buscar', render: (p) => `
  <div class="searchrow">${`<button class="icon-btn" data-act="back" aria-label="Voltar">${ic('arrow_back')}</button>`}<div class="t-body-l" style="padding-left:4px">${esc(p.q)}</div></div>
  <div class="scroll"><div class="pad">
    <div style="display:flex;align-items:center;gap:16px;margin-top:8px"><div class="spinner"></div><span class="t-body-m">Buscando atendimento seguro perto de você…</span></div>
    ${[1, 2, 3].map(() => `<div class="skel"><i style="width:55%"></i><i style="width:80%"></i><i style="width:40%"></i><div style="display:flex;gap:8px;margin-top:14px"><i style="width:110px;height:22px;margin:0"></i><i style="width:100px;height:22px;margin:0"></i></div></div>`).join('')}
  </div></div>${navbar('buscar')}`
};

/* H03 Resultados (lista e mapa) + E1 sem resultados + E2 sem conexão */
SCREENS.H03 = {
  tab: 'buscar', render: () => {
    const offline = !S.online;
    const lista = offline ? S.salvos.map(lugar).filter(Boolean) : resultados();
    const chips = chipsAtivos();
    const nF = chips.length;
    const head = `${offlineBanner()}
    <form class="searchrow" data-submit="buscar" role="search"><button type="button" class="icon-btn" data-act="back" aria-label="Voltar">${ic('arrow_back')}</button>
      <label class="searchbar"><input name="q" id="q-res" value="${esc(S.busca.q)}" placeholder="Buscar" autocomplete="off" enterkeyhint="search">${S.busca.q ? `<button type="button" class="icon-btn" data-act="limpar-busca" aria-label="Limpar busca">${ic('close')}</button>` : ic('search')}</label></form>
    <div class="chips" style="padding:12px 16px 0">
      <button class="chip ${nF ? '' : ''}" data-act="ov" data-ov="O1">${ic('tune')}Filtros${nF ? ` (${nF})` : ''}</button>
      ${chips.map(([k, l]) => `<span class="chip input">${esc(l)}<button class="x" data-act="rm-filtro" data-k="${k}" aria-label="Remover filtro ${esc(l)}">${ic('close', 's18')}</button></span>`).join('')}
    </div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px 4px">
      <span class="t-body-m muted">${offline ? `${lista.length} salvos neste aparelho` : `${lista.length} resultado${lista.length === 1 ? '' : 's'} · ${S.filtros.ordem === 'avals' ? 'por avaliações' : 'por distância'}`}</span>
      <div class="seg" style="width:190px;flex:none"><button data-act="modo" data-m="lista" aria-pressed="${S.modo === 'lista'}">${S.modo === 'lista' ? ic('check') : ''}Lista</button><button data-act="modo" data-m="mapa" aria-pressed="${S.modo === 'mapa'}">${S.modo === 'mapa' ? ic('check') : ''}Mapa</button></div>
    </div>`;
    let corpo;
    if (!lista.length && offline) {
      corpo = `<div class="empty"><div class="bubble">${ic('cloud_off', 's40')}</div><h2>Sem internet</h2><p>Nada salvo neste aparelho ainda. Quando a conexão voltar, a busca funciona de novo.</p></div>`;
    } else if (!lista.length) {
      corpo = `<div class="empty"><div class="bubble">${ic('search', 's40')}</div><h2>Nenhum resultado com esses filtros</h2>
        <p>Tente aumentar a distância ou tirar o convênio. Conhece alguém que atende? Adicione.</p>
        <div class="btn-row" style="justify-content:center">${S.filtros.dist < 50 ? `<button class="btn tonal" data-act="ampliar">Ampliar para 50 km</button>` : `<button class="btn tonal" data-act="limpar-filtros">Limpar filtros</button>`}<button class="btn outlined neutral" data-act="contribuir">${ic('add')}Adicionar</button></div></div>`;
    } else if (S.modo === 'mapa') {
      const sel = lista.find(l => l.id === S.mapaSel) ? S.mapaSel : null;
      return `${head}<div class="scroll map-wrap" style="margin-top:8px">${mapa(lista, sel)}</div>${navbar('buscar')}`;
    } else {
      corpo = lista.map(l => cardLugar(l)).join('') +
        `<div style="display:flex;align-items:center;justify-content:center;gap:4px;margin-top:16px"><span class="t-body-m muted">Não encontrou?</span><button class="btn text" data-act="contribuir">${ic('add')}Adicionar serviço ao mapa</button></div>`;
    }
    return `${head}<div class="scroll"><div class="pad" style="padding-top:8px">${corpo}</div></div>${navbar('buscar')}`;
  }
};

/* H04 Mapa (aba Mapa e "Ver no mapa") */
SCREENS.H04 = {
  tab: 'mapa', render: (p) => {
    const lista = todosLugares().filter(l => l.pos && (l.tipo !== 'ong' || l.meu || l.esp.length));
    const sel = p.sel || S._mapaTabSel || null;
    const raiz = stack.length === 1;
    return `${offlineBanner()}
    <form class="searchrow" data-submit="buscar" role="search">${raiz ? '<span style="width:12px"></span>' : `<button type="button" class="icon-btn" data-act="back" aria-label="Voltar">${ic('arrow_back')}</button>`}
      <label class="searchbar">${ic('search')}<input name="q" placeholder="Buscar no mapa" autocomplete="off" enterkeyhint="search"></label></form>
    <div style="padding:12px 16px 8px" class="t-body-m muted">${lista.length} serviços perto de você · ${S.cidade}</div>
    <div class="scroll map-wrap">${mapa(lista, sel)}</div>${navbar('mapa')}`;
  }
};

/* H05 Perfil profissional (H05b = estado salvo) */
SCREENS.H05 = {
  tab: 'buscar', render: (p) => {
    const l = lugar(p.id);
    const salvo = S.salvos.includes(l.id);
    const minha = S.minhasAvals.find(a => a.id === l.id);
    const acolh = l.avals >= 5 ? `
      <div class="acolh"><div class="head"><div><div class="t-title-m">Acolhimento</div><div class="t-body-s muted">${l.avals} avaliações de pessoas trans · últimos 12 meses</div></div></div>
      ${CRITERIOS.slice(0, 4).map(c => { const v = l.crit[c.k]; return `<div class="crit"><div class="lbl"><span>${c.label}</span><b>${v[0]}/${v[1]}</b></div><div class="bar"><i style="width:${Math.round(100 * v[0] / v[1])}%"></i></div></div>`; }).join('')}
      <div class="indica">${l.indicaria} de ${l.avals} indicariam para outra pessoa trans</div></div>` : `
      <div class="acolh"><div class="t-title-m">Acolhimento</div>
      <div class="hidden-score">${ic('lock', 's20')}<span>${l.avals} avaliações até agora. A nota fica oculta até o profissional ter 5 avaliações, para que ninguém descubra quem avaliou.</span></div></div>`;
    return `${appbar({ title: 'Perfil', right: `<button class="icon-btn ${salvo ? 'on' : ''}" data-act="salvar" data-id="${l.id}" aria-pressed="${salvo}" aria-label="${salvo ? 'Remover dos salvos' : 'Salvar'}">${ic('favorite', salvo ? 'fill' : '')}</button>` })}
    <div class="scroll"><div class="pad" style="padding-top:4px">
      <div style="display:flex;gap:14px;align-items:center"><div class="avatar">${l.iniciais}</div><div><div class="h-title">${l.nome}</div><div class="t-body-m muted">${l.registro}</div></div></div>
      ${acolh}
      <div style="margin-top:8px">
        <div class="info-line">${ic('work')}${l.convenios.length ? `Convênios: ${l.convenios.join(', ')} · ${l.preco}` : `Sem convênio · ${l.preco}`}</div>
        <div class="info-line">${ic('location_on')}${l.endereco}${l.km != null ? ' · ' + km(l) : ''}</div>
        <div class="info-line">${ic('schedule')}${l.horario}</div>
        ${l.online ? `<div class="info-line">${ic('videocam')}Também atende online</div>` : ''}
      </div>
      <button class="btn filled block" style="margin-top:20px" data-act="ov" data-ov="O2" data-id="${l.id}">${ic('call')}Contatar / agendar</button>
      <div class="btn-row" style="margin-top:12px">
        <button class="btn outlined neutral" data-act="ver-mapa" data-id="${l.id}">${ic('map')}Ver no mapa</button>
        <button class="btn tonal" data-act="avaliar" data-id="${l.id}">${ic('edit')}${minha ? 'Avaliar de novo' : 'Avaliar'}</button>
      </div>
      ${minha ? `<p class="t-body-s muted" style="text-align:center;margin:10px 0 0">Você já avaliou. Ela aparece no lote de ${minha.lote}.</p>` : ''}
      <div style="display:flex;align-items:center;justify-content:center;gap:4px;margin-top:12px">${ic('lock', 's16 muted')}<span class="t-body-s muted">Avaliações são anônimas.</span><button class="btn text" data-act="ov" data-ov="O9">Como funciona</button></div>
    </div></div>`;
  }
};

/* H07 Ficha SUS */
SCREENS.H07 = {
  tab: 'buscar', render: () => {
    const salvo = S.salvos.includes('amb');
    const conf = S.confirmados.includes('amb');
    const t = (txt, strong) => `<div class="tick ${strong ? 'strong' : ''}">${ic('check')}<span>${txt}</span></div>`;
    return `${appbar({ title: 'Ambulatório Trans', right: `<button class="icon-btn ${salvo ? 'on' : ''}" data-act="salvar" data-id="amb" aria-pressed="${salvo}" aria-label="${salvo ? 'Remover dos salvos' : 'Salvar'}">${ic('favorite', salvo ? 'fill' : '')}</button>` })}
    <div class="scroll" id="ficha"><div class="pad" style="padding-top:4px">
      <h1 class="h-title" style="font-size:24px;line-height:32px">Ambulatório Trans · Porto Alegre</h1>
      <div class="t-body-m muted" style="margin:4px 0 8px">Serviço público (SUS) · gratuito</div>
      ${selo('oficial')}
      <div class="t-body-s muted" style="margin-top:8px">Confirmado por ${9 + (conf ? 1 : 0)} pessoas · atualizado em set/2026</div>
      <div class="note mint" style="margin-top:16px;align-items:center">${ic('lightbulb', 'fill')}<span class="t-body-l">Você não precisa querer hormonizar para usar o serviço.</span></div>
      <div class="sec-title">${ic('add_box', 'fill')}O que oferece</div>
      ${t('Consultas e exames')}${t('Hormonização')}${t('Acompanhamento psicológico', 1)}${t('Orientação nutricional')}${t('Grupos de convivência')}
      ${t('Encaminhamento para cirurgias pelo SUS (mastectomia masculinizadora, redesignação e outras)', 1)}
      <div class="sec-title" id="quem">${ic('group', 'fill')}Quem pode usar</div>
      <div class="tick">${ic('check_circle', 'fill')}<span>Pessoas trans e travestis residentes em Porto Alegre</span></div>
      <div class="tick">${ic('check_circle', 'fill')}<span>Não precisa de plano de saúde nem de encaminhamento</span></div>
      <p class="t-body-s muted" style="margin:10px 0 0">Mora em outra cidade? Procure a UBS mais próxima: ela pode encaminhar para o serviço da sua região.</p>
      <div class="sec-title">${ic('description', 'fill')}O que levar</div>
      ${t('Documento com foto (pode ter o nome social)')}${t('Cartão SUS')}${t('Comprovante de residência')}
      <div class="sec-title">${ic('directions', 'fill')}Como entrar</div>
      <div class="steps">
        ${[['Escuta Inicial', 'Formulário online, WhatsApp ou presencialmente'], ['Acolhimento com a equipe', 'Primeira conversa para entender o que você precisa'], ['Consultas e encaminhamentos', 'Conforme o seu plano de cuidado']].map(([a, b], i) => `<div class="step"><span class="num">${i + 1}</span><div><div class="t-title-s" style="font-size:16px;font-weight:500">${a}</div><div class="t-body-m muted">${b}</div></div></div>`).join('')}
      </div>
      <div class="sec-title">${ic('location_on', 'fill')}Onde</div>
      <div class="place"><b>CS Santa Marta</b><span>R. Capitão Montanha, 27 · Centro · seg a sex, 13h às 19h</span></div>
      <div class="place"><b>Núcleo Restinga</b><span>Clínica da Família Álvaro Difini · sextas, 8h30 às 12h</span></div>
      <button class="btn outlined block" style="margin-top:14px" data-act="ver-mapa" data-id="amb">${ic('directions')}Como chegar</button>
      <div class="divider" style="margin:24px 0 16px"></div>
      <div class="t-title-m">Esta informação está certa?</div>
      <p class="t-body-m muted" style="margin:4px 0 12px">Quem já foi pode confirmar ou avisar se algo mudou. Seu nome não aparece.</p>
      <div class="btn-row">
        <button class="btn tonal" data-act="confirmar" data-id="amb" aria-pressed="${conf}">${ic(conf ? 'check_circle' : 'check')}${conf ? 'Confirmado' : 'Confirmar'}</button>
        <button class="btn outlined neutral" data-act="ov" data-ov="O14" data-id="amb">${ic('edit')}Mudou ou fechou</button>
      </div>
      <div style="height:12px"></div>
    </div></div>
    <div class="bottom-bar raised"><button class="btn filled block" data-act="ov" data-ov="O15">${ic('chat')}Fazer a Escuta Inicial</button></div>`;
  }
};

/* H08 Avaliar 1 de 2 */
SCREENS.H08 = {
  tab: 'buscar', render: () => {
    const a = S.avaliacao; const l = lugar(a.id);
    const falta = CRITERIOS.filter(c => !a.resp[c.k]).length;
    return `${appbar({ left: 'close', leftAct: 'fechar-avaliacao', title: 'Avaliar atendimento', step: '1 de 2' })}
    <div class="scroll"><div class="pad" style="padding-top:4px">
      <div class="t-body-m muted">${l.nome} · ${l.esp[0]}</div>
      <div class="note" style="margin-top:12px">${ic('lock', 'fill')}<span>Marque só o que aconteceu. Não tem texto livre, e ninguém vê quem avaliou.</span></div>
      ${CRITERIOS.map(c => {
        const ops = c.opcoes || ['Sim', 'Não', 'Não lembro'];
        return `<fieldset style="border:0;padding:0;margin:18px 0 0"><legend class="t-title-m" style="padding:0;margin-bottom:10px">${c.pergunta}</legend>
          <div class="answer">${ops.map(o => `<label><input type="radio" name="q-${c.k}" value="${o}" data-change="resp" data-k="${c.k}" ${a.resp[c.k] === o ? 'checked' : ''}><span>${ic('check')}${o}</span></label>`).join('')}</div></fieldset>`;
      }).join('')}
    </div></div>
    <div class="bottom-bar"><button class="btn filled block" data-act="avaliar-continuar" ${falta ? 'disabled' : ''}>Continuar</button>
      ${falta ? `<div class="hint">Falta${falta > 1 ? 'm' : ''} ${falta} resposta${falta > 1 ? 's' : ''}. "Não lembro" também vale.</div>` : ''}</div>`;
  }
};

/* H09 Avaliar 2 de 2 */
SCREENS.H09 = {
  tab: 'buscar', render: () => {
    const a = S.avaliacao;
    const p = (t, d) => `<div style="display:flex;gap:14px;margin-top:14px">${ic('check', 'primary-text')}<div><div class="t-title-m">${t}</div><div class="t-body-s muted">${d}</div></div></div>`;
    return `${appbar({ title: 'Avaliar atendimento', step: '2 de 2' })}
    <div class="scroll"><div class="pad" style="padding-top:4px">
      <h1 class="h-title" style="font-size:24px">Antes de enviar</h1>
      <p class="t-body-l muted" style="margin:8px 0 0">Sua avaliação já sai protegida. Não precisa ativar nada:</p>
      ${p('Anônima', 'Nenhum nome ou perfil fica ligado à avaliação.')}${p('Agrupada', 'A nota só aparece quando houver 5 avaliações.')}${p('Sem data exata', 'Aparece só o trimestre: out–dez/2026.')}${p('Você controla', 'Dá para apagar depois em Perfil › Minhas avaliações.')}
      <div class="divider" style="margin:20px 0 12px"></div>
      <div class="t-body-s muted" style="font-weight:500">Opcional</div>
      <label class="list-row" style="padding-left:0"><span class="txt"><span class="l1" style="display:block">Atrasar a publicação em 30 dias</span><span class="l2">Mais proteção se você foi a única pessoa trans atendida nesse período.</span></span>
        <span class="switch"><input type="checkbox" data-change="atrasar" ${a.atrasar ? 'checked' : ''} aria-label="Atrasar a publicação em 30 dias"><span class="track"></span><span class="thumb"></span></span></label>
    </div></div>
    <div class="bottom-bar"><button class="btn filled block" data-act="avaliar-enviar">${ic('lock', 'fill')}Enviar anonimamente</button></div>`;
  }
};

/* H10 Avaliação recebida */
SCREENS.H10 = {
  tab: 'buscar', render: (p) => `
  <div class="scroll"><div class="done" style="padding-top:88px">
    <div class="bubble">${ic('check', 's48')}</div><h1>Avaliação recebida</h1>
    <p>Ela ajuda outras pessoas a saber antes, não depois.</p>
    <div class="note" style="text-align:left">${ic('calendar_month', 'fill')}<span>Vai aparecer no lote de ${p.lote}, junto com as outras avaliações.</span></div>
    <button class="btn filled block" style="margin-top:24px" data-act="back">Voltar ao perfil</button>
  </div></div>`
};

/* H11 Adicionar serviço 1 de 3 (H11b = local confirmado) */
function iniciarCadastro() { if (!S.servicoDraft) S.servicoDraft = { endereco: '', confirmado: false, nome: '', tipo: 'ong', ofertas: [], comoEntrar: '', erroNome: false }; }
SCREENS.H11 = {
  tab: 'contribuir', render: () => {
    iniciarCadastro();
    const d = S.servicoDraft;
    return `${appbar({ left: 'close', leftAct: 'fechar-cadastro', title: 'Adicionar serviço', step: '1 de 3' })}
    <div class="scroll"><div class="pad" style="padding-top:4px">
      <h1 class="h-title" style="font-size:24px">Onde fica o serviço?</h1>
      <div class="field has-lead"><input id="end" value="${esc(d.endereco)}" placeholder="Ex.: Rua da República, 575" data-input="endereco" autocomplete="off"><label for="end">Endereço ou nome do lugar</label><span class="lead">${ic('search')}</span></div>
      <div class="map" style="height:250px;border-radius:16px;margin-top:16px" data-act="mapa-cadastro">
        <div class="park" style="left:250px;top:140px;width:130px;height:100px"></div>
        <div class="road" style="left:0;top:60px;width:412px;height:14px"></div><div class="road" style="left:0;top:180px;width:412px;height:12px"></div>
        <div class="road" style="left:70px;top:0;width:12px;height:300px"></div><div class="road" style="left:270px;top:0;width:16px;height:300px"></div>
        <div style="position:absolute;left:50%;top:84px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px">
          <div style="width:48px;height:48px;border-radius:50%;border:2px dashed var(--primary);display:grid;place-items:center;background:${d.confirmado ? 'var(--primary)' : 'rgba(255,255,255,.6)'};color:${d.confirmado ? '#fff' : 'var(--primary)'}">${ic(d.confirmado ? 'check' : 'add_location_alt', 'fill s28')}</div>
          <span class="mini-chip" style="background:var(--inverse-surface);color:var(--inverse-on-surface)">${d.confirmado ? 'Local confirmado' : 'Arraste o mapa até o pino'}</span>
        </div>
      </div>
      ${d.confirmado
        ? `<div class="note" style="margin-top:14px">${ic('location_on', 'fill')}<span><b style="font-weight:500">${esc(d.endereco || 'R. da República, 575 · Cidade Baixa')}</b><br><span class="t-body-s muted">Endereço aproximado. Confira se está certo.</span></span></div>`
        : `<div class="note" style="margin-top:14px">${ic('check_circle', 'fill')}<span>Nenhum serviço parecido a 500 m<br><span class="t-body-s muted">Conferimos para não duplicar</span></span></div>
           <div class="t-body-s muted" style="display:flex;gap:6px;align-items:center;margin-top:10px">${ic('lock', 's16')}Qualquer pessoa pode adicionar. Seu nome não aparece.</div>`}
    </div></div>
    <div class="bottom-bar">${d.confirmado
      ? `<div class="btn-row"><button class="btn outlined neutral" data-act="cad-ajustar">Ajustar</button><button class="btn filled" data-act="cad-proximo">Próximo</button></div>`
      : `<button class="btn filled block" data-act="cad-confirmar">Confirmar local</button>`}</div>`;
  }
};

/* H12 Adicionar serviço 2 de 3 */
SCREENS.H12 = {
  tab: 'contribuir', render: () => {
    const d = S.servicoDraft;
    return `${appbar({ title: 'Adicionar serviço', step: '2 de 3' })}
    <div class="scroll"><div class="pad" style="padding-top:4px">
      <h1 class="h-title" style="font-size:24px">O que você sabe?</h1>
      <p class="t-body-m muted" style="margin:6px 0 0">Preencha o que souber. Só o nome é obrigatório.</p>
      <div class="field ${d.erroNome ? 'err' : ''}"><input id="nome-serv" value="${esc(d.nome)}" placeholder="Ex.: Coletivo Transmasculino POA" data-input="nome" autocomplete="off"><label for="nome-serv">Nome do serviço *</label>${d.erroNome ? '<div class="help">Informe o nome do serviço para continuar.</div>' : ''}</div>
      <div class="sub-label">Tipo</div>
      <div class="seg">${[['sus', 'SUS'], ['ong', 'ONG / coletivo'], ['outro', 'Outro']].map(([k, l]) => `<button data-act="cad-tipo" data-t="${k}" aria-pressed="${d.tipo === k}">${d.tipo === k ? ic('check') : ''}${l}</button>`).join('')}</div>
      <div class="sub-label">O que oferece</div>
      <div class="checks-grid">${OFERTAS.map(o => `<label class="check"><input type="checkbox" data-change="oferta" value="${o}" ${d.ofertas.includes(o) ? 'checked' : ''}><span class="box"></span>${o}</label>`).join('')}</div>
      <div class="field"><input id="como" value="${esc(d.comoEntrar)}" placeholder="Ex.: encontros às quintas, 19h" data-input="comoEntrar" autocomplete="off"><label for="como">Como entrar / horários</label></div>
      <div class="note" style="margin-top:16px;align-items:center"><div style="flex:1">${selo('comunitario', false)}<div class="t-body-s muted" style="margin-top:6px">Vai aparecer assim até 3 pessoas confirmarem.</div></div>
        <button class="icon-btn" data-act="ov" data-ov="O8" aria-label="O que é o selo">${ic('info')}</button></div>
    </div></div>
    <div class="bottom-bar"><button class="btn filled block" data-act="cad-revisar">Revisar</button></div>`;
  }
};

/* H13 Revisar */
SCREENS.H13 = {
  tab: 'contribuir', render: () => {
    const d = S.servicoDraft;
    const tipoTxt = { sus: 'Serviço público (SUS) · gratuito', ong: 'ONG / coletivo · gratuito', outro: 'Outro tipo de serviço' }[d.tipo];
    return `${appbar({ title: 'Revisar', step: '3 de 3' })}
    <div class="scroll"><div class="pad" style="padding-top:4px">
      ${d.ofertas.length ? '' : `<div class="note warn" style="display:block;padding:14px 16px 6px"><div style="display:flex;gap:12px">${ic('warning', 'fill s20')}<span>Você não marcou o que o serviço oferece. Sem isso, ele não aparece em buscas como "psicologia".</span></div><button class="btn text" style="margin-left:20px" data-act="back">Marcar agora</button></div>`}
      <div class="t-body-m muted" style="margin:18px 0 10px">Como vai aparecer</div>
      <div class="card"><div class="row1"><span class="name">${esc(d.nome)}</span><span class="dist">1,2 km</span></div>
        <div style="margin-top:8px">${selo('comunitario', false)}</div><div class="meta">${tipoTxt}</div>
        <div class="meta">Oferece: ${d.ofertas.length ? d.ofertas.join(', ').toLowerCase() : 'nada marcado'}</div>
        ${d.comoEntrar ? `<div class="meta">Como entrar: ${esc(d.comoEntrar)}</div>` : ''}</div>
      <div class="note" style="margin-top:14px">${ic('lock', 'fill')}<span>Seu nome não aparece. É informação sobre o serviço, não sobre você.</span></div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px"><span class="t-body-s muted">Comunitário → confirmado → oficial</span><button class="btn text" data-act="ov" data-ov="O8">Como funciona</button></div>
    </div></div>
    <div class="bottom-bar"><div class="btn-row"><button class="btn outlined neutral" data-act="back">Editar</button><button class="btn filled" data-act="cad-publicar">Publicar</button></div></div>`;
  }
};

/* H14 Ficha comunitária */
SCREENS.H14 = {
  tab: 'perfil', render: (p) => {
    const l = lugar(p.id);
    const meu = l.meu;
    return `${appbar({ left: p.novo ? 'close' : 'back', title: 'Serviço' })}
    <div class="scroll"><div class="pad" style="padding-top:4px">
      <h1 class="h-title" style="font-size:24px">${esc(l.nome)}</h1>
      <div class="t-body-m muted" style="margin:4px 0 8px">${l.resumo} · ${km(l)}</div>
      ${selo(S.reivindicados.includes(l.id) ? 'comunitario' : (l.selo || 'comunitario'))}
      ${S.reivindicados.includes(l.id) ? `<div class="t-body-s" style="margin-top:8px;color:var(--primary)">${ic('hourglass_top', 's16')} Pedido de registro oficial em análise</div>` : ''}
      <div class="note" style="display:block;margin-top:16px"><div class="t-title-m">${l.confirmacoes || 0} de 3 confirmações</div>
        <div class="progress-line"><i style="width:${(l.confirmacoes || 0) / 3 * 100}%"></i></div>
        <div class="t-body-s muted">Quando 3 pessoas que foram ao local confirmarem, o selo muda para "Confirmado".</div></div>
      <div class="sec-title">${ic('add_box', 'fill')}O que oferece</div>
      ${l.oferece.length ? `<div class="chips">${l.oferece.map(o => `<span class="mini-chip">${o.toLowerCase()}</span>`).join('')}</div>` : `<div class="t-body-l">Ninguém informou ainda.</div>`}
      <button class="btn tonal" style="margin-top:12px" data-act="ov" data-ov="OFERTAS" data-id="${l.id}">${ic('edit')}${l.oferece.length ? 'Editar o que oferece' : 'Sei o que oferece'}</button>
      <div class="sec-title">${ic('location_on', 'fill')}Onde</div><div class="t-body-l">${esc(l.endereco)}</div>
      <div class="sec-title">${ic('directions', 'fill')}Como entrar</div><div class="t-body-l">${l.comoEntrar ? esc(l.comoEntrar) : 'Não informado'}</div>
      <div class="btn-row" style="margin-top:20px">
        ${meu ? '' : `<button class="btn tonal" data-act="confirmar" data-id="${l.id}">${ic('check')}Confirmar</button>`}
        <button class="btn outlined neutral" data-act="ov" data-ov="O14" data-id="${l.id}">${ic('edit')}Mudou ou fechou</button>
      </div>
      ${meu ? `<p class="t-body-s muted" style="margin:10px 0 0">Você adicionou este serviço. As confirmações vêm de outras pessoas que foram ao local.</p>` : ''}
    </div></div>
    ${p.novo ? `<div class="bottom-bar"><button class="btn filled block" data-act="inicio">${ic('home', 'fill')}Voltar ao início</button></div>` : ''}`;
  }
};

/* H15 Salvos */
SCREENS.H15 = {
  tab: 'salvos', render: () => {
    const itens = S.salvos.map(lugar).filter(Boolean);
    const profs = itens.filter(l => l.tipo === 'prof'), outros = itens.filter(l => l.tipo !== 'prof');
    return `<div class="scroll"><div class="pad">
      <h1 class="h-display" style="margin-top:4px">Salvos</h1>
      <div class="note" style="margin-top:12px">${ic('cloud_off', 'fill')}<span>Salvos ficam só neste aparelho e abrem mesmo sem internet.</span></div>
      ${!itens.length ? `<div class="empty"><div class="bubble">${ic('favorite', 's40')}</div><h2>Nada salvo ainda</h2><p>Toque no ♡ no perfil de um profissional ou serviço para guardar aqui.</p></div>` : ''}
      ${profs.length ? `<div class="section-label">Profissionais</div>${profs.map(l => cardLugar(l)).join('')}` : ''}
      ${outros.length ? `<div class="section-label">Serviços públicos e coletivos</div>${outros.map(l => cardLugar(l)).join('')}` : ''}
    </div></div>${navbar('salvos')}`;
  }
};

/* H16 Perfil e privacidade (H16b = PIN ativo) · HE07, HE08, HE18 */
SCREENS.H16 = {
  tab: 'perfil', render: () => {
    const pv = S.priv;
    const row = (k, icon, l1, l2, on, l2on) => `<button class="list-row" role="switch" aria-checked="${on}" data-act="priv" data-k="${k}">${ic(icon)}<span class="txt"><span class="l1" style="display:block">${l1}</span><span class="l2 ${on && l2on ? 'on' : ''}">${on && l2on ? l2on : l2}</span></span>${sw(on)}</button>`;
    return `<div class="scroll"><div class="pad">
      <h1 class="h-display" style="margin-top:4px">Perfil e privacidade</h1>
      <div class="note mint" style="margin-top:12px">${ic('shield', 'fill')}<span>Sem cadastro obrigatório. Avaliar não pede seu nome.</span></div>
      <div class="group-title">Privacidade</div>
      ${row('discreto', 'calendar_month', 'Modo discreto', 'Ícone e nome do app viram "Agenda"', pv.discreto, 'Ligado · o app aparece como "Agenda"')}
      ${row('notif', 'notifications_off', 'Notificações sem conteúdo', 'Só aparece "Você tem um lembrete"', pv.notif)}
      ${row('pin', 'lock', 'Bloquear com PIN', pv.pin ? 'Desligado · PIN já criado' : 'Pede um PIN de 4 dígitos ao abrir o app', pv.pinAtivo, 'Ativo · pede PIN ao abrir')}
      ${pv.pin ? `<button class="list-row" data-act="alterar-pin">${ic('password')}<span class="txt"><span class="l1" style="display:block">Alterar PIN</span><span class="l2">Escolher outro PIN de 4 dígitos</span></span>${ic('chevron_right', 'chev')}</button>` : ''}
      ${row('prints', 'screenshot_monitor', 'Impedir prints da tela', 'Ninguém tira print do que você vê aqui', pv.prints)}
      <div class="divider" style="margin-top:16px"></div>
      <div class="group-title">Minhas contribuições</div>
      <button class="list-row" data-act="go" data-to="H18">${ic('star')}<span class="txt"><span class="l1">Minhas avaliações (${S.minhasAvals.length})</span></span>${ic('chevron_right', 'chev')}</button>
      <button class="list-row" data-act="go" data-to="H19">${ic('add_location_alt')}<span class="txt"><span class="l1">Serviços que adicionei (${S.meusServicos.length})</span></span>${ic('chevron_right', 'chev')}</button>
      <div class="divider" style="margin-top:12px"></div>
      <div class="group-title">Para profissionais e serviços</div>
      <button class="tile-row" data-act="go" data-to="H17">${ic('work', 'fill')}<span class="txt"><span class="l1" style="display:block">Sou profissional</span><span class="l2">Cadastrar perfil gratuito</span></span>${ic('chevron_right')}</button>
      <button class="tile-row" data-act="go" data-to="H20">${ic('account_balance', 'fill')}<span class="txt"><span class="l1" style="display:block">Respondo por um serviço público</span><span class="l2">Reivindicar o registro e virar "oficial"</span></span>${ic('chevron_right')}</button>
    </div></div>${navbar('perfil')}`;
  }
};

/* H17 Cadastro de profissional */
SCREENS.H17 = {
  tab: 'perfil', render: () => {
    const d = S.profDraft || (S.profDraft = { nome: '', prof: '', reg: '', conv: [], end: '', online: false, erro: false });
    const f = (k, id, label, ph) => `<div class="field ${d.erro && !d[k] && (k === 'nome' || k === 'prof') ? 'err' : ''}"><input id="${id}" value="${esc(d[k])}" placeholder="${ph}" data-input="prof:${k}" autocomplete="off"><label for="${id}">${label}</label>${d.erro && !d[k] && (k === 'nome' || k === 'prof') ? '<div class="help">Campo obrigatório</div>' : ''}</div>`;
    return `${appbar({ left: 'close', title: 'Cadastro de profissional' })}
    <div class="scroll"><div class="pad" style="padding-top:4px">
      <div class="note mint">${ic('star', 'fill')}<span>Gratuito, sempre. Quem aparece aqui não é quem pode pagar.</span></div>
      ${f('nome', 'pf-nome', 'Nome profissional *', 'Ex.: Dra. Ana Souza')}${f('prof', 'pf-prof', 'Profissão / especialidade *', 'Ex.: Endocrinologia')}${f('reg', 'pf-reg', 'Registro (CRM, CRP, OAB…)', 'Ex.: CRM-RS 00000')}
      <div class="sub-label">Convênios aceitos</div>
      <div class="chips">${CONVENIOS.map(c => `<button class="chip ${d.conv.includes(c) ? 'sel' : ''}" data-act="pf-conv" data-c="${c}" aria-pressed="${d.conv.includes(c)}">${d.conv.includes(c) ? ic('check') : ''}${c}</button>`).join('')}</div>
      ${f('end', 'pf-end', 'Endereço', 'Rua, número e bairro')}
      <label class="check" style="margin-top:8px"><input type="checkbox" data-change="pf-online" ${d.online ? 'checked' : ''}><span class="box"></span>Atende online</label>
      <p class="t-body-s muted" style="margin:8px 0 0">As avaliações de acolhimento aparecem no seu perfil. Você não pode apagá-las, mas pode contestar.</p>
    </div></div>
    <div class="bottom-bar"><button class="btn filled block" data-act="pf-enviar">Enviar para verificação</button></div>`;
  }
};

/* H18 Minhas avaliações (H18b = vazia) */
SCREENS.H18 = {
  tab: 'perfil', render: () => `
  ${appbar({ title: 'Minhas avaliações' })}
  <div class="scroll"><div class="pad" style="padding-top:4px">
    <div class="note">${ic('lock', 'fill')}<span>Só você vê esta lista. Ela fica guardada neste aparelho, sem ligação com seu nome.</span></div>
    ${S.minhasAvals.length ? S.minhasAvals.map((a, i) => {
      const l = lugar(a.id);
      return `<div class="card" style="margin-top:14px"><div class="row1"><span class="name">${l.nome}</span><span class="mini-chip neutral">Aguardando o lote</span></div>
        <div class="meta">${l.esp[0]} · aparece no lote de ${a.lote}</div>
        <div class="chips">${CRITERIOS.map(c => `<span class="mini-chip">${c.resumo}: ${a.resp[c.k].toLowerCase()}</span>`).join('')}</div>
        <button class="btn outlined neutral block" style="margin-top:12px" data-act="apagar-aval" data-i="${i}">${ic('cancel', 'fill')}Apagar avaliação</button></div>`;
    }).join('') + `<p class="t-body-s muted">Apagar remove a avaliação do perfil de vez. Ninguém é avisado.</p>`
    : `<div class="empty"><div class="bubble">${ic('star', 's40')}</div><h2>Nenhuma avaliação por aqui</h2><p>Depois de uma consulta, avalie pelo perfil do profissional. Sua avaliação ajuda outras pessoas a saber antes.</p></div>`}
  </div></div>`
};

/* H19 Serviços que adicionei */
SCREENS.H19 = {
  tab: 'perfil', render: () => `
  ${appbar({ title: 'Serviços que adicionei' })}
  <div class="scroll"><div class="pad" style="padding-top:4px">
    <div class="note">${ic('lock', 'fill')}<span>Seu nome não aparece em nenhum serviço que você adicionou.</span></div>
    ${S.meusServicos.map(l => `<button class="card" style="margin-top:14px" data-act="abrir" data-id="${l.id}"><div class="row1"><span class="name">${esc(l.nome)}</span>${ic('chevron_right', 'muted')}</div>
      <div style="margin-top:8px">${selo('comunitario', false)}</div>
      <div class="meta">Adicionado em ${l.adicionadoEm} · ${l.confirmacoes || 0} de 3 confirmações</div>
      <div class="progress-line"><i style="width:${(l.confirmacoes || 0) / 3 * 100}%"></i></div>
      ${l.oferece.length ? '' : `<div class="t-body-s" style="color:var(--on-warn);display:flex;gap:6px;align-items:center">${ic('warning', 'fill s16')}Falta informar o que o serviço oferece</div>`}</button>`).join('')}
    <p class="t-body-s muted" style="margin-top:14px">Quando 3 pessoas confirmarem, o selo muda para "Confirmado". Se você responde pelo serviço, pode reivindicar o registro no Perfil.</p>
  </div></div>`
};

/* H20–H22 Reivindicar registro */
SCREENS.H20 = {
  tab: 'perfil', render: () => {
    const q = norm(S._reivQ || '');
    const lista = [...S.meusServicos, lugar('juridico')].filter(l => !q || norm(l.nome).includes(q));
    const amb = !q || norm('ambulatorio trans').includes(q);
    return `${appbar({ left: 'close', title: 'Reivindicar registro', step: '1 de 3' })}
    <div class="scroll"><div class="pad" style="padding-top:4px">
      <h1 class="h-title" style="font-size:24px">Qual serviço você representa?</h1>
      <div class="note" style="margin-top:12px">${ic('verified', 'fill')}<span>Com o registro reivindicado, o selo vira "Oficial" e os dados passam a ser mantidos por vocês.</span></div>
      <label class="searchbar" style="margin-top:16px;flex:none">${ic('search')}<input id="reiv-q" value="${esc(S._reivQ || '')}" placeholder="Nome do serviço" data-input="reivQ" autocomplete="off"></label>
      ${lista.map(l => `<button class="card" style="margin-top:14px" data-act="reiv-escolher" data-id="${l.id}"><div class="row1"><span class="name">${esc(l.nome)}</span>${ic('chevron_right', 'muted')}</div><div style="margin-top:8px">${selo(l.selo || 'comunitario', false)}</div><div class="meta">${esc(l.endereco || l.resumo)}</div></button>`).join('')}
      ${amb ? `<div class="card" style="margin-top:14px;opacity:.7"><div class="name">Ambulatório Trans · Porto Alegre</div><div style="margin-top:8px">${selo('oficial', false)}</div><div class="meta">Já é mantido pelo próprio serviço.</div></div>` : ''}
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:12px"><span class="t-body-m muted">Não está na lista?</span><button class="btn text" data-act="contribuir">${ic('add')}Adicionar serviço</button></div>
    </div></div>`;
  }
};
SCREENS.H21 = {
  tab: 'perfil', render: () => {
    const d = S.reivDraft; const l = lugar(d.id);
    const f = (k, label, ph, type = 'text') => `<div class="field ${d.erro && d.req?.includes(k) ? 'err' : ''}"><input id="rv-${k}" type="${type}" value="${esc(d[k])}" placeholder="${ph}" data-input="reiv:${k}" autocomplete="off"><label for="rv-${k}">${label}</label>${d.erro && d.req?.includes(k) ? `<div class="help">${k === 'email' && d[k] ? 'E-mail inválido' : 'Campo obrigatório'}</div>` : ''}</div>`;
    return `${appbar({ title: 'Reivindicar registro', step: '2 de 3' })}
    <div class="scroll"><div class="pad" style="padding-top:4px">
      <h1 class="h-title" style="font-size:24px">Comprove o vínculo</h1>
      <div class="t-title-s primary-text" style="margin-top:6px">${esc(l.nome)}</div>
      ${f('nome', 'Seu nome *', 'Como você assina pelo serviço')}${f('funcao', 'Função no serviço', 'Ex.: coordenação, recepção')}${f('email', 'E-mail institucional *', 'nome@servico.org.br', 'email')}${f('cnpj', 'CNES ou CNPJ (se tiver)', 'Ajuda a conferir mais rápido')}
      <div class="note" style="margin-top:16px">${ic('shield', 'fill')}<span>Pedimos isso para que ninguém se passe pelo serviço. Esses dados não aparecem no app.</span></div>
      <label class="check" style="margin-top:8px"><input type="checkbox" data-change="reiv-decl" ${d.decl ? 'checked' : ''}><span class="box"></span>Declaro que respondo por este serviço</label>
    </div></div>
    <div class="bottom-bar"><button class="btn filled block" data-act="reiv-enviar" ${d.decl ? '' : 'disabled'}>Enviar pedido</button>${d.decl ? '' : '<div class="hint">Marque a declaração para enviar.</div>'}</div>`;
  }
};
SCREENS.H22 = {
  tab: 'perfil', render: () => `
  <div class="scroll"><div class="done" style="padding-top:56px">
    <div class="bubble" style="background:var(--selo-oficial);color:var(--selo-oficial-on)">${ic('verified_user', 'fill s48')}</div><h1>Pedido enviado</h1>
    <p>Vamos conferir o vínculo em até 5 dias úteis e avisar pelo e-mail informado.</p>
    <div class="note" style="display:block;text-align:left;padding:16px"><div class="t-title-m">Quando for aprovado</div>
      <div style="display:flex;align-items:center;gap:8px;margin:10px 0 4px">${selo('comunitario', false, true)}${ic('chevron_right', 's20 muted')}${selo('oficial', false, true)}</div>
      ${['Vocês editam horários, oferta e forma de entrada', 'As mudanças aparecem na hora, sem esperar 3 confirmações', 'A comunidade continua podendo avisar se algo mudou'].map(t => `<div class="tick" style="font-size:14px;line-height:20px">${ic('check')}<span>${t}</span></div>`).join('')}</div>
    <button class="btn filled block" style="margin-top:24px" data-act="back">Voltar ao perfil</button>
  </div></div>`
};

/* ================= overlays ================= */
const OVERLAYS = {};
const sheet = (inner, label) => `<div class="scrim" data-act="scrim"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${label}"><div class="handle"></div>${inner}</div>`;
const dialog = (title, text, actions, icon) => `<div class="scrim" data-act="scrim"></div><div class="dialog" role="alertdialog" aria-modal="true" aria-label="${esc(title)}">${icon ? `<span class="dlg-icon">${ic(icon, 's28')}</span>` : ''}<h2>${title}</h2><p>${text}</p><div class="dlg-actions">${actions}</div></div>`;

/* O1 Filtros · HE04: tocar dentro nunca fecha, Limpar zera e mantém aberto */
OVERLAYS.O1 = (p) => {
  const d = S._draftFiltros;
  const n = resultados(d).length;
  const segC = (k) => `<button class="chip ${d.seg.includes(k) ? 'sel' : ''}" data-act="f-seg" data-k="${k}" aria-pressed="${d.seg.includes(k)}">${d.seg.includes(k) ? ic('check') : ''}${SEG_LABEL[k]}</button>`;
  return sheet(`<div class="sheet-head"><h2>Filtros</h2><button class="btn text" data-act="f-limpar">Limpar</button></div>
  <div class="sheet-body">
    <div class="sub-label" style="color:var(--on-surface);margin-top:8px">Tipo de atendimento</div>
    <div class="seg tall">${[['todos', 'Todos'], ['convenio', 'Convênio'], ['sus', 'SUS']].map(([k, l]) => `<button data-act="f-tipo" data-k="${k}" aria-pressed="${d.tipo === k}">${d.tipo === k ? ic('check') : ''}${l}</button>`).join('')}</div>
    <div class="field"><select id="f-esp" data-change="f-esp"><option value="">Todas</option>${ESPECIALIDADES.map(e => `<option ${d.esp === e ? 'selected' : ''}>${e}</option>`).join('')}</select><label for="f-esp">Especialidade</label><span class="trail" style="pointer-events:none;padding:12px">${ic('arrow_drop_down')}</span></div>
    <div class="field"><select id="f-conv" data-change="f-conv" ${d.tipo === 'sus' ? 'disabled' : ''}><option value="">Qualquer convênio ou particular</option>${CONVENIOS.map(c => `<option ${d.convenio === c ? 'selected' : ''}>${c}</option>`).join('')}</select><label for="f-conv">Convênio</label><span class="trail" style="pointer-events:none;padding:12px">${ic('arrow_drop_down')}</span></div>
    <div class="sub-label" style="color:var(--on-surface)">Segurança</div>
    <div class="chips">${segC('nome')}${segC('pron')}${segC('5+')}${segC('online')}</div>
    <div style="display:flex;justify-content:space-between;margin-top:20px" class="t-label"><span>Distância</span><span class="primary-text">até ${d.dist} km</span></div>
    <input type="range" min="2" max="50" step="1" value="${d.dist}" data-input="f-dist" aria-label="Distância máxima em km" style="width:100%;accent-color:var(--primary);margin:10px 0">
    <div style="display:flex;align-items:center;gap:8px;margin-top:6px"><span class="t-body-m muted" style="width:80px">a partir de</span>
      ${[['minha', 'Minha localização'], ['rodoviaria', 'Rodoviária']].map(([k, l]) => `<button class="chip ${d.origem === k ? 'sel' : ''}" data-act="f-origem" data-k="${k}">${d.origem === k ? ic('check') : ''}${l}</button>`).join('')}</div>
    <div style="display:flex;align-items:center;gap:8px;margin-top:10px"><span class="t-body-m muted" style="width:80px">Ordenar por</span>
      ${[['dist', 'Distância'], ['avals', 'Mais avaliações']].map(([k, l]) => `<button class="chip ${d.ordem === k ? 'sel' : ''}" data-act="f-ordem" data-k="${k}">${d.ordem === k ? ic('check') : ''}${l}</button>`).join('')}</div>
  </div>
  <div class="actions"><button class="btn filled block" data-act="f-aplicar">${n ? `Ver ${n} resultado${n === 1 ? '' : 's'}` : 'Nenhum resultado: ajuste os filtros'}</button></div>`, 'Filtros');
};

/* O2 Contatar · HE09: cada canal tem o seu diálogo */
OVERLAYS.O2 = (p) => {
  const l = lugar(p.id);
  const op = (canal, icon, l1, l2) => `<button class="option-row" data-act="canal" data-canal="${canal}" data-id="${l.id}">${ic(icon)}<span class="txt"><span class="l1" style="display:block">${l1}</span><span class="l2">${l2}</span></span>${ic('chevron_right')}</button>`;
  return sheet(`<div class="sheet-head"><h2>Contatar ${l.nome}</h2><button class="icon-btn" data-act="swap" data-ov="O13" data-id="${l.id}" aria-label="O que acontece ao contatar">${ic('info')}</button></div>
    ${op('whatsapp', 'chat', 'WhatsApp', l.whatsapp)}${op('tel', 'call', 'Ligar', l.tel)}${op('site', 'language', 'Site ou formulário online', l.site)}
    <div class="actions"><button class="btn text block" data-act="close">Cancelar</button></div>`, 'Contatar');
};
OVERLAYS.O13 = (p) => dialog('Nada é enviado em seu nome', 'A Rede Segura só abre o aplicativo de contato. Você escolhe se quer contar que viu o perfil aqui.',
  `<button class="btn text" data-act="swap" data-ov="O2" data-id="${p.id}">Voltar</button><button class="btn text" data-act="close">Entendi</button>`);

/* O3 Sair do app · HE09 e HE10 */
const CANAIS = {
  whatsapp: (l, p) => ['Abrir o WhatsApp?', `Você vai sair da Rede Segura e abrir uma conversa com ${p.numero || l.whatsapp}. Nada é enviado em seu nome: você decide se conta que viu o perfil aqui.`, 'Abrir', 'o WhatsApp'],
  tel: (l) => [`Ligar para ${l.tel}?`, 'O app de telefone vai abrir com o número digitado. Nada é enviado em seu nome.', 'Ligar', 'o app de telefone'],
  site: (l) => ['Abrir o site?', `Você vai sair da Rede Segura e abrir ${l.site} no navegador.`, 'Abrir site', 'o navegador'],
  form: () => ['Abrir o formulário online?', 'Você vai sair da Rede Segura e abrir o formulário da Escuta Inicial no site da Prefeitura. Preencha quando puder.', 'Abrir formulário', 'o formulário da Prefeitura']
};
OVERLAYS.O3 = (p) => {
  const l = lugar(p.id) || {};
  const [t, d, ok] = CANAIS[p.canal](l, p);
  return dialog(t, d, `<button class="btn text" data-act="close">Cancelar</button><button class="btn text" data-act="sair-app" data-canal="${p.canal}" data-id="${p.id || ''}">${ok}</button>`, 'open_in_new');
};

/* O8 Selos */
OVERLAYS.O8 = () => sheet(`<h2>O que significam os selos</h2>
  <div class="sheet-body"><p class="lead-text">O selo mostra quanto dá para confiar na informação. Quem decide é você.</p>
  ${[['comunitario', 'Alguém da comunidade adicionou. Ainda não foi confirmado: vale ligar antes de ir.'], ['confirmado', 'Pelo menos 3 pessoas que foram ao local confirmaram que está certo.'], ['oficial', 'O próprio serviço reivindicou o registro e mantém os dados.']].map(([s, t]) => `<div style="margin-top:16px">${selo(s, false)}<div class="t-body-m" style="margin-top:6px">${t}</div></div>`).join('')}
  <div class="divider" style="margin:18px 0 6px"></div><div class="t-title-s" style="margin-bottom:6px">No mapa</div>
  ${[['', 'person', 'Profissional'], ['sus', 'add_box', 'Serviço público (SUS)'], ['ong', 'groups', 'Coletivo ou ONG']].map(([c, i, t]) => `<div style="display:flex;align-items:center;gap:12px;margin-top:10px"><span class="pin ${c}" style="position:static;margin:0;width:28px;height:28px;border-width:0">${ic(i, 'fill s16')}</span><span class="t-body-m">${t}</span></div>`).join('')}
  </div><div class="actions"><button class="btn filled block" data-act="close">Entendi</button></div>`, 'O que significam os selos');

/* O9 Como funcionam as avaliações */
OVERLAYS.O9 = () => sheet(`<h2>Como protegemos quem avalia</h2><div class="sheet-body">
  ${[['lock', 'Anônima', 'Nenhum nome ou perfil fica ligado à avaliação.'], ['group', 'Só aparece junto com outras', 'A nota fica oculta até o profissional ter 5 avaliações.'], ['calendar_month', 'Sem data exata', 'Mostramos só o trimestre, por exemplo out–dez/2026.'], ['edit', 'Você controla', 'Dá para apagar depois em Perfil › Minhas avaliações.']].map(([i, t, d]) => `<div style="display:flex;gap:14px;margin-top:16px">${ic(i, 'primary-text')}<div><div class="t-title-m">${t}</div><div class="t-body-m muted">${d}</div></div></div>`).join('')}
  <p class="t-body-s muted" style="margin:18px 0 0">Por que só critérios e não texto livre? Critérios são verificáveis, protegem quem avalia e mostram ao profissional o que melhorar.</p>
  </div><div class="actions"><button class="btn filled block" data-act="close">Entendi</button></div>`, 'Como protegemos quem avalia');

/* O14 Mudou ou fechou */
OVERLAYS.O14 = (p) => {
  const d = S._mudou || (S._mudou = { itens: [], texto: '' });
  const ok = d.itens.length || d.texto.trim();
  return sheet(`<h2>O que mudou?</h2><div class="sheet-body"><p class="lead-text">Marque o que você sabe. Outras pessoas vão confirmar antes de mudarmos a ficha.</p>
    <div class="chips" style="margin-top:14px">${['Mudou de endereço', 'Mudou o horário', 'Deixou de oferecer algo', 'Fechou'].map(c => `<button class="chip ${d.itens.includes(c) ? 'sel' : ''}" data-act="mudou-item" data-c="${c}" aria-pressed="${d.itens.includes(c)}">${d.itens.includes(c) ? ic('check') : ''}${c}</button>`).join('')}</div>
    <div class="field"><input id="mudou-txt" value="${esc(d.texto)}" placeholder="Ex.: agora atende às quintas" data-input="mudou" autocomplete="off"><label for="mudou-txt">Conte o que mudou (opcional)</label></div></div>
    <div class="actions"><div class="btn-row"><button class="btn text" data-act="close">Cancelar</button><button class="btn filled" data-act="mudou-enviar" data-id="${p.id}" ${ok ? '' : 'disabled'}>Enviar</button></div></div>`, 'O que mudou');
};

/* O15 Escuta Inicial · HE10 */
OVERLAYS.O15 = () => sheet(`<h2>Fazer a Escuta Inicial</h2><p class="lead-text">É a porta de entrada do Ambulatório. Escolha como prefere:</p>
  <button class="option-row" data-act="canal" data-canal="form" data-id="amb">${ic('language')}<span class="txt"><span class="l1" style="display:block">Formulário online</span><span class="l2">Preencha quando puder · abre o site da Prefeitura</span></span>${ic('open_in_new', 's20')}</button>
  <button class="option-row" data-act="canal" data-canal="whatsapp" data-id="amb" data-numero="(51) 99506-9632">${ic('chat')}<span class="txt"><span class="l1" style="display:block">WhatsApp</span><span class="l2">(51) 99506-9632 · abre o WhatsApp</span></span>${ic('open_in_new', 's20')}</button>
  <button class="option-row" data-act="escuta-presencial">${ic('location_on')}<span class="txt"><span class="l1" style="display:block">Presencial</span><span class="l2">CS Santa Marta · seg a sex, 13h às 19h</span></span>${ic('chevron_right')}</button>
  <div class="actions"><button class="btn text block" data-act="close">Cancelar</button></div>`, 'Fazer a Escuta Inicial');

/* O5 Descartar avaliação · HE06 */
OVERLAYS.O5 = () => dialog('Descartar a avaliação?', 'Nada será enviado e as respostas marcadas serão apagadas. Você pode avaliar depois pelo perfil.',
  `<button class="btn text" data-act="close">Continuar avaliando</button><button class="btn text" data-act="avaliar-descartar">Descartar</button>`);

/* Diálogo genérico de confirmação */
OVERLAYS.DLG = (p) => dialog(p.title, p.text, `<button class="btn text" data-act="close">${p.cancel || 'Cancelar'}</button><button class="btn text" data-act="dlg-ok">${p.ok}</button>`);

/* O11 Criar PIN · HE08 */
OVERLAYS.O11 = () => dialog('Criar um PIN?', 'Ao abrir a Rede Segura, vamos pedir um PIN de 4 dígitos. Sem ele, ninguém vê o que tem aqui.',
  `<button class="btn text" data-act="close">Agora não</button><button class="btn text" data-act="swap" data-ov="PINSET">Criar PIN</button>`, 'lock');

/* Teclado do PIN (novo): digitar e confirmar */
OVERLAYS.PINSET = (p) => {
  const st = S._pin || (S._pin = { fase: 1, a: '', b: '', erro: '' });
  const atual = st.fase === 1 ? st.a : st.b;
  const titulo = st.fase === 1 ? (p.alterar ? 'Novo PIN' : 'Escolha um PIN') : 'Confirme o PIN';
  return sheet(`<h2 style="text-align:center">${titulo}</h2>
    <p class="lead-text" style="text-align:center">${st.fase === 1 ? '4 números que só você saiba. Evite datas de aniversário.' : 'Digite os mesmos 4 números de novo.'}</p>
    <div class="pin-dots" aria-label="${atual.length} de 4 dígitos">${[0, 1, 2, 3].map(i => `<i class="${i < atual.length ? 'on' : ''}"></i>`).join('')}</div>
    <div class="pin-msg ${st.erro ? 'err' : ''}" role="status">${st.erro || `Passo ${st.fase} de 2`}</div>
    <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-act="pin-dig" data-n="${n}">${n}</button>`).join('')}<button class="ghost" data-act="close" style="font-size:14px">Cancelar</button><button data-act="pin-dig" data-n="0">0</button><button class="ghost" data-act="pin-del" aria-label="Apagar dígito">${ic('backspace')}</button></div>
    <div style="height:8px"></div>`, 'Criar PIN');
};

/* Ofertas (editar o que um serviço comunitário oferece) */
OVERLAYS.OFERTAS = (p) => {
  const l = lugar(p.id);
  const sel = S._ofertas || (S._ofertas = l.oferece.map(o => o[0].toUpperCase() + o.slice(1)));
  return sheet(`<h2>O que o serviço oferece?</h2><p class="lead-text">Marque o que você sabe. Isso faz o serviço aparecer nas buscas.</p>
    <div class="checks-grid" style="margin-top:8px">${OFERTAS.map(o => `<label class="check"><input type="checkbox" data-change="ofertas-ov" value="${o}" ${sel.includes(o) ? 'checked' : ''}><span class="box"></span>${o}</label>`).join('')}</div>
    <div class="actions"><div class="btn-row"><button class="btn text" data-act="close">Cancelar</button><button class="btn filled" data-act="ofertas-salvar" data-id="${l.id}">Salvar</button></div></div>`, 'O que o serviço oferece');
};

/* Cidade · HE16 */
OVERLAYS.CIDADE = () => sheet(`<h2>Escolha a cidade</h2><p class="lead-text">Começamos por Porto Alegre. Outras cidades do RS chegam em breve.</p>
  ${CIDADES.map(c => `<button class="option-row" data-act="cidade" data-c="${c.nome}" ${c.ativa ? '' : 'aria-disabled="true"'}>${ic(S.cidade === c.nome ? 'radio_button_checked' : 'radio_button_unchecked')}<span class="txt"><span class="l1" style="display:block">${c.nome}</span>${c.ativa ? '' : '<span class="l2">Em breve</span>'}</span></button>`).join('')}
  <div class="pin-msg" id="cidade-msg" style="margin-top:8px"></div>
  <div class="actions"><button class="btn text block" data-act="close">Fechar</button></div>`, 'Escolha a cidade');

/* ================= render ================= */
function render(nav) {
  const t = top();
  const def = SCREENS[t.id];
  const vp = $('#viewport');
  const old = vp.firstElementChild;
  const sameScreen = old && old.dataset.key === keyOf(t);
  const scrollTop = sameScreen ? old.querySelector('.scroll')?.scrollTop : 0;
  const act = document.activeElement;
  const focusId = act && act.id && vp.contains(act) ? act.id : null;
  const focusOvId = act && act.id && $('#overlays').contains(act) ? act.id : null;
  const selStart = focusId || focusOvId ? act.selectionStart : null;

  if (!sameScreen || nav) {
    vp.innerHTML = `<section class="screen ${nav && animDir ? (animDir === 'back' ? 'anim-back' : 'anim-in') : ''}" data-key="${keyOf(t)}" data-screen="${t.id}">${def.render(t.params)}</section>`;
  } else {
    old.innerHTML = def.render(t.params);
    const sc = old.querySelector('.scroll'); if (sc) sc.scrollTop = scrollTop;
  }
  animDir = '';
  $('#overlays').innerHTML = overlays.map((o, i) => `<div class="overlay" data-ov-id="${o.id}" style="z-index:${i + 1}">${OVERLAYS[o.id](o.params)}</div>`).join('');
  const fid = focusId || focusOvId;
  if (fid) { const el = document.getElementById(fid); if (el) { el.focus(); try { if (selStart != null) el.setSelectionRange(selStart, selStart); } catch (e) { } } }
  $('#device').classList.toggle('discreto', S.priv.discreto);
  const tl = $('#app-title'); if (tl) tl.textContent = S.priv.discreto ? 'Agenda' : 'Rede Segura';
}
function keyOf(t) { return t.id + ':' + JSON.stringify(t.params); }

/* ================= ações ================= */
function buscar(q) {
  const r = resolverBusca(q);
  if (r.esp === 'SUS') { go('H07'); return; }
  S.busca = { q, nome: r.nome };
  S.filtros = { ...clone(FILTROS_PADRAO), esp: r.esp };
  S.modo = 'lista'; S.mapaSel = null;
  carregar(q);
}
function carregar(q) {
  if (top().id === 'E3') stack.pop();
  const replace = top().id === 'H03';
  go('E3', { q }, { replace });
  const meu = stack.length;
  setTimeout(() => { if (stack.length === meu && top().id === 'E3') go('H03', {}, { replace: true }); }, S.online ? 1000 : 500);
}

const ACT = {
  back: () => back(),
  close: () => closeOverlay(),
  scrim: () => closeOverlay(),
  inicio: () => resetTo('H01'),
  tab: (el) => goTab(el.dataset.tab),
  go: (el) => { if (el.dataset.to === 'H17') S.profDraft = null; if (el.dataset.to === 'H20') S._reivQ = ''; go(el.dataset.to); },
  ov: (el) => {
    const id = el.dataset.ov;
    if (id === 'O1') S._draftFiltros = clone(S.filtros);
    if (id === 'O14') S._mudou = null;
    if (id === 'OFERTAS') S._ofertas = null;
    openOverlay(id, { id: el.dataset.id });
  },
  swap: (el) => { if (el.dataset.ov === 'PINSET') S._pin = null; swapOverlay(el.dataset.ov, { id: el.dataset.id }); },
  'toast-x': () => { $('#toasts').innerHTML = ''; },
  'toast-acao': () => { const fn = $('#toasts')._acao; $('#toasts').innerHTML = ''; fn && fn(); },

  atalho: (el) => buscar(el.dataset.esp),
  'limpar-busca': () => { S.busca.q = ''; const i = $('#q-res'); if (i) { i.value = ''; i.focus(); } },
  abrir: (el) => {
    const l = lugar(el.dataset.id); if (!l) return;
    if (l.tipo === 'prof') go('H05', { id: l.id });
    else if (l.id === 'amb') go('H07');
    else go('H14', { id: l.id });
  },
  pino: (el, ev) => {
    ev.stopPropagation();
    if (top().id === 'H03') S.mapaSel = el.dataset.id;
    else if (stack.length === 1) S._mapaTabSel = el.dataset.id;
    else top().params = { ...top().params, sel: el.dataset.id };
    render();
  },
  'mapa-fundo': () => { },
  modo: (el) => { S.modo = el.dataset.m; render(); },
  'rm-filtro': (el) => {
    const k = el.dataset.k, f = S.filtros;
    if (k === 'esp') f.esp = null; else if (k === 'tipo') f.tipo = 'todos'; else if (k === 'convenio') f.convenio = null;
    else if (k === 'dist') f.dist = 20; else if (k.startsWith('seg:')) f.seg = f.seg.filter(s => s !== k.slice(4));
    render();
  },
  ampliar: () => { S.filtros.dist = 50; render(); toast('Distância ampliada para 50 km.'); },
  'limpar-filtros': () => { S.filtros = { ...clone(FILTROS_PADRAO), esp: S.filtros.esp }; render(); },
  retry: () => {
    S._tentando = true; render();
    setTimeout(() => {
      S._tentando = false;
      if (S.online) { S._aindaOffline = false; render(); toast('Conexão de volta. Resultados atualizados.'); }
      else { S._aindaOffline = true; render(); toast('Ainda sem internet. Você pode continuar usando os salvos.'); }
    }, 1200);
  },

  /* filtros (rascunho até aplicar) */
  'f-tipo': (el) => { S._draftFiltros.tipo = el.dataset.k; if (el.dataset.k === 'sus') S._draftFiltros.convenio = null; render(); },
  'f-seg': (el) => { const d = S._draftFiltros, k = el.dataset.k; d.seg = d.seg.includes(k) ? d.seg.filter(s => s !== k) : [...d.seg, k]; render(); },
  'f-origem': (el) => { S._draftFiltros.origem = el.dataset.k; render(); },
  'f-ordem': (el) => { S._draftFiltros.ordem = el.dataset.k; render(); },
  'f-limpar': () => { S._draftFiltros = { ...clone(FILTROS_PADRAO), esp: S._draftFiltros.esp }; render(); },
  'f-aplicar': () => {
    S.filtros = clone(S._draftFiltros);
    if (S.filtros.esp && !S.busca.q) S.busca.q = S.filtros.esp.toLowerCase();
    overlays = [];
    if (top().id !== 'H03') { S.modo = 'lista'; go('H03'); } else render();
  },

  /* perfil profissional e ficha */
  salvar: (el) => {
    const id = el.dataset.id;
    if (S.salvos.includes(id)) {
      S.salvos = S.salvos.filter(x => x !== id); render();
      toast('Removido dos salvos', { label: 'Desfazer', fn: () => { S.salvos.push(id); render(); } });
    } else {
      S.salvos.push(id); render();
      window.Teste?.marco('salvou:' + id);
      toast(id === 'amb' ? 'Serviço salvo' : 'Profissional salvo', { label: 'Ver salvos', fn: () => goTab('salvos') });
    }
  },
  'ver-mapa': (el) => go('H04', { sel: el.dataset.id }),
  canal: (el) => swapOverlay('O3', { id: el.dataset.id, canal: el.dataset.canal, numero: el.dataset.numero }),
  'sair-app': (el) => {
    const c = el.dataset.canal;
    overlays = []; render();
    window.Teste?.marco('contato:' + c);
    toast(`Protótipo: aqui abriria ${CANAIS[c](lugar(el.dataset.id) || {}, {})[3]}.`);
  },
  'escuta-presencial': () => { overlays = []; go('H04', { sel: 'amb' }); },
  confirmar: (el) => {
    const id = el.dataset.id;
    if (S.confirmados.includes(id)) { toast('Você já confirmou esta informação.'); return; }
    S.confirmados.push(id); render();
    window.Teste?.marco('confirmou:' + id);
    toast('Obrigado! Sua confirmação foi registrada.', { label: 'Desfazer', fn: () => { S.confirmados = S.confirmados.filter(x => x !== id); render(); } });
  },
  'mudou-item': (el) => { const d = S._mudou, c = el.dataset.c; d.itens = d.itens.includes(c) ? d.itens.filter(x => x !== c) : [...d.itens, c]; render(); },
  'mudou-enviar': (el) => {
    S.avisos.push({ id: el.dataset.id, ...S._mudou });
    window.Teste?.marco('aviso_mudanca:' + el.dataset.id + ':' + S._mudou.itens.join('|'));
    overlays = []; render();
    toast('Obrigado! Outras pessoas vão confirmar antes de mudarmos a ficha.');
  },

  /* avaliação · HE01, HE02, HE06 */
  avaliar: (el) => { S.avaliacao = { id: el.dataset.id, resp: {}, atrasar: false }; go('H08'); },
  'fechar-avaliacao': () => {
    if (Object.keys(S.avaliacao.resp).length) openOverlay('O5');
    else { S.avaliacao = null; back(); }
  },
  'avaliar-descartar': () => {
    S.avaliacao = null; overlays = [];
    popWhile(['H08', 'H09']); animDir = 'back'; onScreenChange('back');
    toast('Avaliação descartada. Nada foi enviado.');
  },
  'avaliar-continuar': () => go('H09'),
  'avaliar-enviar': () => {
    const a = S.avaliacao;
    const lote = a.atrasar ? 'jan–mar/2027' : 'out–dez/2026';
    S.minhasAvals.push({ id: a.id, resp: a.resp, lote });
    window.Teste?.marco('avaliacao_enviada:' + a.id);
    S.avaliacao = null;
    popWhile(['H08', 'H09']);
    go('H10', { lote });
  },
  'apagar-aval': (el) => openOverlay('DLG', { title: 'Apagar esta avaliação?', text: `Ela sai do perfil de ${lugar(S.minhasAvals[+el.dataset.i].id).nome} e não pode ser recuperada.`, ok: 'Apagar', fn: () => { S.minhasAvals.splice(+el.dataset.i, 1); overlays = []; render(); toast('Avaliação apagada'); } }),
  'dlg-ok': () => { const o = overlays[overlays.length - 1]; o.params.fn(); },

  /* cadastro comunitário · HE11 */
  contribuir: () => { S.servicoDraft = null; iniciarCadastro(); go('H11'); },
  'fechar-cadastro': () => {
    const d = S.servicoDraft;
    if (d && (d.endereco || d.confirmado || d.nome)) openOverlay('DLG', { title: 'Descartar o cadastro?', text: 'O que você preencheu será apagado.', ok: 'Descartar', cancel: 'Continuar', fn: () => { S.servicoDraft = null; overlays = []; back(); } });
    else { S.servicoDraft = null; back(); }
  },
  'mapa-cadastro': () => { },
  'cad-confirmar': () => { S.servicoDraft.confirmado = true; render(); },
  'cad-ajustar': () => { S.servicoDraft.confirmado = false; render(); },
  'cad-proximo': () => go('H12'),
  'cad-tipo': (el) => { S.servicoDraft.tipo = el.dataset.t; render(); },
  'cad-revisar': () => {
    const d = S.servicoDraft;
    if (!d.nome.trim()) { d.erroNome = true; render(); $('#nome-serv')?.focus(); return; }
    d.erroNome = false; go('H13');
  },
  'cad-publicar': () => {
    const d = S.servicoDraft;
    const novo = {
      id: 'serv' + Date.now(), tipo: d.tipo === 'sus' ? 'ong' : 'ong', nome: d.nome.trim(), selo: 'comunitario', esp: d.ofertas.includes('Psicologia') ? ['Psicologia'] : [],
      km: 1.2, resumo: d.tipo === 'sus' ? 'Serviço público (SUS) · gratuito' : d.tipo === 'ong' ? 'ONG / coletivo · gratuito' : 'Outro tipo de serviço',
      endereco: d.endereco || 'R. da República, 575 · Cidade Baixa', comoEntrar: d.comoEntrar, oferece: d.ofertas.map(o => o.toLowerCase()), confirmacoes: 0, adicionadoEm: 'dez/2026', meu: true, pos: { x: 290, y: 330 }
    };
    S.meusServicos.push(novo);
    S.servicoDraft = null;
    window.Teste?.marco('publicou_servico');
    popWhile(['H11', 'H12', 'H13']);
    go('H14', { id: novo.id, novo: true });
    toast('Publicado! Obrigado por contribuir.');
  },
  'ofertas-salvar': (el) => {
    const l = lugar(el.dataset.id); l.oferece = S._ofertas.map(o => o.toLowerCase());
    if (l.oferece.includes('psicologia') && !l.esp.includes('Psicologia')) l.esp.push('Psicologia');
    S._ofertas = null; overlays = []; render(); toast('Obrigado! A ficha foi atualizada.');
  },

  /* privacidade · HE07, HE08 */
  priv: (el) => {
    const k = el.dataset.k, pv = S.priv;
    if (k === 'pin') {
      if (!pv.pin) { openOverlay('O11'); return; }
      if (pv.pinAtivo) { openOverlay('DLG', { title: 'Desligar o bloqueio?', text: 'O app vai abrir sem pedir o PIN. Seu PIN continua guardado.', ok: 'Desligar', fn: () => { pv.pinAtivo = false; overlays = []; render(); toast('Bloqueio com PIN desligado.'); } }); return; }
      pv.pinAtivo = true; render(); toast('Bloqueio com PIN ligado.'); return;
    }
    pv[k] = !pv[k]; render();
    window.Teste?.marco(`priv:${k}:${pv[k] ? 'on' : 'off'}`);
    const msgs = {
      discreto: pv.discreto ? 'Modo discreto ligado: o ícone e o nome do app agora aparecem como "Agenda".' : 'Modo discreto desligado.',
      notif: pv.notif ? 'Notificações sem conteúdo ligadas.' : 'Notificações vão mostrar o conteúdo.',
      prints: pv.prints ? 'Prints da tela bloqueados no app.' : 'Prints da tela liberados.'
    };
    toast(msgs[k]);
  },
  'alterar-pin': () => { S._pin = null; openOverlay('PINSET', { alterar: true }); },
  'pin-dig': (el) => {
    const st = S._pin; st.erro = '';
    if (st.fase === 1) { if (st.a.length < 4) st.a += el.dataset.n; if (st.a.length === 4) st.fase = 2; render(); return; }
    if (st.b.length < 4) st.b += el.dataset.n;
    if (st.b.length === 4) {
      if (st.a === st.b) {
        const alterou = !!S.priv.pin;
        S.priv.pin = st.a; S.priv.pinAtivo = true; S._pin = null; overlays = []; render();
        window.Teste?.marco('pin_criado');
        toast(alterou ? 'PIN alterado.' : 'PIN criado. A Rede Segura vai pedir o PIN ao abrir.');
        return;
      }
      st.a = ''; st.b = ''; st.fase = 1; st.erro = 'Os PINs não batem. Vamos começar de novo.';
    }
    render();
  },
  'pin-del': () => { const st = S._pin; if (st.fase === 1) st.a = st.a.slice(0, -1); else st.b = st.b.slice(0, -1); render(); },

  /* profissional */
  'pf-conv': (el) => { const d = S.profDraft, c = el.dataset.c; d.conv = d.conv.includes(c) ? d.conv.filter(x => x !== c) : [...d.conv, c]; render(); },
  'pf-enviar': () => {
    const d = S.profDraft;
    if (!d.nome.trim() || !d.prof.trim()) { d.erro = true; render(); return; }
    S.profDraft = null; back(); toast('Perfil enviado para verificação. Avisamos em até 5 dias úteis.');
  },

  /* reivindicar */
  'reiv-escolher': (el) => { S.reivDraft = { id: el.dataset.id, nome: '', funcao: '', email: '', cnpj: '', decl: false, erro: false }; go('H21'); },
  'reiv-enviar': () => {
    const d = S.reivDraft; d.req = [];
    if (!d.nome.trim()) d.req.push('nome');
    if (!/^\S+@\S+\.\S+$/.test(d.email)) d.req.push('email');
    if (d.req.length) { d.erro = true; render(); return; }
    S.reivindicados.push(d.id); S.reivDraft = null;
    popWhile(['H20', 'H21']); go('H22');
  },

  cidade: (el) => {
    const c = CIDADES.find(x => x.nome === el.dataset.c);
    if (!c.ativa) { const m = $('#cidade-msg'); if (m) m.textContent = `${c.nome} ainda não tem serviços cadastrados. Em breve!`; return; }
    S.cidade = c.nome; overlays = []; render();
  }
};

const CHANGE = {
  resp: (el) => { S.avaliacao.resp[el.dataset.k] = el.value; render(); },
  atrasar: (el) => { S.avaliacao.atrasar = el.checked; },
  oferta: (el) => { const d = S.servicoDraft; d.ofertas = el.checked ? [...d.ofertas, el.value] : d.ofertas.filter(o => o !== el.value); },
  'ofertas-ov': (el) => { S._ofertas = el.checked ? [...S._ofertas, el.value] : S._ofertas.filter(o => o !== el.value); },
  'f-esp': (el) => { S._draftFiltros.esp = el.value || null; render(); },
  'f-conv': (el) => { S._draftFiltros.convenio = el.value || null; render(); },
  'pf-online': (el) => { S.profDraft.online = el.checked; },
  'reiv-decl': (el) => { S.reivDraft.decl = el.checked; render(); }
};
const INPUT = {
  endereco: (el) => { S.servicoDraft.endereco = el.value; },
  nome: (el) => { S.servicoDraft.nome = el.value; if (S.servicoDraft.erroNome && el.value.trim()) { S.servicoDraft.erroNome = false; render(); } },
  comoEntrar: (el) => { S.servicoDraft.comoEntrar = el.value; },
  'f-dist': (el) => { S._draftFiltros.dist = +el.value; render(); },
  mudou: (el) => { const had = !!(S._mudou.itens.length || S._mudou.texto.trim()); S._mudou.texto = el.value; const has = !!(S._mudou.itens.length || el.value.trim()); if (had !== has) render(); },
  reivQ: (el) => { S._reivQ = el.value; render(); }
};

/* ================= eventos ================= */
function interativo(el) { return el.closest('button, a, input, label, select, textarea, [data-act]:not([data-act="mapa-fundo"]):not([data-act="mapa-cadastro"]), [role="button"]'); }

function init() {
  const dev = $('#device');
  let rotulo = null, rotuloT = 0;   // tocar num <label> gera um 2º clique sintético no <input>: não contar duas vezes
  dev.addEventListener('click', (ev) => {
    const alvo = interativo(ev.target);
    const lab = ev.target.closest('label');
    const sintetico = ev.target.tagName === 'INPUT' && lab && lab === rotulo && ev.timeStamp - rotuloT < 500;
    if (lab && ev.target.tagName !== 'INPUT') { rotulo = lab; rotuloT = ev.timeStamp; } else rotulo = null;
    if (window.Teste && !sintetico) window.Teste.toque(alvo, ev.target);
    const el = ev.target.closest('[data-act]');
    if (!el || !dev.contains(el)) return;
    if (el.getAttribute('aria-disabled') === 'true' && el.dataset.act !== 'cidade') return;
    const fn = ACT[el.dataset.act];
    if (fn) { ev.preventDefault(); fn(el, ev); }
  });
  dev.addEventListener('keydown', (ev) => {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[role="button"][data-act]')) { ev.preventDefault(); ev.target.click(); }
  });
  dev.addEventListener('change', (ev) => { const el = ev.target.closest('[data-change]'); if (el && CHANGE[el.dataset.change]) CHANGE[el.dataset.change](el); });
  dev.addEventListener('input', (ev) => {
    const el = ev.target.closest('[data-input]'); if (!el) return;
    const k = el.dataset.input;
    if (k.startsWith('prof:')) { S.profDraft[k.slice(5)] = el.value; if (S.profDraft.erro) render(); return; }
    if (k.startsWith('reiv:')) { S.reivDraft[k.slice(5)] = el.value; return; }
    INPUT[k] && INPUT[k](el);
  });
  dev.addEventListener('submit', (ev) => {
    const f = ev.target.closest('[data-submit]'); if (!f) return;
    ev.preventDefault();
    const q = f.querySelector('input[name=q]').value.trim();
    if (!q) return;
    window.Teste?.log('busca', q);
    buscar(q);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !ev.target.closest?.('.moderador')) { ev.preventDefault(); back(); }
  });
  /* botão "voltar" do navegador/Android volta dentro do app */
  history.replaceState({ rs: 0 }, ''); history.pushState({ rs: 1 }, '');
  window.addEventListener('popstate', () => { back(); history.pushState({ rs: 1 }, ''); });

  fit(); window.addEventListener('resize', fit);
  render(true);
}

function fit() {
  const d = $('#device');
  if (innerWidth <= 500) { d.style.zoom = ''; return; }
  const painel = document.body.classList.contains('com-painel') && !document.body.classList.contains('painel-min') ? 360 : 0;
  const z = Math.min(1, (innerHeight - 40) / 915, (innerWidth - 40 - painel) / 412);
  d.style.zoom = z.toFixed(3);
}

/* API para o modo moderador */
window.App = {
  reset() { S = estadoInicial(); stack = [{ id: 'H01', params: {} }]; overlays = []; $('#toasts').innerHTML = ''; document.querySelector('.lock')?.remove(); render(true); },
  setOnline(v) { S.online = v; S._aindaOffline = false; render(); },
  get online() { return S.online; },
  get tela() { return top().id; },
  get overlay() { return overlays.length ? overlays[overlays.length - 1].id : ''; },
  fit,
  /* silencioso: no teste remoto, sem PIN não acontece nada (o aviso denunciaria o comando do moderador) */
  bloquear(silencioso) {
    if (!S.priv.pinAtivo || !S.priv.pin) { if (!silencioso) toast('Sem PIN ativo: o app abriria direto.'); return; }
    document.querySelector('.lock')?.remove();
    $('#toasts').innerHTML = ''; overlays = []; render();
    const host = $('#viewport'); let dig = '';
    const lock = document.createElement('div'); lock.className = 'lock';
    const draw = (msg = '') => {
      lock.innerHTML = `${ic('lock', 'fill s40 primary-text')}<h1>${S.priv.discreto ? 'Agenda' : 'Rede Segura'}</h1><p class="t-body-m muted" style="margin:0">Digite seu PIN</p>
      <div class="pin-dots">${[0, 1, 2, 3].map(i => `<i class="${i < dig.length ? 'on' : ''}"></i>`).join('')}</div><div class="pin-msg err">${msg}</div>
      <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<span></span><button data-n="0">0</button><button class="ghost" data-del="1" aria-label="Apagar">${ic('backspace')}</button></div>`;
    };
    lock.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.del) dig = dig.slice(0, -1); else if (dig.length < 4) dig += b.dataset.n;
      if (dig.length === 4) { if (dig === S.priv.pin) { lock.remove(); window.Teste?.marco('desbloqueou'); return; } dig = ''; draw('PIN errado. Tente de novo.'); return; }
      draw();
    });
    draw(); host.appendChild(lock);
  }
};

document.addEventListener('DOMContentLoaded', init);
})();
