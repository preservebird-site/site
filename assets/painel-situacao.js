// PRESERVE — Painel: aba "Situação dos pedidos" (situação atual de cada pedido + histórico das mudanças)
(function () {
  var raiz = document.getElementById('aba-situacao');
  if (!raiz) return;
  var COR = { 'novo': 'azul', 'confirmado': 'roxo', 'aguardando pagamento': 'amarelo', 'pago': 'verde', 'enviado à FOB': 'ciano', 'recebido no clube': 'ciano', 'entregue': 'verde-escuro', 'cancelado': 'vermelho' };
  var D = null, C = null, FILTRO = '', ABERTO = {};

  function el(tag, attrs, filhos) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k]; if (v == null) return;
      if (k === 'texto') e.textContent = String(v);
      else if (k === 'classe') e.className = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    });
    (filhos || []).forEach(function (f) { if (f != null) e.appendChild(typeof f === 'string' ? document.createTextNode(f) : f); });
    return e;
  }
  function brl(v) { return v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function selo(st) { return el('span', { classe: 'sit-selo ' + (COR[st] || 'azul'), texto: st || '—' }); }
  function mesDe(p) { return String(p.criado_em || '').slice(0, 7); }
  function histDe(p) { return (D.hist || []).filter(function (h) { return h.pedido_id === p.id || h.protocolo === p.protocolo; }); }

  function filtrar() {
    var q = C.norm(document.getElementById('f-sit-busca').value), ms = document.getElementById('f-sit-mes').value;
    return D.pedidos.filter(function (p) {
      return (!FILTRO || p.status === FILTRO) && (!ms || mesDe(p) === ms) &&
        (!q || C.norm([p.protocolo, p.nome, p.cpf, C.cpfFmt(p.cpf), p.telefone].join(' ')).indexOf(q) > -1);
    });
  }

  function cartoes() {
    var alvo = document.getElementById('sit-resumo'); alvo.innerHTML = '';
    var cont = {}; D.pedidos.forEach(function (p) { cont[p.status] = (cont[p.status] || 0) + 1; });
    function bt(st, rot, n) {
      return el('button', { type: 'button', classe: 'sit-card ' + (st ? (COR[st] || 'azul') : 'todos') + (FILTRO === st ? ' ativo' : ''), 'aria-pressed': FILTRO === st ? 'true' : 'false',
        onclick: function () { FILTRO = st; desenhar(); } }, [el('strong', { texto: String(n) }), el('span', { texto: rot })]);
    }
    alvo.appendChild(bt('', 'Todos', D.pedidos.length));
    C.ST_PED.forEach(function (st) { alvo.appendChild(bt(st, st, cont[st] || 0)); });
  }

  function linhaTempo(p) {
    var h = histDe(p);
    var itens = [el('li', {}, [selo('novo'), el('span', { texto: ' Pedido recebido pelo site · ' + C.dataBR(p.criado_em) })])];
    h.forEach(function (x) {
      itens.push(el('li', {}, [selo(x.status_novo), el('span', { texto: ' ' + (x.status_antes ? 'de "' + x.status_antes + '" · ' : '') + C.dataBR(x.alterado_em) + (x.alterado_por ? ' · por ' + x.alterado_por : '') + (x.motivo ? ' · ' + x.motivo : '') })]));
    });
    if (D.hist === null) itens.push(el('li', { classe: 'sit-aviso' }, [el('span', { texto: 'O histórico das mudanças começa a ser guardado depois de rodar o 08-situacao-pedidos.sql no Supabase.' })]));
    else if (!h.length && p.status !== 'novo') itens.push(el('li', { classe: 'sit-aviso' }, [el('span', { texto: 'Situação alterada antes do histórico existir.' })]));
    return el('ol', { classe: 'sit-tempo' }, itens);
  }

  function desenhar() {
    cartoes();
    var sel = document.getElementById('f-sit-mes'), atual = sel.value, meses = {};
    D.pedidos.forEach(function (p) { meses[mesDe(p)] = 1; });
    sel.innerHTML = '<option value="">Todos os meses</option>';
    Object.keys(meses).sort().reverse().forEach(function (m) { var o = el('option', { value: m, texto: m.split('-').reverse().join('/') }); if (m === atual) o.selected = true; sel.appendChild(o); });
    var lista = filtrar(), corpo = document.querySelector('#tab-sit tbody'); corpo.innerHTML = '';
    document.getElementById('sit-vazio').hidden = lista.length > 0;
    var anil = 0, valor = 0;
    lista.forEach(function (p) {
      anil += p.total_anilhas || 0; if (p.status !== 'cancelado' && p.valor_total != null) valor += Number(p.valor_total);
      var h = histDe(p), ult = h.length ? h[h.length - 1] : null;
      var quando = p.status_em || (ult && ult.alterado_em);
      var det = el('tr', { classe: 'detalhe' + (ABERTO[p.protocolo] ? '' : ' fechado') }, [el('td', { colspan: '7' }, [linhaTempo(p)])]);
      det.hidden = !ABERTO[p.protocolo];
      var bt = el('button', { type: 'button', classe: 'btn-det', texto: ABERTO[p.protocolo] ? 'Fechar' : 'Histórico (' + (h.length + 1) + ')', onclick: function () {
        ABERTO[p.protocolo] = det.hidden; det.hidden = !det.hidden; bt.textContent = det.hidden ? 'Histórico (' + (h.length + 1) + ')' : 'Fechar';
      } });
      corpo.appendChild(el('tr', { 'data-status': p.status }, [
        el('td', {}, [el('button', { type: 'button', classe: 'sit-prot', title: 'Abrir o pedido', texto: '🚩 ' + p.protocolo, onclick: function () { C.abrirPedido(p.protocolo); } })]),
        el('td', {}, [el('strong', { texto: p.nome }), el('br'), el('small', { classe: 'contador', texto: (C.MOD[p.modalidade] || '') + ' · ' + (C.ENT[p.entrega] || '') })]),
        el('td', { classe: 'num', texto: C.dataBR(p.criado_em) }),
        el('td', { classe: 'num', texto: String(p.total_anilhas || 0) }),
        el('td', { classe: 'num', texto: brl(p.valor_total) }),
        el('td', {}, [selo(p.status), quando ? el('small', { classe: 'sit-quando', texto: C.dataBR(quando) + ((p.status_por || (ult && ult.alterado_por)) ? ' · ' + (p.status_por || ult.alterado_por) : '') }) : null]),
        el('td', { classe: 'td-acoes' }, [bt])
      ]));
      corpo.appendChild(det);
    });
    document.getElementById('sit-total').textContent = lista.length + ' pedido(s) · ' + anil + ' anilhas · ' + brl(valor) + ' (sem cancelados)';
  }

  document.getElementById('f-sit-busca').addEventListener('input', function () { if (D) desenhar(); });
  document.getElementById('f-sit-mes').addEventListener('input', function () { if (D) desenhar(); });
  document.getElementById('exp-sit').addEventListener('click', function () {
    if (!D) return;
    var hoje = new Date().toISOString().slice(0, 10);
    C.baixarCSV('situacao-pedidos-' + hoje + '.csv', ['Protocolo', 'Associado', 'CPF', 'Pedido em', 'Anilhas', 'Total (R$)', 'Situação', 'Situação salva em', 'Por', 'Histórico'],
      filtrar().map(function (p) {
        var h = histDe(p), ult = h[h.length - 1];
        return [p.protocolo, p.nome, C.cpfFmt(p.cpf), C.dataBR(p.criado_em), p.total_anilhas, p.valor_total == null ? '' : String(p.valor_total).replace('.', ','), p.status,
          C.dataBR(p.status_em || (ult && ult.alterado_em) || ''), p.status_por || (ult && ult.alterado_por) || '',
          h.map(function (x) { return C.dataBR(x.alterado_em) + ' ' + x.status_novo + (x.motivo ? ' (' + x.motivo + ')' : ''); }).join(' > ')];
      }));
  });

  window.PainelSituacao = { desenhar: function (dados, ctx) { D = dados; C = ctx; desenhar(); } };
})();
