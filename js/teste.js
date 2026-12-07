/* Rede Segura · modo moderador para o teste com usuários.
   Ative abrindo index.html?modo=teste
   Atalhos (Alt + tecla, para não interferir quando o participante digita):
     Alt+1..5  inicia a tarefa A..E (reinicia o app na tela Início)
     Alt+S     encerra com sucesso     Alt+A  sucesso com ajuda     Alt+F  falha / desistiu
     Alt+H     registra que o moderador deu ajuda
     Alt+O     liga/desliga "sem internet"     Alt+L  simula reabrir o app (pede PIN)
     Alt+R     reinicia o app     Alt+M  minimiza/mostra o painel
   Os dados ficam no localStorage deste navegador até "Limpar sessão". */

(() => {
'use strict';
const params = new URLSearchParams(location.search);
if (params.get('modo') !== 'teste') { window.Teste = null; return; }

const CHAVE = 'rede-segura-teste-v1';
const TAREFAS = {
  A: { nome: 'A · Endocrinologista com IPE Saúde e nome social, salvar', caminho: 'H01 > E3 > H03 > [O1] > H05 (♡)' },
  B: { nome: 'B · Psicologia pelo SUS: quem pode usar e o que levar', caminho: 'H01 > H07 (rolar)' },
  C: { nome: 'C · Avaliar o atendimento da Dra. Ana', caminho: 'H01 > E3 > H03 > H05 > H08 > H09 > H10' },
  D: { nome: 'D · Ligar o modo discreto e criar um PIN', caminho: 'H01 > H16 > [O11] > [PINSET]' },
  E: { nome: 'E · Avisar que o Ambulatório mudou de horário', caminho: 'H01 > H07 > [O14]' }
};
const TECLAS = { '1': 'A', '2': 'B', '3': 'C', '4': 'D', '5': 'E' };

let sessao = carregar();
let atual = null;
let timer = null;

function carregar() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || novaSessao(); } catch (e) { return novaSessao(); }
}
function novaSessao() { return { participante: 'P01', eventos: [], resumo: [] }; }
function salvar() { localStorage.setItem(CHAVE, JSON.stringify(sessao)); }
const agora = () => performance.now();

function descrever(el) {
  if (!el) return '';
  const a = el.getAttribute?.('aria-label');
  if (a) return a.slice(0, 60);
  const act = el.dataset?.act ? `[${el.dataset.act}${el.dataset.id ? ':' + el.dataset.id : ''}${el.dataset.ov ? ':' + el.dataset.ov : ''}${el.dataset.k ? ':' + el.dataset.k : ''}] ` : '';
  const txt = (el.innerText || el.value || el.className || el.tagName || '').replace(/\s+/g, ' ').trim().slice(0, 50);
  return (act + txt).trim();
}

function registrar(tipo, alvo = '') {
  if (!atual) return;
  const t = Math.round(agora() - atual.t0);
  const tela = window.App?.tela || '';
  const ov = window.App?.overlay || '';
  sessao.eventos.push({ participante: sessao.participante, tarefa: atual.tarefa, t_ms: t, ts: new Date().toISOString(), tipo, tela, overlay: ov, alvo: String(alvo) });
  if (tipo === 'tela') atual.telas.push(alvo);
  if (tipo === 'voltar_tela') { atual.voltar++; atual.telas.push(alvo); }
  salvar();
}

window.Teste = {
  log: (tipo, alvo) => registrar(tipo, alvo),
  toque(alvo, bruto) {
    if (!atual) return;
    if (alvo) { atual.toques++; registrar('toque', descrever(alvo)); }
    else { atual.fora++; registrar('toque_fora_do_alvo', descrever(bruto)); }
    painel();
  },
  marco(m) { if (!atual) return; atual.marcos.push(m); registrar('marco', m); painel(); }
};

