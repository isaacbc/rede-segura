/* Rede Segura · coleta de dados do teste com usuários. Três modos:

   1. Presencial  index.html?modo=teste
      Painel do moderador ao lado do app, no mesmo computador. Os dados ficam no localStorage.

   2. Remoto · participante  index.html?p=P03
      O app sem painel nenhum. Registra em silêncio telas, toques, toques fora do alvo,
      voltas e marcos, e envia para a planilha de coleta (Google Apps Script, js/config.js).
      Obedece aos comandos do moderador: iniciar tarefa (zera o app), sem internet, reabrir com PIN.

   3. Remoto · moderador  index.html?modo=remoto&p=P03
      Painel que controla o app no celular da pessoa e mostra o que acontece lá, ao vivo.
      "Exportar CSV" junta os dois lados e gera o mesmo CSV do modo presencial.

   Atalhos (Alt + tecla, para não interferir quando alguém digita):
     Alt+1..5  inicia a tarefa A..E (zera o app)
     Alt+S     encerra com sucesso     Alt+A  sucesso com ajuda     Alt+F  falha / desistiu
     Alt+H     registra que o moderador deu ajuda
     Alt+O     liga/desliga "sem internet"     Alt+L  simula reabrir o app (pede PIN)
     Alt+R     reinicia o app (só presencial)  Alt+M  minimiza/mostra o painel */

