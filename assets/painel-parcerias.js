// PRESERVE — Painel: aba "Parcerias" (analisar propostas de empresas)
(function () {
  var raiz = document.getElementById('aba-parcerias');
  if (!raiz) return;
  var api = null, aviso = null, LISTA = [];
  function $(s) { return raiz.querySelector(s); }
  function el(tag, attrs, filhos) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k]; if (v == null) return;
      if (k === 'texto') e.textContent = String(v);
      else if (k === 'classe') e.className = v;
      else if (k === 'valor') e.value = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    });
    (filhos || []).forEach(function (f) { if (f != null) e.appendChild(typeof f === 'string' ? document.createTextNode(f) : f); });
    return e;
  }
  function dig(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function tel(t) { t = dig(t); if (t.length > 11) t = t.slice(2); return t.length === 11 ? '(' + t.slice(0, 2) + ') ' + t.slice(2, 7) + '-' + t.slice(7) : t; }
  function cnpj(c) { c = dig(c); return c.length === 14 ? c.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : '—'; }
  function dh(v) { return v ? new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''; }
  function horas(v) { return Math.floor((Date.now() - new Date(v)) / 36e5); }
  var CL = { 'em análise': 'st-novo', 'aprovada': 'st-ativo', 'recusada': 'st-recusado', 'encerrada': 'st-inativo' };
  var MODELOS = {
    'aprovada': 'Proposta aprovada! Bem-vindo(a) como parceiro(a) da PRESERVE. Sua empresa já aparece no site, em Contato › Empresas parceiras.',
    'recusada': 'Agradecemos o interesse. No momento a proposta não foi aprovada.'
  };

  async function salvar(p, corpo, msg) {
    try { await api('parcerias?id=eq.' + encodeURIComponent(p.id), { metodo: 'PATCH', corpo: corpo, prefer: 'return=minimal' }); aviso(msg); await carregar(); }
    catch (e) { aviso(e.message, 'vermelho'); }
  }

  function desenhar() {
    var f = $('#f-par-status').value, wrap = $('#par-lista'); wrap.innerHTML = '';
    var cont = {}; LISTA.forEach(function (p) { cont[p.status] = (cont[p.status] || 0) + 1; });
    var res = $('#resumo-par'); res.innerHTML = '';
    ['em análise', 'aprovada', 'recusada', 'encerrada'].forEach(function (s) { if (cont[s]) res.appendChild(el('span', { classe: 'chip ' + CL[s], texto: s + ': ' + cont[s] })); });
    var lista = LISTA.filter(function (p) { return !f || p.status === f; });
    $('#par-vazio').hidden = lista.length > 0;
    lista.forEach(function (p) {
      var resp = el('textarea', { rows: '3', maxlength: '1000', placeholder: 'Resposta que a empresa vai ver ao consultar (opcional)', valor: p.resposta || '' });
      var atraso = p.status === 'em análise' ? horas(p.criado_em) : 0;
      var prazo = p.status === 'em análise' ? el('span', { classe: 'chip ' + (atraso >= 48 ? 'st-recusado' : atraso >= 36 ? 'st-inadimplente' : 'st-novo'), texto: atraso >= 48 ? '⚠ passou das 48 h' : 'há ' + atraso + ' h · prazo 48 h' }) : null;
      var acoes = [];
      if (p.status !== 'aprovada') acoes.push(el('button', { type: 'button', classe: 'btn btn-verde btn-pequeno', texto: 'Aprovar', onclick: function () {
        if (!resp.value.trim()) resp.value = MODELOS.aprovada;
        salvar(p, { status: 'aprovada', resposta: resp.value.trim() || null }, 'Parceria aprovada. A empresa já aparece em Contato.');
      } }));
      if (p.status === 'em análise') acoes.push(el('button', { type: 'button', classe: 'btn btn-contorno btn-pequeno', texto: 'Recusar', onclick: function () {
        if (!resp.value.trim()) resp.value = MODELOS.recusada;
        if (!confirm('Recusar a proposta de ' + p.empresa + '?\n\nResposta que a empresa verá:\n' + resp.value)) return;
        salvar(p, { status: 'recusada', resposta: resp.value.trim() || null }, 'Proposta recusada.');
      } }));
      if (p.status === 'aprovada') acoes.push(el('button', { type: 'button', classe: 'btn btn-contorno btn-pequeno', texto: 'Encerrar parceria', onclick: function () {
        if (!confirm('Encerrar a parceria com ' + p.empresa + '? Ela sai da página Contato.')) return;
        salvar(p, { status: 'encerrada', resposta: resp.value.trim() || null }, 'Parceria encerrada.');
      } }));
      if (p.status !== 'em análise') acoes.push(el('button', { type: 'button', classe: 'btn-det', texto: 'Voltar para análise', onclick: function () { salvar(p, { status: 'em análise' }, 'Voltou para análise.'); } }));
      acoes.push(el('button', { type: 'button', classe: 'btn-det', texto: 'Salvar só a resposta', onclick: function () { salvar(p, { resposta: resp.value.trim() || null }, 'Resposta salva.'); } }));
      acoes.push(el('a', { classe: 'btn-det', href: 'https://wa.me/' + dig(p.whatsapp) + '?text=' + encodeURIComponent('Olá, ' + String(p.responsavel).split(' ')[0] + '! Aqui é da PRESERVE, sobre a proposta de parceria ' + p.protocolo + '.'), target: '_blank', rel: 'noopener', texto: '📲 WhatsApp' }));

      wrap.appendChild(el('div', { classe: 'cartao cri-card' }, [
        el('div', { classe: 'cri-topo' }, [
          el('div', {}, [el('strong', { classe: 'cri-nome', texto: p.empresa }), el('div', { classe: 'contador', texto: p.protocolo + ' · enviada em ' + dh(p.criado_em) + (p.decidido_por ? ' · última decisão: ' + p.decidido_por + ' em ' + dh(p.decidido_em) : '') })]),
          el('div', { classe: 'ped-chips' }, [prazo, el('span', { classe: 'chip ' + (CL[p.status] || ''), texto: p.status })])
        ]),
        el('div', { classe: 'grade-det' }, [
          el('div', {}, [el('small', { texto: 'Segmento' }), el('span', { texto: p.segmento })]),
          el('div', {}, [el('small', { texto: 'CNPJ' }), el('span', { texto: cnpj(p.cnpj) })]),
          el('div', {}, [el('small', { texto: 'Responsável' }), el('span', { texto: p.responsavel })]),
          el('div', {}, [el('small', { texto: 'WhatsApp' }), el('span', { texto: tel(p.whatsapp) })]),
          el('div', {}, [el('small', { texto: 'E-mail' }), el('span', { texto: p.email || '—' })]),
          el('div', {}, [el('small', { texto: 'Cidade/UF' }), el('span', { texto: [p.cidade, p.uf].filter(Boolean).join('/') || '—' })]),
          el('div', {}, [el('small', { texto: 'Site / Instagram' }), el('span', { texto: p.site || '—' })])
        ]),
        el('div', { classe: 'par-texto' }, [el('small', { texto: 'Produtos / serviços' }), el('p', { texto: p.produto })]),
        el('div', { classe: 'par-texto' }, [el('small', { texto: 'Benefício para associados' }), el('p', { classe: 'par-beneficio', texto: '🎁 ' + p.beneficio })]),
        el('label', { classe: 'par-resp' }, [el('small', { texto: 'Resposta da diretoria (a empresa vê ao consultar com protocolo e código)' }), resp]),
        el('div', { classe: 'acoes' }, acoes)
      ]));
    });
    var n = cont['em análise'] || 0, b = document.querySelector('[data-aba=parcerias] .cri-n');
    if (b) { b.textContent = n; b.hidden = !n; }
  }

  async function carregar() { LISTA = await api('parcerias?select=*&order=criado_em.desc'); desenhar(); }
  $('#f-par-status').addEventListener('change', desenhar);
  window.PainelParcerias = { iniciar: function (a, b) { api = a; aviso = b; }, carregar: carregar };
})();
