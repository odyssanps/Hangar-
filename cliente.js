/* =====================================================================
   CLIENTE · celular na mesa (entra pelo QR: ?m=TOKEN)
   abertura → segurar a bola 8 (3 s) → o que manda? → radar + promoções → valeu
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
  // asas no desenho da logo: 4 penas por lado, retas, com a ponta cortada subindo
  asas() {
    const penas = [[70, 92, 4], [97, 117, 22], [122, 140, 42], [145, 161, 62]];
    const pena = ([t, b, x]) => `<path d="M158 ${t}H${x + 22}Q${x + 6} ${t} ${x} ${t - 9}L${x + 10} ${b - 3}Q${x + 14} ${b} ${x + 26} ${b}H158z"/>`;
    const brilho = ([t, , x]) => `<path d="M158 ${t + 4}H${x + 24}"/>`;
    const ala = tr => `<g transform="${tr}"><g fill="url(#ouroA)" stroke="#3a1d00" stroke-width="3" stroke-linejoin="round">${penas.map(pena).join('')}</g><g stroke="#fff3c4" stroke-width="2.2" stroke-linecap="round" opacity=".75">${penas.map(brilho).join('')}</g></g>`;
    return `<svg class="asas" viewBox="0 0 400 250" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs><linearGradient id="ouroA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset=".35" stop-color="#ffd23f"/><stop offset=".75" stop-color="#f0a400"/><stop offset="1" stop-color="#b86e00"/></linearGradient></defs>${ala('')}${ala('translate(400 0) scale(-1 1)')}</svg>`;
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
        <button class="bola" data-segurar aria-label="${O.esc(rot)}. Mantenha pressionado por 3 segundos para chamar.">
          <span class="enche" aria-hidden="true"><svg viewBox="0 0 200 20" preserveAspectRatio="none"><path d="M0 10Q25 0 50 10T100 10T150 10T200 10V20H0z"/></svg></span>
          <svg class="anel" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48.5"/></svg>
          <span class="oito">8</span><span class="rot">${O.esc(rot)}</span></button></div>
      <p class="cl-sub">${O.esc(sub)}</p><p class="cl-dica" data-dica>Mantenha pressionado por 3 segundos</p></div>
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
    else if (acc) { h2 = `${O.esc(nome)} aceitou e tá a caminho.`; sub = 'Pode voltar pra resenha, ele te acha.'; }
    else { h2 = 'Sinal enviado! O garçom já tá voando pra sua mesa.'; sub = O.sortear('espera', O.TXT.espera); }
    const cats = c ? O.catsDe(c) : (this.fila && this.fila.cats.length ? this.fila.cats : ['ajuda']);
    // ângulo do ponto vermelho: fixo por chamado (não pula a cada atualização)
    const ang = c ? [...c.id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 360 : 0;
    const desde = acc ? Math.max(0, O.agora() - c.accepted_at) : 0;
    return `<main class="cl cl-espera">${this.topo()}
      <section class="scope-w" aria-live="polite">
        <div class="scope${acc ? ' contato' : ''}" aria-hidden="true">
          <svg viewBox="0 0 200 200">${this.grade()}</svg>
          <i class="varre"></i><i class="eu"></i>
          ${acc ? `<i class="orbita" style="--ang:${ang}deg;--atraso:-${(desde / 1000).toFixed(1)}s"><i class="alvo"></i></i>` : ''}
        </div>
        <h2>${h2}</h2><p class="sub">${O.esc(sub)}</p>
        <div class="meta">${cats.map(O.catTag).join('')}${c ? '<button class="mais-pedido" data-a="mais">+ Pedir mais</button>' : ''}</div>
      </section>
      ${this.htmlPromos()}
      <div class="ja-fui"><button class="btn verde lg bloco" data-a="atendido">JÁ FUI ATENDIDO, VLW DEMAIS</button></div>
      ${this.rodape()}</main>`;
  },
  // grade do radar de caça: anéis de distância, cruz, marcas de rumo a cada 10°
  grade() {
    if (this._grade) return this._grade;
    let t = '';
    for (let a = 0; a < 360; a += 10) { const r = a % 30 ? 92 : 88, x = Math.sin(a * Math.PI / 180), y = -Math.cos(a * Math.PI / 180); t += `<line x1="${100 + x * r}" y1="${100 + y * r}" x2="${100 + x * 97}" y2="${100 + y * 97}"/>`; }
    const lab = [['000', 100, 16], ['090', 186, 103], ['180', 100, 192], ['270', 14, 103]].map(([n, x, y]) => `<text x="${x}" y="${y}">${n}</text>`).join('');
    return this._grade = `<defs><radialGradient id="fosforo"><stop offset="0" stop-color="#06311a"/><stop offset=".75" stop-color="#03200f"/><stop offset="1" stop-color="#010d06"/></radialGradient></defs>
      <circle cx="100" cy="100" r="98" fill="url(#fosforo)"/>
      <g fill="none" stroke="#39ff7a" stroke-opacity=".28" stroke-width=".8"><circle cx="100" cy="100" r="24"/><circle cx="100" cy="100" r="48"/><circle cx="100" cy="100" r="72"/><path d="M100 4V196M4 100H196M32 32L168 168M168 32L32 168" stroke-dasharray="2 3" stroke-opacity=".18"/></g>
      <g stroke="#39ff7a" stroke-opacity=".55" stroke-width="1">${t}</g><circle cx="100" cy="100" r="97" fill="none" stroke="#39ff7a" stroke-opacity=".55" stroke-width="1.2"/>
      <g fill="#39ff7a" fill-opacity=".7" font-family="JetBrains Mono,monospace" font-size="7" text-anchor="middle">${lab}</g>`;
  },
  htmlPromos() {
    const l = this.promos.filter(p => O.promoJanela(p)); if (!l.length) return '<div class="promos-vazio"></div>';
    return `<section class="promos"><div class="promos-t"><h3>Promoções de hoje</h3>${l.length > 1 ? `<div class="pontos">${l.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}</div>
      <div class="carrossel" data-carrossel>${l.map(p => this.htmlPromo(p)).join('')}</div></section>`;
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
    this.valeu('Boa! Aproveita a noite.', 'Se precisar de novo, é só segurar a bola 8.');
  },
  valeu(t, sub) {
    if (O.$('.valeu')) return;
    const v = document.createElement('div'); v.className = 'valeu'; v.setAttribute('role', 'status');
    v.innerHTML = `<div><img src="assets/hangar-logo.png" alt="" width="88" height="88"><h2>${O.esc(t)}</h2><p>${O.esc(sub)}</p></div>`;
    document.body.appendChild(v); O.vibrar(30);
    setTimeout(() => { v.classList.add('sai'); }, 2600);
    setTimeout(() => { v.remove(); O.resortear(); this.tela = 'home'; this.render(); }, 3000);
  },

  /* ---------- acompanhamento ---------- */
  async consultar() {
    if (this.tela !== 'espera' || !this.call || this._cons) return; this._cons = true;
    try {
      const r = await this.S.clientPoll(this.token);
      if (!r.ok) return location.reload();
      O.sincronizar(r.now);
      const antes = this.call;
      if (!r.call) { this.call = null; this.valeu('Atendido! Aproveita a noite.', 'Se precisar de novo, é só segurar a bola 8.'); return; }
      this.call = r.call;
      if (antes.status !== r.call.status || antes.waiter_name !== r.call.waiter_name || antes.categories.join() !== r.call.categories.join()) { if (r.call.status === 'accepted') O.vibrar([40, 60, 40]); this.render(); }
    } catch (e) { } finally { this._cons = false; }
  },
  async atualizarPromos() {
    try { const r = await this.S.clientOpen(this.token); if (r.ok) { O.sincronizar(r.now); const mud = JSON.stringify(r.promos.map(p => p.id + p.ends_at)) !== JSON.stringify(this.promos.map(p => p.id + p.ends_at)); this.promos = r.promos; this.d.settings = r.settings; if (mud && this.tela === 'espera') this.render(); } } catch (e) { }
  },
  tique() {
    let sumiu = false;
    O.$$('[data-promo]').forEach(el => {
      const p = this.promos.find(x => x.id === el.dataset.promo); const j = p && O.promoJanela(p); if (!j) { sumiu = true; return; }
      const rel = el.querySelector('[data-rel]');
      if (!j.fim) { rel.textContent = 'Hoje, enquanto durar'; return; }
      const falta = j.fim - O.agora(), ult = falta < 3600e3;
      el.classList.toggle('ultima', ult);
      rel.innerHTML = `<span>${ult ? 'Última hora' : 'Acaba em'}</span><span class="mono">${O.hms(falta)}</span>`;
    });
    if (sumiu && this.tela === 'espera') this.render();
  },
  ligarCarrossel() {
    clearInterval(this._auto);
    const bola = O.$('[data-segurar]'); if (bola) this.ligarSegurar(bola);
    const c = O.$('[data-carrossel]'), pts = O.$$('.pontos i'); if (!c || !pts.length) return;
    const atual = () => Math.round(c.scrollLeft / c.clientWidth);
    c.addEventListener('scroll', O.debounce(() => { const i = atual(); pts.forEach((p, k) => p.classList.toggle('on', k === i)); }, 60), { passive: true });
    let parado = 0; c.addEventListener('pointerdown', () => { parado = Date.now(); }, { passive: true });
    // passa sozinho a cada 6 s; pausa 12 s se a pessoa mexer
    this._auto = setInterval(() => { if (Date.now() - parado < 12000 || document.hidden) return; const n = c.children.length, i = (atual() + 1) % n; c.scrollTo({ left: i * c.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, 6000);
  },
  // segurar 3 s para chamar: a bola enche; soltou antes, esvazia
  ligarSegurar(b) {
    const TEMPO = 3000, dica = O.$('[data-dica]'), rot = b.querySelector('.rot'), txt = rot.textContent;
    let p = 0, segurando = false, ult = 0, raf = 0, inicio = 0, seg = 0;
    const pinta = () => { b.style.setProperty('--p', p.toFixed(4)); };
    const passo = t => {
      const dt = ult ? t - ult : 16; ult = t;
      p = segurando ? Math.min(1, p + dt / TEMPO) : Math.max(0, p - dt / 600);
      pinta();
      const s = Math.floor(p * 3); if (segurando && s > seg) { seg = s; O.vibrar(15); }
      if (segurando) rot.textContent = p >= 1 ? 'CHAMANDO' : `SEGURA… ${Math.max(1, 3 - Math.floor(p * 3))}`;
      if (p >= 1 && segurando) { segurando = false; b.classList.add('cheia'); O.vibrar([40, 50, 80]); setTimeout(() => { this.sel.clear(); this.tela = 'escolha'; this.render(); }, 260); return; }
      if (segurando || p > 0) raf = requestAnimationFrame(passo); else { rot.textContent = txt; raf = 0; }
    };
    const comeca = e => { if (segurando || b.classList.contains('cheia')) return; e && e.preventDefault(); segurando = true; inicio = Date.now(); seg = 0; b.classList.add('segurando'); O.vibrar(10); ult = 0; if (!raf) raf = requestAnimationFrame(passo); };
    const solta = () => {
      if (!segurando) return; segurando = false; b.classList.remove('segurando'); rot.textContent = txt;
      if (Date.now() - inicio < 600 && dica) { dica.classList.remove('balanca'); void dica.offsetWidth; dica.classList.add('balanca'); }
    };
    b.addEventListener('pointerdown', e => { if (e.button > 0) return; try { b.setPointerCapture(e.pointerId); } catch (er) { } comeca(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, solta));
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) comeca(e); });
    b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') solta(); });
  },
};
window.Cliente = Cliente;