(() => {
'use strict';
const Q = new URLSearchParams(location.search);
const PID = (Q.get('p') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
const MODO = Q.get('modo') === 'teste' ? 'local' : Q.get('modo') === 'remoto' ? 'moderador' : PID ? 'participante' : null;
if (!MODO) { window.Teste = null; return; }
const COLETA = Q.get('coleta') || window.REDE_SEGURA_COLETA || '';

const TAREFAS = {
  A: { nome: 'A · Endocrinologista com IPE Saúde e nome social, salvar', caminho: 'H01 > E3 > H03 > [O1] > H05 (♡)' },
  B: { nome: 'B · Psicologia pelo SUS: quem pode usar e o que levar', caminho: 'H01 > H07 (rolar)' },
  C: { nome: 'C · Avaliar o atendimento da Dra. Ana', caminho: 'H01 > E3 > H03 > H05 > H08 > H09 > H10' },
  D: { nome: 'D · Ligar o modo discreto e criar um PIN', caminho: 'H01 > H16 > [O11] > [PINSET]' },
  E: { nome: 'E · Avisar que o Ambulatório mudou de horário', caminho: 'H01 > H07 > [O14]' }
};
/* texto dos cartões (igual ao roteiro-moderador.md); no remoto aparece no celular ao iniciar a tarefa */
const CARTOES = {
  A: 'Você é Alex. Mora no interior e vai a Porto Alegre para uma consulta. Você tem <b>IPE Saúde</b>.<br><br>Encontre uma <b>endocrinologista</b> que aceite o seu plano e que, segundo outras pessoas trans, <b>use o nome social</b>. Quando encontrar, deixe o perfil guardado para ver depois.',
  B: 'Você não tem plano de saúde e quer <b>acompanhamento psicológico gratuito</b>.<br><br>Descubra <b>onde</b> conseguir isso pelo SUS, <b>quem pode usar</b> o serviço e <b>o que você precisa levar</b>. Quando souber, conte em voz alta.',
  C: 'Na semana passada você foi atendido(a) pela <b>Dra. Ana Souza</b>. Ela usou o seu nome social e os seus pronomes, não pediu laudo e não fez perguntas invasivas. Você indicaria a médica para outras pessoas trans.<br><br><b>Registre essa experiência no aplicativo.</b>',
  D: 'Você divide o celular com a sua família e <b>não quer que vejam este aplicativo</b>.<br><br>Deixe o app <b>disfarçado</b> e fazendo ele <b>pedir uma senha</b> quando for aberto.',
  E: 'Você foi ao <b>Ambulatório Trans</b> e descobriu que o <b>horário de atendimento mudou</b>.<br><br><b>Avise o aplicativo</b> para que outras pessoas fiquem sabendo.'
};
const TECLAS = { '1': 'A', '2': 'B', '3': 'C', '4': 'D', '5': 'E' };
const ESTADO_VAZIO = { tarefa: '', tseq: 0, online: true, lseq: 0, cseq: 0 };

/* ---------- utilidades ---------- */
function lerJSON(chave, padrao, store = localStorage) { try { return JSON.parse(store.getItem(chave)) ?? padrao; } catch (e) { return padrao; } }
const agora = () => Date.now();
const iso = (ms) => new Date(ms).toISOString();
function mmss(s) { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
const escH = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function descrever(el) {
  if (!el) return '';
  const a = el.getAttribute?.('aria-label');
  if (a) return a.slice(0, 60);
  const act = el.dataset?.act ? `[${el.dataset.act}${el.dataset.id ? ':' + el.dataset.id : ''}${el.dataset.ov ? ':' + el.dataset.ov : ''}${el.dataset.k ? ':' + el.dataset.k : ''}] ` : '';
  const txt = (el.innerText || el.value || el.className || el.tagName || '').replace(/\s+/g, ' ').trim().slice(0, 50);
  return (act + txt).trim();
}

/* barra de status falsa da moldura (só aparece no computador): toque nela não é erro de uso do app */
const moldura = (el) => !!el?.closest?.('.statusbar');

/* métricas de uma tarefa a partir da lista de eventos dela */
function medir(evs) {
  const telas = [];
  const m = { toques: 0, fora: 0, voltar: 0, marcos: [] };
  for (const e of evs) {
    if (e.tipo === 'toque') m.toques++;
    else if (e.tipo === 'toque_fora_do_alvo') m.fora++;
    else if (e.tipo === 'tela') telas.push(e.alvo);
    else if (e.tipo === 'voltar_tela') { m.voltar++; telas.push(e.alvo); }
    else if (e.tipo === 'marco') m.marcos.push(e.alvo);
  }
  const caminho = telas.filter((t, i, a) => i === 0 || t !== a[i - 1]);
  return { ...m, caminho, telas_visitadas: caminho.length, telas_unicas: new Set(caminho).size };
}

/* ---------- CSV ---------- */
function csv(linhas) {
  if (!linhas.length) return '';
  const cols = Object.keys(linhas[0]);
  const cel = (v) => { let s = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return '﻿' + [cols.join(';'), ...linhas.map(l => cols.map(c => cel(l[c])).join(';'))].join('\r\n');
}
function baixar(nome, conteudo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([conteudo], { type: 'text/csv;charset=utf-8' }));
  a.download = nome; document.body.appendChild(a); a.click(); a.remove();
}
const nomeArq = (p, tipo) => `rede-segura-${new Date().toISOString().slice(0, 10)}-${p.replace(/\W+/g, '')}-${tipo}.csv`;

/* ---------- comunicação com a planilha de coleta (Google Apps Script) ----------
   POST com text/plain evita a pré-verificação de CORS; o Apps Script lê e.postData.contents. */
async function apiGet(params) {
  const r = await fetch(COLETA + (COLETA.includes('?') ? '&' : '?') + new URLSearchParams(params), { cache: 'no-store' });
  return r.json();
}
async function apiPost(corpo) {
  const r = await fetch(COLETA, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo) });
  return r.json();
}
/* fila de saída: guarda no localStorage até a planilha confirmar (sobrevive a recarregar a página) */
function criarFila(chave) {
  let itens = lerJSON(chave, []);
  let enviando = false;
  const gravar = () => { try { localStorage.setItem(chave, JSON.stringify(itens)); } catch (e) { /* cheio: segue só em memória */ } };
  return {
    add(ev) { itens.push(ev); gravar(); },
    get pendentes() { return itens.length; },
    async enviar() {
      if (enviando || !itens.length || !COLETA) return;
      enviando = true;
      const lote = itens.slice(0, 80);
      try {
        const r = await apiPost({ acao: 'eventos', eventos: lote });
        if (r && r.ok) { const ids = new Set(lote.map(e => e.id)); itens = itens.filter(e => !ids.has(e.id)); gravar(); }
      } catch (e) { /* tenta de novo no próximo ciclo */ } finally { enviando = false; }
    },
    /* ao sair da página: envio de melhor esforço; duplicatas são removidas pelo id na exportação */
    despedir() {
      if (itens.length && COLETA && navigator.sendBeacon) navigator.sendBeacon(COLETA, new Blob([JSON.stringify({ acao: 'eventos', eventos: itens.slice(0, 80) })], { type: 'text/plain;charset=utf-8' }));
    }
  };
}
function repetir(fn, ms) { let ocupado = false; const t = async () => { if (ocupado) return; ocupado = true; try { await fn(); } finally { ocupado = false; } }; t(); return setInterval(t, ms); }

/* ============================================================ */
if (MODO === 'participante') modoParticipante();
else painelModerador(MODO === 'moderador');

/* ---------- modo participante (celular da pessoa, sem painel) ---------- */
function modoParticipante() {
  const carga = Math.random().toString(36).slice(2, 7);   // identifica este carregamento da página
  let n = 0;
  const fila = criarFila('rede-segura-fila-' + PID);
  const CH = 'rede-segura-estado-' + PID;
  let est = lerJSON(CH, null, sessionStorage);

  function reg(tipo, alvo = '', rotulo = est) {
    fila.add({
      id: `${PID}-${carga}-${++n}`, n, participante: PID, origem: 'participante',
      tarefa: rotulo?.tarefa || '', tseq: rotulo?.tseq || 0, t_cliente: agora(), tipo,
      tela: window.App?.tela || '', overlay: window.App?.overlay || '', alvo: String(alvo ?? '').slice(0, 120)
    });
  }
  window.Teste = {
    log: (tipo, alvo) => reg(tipo, alvo),
    toque(alvo, bruto) { reg(moldura(bruto) ? 'toque_moldura' : alvo ? 'toque' : 'toque_fora_do_alvo', descrever(alvo || bruto)); },
    marco(m) { reg('marco', m); }
  };

  /* cartão da tarefa por cima do app (fora do #device: toques nele não contam como toques no app) */
  function cartao(tarefa, inicio) {
    document.querySelector('.cartao-tarefa')?.remove();
    const c = document.createElement('div');
    c.className = 'cartao-tarefa';
    c.innerHTML = `<div class="cartao-box" role="dialog" aria-label="Tarefa ${tarefa}"><div class="cartao-tit">Tarefa ${tarefa}</div><p>${CARTOES[tarefa] || ''}</p>
      <p class="cartao-dica">Pense em voz alta enquanto usa o app. Quando terminar, avise.</p>
      <button type="button">${inicio ? 'Começar' : 'Voltar para o app'}</button></div>`;
    c.querySelector('button').addEventListener('click', () => { c.remove(); reg(inicio ? 'comecou_tarefa' : 'fechou_cartao', tarefa); });
    document.body.appendChild(c);
  }

  function aplicar(novo) {
    novo = { ...ESTADO_VAZIO, ...(novo || {}) };
    const primeiro = !est;
    const ant = est || ESTADO_VAZIO;
    const comecou = !!novo.tarefa && novo.tseq !== ant.tseq;
    const terminou = !!ant.tarefa && (!novo.tarefa || comecou);
    if (terminou && !primeiro) reg('fim_tarefa', ant.tarefa, ant);
    est = novo; sessionStorage.setItem(CH, JSON.stringify(est));
    if (primeiro) {   // página acabou de abrir: adota o estado atual sem zerar nem bloquear
      reg('conectou', `${innerWidth}x${innerHeight} ${navigator.userAgent.slice(0, 80)}`);
      if (!novo.online) window.App.setOnline(false);
      return;
    }
    if (terminou) document.querySelector('.cartao-tarefa')?.remove();
    if (comecou) { window.App.reset(); reg('inicio_tarefa', novo.tarefa); reg('tela', 'H01'); cartao(novo.tarefa, true); }
    else if (novo.tarefa && novo.cseq && novo.cseq !== ant.cseq) { cartao(novo.tarefa, false); reg('mostrou_cartao', novo.tarefa); }
    if (novo.online !== window.App.online) { window.App.setOnline(novo.online); reg('simulacao', novo.online ? 'online' : 'offline'); }
    // lseq 0 = sessão nova no painel, não é "reabrir"
    if (novo.lseq && novo.lseq !== ant.lseq) { window.App.bloquear(true); reg('simulacao', 'reabrir_app'); }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!COLETA) { console.warn('Rede Segura: coleta remota não configurada (js/config.js). Os eventos ficam só neste navegador.'); return; }
    if (est) { reg('recarregou', ''); reg('tela', 'H01'); }   // recarregar volta o app para a Início
    repetir(async () => {
      try { const r = await apiGet({ acao: 'estado', p: PID }); if (r && r.ok) aplicar(r.estado); } catch (e) { /* sem conexão: tenta de novo */ }
      await fila.enviar();
    }, 2500);
  });
  addEventListener('pagehide', () => fila.despedir());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') fila.despedir(); });
}

