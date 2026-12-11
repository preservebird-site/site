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
  // Cena das aves: voo suave (periquito e canário), pausa fora da tela, entrada suave
  var cena = document.getElementById('cena-aves');
  if (cena) {
    var mostrar = function () { cena.classList.add('pronta'); };
    var imgs = cena.querySelectorAll('img'), faltam = imgs.length;
    imgs.forEach(function (im) { if (im.complete) { if (--faltam === 0) mostrar(); } else im.addEventListener('load', function () { if (--faltam === 0) mostrar(); }); });
    setTimeout(mostrar, 2500);
    var semMov = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var visivel = true, rodando = false;
    var periq = cena.querySelector('.ave-periquito'), canar = cena.querySelector('.ave-canario');
    // caminho do periquito (em % da cena, a partir da posição original); laço fechado
    var P = [[0, 0], [7, -1], [15, 5], [24, 12], [32, 9], [38, 2], [37, -3], [31, -1], [24, 6], [15, 13], [7, 9], [2, 3]];
    function cr(p0, p1, p2, p3, t) {   // Catmull-Rom
      var t2 = t * t, t3 = t2 * t;
      return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
    }
    function ponto(u) {   // u em [0,1) ao longo do laço
      var n = P.length, x = u * n, i = Math.floor(x), t = x - i;
      var a = P[(i - 1 + n) % n], b = P[i % n], c = P[(i + 1) % n], d = P[(i + 2) % n];
      return [cr(a[0], b[0], c[0], d[0], t), cr(a[1], b[1], c[1], d[1], t)];
    }
    var VOO = 11, PAIRA = 3.2, CICLO = VOO + PAIRA;   // segundos
    var estP = { flip: 1 }, estC = { flip: 1 };
    var suave = function (x) { return x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
    function aplicar(el, est, x, y, vx, vy, flap, t) {
      var W = cena.clientWidth, H = cena.clientHeight;
      var alvo = Math.abs(vx) > 0.02 ? (vx > 0 ? 1 : -1) : est.flip > 0 ? 1 : -1;
      est.flip += (alvo - est.flip) * 0.12;                   // vira o corpo suavemente
      var incl = Math.max(-22, Math.min(22, Math.atan2(vy, Math.abs(vx) + 0.0001) * 180 / Math.PI * 0.55));
      el.style.transform = 'translate(' + (x * W / 100).toFixed(1) + 'px,' + (y * H / 100).toFixed(1) + 'px) rotate(' + (incl * (est.flip >= 0 ? 1 : -1)).toFixed(2) + 'deg) scaleX(' + est.flip.toFixed(3) + ')';
      var img = el.firstElementChild;
      if (img) img.style.transform = 'scaleY(' + flap.toFixed(3) + ')';
    }
    var t0 = null, ant = null;
    function quadro(ts) {
      if (!visivel) { rodando = false; return; }
      if (t0 === null) t0 = ts;
      var t = (ts - t0) / 1000;
      if (periq) {
        var c = t % CICLO, x, y, vx, vy, flap;
        if (c < VOO) {
          var u = suave(c / VOO), du = 0.004;
          var p = ponto(u), q = ponto(Math.min(u + du, 0.9999));
          x = p[0]; y = p[1]; vx = q[0] - p[0]; vy = q[1] - p[1];
          var subindo = vy < 0, rapido = Math.hypot(vx, vy) > 0.05;
          var amp = subindo ? 0.32 : rapido ? 0.12 : 0.24;    // sobe batendo forte, desce planando
          flap = 1 - amp * (0.5 + 0.5 * Math.sin(t * 2 * Math.PI * (subindo ? 11 : 7)));
        } else {                                              // paira perto de casa
          var h = (c - VOO);
          x = 0.6 * Math.sin(h * 2.1); y = 0.9 * Math.sin(h * 3.3); vx = Math.cos(h * 2.1) * 0.01; vy = 0;
          flap = 1 - 0.3 * (0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 12));
        }
        aplicar(periq, estP, x, y, vx, vy, flap, t);
      }
      if (canar) {
        var cx = 1.1 * Math.sin(t * 0.9) + 0.5 * Math.sin(t * 2.3), cy = 1.4 * Math.sin(t * 1.3) + 0.45 * Math.sin(t * 3.1);
        var cvx = 0.99 * Math.cos(t * 0.9) + 1.15 * Math.cos(t * 2.3), cvy = 1.82 * Math.cos(t * 1.3) + 1.4 * Math.cos(t * 3.1);
        aplicar(canar, estC, cx, cy, cvx * 0.004, cvy * 0.002, 1 - 0.26 * (0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 13)), t);
      }
      requestAnimationFrame(quadro);
    }
    function iniciar() { if (!rodando && !semMov) { rodando = true; t0 = t0 === null ? null : performance.now() - (ant || 0); requestAnimationFrame(quadro); } }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visivel = es[0].isIntersecting;
        cena.toggleAttribute('data-pausado', !visivel);
        if (visivel) iniciar(); else if (t0 !== null) ant = performance.now() - t0;
      }, { threshold: 0.05 }).observe(cena);
    } else iniciar();
    document.addEventListener('visibilitychange', function () { visivel = !document.hidden; if (visivel) iniciar(); });
  }
  // Vídeo das aves: só roda quando está na tela; parado para quem prefere menos movimento
  var vid = document.querySelector('.video-aves');
  if (vid) {
    var reduz = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduz) { vid.removeAttribute('autoplay'); vid.pause(); }
    else if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { var p = vid.play(); if (p && p.catch) p.catch(function () {}); } else vid.pause();
      }, { threshold: 0.1 }).observe(vid);
    }
  }
})();
