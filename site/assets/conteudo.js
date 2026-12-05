// PRESERVE — conteúdo editável pelo painel (ADM)
// Em todas as páginas: aplica o que o ADM alterou (tabela conteudo_site):
//   textos com formatação, blocos ocultos, imagens trocadas, seções novas e corpo diretor.
// Com ?editar=1 e logado no painel como ADM: modo edição completo.
(function () {
  var CFG = window.PRESERVE_CONFIG || {};
  var URL_SB = String(CFG.SUPABASE_URL || 'https://zalzalyvwmokcwzdpsap.supabase.co').replace(/\/+$/, '');
  var CHAVE = CFG.SUPABASE_CHAVE || 'sb_publishable_s6NA4F9xsW-Ff9cXsHwFXg_-L2n21l5';
  var SESSAO = 'preserve_painel_sessao';
  var BUCKET = 'site-imagens';
  var URL_IMG = URL_SB + '/storage/v1/object/public/' + BUCKET + '/';
  var pagina = document.body.getAttribute('data-pagina') || '';
  if (!pagina) return;
  var EDITANDO = new URLSearchParams(location.search).get('editar') === '1';
  var ORIGINAL = {};     // conteúdo original de cada texto
  var IMG_ORIG = {};     // imagem original
  var SALVO = {};        // chaves com alteração salva no banco
  var MAPA = {};         // tudo que veio do banco

  // =================================================================== limpeza (segurança)
  var TAMANHOS = ['0.8em', '0.9em', '1em', '1.15em', '1.3em', '1.6em', '2em'];
  var PALAVRAS_TAM = { 'x-small': '0.8em', small: '0.9em', medium: '1em', large: '1.15em', 'x-large': '1.3em', 'xx-large': '1.6em', 'xxx-large': '2em' };
  var FONT_SIZE = { 1: '0.8em', 2: '0.9em', 3: '1em', 4: '1.15em', 5: '1.3em', 6: '1.6em', 7: '2em' };
  function corSegura(c) {
    c = String(c || '').trim().toLowerCase();
    return /^#[0-9a-f]{3,8}$/.test(c) || /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*[\d.]+\s*)?\)$/.test(c) ? c : '';
  }
  function estiloSeguro(el) {
    var out = [], st = el.style || {};
    var cor = corSegura(st.color || (el.tagName === 'FONT' ? el.getAttribute('color') : ''));
    if (cor) out.push('color:' + cor);
    var fundo = corSegura(st.backgroundColor);
    if (fundo) out.push('background-color:' + fundo);
    var tam = st.fontSize || (el.tagName === 'FONT' && el.getAttribute('size') ? FONT_SIZE[el.getAttribute('size')] : '');
    tam = PALAVRAS_TAM[tam] || tam;
    if (TAMANHOS.indexOf(tam) > -1) out.push('font-size:' + tam);
    if (/^(bold|[6-9]00)$/.test(st.fontWeight || '')) out.push('font-weight:700');
    if (st.fontStyle === 'italic') out.push('font-style:italic');
    if (/underline/.test(st.textDecoration || st.textDecorationLine || '')) out.push('text-decoration:underline');
    return out.join(';');
  }
  var PERMITIDAS = { STRONG: 'strong', B: 'strong', EM: 'em', I: 'em', U: 'u', BR: 'br', A: 'a', SPAN: 'span', FONT: 'span' };
  function limpar(htmlTexto) {
    var doc = new DOMParser().parseFromString('<div>' + String(htmlTexto || '') + '</div>', 'text/html');
    function copiar(origem, destino) {
      Array.prototype.forEach.call(origem.childNodes, function (n) {
        if (n.nodeType === 3) { destino.appendChild(document.createTextNode(n.nodeValue)); return; }
        if (n.nodeType !== 1) return;
        var tag = n.tagName;
        if (/^(SCRIPT|STYLE|TEMPLATE|IFRAME|OBJECT|EMBED|NOSCRIPT|SVG|MATH|TITLE|HEAD|META|LINK)$/.test(tag)) return;   // descarta com o conteúdo
        if (tag === 'DIV' || tag === 'P') {
          if (destino.childNodes.length) destino.appendChild(document.createElement('br'));
          copiar(n, destino); return;
        }
        var nome = PERMITIDAS[tag];
        if (!nome) { copiar(n, destino); return; }
        var novo = document.createElement(nome);
        if (nome === 'a') {
          var href = (n.getAttribute('href') || '').trim();
          if (!/^(https?:\/\/|mailto:|tel:|#|[a-z0-9\-]+\.html([?#][\w\-=&]*)?$)/i.test(href)) { copiar(n, destino); return; }
          novo.setAttribute('href', href);
          if (/^https?:/i.test(href)) { novo.setAttribute('target', '_blank'); novo.setAttribute('rel', 'noopener'); }
        }
        if (nome === 'span' || nome === 'strong' || nome === 'em' || nome === 'u') {
          var est = estiloSeguro(n);
          if (est) novo.setAttribute('style', est);
          else if (nome === 'span') { copiar(n, destino); return; }
        }
        copiar(n, novo); destino.appendChild(novo);
      });
    }
    var saida = document.createElement('div');
    copiar(doc.body.firstChild, saida);
    while (saida.lastChild && saida.lastChild.nodeName === 'BR') saida.removeChild(saida.lastChild);
    return saida.innerHTML.trim();
  }
  function imgSegura(src) {
    src = String(src || '');
    return src.indexOf(URL_IMG) === 0 || /^img\/[\w\-.]+\.(png|jpe?g|webp|gif|svg)$/i.test(src) ? src : '';
  }

  // =================================================================== diretoria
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

  // =================================================================== seções novas
  function montarSecao(chave, v) {
    var s = v.secao || {};
    var sec = document.createElement('section');
    sec.className = 'secao bloco-novo estilo-' + (/^(normal|alt|destaque|aviso)$/.test(s.estilo) ? s.estilo : 'normal');
    sec.setAttribute('data-novo', chave);
    var c = document.createElement('div'); c.className = 'container';
    var h = document.createElement('h2'); h.setAttribute('data-campo', 'titulo'); h.innerHTML = limpar(s.titulo || '');
    var t = document.createElement('div'); t.className = 'texto-novo'; t.setAttribute('data-campo', 'texto'); t.innerHTML = limpar(s.texto || '');
    c.appendChild(h); c.appendChild(t);
    var src = s.img && imgSegura(s.img.src);
    if (src) {
      var fig = document.createElement('figure'); fig.className = 'img-nova';
      var im = document.createElement('img'); im.src = src; im.alt = s.img.alt || ''; im.loading = 'lazy';
      fig.appendChild(im);
      var leg = document.createElement('figcaption'); leg.setAttribute('data-campo', 'legenda'); leg.innerHTML = limpar(s.img.legenda || '');
      fig.appendChild(leg);
      c.appendChild(fig);
    }
    if (s.botao && s.botao.texto && /^(https?:\/\/|mailto:|tel:|#|[a-z0-9\-]+\.html([?#][\w\-=&]*)?$)/i.test(s.botao.url || '')) {
      var p = document.createElement('p'); p.className = 'acoes';
      var a = document.createElement('a'); a.className = 'btn btn-primario'; a.href = s.botao.url; a.textContent = s.botao.texto;
      if (/^https?:/i.test(s.botao.url)) { a.target = '_blank'; a.rel = 'noopener'; }
      p.appendChild(a); c.appendChild(p);
    }
    sec.appendChild(c);
    if (!EDITANDO) {   // campos vazios não aparecem para o público
      if (!h.textContent.trim()) h.remove();
      if (!t.textContent.trim()) t.remove();
      var lg = sec.querySelector('figcaption'); if (lg && !lg.textContent.trim()) lg.remove();
    }
    return sec;
  }
  function inserirSecoes() {
    document.querySelectorAll('[data-novo]').forEach(function (x) { x.remove(); });
    var novas = Object.keys(MAPA).filter(function (k) { return MAPA[k] && MAPA[k].secao; })
      .sort(function (a, b) { return (MAPA[a].secao.criado || 0) - (MAPA[b].secao.criado || 0); });
    var pendentes = novas.slice(), voltas = 0;
    while (pendentes.length && voltas++ < 50) {
      pendentes = pendentes.filter(function (k) {
        var apos = MAPA[k].secao.apos;
        var ref = apos && (document.querySelector('[data-bloco="' + CSS.escape(apos) + '"]') || document.querySelector('[data-novo="' + CSS.escape(apos) + '"]'));
        if (!ref && apos) return true;   // âncora ainda não existe (outra seção nova): tenta na próxima volta
        var nova = montarSecao(k, MAPA[k]);
        if (ref) ref.parentNode.insertBefore(nova, ref.nextSibling);
        else { var m = document.querySelector('main') || document.body; m.appendChild(nova); }
        return false;
      });
    }
  }

  // =================================================================== aplicar tudo
  var textos = Array.prototype.slice.call(document.querySelectorAll('[data-e]'));
  textos.forEach(function (el) { ORIGINAL[el.getAttribute('data-e')] = el.innerHTML; });
  var imagens = Array.prototype.slice.call(document.querySelectorAll('img[data-img]'));
  imagens.forEach(function (im) { IMG_ORIG[im.getAttribute('data-img')] = { src: im.getAttribute('src'), alt: im.alt }; });
  function paginaDaChave(k) { var p = k.split(':')[0]; return p === 'rodape' ? 'geral' : p; }

  function aplicar() {
    textos.forEach(function (el) {
      var k = el.getAttribute('data-e'), v = MAPA[k];
      if (v && typeof v.html === 'string') el.innerHTML = limpar(v.html);
      else if (v && typeof v.texto === 'string') el.textContent = v.texto;
    });
    imagens.forEach(function (im) {
      var v = MAPA[im.getAttribute('data-img')], src = v && imgSegura(v.src);
      if (src) { im.src = src; im.removeAttribute('srcset'); if (v.alt) im.alt = v.alt; im.removeAttribute('width'); im.removeAttribute('height'); }
    });
    document.querySelectorAll('[data-bloco]').forEach(function (b) {
      var v = MAPA[b.getAttribute('data-bloco')];
      b.classList.toggle(EDITANDO ? 'bloco-oculto-ed' : 'bloco-oculto', !!(v && v.oculto));
    });
    if (MAPA.diretoria && Array.isArray(MAPA.diretoria.lista)) desenharDiretoria(MAPA.diretoria.lista);
    inserirSecoes();
  }

  var estiloPublico = document.createElement('style');
  estiloPublico.textContent =
    '.bloco-oculto{display:none!important}' +
    '.bloco-novo .texto-novo{max-width:110ch;font-size:1.05rem}' +
    '.bloco-novo .img-nova{margin:20px 0 0;text-align:center}.bloco-novo .img-nova img{max-width:100%;max-height:560px;width:auto;height:auto;border-radius:14px;display:inline-block;object-fit:contain}' +
    '.bloco-novo.estilo-alt{background:var(--azul-50,#eef4ff)}' +
    '.bloco-novo.estilo-destaque{background:linear-gradient(160deg,var(--azul-900,#01286c),var(--azul-950,#00163d));color:#e8eefb}' +
    '.bloco-novo.estilo-destaque h2{color:#fff}' +
    '.bloco-novo.estilo-aviso .container{background:#fff8e1;border-left:6px solid var(--ouro,#f7c21a);border-radius:12px;padding-top:24px;padding-bottom:24px}' +
    '.bloco-novo .acoes{margin-top:18px}';
  document.head.appendChild(estiloPublico);

  var carregado = fetch(URL_SB + '/rest/v1/conteudo_site?select=chave,valor&pagina=in.(' + encodeURIComponent(pagina) + ',geral)', { headers: { apikey: CHAVE } })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (linhas) { (linhas || []).forEach(function (l) { MAPA[l.chave] = l.valor; SALVO[l.chave] = 1; }); aplicar(); })
    .catch(function () {});

  if (!EDITANDO) return;

  // =================================================================== MODO EDIÇÃO
  var sess; try { sess = JSON.parse(localStorage.getItem(SESSAO) || 'null'); } catch (e) { sess = null; }
  if (!sess || !sess.refresh) { alert('Para editar, entre primeiro no Painel da Diretoria (admin.html) com seu usuário ADM.'); return; }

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
  async function gravar(chave, valor) {
    await rest('conteudo_site?on_conflict=chave', 'POST', [{ chave: chave, pagina: paginaDaChave(chave), valor: valor }], { Prefer: 'resolution=merge-duplicates,return=minimal' });
    MAPA[chave] = valor; SALVO[chave] = 1;
  }
  async function apagar(chave) {
    if (SALVO[chave]) await rest('conteudo_site?chave=eq.' + encodeURIComponent(chave), 'DELETE');
    delete MAPA[chave]; delete SALVO[chave];
  }

  // ---------- imagens: reduz no navegador e envia ao Storage ----------
  function escolherArquivo() {
    return new Promise(function (ok) {
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/jpeg,image/png,image/webp,image/gif';
      inp.addEventListener('change', function () { ok(inp.files && inp.files[0]); });
      inp.click();
    });
  }
  function reduzir(arq) {
    return new Promise(function (ok, erro) {
      if (arq.type === 'image/gif') { ok({ blob: arq, tipo: 'image/gif', ext: 'gif' }); return; }
      var img = new Image(), url = URL.createObjectURL(arq);
      img.onload = function () {
        var max = 1920, w = img.naturalWidth, h = img.naturalHeight, f = Math.min(1, max / Math.max(w, h));
        var cv = document.createElement('canvas'); cv.width = Math.round(w * f); cv.height = Math.round(h * f);
        var ctx = cv.getContext('2d'); var png = arq.type === 'image/png';
        if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); }
        ctx.drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
        cv.toBlob(function (b) { b ? ok({ blob: b, tipo: png ? 'image/png' : 'image/jpeg', ext: png ? 'png' : 'jpg' }) : erro(new Error('Não consegui ler a imagem.')); }, png ? 'image/png' : 'image/jpeg', 0.85);
      };
      img.onerror = function () { erro(new Error('Arquivo de imagem inválido.')); };
      img.src = url;
    });
  }
  async function enviarImagem() {
    var arq = await escolherArquivo(); if (!arq) return null;
    if (arq.size > 20 * 1024 * 1024) throw new Error('Imagem muito grande (máx. 20 MB antes de reduzir).');
    msg('Enviando imagem…');
    var r = await reduzir(arq);
    var nome = pagina + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.' + r.ext;
    var resp = await fetch(URL_SB + '/storage/v1/object/' + BUCKET + '/' + nome, {
      method: 'POST', headers: { apikey: CHAVE, Authorization: 'Bearer ' + await token(), 'Content-Type': r.tipo, 'x-upsert': 'false', 'cache-control': '31536000' }, body: r.blob });
    if (!resp.ok) {
      var t = ''; try { t = (await resp.json()).message || ''; } catch (e) {}
      throw new Error(/row-level|policy|unauthorized|403/i.test(t + resp.status) ? 'Sem permissão para enviar imagens (rode o SQL 05 e use o usuário ADM).' : 'Falha ao enviar a imagem: ' + (t || resp.status));
    }
    return URL_IMG + nome;
  }

  // ---------- estilos do modo edição ----------
  var css = document.createElement('style');
  css.textContent =
    '[data-editando] [data-e],[data-editando] [data-campo]{outline:2px dashed rgba(26,111,224,.45);outline-offset:3px;border-radius:3px;cursor:text;min-height:1em}' +
    '[data-editando] [data-e]:hover,[data-editando] [data-campo]:hover{outline-color:#1a6fe0;background:rgba(247,194,26,.10)}' +
    '[data-editando] [data-e]:focus,[data-editando] [data-campo]:focus{outline:2px solid #f7c21a;background:#fffbe8;color:#00163d}' +
    '[data-editando] [data-campo]:empty::before{content:attr(data-dica);color:#8a94a6;font-style:italic}' +
    '[data-editando] .alterado{outline:2px solid #2e9e5b!important}' +
    '[data-editando] img[data-img],[data-editando] .img-nova img{cursor:pointer;outline:3px dashed rgba(26,111,224,.5);outline-offset:4px}' +
    '[data-editando] img[data-img]:hover,[data-editando] .img-nova img:hover{outline-color:#f7c21a}' +
    '.bloco-oculto-ed{opacity:.35;outline:3px dashed #c0392b!important;outline-offset:-3px;position:relative}' +
    '.bloco-oculto-ed::before{content:"OCULTO NO SITE";position:absolute;top:6px;left:6px;z-index:5;background:#c0392b;color:#fff;font:700 11px Inter,sans-serif;padding:3px 8px;border-radius:6px;letter-spacing:.05em}' +
    '[data-editando] .bloco-novo{outline:3px solid rgba(46,158,91,.5);outline-offset:-3px}' +
    '.ed-barra{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:10000;background:#00163d;color:#fff;border-radius:14px;padding:10px 12px 10px 16px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;box-shadow:0 10px 30px rgba(0,0,0,.35);font:500 14px/1.3 Inter,system-ui,sans-serif;max-width:calc(100% - 24px)}' +
    '.ed-barra button,.ed-fmt button,.ed-bloco button{font:600 13px Inter,system-ui,sans-serif;border:0;border-radius:999px;padding:8px 14px;cursor:pointer}' +
    '.ed-barra .salvar{background:#f7c21a;color:#00163d}.ed-barra .salvar:disabled{opacity:.5;cursor:default}' +
    '.ed-barra .sec{background:transparent;color:#fff;border:1.5px solid rgba(255,255,255,.5)}' +
    '.ed-barra .msg{font-size:12.5px;opacity:.9;min-width:120px}' +
    '.ed-fmt{position:absolute;z-index:10001;display:none;gap:4px;align-items:center;flex-wrap:wrap;background:#fff;border:1px solid #cfd8ea;border-radius:12px;padding:6px;box-shadow:0 8px 24px rgba(0,22,61,.25);font:13px Inter,system-ui,sans-serif;max-width:min(640px,calc(100vw - 16px))}' +
    '.ed-fmt button{background:#eef3fc;color:#00163d;border-radius:8px;padding:6px 10px;min-width:32px}' +
    '.ed-fmt button:hover{background:#dbe7fb}' +
    '.ed-fmt select{font:13px Inter,sans-serif;padding:5px 6px;border-radius:8px;border:1px solid #cfd8ea}' +
    '.ed-fmt .cor{width:22px;height:22px;min-width:0;padding:0;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #cfd8ea}' +
    '.ed-fmt input[type=color]{width:28px;height:26px;padding:0;border:0;background:none;cursor:pointer}' +
    '.ed-fmt .sep{width:1px;height:22px;background:#dfe5f0;margin:0 2px}' +
    '.ed-bloco{position:absolute;z-index:9999;display:none;gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:min(720px,calc(100vw - 20px))}' +
    '.ed-bloco button{background:#00163d;color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.25);padding:7px 12px}' +
    '.ed-bloco button.perigo{background:#c0392b}.ed-bloco button.verde{background:#2e9e5b}.ed-bloco button.claro{background:#fff;color:#00163d}' +
    '.ed-contorno{position:absolute;z-index:9998;pointer-events:none;border:2px solid #f7c21a;border-radius:10px;display:none}' +
    '.zap,.area-reservada{display:none!important}';
  document.head.appendChild(css);
  document.documentElement.setAttribute('data-editando', '');

  // ---------- barra inferior ----------
  var alterados = {};   // chave -> elemento (texto) ou 'secao'
  var barra = document.createElement('div'); barra.className = 'ed-barra';
  barra.innerHTML = '<span>✏️ <strong>Modo edição</strong></span><span class="msg" id="ed-msg">Clique num texto para editar · passe o mouse num bloco para ocultar ou adicionar seção · clique numa imagem para trocar.</span>' +
    '<button type="button" class="sec" id="ed-original" title="Volta o texto selecionado ao original">↺ Texto original</button>' +
    '<button type="button" class="salvar" id="ed-salvar" disabled>Salvar alterações</button>' +
    '<button type="button" class="sec" id="ed-sair">Sair da edição</button>';
  document.body.appendChild(barra);
  var elMsg = barra.querySelector('#ed-msg'), btSalvar = barra.querySelector('#ed-salvar');
  function msg(t) { elMsg.textContent = t; }
  function atualizarBarra() {
    var n = Object.keys(alterados).length;
    btSalvar.disabled = !n; btSalvar.textContent = n ? 'Salvar alterações (' + n + ')' : 'Salvar alterações';
  }

  // ---------- barra de formatação ----------
  var CORES = [['#00163d', 'Azul escuro'], ['#0b3d91', 'Azul'], ['#1a6fe0', 'Azul claro'], ['#b8860b', 'Dourado'], ['#2e9e5b', 'Verde'], ['#c0392b', 'Vermelho'], ['#141a26', 'Preto'], ['#ffffff', 'Branco']];
  var fmt = document.createElement('div'); fmt.className = 'ed-fmt';
  fmt.innerHTML =
    '<button type="button" data-cmd="bold" title="Negrito"><b>N</b></button>' +
    '<button type="button" data-cmd="italic" title="Itálico"><i>I</i></button>' +
    '<button type="button" data-cmd="underline" title="Sublinhado"><u>S</u></button>' +
    '<span class="sep"></span>' +
    '<select data-tam title="Tamanho da letra"><option value="">Tamanho…</option><option value="0.8em">Bem pequeno</option><option value="0.9em">Pequeno</option><option value="1em">Normal</option><option value="1.15em">Grande</option><option value="1.3em">Maior</option><option value="1.6em">Muito grande</option><option value="2em">Enorme</option></select>' +
    '<span class="sep"></span>' +
    CORES.map(function (c) { return '<button type="button" class="cor" data-cor="' + c[0] + '" title="' + c[1] + '" style="background:' + c[0] + '"></button>'; }).join('') +
    '<input type="color" data-cor-livre title="Outra cor" value="#0b3d91">' +
    '<span class="sep"></span>' +
    '<button type="button" data-cmd="link" title="Inserir link">🔗 Link</button>' +
    '<button type="button" data-cmd="unlink" title="Tirar link">⛓️‍💥</button>' +
    '<button type="button" data-cmd="limpar" title="Tirar toda a formatação do trecho selecionado">Limpar</button>';
  document.body.appendChild(fmt);
  var foco = null, ultimoTexto = null, selecaoSalva = null;
  function salvarSelecao() { var s = getSelection(); if (s.rangeCount && foco && foco.contains(s.anchorNode)) selecaoSalva = s.getRangeAt(0).cloneRange(); }
  function restaurarSelecao() { if (!selecaoSalva) return; var s = getSelection(); s.removeAllRanges(); s.addRange(selecaoSalva); }
  function posicionarFmt() {
    if (!foco) { fmt.style.display = 'none'; return; }
    var r = foco.getBoundingClientRect();
    fmt.style.display = 'flex';
    var top = window.scrollY + r.top - fmt.offsetHeight - 10;
    if (r.top - fmt.offsetHeight - 10 < 70) top = window.scrollY + r.bottom + 10;
    fmt.style.top = top + 'px';
    fmt.style.left = Math.max(8, Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - fmt.offsetWidth - 8)) + 'px';
  }
  function marcarAlterado(el) {
    var k = el.getAttribute('data-e');
    if (k) { alterados[k] = el; el.classList.add('alterado'); }
    else { var sec = el.closest('[data-novo]'); if (sec) { alterados[sec.getAttribute('data-novo')] = 'secao'; el.classList.add('alterado'); } }
    atualizarBarra();
  }
  fmt.addEventListener('mousedown', function (ev) { if (ev.target.tagName !== 'SELECT' && ev.target.tagName !== 'INPUT') ev.preventDefault(); });
  function aplicarCmd(cmd, valor) {
    if (!foco) return;
    restaurarSelecao(); foco.focus();
    document.execCommand('styleWithCSS', false, true);
    if (cmd === 'link') {
      var url = prompt('Endereço do link (ex.: https://… ou contato.html):', 'https://');
      if (!url) return;
      if (!/^(https?:\/\/|mailto:|tel:|#|[a-z0-9\-]+\.html)/i.test(url)) { alert('Endereço inválido.'); return; }
      if (getSelection().isCollapsed) document.execCommand('insertText', false, url);
      document.execCommand('createLink', false, url);
    } else if (cmd === 'limpar') {
      document.execCommand('removeFormat'); document.execCommand('unlink');
    } else if (cmd === 'cor') {
      document.execCommand('foreColor', false, valor);
    } else if (cmd === 'tam') {
      var s = getSelection();
      if (!s.rangeCount || s.isCollapsed) { alert('Selecione (pinte) o trecho do texto que quer aumentar ou diminuir.'); return; }
      var rg = s.getRangeAt(0), span = document.createElement('span');
      span.style.fontSize = valor;
      span.appendChild(rg.extractContents());
      span.querySelectorAll('[style]').forEach(function (x) { x.style.fontSize = ''; });
      rg.insertNode(span); s.removeAllRanges(); var nr = document.createRange(); nr.selectNodeContents(span); s.addRange(nr);
    } else {
      document.execCommand(cmd);
    }
    marcarAlterado(foco); salvarSelecao();
  }
  fmt.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.cor) aplicarCmd('cor', b.dataset.cor); else if (b.dataset.cmd) aplicarCmd(b.dataset.cmd);
  });
  fmt.querySelector('[data-tam]').addEventListener('change', function (ev) { if (ev.target.value) aplicarCmd('tam', ev.target.value); ev.target.value = ''; });
  fmt.querySelector('[data-cor-livre]').addEventListener('change', function (ev) { aplicarCmd('cor', ev.target.value); });
  document.addEventListener('selectionchange', salvarSelecao);
  window.addEventListener('scroll', function () { posicionarFmt(); }, { passive: true });
  window.addEventListener('resize', posicionarFmt);

  function tornarEditavel(el) {
    if (el.getAttribute('contenteditable') === 'true') return;
    el.setAttribute('contenteditable', 'true'); el.setAttribute('spellcheck', 'true');
    el.addEventListener('focus', function () { foco = el; ultimoTexto = el; posicionarFmt(); });
    el.addEventListener('blur', function () { setTimeout(function () { if (document.activeElement !== el && !fmt.contains(document.activeElement)) { foco = null; posicionarFmt(); } }, 150); });
    el.addEventListener('input', function () { marcarAlterado(el); posicionarFmt(); });
    el.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && !/^(P|LI|TD|DD|DIV|FIGCAPTION)$/.test(el.tagName)) ev.preventDefault(); });
    el.addEventListener('paste', function (ev) { ev.preventDefault(); document.execCommand('insertText', false, (ev.clipboardData || window.clipboardData).getData('text/plain')); });
  }
  function prepararSecaoNova(sec) {
    var dicas = { titulo: 'Título da seção (opcional)', texto: 'Escreva o texto aqui…', legenda: 'Legenda da imagem (opcional)' };
    sec.querySelectorAll('[data-campo]').forEach(function (c) { c.setAttribute('data-dica', dicas[c.getAttribute('data-campo')] || ''); tornarEditavel(c); });
  }

  // ---------- contorno e botões de bloco ----------
  var contorno = document.createElement('div'); contorno.className = 'ed-contorno'; document.body.appendChild(contorno);
  var tbBloco = document.createElement('div'); tbBloco.className = 'ed-bloco'; document.body.appendChild(tbBloco);
  var blocoAtual = null, esconderT = null;
  function secaoDe(el) { return el.closest('[data-novo]') || el.closest('section[data-bloco]') || el.closest('[data-bloco]'); }
  function mostrarBotoesBloco(b) {
    blocoAtual = b; clearTimeout(esconderT);
    var r = b.getBoundingClientRect();
    contorno.style.display = 'block';
    contorno.style.top = (window.scrollY + r.top) + 'px'; contorno.style.left = (window.scrollX + r.left) + 'px';
    contorno.style.width = r.width + 'px'; contorno.style.height = r.height + 'px';
    tbBloco.innerHTML = '';
    function bt(txt, cls, fn) { var x = document.createElement('button'); x.type = 'button'; x.textContent = txt; if (cls) x.className = cls; x.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); fn(); }); tbBloco.appendChild(x); }
    var novo = b.getAttribute('data-novo');
    if (novo) {
      var s = (MAPA[novo] || {}).secao || {};
      bt(s.img && s.img.src ? '🖼 Trocar imagem' : '🖼 Pôr imagem', 'claro', function () { imagemDaSecao(novo, b); });
      if (s.img && s.img.src) bt('Tirar imagem', 'claro', function () { mudarSecao(novo, function (x) { x.img = null; }); });
      bt(s.botao ? '🔘 Editar botão' : '🔘 Pôr botão', 'claro', function () { botaoDaSecao(novo); });
      bt('🎨 Estilo', 'claro', function () {
        var ordem = ['normal', 'alt', 'destaque', 'aviso'], i = ordem.indexOf(s.estilo || 'normal');
        mudarSecao(novo, function (x) { x.estilo = ordem[(i + 1) % ordem.length]; });
      });
      bt('+ Seção abaixo', 'verde', function () { novaSecao(novo); });
      bt('🗑 Excluir seção', 'perigo', function () { excluirSecao(novo); });
    } else {
      var k = b.getAttribute('data-bloco'), oculto = !!(MAPA[k] && MAPA[k].oculto);
      if (oculto) bt('👁 Mostrar de novo', 'verde', function () { ocultar(b, false); });
      else bt('🗑 Ocultar este bloco', 'perigo', function () { ocultar(b, true); });
      var sec = b.closest('section[data-bloco]') || b;
      bt('+ Seção abaixo', 'verde', function () { novaSecao(sec.getAttribute('data-bloco')); });
    }
    tbBloco.style.display = 'flex';
    var h = tbBloco.offsetHeight;
    tbBloco.style.top = (window.scrollY + (r.top - h - 6 > 80 ? r.top - h - 6 : r.top + 6)) + 'px';
    tbBloco.style.left = (window.scrollX + r.right - tbBloco.offsetWidth - 6) + 'px';
  }
  document.addEventListener('mouseover', function (ev) {
    if (tbBloco.contains(ev.target) || fmt.contains(ev.target) || barra.contains(ev.target)) { clearTimeout(esconderT); return; }
    var b = ev.target.closest && (ev.target.closest('[data-novo]') || ev.target.closest('[data-bloco]'));
    if (b && b !== blocoAtual) mostrarBotoesBloco(b);
    if (!b) { clearTimeout(esconderT); esconderT = setTimeout(function () { tbBloco.style.display = 'none'; contorno.style.display = 'none'; blocoAtual = null; }, 400); }
  });

  async function ocultar(b, sim) {
    var k = b.getAttribute('data-bloco');
    if (sim && !confirm('Ocultar este bloco do site?\n\nEle some para os visitantes. Dá para mostrar de novo depois.')) return;
    try {
      if (sim) await gravar(k, { oculto: true }); else await apagar(k);
      b.classList.toggle('bloco-oculto-ed', sim);
      msg(sim ? '✓ Bloco ocultado no site.' : '✓ Bloco visível de novo.');
      mostrarBotoesBloco(b);
    } catch (e) { msg(e.message); }
  }
  async function novaSecao(apos) {
    var chave = pagina + ':novo:' + Date.now().toString(36);
    var v = { secao: { apos: apos, criado: Date.now(), titulo: '', texto: '', img: null, botao: null, estilo: 'normal' } };
    try {
      await gravar(chave, v); inserirSecoes(); document.querySelectorAll('[data-novo]').forEach(prepararSecaoNova);
      var sec = document.querySelector('[data-novo="' + CSS.escape(chave) + '"]');
      sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(function () { var t = sec.querySelector('[data-campo=titulo]'); if (t) t.focus(); }, 400);
      msg('✓ Seção criada. Escreva o título e o texto e clique em Salvar alterações.');
    } catch (e) { msg(e.message); }
  }
  function lerSecao(chave) {
    var sec = document.querySelector('[data-novo="' + CSS.escape(chave) + '"]');
    var v = JSON.parse(JSON.stringify(MAPA[chave] || { secao: {} }));
    if (sec) {
      var t = sec.querySelector('[data-campo=titulo]'), x = sec.querySelector('[data-campo=texto]'), l = sec.querySelector('[data-campo=legenda]');
      if (t) v.secao.titulo = limpar(t.innerHTML);
      if (x) v.secao.texto = limpar(x.innerHTML);
      if (l && v.secao.img) v.secao.img.legenda = limpar(l.innerHTML);
    }
    return v;
  }
  async function mudarSecao(chave, fn) {
    var v = lerSecao(chave); fn(v.secao);
    try { await gravar(chave, v); delete alterados[chave]; atualizarBarra(); inserirSecoes(); document.querySelectorAll('[data-novo]').forEach(prepararSecaoNova); msg('✓ Seção atualizada.'); blocoAtual = null; }
    catch (e) { msg(e.message); }
  }
  async function imagemDaSecao(chave) {
    try {
      var url = await enviarImagem(); if (!url) return;
      var alt = prompt('Descreva a imagem em poucas palavras (ajuda quem usa leitor de tela):', '') || '';
      await mudarSecao(chave, function (x) { x.img = { src: url, alt: alt.slice(0, 200), legenda: (x.img && x.img.legenda) || '' }; });
    } catch (e) { msg(e.message); }
  }
  async function botaoDaSecao(chave) {
    var atual = (MAPA[chave] && MAPA[chave].secao.botao) || { texto: '', url: '' };
    var txt = prompt('Texto do botão (deixe vazio para tirar o botão):', atual.texto); if (txt === null) return;
    if (!txt.trim()) { await mudarSecao(chave, function (x) { x.botao = null; }); return; }
    var url = prompt('Para onde o botão leva? (ex.: https://… , pedido-anilhas.html , https://wa.me/55…)', atual.url || 'https://'); if (!url) return;
    if (!/^(https?:\/\/|mailto:|tel:|#|[a-z0-9\-]+\.html([?#][\w\-=&]*)?$)/i.test(url.trim())) { alert('Endereço inválido.'); return; }
    await mudarSecao(chave, function (x) { x.botao = { texto: txt.trim().slice(0, 60), url: url.trim() }; });
  }
  async function excluirSecao(chave) {
    if (!confirm('Excluir esta seção nova? Não dá para desfazer.')) return;
    try { await apagar(chave); delete alterados[chave]; atualizarBarra(); inserirSecoes(); document.querySelectorAll('[data-novo]').forEach(prepararSecaoNova); tbBloco.style.display = 'none'; contorno.style.display = 'none'; blocoAtual = null; msg('✓ Seção excluída.'); }
    catch (e) { msg(e.message); }
  }

  // ---------- trocar imagens existentes ----------
  document.addEventListener('click', async function (ev) {
    var im = ev.target.closest && ev.target.closest('img[data-img]');
    if (!im) return;
    ev.preventDefault(); ev.stopPropagation();
    var k = im.getAttribute('data-img'), trocada = !!(MAPA[k] && MAPA[k].src);
    var acao = trocada ? prompt('Digite 1 para TROCAR esta imagem ou 2 para VOLTAR à imagem original:', '1') : (confirm('Trocar esta imagem?') ? '1' : null);
    if (acao === '2') {
      try { await apagar(k); im.src = IMG_ORIG[k].src; im.alt = IMG_ORIG[k].alt; msg('✓ Imagem original de volta.'); } catch (e) { msg(e.message); }
      return;
    }
    if (acao !== '1') return;
    try {
      var url = await enviarImagem(); if (!url) return;
      var alt = prompt('Descreva a imagem em poucas palavras:', im.alt || '') || im.alt || '';
      await gravar(k, { src: url, alt: alt.slice(0, 200) });
      im.src = url; im.alt = alt; im.removeAttribute('width'); im.removeAttribute('height');
      msg('✓ Imagem trocada. Já aparece no site.');
    } catch (e) { msg(e.message); }
  }, true);
  document.addEventListener('click', function (ev) {   // no modo edição, links não navegam ao clicar em texto
    if (ev.target.closest && (ev.target.closest('[data-e]') || ev.target.closest('[data-campo]')) && ev.target.closest('a')) ev.preventDefault();
  }, true);

  // ---------- iniciar ----------
  carregado.then(function () {
    textos.forEach(tornarEditavel);
    document.querySelectorAll('[data-novo]').forEach(prepararSecaoNova);
  });

  barra.querySelector('#ed-original').addEventListener('click', async function () {
    var el = ultimoTexto, k = el && el.getAttribute('data-e');
    if (!k) { msg('Clique primeiro num texto do site para voltar ao original.'); return; }
    if (!confirm('Voltar este texto ao original do site?\n\n"' + (el.textContent || '').slice(0, 120) + '"')) return;
    try { await apagar(k); el.innerHTML = ORIGINAL[k]; delete alterados[k]; el.classList.remove('alterado'); atualizarBarra(); msg('✓ Texto voltou ao original.'); }
    catch (e) { msg(e.message); }
  });

  btSalvar.addEventListener('click', async function () {
    btSalvar.disabled = true; msg('Salvando…');
    try {
      var chaves = Object.keys(alterados);
      for (var i = 0; i < chaves.length; i++) {
        var k = chaves[i], el = alterados[k];
        if (el === 'secao') { await gravar(k, lerSecao(k)); continue; }
        var novo = limpar(el.innerHTML), orig = limpar(ORIGINAL[k]);
        if (!el.textContent.trim() || novo === orig) { await apagar(k); el.innerHTML = ORIGINAL[k]; }
        else { await gravar(k, { html: novo }); el.innerHTML = novo; }
      }
      document.querySelectorAll('.alterado').forEach(function (x) { x.classList.remove('alterado'); });
      alterados = {}; atualizarBarra();
      msg('✓ Salvo. Já aparece para todos os visitantes.');
    } catch (e) { msg(e.message); atualizarBarra(); }
  });

  barra.querySelector('#ed-sair').addEventListener('click', function () {
    if (Object.keys(alterados).length && !confirm('Há alterações não salvas. Sair mesmo assim?')) return;
    var p = new URLSearchParams(location.search); p.delete('editar');
    location.href = location.pathname + (p.toString() ? '?' + p : '') + location.hash;
  });
  window.addEventListener('beforeunload', function (ev) { if (Object.keys(alterados).length) { ev.preventDefault(); ev.returnValue = ''; } });
})();
