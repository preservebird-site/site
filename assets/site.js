// PRESERVE — comportamentos do site (sem dependências)
(function () {
  // Menu no celular
  var btn = document.querySelector('.btn-menu');
  var nav = document.querySelector('.nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var aberto = nav.classList.toggle('aberto');
      btn.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    });
  }
  // Submenus por teclado/toque
  document.querySelectorAll('.menu > li > button').forEach(function (b) {
    b.addEventListener('click', function () {
      var li = b.parentElement;
      var aberto = li.classList.toggle('aberto');
      b.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    });
  });

  // Ano atual
  document.querySelectorAll('[data-ano]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  // Botões "copiar"
  function fallback(t) {
    var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta);
  }
  document.querySelectorAll('[data-copiar]').forEach(function (b) {
    b.addEventListener('click', function () {
      var alvo = document.getElementById(b.getAttribute('data-copiar'));
      var texto = alvo ? alvo.textContent.trim() : '';
      var ok = function () {
        var s = b.nextElementSibling;
        if (s && s.classList.contains('copiado')) { s.textContent = 'Copiado!'; setTimeout(function () { s.textContent = ''; }, 2500); }
      };
      if (navigator.clipboard) { navigator.clipboard.writeText(texto).then(ok, function () { fallback(texto); ok(); }); }
      else { fallback(texto); ok(); }
    });
  });

  // Abas (PIX por modalidade)
  document.querySelectorAll('.abas').forEach(function (grupo) {
    var botoes = grupo.querySelectorAll('button');
    botoes.forEach(function (b) {
      b.addEventListener('click', function () {
        botoes.forEach(function (x) {
          x.setAttribute('aria-selected', x === b ? 'true' : 'false');
          var p = document.getElementById(x.getAttribute('aria-controls'));
          if (p) p.hidden = x !== b;
        });
      });
    });
  });

  // Busca na lista de associados
  var busca = document.getElementById('busca-associado');
  if (busca) {
    var itens = document.querySelectorAll('.lista-associados li');
    var cont = document.getElementById('contador-associados');
    var norm = function (s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
    var atualiza = function () {
      var q = norm(busca.value.trim()); var n = 0;
      itens.forEach(function (li) { var v = !q || norm(li.textContent).indexOf(q) > -1; li.hidden = !v; if (v) n++; });
      if (cont) cont.textContent = n + ' associado' + (n === 1 ? '' : 's');
    };
    busca.addEventListener('input', atualiza); atualiza();
  }

  // Filtro de criatórios por espécie
  var sel = document.getElementById('filtro-especie');
  if (sel) {
    var cards = document.querySelectorAll('.criatorio');
    var c2 = document.getElementById('contador-criatorios');
    var f = function () {
      var v = sel.value; var n = 0;
      cards.forEach(function (c) { var ok = !v || (c.getAttribute('data-especies') || '').split('|').indexOf(v) > -1; c.hidden = !ok; if (ok) n++; });
      if (c2) c2.textContent = n + ' criatório' + (n === 1 ? '' : 's');
    };
    sel.addEventListener('change', f); f();
  }

  // Imagens opcionais: esconde a figura se o arquivo ainda não foi colocado
  document.querySelectorAll('img[data-opcional]').forEach(function (img) {
    var esconder = function () {
      var fig = img.closest('figure'); if (fig) fig.hidden = true;
      var alt = document.getElementById(img.getAttribute('data-opcional')); if (alt) alt.hidden = false;
    };
    if (img.complete && img.naturalWidth === 0) esconder(); else img.addEventListener('error', esconder);
  });
})();
