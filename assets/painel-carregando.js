// PRESERVE — Painel da diretoria: tela de carregamento (6 s) depois do login.
// Três opções: 1 = Revoada (aves em órbita da logo), 2 = Anilha 3D, 3 = Ovo que eclode.
(function () {
  var OPCAO = 3;
  var DUR = 6000;
  var q = /[?&]carregando=([123])/.exec(location.search); if (q) OPCAO = +q[1];
  var AVES = [
    { id: 'arara', bate: 0.46, alt: 0.36, frente: { x: 64.5, y: 59.23, gira: [-27, 16], esc: [.94, 1] }, tras: { x: 51.37, y: 44.23, gira: [12, -46], esc: [1, .86] } },
    { id: 'calopsita', bate: 0.3, alt: 0.31, frente: { x: 49.43, y: 48.08, a: -42.1, amp: -0.62 }, tras: { x: 63.93, y: 35.38, a: -21.8, amp: -0.5 } },
    { id: 'periquito', bate: 0.24, alt: 0.27, frente: { x: 48.29, y: 51.28, a: -34.5, amp: -0.62 }, tras: { x: 66.21, y: 34.62, a: -14.0, amp: -0.5 } },
    { id: 'diamante', bate: 0.2, alt: 0.24, frente: { x: 49.66, y: 47.05, a: -33.5, amp: -0.62 }, tras: { x: 63.36, y: 33.97, a: -21.0, amp: -0.5 } },
    { id: 'agapornis', bate: 0.24, alt: 0.27, frente: { x: 49.09, y: 49.36, a: -32.7, amp: -0.62 }, tras: { x: 65.07, y: 34.36, a: -21.8, amp: -0.5 } },
    { id: 'conuro', bate: 0.28, alt: 0.31, frente: { x: 53.88, y: 46.15, a: -34.8, amp: -0.62 }, tras: { x: 67.58, y: 33.08, a: -17.9, amp: -0.5 } }
  ];
  function ave(id) { for (var i = 0; i < AVES.length; i++) if (AVES[i].id === id) return AVES[i]; return AVES[0]; }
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
  function aveEl(a, alt) {
    var w = document.createElement('div'); w.className = 'ca-ave';
    w.style.height = alt + 'px'; w.style.width = Math.round(alt * 438 / 390) + 'px';
    w.innerHTML = '<div class="ca-gira"><div class="ca-bob"><img class="tr-c-tras" src="img/aves-voo/' + a.id + '-tras.webp" alt=""><img class="tr-c-corpo" src="img/aves-voo/' + a.id + '-corpo.webp" alt=""><img class="tr-c-frente" src="img/aves-voo/' + a.id + '-frente.webp" alt=""></div></div>';
    var an = [bater(w.querySelector('.tr-c-frente'), a.frente, a.bate), bater(w.querySelector('.tr-c-tras'), a.tras, a.bate)];
    an.push(w.querySelector('.ca-bob').animate([{ transform: 'translateY(2%)' }, { transform: 'translateY(-3%)', offset: .45 }, { transform: 'translateY(2%)' }], { duration: a.bate * 1000, iterations: Infinity }));
    w._an = an; return w;
  }
  function el(h) { var d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; }
  var MSG = [[0, 'Conferindo seu acesso…'], [.22, 'Carregando cadastros de associados…'], [.45, 'Organizando pedidos de anilhas…'], [.68, 'Atualizando parcerias e criatórios…'], [.9, 'Tudo pronto!']];

  // ------------------------------------------------------------------ 1. REVOADA
  function revoada(palco) {
    palco.appendChild(el('<div class="ca-logo"><span class="ca-anel"></span><span class="ca-brilho"></span><img src="img/logo.png" alt="PRESERVE"></div>'));
    var ids = ['arara', 'calopsita', 'periquito', 'diamante', 'agapornis', 'conuro'], aves = [];
    ids.forEach(function (id, i) { var w = aveEl(ave(id), id === 'arara' ? 92 : id === 'diamante' ? 62 : 74); w.classList.add('ca-orbita'); palco.appendChild(w); aves.push({ w: w, f: i / ids.length * Math.PI * 2 }); });
    return function (t, ms) {
      var R = Math.min(innerWidth * .36, 330), r = R * .34, cy = -10;
      aves.forEach(function (o) {
        var th = o.f + ms / 1000 * 1.05, x = Math.cos(th) * R, y = Math.sin(th) * r + cy, frente = Math.sin(th) > 0;
        var esc = .72 + .38 * (Math.sin(th) + 1) / 2, dir = -Math.sin(th) >= 0 ? 1 : -1;   // velocidade em x = -sin
        o.w.style.transform = 'translate(-50%,-50%) translate(' + x.toFixed(1) + 'px,' + (y - Math.cos(th * 2) * 8).toFixed(1) + 'px) scale(' + esc.toFixed(3) + ')';
        o.w.firstChild.style.transform = 'scaleX(' + dir + ') rotate(' + (Math.cos(th) * -8).toFixed(1) + 'deg)';
        o.w.style.zIndex = frente ? 3 : 1; o.w.style.filter = frente ? '' : 'brightness(.75) blur(.4px)';
      });
    };
  }

  // ------------------------------------------------------------------ 2. ANILHA 3D
  function anilha(palco) {
    var txt = 'PRESERVE · GOIÁS · 2026 · DIRETORIA · FOB · PRESERVE · GOIÁS · 2026 · DIRETORIA · FOB · ';
    palco.appendChild(el('<div class="ca-anilha-cena"><div class="ca-anilha-rot"><svg viewBox="0 0 400 400" class="ca-anilha-svg" aria-hidden="true"><defs>' +
      '<linearGradient id="caMet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f7fb"/><stop offset=".25" stop-color="#aab4c2"/><stop offset=".5" stop-color="#eef2f7"/><stop offset=".75" stop-color="#8d98a8"/><stop offset="1" stop-color="#dfe5ec"/></linearGradient>' +
      '<linearGradient id="caArco" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e53935"/><stop offset=".2" stop-color="#f5a623"/><stop offset=".4" stop-color="#f4d03f"/><stop offset=".6" stop-color="#43a047"/><stop offset=".8" stop-color="#1e88e5"/><stop offset="1" stop-color="#8e24aa"/></linearGradient>' +
      '<path id="caTxt" d="M200 62 a138 138 0 1 1 -0.1 0"/></defs>' +
      '<circle cx="200" cy="200" r="150" fill="none" stroke="#5e6878" stroke-width="58"/>' +
      '<circle cx="200" cy="200" r="150" fill="none" stroke="url(#caMet)" stroke-width="52"/>' +
      '<circle cx="200" cy="200" r="174" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="2"/><circle cx="200" cy="200" r="126" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="2"/>' +
      '<text font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="19" letter-spacing="2" fill="#4a5566" opacity=".85"><textPath href="#caTxt">' + txt + '</textPath></text>' +
      '<circle class="ca-arco" cx="200" cy="200" r="150" fill="none" stroke="url(#caArco)" stroke-width="8" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 200 200)" opacity=".95"/>' +
      '<ellipse class="ca-reflexo" cx="200" cy="60" rx="60" ry="10" fill="#fff" opacity=".55"/>' +
      '</svg></div></div>'));
    var centro = el('<div class="ca-anilha-centro"><img src="img/logo-128.png" alt=""><strong class="ca-num">0%</strong></div>'); palco.appendChild(centro);
    for (var i = 0; i < 14; i++) { var b = el('<i class="ca-faisca"></i>'); b.style.left = (50 + (Math.random() - .5) * 70) + '%'; b.style.top = (50 + (Math.random() - .5) * 70) + '%'; b.style.animationDelay = (Math.random() * 2.4) + 's'; palco.appendChild(b); }
    var rot = palco.querySelector('.ca-anilha-rot'), arco = palco.querySelector('.ca-arco'), num = centro.querySelector('.ca-num'), ok = false;
    return function (t, ms) {
      rot.style.transform = 'rotateX(' + (62 - t * 40).toFixed(1) + 'deg) rotateZ(' + (ms / 1000 * 70).toFixed(1) + 'deg)';
      arco.setAttribute('stroke-dasharray', (t * 100).toFixed(1) + ' 100');
      if (!ok) num.textContent = Math.round(t * 100) + '%';
      if (t >= .97 && !ok) { ok = true; num.textContent = '✓'; centro.classList.add('feito'); }
    };
  }

  // ------------------------------------------------------------------ 3. OVO QUE ECLODE
  function ovo(palco) {
    var casca = 'M100 10 C150 10 190 90 190 160 C190 220 150 260 100 260 C50 260 10 220 10 160 C10 90 50 10 100 10 Z';
    var corte = 'M5 120 L30 132 L48 112 L70 136 L92 110 L112 138 L134 112 L156 134 L176 114 L196 128';
    palco.appendChild(el('<div class="ca-fundo-logo" aria-hidden="true"><span class="ca-fundo-anel"></span><img src="img/logo.png" alt=""></div>'));
    palco.appendChild(el('<div class="ca-ovo-cena"><div class="ca-ninho"></div><div class="ca-ovo"><svg viewBox="0 0 200 270" aria-hidden="true"><defs>' +
      '<radialGradient id="caOvo" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#fffdf6"/><stop offset=".55" stop-color="#f1e6cf"/><stop offset="1" stop-color="#cdb894"/></radialGradient>' +
      '<clipPath id="caCima"><path d="M0 0 L200 0 L200 128 L196 128 L176 114 L156 134 L134 112 L112 138 L92 110 L70 136 L48 112 L30 132 L5 120 L0 120 Z"/></clipPath>' +
      '<clipPath id="caBaixo"><path d="M0 120 L5 120 L30 132 L48 112 L70 136 L92 110 L112 138 L134 112 L156 134 L176 114 L196 128 L200 128 L200 270 L0 270 Z"/></clipPath></defs>' +
      '<g class="ca-ovo-baixo" clip-path="url(#caBaixo)"><path d="' + casca + '" fill="url(#caOvo)"/>' + pintas() + '</g>' +
      '<g class="ca-ovo-cima" clip-path="url(#caCima)"><path d="' + casca + '" fill="url(#caOvo)"/>' + pintas() + '</g>' +
      '<g class="ca-rachas" fill="none" stroke="#6b5a3e" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path class="r1" pathLength="1" d="M70 136 L80 150 L76 168 L88 182"/><path class="r2" pathLength="1" d="M134 112 L128 96 L138 82 L132 66"/><path class="r3" pathLength="1" d="' + corte + '"/></g>' +
      '</svg></div></div>'));
    function pintas() { var s = ''; [[60, 70, 5], [130, 60, 4], [150, 150, 6], [50, 190, 5], [110, 210, 4], [90, 120, 3], [160, 100, 3], [40, 130, 4]].forEach(function (p) { s += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="' + p[2] + '" ry="' + (p[2] * .7) + '" fill="#b89f78" opacity=".45"/>'; }); return s; }
    var cena = palco.querySelector('.ca-ovo-cena'), ovoEl = palco.querySelector('.ca-ovo'), cima = palco.querySelector('.ca-ovo-cima');
    var rs = [palco.querySelector('.r1'), palco.querySelector('.r2'), palco.querySelector('.r3')];
    rs.forEach(function (r) { r.style.strokeDasharray = '1'; r.style.strokeDashoffset = '1'; });
    var passaro = null, abriu = false;
    return function (t, ms) {
      var s = ms / 1000;
      // balança cada vez mais forte, em trancos
      var forca = s < 4.4 ? (Math.sin(s * 9) * Math.max(0, Math.sin(s * 2.1)) * (2 + s * 2.2)) : 0;
      ovoEl.style.transform = 'rotate(' + forca.toFixed(2) + 'deg)';
      [[1.1, 0], [2.3, 1], [3.4, 2]].forEach(function (k) { var p = Math.min(1, Math.max(0, (s - k[0]) / .35)); rs[k[1]].style.strokeDashoffset = (1 - p).toFixed(3); });
      if (s >= 4.4 && !abriu) {
        abriu = true; rs[2].style.opacity = 0; rs[1].style.opacity = 0;
        cima.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: 'translate(70px,-160px) rotate(55deg)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
        var ids = ['arara', 'calopsita', 'periquito', 'diamante', 'agapornis', 'conuro'], n = 0;
        try { n = (parseInt(localStorage.getItem('preserve_ca_ave') || '-1', 10) + 1) % ids.length; localStorage.setItem('preserve_ca_ave', String(n)); } catch (e) {}
        var qual = (/[?&]ave=([a-z]+)/.exec(location.search) || [])[1] || ids[n];
        passaro = aveEl(ave(qual), { arara: 150, calopsita: 135, periquito: 125, diamante: 105, agapornis: 120, conuro: 130 }[qual] || 125); passaro.classList.add('ca-nasce'); cena.appendChild(passaro);
        passaro.animate([{ transform: 'translate(-50%,-10%) scale(.25)', opacity: 0 }, { transform: 'translate(-50%,-80%) scale(.9)', opacity: 1, offset: .35 }, { transform: 'translate(-50%,-95%) scale(1)', offset: .6 }, { transform: 'translate(160%,-260%) scale(.8) rotate(-8deg)', opacity: 1 }], { duration: 1700, easing: 'ease-in-out', fill: 'forwards' });
        for (var i = 0; i < 8; i++) { var f = el('<i class="ca-pena"></i>'); cena.appendChild(f); f.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(' + ((Math.random() - .5) * 220) + 'px,' + (-60 - Math.random() * 120) + 'px) rotate(' + (Math.random() * 400) + 'deg)', opacity: 0 }], { duration: 1200 + Math.random() * 600, easing: 'cubic-bezier(.2,.8,.4,1)', fill: 'forwards' }); }
      }
    };
  }

  // ------------------------------------------------------------------ montagem
  function mostrar(nome, opcao, aoTerminar) {
    if (typeof opcao === 'function') { aoTerminar = opcao; opcao = null; }
    opcao = opcao || OPCAO;
    var reduz = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var tela = el('<div class="ca-tela ca-op' + opcao + '" role="status" aria-live="polite"><div class="ca-palco"></div>' +
      '<div class="ca-rodape"><strong class="ca-oi"></strong><span class="ca-msg"></span><div class="ca-barra"><i></i></div></div></div>');
    var primeiro = String(nome || '').trim().split(/\s+/)[0];
    tela.querySelector('.ca-oi').textContent = primeiro ? 'Bem-vindo, ' + primeiro + '!' : 'Bem-vindo ao painel!';
    document.body.appendChild(tela); document.documentElement.classList.add('ca-ativo');
    var palco = tela.querySelector('.ca-palco'), barra = tela.querySelector('.ca-barra i'), msg = tela.querySelector('.ca-msg');
    var passo = (opcao === 2 ? anilha : opcao === 3 ? ovo : revoada)(palco);
    var t0 = null, total = reduz ? 1500 : DUR, ult = -1;
    function quadro(agora) {
      if (t0 === null) t0 = agora;
      var ms = agora - t0, t = Math.min(1, ms / total), te = 1 - Math.pow(1 - t, 1.6);
      if (!reduz) passo(te, ms);
      barra.style.width = (te * 100).toFixed(1) + '%';
      var m = 0; MSG.forEach(function (x, i) { if (te >= x[0]) m = i; }); if (m !== ult) { ult = m; msg.textContent = MSG[m][1]; }
      if (t < 1) requestAnimationFrame(quadro);
      else {
        tela.classList.add('saindo');
        setTimeout(function () { tela.querySelectorAll('.ca-ave').forEach(function (w) { (w._an || []).forEach(function (a) { a.cancel(); }); }); tela.remove(); document.documentElement.classList.remove('ca-ativo'); if (aoTerminar) aoTerminar(); }, 600);
      }
    }
    requestAnimationFrame(quadro);
    return tela;
  }
  window.PainelCarregando = { mostrar: mostrar, opcao: function () { return OPCAO; } };
})();
