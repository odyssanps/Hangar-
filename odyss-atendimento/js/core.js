/* =====================================================================
   ODYSS · núcleo compartilhado (utilidades, textos, ícones, alertas)
   ===================================================================== */
'use strict';
const O = window.O = {};
O.$ = (s, r = document) => r.querySelector(s);
O.$$ = (s, r = document) => [...r.querySelectorAll(s)];
O.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
O.pad = (n, k = 2) => String(Math.max(0, Math.floor(n))).padStart(k, '0');
O.uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
O.token = (n = 10) => { const a = 'abcdefghjkmnpqrstuvwxyz23456789', b = new Uint8Array(n); crypto.getRandomValues(b); return Array.from(b, x => a[x % a.length]).join(''); };
O.LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
};
O.SS = {
  get(k, d) { try { const v = sessionStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
};
O.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
O.params = new URLSearchParams(location.search);

/* ---------------- tempo (com correção do relógio do aparelho) ---------------- */
O.offset = 0; // servidor - aparelho
O.agora = () => Date.now() + O.offset;
O.sincronizar = srvNow => { if (srvNow) O.offset = srvNow - Date.now(); };
O.mmss = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return s >= 3600 ? O.pad(s / 3600) + ':' + O.pad(s % 3600 / 60) + ':' + O.pad(s % 60) : O.pad(s / 60) + ':' + O.pad(s % 60); };
O.hms = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return O.pad(s / 3600) + ':' + O.pad(s % 3600 / 60) + ':' + O.pad(s % 60); };
O.dur = ms => { if (ms == null || isNaN(ms)) return '—'; const s = Math.round(ms / 1000); return s < 60 ? s + 's' : Math.floor(s / 60) + 'min ' + O.pad(s % 60) + 's'; };
O.hora = ts => { const d = new Date(ts); return O.pad(d.getHours()) + ':' + O.pad(d.getMinutes()); };
O.moeda = n => (+n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
// "noite" do bar: o dia operacional vira às 06:00 (uma noite que passa da meia-noite conta como um dia só)
O.inicioNoite = (ts = O.agora()) => { const d = new Date(ts); if (d.getHours() < 6) d.setDate(d.getDate() - 1); d.setHours(6, 0, 0, 0); return d.getTime(); };
O.faixa = (ms, cfg) => { const m = ms / 60000; return m < (cfg.warn_min ?? 2) ? 't-vd' : m < (cfg.late_min ?? 5) ? 't-am' : 't-vm'; };

/* ---------------- textos (sorteio sem repetir a última) ---------------- */
O.TXT = {
  topo: ['Que bom que você veio. A noite oficialmente começou.', 'Sua sede acaba aqui. O que manda hoje?', 'A noite não se serve sozinha.', 'Tá na mesa certa. Qual vai ser a próxima?', 'Resenha boa pede reposição rápida.'],
  botao: [['CHAMAR A TROPA', 'Preciso de atendimento na mesa'], ['CHAMAR O GARÇOM', 'Sem pressa, mas com vontade'], ['PRECISO DE AJUDA', 'A mesa tá chamando']],
  espera: ['Respira fundo, já estamos chegando.', 'Pode voltar pra resenha, a gente te acha.', 'Sinal na torre. Pouso autorizado na sua mesa.'],
};
O.CATS = {
  alcool: { nome: 'Bebida com álcool', apelido: 'OS TRABALHOS', cls: 'alc', icone: 'copo', frases: ['Hidratação recreativa. Manda o garçom!', 'Tô precisando de um drink urgente.', 'Descendo mais uma rodada.', 'Manter o nível da resenha.', 'Hidratação com teor alcoólico.', 'Porque água é só o aquecimento.', 'Reposição de coragem e estilo.', 'Um gole e o papo flui melhor.'] },
  sem: { nome: 'Sem álcool', apelido: 'DE BOA NA LAGOA', cls: 'sem', icone: 'gota', frases: ['Tô no modo motorista da rodada (ou só na água mesmo).', 'Refrescância zero álcool, 100% estilo.', 'Manda um suco, refri ou água com gás.', 'Foco total, zero ressaca amanhã.', 'Só no gelo, limão e respeito.', 'Refrescância sem perder o ritmo.', 'Modo consciente ativado.', 'Água, refri ou suco: o importante é estar aqui.'] },
  comida: { nome: 'Comida', apelido: 'ME SALVA, TÔ COM FOME', cls: 'com', icone: 'prato', frases: ['Preciso forrar o estômago antes que seja tarde.', 'Manda o garçom com as opções de rango e petisco.', 'A fome bateu forte aqui na mesa.', 'Me ajuda, tô com fome.', 'Segurar a onda antes que bata.', 'Um petisco resolve 80% dos problemas.', 'O estômago abriu chamado urgente.', 'Forrar o estômago pra aguentar a noite.', 'Bob mood: na paz, mas com fome.'] },
  ajuda: { nome: 'Só chamar', apelido: 'ATENDIMENTO', cls: 'ajuda', icone: 'mao', frases: [] },
};
// uma frase por visita (não troca enquanto a pessoa lê) e nunca a mesma da visita anterior
O._sorteios = {};
O.sortear = (chave, lista) => {
  const m = O._sorteios[chave]; if (m != null && m < lista.length) return lista[m];
  const k = 'od_u_' + chave, ult = O.LS.get(k, -1);
  let i = Math.floor(Math.random() * lista.length); if (lista.length > 1 && i === ult) i = (i + 1) % lista.length;
  O.LS.set(k, i); O._sorteios[chave] = i; return lista[i];
};
O.resortear = () => { O._sorteios = {}; };

/* ---------------- ícones (traço) ---------------- */
const ICP = {
  copo: '<path d="M6 3h12l-1.5 7.5a4.5 4.5 0 0 1-9 0z"/><path d="M12 15v5M8 21h8M7 7h10"/>',
  gota: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
  prato: '<path d="M4 14h16a8 8 0 0 1-16 0z"/><path d="M12 6v2M8.5 7.5l1 1.5M15.5 7.5l-1 1.5M3 18h18"/>',
  mao: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4a1.5 1.5 0 0 1 3 0v6.5M14 10.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-.5A6.5 6.5 0 0 1 4 16.4L3.5 14a1.5 1.5 0 0 1 2.6-1.3L8 15"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', voltar: '<path d="M15 5l-7 7 7 7"/>', mais: '<path d="M12 5v14M5 12h14"/>',
  sino: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>', mudo: '<path d="M6 16V11a6 6 0 0 1 9.5-4.9M18 11v5l1.5 2H8"/><path d="M4 4l16 16"/>',
  sair: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>', tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
  qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.5"/>', gente: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a5 5 0 0 1 3.5 6"/>',
  ajuste: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', imprimir: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
  lixo: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', girar: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>', editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', grafico: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', ao_vivo: '<circle cx="12" cy="12" r="3"/><path d="M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', foto: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-9 9"/>',
  soltar: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', aviao: '<path d="M2 13l8-1 4-8h2l-1.5 8H21l1 2-7.5 1L16 22h-2l-4-6-8-1z"/>',
};
O.ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICP[n] || ''}</svg>`;
O.catTag = c => { const k = O.CATS[c] ? c : 'ajuda'; return `<span class="tag cat-${k}">${O.ic(O.CATS[k].icone)}${O.esc(O.CATS[k].nome)}</span>`; };
O.catsDe = call => (call && call.categories && call.categories.length ? call.categories : ['ajuda']);

/* ---------------- avisos ---------------- */
O.toast = (msg, cor = 'var(--ouro)', ms = 3600) => {
  let box = O.$('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
  const t = document.createElement('div'); t.className = 'toast'; t.style.setProperty('--c', cor); t.innerHTML = '<span>' + msg + '</span>'; box.appendChild(t); setTimeout(() => t.remove(), ms);
};
O.modal = (html, { onClose } = {}) => {
  const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="caixa" role="dialog" aria-modal="true">${html}</div>`;
  const fechar = () => { m.remove(); document.removeEventListener('keydown', esc); onClose && onClose(); };
  const esc = e => { if (e.key === 'Escape') fechar(); };
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-fechar]')) fechar(); });
  document.addEventListener('keydown', esc); document.body.appendChild(m);
  const f = m.querySelector('[autofocus]'); if (f) setTimeout(() => f.focus(), 40);
  m.fechar = fechar; return m;
};
O.confirmar = (titulo, texto, ok = 'Confirmar', cor = '') => new Promise(res => {
  let r = false;
  const m = O.modal(`<h2>${titulo}</h2><p class="dica">${texto}</p><div class="acoes"><button class="btn neutro" data-fechar>Cancelar</button><button class="btn cheio ${cor}" data-ok>${ok}</button></div>`, { onClose: () => res(r) });
  m.querySelector('[data-ok]').onclick = () => { r = true; m.fechar(); };
});