function iniciar(letra) {
  if (atual) encerrar('interrompida');
  window.App.reset();
  atual = { tarefa: letra, t0: agora(), inicio: new Date().toISOString(), toques: 0, fora: 0, voltar: 0, ajudas: 0, telas: ['H01'], marcos: [] };
  registrar('inicio_tarefa', TAREFAS[letra].nome);
  registrar('tela', 'H01');
  atual.telas = ['H01'];
  clearInterval(timer); timer = setInterval(painel, 500);
  painel();
}

function encerrar(resultado) {
  if (!atual) return;
  const dur = (agora() - atual.t0) / 1000;
  registrar('fim_tarefa', resultado);
  const caminho = atual.telas.filter((t, i, a) => i === 0 || t !== a[i - 1]);
  sessao.resumo.push({
    participante: sessao.participante, tarefa: atual.tarefa, resultado,
    duracao_s: +dur.toFixed(1), toques: atual.toques, toques_fora_do_alvo: atual.fora,
    voltar: atual.voltar, ajudas: atual.ajudas, telas_visitadas: caminho.length,
    telas_unicas: new Set(caminho).size, caminho: caminho.join(' > '), marcos: atual.marcos.join(' | '),
    seq: '', inicio: atual.inicio
  });
  salvar();
  atual = null; clearInterval(timer);
  painel(true);
}

function ajuda() { if (!atual) return; atual.ajudas++; registrar('ajuda_moderador', ''); painel(); }
function nota(txt) { if (!txt) return; if (atual) registrar('nota', txt); else { sessao.eventos.push({ participante: sessao.participante, tarefa: '', t_ms: '', ts: new Date().toISOString(), tipo: 'nota', tela: window.App?.tela, overlay: '', alvo: txt }); salvar(); } painel(); }
function seq(v) { const r = sessao.resumo[sessao.resumo.length - 1]; if (!r) return; r.seq = v; salvar(); painel(); }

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
function exportar() {
  const p = sessao.participante.replace(/\W+/g, '');
  const dia = new Date().toISOString().slice(0, 10);
  if (!sessao.resumo.length && !sessao.eventos.length) { alert('Ainda não há dados nesta sessão.'); return; }
  baixar(`rede-segura-${dia}-${p}-resumo.csv`, csv(sessao.resumo));
  setTimeout(() => baixar(`rede-segura-${dia}-${p}-eventos.csv`, csv(sessao.eventos)), 300);
}

/* ---------- painel ---------- */
const el = document.createElement('aside');
el.className = 'moderador';
el.setAttribute('aria-label', 'Painel do moderador');

function mmss(s) { s = Math.floor(s); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }

