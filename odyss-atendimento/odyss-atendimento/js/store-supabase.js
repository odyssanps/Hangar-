/* =====================================================================
   Armazém SUPABASE (produção). Mesma interface do DemoStore.
   Cliente: só funções RPC client_* com o token da mesa (sem acesso às tabelas).
   Equipe: login do estabelecimento (Supabase Auth) + RLS + Realtime.
   ===================================================================== */
'use strict';
(function () {
  const ms = v => v ? (typeof v === 'number' ? v : Date.parse(v)) : null;
  const normCall = c => c && Object.assign({}, c, { created_at: ms(c.created_at), accepted_at: ms(c.accepted_at), done_at: ms(c.done_at), categories: c.categories || [] });
  const normPromo = p => p && Object.assign({}, p, { starts_at: ms(p.starts_at), ends_at: ms(p.ends_at), old_price: p.old_price == null ? null : +p.old_price, new_price: p.new_price == null ? null : +p.new_price });
  const iso = v => v ? new Date(v).toISOString() : null;
  const erro = (e, definitivo = false) => { const x = new Error(e && e.message || String(e)); x.definitivo = definitivo; return x; };

  let sb = null;
  const carregarLib = () => new Promise((ok, falhou) => {
    if (window.supabase && window.supabase.createClient) return ok();
    const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
    s.onload = ok; s.onerror = () => falhou(new Error('não consegui carregar a biblioteca do Supabase')); document.head.appendChild(s);
  });
  const rpc = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw erro(error); return data; };
  const q = async p => { const { data, error } = await p; if (error) throw erro(error, true); return data; };

  const Store = {
    modo: 'supabase',
    async init() {
      await carregarLib();
      const c = window.ODYSS_CONFIG;
      sb = window.supabase.createClient(c.SUPABASE_URL, c.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
    },
    // tempo real (só para a equipe logada); qualquer mudança faz a tela recarregar a lista
    onChange(fn) {
      const ch = sb.channel('odyss-calls').on('postgres_changes', { event: '*', schema: 'public', table: 'calls' }, () => fn())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'promos' }, () => fn()).subscribe();
      const t = setInterval(fn, 20000); // rede de segurança caso o websocket caia
      return () => { clearInterval(t); sb.removeChannel(ch); };
    },
    async limpar() { try { await rpc('sweep_calls'); } catch (e) { } },

    /* ---------- cliente ---------- */
    async clientOpen(token) { const r = await rpc('client_open', { p_token: token }); if (r.ok) { r.now = ms(r.now); r.call = normCall(r.call); r.promos = (r.promos || []).map(normPromo).filter(p => O.promoJanela(p, r.now)); } return r; },
    async clientPoll(token) { const r = await rpc('client_poll', { p_token: token }); if (r.ok) { r.now = ms(r.now); r.call = normCall(r.call); } return r; },
    async clientCall(token, cats) { const r = await rpc('client_call', { p_token: token, p_categories: cats }); if (!r.ok) throw erro('Mesa indisponível', true); r.now = ms(r.now); r.call = normCall(r.call); return r; },
    async clientDone(token, id) { return rpc('client_done', { p_token: token, p_call: id }); },

    /* ---------- equipe: sessão ---------- */
    async staffSession() { const { data } = await sb.auth.getSession(); return data.session ? data.session.user : null; },
    async staffSignIn(email, senha) { const { error } = await sb.auth.signInWithPassword({ email, password: senha }); if (error) throw erro(error, true); return true; },
    async staffSignOut() { await sb.auth.signOut(); },

    async getSettings() { return q(sb.from('settings').select('*').eq('id', 1).single()); },
    async saveSettings(p) { return q(sb.from('settings').update(Object.assign({}, p, { updated_at: new Date().toISOString() })).eq('id', 1)); },

    async listActive() {
      await this.limpar();
      const r = await q(sb.from('calls').select('*, venue_tables(label), waiters(name)').in('status', ['open', 'accepted']));
      return r.map(c => normCall(Object.assign(c, { table_label: c.venue_tables && c.venue_tables.label, waiter_name: c.waiters && c.waiters.name || '' })));
    },
    async listCalls(de, ate = Date.now() + 1) {
      const out = []; let from = 0;
      for (;;) { // paginado: o Supabase devolve no máximo 1000 linhas por vez
        const r = await q(sb.from('calls').select('*, venue_tables(label), waiters(name)').gte('created_at', iso(de)).lt('created_at', iso(ate)).order('created_at').range(from, from + 999));
        out.push(...r.map(c => normCall(Object.assign(c, { table_label: c.venue_tables && c.venue_tables.label, waiter_name: c.waiters && c.waiters.name || '' })))); if (r.length < 1000) break; from += 1000;
      }
      return out;
    },
    async accept(id, wid) { return rpc('staff_accept', { p_call: id, p_waiter: wid }); },
    async release(id, wid) { return rpc('staff_release', { p_call: id, p_waiter: wid }); },
    async complete(id, wid) { return rpc('staff_complete', { p_call: id, p_waiter: wid }); },

    async listWaiters() { return q(sb.from('waiters').select('id,name,active').order('name')); },
    async verifyPin(id, pin) { return rpc('staff_verify_pin', { p_waiter: id, p_pin: pin }); },
    async saveWaiter(w) { return rpc('staff_save_waiter', { p_id: w.id || null, p_name: w.name, p_pin: w.pin || null, p_active: w.active !== false }); },
    async removeWaiter(id) { return q(sb.from('waiters').delete().eq('id', id)); },

    async listTables() { return q(sb.from('venue_tables').select('*').order('created_at').order('label')); },
    async createTables(labels) { const ex = new Set((await this.listTables()).map(t => t.label.toLowerCase())); const l = labels.filter(x => !ex.has(x.toLowerCase())).map(label => ({ label })); if (l.length) await q(sb.from('venue_tables').insert(l)); },
    async saveTable(t) { const p = {}; if (t.label != null) p.label = t.label; if (t.active != null) p.active = t.active; return q(sb.from('venue_tables').update(p).eq('id', t.id)); },
    async regenToken(id) { return q(sb.from('venue_tables').update({ token: O.token(16) }).eq('id', id)); },
    async removeTable(id) { return q(sb.from('venue_tables').delete().eq('id', id)); },

    async listPromos() { return (await q(sb.from('promos').select('*').order('sort'))).map(normPromo); },
    async savePromo(p) {
      const d = Object.assign({}, p, { starts_at: iso(p.starts_at), ends_at: iso(p.ends_at) }); delete d.created_at;
      if (p.id) return q(sb.from('promos').update(d).eq('id', p.id));
      delete d.id; const n = (await this.listPromos()).length; d.sort = n + 1; return q(sb.from('promos').insert(d));
    },
    async removePromo(id) { return q(sb.from('promos').delete().eq('id', id)); },
    async uploadImage(blob) {
      const nome = 'promo_' + Date.now().toString(36) + '_' + O.token(6) + '.jpg';
      const { error } = await sb.storage.from('promos').upload(nome, blob, { contentType: 'image/jpeg', upsert: false }); if (error) throw erro(error, true);
      return sb.storage.from('promos').getPublicUrl(nome).data.publicUrl;
    },
  };
  window.SupaStore = Store;
})();