/* ---------------- som, vibração e tela acesa ---------------- */
O.Som = {
  ctx: null, ligado: O.LS.get('od_som', true),
  destravar() { try { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume(); const o = this.ctx.createOscillator(), g = this.ctx.createGain(); g.gain.value = 0; o.connect(g).connect(this.ctx.destination); o.start(); o.stop(this.ctx.currentTime + .02); } catch (e) { } },
  tom(f, t0, dur, vol = .25, tipo = 'sine') { const c = this.ctx; const o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(0, c.currentTime + t0); g.gain.linearRampToValueAtTime(vol, c.currentTime + t0 + .02); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + t0 + dur); o.connect(g).connect(c.destination); o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + dur + .05); },
  alerta() { if (!this.ligado || !this.ctx) return; try { [[880, 0], [1175, .16], [880, .32], [1175, .48], [1568, .64]].forEach(([f, t]) => this.tom(f, t, .22, .3, 'triangle')); } catch (e) { } },
  ok() { if (!this.ligado || !this.ctx) return; try { this.tom(660, 0, .15, .18); this.tom(990, .12, .3, .18); } catch (e) { } },
  alternar() { this.ligado = !this.ligado; O.LS.set('od_som', this.ligado); if (this.ligado) this.destravar(); return this.ligado; },
};
O.vibrar = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } };
O.Tela = {
  lock: null,
  async manterAcesa() {
    if (!('wakeLock' in navigator)) return false;
    try { this.lock = await navigator.wakeLock.request('screen'); return true; } catch (e) { return false; }
  },
  ligarAutoReativar() { document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && O.Tela.querAcesa) O.Tela.manterAcesa(); }); },
};

