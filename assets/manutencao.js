// =====================================================================
// MODO "SITE EM CONSTRUÇÃO"
//   ATIVO: true  -> visitantes veem a tela "Novo site em breve"
//   ATIVO: false -> site liberado para todos (é só trocar e salvar)
//
// Para VOCÊ ver o site completo, abra uma vez:
//   https://www.preservebird.com.br/?previa=preserve2026
// O navegador lembra; para sair da prévia: ?previa=sair
// (Troque o CODIGO abaixo se quiser outro código.)
// =====================================================================
(function () {
  var ATIVO = true;
  var CODIGO = 'preserve2026';
  // Páginas já liberadas ao público mesmo com o site em construção
  var LIBERADAS = ['/anilhas.html', '/anilhas', '/pedido-anilhas.html', '/pedido-anilhas'];

  if (!ATIVO) return;
  if (LIBERADAS.indexOf(location.pathname.toLowerCase()) > -1) return;
  var CHAVE = 'preserve_previa';
  var liberado = false;
  try {
    var q = new URLSearchParams(location.search).get('previa');
    if (q === CODIGO) localStorage.setItem(CHAVE, CODIGO);
    if (q === 'sair') localStorage.removeItem(CHAVE);
    liberado = localStorage.getItem(CHAVE) === CODIGO;
    if (localStorage.getItem('preserve_painel_sessao')) liberado = true;   // logado no painel (ADM/diretoria)
  } catch (e) { liberado = false; }

  if (liberado) {
    document.addEventListener('DOMContentLoaded', function () {
      var t = document.createElement('div');
      t.textContent = 'Prévia · site ainda não liberado ao público';
      t.setAttribute('style', 'position:fixed;left:12px;bottom:12px;z-index:9999;background:#e6007e;color:#fff;font:600 12px system-ui,sans-serif;padding:6px 12px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.25)');
      document.body.appendChild(t);
    });
    return;
  }

  // esconde o site imediatamente (sem "piscar") e pede para o Google não indexar
  var d = document.documentElement;
  d.classList.add('em-construcao');
  var st = document.createElement('style');
  st.textContent = 'html.em-construcao body>*:not(#tela-construcao){display:none!important}' +
    '#tela-construcao{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;' +
    'background:radial-gradient(900px 400px at 80% -10%,#1a6fe0 0%,transparent 60%),linear-gradient(160deg,#01286c,#00163d);color:#e8eefb;font-family:Inter,system-ui,sans-serif;text-align:center}' +
    '#tela-construcao .cx{max-width:520px}#tela-construcao img{width:180px;height:180px;margin:0 auto 18px;display:block;filter:drop-shadow(0 10px 26px rgba(0,0,0,.45))}' +
    '#tela-construcao h1{font-family:Fraunces,Georgia,serif;color:#fff;font-size:clamp(1.8rem,5vw,2.6rem);margin:0 0 10px}' +
    '#tela-construcao p{color:#cdd9f2;line-height:1.6;margin:0 0 22px}' +
    '#tela-construcao a{display:inline-block;margin:4px;padding:12px 20px;border-radius:999px;font-weight:700;text-decoration:none}' +
    '#tela-construcao .z{background:#25d366;color:#08391b}#tela-construcao .i{border:2px solid rgba(255,255,255,.6);color:#fff}' +
    '#tela-construcao .barra{height:4px;margin:26px auto 0;max-width:260px;border-radius:4px;background:linear-gradient(90deg,#e6007e,#ff6a00,#ffd000,#7ac943,#00b4e6,#1a6fe0,#6a2cc8)}';
  (document.head || d).appendChild(st);
  var m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex';
  (document.head || d).appendChild(m);

  document.addEventListener('DOMContentLoaded', function () {
    var t = document.createElement('div');
    t.id = 'tela-construcao';
    t.innerHTML = '<div class="cx"><img src="/img/logo.png" alt="PRESERVE">' +
      '<h1>Novo site em breve</h1>' +
      '<p>Estamos finalizando o novo site da PRESERVE – Associação de Criadores e Protetores de Pássaros Exóticos de Goiás. ' +
      'Enquanto isso, fale com a gente pelo WhatsApp ou Instagram.</p>' +
      '<a class="z" href="https://wa.me/5562986197639" target="_blank" rel="noopener">WhatsApp (62) 98619-7639</a>' +
      '<a class="i" href="https://www.instagram.com/preservebird/" target="_blank" rel="noopener">@preservebird</a>' +
      '<div class="barra"></div></div>';
    document.body.insertBefore(t, document.body.firstChild);
    document.title = 'PRESERVE – Novo site em breve';
  });
})();
