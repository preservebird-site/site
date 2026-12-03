// PRESERVE — textos editáveis pelo painel.
// 1) Em todas as páginas: aplica os textos alterados pelo ADM (tabela conteudo_site).
// 2) Com ?editar=1 e logado no painel como ADM: modo edição (clicar no texto e alterar).
(function () {
  var CFG = window.PRESERVE_CONFIG || {};
  var URL_SB = String(CFG.SUPABASE_URL || 'https://zalzalyvwmokcwzdpsap.supabase.co').replace(/\/+$/, '');
  var CHAVE = CFG.SUPABASE_CHAVE || 'sb_publishable_s6NA4F9xsW-Ff9cXsHwFXg_-L2n21l5';
  var SESSAO = 'preserve_painel_sessao';
  var pagina = document.body.getAttribute('data-pagina') || '';
  if (!pagina) return;
  var ORIGINAL = {};   // texto original de cada elemento (para "voltar ao original")
  var SALVO = {};      // chaves que têm alteração salva

  // ---------- limpeza: só negrito, itálico, quebra de linha e links seguros ----------
  var PERMITIDAS = { STRONG: 1, B: 1, EM: 1, I: 1, BR: 1, A: 1 };
  function limpar(htmlTexto) {
    var doc = new DOMParser().parseFromString('<div>' + String(htmlTexto || '') + '</div>', 'text/html');
    function copiar(origem, destino) {
      Array.prototype.forEach.call(origem.childNodes, function (n) {
        if (n.nodeType === 3) { destino.appendChild(document.createTextNode(n.nodeValue)); return; }
        if (n.nodeType !== 1) return;
        var tag = n.tagName;
        if (tag === 'DIV' || tag === 'P') {               // Enter dentro do texto vira quebra de linha
          if (destino.childNodes.length) destino.appendChild(document.createElement('br'));
          copiar(n, destino); return;
        }
        if (!PERMITIDAS[tag]) { copiar(n, destino); return; }   // outras tags: mantém só o texto
        var novo = document.createElement(tag === 'B' ? 'strong' : tag === 'I' ? 'em' : tag.toLowerCase());
        if (tag === 'A') {
          var href = (n.getAttribute('href') || '').trim();
          if (!/^(https?:\/\/|mailto:|tel:|#|[a-z0-9\-]+\.html(#[\w\-]*)?$)/i.test(href)) { copiar(n, destino); return; }
          novo.setAttribute('href', href);
          if (/^https?:/i.test(href)) { novo.setAttribute('target', '_blank'); novo.setAttribute('rel', 'noopener'); }
        }
        copiar(n, novo); destino.appendChild(novo);
      });
    }
    var saida = document.createElement('div');
    copiar(doc.body.firstChild, saida);
    while (saida.lastChild && saida.lastChild.nodeName === 'BR') saida.removeChild(saida.lastChild);
    return saida.innerHTML.trim();
  }
  function aplicarTexto(el, valor) {
    if (valor && typeof valor.html === 'string') el.innerHTML = limpar(valor.html);
    else if (valor && typeof valor.texto === 'string') el.textContent = valor.texto;
  }

  // ---------- diretoria ----------
  function iniciais(n) { var p = String(n || '').trim().split(/\s+/); return ((p[0] || '')[0] || '') + (p.length > 1 ? p[p.length - 1][0] : ''); }
  function desenharDiretoria(lista) {
    var g = document.getElementById('lista-diretoria');
    if (!g || !Array.isArray(lista)) return;
    g.innerHTML = '';
    lista.forEach(function (d) {
      if (!d || !d.nome) return;
      var c = document.createElement('div'); c.className = 'cartao pessoa';
      var av = document.createElement('div'); av.className = 'avatar'; av.textContent = iniciais(d.nome).toUpperCase();
      var bx = document.createElement('div');
      var cg = document.createElement('div'); cg.className = 'cargo'; cg.textContent = d.cargo || '';
      var h = document.createElement('h3'); h.textContent = d.nome;
      bx.appendChild(cg); bx.appendChild(h);
      if (d.email && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(d.email)) {
        var a = document.createElement('a'); a.href = 'mailto:' + d.email; a.textContent = d.email; bx.appendChild(a);
      }
      c.appendChild(av); c.appendChild(bx); g.appendChild(c);
    });
  }

  // ---------- carregar alterações ----------
  var elementos = Array.prototype.slice.call(document.querySelectorAll('[data-e]'));
  elementos.forEach(function (el) { ORIGINAL[el.getAttribute('data-e')] = el.innerHTML; });
  function paginaDaChave(k) { var p = k.split(':')[0]; return p === 'rodape' ? 'geral' : p; }

  var carregado = fetch(URL_SB + '/rest/v1/conteudo_site?select=chave,valor&pagina=in.(' + encodeURIComponent(pagina) + ',geral)', { headers: { apikey: CHAVE } })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (linhas) {
      var mapa = {};
      (linhas || []).forEach(function (l) { mapa[l.chave] = l.valor; });
      elementos.forEach(function (el) { var k = el.getAttribute('data-e'); if (mapa[k]) { aplicarTexto(el, mapa[k]); SALVO[k] = 1; } });
      if (mapa.diretoria && Array.isArray(mapa.diretoria.lista)) desenharDiretoria(mapa.diretoria.lista);
    })
    .catch(function () {});

  // ---------- modo edição ----------
  var params = new URLSearchParams(location.search);
  if (params.get('editar') !== '1') return;
  var s; try { s = JSON.parse(localStorage.getItem(SESSAO) || 'null'); } catch (e) { s = null; }
  if (!s || !s.refresh) { alert('Para editar, entre primeiro no Painel da Diretoria (admin.html) com seu usuário ADM.'); return; }

  async function token() {
    var ss = JSON.parse(localStorage.getItem(SESSAO) || 'null');
    if (!ss) throw new Error('Sessão encerrada. Entre de novo no painel.');
    if (Date.now() < ss.expira) return ss.access;
    var r = await fetch(URL_SB + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: CHAVE, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: ss.refresh }) });
    if (!r.ok) throw new Error('Sessão expirada. Entre de novo no painel.');
    var j = await r.json();
    ss.access = j.access_token; ss.refresh = j.refresh_token; ss.expira = Date.now() + ((j.expires_in || 3600) - 60) * 1000;
    localStorage.setItem(SESSAO, JSON.stringify(ss));
    return ss.access;
  }
  async function rest(caminho, metodo, corpo, extra) {
    var h = { apikey: CHAVE, Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' };
    Object.keys(extra || {}).forEach(function (k) { h[k] = extra[k]; });
    var r = await fetch(URL_SB + '/rest/v1/' + caminho, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined });
    if (!r.ok) {
      var t = ''; try { t = (await r.json()).message || ''; } catch (e) {}
      throw new Error(/row-level security|permission/i.test(t) || r.status === 401 || r.status === 403 ? 'Seu usuário não tem permissão de ADM para alterar o site.' : (t || 'Erro ' + r.status));
    }
  }

  var css = document.createElement('style');
  css.textContent =
    '[data-editando] [data-e]{outline:2px dashed rgba(26,111,224,.45);outline-offset:3px;border-radius:3px;cursor:text;transition:outline-color .15s}' +
    '[data-editando] [data-e]:hover{outline-color:#1a6fe0;background:rgba(247,194,26,.12)}' +
    '[data-editando] [data-e]:focus{outline:2px solid #f7c21a;background:#fffbe8;color:#00163d}' +
    '[data-editando] [data-e].alterado{outline:2px solid #2e9e5b}' +
    '.barra-edicao{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9999;background:#00163d;color:#fff;border-radius:14px;padding:10px 12px 10px 18px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;box-shadow:0 10px 30px rgba(0,0,0,.35);font:500 14px/1.3 Inter,system-ui,sans-serif;max-width:calc(100% - 24px)}' +
    '.barra-edicao button{font:600 14px Inter,system-ui,sans-serif;border:0;border-radius:999px;padding:9px 16px;cursor:pointer}' +
    '.barra-edicao .salvar{background:#f7c21a;color:#00163d}.barra-edicao .salvar:disabled{opacity:.5;cursor:default}' +
    '.barra-edicao .sec{background:transparent;color:#fff;border:1.5px solid rgba(255,255,255,.5)}' +
    '.barra-edicao .msg{font-size:13px;opacity:.85}' +
    '.zap{display:none!important}';
  document.head.appendChild(css);
  document.documentElement.setAttribute('data-editando', '');

  var alterados = {};
  var barra = document.createElement('div'); barra.className = 'barra-edicao';
  barra.innerHTML = '<span>✏️ <strong>Modo edição</strong> — clique em um texto contornado para alterar.</span>' +
    '<span class="msg" id="ed-msg"></span>' +
    '<button type="button" class="sec" id="ed-original" title="Volta o texto selecionado ao original do site">↺ Texto original</button>' +
    '<button type="button" class="salvar" id="ed-salvar" disabled>Salvar alterações</button>' +
    '<button type="button" class="sec" id="ed-sair">Sair da edição</button>';
  document.body.appendChild(barra);
  var msg = barra.querySelector('#ed-msg'), btSalvar = barra.querySelector('#ed-salvar');
  var ultimo = null;
  function atualizarBarra() {
    var n = Object.keys(alterados).length;
    btSalvar.disabled = !n;
    btSalvar.textContent = n ? 'Salvar alterações (' + n + ')' : 'Salvar alterações';
  }

  carregado.then(function () {
    elementos.forEach(function (el) {
      el.setAttribute('contenteditable', 'true');
      el.setAttribute('spellcheck', 'true');
      el.addEventListener('focus', function () { ultimo = el; });
      el.addEventListener('input', function () { alterados[el.getAttribute('data-e')] = el; el.classList.add('alterado'); atualizarBarra(); });
      el.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && !/^(P|LI|TD|DD)$/.test(el.tagName)) ev.preventDefault(); });
      el.addEventListener('paste', function (ev) {   // cola só o texto, sem formatação de outros sites
        ev.preventDefault();
        var t = (ev.clipboardData || window.clipboardData).getData('text/plain');
        document.execCommand('insertText', false, t);
      });
    });
    msg.textContent = elementos.length + ' textos editáveis nesta página';
  });
  // dentro do modo edição, clicar num texto dentro de link não navega
  document.addEventListener('click', function (ev) {
    if (ev.target.closest && ev.target.closest('[data-e]') && ev.target.closest('a')) ev.preventDefault();
  }, true);

  barra.querySelector('#ed-original').addEventListener('click', async function () {
    if (!ultimo) { msg.textContent = 'Clique primeiro no texto que quer voltar ao original.'; return; }
    var k = ultimo.getAttribute('data-e');
    if (!confirm('Voltar este texto ao original do site?\n\n"' + (ultimo.textContent || '').slice(0, 120) + '"')) return;
    try {
      if (SALVO[k]) await rest('conteudo_site?chave=eq.' + encodeURIComponent(k), 'DELETE');
      ultimo.innerHTML = ORIGINAL[k]; delete SALVO[k]; delete alterados[k];
      ultimo.classList.remove('alterado'); atualizarBarra();
      msg.textContent = 'Texto voltou ao original.';
    } catch (e) { msg.textContent = e.message; }
  });

  btSalvar.addEventListener('click', async function () {
    var linhas = [], apagar = [];
    Object.keys(alterados).forEach(function (k) {
      var el = alterados[k], novo = limpar(el.innerHTML);
      var orig = limpar(ORIGINAL[k]);
      if (!el.textContent.trim() || novo === orig) apagar.push(k);   // vazio ou igual ao original = volta ao original
      else linhas.push({ chave: k, pagina: paginaDaChave(k), valor: { html: novo } });
    });
    btSalvar.disabled = true; msg.textContent = 'Salvando…';
    try {
      if (linhas.length) await rest('conteudo_site?on_conflict=chave', 'POST', linhas, { Prefer: 'resolution=merge-duplicates,return=minimal' });
      for (var i = 0; i < apagar.length; i++) if (SALVO[apagar[i]]) await rest('conteudo_site?chave=eq.' + encodeURIComponent(apagar[i]), 'DELETE');
      linhas.forEach(function (l) { SALVO[l.chave] = 1; alterados[l.chave].innerHTML = l.valor.html; });
      apagar.forEach(function (k) { alterados[k].innerHTML = ORIGINAL[k]; delete SALVO[k]; });
      Object.keys(alterados).forEach(function (k) { alterados[k].classList.remove('alterado'); });
      alterados = {}; atualizarBarra();
      msg.textContent = '✓ Salvo. Já aparece para todos os visitantes.';
    } catch (e) { msg.textContent = e.message; atualizarBarra(); }
  });

  barra.querySelector('#ed-sair').addEventListener('click', function () {
    if (Object.keys(alterados).length && !confirm('Há alterações não salvas. Sair mesmo assim?')) return;
    params.delete('editar');
    location.href = location.pathname + (params.toString() ? '?' + params : '') + location.hash;
  });
  window.addEventListener('beforeunload', function (ev) { if (Object.keys(alterados).length) { ev.preventDefault(); ev.returnValue = ''; } });
})();
