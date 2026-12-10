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

  // Lista de associados: vem ao vivo do sistema "Clube — Gestão de Associados" (só nº e nome)
  var busca = document.getElementById('busca-associado');
  var listaAss = document.getElementById('lista-associados');
  if (busca && listaAss) {
    var cont = document.getElementById('contador-associados');
    var aviso = document.getElementById('carregando-associados');
    var norm = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
    var MINUSC = { de: 1, da: 1, das: 1, 'do': 1, dos: 1, e: 1, di: 1, du: 1 };
    var nomeBonito = function (n) {
      return String(n || '').trim().replace(/\s+/g, ' ').split(' ').map(function (p, i) {
        var l = p.toLowerCase();
        if (i > 0 && MINUSC[l]) return l;
        return p === p.toUpperCase() || p === l ? l.charAt(0).toUpperCase() + l.slice(1) : p;
      }).join(' ');
    };
    var numero = function (n) { var d = String(n || '').replace(/\D/g, ''); return d ? ('IR ' + (d.length < 3 ? ('00' + d).slice(-3) : d)) : String(n || ''); };
    var itens = [];
    var atualiza = function () {
      var q = norm(busca.value.trim()); var n = 0;
      itens.forEach(function (li) { var v = !q || norm(li.textContent).indexOf(q) > -1; li.hidden = !v; if (v) n++; });
      if (cont) cont.textContent = itens.length ? n + ' associado' + (n === 1 ? '' : 's') : '';
    };
    busca.addEventListener('input', atualiza);
    var CFGA = window.PRESERVE_CONFIG || {};
    fetch(String(CFGA.CLUBE_URL || '').replace(/\/+$/, '') + '/rest/v1/rpc/lista_publica_associados', {
      method: 'POST', headers: { apikey: CFGA.CLUBE_CHAVE, 'Content-Type': 'application/json' }, body: '{}'
    }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (dados) {
      dados.sort(function (a, b) { return (parseInt(String(a.nro_socio).replace(/\D/g, ''), 10) || 0) - (parseInt(String(b.nro_socio).replace(/\D/g, ''), 10) || 0); });
      dados.forEach(function (a) {
        var li = document.createElement('li');
        var s1 = document.createElement('span'); s1.className = 'ir'; s1.textContent = numero(a.nro_socio);
        var s2 = document.createElement('span'); s2.textContent = nomeBonito(a.nome);
        li.appendChild(s1); li.appendChild(s2); listaAss.appendChild(li); itens.push(li);
      });
      if (aviso) aviso.hidden = true;
      atualiza();
    }).catch(function () {
      if (aviso) aviso.innerHTML = 'Não foi possível carregar a lista agora. Tente de novo em alguns minutos ou <a href="contato.html">fale com a secretaria</a>.';
    });
  }

  // Imagens opcionais: esconde a figura se o arquivo ainda não foi colocado
  document.querySelectorAll('img[data-opcional]').forEach(function (img) {
    var esconder = function () {
      var fig = img.closest('figure'); if (fig) fig.hidden = true;
      var alt = document.getElementById(img.getAttribute('data-opcional')); if (alt) alt.hidden = false;
    };
    if (img.complete && img.naturalWidth === 0) esconder(); else img.addEventListener('error', esconder);
  });
  // Logo animada: inclina acompanhando o mouse e gira ao clicar
  var lv = document.querySelector('.logo-vivo');
  if (lv && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    lv.addEventListener('mousemove', function (ev) {
      var r = lv.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - .5, y = (ev.clientY - r.top) / r.height - .5;
      lv.style.setProperty('--ry', (x * 22).toFixed(1) + 'deg'); lv.style.setProperty('--rx', (-y * 22).toFixed(1) + 'deg');
    });
    lv.addEventListener('mouseleave', function () { lv.style.setProperty('--rx', '0deg'); lv.style.setProperty('--ry', '0deg'); });
    lv.addEventListener('click', function () { lv.classList.remove('girando'); void lv.offsetWidth; lv.classList.add('girando'); });
    lv.addEventListener('animationend', function (ev) { if (ev.animationName === 'logo-giro') lv.classList.remove('girando'); });
  }
})();
