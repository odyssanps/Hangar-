/* =====================================================================
   Armazém de DEMONSTRAÇÃO: tudo neste navegador (localStorage),
   tempo real entre abas (BroadcastChannel) e gravação travada (Web Locks).
   Mesma interface do armazém Supabase.
   ===================================================================== */
'use strict';
(function () {
  const K = 'odyss_demo_v1';
  const canal = 'BroadcastChannel' in window ? new BroadcastChannel('odyss-demo') : null;
  const ouvintes = new Set();
  const avisar = () => { ouvintes.forEach(f => { try { f(); } catch (e) { console.error(e); } }); };
  if (canal) canal.onmessage = avisar;
  addEventListener('storage', e => { if (e.key === K) avisar(); });

  const ler = () => O.LS.get(K, null);
  const gravar = s => { if (!O.LS.set(K, s)) throw new Error('Armazenamento do navegador cheio: remova fotos de promoções antigas.'); if (canal) canal.postMessage(1); avisar(); };
  const travar = fn => (navigator.locks && navigator.locks.request) ? navigator.locks.request('odyss-demo', fn) : Promise.resolve().then(fn);
  const mudar = fn => travar(() => { const s = ler(); const r = fn(s); gravar(s); return r; });

  const PADRAO = { bar_name: 'Hangar 08', menu_url: '', public_url: '', odyss_msg: 'Seu negócio também pode ter um sistema assim.', odyss_url: '', auto_close_min: 5, expire_open_min: 30, warn_min: 2, late_min: 5 };

  function limpar(s) { // fechamento automático e chamados esquecidos
    const cfg = s.settings, agora = Date.now(); let n = 0;
    for (const c of s.calls) {
      if (c.status === 'accepted' && agora - c.accepted_at > cfg.auto_close_min * 60000) { c.status = 'done'; c.done_at = c.accepted_at + cfg.auto_close_min * 60000; c.closed_by = 'auto'; n++; }
      else if (c.status === 'open' && agora - c.created_at > cfg.expire_open_min * 60000) { c.status = 'expired'; c.done_at = agora; c.closed_by = 'auto'; n++; }
    }
    const corte = agora - 35 * 864e5; s.calls = s.calls.filter(c => c.created_at > corte);
    return n;
  }
  const comMesa = (s, c) => c && Object.assign({}, c, { table_label: (s.tables.find(t => t.id === c.table_id) || {}).label || '?', waiter_name: (s.waiters.find(w => w.id === c.accepted_by) || {}).name || '' });
  const ativoDa = (s, tid) => s.calls.find(c => c.table_id === tid && (c.status === 'open' || c.status === 'accepted'));
  const promosNoAr = s => s.promos.filter(p => O.promoJanela(p, Date.now())).sort((a, b) => (a.sort || 0) - (b.sort || 0));
  const falha = (msg, definitivo = true) => Object.assign(new Error(msg), { definitivo });

  /* ---------- imagens de exemplo (SVG neon) ---------- */
  const svg = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  const FUNDO = (a, b) => `<defs><radialGradient id="g" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient><filter id="n"><feGaussianBlur stdDeviation="6"/></filter><pattern id="l" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0H4" stroke="#fff" stroke-opacity=".04"/></pattern></defs><rect width="800" height="600" fill="url(#g)"/><rect width="800" height="600" fill="url(#l)"/>`;
  const neon = (d, cor, w = 8) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${cor}" stroke-width="${w * 3}" opacity=".35" filter="url(#n)"/><path d="${d}" stroke="${cor}" stroke-width="${w}"/><path d="${d}" stroke="#fff" stroke-width="${w / 3}" opacity=".8"/></g>`;
  const IMG = {
    drink: svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">${FUNDO('#5a0a0a', '#0a0204')}
      ${neon('M190 150h170l-85 140zM275 290v140M215 430h120', '#ffc233')}${neon('M440 150h170l-85 140zM525 290v140M465 430h120', '#ffc233')}
      ${neon('M300 120l40-60M560 120l40-60', '#ff4d3d', 6)}<circle cx="345" cy="185" r="14" fill="#ff4d3d"/><circle cx="595" cy="185" r="14" fill="#ff4d3d"/>
      ${neon('M140 500h520', '#ffc233', 4)}<text x="400" y="560" text-anchor="middle" font-family="Arial Black,Arial" font-size="40" fill="#ffc233" letter-spacing="8">2 × 1</text></svg>`),
    combo: svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">${FUNDO('#3a1a02', '#080304')}
      ${neon('M170 260h220l-30 200H200z', '#ff4d3d')}${neon('M200 260l-10-110M240 260l5-130M285 260l-5-120M330 260l15-110M365 260l20-90', '#ffc233', 7)}
      ${neon('M470 210h140v250H470zM610 260h40a30 30 0 0 1 0 60h-40', '#ffc233')}${neon('M480 250h120M480 300h120', '#fff', 3)}${neon('M470 210c10-40 40-40 50-10 10-30 50-30 60 0 10-20 30-10 30 10', '#f6f1e4', 6)}
      ${neon('M120 500h560', '#ffc233', 4)}</svg>`),
    som: svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">${FUNDO('#1a0630', '#05020a')}
      <circle cx="300" cy="300" r="120" fill="#060608" stroke="#ffc233" stroke-width="8"/><circle cx="300" cy="300" r="46" fill="#f6f1e4"/><text x="300" y="322" text-anchor="middle" font-family="Arial Black,Arial" font-size="60" fill="#060608">8</text>
      ${neon('M520 160a50 50 0 0 1 100 0v80a50 50 0 0 1-100 0zM490 230a80 80 0 0 0 160 0M570 310v90M520 400h100', '#00e5ff')}
      ${neon('M90 440q60-60 120 0t120 0 120 0 120 0 120 0', '#ff2bd6', 6)}</svg>`),
  };

  function semente() {
    const agora = Date.now(), H = 3600e3;
    const tables = Array.from({ length: 20 }, (_, i) => ({ id: 't' + (i + 1), label: 'Mesa ' + O.pad(i + 1), token: O.token(), active: true, created_at: agora }));
    tables.push({ id: 't21', label: 'Bistrô 1', token: O.token(), active: true, created_at: agora }, { id: 't22', label: 'Área Externa 1', token: O.token(), active: true, created_at: agora });
    tables[6].token = 'demo07'; // mesa 07 fixa para a demonstração
    const waiters = [{ id: 'w1', name: 'Lucas', pin: '1111', active: true }, { id: 'w2', name: 'Bia', pin: '2222', active: true }, { id: 'w3', name: 'Rafa', pin: '3333', active: true }, { id: 'w4', name: 'Duda', pin: '4444', active: true }];
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const promos = [
      { id: 'p1', title: 'Double drink', description: 'Pediu um drink da casa, vem outro igual. Até o fim do happy hour.', image_url: IMG.drink, kind: 'price', old_price: 64, new_price: 32, starts_at: agora - H, ends_at: agora + 2 * H + 14 * 60e3, recurrence: null, active: true, sort: 1 },
      { id: 'p2', title: 'Balde + batata', description: 'Balde com 6 long necks e uma porção de batata com cheddar e bacon.', image_url: IMG.combo, kind: 'price', old_price: 129.9, new_price: 99.9, starts_at: agora - 2 * H, ends_at: agora + 47 * 60e3, recurrence: null, active: true, sort: 2 },
      { id: 'p3', title: 'Sexta de sinuca + pagode', description: 'Mesa de sinuca liberada e roda de pagode ao vivo a partir das 21h.', image_url: IMG.som, kind: 'event', old_price: null, new_price: null, starts_at: null, ends_at: null, recurrence: { days: [0, 1, 2, 3, 4, 5, 6], start: '17:00', end: '02:00' }, active: true, sort: 3 },
    ];
    // histórico de 7 noites para as métricas
    const calls = []; let seed = 7;
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (let d = 7; d >= 1; d--) {
      const base = hoje.getTime() - d * 864e5, n = 38 + Math.floor(rnd() * 40) + (new Date(base).getDay() >= 5 ? 30 : 0);
      for (let k = 0; k < n; k++) {
        const hr = 18 + Math.min(7.9, Math.abs((rnd() + rnd() + rnd()) / 3 - .35) * 14), t0 = base + hr * H;
        const resp = 25e3 + rnd() * rnd() * 330e3, w = waiters[Math.floor(rnd() * 4)], exp = rnd() < .03;
        const cats = []; if (rnd() < .62) cats.push('alcool'); if (rnd() < .22) cats.push('sem'); if (rnd() < .34) cats.push('comida');
        const tb = tables[Math.floor(rnd() * tables.length)];
        calls.push(exp ? { id: O.uid('c'), table_id: tb.id, categories: cats, status: 'expired', created_at: t0, accepted_at: null, accepted_by: null, done_at: t0 + 30 * 60e3, closed_by: 'auto', release_count: 0 }
          : { id: O.uid('c'), table_id: tb.id, categories: cats, status: 'done', created_at: t0, accepted_at: t0 + resp, accepted_by: w.id, done_at: t0 + resp + 60e3 + rnd() * 200e3, closed_by: rnd() < .55 ? 'client' : rnd() < .6 ? 'waiter' : 'auto', release_count: rnd() < .05 ? 1 : 0 });
      }
    }
    // dois chamados ao vivo para a tela não começar vazia
    calls.push({ id: O.uid('c'), table_id: 't3', categories: ['alcool', 'comida'], status: 'open', created_at: agora - 96e3, accepted_at: null, accepted_by: null, done_at: null, closed_by: null, release_count: 0 });
    calls.push({ id: O.uid('c'), table_id: 't12', categories: ['sem'], status: 'accepted', created_at: agora - 190e3, accepted_at: agora - 120e3, accepted_by: 'w2', done_at: null, closed_by: null, release_count: 0 });
    return { v: 1, settings: Object.assign({}, PADRAO), tables, waiters, promos, calls };
  }

  const Store = {
    modo: 'demo',
    async init() { if (!ler()) gravar(semente()); setInterval(() => this.limpar(), 15000); },
    onChange(fn) { ouvintes.add(fn); return () => ouvintes.delete(fn); },
    async limpar() { const s = ler(); if (!s) return; const t = JSON.stringify(s.calls.map(c => c.status)); limpar(s); if (JSON.stringify(s.calls.map(c => c.status)) !== t) await mudar(limpar); },
    async resetar() { await travar(() => gravar(semente())); },

    /* ---------- cliente (só pelo token) ---------- */
    async clientOpen(token) {
      await this.limpar(); const s = ler(), t = s.tables.find(x => x.token === token);
      if (!t) return { ok: false, reason: 'invalid' };
      if (!t.active) return { ok: false, reason: 'inactive', table: { label: t.label } };
      return { ok: true, now: Date.now(), table: { id: t.id, label: t.label }, settings: s.settings, call: comMesa(s, ativoDa(s, t.id)), promos: promosNoAr(s) };
    },
    async clientPoll(token) {
      const s = ler(), t = s.tables.find(x => x.token === token); if (!t || !t.active) return { ok: false, reason: t ? 'inactive' : 'invalid' };
      return { ok: true, now: Date.now(), call: comMesa(s, ativoDa(s, t.id)) };
    },
    async clientCall(token, cats) {
      if (!navigator.onLine) throw falha('sem conexão', false);
      return mudar(s => {
        limpar(s); const t = s.tables.find(x => x.token === token);
        if (!t || !t.active) throw falha('Mesa indisponível');
        let c = ativoDa(s, t.id), merged = false;
        if (c) { c.categories = [...new Set([...(c.categories || []), ...cats])]; merged = true; }
        else { c = { id: O.uid('c'), table_id: t.id, categories: [...new Set(cats)], status: 'open', created_at: Date.now(), accepted_at: null, accepted_by: null, done_at: null, closed_by: null, release_count: 0 }; s.calls.push(c); }
        return { ok: true, merged, now: Date.now(), call: comMesa(s, c) };
      });
    },
    async clientDone(token, id) {
      return mudar(s => { const t = s.tables.find(x => x.token === token), c = s.calls.find(x => x.id === id && t && x.table_id === t.id); if (c && (c.status === 'open' || c.status === 'accepted')) { c.status = 'done'; c.done_at = Date.now(); c.closed_by = 'client'; } return { ok: true }; });
    },

    /* ---------- equipe ---------- */
    async staffSession() { return { demo: true }; },
    async staffSignIn() { return true; }, async staffSignOut() { },
    async getSettings() { return Object.assign({}, PADRAO, ler().settings); },
    async saveSettings(p) { return mudar(s => { Object.assign(s.settings, p); }); },
    async listActive() { await this.limpar(); const s = ler(); return s.calls.filter(c => c.status === 'open' || c.status === 'accepted').map(c => comMesa(s, c)); },
    async listCalls(de, ate = Date.now() + 1) { const s = ler(); return s.calls.filter(c => c.created_at >= de && c.created_at < ate).map(c => comMesa(s, c)); },
    async accept(id, wid) {
      return mudar(s => {
        const c = s.calls.find(x => x.id === id); if (!c) return { ok: false, reason: 'gone' };
        if (c.status !== 'open') return { ok: false, reason: c.status === 'accepted' ? 'taken' : 'closed', by: comMesa(s, c).waiter_name };
        c.status = 'accepted'; c.accepted_at = Date.now(); c.accepted_by = wid; return { ok: true, call: comMesa(s, c) };
      });
    },
    async release(id, wid) { return mudar(s => { const c = s.calls.find(x => x.id === id); if (!c || c.status !== 'accepted' || c.accepted_by !== wid) return { ok: false }; c.status = 'open'; c.accepted_at = null; c.accepted_by = null; c.release_count = (c.release_count || 0) + 1; return { ok: true }; }); },
    async complete(id, wid) { return mudar(s => { const c = s.calls.find(x => x.id === id); if (!c || (c.status !== 'accepted' && c.status !== 'open')) return { ok: false }; if (c.status === 'open') { c.accepted_at = Date.now(); c.accepted_by = wid; } c.status = 'done'; c.done_at = Date.now(); c.closed_by = 'waiter'; return { ok: true }; }); },

    async listWaiters() { return ler().waiters.map(({ pin, ...w }) => w); },
    async verifyPin(id, pin) { const w = ler().waiters.find(x => x.id === id); return !!(w && w.active && w.pin === pin); },
    async saveWaiter(w) { return mudar(s => { if (w.id) { const x = s.waiters.find(y => y.id === w.id); if (x) { x.name = w.name; x.active = w.active !== false; if (w.pin) x.pin = w.pin; } } else s.waiters.push({ id: O.uid('w'), name: w.name, pin: w.pin, active: true }); }); },
    async removeWaiter(id) { return mudar(s => { s.waiters = s.waiters.filter(w => w.id !== id); }); },

    async listTables() { return ler().tables.slice(); },
    async createTables(labels) { return mudar(s => { for (const l of labels) if (!s.tables.some(t => t.label.toLowerCase() === l.toLowerCase())) s.tables.push({ id: O.uid('t'), label: l, token: O.token(), active: true, created_at: Date.now() }); }); },
    async saveTable(t) { return mudar(s => { const x = s.tables.find(y => y.id === t.id); if (x) Object.assign(x, { label: t.label ?? x.label, active: t.active ?? x.active }); }); },
    async regenToken(id) { return mudar(s => { const x = s.tables.find(y => y.id === id); if (x) x.token = O.token(); }); },
    async removeTable(id) { return mudar(s => { s.tables = s.tables.filter(t => t.id !== id); }); },

    async listPromos() { return ler().promos.slice().sort((a, b) => (a.sort || 0) - (b.sort || 0)); },
    async savePromo(p) { return mudar(s => { if (p.id) { const i = s.promos.findIndex(x => x.id === p.id); if (i >= 0) s.promos[i] = Object.assign({}, s.promos[i], p); } else s.promos.push(Object.assign({ id: O.uid('p'), sort: s.promos.length + 1, active: true }, p)); }); },
    async removePromo(id) { return mudar(s => { s.promos = s.promos.filter(p => p.id !== id); }); },
    async uploadImage(blob) { return O.blobParaDataURL(blob); },
  };
  window.DemoStore = Store;
})();
