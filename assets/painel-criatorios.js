// PRESERVE — Painel: aba "Criatórios" (aprovar anúncios de criatórios dos associados)
(function () {
  var raiz = document.getElementById('aba-criatorios');
  if (!raiz) return;
  var api = null, aviso = null, LISTA = [], SOCIOS = null;
  function $(s) { return raiz.querySelector(s); }
  function el(tag, attrs, filhos) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (k === 'texto') e.textContent = v == null ? '' : String(v);
      else if (k === 'classe') e.className = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    });
    (filhos || []).forEach(function (f) { if (f != null) e.appendChild(typeof f === 'string' ? document.createTextNode(f) : f); });
    return e;
  }
  function dig(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function cpfFmt(c) { c = dig(c); return c.length === 11 ? c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : c; }
  function telFmt(t) { t = dig(t); if (t.length > 11) t = t.slice(2); return t.length === 11 ? '(' + t.slice(0, 2) + ') ' + t.slice(2, 7) + '-' + t.slice(7) : t; }
  function dataHora(v) { return v ? new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''; }
  var ROTULO = { aguardando: 'Aguardando', publicado: 'Publicado', recusado: 'Recusado', retirado: 'Retirado do site' };
  var CLASSE = { aguardando: 'st-novo', publicado: 'st-ativo', recusado: 'st-recusado', retirado: 'st-inativo' };

  function socioDe(cpf) {
    if (!SOCIOS) return undefined;
    var c = dig(cpf);
    for (var i = 0; i < SOCIOS.length; i++) if (dig(SOCIOS[i].cpf) === c) return SOCIOS[i];
    return null;
  }

  async function mudar(a, status) {
    var obs = null;
    if (status === 'recusado') { obs = prompt('Recusar o anúncio "' + a.nome_criatorio + '"?\n\nMotivo (opcional, fica só no painel):', ''); if (obs === null) return; }
    try {
      var corpo = { status: status }; if (obs !== null) corpo.observacao = obs.trim() || null;
      await api('criatorios_anuncios?id=eq.' + encodeURIComponent(a.id), { metodo: 'PATCH', corpo: corpo });
      aviso(status === 'publicado' ? 'Anúncio publicado. Já aparece na página Criatórios.' : 'Anúncio atualizado.');
      await carregar();
    } catch (e) { aviso(e.message, 'vermelho'); }
  }
  async function excluir(a) {
    if (!confirm('Excluir de vez o anúncio "' + a.nome_criatorio + '"? Não dá para desfazer.')) return;
    try { await api('criatorios_anuncios?id=eq.' + encodeURIComponent(a.id), { metodo: 'DELETE' }); aviso('Anúncio excluído.'); await carregar(); }
    catch (e) { aviso(e.message, 'vermelho'); }
  }

  function desenhar() {
    var f = $('#f-cri-status').value, wrap = $('#cri-lista'); wrap.innerHTML = '';
    var cont = {}; LISTA.forEach(function (a) { cont[a.status] = (cont[a.status] || 0) + 1; });
    var res = $('#resumo-cri'); res.innerHTML = '';
    ['aguardando', 'publicado', 'recusado', 'retirado'].forEach(function (s) { if (cont[s]) res.appendChild(el('span', { classe: 'chip ' + CLASSE[s], texto: ROTULO[s] + ': ' + cont[s] })); });
    var lista = LISTA.filter(function (a) { return !f || a.status === f; });
    $('#cri-vazio').hidden = lista.length > 0;
    $('#cri-aviso-socio').hidden = SOCIOS != null;
    lista.forEach(function (a) {
      var s = socioDe(a.cpf), conf;
      if (s === undefined) conf = el('span', { classe: 'contador', texto: 'Conecte a aba Sócios do Clube para conferir o sócio.' });
      else if (s === null) conf = el('span', { classe: 'chip st-recusado', texto: '⚠ CPF não encontrado no sistema do Clube' });
      else conf = el('span', { classe: 'chip ' + (s.situacao === 'Ativo' ? 'st-ativo' : 'st-inadimplente'), texto: '✓ Sócio ' + (s.nro_socio || '') + ' · ' + (s.nome_civil || '') + ' · ' + (s.situacao || '') });
      var acoes = [];
      if (a.status !== 'publicado') acoes.push(el('button', { type: 'button', classe: 'btn btn-verde btn-pequeno', texto: 'Publicar no site', onclick: function () { mudar(a, 'publicado'); } }));
      if (a.status === 'aguardando') acoes.push(el('button', { type: 'button', classe: 'btn btn-contorno btn-pequeno', texto: 'Recusar', onclick: function () { mudar(a, 'recusado'); } }));
      if (a.status === 'publicado') acoes.push(el('button', { type: 'button', classe: 'btn btn-contorno btn-pequeno', texto: 'Tirar do site', onclick: function () { mudar(a, 'retirado'); } }));
      acoes.push(el('button', { type: 'button', classe: 'btn-det remover', texto: 'Excluir', onclick: function () { excluir(a); } }));
      var ig = a.instagram ? el('a', { href: 'https://www.instagram.com/' + a.instagram + '/', target: '_blank', rel: 'noopener', texto: '@' + a.instagram }) : el('span', { texto: '—' });
      wrap.appendChild(el('div', { classe: 'cartao cri-card' }, [
        el('div', { classe: 'cri-topo' }, [
          el('div', {}, [el('strong', { classe: 'cri-nome', texto: a.nome_criatorio }), el('div', { classe: 'contador', texto: 'Enviado em ' + dataHora(a.criado_em) + (a.decidido_por ? ' · última decisão: ' + a.decidido_por : '') })]),
          el('span', { classe: 'chip ' + CLASSE[a.status], texto: ROTULO[a.status] || a.status })
        ]),
        el('div', { classe: 'grade-det' }, [
          el('div', {}, [el('small', { texto: 'Criador' }), el('span', { texto: a.criador })]),
          el('div', {}, [el('small', { texto: 'Nº IR informado' }), el('span', { texto: a.ir || '—' })]),
          el('div', {}, [el('small', { texto: 'Cidade/UF' }), el('span', { texto: [a.cidade, a.uf].filter(Boolean).join('/') || '—' })]),
          el('div', {}, [el('small', { texto: 'WhatsApp' }), el('a', { href: 'https://wa.me/' + dig(a.whatsapp), target: '_blank', rel: 'noopener', texto: telFmt(a.whatsapp) })]),
          el('div', {}, [el('small', { texto: 'Instagram' }), ig]),
          el('div', {}, [el('small', { texto: 'CPF (não aparece no site)' }), el('span', { texto: cpfFmt(a.cpf) })]),
          el('div', {}, [el('small', { texto: 'E-mail (não aparece no site)' }), el('span', { texto: a.email || '—' })]),
          el('div', {}, [el('small', { texto: 'Espécies' }), el('span', { texto: (a.especies || []).join(', ') })])
        ]),
        el('div', { classe: 'cri-conf' }, [conf]),
        a.observacao ? el('p', { classe: 'contador', texto: 'Motivo/observação: ' + a.observacao }) : null,
        el('div', { classe: 'acoes' }, acoes)
      ]));
    });
  }

  async function carregar() {
    LISTA = await api('criatorios_anuncios?select=*&order=criado_em.desc');
    SOCIOS = window.SociosClube ? await window.SociosClube.obterSocios() : null;
    desenhar();
    var n = LISTA.filter(function (a) { return a.status === 'aguardando'; }).length;
    var b = document.querySelector('[data-aba=criatorios] .cri-n'); if (b) { b.textContent = n; b.hidden = !n; }
  }
  $('#f-cri-status').addEventListener('change', desenhar);

  window.PainelCriatorios = {
    iniciar: function (fnApi, fnAviso) { api = fnApi; aviso = fnAviso; },
    carregar: carregar
  };
})();
