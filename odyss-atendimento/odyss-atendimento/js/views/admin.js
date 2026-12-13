/* =====================================================================
   ADMIN · QR Codes das mesas, promoções do dia, equipe e ajustes
   ===================================================================== */
'use strict';
const Admin = {
  aba: 'mesas', cfg: {}, mesas: [], promos: [], equipe: [],
  get S() { return O.Store; },
  async iniciar() {
    document.title = 'Admin · Hangar 08';
    O.$('#app').onclick = e => this.clique(e);
    O.$('#app').onchange = e => this.mudou(e);
    await this.carregar();
    setInterval(() => { if (this.aba === 'promos') this.render(); }, 30000);
  },
  async carregar() {
    [this.cfg, this.mesas, this.promos, this.equipe] = await Promise.all([this.S.getSettings(), this.S.listTables(), this.S.listPromos(), this.S.listWaiters()]);
    this.render();
  },
  render() {
    const dir = this.S.modo === 'supabase' ? `<button class="ico" data-a="logout" aria-label="Sair">${O.ic('sair')}</button>` : '<span class="tag" style="--c:var(--ciano)">Modo demonstração</span>';
    const abas = [['mesas', 'qr', 'Mesas e QR Codes'], ['promos', 'tag', 'Promoções'], ['equipe', 'gente', 'Equipe'], ['ajustes', 'ajuste', 'Ajustes']];
    O.$('#app').innerHTML = `<main class="eq">${O.cabecalho('Admin', O.esc(this.cfg.bar_name || 'Hangar 08'), dir)}
      <nav class="abas">${abas.map(([k, i, t]) => `<button class="${this.aba === k ? 'on' : ''}" data-aba="${k}">${O.ic(i)}${t}</button>`).join('')}</nav>
      <div style="margin-top:18px">${this['h_' + this.aba]()}</div></main>`;
  },

  /* ---------- mesas e QR ---------- */
  h_mesas() {
    const url = O.urlMesa(this.cfg, 'x'), susp = O.urlSuspeita(url);
    return `${susp ? `<div class="aviso"><b>Atenção antes de imprimir:</b> os QR Codes estão apontando para <span class="mono">${O.esc(url.replace(/\?m=x$/, ''))}</span>, que parece um endereço de teste. Publique o site e informe o endereço definitivo em <b>Ajustes › Endereço público</b>.</div>` : ''}
      <div class="barra-adm"><label class="cmp" style="flex:1 1 140px">Nome<input id="loteP" value="Mesa"></label><label class="cmp" style="width:90px">De<input id="loteDe" type="number" min="1" value="${this.mesas.length + 1}"></label><label class="cmp" style="width:90px">Até<input id="loteAte" type="number" min="1" value="${this.mesas.length + 10}"></label>
        <button class="btn cheio" data-a="lote" style="align-self:flex-end">${O.ic('mais')}Criar mesas</button><span class="sp"></span><button class="btn" data-a="imprimir" style="align-self:flex-end">${O.ic('imprimir')}Imprimir displays (${this.mesas.filter(m => m.active).length})</button></div>
      <p class="dica">Cada mesa tem um código próprio. <b>Gerar novo código</b> invalida o QR antigo na hora, útil se alguém fotografou e está chamando de fora do bar.</p>
      ${this.mesas.length ? `<div class="adm-grid">${this.mesas.map(m => `<div class="mesa-c${m.active ? '' : ' off'}" data-id="${m.id}"><div class="qr">${O.qrSvg(O.urlMesa(this.cfg, m.token))}</div>
        <input value="${O.esc(m.label)}" data-label="${m.id}" aria-label="Nome da mesa">
        <div class="lin"><button class="btn sm ${m.active ? 'verde' : 'neutro'}" data-a="ativa" data-id="${m.id}" style="flex:1">${m.active ? 'Ativa' : 'Desativada'}</button>
          <button class="ico sm" data-a="abrir" data-id="${m.id}" aria-label="Abrir a tela do cliente">${O.ic('link')}</button><button class="ico sm" data-a="imp1" data-id="${m.id}" aria-label="Imprimir só esta">${O.ic('imprimir')}</button>
          <button class="ico sm" data-a="regen" data-id="${m.id}" aria-label="Gerar novo código">${O.ic('girar')}</button><button class="ico sm" data-a="delmesa" data-id="${m.id}" aria-label="Excluir mesa">${O.ic('lixo')}</button></div></div>`).join('')}</div>`
        : '<div class="vazio"><b>Nenhuma mesa ainda</b>Use “Criar mesas” acima para gerar de uma vez (ex.: Mesa 1 até 40).</div>'}`;
  },
  imprimir(lista) {
    const frases = ['Aponta a câmera e chama a tropa.', 'Chamou, chegou. Sem levantar a mão.', 'A noite não se serve sozinha.'];
    let el = O.$('#impressao'); if (!el) { el = document.createElement('div'); el.id = 'impressao'; document.body.appendChild(el); }
    el.innerHTML = lista.map((m, i) => `<div class="disp"><img class="l" src="assets/hangar-logo.png" alt=""><div class="t">${frases[i % frases.length]}</div><div class="q">${O.qrSvg(O.urlMesa(this.cfg, m.token))}</div><div class="m">${O.esc(m.label.toUpperCase())}</div><div class="o">ODYSS // FERRAMENTAS DIGITAIS</div></div>`).join('');
    const img = el.querySelector('img'); const go = () => setTimeout(() => window.print(), 150);
    img && !img.complete ? img.onload = go : go();
  },

  /* ---------- promoções ---------- */
  h_promos() {
    const desc = p => {
      const r = p.recurrence;
      if (r && r.days && r.days.length) return `${r.days.length === 7 ? 'Todo dia' : r.days.map(d => O.DIAS[d]).join(', ')} · ${r.start} às ${r.end}`;
      const f = t => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      return (p.starts_at ? f(p.starts_at) : 'Já') + ' até ' + (p.ends_at ? f(p.ends_at) : 'sem fim');
    };
    return `<div class="barra-adm"><button class="btn cheio" data-a="novapromo">${O.ic('mais')}Nova promoção</button><span class="sp"></span><span class="dica">As que estão no ar aparecem em carrossel na tela de espera do cliente.</span></div>
      <div class="lista">${this.promos.map(p => { const [st, cor] = O.promoStatus(p);
        return `<div class="promo-adm"><img src="${O.esc(p.image_url || '')}" alt="" onerror="this.style.visibility='hidden'"><div><h4>${O.esc(p.title)} <span class="tag" style="--c:${cor};margin-left:6px">${st}</span></h4>
          <div class="d">${p.kind === 'event' ? 'Atração' : `${p.old_price ? `<s>${O.moeda(p.old_price)}</s> ` : ''}<b style="color:var(--ouro)">${O.moeda(p.new_price)}</b>`} · ${desc(p)}</div></div>
          <div class="lin acs" style="display:flex;gap:6px"><button class="btn sm" data-a="editpromo" data-id="${p.id}">${O.ic('editar')}Editar</button><button class="btn sm neutro" data-a="pausar" data-id="${p.id}">${p.active === false ? 'Reativar' : 'Pausar'}</button><button class="ico sm" data-a="delpromo" data-id="${p.id}" aria-label="Excluir">${O.ic('lixo')}</button></div></div>`; }).join('') || '<div class="vazio"><b>Nenhuma promoção</b>Crie a primeira: foto, preço de/por e até quando vale.</div>'}</div>`;
  },
  formPromo(p) {
    p = Object.assign({ kind: 'price', title: '', description: '', image_url: '', old_price: null, new_price: null, starts_at: O.agora(), ends_at: O.agora() + 3 * 3600e3, recurrence: null, active: true }, p || {});
    let modo = p.recurrence && p.recurrence.days && p.recurrence.days.length ? 'semana' : 'periodo', img = p.image_url, blob = null, dias = new Set(p.recurrence ? p.recurrence.days : [5, 6]);
    const loc = t => { if (!t) return ''; const d = new Date(t - new Date(t).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
    const m = O.modal(`<h2>${p.id ? 'Editar promoção' : 'Nova promoção'}</h2>
      <div style="display:grid;gap:14px;margin-top:12px">
        <button type="button" class="foto-in" id="pfF">${img ? `<img src="${O.esc(img)}" alt="">` : ''}<span>${O.ic('foto')} Toque para escolher a foto</span></button><input type="file" id="pfFile" accept="image/*" hidden>
        <div class="seg" id="pfK"><button type="button" data-k="price" class="${p.kind !== 'event' ? 'on' : ''}">Com preço</button><button type="button" data-k="event" class="${p.kind === 'event' ? 'on' : ''}">Atração (sem preço)</button></div>
        <label class="cmp">Nome da promoção<input id="pfT" value="${O.esc(p.title)}" maxlength="60" placeholder="Ex.: Double drink" autofocus></label>
        <label class="cmp">Descrição curta<textarea id="pfD" maxlength="160" placeholder="O que vem, até quando, alguma regra">${O.esc(p.description)}</textarea></label>
        <div class="linha2" id="pfPr"><label class="cmp">Preço antigo (R$)<input id="pfO" inputmode="decimal" value="${p.old_price ?? ''}" placeholder="64,00"></label><label class="cmp">Preço novo (R$)<input id="pfN" inputmode="decimal" value="${p.new_price ?? ''}" placeholder="32,00"></label></div>
        <div class="seg" id="pfM"><button type="button" data-m="periodo" class="${modo === 'periodo' ? 'on' : ''}">Período</button><button type="button" data-m="semana" class="${modo === 'semana' ? 'on' : ''}">Toda semana</button></div>
        <div id="pfPer" class="linha2"><label class="cmp">Começa<input type="datetime-local" id="pfI" value="${loc(p.starts_at)}"></label><label class="cmp">Termina<input type="datetime-local" id="pfE" value="${loc(p.ends_at)}"></label></div>
        <div id="pfSem" style="display:grid;gap:10px"><div class="dias" id="pfDias">${O.DIAS.map((d, i) => `<button type="button" data-d="${i}" class="${dias.has(i) ? 'on' : ''}">${d}</button>`).join('')}</div>
          <div class="linha2"><label class="cmp">Das<input type="time" id="pfH1" value="${p.recurrence ? p.recurrence.start : '18:00'}"></label><label class="cmp">Até<input type="time" id="pfH2" value="${p.recurrence ? p.recurrence.end : '21:00'}"></label></div><p class="dica" style="margin:0">Pode passar da meia-noite (ex.: 22:00 até 02:00).</p></div>
      </div>
      <div class="acoes"><button class="btn neutro" data-fechar>Cancelar</button><button class="btn cheio" id="pfOk">Salvar promoção</button></div>`);
    const kind = () => m.querySelector('#pfK .on').dataset.k;
    const sync = () => { m.querySelector('#pfPr').hidden = kind() === 'event'; m.querySelector('#pfPer').hidden = modo !== 'periodo'; m.querySelector('#pfSem').hidden = modo !== 'semana'; };
    sync();
    m.querySelector('#pfK').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; m.querySelectorAll('#pfK button').forEach(x => x.classList.toggle('on', x === b)); sync(); };
    m.querySelector('#pfM').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; modo = b.dataset.m; m.querySelectorAll('#pfM button').forEach(x => x.classList.toggle('on', x === b)); sync(); };
    m.querySelector('#pfDias').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; const d = +b.dataset.d; dias.has(d) ? dias.delete(d) : dias.add(d); b.classList.toggle('on'); };
    m.querySelector('#pfF').onclick = () => m.querySelector('#pfFile').click();
    m.querySelector('#pfFile').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { blob = await O.prepararFoto(f); img = URL.createObjectURL(blob); m.querySelector('#pfF').innerHTML = `<img src="${img}" alt="">`; } catch (er) { O.toast(O.esc(er.message), 'var(--perigo)'); }
    };
    const num = v => { v = String(v || '').replace(/[^\d,.-]/g, ''); if (!v) return null; return parseFloat(v.includes(',') ? v.replace(/\./g, '').replace(',', '.') : v); };
    m.querySelector('#pfOk').onclick = async () => {
      const t = m.querySelector('#pfT').value.trim(); if (!t) { O.toast('Dê um nome para a promoção.', 'var(--atencao)'); return m.querySelector('#pfT').focus(); }
      const d = { id: p.id, kind: kind(), title: t, description: m.querySelector('#pfD').value.trim(), active: p.active !== false };
      if (d.kind === 'price') { d.old_price = num(m.querySelector('#pfO').value); d.new_price = num(m.querySelector('#pfN').value); if (d.new_price == null) return O.toast('Informe o preço novo.', 'var(--atencao)'); if (d.old_price != null && d.old_price <= d.new_price) return O.toast('O preço novo precisa ser menor que o antigo.', 'var(--atencao)'); }
      else { d.old_price = null; d.new_price = null; }
      if (modo === 'periodo') { const i = m.querySelector('#pfI').value, f = m.querySelector('#pfE').value; d.starts_at = i ? new Date(i).getTime() : null; d.ends_at = f ? new Date(f).getTime() : null; d.recurrence = null; if (d.starts_at && d.ends_at && d.ends_at <= d.starts_at) return O.toast('O fim precisa ser depois do começo.', 'var(--atencao)'); }
      else { if (!dias.size) return O.toast('Escolha pelo menos um dia da semana.', 'var(--atencao)'); d.recurrence = { days: [...dias].sort(), start: m.querySelector('#pfH1').value || '18:00', end: m.querySelector('#pfH2').value || '21:00' }; d.starts_at = null; d.ends_at = null; }
      const b = m.querySelector('#pfOk'); b.disabled = true; b.textContent = 'Salvando…';
      try { d.image_url = blob ? await this.S.uploadImage(blob) : img || null; if (!d.id) delete d.id; await this.S.savePromo(d); m.fechar(); O.toast('Promoção salva.', 'var(--ok)'); await this.carregar(); }
      catch (er) { b.disabled = false; b.textContent = 'Salvar promoção'; O.toast('Não salvou: ' + O.esc(er.message), 'var(--perigo)', 6000); }
    };
  },

  /* ---------- equipe ---------- */
  h_equipe() {
    return `<div class="barra-adm"><label class="cmp" style="flex:1 1 180px">Nome<input id="eqN" placeholder="Ex.: Lucas"></label><label class="cmp" style="width:130px">PIN (4 dígitos)<input id="eqP" inputmode="numeric" maxlength="4" pattern="\\d{4}"></label><button class="btn cheio" data-a="addgarcom" style="align-self:flex-end">${O.ic('mais')}Adicionar</button></div>
      <div class="lista">${this.equipe.map(w => `<div class="promo-adm" style="grid-template-columns:1fr auto"><div><h4>${O.esc(w.name)}</h4><div class="d">${w.active ? 'Pode entrar no turno' : 'Desativado'}</div></div>
        <div class="lin" style="display:flex;gap:6px"><button class="btn sm neutro" data-a="pin" data-id="${w.id}">Trocar PIN</button><button class="btn sm ${w.active ? 'verde' : 'neutro'}" data-a="ativog" data-id="${w.id}">${w.active ? 'Ativo' : 'Inativo'}</button><button class="ico sm" data-a="delg" data-id="${w.id}" aria-label="Excluir">${O.ic('lixo')}</button></div></div>`).join('') || '<div class="vazio"><b>Nenhum garçom</b>Adicione a equipe com nome e PIN.</div>'}</div>`;
  },

  /* ---------- ajustes ---------- */
  h_ajustes() {
    const c = this.cfg, v = k => O.esc(c[k] ?? '');
    return `<form id="ajF" style="display:grid;gap:14px;max-width:760px">
      <label class="cmp">Nome do bar<input name="bar_name" value="${v('bar_name')}"></label>
      <label class="cmp">Link do cardápio (outra plataforma)<input name="menu_url" type="url" value="${v('menu_url')}" placeholder="https://"></label>
      <label class="cmp">Endereço público do site (base dos QR Codes)<input name="public_url" type="url" value="${v('public_url')}" placeholder="${O.esc(location.origin + location.pathname)}"></label>
      <p class="dica" style="margin:-6px 0 0">Vazio = usa o endereço atual. Depois de mudar, reimprima os displays.</p>
      <div class="linha2"><label class="cmp">Mensagem da Odyss no rodapé<input name="odyss_msg" value="${v('odyss_msg')}" maxlength="70"></label><label class="cmp">Site da Odyss<input name="odyss_url" type="url" value="${v('odyss_url')}" placeholder="https://"></label></div>
      <div class="linha2"><label class="cmp">Fecha sozinho depois do aceite (min)<input name="auto_close_min" type="number" min="1" max="60" value="${v('auto_close_min')}"></label><label class="cmp">Sem resposta expira em (min)<input name="expire_open_min" type="number" min="5" max="180" value="${v('expire_open_min')}"></label></div>
      <div class="linha2"><label class="cmp">Amarelo a partir de (min)<input name="warn_min" type="number" min="1" max="30" value="${v('warn_min')}"></label><label class="cmp">Vermelho a partir de (min)<input name="late_min" type="number" min="1" max="60" value="${v('late_min')}"></label></div>
      <div><button class="btn cheio">Salvar ajustes</button></div></form>`;
  },

  /* ---------- eventos ---------- */
  async mudou(e) {
    const l = e.target.dataset.label; if (l) { const v = e.target.value.trim(); if (!v) return; await this.S.saveTable({ id: l, label: v }); O.toast('Nome salvo.', 'var(--ok)'); this.mesas = await this.S.listTables(); }
  },
  async clique(e) {
    const ab = e.target.closest('[data-aba]'); if (ab) { this.aba = ab.dataset.aba; return this.render(); }
    if (e.target.closest('#ajF button')) {
      e.preventDefault(); const f = new FormData(O.$('#ajF')), d = {};
      for (const [k, v] of f) d[k] = /_min$/.test(k) ? Math.max(1, parseInt(v) || 1) : String(v).trim();
      if (d.late_min <= d.warn_min) return O.toast('O vermelho precisa vir depois do amarelo.', 'var(--atencao)');
      await this.S.saveSettings(d); O.toast('Ajustes salvos.', 'var(--ok)'); return this.carregar();
    }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, id = b.dataset.id, mesa = this.mesas.find(m => m.id === id);
    try {
      switch (a) {
        case 'logout': await this.S.staffSignOut(); return location.reload();
        case 'lote': {
          const p = O.$('#loteP').value.trim() || 'Mesa', de = parseInt(O.$('#loteDe').value), ate = parseInt(O.$('#loteAte').value);
          if (!(de >= 1 && ate >= de && ate - de < 200)) return O.toast('Confira os números: “de” até “até”, no máximo 200 por vez.', 'var(--atencao)');
          const dig = String(ate).length < 2 ? 2 : String(ate).length;
          await this.S.createTables(Array.from({ length: ate - de + 1 }, (_, i) => p + ' ' + O.pad(de + i, dig))); O.toast(`${ate - de + 1} mesa(s) criadas.`, 'var(--ok)'); return this.carregar();
        }
        case 'imprimir': { const l = this.mesas.filter(m => m.active); if (!l.length) return O.toast('Nenhuma mesa ativa para imprimir.', 'var(--atencao)'); if (O.urlSuspeita(O.urlMesa(this.cfg, 'x')) && !await O.confirmar('Endereço de teste', 'Os QR Codes apontam para um endereço de teste e não vão funcionar no bar. Imprimir mesmo assim?', 'Imprimir assim')) return; return this.imprimir(l); }
        case 'imp1': return this.imprimir([mesa]);
        case 'abrir': return window.open(O.urlMesa(this.cfg, mesa.token), '_blank');
        case 'ativa': await this.S.saveTable({ id, active: !mesa.active }); return this.carregar();
        case 'regen': if (await O.confirmar('Gerar novo código', `O QR impresso da <b>${O.esc(mesa.label)}</b> para de funcionar na hora. Você vai precisar imprimir o display de novo.`, 'Gerar novo')) { await this.S.regenToken(id); O.toast('Código novo gerado. Reimprima esta mesa.', 'var(--ok)'); await this.carregar(); } return;
        case 'delmesa': if (await O.confirmar('Excluir mesa', `Excluir <b>${O.esc(mesa.label)}</b> e o histórico de chamados dela?`, 'Excluir', 'verm')) { await this.S.removeTable(id); await this.carregar(); } return;
        case 'novapromo': return this.formPromo(null);
        case 'editpromo': return this.formPromo(this.promos.find(p => p.id === id));
        case 'pausar': { const p = this.promos.find(x => x.id === id); await this.S.savePromo({ id, active: p.active === false }); return this.carregar(); }
        case 'delpromo': if (await O.confirmar('Excluir promoção', 'Ela sai da tela dos clientes na hora.', 'Excluir', 'verm')) { await this.S.removePromo(id); await this.carregar(); } return;
        case 'addgarcom': {
          const n = O.$('#eqN').value.trim(), p = O.$('#eqP').value.trim();
          if (!n) return O.$('#eqN').focus(); if (!/^\d{4}$/.test(p)) return O.toast('O PIN precisa ter 4 números.', 'var(--atencao)');
          await this.S.saveWaiter({ name: n, pin: p }); O.toast(`${O.esc(n)} adicionado.`, 'var(--ok)'); return this.carregar();
        }
        case 'pin': {
          const w = this.equipe.find(x => x.id === id);
          const m = O.modal(`<h2>Novo PIN de ${O.esc(w.name)}</h2><label class="cmp" style="margin-top:12px">PIN (4 números)<input id="npP" inputmode="numeric" maxlength="4" autofocus></label><div class="acoes"><button class="btn neutro" data-fechar>Cancelar</button><button class="btn cheio" id="npOk">Salvar PIN</button></div>`);
          m.querySelector('#npOk').onclick = async () => { const p = m.querySelector('#npP').value.trim(); if (!/^\d{4}$/.test(p)) return O.toast('O PIN precisa ter 4 números.', 'var(--atencao)'); await this.S.saveWaiter({ id, name: w.name, pin: p, active: w.active }); m.fechar(); O.toast('PIN trocado.', 'var(--ok)'); };
          return;
        }
        case 'ativog': { const w = this.equipe.find(x => x.id === id); await this.S.saveWaiter({ id, name: w.name, active: !w.active }); return this.carregar(); }
        case 'delg': { const w = this.equipe.find(x => x.id === id); if (await O.confirmar('Excluir garçom', `Excluir <b>${O.esc(w.name)}</b>? O histórico de atendimentos continua nas métricas.`, 'Excluir', 'verm')) { await this.S.removeWaiter(id); await this.carregar(); } return; }
      }
    } catch (er) { console.error(er); O.toast('Não deu certo: ' + O.esc(er.message), 'var(--perigo)', 6000); }
  },
};
window.Admin = Admin;