/* ---------- painel do moderador (presencial ou remoto) ---------- */
function painelModerador(remoto) {
  const CHAVE = remoto ? 'rede-segura-remoto-v1' : 'rede-segura-teste-v1';
  let sessao = lerJSON(CHAVE, null) || novaSessao();
  if (!sessao.cache) sessao.cache = {};
  if (remoto && PID && PID !== sessao.participante && !sessao.atual) { sessao.participante = PID; sessao.est = { ...ESTADO_VAZIO }; }
  let atual = sessao.atual || null;           // tarefa em andamento (persistida no modo remoto)
  let timer = null;
  let celular = { visto: 0, erro: false };     // último sinal do celular (modo remoto)
  let estadoPendente = false;
  const filaMod = remoto ? criarFila('rede-segura-fila-moderador') : null;
  let nMod = 0;

  function novaSessao() { return { participante: PID || 'P01', eventos: [], resumo: [], est: { ...ESTADO_VAZIO }, cache: {} }; }
  function salvar() { sessao.atual = remoto ? atual : null; localStorage.setItem(CHAVE, JSON.stringify(sessao)); }

  /* eventos do moderador (no remoto, também vão para a planilha como cópia de segurança) */
  function registrar(tipo, alvo = '') {
    if (!atual && !['nota', 'seq', 'simulacao'].includes(tipo)) return;
    const ev = { participante: sessao.participante, tarefa: atual?.tarefa || '', t_ms: atual ? Math.round(agora() - atual.t0) : '', ts: iso(agora()), tipo, tela: remoto ? '' : (window.App?.tela || ''), overlay: remoto ? '' : (window.App?.overlay || ''), alvo: String(alvo) };
    sessao.eventos.push(ev);
    if (!remoto && atual) {
      if (tipo === 'tela') atual.telas.push(alvo);
      if (tipo === 'voltar_tela') { atual.voltar++; atual.telas.push(alvo); }
    }
    if (remoto) filaMod.add({ id: `MOD-${sessao.participante}-${agora()}-${++nMod}`, n: nMod, participante: sessao.participante, origem: 'moderador', tarefa: ev.tarefa, tseq: atual?.tseq || 0, t_cliente: agora(), tipo, tela: '', overlay: '', alvo: ev.alvo });
    salvar();
  }

  /* no presencial, o próprio app alimenta as métricas; no remoto, o app local é só referência */
  window.Teste = remoto ? null : {
    log: (tipo, alvo) => registrar(tipo, alvo),
    toque(alvo, bruto) {
      if (!atual) return;
      if (moldura(bruto)) { registrar('toque_moldura', descrever(bruto)); return; }
      if (alvo) { atual.toques++; registrar('toque', descrever(alvo)); }
      else { atual.fora++; registrar('toque_fora_do_alvo', descrever(bruto)); }
      painel();
    },
    marco(m) { if (!atual) return; atual.marcos.push(m); registrar('marco', m); painel(); }
  };

  /* ----- estado enviado ao celular ----- */
  async function enviarEstado() {
    if (!remoto) return;
    estadoPendente = true; salvar();
    if (!COLETA) return;
    try { const r = await apiPost({ acao: 'estado', p: sessao.participante, estado: sessao.est }); if (r && r.ok) estadoPendente = false; } catch (e) { /* tenta de novo no ciclo */ }
    painel();
  }
  /* eventos do celular, guardados em cache por participante */
  function cacheP(p = sessao.participante) { return (sessao.cache[p] ||= { total: 0, eventos: [] }); }
  async function buscarEventos() {
    if (!remoto || !COLETA) return;
    const c = cacheP();
    try {
      const r = await apiGet({ acao: 'eventos', p: sessao.participante, desde: c.total });
      if (!r || !r.ok) return;
      if (r.total < c.total) { c.total = 0; return buscarEventos(); }   // planilha foi limpa: relê do início
      const vistos = new Set(c.eventos.map(e => e.id));
      for (const e of r.eventos || []) if (e.origem === 'participante' && !vistos.has(e.id)) { c.eventos.push(e); vistos.add(e.id); }
      c.total = r.total;
      celular = { visto: r.visto || 0, erro: false };
      salvar();
    } catch (e) { celular.erro = true; }
  }
  const ordenar = (a, b) => (a.t_cliente - b.t_cliente) || (a.n - b.n);
  function eventosDaTarefa(tarefa, tseq, p = sessao.participante) {
    return cacheP(p).eventos.filter(e => e.tarefa === tarefa && String(e.tseq) === String(tseq)).sort(ordenar);
  }
  const comecouEm = (a) => eventosDaTarefa(a.tarefa, a.tseq).find(e => e.tipo === 'comecou_tarefa')?.t_cliente || 0;
  function metricas() {
    if (!atual) return null;
    if (!remoto) return { toques: atual.toques, fora: atual.fora, voltar: atual.voltar, marcos: atual.marcos };
    return medir(eventosDaTarefa(atual.tarefa, atual.tseq));
  }

  /* ----- ações ----- */
  function iniciar(letra) {
    if (atual) encerrar('interrompida');
    if (remoto) {
      sessao.est = { tarefa: letra, tseq: agora(), online: true, lseq: sessao.est?.lseq || 0, cseq: sessao.est?.cseq || 0 };
      atual = { tarefa: letra, tseq: sessao.est.tseq, t0: agora(), inicio: iso(agora()), ajudas: 0 };
      registrar('inicio_tarefa', TAREFAS[letra].nome);
      enviarEstado();
    } else {
      window.App.reset();
      atual = { tarefa: letra, t0: agora(), inicio: iso(agora()), toques: 0, fora: 0, voltar: 0, ajudas: 0, telas: ['H01'], marcos: [] };
      registrar('inicio_tarefa', TAREFAS[letra].nome);
      registrar('tela', 'H01');
      atual.telas = ['H01'];
    }
    clearInterval(timer); timer = setInterval(painel, 500);
    painel();
  }

  function encerrar(resultado) {
    if (!atual) return;
    const dur = (agora() - atual.t0) / 1000;
    registrar('fim_tarefa', resultado);
    const linha = { participante: sessao.participante, tarefa: atual.tarefa, resultado, duracao_s: +dur.toFixed(1) };
    if (remoto) {
      Object.assign(linha, { toques: '', toques_fora_do_alvo: '', voltar: '', ajudas: atual.ajudas, telas_visitadas: '', telas_unicas: '', caminho: '', marcos: '', seq: '', inicio: atual.inicio, tseq: atual.tseq, fim_ms: agora() });
      sessao.est = { ...sessao.est, tarefa: '' };
      enviarEstado();
    } else {
      const caminho = atual.telas.filter((t, i, a) => i === 0 || t !== a[i - 1]);
      Object.assign(linha, { toques: atual.toques, toques_fora_do_alvo: atual.fora, voltar: atual.voltar, ajudas: atual.ajudas, telas_visitadas: caminho.length, telas_unicas: new Set(caminho).size, caminho: caminho.join(' > '), marcos: atual.marcos.join(' | '), seq: '', inicio: atual.inicio });
    }
    sessao.resumo.push(linha);
    atual = null; clearInterval(timer);
    salvar();
    painel();
  }

  function ajuda() { if (!atual) return; atual.ajudas++; registrar('ajuda_moderador', ''); painel(); }
  function nota(txt) { if (!txt) return; registrar('nota', txt); painel(); }
  function seq(v) { const r = sessao.resumo[sessao.resumo.length - 1]; if (!r) return; r.seq = v; registrar('seq', r.tarefa + ':' + v); painel(); }
  function alternarOnline() {
    if (remoto) { sessao.est = { ...sessao.est, online: !sessao.est.online }; registrar('simulacao', sessao.est.online ? 'online' : 'offline'); enviarEstado(); }
    else { window.App.setOnline(!window.App.online); registrar('simulacao', window.App.online ? 'online' : 'offline'); }
  }
  function reabrir() {
    if (remoto) { sessao.est = { ...sessao.est, lseq: (sessao.est.lseq || 0) + 1 }; registrar('simulacao', 'reabrir_app'); enviarEstado(); }
    else { window.App.bloquear(); registrar('simulacao', 'reabrir_app'); }
  }
  function mostrarCartao() { if (!remoto || !atual) return; sessao.est = { ...sessao.est, cseq: (sessao.est.cseq || 0) + 1 }; registrar('mostrou_cartao', atual.tarefa); enviarEstado(); }
  const estaOnline = () => remoto ? sessao.est.online !== false : window.App?.online !== false;

  async function exportar() {
    if (remoto) await buscarEventos();
    const p = sessao.participante;
    const resumo = sessao.resumo.filter(r => !remoto || r.participante === p).map(r => {
      if (r.tseq === undefined) return r;
      let evs = eventosDaTarefa(r.tarefa, r.tseq, r.participante);
      const ini = evs.find(e => e.tipo === 'comecou_tarefa'), fim = evs.find(e => e.tipo === 'fim_tarefa');
      const { tseq, fim_ms, ...resto } = r;
      /* com os relógios batendo, toques feitos depois do Alt+S/A/F (antes de o celular saber do fim) não contam */
      if (fim && fim_ms && fim.t_cliente - fim_ms > -1000 && fim.t_cliente - fim_ms < 20000) evs = evs.filter(e => e.t_cliente <= fim_ms + 300);
      const m = medir(evs);
      /* tempo de tarefa = do toque em "Começar" (relógio do celular) até o Alt+S/A/F do moderador.
         Celular e computador acertam o relógio pela internet; se o celular registrou o fim entre 1 s antes e 20 s
         depois do Alt+S, os relógios batem e usamos o fim do moderador (sem o atraso da consulta).
         Senão, usamos só o relógio do celular (Começar → celular recebe o fim, até ~3 s a mais). */
      if (ini && fim && fim.t_cliente > ini.t_cliente) {
        const relogiosBatem = fim_ms && fim.t_cliente - fim_ms > -1000 && fim.t_cliente - fim_ms < 20000;
        resto.duracao_s = +(((relogiosBatem ? fim_ms : fim.t_cliente) - ini.t_cliente) / 1000).toFixed(1);
      }
      return { ...resto, toques: m.toques, toques_fora_do_alvo: m.fora, voltar: m.voltar, telas_visitadas: m.telas_visitadas, telas_unicas: m.telas_unicas, caminho: m.caminho.join(' > '), marcos: m.marcos.join(' | ') };
    });
    if (!resumo.length && !sessao.eventos.length) { alert('Ainda não há dados nesta sessão.'); return; }
    let eventos = sessao.eventos.filter(e => !remoto || e.participante === p).map(e => ({ origem: 'moderador', ...e }));
    if (remoto) {   // só o participante atual (o cache pode guardar outros códigos usados antes)
      const doCel = Object.entries(sessao.cache).filter(([part]) => part === p).flatMap(([part, c]) => c.eventos.slice().sort(ordenar).map(e => ({ origem: 'celular', participante: part, tarefa: e.tarefa, t_ms: '', ts: iso(e.t_cliente), tipo: e.tipo, tela: e.tela, overlay: e.overlay, alvo: e.alvo })));
      eventos = eventos.concat(doCel);
    }
    baixar(nomeArq(p, 'resumo'), csv(resumo));
    setTimeout(() => baixar(nomeArq(p, 'eventos'), csv(eventos)), 300);
  }

  /* ----- painel ----- */
  const el = document.createElement('aside');
  el.className = 'moderador';
  el.setAttribute('aria-label', 'Painel do moderador');

  function linkParticipante() { return location.origin + location.pathname + '?p=' + encodeURIComponent(sessao.participante); }
  function statusRemoto() {
    if (!COLETA) return `<div class="mod-alerta">Coleta não configurada: preencha <b>js/config.js</b> com o endereço do Apps Script.</div>`;
    const seg = celular.visto ? Math.round((agora() - celular.visto) / 1000) : null;
    const ok = seg !== null && seg < 15;
    return `<div class="mod-status ${ok ? 'ok' : 'off'}">${ok ? `● Celular conectado <small>(há ${seg}s)</small>` : seg !== null ? `● Celular sem sinal há ${mmss(seg)}` : '○ O celular ainda não abriu o link'}${celular.erro ? ' · <small>erro ao falar com a planilha</small>' : ''}${estadoPendente ? ' · <small>enviando comando…</small>' : ''}</div>
      <div class="mod-link"><input readonly value="${escH(linkParticipante())}"><button data-m="copiar" title="Copiar o link da pessoa participante">Copiar</button></div>`;
  }

  function painel() {
    /* o painel é redesenhado a cada 0,5 s: preserva o que está sendo digitado */
    const foco = el.contains(document.activeElement) ? document.activeElement.id : '';
    const digitando = { nota: el.querySelector('#mod-nota')?.value || '', p: foco === 'mod-p' ? el.querySelector('#mod-p').value : null };
    desenhar();
    const n = el.querySelector('#mod-nota'); if (n) n.value = digitando.nota;
    if (digitando.p !== null && el.querySelector('#mod-p')) el.querySelector('#mod-p').value = digitando.p;
    if (foco && el.querySelector('#' + foco)) { const f = el.querySelector('#' + foco); f.focus(); if (f.setSelectionRange && f.value) f.setSelectionRange(f.value.length, f.value.length); }
  }
  function desenhar() {
    const minimizado = document.body.classList.contains('painel-min');
    const t = atual ? (agora() - atual.t0) / 1000 : 0;
    const ultimo = sessao.resumo[sessao.resumo.length - 1];
    const doParticipante = sessao.resumo.filter(r => r.participante === sessao.participante);
    const m = metricas();
    const ultimoEv = remoto && atual ? eventosDaTarefa(atual.tarefa, atual.tseq).slice(-1)[0] : null;
    const telaAgora = remoto ? (ultimoEv ? `${ultimoEv.tela}${ultimoEv.overlay ? ' + ' + ultimoEv.overlay : ''}` : '…') : `${window.App?.tela}${window.App?.overlay ? ' + ' + window.App.overlay : ''}`;
    el.innerHTML = minimizado
      ? `<button class="mod-min" data-m="max" title="Mostrar painel (Alt+M)">${atual ? '● ' + atual.tarefa + ' ' + mmss(t) : '◧'}</button>`
      : `<div class="mod-head"><b>Moderador${remoto ? ' · remoto' : ''}</b><button data-m="min" title="Minimizar (Alt+M)">—</button></div>
      <label class="mod-l">Participante <input id="mod-p" value="${escH(sessao.participante)}" ${atual ? 'disabled' : ''}></label>
      ${remoto ? statusRemoto() : ''}
      <div class="mod-sec">Tarefas <small>Alt+1…5</small></div>
      <div class="mod-tasks">${Object.entries(TAREFAS).map(([k, v]) => `<button data-m="t" data-k="${k}" class="${atual?.tarefa === k ? 'on' : ''} ${doParticipante.some(r => r.tarefa === k) ? 'feita' : ''}" title="${v.nome}\nCaminho ótimo: ${v.caminho}">${k}</button>`).join('')}</div>
      ${atual ? `<div class="mod-now"><div class="mod-nome">${TAREFAS[atual.tarefa].nome}</div>
        <div class="mod-timer">${mmss(t)}</div>
        ${remoto && !comecouEm(atual) ? '<div class="mod-hint">Aguardando a pessoa tocar em "Começar" no celular…</div>' : ''}
        <div class="mod-stats"><span>toques <b>${m.toques}</b></span><span>fora do alvo <b>${m.fora}</b></span><span>voltar <b>${m.voltar}</b></span><span>ajudas <b>${atual.ajudas}</b></span></div>
        <div class="mod-stats"><span>tela <b>${escH(telaAgora)}</b></span></div>
        ${m.marcos.length ? `<div class="mod-marcos">${m.marcos.map(x => `<span>✓ ${escH(x)}</span>`).join('')}</div>` : ''}
        <div class="mod-end"><button data-m="ok" class="ok">Sucesso <small>Alt+S</small></button><button data-m="ajudaok">Com ajuda <small>Alt+A</small></button><button data-m="falha" class="bad">Falha <small>Alt+F</small></button></div>
        <button data-m="ajuda" class="mod-wide">Registrar ajuda dada <small>Alt+H</small></button>
        ${remoto ? `<button data-m="cartao" class="mod-wide">📋 Mostrar a tarefa de novo no celular</button>` : ''}</div>`
        : (ultimo && ultimo.seq === '' ? `<div class="mod-now"><div class="mod-nome">SEQ da tarefa ${ultimo.tarefa}: "No geral, quão fácil ou difícil foi esta tarefa?"</div>
        <div class="mod-seq">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button data-m="seq" data-v="${n}">${n}</button>`).join('')}</div><div class="mod-hint">1 = muito difícil · 7 = muito fácil</div></div>` : `<div class="mod-hint" style="margin:8px 0">Nenhuma tarefa em andamento.</div>`)}
      <form class="mod-nota"><input id="mod-nota" placeholder="Nota rápida (Enter)"></form>
      <div class="mod-sec">Simular${remoto ? ' no celular' : ''}</div>
      <div class="mod-row"><button data-m="online">${estaOnline() ? '📵 Sem internet' : '📶 Voltar internet'} <small>Alt+O</small></button><button data-m="lock" title="${remoto ? 'Só tem efeito se a pessoa já criou um PIN' : ''}">🔒 Reabrir app <small>Alt+L</small></button></div>
      ${remoto ? '' : `<div class="mod-row"><button data-m="reset">↺ Reiniciar app <small>Alt+R</small></button></div>`}
      <div class="mod-sec">Sessão <small>${sessao.resumo.length} tarefa(s) · ${sessao.eventos.length} eventos${remoto ? ` · ${cacheP().eventos.length} do celular` : ''}</small></div>
      <div class="mod-table">${sessao.resumo.slice(-8).map(r => `<div><b>${escH(r.participante)} ${r.tarefa}</b> ${r.resultado} · ${String(r.duracao_s).replace('.', ',')}s${r.toques !== '' ? ` · ${r.toques} toques` : ''} · SEQ ${r.seq || '–'}</div>`).join('') || '<div class="mod-hint">vazio</div>'}</div>
      <div class="mod-row"><button data-m="exp" class="ok">⇩ Exportar CSV</button><button data-m="limpar" class="bad">Limpar sessão</button></div>`;
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-m]'); if (!b) return;
    const m = b.dataset.m;
    if (m === 'min' || m === 'max') { document.body.classList.toggle('painel-min'); window.App.fit(); painel(); return; }
    if (m === 't') iniciar(b.dataset.k);
    if (m === 'ok') encerrar('sucesso');
    if (m === 'ajudaok') encerrar('sucesso_com_ajuda');
    if (m === 'falha') encerrar('falha');
    if (m === 'ajuda') ajuda();
    if (m === 'seq') seq(+b.dataset.v);
    if (m === 'online') alternarOnline();
    if (m === 'lock') reabrir();
    if (m === 'cartao') mostrarCartao();
    if (m === 'reset') window.App.reset();
    if (m === 'exp') exportar();
    if (m === 'copiar') { navigator.clipboard?.writeText(linkParticipante()); b.textContent = 'Copiado'; return; }
    if (m === 'limpar' && confirm('Apagar todos os dados desta sessão do navegador? Exporte antes se precisar.')) { sessao = novaSessao(); atual = null; salvar(); enviarEstado(); }   // remoto: o celular também volta ao estado vazio
    painel();
  });
  el.addEventListener('change', (e) => {
    if (e.target.id !== 'mod-p') return;
    sessao.participante = e.target.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'P01';
    if (remoto) { sessao.est = { ...ESTADO_VAZIO }; celular = { visto: 0, erro: false }; history.replaceState(null, '', '?modo=remoto&p=' + sessao.participante); }
    salvar(); painel();
  });
  el.addEventListener('submit', (e) => { e.preventDefault(); const i = el.querySelector('#mod-nota'); const v = i.value.trim(); i.value = ''; nota(v); });

  document.addEventListener('keydown', (e) => {
    if (!e.altKey) return;
    const k = e.key.toLowerCase();
    const map = { s: () => encerrar('sucesso'), a: () => encerrar('sucesso_com_ajuda'), f: () => encerrar('falha'), h: ajuda, o: alternarOnline, l: reabrir, m: () => { document.body.classList.toggle('painel-min'); window.App.fit(); } };
    if (!remoto) map.r = () => window.App.reset();
    if (TECLAS[e.key]) { e.preventDefault(); iniciar(TECLAS[e.key]); painel(); return; }
    if (map[k]) { e.preventDefault(); map[k](); painel(); }
  });

  document.addEventListener('DOMContentLoaded', () => {
    document.body.classList.add('com-painel');
    if (remoto) document.body.classList.add('mod-remoto');
    document.body.appendChild(el);
    painel();
    window.App?.fit();
    if (remoto && COLETA) {
      if (atual) { clearInterval(timer); timer = setInterval(painel, 500); }
      repetir(async () => {
        if (estadoPendente) await enviarEstado();
        await buscarEventos();
        await filaMod.enviar();
        painel();
      }, 3000);
    }
  });
}
})();