function painel(full) {
  const minimizado = document.body.classList.contains('painel-min');
  const t = atual ? (agora() - atual.t0) / 1000 : 0;
  const ultimo = sessao.resumo[sessao.resumo.length - 1];
  const doParticipante = sessao.resumo.filter(r => r.participante === sessao.participante);
  el.innerHTML = minimizado
    ? `<button class="mod-min" data-m="max" title="Mostrar painel (Alt+M)">${atual ? '● ' + atual.tarefa + ' ' + mmss(t) : '◧'}</button>`
    : `<div class="mod-head"><b>Moderador</b><button data-m="min" title="Minimizar (Alt+M)">—</button></div>
    <label class="mod-l">Participante <input id="mod-p" value="${sessao.participante}" ${atual ? 'disabled' : ''}></label>
    <div class="mod-sec">Tarefas <small>Alt+1…5</small></div>
    <div class="mod-tasks">${Object.entries(TAREFAS).map(([k, v], i) => `<button data-m="t" data-k="${k}" class="${atual?.tarefa === k ? 'on' : ''} ${doParticipante.some(r => r.tarefa === k) ? 'feita' : ''}" title="${v.nome}\nCaminho ótimo: ${v.caminho}">${k}</button>`).join('')}</div>
    ${atual ? `<div class="mod-now"><div class="mod-nome">${TAREFAS[atual.tarefa].nome}</div>
      <div class="mod-timer">${mmss(t)}</div>
      <div class="mod-stats"><span>toques <b>${atual.toques}</b></span><span>fora do alvo <b>${atual.fora}</b></span><span>voltar <b>${atual.voltar}</b></span><span>ajudas <b>${atual.ajudas}</b></span></div>
      <div class="mod-stats"><span>tela <b>${window.App?.tela}</b> ${window.App?.overlay ? '+ ' + window.App.overlay : ''}</span></div>
      ${atual.marcos.length ? `<div class="mod-marcos">${atual.marcos.map(m => `<span>✓ ${m}</span>`).join('')}</div>` : ''}
      <div class="mod-end"><button data-m="ok" class="ok">Sucesso <small>Alt+S</small></button><button data-m="ajudaok">Com ajuda <small>Alt+A</small></button><button data-m="falha" class="bad">Falha <small>Alt+F</small></button></div>
      <button data-m="ajuda" class="mod-wide">Registrar ajuda dada <small>Alt+H</small></button></div>`
      : (ultimo && ultimo.seq === '' ? `<div class="mod-now"><div class="mod-nome">SEQ da tarefa ${ultimo.tarefa}: "No geral, quão fácil ou difícil foi esta tarefa?"</div>
      <div class="mod-seq">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button data-m="seq" data-v="${n}">${n}</button>`).join('')}</div><div class="mod-hint">1 = muito difícil · 7 = muito fácil</div></div>` : `<div class="mod-hint" style="margin:8px 0">Nenhuma tarefa em andamento.</div>`)}
    <form class="mod-nota"><input id="mod-nota" placeholder="Nota rápida (Enter)"></form>
    <div class="mod-sec">Simular</div>
    <div class="mod-row"><button data-m="online">${window.App?.online === false ? '📶 Voltar internet' : '📵 Sem internet'} <small>Alt+O</small></button><button data-m="lock">🔒 Reabrir app <small>Alt+L</small></button></div>
    <div class="mod-row"><button data-m="reset">↺ Reiniciar app <small>Alt+R</small></button></div>
    <div class="mod-sec">Sessão <small>${sessao.resumo.length} tarefa(s) · ${sessao.eventos.length} eventos</small></div>
    <div class="mod-table">${sessao.resumo.slice(-8).map(r => `<div><b>${r.participante} ${r.tarefa}</b> ${r.resultado} · ${String(r.duracao_s).replace('.', ',')}s · ${r.toques} toques · SEQ ${r.seq || '–'}</div>`).join('') || '<div class="mod-hint">vazio</div>'}</div>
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
  if (m === 'online') { window.App.setOnline(!window.App.online); registrar('simulacao', window.App.online ? 'online' : 'offline'); }
  if (m === 'lock') { window.App.bloquear(); registrar('simulacao', 'reabrir_app'); }
  if (m === 'reset') window.App.reset();
  if (m === 'exp') exportar();
  if (m === 'limpar' && confirm('Apagar todos os dados desta sessão do navegador? Exporte antes se precisar.')) { sessao = novaSessao(); atual = null; salvar(); }
  painel();
});
el.addEventListener('change', (e) => { if (e.target.id === 'mod-p') { sessao.participante = e.target.value.trim() || 'P01'; salvar(); painel(); } });
el.addEventListener('submit', (e) => { e.preventDefault(); const i = el.querySelector('#mod-nota'); nota(i.value.trim()); i.value = ''; });

document.addEventListener('keydown', (e) => {
  if (!e.altKey) return;
  const k = e.key.toLowerCase();
  const map = { s: () => encerrar('sucesso'), a: () => encerrar('sucesso_com_ajuda'), f: () => encerrar('falha'), h: ajuda, r: () => window.App.reset(), o: () => { window.App.setOnline(!window.App.online); registrar('simulacao', window.App.online ? 'online' : 'offline'); }, l: () => window.App.bloquear(), m: () => { document.body.classList.toggle('painel-min'); window.App.fit(); } };
  if (TECLAS[e.key]) { e.preventDefault(); iniciar(TECLAS[e.key]); painel(); return; }
  if (map[k]) { e.preventDefault(); map[k](); painel(); }
});

document.addEventListener('DOMContentLoaded', () => {
  document.body.classList.add('com-painel');
  document.body.appendChild(el);
  painel();
  window.App?.fit();
});
})();
