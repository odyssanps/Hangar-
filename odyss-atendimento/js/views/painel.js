/* =====================================================================
   PAINEL DO BAR · TV fixa ou celular do gerente
   Ao vivo (fila com contador e cores) + Métricas (resposta, garçons, pico)
   ===================================================================== */
'use strict';
const Painel = {
  aba: 'vivo', ativos: [], hoje: [], cfg: {}, periodo: '7', hist: [],
  get S() { return O.Store; },

  async iniciar() {
    document.title = 'Painel · Hangar 08';
    this.cfg = await this.S.getSettings();
    O.$('#app').onclick = e => this.clique(e);
    await this.carregar();
    this.S.onChange(O.debounce(() => this.carregar(), 150));
    setInterval(() => this.tique(), 1000);
    setInterval(() => this.carregar(), 30000);
    document.addEventListener('fullscreenchange', () => { document.body.classList.toggle('tv', !!document.fullscreenElement); });
  },
  async carregar() {
    try {
      this.ativos = await this.S.listActive();
      this.hoje = await this.S.listCalls(O.inicioNoite());
      if (this.aba === 'metricas') this.hist = await this.S.listCalls(this.inicioPeriodo());
    } catch (e) { return; }
    this.render();
  },
  inicioPeriodo() { const n = O.inicioNoite(); return this.periodo === 'noite' ? n : n - (this.periodo === '7' ? 6 : 29) * 864e5; },

  render() {
    const dir = `<span class="relogio-g" data-relogio>${O.hora(O.agora())}</span><button class="ico" data-a="tv" aria-label="Tela cheia">${O.ic('tv')}</button>`;
    const ab = this.ativos.filter(c => c.status === 'open').length;
    O.$('#app').innerHTML = `<main class="eq">${O.cabecalho(O.esc(this.cfg.bar_name || 'Hangar 08'), 'Painel de atendimento', dir)}
      <nav class="abas"><button class="${this.aba === 'vivo' ? 'on' : ''}" data-aba="vivo">${O.ic('ao_vivo')}Ao vivo ${ab ? `<span class="n">${ab}</span>` : ''}</button><button class="${this.aba === 'metricas' ? 'on' : ''}" data-aba="metricas">${O.ic('grafico')}Métricas</button></nav>
      <div id="corpo">${this.aba === 'vivo' ? this.htmlVivo() : this.htmlMetricas()}</div></main>`;
    this.tique();
  },

  /* ---------- ao vivo ---------- */
  htmlVivo() {
    const ab = this.ativos.filter(c => c.status === 'open').sort((a, b) => a.created_at - b.created_at);
    const at = this.ativos.filter(c => c.status === 'accepted').sort((a, b) => a.accepted_at - b.accepted_at);
    const k = this.kpis(this.hoje);
    const fim = this.hoje.filter(c => c.status === 'done' || c.status === 'expired').sort((a, b) => b.done_at - a.done_at).slice(0, 12);
    const card = (c, aceito) => { const { n, r } = O.numeroMesa(c.table_label);
      return `<article class="ch" data-desde="${aceito ? c.accepted_at : c.created_at}" data-faixa="${aceito ? 0 : 1}"><div class="num"><small>${O.esc(r.toUpperCase())}</small><b>${O.esc(n)}</b></div>
        <div class="info"><div class="cats">${O.catsDe(c).map(O.catTag).join('')}</div><div class="tempo">${O.ic('relogio')}<span class="mono" data-cron>00:00</span>${aceito ? 'em atendimento' : 'na fila'}</div>
        ${aceito ? `<div class="quem">Com <b>${O.esc(c.waiter_name || '—')}</b> · respondeu em ${O.dur(c.accepted_at - c.created_at)}</div><div class="auto"><i data-auto></i></div>` : ''}</div></article>`; };
    return `<div class="kpis" style="margin-top:16px">
        <div class="kpi"><span>Na fila agora</span><b style="color:${ab.length ? 'var(--perigo)' : 'var(--ok)'}">${ab.length}</b><small>${at.length} em atendimento</small></div>
        <div class="kpi"><span>Chamados na noite</span><b>${k.total}</b><small>desde as 06:00</small></div>
        <div class="kpi"><span>Tempo médio de resposta</span><b>${O.dur(k.resp)}</b><small>da chamada ao aceite</small></div>
        <div class="kpi"><span>Sem resposta</span><b>${k.exp}</b><small>expirados em ${this.cfg.expire_open_min} min</small></div></div>
      <div class="ao-vivo"><section><div class="secao-t">Na fila <span class="cnt">mais antigo primeiro</span></div>${ab.length ? `<div class="chs">${ab.map(c => card(c, false)).join('')}</div>` : '<div class="vazio"><b>Ninguém esperando</b>Os chamados aparecem aqui assim que a mesa toca na bola 8.</div>'}</section>
        <section><div class="secao-t">Em atendimento <span class="cnt">${at.length}</span></div>${at.length ? `<div class="chs" style="grid-template-columns:1fr">${at.map(c => card(c, true)).join('')}</div>` : '<div class="vazio">Nenhuma mesa em atendimento.</div>'}</section></div>
      ${fim.length ? `<div class="secao-t">Últimos encerrados</div><div class="concl">${fim.map(c => `<span class="tag" style="--c:${c.status === 'expired' ? 'var(--perigo)' : 'var(--nevoa)'}">${O.esc(c.table_label)} · ${c.status === 'expired' ? 'sem resposta' : O.dur(c.accepted_at - c.created_at)}${c.waiter_name ? ' · ' + O.esc(c.waiter_name) : ''}</span>`).join('')}</div>` : ''}`;
  },
  tique() {
    const agora = O.agora(); const rel = O.$('[data-relogio]'); if (rel) rel.textContent = O.hora(agora);
    O.$$('.ch[data-desde]').forEach(el => {
      const ms = agora - +el.dataset.desde; el.querySelector('[data-cron]').textContent = O.mmss(ms);
      if (el.dataset.faixa === '1') { el.classList.remove('t-vd', 't-am', 't-vm'); el.classList.add(O.faixa(ms, this.cfg)); }
      const au = el.querySelector('[data-auto]'); if (au) au.style.width = Math.min(100, ms / (this.cfg.auto_close_min * 60000) * 100) + '%';
    });
  },

  /* ---------- métricas ---------- */
  kpis(l) {
    const resp = l.filter(c => c.accepted_at).map(c => c.accepted_at - c.created_at);
    const at = l.filter(c => c.status === 'done' && c.accepted_at && c.done_at && c.closed_by !== 'auto').map(c => c.done_at - c.accepted_at);
    const med = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
    return { total: l.length, resp: med(resp), atend: med(at), exp: l.filter(c => c.status === 'expired').length };
  },
  htmlMetricas() {
    const l = this.hist, k = this.kpis(l);
    const seg = `<div class="seg" role="group" aria-label="Período">${[['noite', 'Esta noite'], ['7', '7 noites'], ['30', '30 noites']].map(([v, t]) => `<button class="${this.periodo === v ? 'on' : ''}" data-per="${v}">${t}</button>`).join('')}</div>`;
    if (!l.length) return `<div class="barra-adm" style="margin-top:16px">${seg}</div><div class="vazio"><b>Sem chamados no período</b>As métricas aparecem conforme as mesas forem chamando.</div>`;
    // por hora do dia operacional (06h → 05h)
    const horas = Array.from({ length: 24 }, (_, i) => (i + 6) % 24), porHora = new Map(horas.map(h => [h, 0]));
    l.forEach(c => porHora.set(new Date(c.created_at).getHours(), porHora.get(new Date(c.created_at).getHours()) + 1));
    let hs = horas.filter(h => porHora.get(h) > 0); const iH = horas.indexOf(hs[0]), fH = horas.indexOf(hs[hs.length - 1]); hs = horas.slice(iH, fH + 1);
    const pico = hs.reduce((m, h) => porHora.get(h) > porHora.get(m) ? h : m, hs[0]);
    // por garçom
    const g = new Map(); l.filter(c => c.accepted_by).forEach(c => { const x = g.get(c.accepted_by) || { nome: c.waiter_name || '—', n: 0, r: 0, dev: 0 }; x.n++; x.r += c.accepted_at - c.created_at; g.set(c.accepted_by, x); });
    l.forEach(c => { if (c.release_count && c.accepted_by && g.get(c.accepted_by)) g.get(c.accepted_by).dev += c.release_count; });
    const gs = [...g.values()].sort((a, b) => b.n - a.n);
    // categorias
    const cats = ['alcool', 'sem', 'comida', 'ajuda'].map(c => [c, l.filter(x => O.catsDe(x).includes(c)).length]);
    const maxC = Math.max(1, ...cats.map(x => x[1]));
    // por noite
    const noites = []; if (this.periodo !== 'noite') { const n0 = O.inicioNoite(), q = this.periodo === '7' ? 7 : 30; for (let i = q - 1; i >= 0; i--) { const ini = n0 - i * 864e5; noites.push([ini, l.filter(c => c.created_at >= ini && c.created_at < ini + 864e5).length]); } }
    return `<div class="barra-adm" style="margin-top:16px">${seg}<span class="sp"></span><span class="dica">A noite vira às 06:00, então a madrugada conta na noite anterior.</span></div>
      <div class="kpis"><div class="kpi"><span>Chamados</span><b>${k.total}</b><small>${this.periodo === 'noite' ? 'nesta noite' : 'média de ' + Math.round(k.total / (this.periodo === '7' ? 7 : 30)) + ' por noite'}</small></div>
        <div class="kpi"><span>Tempo médio de resposta</span><b>${O.dur(k.resp)}</b><small>da chamada ao aceite</small></div>
        <div class="kpi"><span>Tempo médio de atendimento</span><b>${O.dur(k.atend)}</b><small>do aceite ao encerramento</small></div>
        <div class="kpi"><span>Horário de pico</span><b>${O.pad(pico)}h</b><small>${porHora.get(pico)} chamados</small></div>
        <div class="kpi"><span>Sem resposta</span><b>${k.exp}</b><small>${k.total ? Math.round(k.exp / k.total * 100) : 0}% dos chamados</small></div></div>
      <div class="blocos">
        <div class="bloco barras"><h3>Chamados por hora</h3>${this.barras(hs.map(h => [O.pad(h) + 'h', porHora.get(h)]), h => h + ' chamados')}</div>
        ${noites.length ? `<div class="bloco barras"><h3>Chamados por noite</h3>${this.barras(noites.map(([t, n]) => { const d = new Date(t); return [O.pad(d.getDate()) + '/' + O.pad(d.getMonth() + 1), n]; }), n => n + ' chamados', noites.length > 10 ? 3 : 1)}</div>` : ''}
        <div class="bloco"><h3>Garçons</h3><table class="tabela"><thead><tr><th>Garçom</th><th style="text-align:right">Atendimentos</th><th style="text-align:right">Resposta média</th><th style="text-align:right">Devolvidos</th></tr></thead>
          <tbody>${gs.map(x => `<tr><td>${O.esc(x.nome)}</td><td class="n">${x.n}</td><td class="n">${O.dur(x.r / x.n)}</td><td class="n">${x.dev}</td></tr>`).join('') || '<tr><td colspan="4" class="dica">Ninguém atendeu ainda.</td></tr>'}</tbody></table></div>
        <div class="bloco"><h3>O que as mesas pedem</h3>${cats.map(([c, n]) => `<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;font-size:14px;margin-bottom:5px"><span>${O.CATS[c].nome}</span><span class="mono">${n}</span></div>
          <div style="height:10px;border-radius:5px;background:var(--linha)" title="${O.CATS[c].nome}: ${n}"><div class="cat-${c}" style="height:100%;width:${n / maxC * 100}%;border-radius:5px;background:var(--c)"></div></div></div>`).join('')}<p class="dica" style="margin:4px 0 0">Um chamado pode ter mais de uma categoria.</p></div>
      </div>`;
  },
  // barras verticais simples: uma série, uma cor, rótulo no eixo e valor ao passar o dedo/mouse
  barras(dados, dica, passo = 1) {
    const W = 600, H = 220, pb = 26, pt = 18, max = Math.max(1, ...dados.map(d => d[1])), n = dados.length, slot = W / n, bw = Math.min(38, slot - 6);
    const bars = dados.map(([r, v], i) => { const h = v / max * (H - pb - pt), x = i * slot + (slot - bw) / 2, y = H - pb - h;
      return `<g><title>${r}: ${dica(v)}</title><rect x="${i * slot}" y="0" width="${slot}" height="${H - pb}" fill="transparent"/>${v ? `<path d="M${x} ${H - pb}V${y + 4}q0-4 4-4h${bw - 8}q4 0 4 4V${H - pb}z" fill="var(--ouro)"/>` : ''}
        ${v === max ? `<text x="${x + bw / 2}" y="${y - 6}" text-anchor="middle" font-size="12" fill="var(--marfim)" font-family="JetBrains Mono,monospace">${v}</text>` : ''}
        ${i % passo === 0 ? `<text x="${i * slot + slot / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--nevoa)" font-family="JetBrains Mono,monospace">${r}</text>` : ''}</g>`; }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de barras">${[.5, 1].map(f => `<line x1="0" x2="${W}" y1="${H - pb - f * (H - pb - pt)}" y2="${H - pb - f * (H - pb - pt)}" stroke="var(--linha)" stroke-dasharray="3 5"/>`).join('')}<line x1="0" x2="${W}" y1="${H - pb}" y2="${H - pb}" stroke="var(--linha2)"/>${bars}</svg>`;
  },

  async clique(e) {
    const ab = e.target.closest('[data-aba]'); if (ab) { this.aba = ab.dataset.aba; if (this.aba === 'metricas') { this.hist = await this.S.listCalls(this.inicioPeriodo()); } return this.render(); }
    const p = e.target.closest('[data-per]'); if (p) { this.periodo = p.dataset.per; this.hist = await this.S.listCalls(this.inicioPeriodo()); return this.render(); }
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'tv') { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => document.body.classList.toggle('tv')); else document.body.classList.toggle('tv'); }
  },
};
window.Painel = Painel;
