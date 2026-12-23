// PRESERVE — Transição entre páginas: uma ave atravessa a tela voando, batendo as asas.
// As aves são fotos separadas em 3 camadas (asa de trás, corpo, asa da frente); cada asa gira no ombro.
// A direção alterna sempre: esquerda→direita, direita→esquerda, ...
(function () {
  var K_AVE = 'preserve_tr_ave';
  var ss = { get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  var reduz = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pag = document.body ? document.body.getAttribute('data-pagina') : '';
  if (reduz || pag === 'admin' || !Element.prototype.animate) return;

  // x/y = ponto do ombro (% da imagem), a = ângulo do eixo da asa, amp = até onde a asa desce (espelhada abaixo do eixo)
  var AVES = [
    { id: 'arara', bate: 0.46, alt: 0.36, frente: { x: 64.5, y: 59.23, gira: [-27, 16], esc: [.94, 1] }, tras: { x: 51.37, y: 44.23, gira: [12, -46], esc: [1, .86] } },
    { id: 'calopsita', bate: 0.3, alt: 0.31, frente: { x: 49.43, y: 48.08, a: -42.1, amp: -0.62 }, tras: { x: 63.93, y: 35.38, a: -21.8, amp: -0.5 } },
    { id: 'periquito', bate: 0.24, alt: 0.27, frente: { x: 48.29, y: 51.28, a: -34.5, amp: -0.62 }, tras: { x: 66.21, y: 34.62, a: -14.0, amp: -0.5 } },
    { id: 'diamante', bate: 0.2, alt: 0.24, frente: { x: 49.66, y: 47.05, a: -33.5, amp: -0.62 }, tras: { x: 63.36, y: 33.97, a: -21.0, amp: -0.5 } },
    { id: 'agapornis', bate: 0.24, alt: 0.27, frente: { x: 49.09, y: 49.36, a: -32.7, amp: -0.62 }, tras: { x: 65.07, y: 34.36, a: -21.8, amp: -0.5 } },
    { id: 'conuro', bate: 0.28, alt: 0.31, frente: { x: 53.88, y: 46.15, a: -34.8, amp: -0.62 }, tras: { x: 67.58, y: 33.08, a: -17.9, amp: -0.5 } }
  ];
  var PROP = 438 / 390;
  var BASE = (function () { var s = document.querySelector('script[src*="transicao.js"]'); return s ? s.getAttribute('src').replace(/assets\/transicao\.js.*$/, '') : ''; })();
  function src(a, c) { return BASE + 'img/aves-voo/' + a.id + '-' + c + '.webp'; }
  function precarregar(a) { ['tras', 'corpo', 'frente'].forEach(function (c) { var i = new Image(); i.src = src(a, c); }); }

  function proxima() {
    var i = (parseInt(ss.get(K_AVE) || '-1', 10) + 1) % (AVES.length * 2);
    ss.set(K_AVE, String(i));
    return { ave: AVES[i % AVES.length], dir: i % 2 === 0 ? 1 : -1 };
  }
  function trajeto(dir, larg) {
    var W = innerWidth, H = innerHeight, k = [], n = 30, y0 = Math.min(H * .26, 230);
    for (var s = 0; s <= n; s++) {
      var t = s / n;
      var x = dir > 0 ? -larg - 30 + (W + larg + 60) * t : W + 30 - (W + larg + 60) * t;
      var y = y0 + Math.sin(t * Math.PI) * -60 + Math.sin(t * Math.PI * 2.5) * 14;
      var inc = (Math.cos(t * Math.PI) * 5 + Math.cos(t * Math.PI * 2.5) * 3) * dir;
      k.push({ transform: 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + inc.toFixed(1) + 'deg)', offset: t });
    }
    return k;
  }
  // batida de asa: desce rápido (força) e sobe mais devagar
  function bater(el, e, dur, atraso) {
    el.style.transformOrigin = e.x + '% ' + e.y + '%';
    function T(s) { return 'rotate(' + e.a + 'deg) scaleY(' + s + ') rotate(' + (-e.a) + 'deg)'; }
    if (e.gira) {   // vista de frente (arara): as duas asas giram no ombro, sobem e descem juntas
      var G = function (g, k) { return 'rotate(' + g + 'deg) scale(' + k + ')'; }, m = (e.gira[0] + e.gira[1]) / 2;
      return el.animate([
        { transform: G(e.gira[0], e.esc[0]), offset: 0, easing: 'cubic-bezier(.5,0,.8,.55)' },
        { transform: G(e.gira[1], e.esc[1]), offset: .45, easing: 'cubic-bezier(.3,.4,.5,1)' },
        { transform: G(m, (e.esc[0] + e.esc[1]) / 2), offset: .72, easing: 'ease-out' },
        { transform: G(e.gira[0], e.esc[0]), offset: 1 }
      ], { duration: dur * 1000, delay: atraso || 0, iterations: Infinity });
    }
    return el.animate([
      { transform: T(1), offset: 0, easing: 'cubic-bezier(.5,0,.8,.55)' },
      { transform: T(e.amp), offset: .42, easing: 'cubic-bezier(.3,.4,.5,1)' },
      { transform: T(.3), offset: .72, easing: 'ease-out' },
      { transform: T(1), offset: 1 }
    ], { duration: dur * 1000, delay: atraso || 0, iterations: Infinity });
  }

  function voar() {
    var r = proxima(), a = r.ave, dir = r.dir;
    var alt = Math.round(Math.max(130, Math.min(320, innerHeight * a.alt * (innerWidth < 700 ? .8 : 1)))), larg = Math.round(alt * PROP);
    var w = document.createElement('div'); w.className = 'tr-ave tr-voo';
    w.style.width = larg + 'px'; w.style.height = alt + 'px';
    w.innerHTML = '<div class="tr-gira" style="transform:scaleX(' + dir + ')"><div class="tr-bob">' +
      '<img class="tr-c-tras" src="' + src(a, 'tras') + '" alt=""><img class="tr-c-corpo" src="' + src(a, 'corpo') + '" alt=""><img class="tr-c-frente" src="' + src(a, 'frente') + '" alt="">' +
      '</div></div>';
    var imgs = w.querySelectorAll('img'), falta = imgs.length, foi = false;
    function pronto() {
      if (foi) return; foi = true;
      document.body.appendChild(w);
      var an = [bater(w.querySelector('.tr-c-frente'), a.frente, a.bate), bater(w.querySelector('.tr-c-tras'), a.tras, a.bate, a.bate * 30)];
      an.push(w.querySelector('.tr-bob').animate([{ transform: 'translateY(2%)' }, { transform: 'translateY(-3%)', offset: .45 }, { transform: 'translateY(2%)' }], { duration: a.bate * 1000, iterations: Infinity }));
      var voo = w.animate(trajeto(dir, larg), { duration: 4200, easing: 'cubic-bezier(.35,.0,.65,1)', fill: 'both' });
      voo.onfinish = function () { an.forEach(function (x) { x.cancel(); }); w.remove(); };
    }
    Array.prototype.forEach.call(imgs, function (im) { if (im.complete) falta--; else im.onload = im.onerror = function () { if (--falta <= 0) pronto(); }; });
    if (falta <= 0) pronto();
    setTimeout(pronto, 1200);   // se alguma imagem demorar, voa assim mesmo
    var m = document.querySelector('main') || document.body;
    m.animate([{ opacity: .35, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 650, easing: 'ease-out' });
  }

  function iniciar() {
    var ref = document.referrer, interna = ss.get('preserve_tr_vem') === '1';
    try { sessionStorage.removeItem('preserve_tr_vem'); } catch (e) {}
    try { if (!interna) interna = !!ref && new URL(ref).origin === location.origin && new URL(ref).pathname !== location.pathname; } catch (e) {}
    // marca a navegação ao clicar em qualquer link do próprio site (menu, submenu, botões, rodapé)
    document.addEventListener('click', function (ev) {
      var a = ev.target.closest && ev.target.closest('a[href]'); if (!a || ev.defaultPrevented || ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      if (a.target && a.target !== '_self') return;
      var u; try { u = new URL(a.href, location.href); } catch (e) { return; }
      if (u.origin !== location.origin || !/(\.html?$|\/$)/.test(u.pathname) || /admin\.html$/.test(u.pathname)) return;
      if (u.pathname === location.pathname && u.hash) return;
      ss.set('preserve_tr_vem', '1');
    }, true);
    if (interna) setTimeout(voar, 80);
    var i = parseInt(ss.get(K_AVE) || '-1', 10) + (interna ? 2 : 1);
    precarregar(AVES[((i % AVES.length) + AVES.length) % AVES.length]);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  window.PreserveTransicao = { voar: voar, AVES: AVES, bater: bater, src: src };
})();