/* ---------------- promoções: está no ar? quando termina? ---------------- */
// p: { starts_at, ends_at (ms) } ou { recurrence: { days:[0-6], start:'HH:MM', end:'HH:MM' } }
O.promoJanela = (p, agora = O.agora()) => {
  if (!p || p.active === false) return null;
  const r = p.recurrence;
  if (r && r.days && r.days.length && r.start && r.end) {
    const [h1, m1] = r.start.split(':').map(Number), [h2, m2] = r.end.split(':').map(Number);
    for (const off of [-1, 0]) { // janela que começou ontem e cruza a meia-noite, ou a de hoje
      const d = new Date(agora); d.setDate(d.getDate() + off); d.setHours(h1, m1, 0, 0);
      if (!r.days.includes(d.getDay())) continue;
      const ini = d.getTime(), f = new Date(d); f.setHours(h2, m2, 0, 0); if (f.getTime() <= ini) f.setDate(f.getDate() + 1);
      if (agora >= ini && agora < f.getTime() && (!p.ends_at || agora < p.ends_at)) return { ini, fim: f.getTime() };
    }
    return null;
  }
  if (p.starts_at && agora < p.starts_at) return null;
  if (p.ends_at && agora >= p.ends_at) return null;
  return { ini: p.starts_at || agora, fim: p.ends_at || null };
};
O.promoStatus = (p, agora = O.agora()) => {
  if (p.active === false) return ['Pausada', 'var(--apagado)'];
  if (O.promoJanela(p, agora)) return ['No ar', 'var(--ok)'];
  if (p.recurrence && p.recurrence.days && p.recurrence.days.length) return ['Recorrente', 'var(--ciano)'];
  if (p.starts_at && agora < p.starts_at) return ['Agendada', 'var(--ciano)'];
  return ['Encerrada', 'var(--apagado)'];
};
O.DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/* ---------------- imagem: recorte 4:3 e compressão ---------------- */
O.prepararFoto = async (file, larg = 1200) => {
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { throw new Error('não consegui abrir essa imagem (no iPhone, prefira JPG)'); }
  const alvo = 4 / 3, r = bmp.width / bmp.height; let sw = bmp.width, sh = bmp.height, sx = 0, sy = 0;
  if (r > alvo) { sw = sh * alvo; sx = (bmp.width - sw) / 2; } else { sh = sw / alvo; sy = (bmp.height - sh) / 2; }
  const W = Math.min(larg, Math.round(sw)), H = Math.round(W / alvo), c = document.createElement('canvas'); c.width = W; c.height = H;
  c.getContext('2d').drawImage(bmp, sx, sy, sw, sh, 0, 0, W, H);
  return await new Promise(res => c.toBlob(res, 'image/jpeg', .82));
};
O.blobParaDataURL = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });

/* ---------------- QR ---------------- */
O.qrSvg = texto => { const q = qrcode(0, 'M'); q.addData(texto); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); };
O.urlMesa = (cfg, token) => { const base = (cfg && cfg.public_url) || (location.origin + location.pathname); return base.replace(/[?#].*$/, '') + '?m=' + token; };
O.urlSuspeita = u => /localhost|127\.0\.0\.1|file:|claudeusercontent|claude\.ai|\.local\b/i.test(u || '');

/* ---------------- conexão ---------------- */
O.Rede = {
  init() {
    const upd = () => { let b = O.$('.offline'); if (!navigator.onLine) { if (!b) { b = document.createElement('div'); b.className = 'offline'; b.textContent = 'Sem sinal, tentando de novo…'; document.body.appendChild(b); } } else if (b) b.remove(); };
    addEventListener('online', upd); addEventListener('offline', upd); upd();
  },
  async tentar(fn, { tentativas = 6, aviso } = {}) {
    let espera = 800;
    for (let i = 0; ; i++) {
      try { return await fn(); }
      catch (e) { if (i >= tentativas - 1 || e.definitivo) throw e; if (aviso) aviso(i); await new Promise(r => setTimeout(r, espera)); espera = Math.min(espera * 1.7, 6000); }
    }
  },
};
