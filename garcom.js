/* =====================================================================
   GARÇOM · celular (iPhone ou Android)
   PIN → começar turno (libera som e tela acesa) → fila + alerta em tela cheia
   ===================================================================== */
'use strict';
const Garcom = {
  eu: null, ativos: [], cfg: {}, aba: 'fila', vistos: new Set(), dispensados: new Set(), turno: false, primeira: true,
  get S() { return O.Store; },

  async iniciar() {
    document.title = 'Garçom · Hangar 08';
    this.cfg = await this.S.getSettings();
    this.eu = O.LS.get('od_garcom', null);
    if (this.eu) { const ws = await this.S.listWaiters(); if (!ws.some(w => w.id === this.eu.id && w.active)) this.eu = null; }
    if (!this.eu) return this.login();
    this.telaTurno();
  },

  /* ---------- login com PIN ---------- */
  async login() {
    const ws = (await this.S.listWaiters()).filter(w => w.active); let quem = ws.length === 1 ? ws[0].id : null, pin = '';
    const app = O.$('#app');
    const draw = (erro) => {
      app.innerHTML = `<main class="eq"><div class="pin${erro ? ' erro' : ''}"><img src="assets/hangar-logo.png" width="72" height="72" style="border-radius:50%" alt="">
        <h1 class="glitch" data-t="Quem tá no turno?" style="font:700 26px var(--display);margin:12px 0 0">Quem tá no turno?</h1>
        ${ws.length ? `<div class="nomes">${ws.map(w => `<button data-w="${w.id}" class="${quem === w.id ? 'on' : ''}">${O.esc(w.name)}</button>`).join('')}</div>` : '<div class="vazio" style="margin:18px 0"><b>Nenhum garçom cadastrado</b>Cadastre a equipe em Admin › Equipe.</div>'}
        <p class="dica">${quem ? 'Digite seu PIN de 4 dígitos' : 'Toque no seu nome'}${this.S.modo === 'demo' ? ' · demo: Lucas 1111, Bia 2222, Rafa 3333, Duda 4444' : ''}</p>
        <div class="bolinhas">${[0, 1, 2, 3].map(i => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('')}</div>
        <div class="teclado">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button data-k="${k}" ${quem ? '' : 'disabled'} aria-label="${k === '⌫' ? 'Apagar' : k}">${k}</button>`).join('')}</div></div></main>`;
    };
    draw();
    app.onclick = async e => {
      const w = e.target.closest('[data-w]'); if (w) { quem = w.dataset.w; pin = ''; return draw(); }
      const k = e.target.closest('[data-k]'); if (!k || !quem) return;
      if (k.dataset.k === '⌫') pin = pin.slice(0, -1); else if (pin.length < 4) pin += k.dataset.k;
      draw();
      if (pin.length === 4) {
        const ok = await this.S.verifyPin(quem, pin);
        if (ok) { this.eu = { id: quem, name: ws.find(x => x.id === quem).name }; O.LS.set('od_garcom', this.eu); app.onclick = null; this.telaTurno(); }
        else { pin = ''; draw(true); O.vibrar(200); }
      }
    };
  },

  /* ---------- começar turno: um toque libera som, vibração e tela acesa (regra dos celulares) ---------- */
  telaTurno() {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
    O.$('#app').innerHTML = `<main class="eq"><div class="turno"><img src="assets/hangar-logo.png" width="96" height="96" style="border-radius:50%" alt="">
      <h1 class="glitch" data-t="Bora, ${O.esc(this.eu.name)}">Bora, ${O.esc(this.eu.name)}</h1>
      <p class="dica">Antes de começar, libere os alertas deste celular:</p>
      <ul><li>Som de chamado (deixe o celular fora do silencioso)</li><li>Tela sempre acesa durante o turno</li>${ios ? '<li>No iPhone não existe vibração pelo navegador: o alerta é visual e sonoro</li>' : '<li>Vibração a cada chamado novo</li>'}</ul>
      <button class="btn cheio lg bloco" id="gtOk">${O.ic('sino')}Começar turno</button>
      <button class="btn neutro sm" id="gtSair" style="margin-top:12px">Não sou ${O.esc(this.eu.name)}</button></div></main>`;
    O.$('#gtOk').onclick = async () => {
      O.Som.destravar(); O.Som.ok(); O.vibrar(60);
      O.Tela.querAcesa = true; const acesa = await O.Tela.manterAcesa(); O.Tela.ligarAutoReativar();
      if (!acesa) O.toast('Este navegador não deixa travar a tela acesa. Ajuste o bloqueio automático do celular para "nunca" durante o turno.', 'var(--atencao)', 7000);
      this.turno = true; this.montar();
    };
    O.$('#gtSair').onclick = () => { O.LS.set('od_garcom', null); this.eu = null; this.login(); };
  },

  /* ---------- tela principal ---------- */
  async montar() {
    O.$('#app').onclick = e => this.clique(e);
    await this.carregar(true);
    this.S.onChange(O.debounce(() => this.carregar(), 120));
    setInterval(() => this.tique(), 1000);
    setInterval(() => this.lembrar(), 25000);
    setInterval(() => this.carregar(), 30000);
  },
  async carregar(primeira) {
    try { this.ativos = await this.S.listActive(); } catch (e) { return; }
    const abertos = this.ativos.filter(c => c.status === 'open');
    const novos = abertos.filter(c => !this.vistos.has(c.id));
    abertos.forEach(c => this.vistos.add(c.id));
    for (const id of [...this.dispensados]) if (!abertos.some(c => c.id === id)) this.dispensados.delete(id);
    if (novos.length) { novos.forEach(c => this.dispensados.delete(c.id)); O.Som.alerta(); O.vibrar([300, 120, 300, 120, 300]); this.piscarTitulo(true); }
    this.render(); this.alerta(); this.tique();
  },
  piscarTitulo(on) {
    clearInterval(this._tt); if (!on) { document.title = 'Garçom · Hangar 08'; return; }
    let k = 0; this._tt = setInterval(() => { const n = this.ativos.filter(c => c.status === 'open').length; if (!n) return this.piscarTitulo(false); document.title = (k++ % 2) ? `(${n}) CHAMADO!` : 'Garçom · Hangar 08'; }, 900);
  },
  lembrar() { // repete o som enquanto houver mesa esperando sem dono
    const ab = this.ativos.filter(c => c.status === 'open'); if (ab.length) { O.Som.alerta(); O.vibrar([200, 100, 200]); }
  },
  render() {
    const eu = this.eu.id, ab = this.ativos.filter(c => c.status === 'open').sort((a, b) => a.created_at - b.created_at);
    const meus = this.ativos.filter(c => c.status === 'accepted' && c.accepted_by === eu).sort((a, b) => a.accepted_at - b.accepted_at);
    const outros = this.ativos.filter(c => c.status === 'accepted' && c.accepted_by !== eu);
    const dir = `<span class="tag" style="--c:var(--ok)"><i class="ponto"></i>${this.S.modo === 'demo' ? 'Demo' : 'Online'}</span>
      <button class="ico" data-a="som" aria-label="${O.Som.ligado ? 'Silenciar' : 'Ligar som'}">${O.ic(O.Som.ligado ? 'sino' : 'mudo')}</button><button class="ico" data-a="sair" aria-label="Encerrar turno">${O.ic('sair')}</button>`;
    O.$('#app').innerHTML = `<main class="eq">${O.cabecalho('Olá, ' + O.esc(this.eu.name), 'Todas as mesas · toque em Vou atender para assumir', dir)}
      <nav class="abas" role="tablist"><button class="${this.aba === 'fila' ? 'on' : ''}" data-aba="fila">Fila ${ab.length ? `<span class="n">${ab.length}</span>` : ''}</button><button class="${this.aba === 'meus' ? 'on' : ''}" data-aba="meus">Meus atendimentos ${meus.length ? `<span class="n" style="background:var(--feltro)">${meus.length}</span>` : ''}</button></nav>
      ${this.aba === 'fila' ? `
        <div class="secao-t">Esperando garçom <span class="cnt">${ab.length}</span></div>
        ${ab.length ? `<div class="chs">${ab.map(c => this.card(c, 'aberto')).join('')}</div>` : '<div class="vazio"><b>Tudo em dia</b>Quando uma mesa chamar, o alerta aparece aqui e toca o som.</div>'}
        ${outros.length ? `<div class="secao-t">Com outros garçons <span class="cnt">${outros.length}</span></div><div class="chs">${outros.map(c => this.card(c, 'outro')).join('')}</div>` : ''}`
        : meus.length ? `<div class="secao-t">Seus atendimentos <span class="cnt">fecham sozinhos em ${this.cfg.auto_close_min} min</span></div><div class="chs">${meus.map(c => this.card(c, 'meu')).join('')}</div>` : '<div class="vazio" style="margin-top:18px"><b>Nenhum atendimento seu agora</b>Assuma uma mesa na aba Fila.</div>'}
      </main>`;
    this.tique();
  },
  card(c, tipo) {
    const { n, r } = O.numeroMesa(c.table_label), base = tipo === 'meu' ? c.accepted_at : c.created_at;
    return `<article class="ch" data-id="${c.id}" data-desde="${base}" data-faixa="${tipo === 'aberto' ? 1 : 0}" style="${tipo === 'outro' ? 'opacity:.6' : ''}">
      <div class="num"><small>${O.esc(r.toUpperCase())}</small><b>${O.esc(n)}</b></div>
      <div class="info"><div class="cats">${O.catsDe(c).map(O.catTag).join('')}</div>
        <div class="tempo">${O.ic('relogio')}<span class="mono" data-cron>00:00</span>${tipo === 'meu' ? 'desde que você aceitou' : 'esperando'}</div>
        ${tipo === 'outro' ? `<div class="quem">Com <b>${O.esc(c.waiter_name)}</b></div>` : ''}
        ${tipo === 'meu' ? '<div class="auto" title="Fecha sozinho"><i data-auto></i></div>' : ''}${c.release_count ? `<div class="quem">Devolvido ${c.release_count}× à fila</div>` : ''}</div>
      ${tipo === 'aberto' ? `<div class="acoes"><button class="btn cheio lg" data-a="aceitar" data-id="${c.id}">VOU ATENDER</button></div>` : ''}
      ${tipo === 'meu' ? `<div class="acoes"><button class="btn neutro" data-a="soltar" data-id="${c.id}">${O.ic('soltar')}Soltar</button><button class="btn verde cheio" data-a="concluir" data-id="${c.id}">${O.ic('check')}Concluir</button></div>` : ''}
    </article>`;
  },
  tique() {
    const agora = O.agora();
    O.$$('.ch[data-desde]').forEach(el => {
      const ms = agora - +el.dataset.desde; const cr = el.querySelector('[data-cron]'); if (cr) cr.textContent = O.mmss(ms);
      if (el.dataset.faixa === '1') { el.classList.remove('t-vd', 't-am', 't-vm'); el.classList.add(O.faixa(ms, this.cfg)); }
      const au = el.querySelector('[data-auto]'); if (au) au.style.width = Math.min(100, ms / (this.cfg.auto_close_min * 60000) * 100) + '%';
    });
    const al = O.$('.alerta [data-cron]'); if (al) al.textContent = O.mmss(agora - +al.dataset.desde);
  },

  /* ---------- alerta em tela cheia (some para todos quando alguém aceita) ---------- */
  alerta() {
    const ab = this.ativos.filter(c => c.status === 'open' && !this.dispensados.has(c.id)).sort((a, b) => a.created_at - b.created_at);
    let el = O.$('.alerta');
    if (!ab.length || !this.turno) { if (el) el.remove(); return; }
    const c = ab[0], { n, r } = O.numeroMesa(c.table_label), resto = this.ativos.filter(x => x.status === 'open').length - 1;
    if (!el) { el = document.createElement('div'); el.className = 'alerta'; el.setAttribute('role', 'alertdialog'); document.body.appendChild(el); el.onclick = e => this.clique(e); }
    if (el.dataset.id === c.id && el.dataset.resto === String(resto)) return;
    el.dataset.id = c.id; el.dataset.resto = resto;
    el.innerHTML = `<div class="k">CHAMADO · ${O.esc(r.toUpperCase())}</div><div class="m glitch forte" data-t="${O.esc(n)}">${O.esc(n)}</div>
      <div class="cats">${O.catsDe(c).map(O.catTag).join('')}</div><div class="dica">esperando há <b class="mono" data-cron data-desde="${c.created_at}">00:00</b></div>
      <button class="btn cheio lg" data-a="aceitar" data-id="${c.id}">VOU ATENDER</button>
      <button class="btn neutro" data-a="dispensar" data-id="${c.id}">Ver a fila${resto > 0 ? ` (+${resto})` : ''}</button>`;
  },

  async clique(e) {
    const ab = e.target.closest('[data-aba]'); if (ab) { this.aba = ab.dataset.aba; return this.render(); }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, id = b.dataset.id;
    if (a === 'som') { const on = O.Som.alternar(); O.toast(on ? 'Som ligado' : 'Som desligado. O alerta visual continua.', on ? 'var(--ok)' : 'var(--atencao)'); return this.render(); }
    if (a === 'sair') { if (await O.confirmar('Encerrar turno', 'Você para de receber alertas neste celular.', 'Encerrar')) { O.LS.set('od_garcom', null); location.reload(); } return; }
    if (a === 'dispensar') { this.dispensados.add(id); return this.alerta(); }
    b.disabled = true;
    try {
      if (a === 'aceitar') {
        const r = await this.S.accept(id, this.eu.id), c = this.ativos.find(x => x.id === id);
        if (r.ok) { O.Som.ok(); O.vibrar(60); O.toast(`${O.esc(c ? c.table_label : 'Mesa')} é sua. Bora!`, 'var(--ok)'); this.aba = 'meus'; }
        else O.toast(r.reason === 'taken' ? `${O.esc(r.by || 'Outro garçom')} já pegou essa.` : 'Esse chamado já foi encerrado.', 'var(--atencao)');
      }
      if (a === 'soltar') { if (!await O.confirmar('Soltar o chamado', 'A mesa volta para a fila de todos, mantendo o tempo de espera.', 'Soltar')) { b.disabled = false; return; } await this.S.release(id, this.eu.id); O.toast('Chamado devolvido à fila.', 'var(--atencao)'); }
      if (a === 'concluir') { await this.S.complete(id, this.eu.id); O.toast('Atendimento concluído.', 'var(--ok)'); }
    } catch (er) { O.toast('Sem conexão. Tente de novo.', 'var(--perigo)'); b.disabled = false; return; }
    await this.carregar();
  },
};
window.Garcom = Garcom;
