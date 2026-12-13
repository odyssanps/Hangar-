/* =====================================================================
   ODYSS · inicialização e rotas
   ?m=TOKEN      cliente da mesa (QR)
   ?v=garcom     garçom
   ?v=painel     painel do bar (TV / celular)
   ?v=admin      QR Codes, promoções, equipe e ajustes
   (sem nada)    apresentação da demonstração
   ===================================================================== */
'use strict';
(function () {
  const cfg = window.ODYSS_CONFIG || {};
  O.Store = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY ? window.SupaStore : window.DemoStore;

  // cabeçalho comum das telas da equipe
  O.cabecalho = (titulo, sub, direita = '') => `<header class="eq-topo"><img src="assets/hangar-logo.png" alt="Hangar 08"><div><h1>${titulo}</h1><small>${sub}</small></div><span class="sp"></span>${direita}</header>`;
  O.numeroMesa = l => { const m = String(l || '').match(/^(.*?)(\d+)\s*$/); return m ? { n: m[2], r: m[1].trim() || 'Mesa' } : { n: l, r: '' }; };

  // login do estabelecimento (só no modo Supabase)
  const Login = {
    render(v) {
      O.$('#app').innerHTML = `<main class="eq"><div class="turno"><img src="assets/hangar-logo.png" alt="" width="96" height="96" style="border-radius:50%">
        <h1 class="glitch" data-t="Acesso da equipe">Acesso da equipe</h1><p class="dica">Entre com o login do estabelecimento. Cada garçom se identifica pelo PIN depois.</p>
        <form id="lg" style="display:grid;gap:12px;margin-top:18px;text-align:left"><label class="cmp">E-mail<input type="email" id="lgE" autocomplete="username" required></label><label class="cmp">Senha<input type="password" id="lgS" autocomplete="current-password" required></label><button class="btn cheio lg bloco">Entrar</button></form></div></main>`;
      O.$('#lg').onsubmit = async e => {
        e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true;
        try { await O.Store.staffSignIn(O.$('#lgE').value.trim(), O.$('#lgS').value); location.reload(); }
        catch (er) { b.disabled = false; O.toast('Não entrou: confira e-mail e senha.', 'var(--perigo)'); }
      };
    },
  };

  // apresentação da demonstração
  const Hub = {
    iniciar() {
      document.title = 'Odyss · Atendimento ágil · Hangar 08';
      const demo = O.Store.modo === 'demo';
      O.$('#app').innerHTML = `<main class="hub">
        <div class="hub-h"><img src="assets/hangar-logo.png" alt="" width="84" height="84" style="border-radius:50%"><div>
          <h1 class="glitch" data-t="ATENDIMENTO ÁGIL">ATENDIMENTO ÁGIL</h1>
          <p>O cliente escaneia o QR da mesa, segura a bola 8 por 3 segundos e o garçom recebe o alerta na hora. ${demo ? 'Esta é a demonstração ao vivo: as três telas abaixo conversam entre si em tempo real. Segure a bola 8 no celular da esquerda.' : ''}</p></div></div>
        ${demo ? `<div class="palco">
          <div><p class="legenda">${O.ic('qr')}Cliente · Mesa 07</p><div class="celular"><iframe src="index.html#mesa-demo07" title="Tela do cliente"></iframe></div></div>
          <div><p class="legenda">${O.ic('sino')}Garçom · PIN do Lucas: 1111</p><div class="celular"><iframe src="index.html#garcom" title="Tela do garçom"></iframe></div></div>
          <div class="tela-painel-w"><p class="legenda">${O.ic('tv')}Painel do bar</p><div class="tela-painel"><iframe src="index.html#painel" title="Painel do bar"></iframe></div></div>
        </div>` : ''}
        <div class="hub-links">
          <a href="index.html#garcom"><b>Garçom</b><span>Alerta em tela cheia e aceite com um toque.</span></a>
          <a href="index.html#painel"><b>Painel do bar</b><span>Fila ao vivo para a TV e métricas da noite.</span></a>
          <a href="index.html#admin"><b>Admin</b><span>QR Codes das mesas, promoções, equipe e ajustes.</span></a>
          ${demo ? `<a href="index.html#mesa-demo07" target="_blank"><b>Cliente em tela cheia</b><span>Abre a Mesa 07 numa aba nova.</span></a>` : ''}
        </div>
        ${demo ? `<div class="barra-adm" style="margin-top:22px"><button class="btn sm" id="hbSim">${O.ic('mais')}Simular chamado de outra mesa</button><button class="btn sm neutro" id="hbReset">${O.ic('girar')}Recomeçar a demonstração</button><span class="dica">Modo demonstração: os dados ficam só neste navegador. Para usar em vários celulares, ligue o Supabase (veja o README).</span></div>` : ''}
        <div class="odyss" style="margin-top:30px"><span class="marca">ODYS<b>S</b></span><span class="assina"><i>//</i>FERRAMENTAS DIGITAIS</span></div></main>`;
      if (!demo) return;
      O.$('#hbSim').onclick = async () => {
        const ts = (await O.Store.listTables()).filter(t => t.active && t.token !== 'demo07'), t = ts[Math.floor(Math.random() * ts.length)];
        const cats = ['alcool', 'sem', 'comida'].filter(() => Math.random() < .5); await O.Store.clientCall(t.token, cats.length ? cats : ['alcool']);
        O.toast(`${O.esc(t.label)} chamou.`, 'var(--ouro)');
      };
      O.$('#hbReset').onclick = async () => { if (await O.confirmar('Recomeçar a demonstração', 'Apaga os chamados, promoções e mesas desta demonstração e volta tudo ao início.', 'Recomeçar')) { await O.Store.resetar(); try { sessionStorage.clear(); localStorage.removeItem('od_garcom'); } catch (e) { } location.reload(); } };
    },
  };

  async function main() {
    try { await O.Store.init(); }
    catch (e) { O.$('#app').innerHTML = `<main class="eq"><div class="vazio"><b>Não consegui iniciar</b>${O.esc(e.message)}</div></main>`; return; }
    // rotas por ?m= / ?v= (site publicado) ou por #mesa-TOKEN / #garcom (prévias que só repassam o #)
    const h = location.hash.slice(1), hm = h.match(/^mesa-([\w-]+)$/);
    const m = O.params.get('m') || (hm && hm[1]), v = O.params.get('v') || (['garcom', 'painel', 'admin'].includes(h) ? h : null);
    if (m) return Cliente.iniciar(m);
    const telas = { garcom: window.Garcom, painel: window.Painel, admin: window.Admin };
    if (telas[v]) { if (!(await O.Store.staffSession())) return Login.render(v); return telas[v].iniciar(); }
    Hub.iniciar();
  }
  // PWA: guarda a casca do app para abrir rápido (só em https e fora de iframes)
  if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window.self) navigator.serviceWorker.register('sw.js').catch(() => { });
  document.addEventListener('DOMContentLoaded', main);
  addEventListener('hashchange', () => location.reload());
})();
