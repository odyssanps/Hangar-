/* =====================================================================
   CLIENTE · celular na mesa (entra pelo QR: ?m=TOKEN)
   abertura → bola 8 → o que manda? → torre de controle + promoções → valeu
   ===================================================================== */
'use strict';
const Cliente = {
  token: '', d: null, call: null, tela: 'home', sel: new Set(), enviando: false, fila: null, promos: [],
  get S() { return O.Store; },
  chaveFila() { return 'od_fila_' + this.token; },

  async iniciar(token) {
    this.token = token; document.title = 'Hangar 08 · chamar atendimento';
    O.Rede.init();
    const app = O.$('#app');
    const boot = !O.SS.get('od_boot_' + token) && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (boot) this.abertura();
    let r;
    try { r = await O.Rede.tentar(() => this.S.clientOpen(token), { tentativas: 8 }); }
    catch (e) { return this.erro('Sem conexão', 'Não consegui falar com o bar. Confere o Wi-Fi ou o 4G e tenta de novo.', true); }
    if (!r.ok) return r.reason === 'inactive' ? this.erro('Mesa fora do ar', `O QR da ${O.esc(r.table && r.table.label || 'mesa')} está desativado. Chama o garçom com a mão mesmo, que ele resolve.`) : this.erro('QR não reconhecido', 'Esse código não é de nenhuma mesa ativa. Pode ter sido trocado. Chama o garçom que ele te ajuda.');
    O.sincronizar(r.now); this.d = r; this.call = r.call; this.promos = r.promos || [];
    this.fila = O.LS.get(this.chaveFila(), null);
    this.tela = this.call || this.fila ? 'espera' : 'home';
    if (boot) await new Promise(res => setTimeout(res, 1250));
    this.render();
    if (boot) { O.SS.set('od_boot_' + token, 1); const b = O.$('.boot'); if (b) { b.classList.add('sai'); setTimeout(() => b.remove(), 450); } }
    if (this.fila && !this.call) this.reenviar();
    // acompanhamento: o cliente não tem tempo real (segurança), então consulta a cada 4 s
    setInterval(() => { if (!document.hidden) this.consultar(); }, 4000);
    setInterval(() => { if (!document.hidden) this.atualizarPromos(); }, 60000);
    setInterval(() => this.tique(), 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.consultar(); });
    addEventListener('online', () => { if (this.fila) this.reenviar(); });
    app.addEventListener('click', e => this.clique(e));
  },

  abertura() {
    const b = document.createElement('div'); b.className = 'boot';
    b.innerHTML = `<div><img src="assets/hangar-logo.png" alt="Hangar 08"><div class="lin">CONECTANDO À SUA MESA</div><div class="trilho"><i></i></div></div>`;
    document.body.appendChild(b);
  },
  erro(t, txt, tentar) {
    O.$('.boot') && O.$('.boot').remove();
    O.$('#app').innerHTML = `<div class="cl"><div class="cl-erro"><img class="cl-logo" style="width:92px;height:92px" src="assets/hangar-logo.png" alt="Hangar 08"><h1 class="glitch" data-t="${O.esc(t)}">${O.esc(t)}</h1><p>${txt}</p>${tentar ? '<button class="btn cheio" onclick="location.reload()">Tentar de novo</button>' : ''}</div>${this.rodape()}</div>`;
  },

  /* ---------- telas ---------- */
  topo() {
    const l = this.d.table.label;
    return `<header class="cl-topo"><img class="cl-logo" src="assets/hangar-logo.png" alt="${O.esc(this.d.settings.bar_name || 'Hangar 08')}"><span class="cl-mesa"><i class="ponto"></i><b>${O.esc(l.toUpperCase())}</b> • NA ÁREA</span></header>`;
  },
  rodape() {
    const s = (this.d && this.d.settings) || {}, url = s.odyss_url, tag = url ? 'a' : 'div';
    return `<${tag} class="odyss" ${url ? `href="${O.esc(url)}" target="_blank" rel="noopener"` : ''}><span class="marca">ODYS<b>S</b></span><span class="assina"><i>//</i>${O.esc(s.odyss_msg || 'Ferramentas digitais')}</span></${tag}>`;
  },
  asas() {
    const ala = (s) => `<g transform="${s}"><path d="M150 86H10l16 14h124zM150 112H34l16 14h100zM150 138H58l16 14h76z" fill="url(#ouro)" stroke="#2a1600" stroke-width="2.5" stroke-linejoin="round"/><path d="M150 90H22M150 116H46M150 142H70" stroke="#fff6cf" stroke-width="2" opacity=".6"/></g>`;
    return `<svg class="asas" viewBox="0 0 400 250" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs><linearGradient id="ouro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset=".55" stop-color="#ffc233"/><stop offset="1" stop-color="#c77a00"/></linearGradient></defs>${ala('')}${ala('translate(400 0) scale(-1 1)')}</svg>`;
  },
  render() {
    const app = O.$('#app');
    if (this.tela === 'home') app.innerHTML = this.htmlHome();
    else if (this.tela === 'escolha') app.innerHTML = this.htmlEscolha();
    else app.innerHTML = this.htmlEspera();
    this.tique(); this.ligarCarrossel();
    if (this._ult !== this.tela) window.scrollTo(0, 0); this._ult = this.tela;
  },
  htmlHome() {
    const frase = O.sortear('topo', O.TXT.topo), [rot, sub] = O.sortear('botao', O.TXT.botao);
    return `<main class="cl">${this.topo()}
      <div class="cl-meio"><section class="cl-hero"><h1 class="glitch" data-t="${O.esc(frase)}">${O.esc(frase)}</h1></section>
      <div class="bola-wrap">${this.asas()}<i class="radar"></i><i class="radar r2"></i>
        <button class="bola" data-a="chamar" aria-label="${O.esc(rot)}: ${O.esc(sub)}"><span class="oito">8</span><span class="rot">${O.esc(rot)}</span></button></div>
      <p class="cl-sub">${O.esc(sub)}</p></div>
      <button class="cl-espiar" data-a="cardapio">Só quero dar uma espiada no cardápio</button>
      ${this.rodape()}</main>`;
  },
  htmlEscolha() {
    const ja = !!this.call;
    const card = k => { const c = O.CATS[k], fr = O.sortear('cat_' + k, c.frases), bob = /^Bob mood/.test(fr), on = this.sel.has(k);
      return `<button class="esc ${c.cls}${bob ? ' bob' : ''}" data-cat="${k}" aria-pressed="${on}"><span class="ic">${O.ic(c.icone)}</span><span><span class="ap">${c.apelido}</span><span class="nm">${c.nome}</span><span class="fr">${O.esc(fr)}</span></span><span class="ck">${on ? O.ic('check') : ''}</span></button>`; };
    const n = this.sel.size;
    return `<main class="cl">${this.topo()}
      <div class="cl-volta" style="margin-top:18px"><button class="ico" data-a="voltar" aria-label="Voltar">${O.ic('voltar')}</button><h2 class="glitch" data-t="O que manda?">O que manda?</h2></div>
      <p class="dica" style="margin:0">${ja ? 'Seu chamado já está na fila. O que você marcar aqui entra junto.' : 'Pode marcar mais de um. Assim o garçom já chega sabendo.'}</p>
      <div class="escolhas">${['alcool', 'sem', 'comida'].map(card).join('')}</div>
      <div class="cl-enviar"><button class="btn cheio lg bloco" data-a="enviar" ${n && !this.enviando ? '' : 'disabled'}>${this.enviando ? 'Enviando…' : ja ? 'Adicionar ao chamado' : n ? `Mandar chamado${n > 1 ? ` (${n})` : ''}` : 'Escolha uma opção'}</button>
        ${ja ? '' : `<button class="so-chamar" data-a="so-chamar" ${this.enviando ? 'disabled' : ''}>Só chamar o garçom, sem escolher</button>`}</div></main>`;
  },
  htmlEspera() {
    const c = this.call, acc = c && c.status === 'accepted', nome = acc ? (c.waiter_name || 'O garçom') : '';
    let h2, sub;
    if (!c) { h2 = 'Segurando seu chamado…'; sub = 'Sem sinal agora. Ele sai sozinho assim que a conexão voltar.'; }
    else if (acc) { h2 = `${O.esc(nome)} tá voando pra sua mesa.`; sub = 'Chamado aceito. Pode voltar pra resenha.'; }
    else { h2 = 'Sinal enviado! O garçom já tá voando pra sua mesa.'; sub = O.sortear('espera', O.TXT.espera); }
    const cats = c ? O.catsDe(c) : (this.fila && this.fila.cats.length ? this.fila.cats : ['ajuda']);
    return `<main class="cl">${this.topo()}
      <section class="torre${acc ? ' aceito' : ''}" aria-live="polite"><div class="lin"><div class="scope">${acc ? `<span class="av">${O.esc(nome.trim()[0] || 'G').toUpperCase()}</span>` : ''}</div>
        <div><h2>${h2}</h2><p class="sub">${O.esc(sub)}</p></div></div>
        <div class="meta">${cats.map(O.catTag).join('')}<span class="cron mono" data-cron title="Tempo desde o chamado">00:00</span></div>
        ${c ? '<button class="mais-pedido" data-a="mais">+ Adicionar outro pedido</button>' : ''}</section>
      ${this.htmlPromos()}
      <div class="ja-fui"><button class="btn verde lg bloco" data-a="atendido">JÁ FUI ATENDIDO, VLW DEMAIS</button></div>
      ${this.rodape()}</main>`;
  },
  htmlPromos() {
    const l = this.promos.filter(p => O.promoJanela(p)); if (!l.length) return '';
    return `<div class="promos-t"><img src="assets/hangar-logo.png" alt=""><h3>Promoções de hoje</h3></div>
      <div class="carrossel" data-carrossel>${l.map(p => this.htmlPromo(p)).join('')}</div>
      ${l.length > 1 ? `<div class="pontos">${l.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}`;
  },
  htmlPromo(p) {
    const preco = p.kind !== 'event' && p.new_price != null, desc = preco && p.old_price > p.new_price ? Math.round((1 - p.new_price / p.old_price) * 100) : 0;
    return `<article class="promo" data-promo="${O.esc(p.id)}"><div class="foto">${p.image_url ? `<img src="${O.esc(p.image_url)}" alt="" loading="lazy">` : ''}
        ${p.kind === 'event' ? '<span class="selo atr">Atração</span>' : desc ? `<span class="selo">-${desc}%</span>` : ''}</div>
      <div class="corpo"><h4>${O.esc(p.title)}</h4>${p.description ? `<p>${O.esc(p.description)}</p>` : ''}
        ${preco ? `<div class="precos">${p.old_price ? `<s>${O.moeda(p.old_price)}</s>` : ''}<b>${O.moeda(p.new_price)}</b></div>` : ''}
        <div class="relogio" data-rel></div></div></article>`;
  },

  /* ---------- ações ---------- */
  async clique(e) {
    const esc = e.target.closest('[data-cat]');
    if (esc) { const k = esc.dataset.cat; this.sel.has(k) ? this.sel.delete(k) : this.sel.add(k); O.vibrar(12); return this.render(); }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'chamar') { O.vibrar(20); this.sel.clear(); this.tela = 'escolha'; return this.render(); }
    if (a === 'voltar') { this.tela = this.call ? 'espera' : 'home'; return this.render(); }
    if (a === 'mais') { this.sel.clear(); this.tela = 'escolha'; return this.render(); }
    if (a === 'enviar') return this.enviar([...this.sel]);
    if (a === 'so-chamar') return this.enviar(['ajuda']);
    if (a === 'atendido') return this.atendido();
    if (a === 'cardapio') {
      const u = this.d.settings.menu_url; if (u) return window.open(u, '_blank', 'noopener');
      return O.modal(`<h2>Cardápio</h2><p class="dica">O cardápio digital ainda não foi ligado aqui. Chama o garçom que ele te mostra as opções da casa.</p><div class="acoes"><button class="btn neutro" data-fechar>Fechar</button><button class="btn cheio" data-fechar onclick="Cliente.sel.clear();Cliente.tela='escolha';Cliente.render()">Chamar o garçom</button></div>`);
    }
  },
  async enviar(cats) {
    if (this.enviando || !cats.length) return;
    this.enviando = true; this.render();
    try {
      const r = await O.Rede.tentar(() => this.S.clientCall(this.token, cats), { tentativas: 3 });
      O.sincronizar(r.now); this.call = r.call; this.fila = null; O.LS.set(this.chaveFila(), null);
      if (r.merged) O.toast('Seu chamado já estava na fila. O pedido novo entrou junto.', 'var(--ouro)');
      O.vibrar([30, 40, 30]);
    } catch (e) {
      if (e.definitivo) { this.enviando = false; this.render(); return O.toast('Não deu pra chamar: ' + O.esc(e.message), 'var(--perigo)', 6000); }
      this.fila = { cats, ts: Date.now() }; O.LS.set(this.chaveFila(), this.fila);
      O.toast('Sem sinal. Seu chamado sai assim que a conexão voltar.', 'var(--atencao)', 6000);
      setTimeout(() => this.reenviar(), 5000);
    }
    this.enviando = false; this.sel.clear(); this.tela = 'espera'; this.render();
  },
  async reenviar() {
    if (!this.fila || this._reenv) return; this._reenv = true;
    try { const r = await this.S.clientCall(this.token, this.fila.cats); O.sincronizar(r.now); this.call = r.call; this.fila = null; O.LS.set(this.chaveFila(), null); O.toast('Chamado enviado!', 'var(--ok)'); this.render(); }
    catch (e) { setTimeout(() => { this._reenv = false; this.reenviar(); }, 5000); return; }
    this._reenv = false;
  },
  async atendido() {
    const c = this.call;
    if (c) { try { await O.Rede.tentar(() => this.S.clientDone(this.token, c.id), { tentativas: 3 }); } catch (e) { } }
    this.fila = null; O.LS.set(this.chaveFila(), null); this.call = null;
    this.valeu('Boa! Aproveita a noite.', 'Se precisar de novo, é só tocar na bola 8.');
  },
  valeu(t, sub) {
    if (O.$('.valeu')) return;
    const v = document.createElement('div'); v.className = 'valeu'; v.setAttribute('role', 'status');
    v.innerHTML = `<div><div class="ok">${O.ic('check')}</div><h2 class="glitch" data-t="${O.esc(t)}">${O.esc(t)}</h2><p>${O.esc(sub)}</p></div>`;
    document.body.appendChild(v); O.vibrar([20, 60, 20]);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (let i = 0; i < 36; i++) {
      const f = document.createElement('i'); f.className = 'faisca'; const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 220;
      f.style.cssText = `left:50%;top:42%;background:${['#ffc233', '#d40f0f', '#f6f1e4', '#1db26b'][i % 4]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d + 120}px`;
      document.body.appendChild(f); setTimeout(() => f.remove(), 1500);
    }
    setTimeout(() => { v.remove(); O.resortear(); this.tela = 'home'; this.render(); }, 3200);
  },

  /* ---------- acompanhamento ---------- */
  async consultar() {
    if (this.tela !== 'espera' || !this.call || this._cons) return; this._cons = true;
    try {
      const r = await this.S.clientPoll(this.token);
      if (!r.ok) return location.reload();
      O.sincronizar(r.now);
      const antes = this.call;
      if (!r.call) { this.call = null; this.valeu('Atendido! Aproveita a noite.', 'Se precisar de novo, é só tocar na bola 8.'); return; }
      this.call = r.call;
      if (antes.status !== r.call.status || antes.waiter_name !== r.call.waiter_name || antes.categories.join() !== r.call.categories.join()) { if (r.call.status === 'accepted') O.vibrar([40, 60, 40]); this.render(); }
    } catch (e) { } finally { this._cons = false; }
  },
  async atualizarPromos() {
    try { const r = await this.S.clientOpen(this.token); if (r.ok) { O.sincronizar(r.now); const mud = JSON.stringify(r.promos.map(p => p.id + p.ends_at)) !== JSON.stringify(this.promos.map(p => p.id + p.ends_at)); this.promos = r.promos; this.d.settings = r.settings; if (mud && this.tela === 'espera') this.render(); } } catch (e) { }
  },
  tique() {
    const cr = O.$('[data-cron]'); if (cr) cr.textContent = O.mmss(O.agora() - (this.call ? this.call.created_at : this.fila ? this.fila.ts : O.agora()));
    let sumiu = false;
    O.$$('[data-promo]').forEach(el => {
      const p = this.promos.find(x => x.id === el.dataset.promo); const j = p && O.promoJanela(p); if (!j) { sumiu = true; return; }
      const rel = el.querySelector('[data-rel]');
      if (!j.fim) { rel.innerHTML = '<span>Hoje, enquanto durar</span>'; return; }
      const falta = j.fim - O.agora(), tot = Math.max(1, j.fim - j.ini), ult = falta < 3600e3;
      el.classList.toggle('ultima', ult);
      rel.innerHTML = `<span>${ult ? 'Última hora' : 'Termina em'}</span><span class="mono">${O.hms(falta)}</span><span class="barra"><i style="width:${Math.max(2, falta / tot * 100)}%"></i></span>`;
    });
    if (sumiu && this.tela === 'espera') this.render();
  },
  ligarCarrossel() {
    const c = O.$('[data-carrossel]'), pts = O.$$('.pontos i'); if (!c || !pts.length) return;
    c.addEventListener('scroll', O.debounce(() => { const w = c.firstElementChild.offsetWidth + 14, i = Math.round(c.scrollLeft / w); pts.forEach((p, k) => p.classList.toggle('on', k === i)); }, 60), { passive: true });
  },
};
window.Cliente = Cliente;
