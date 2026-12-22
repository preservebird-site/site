// PRESERVE — Painel: pedidos de anilhas em cartões (itens, valores, frete, desconto, total e status)
(function () {
  var raiz = document.getElementById('aba-pedidos');
  if (!raiz) return;
  var PRECOS = JSON.parse(raiz.getAttribute('data-precos') || '[]');     // [{bitolas:[2,2.2...], mes:[12 valores]}]
  var FRETE_FOB = Number(raiz.getAttribute('data-frete-fob') || '74.90');
  var PIX = raiz.getAttribute('data-pix') || '';
  var ETAPAS = ['novo', 'confirmado', 'aguardando pagamento', 'pago', 'enviado à FOB', 'recebido no clube', 'entregue'];
  var ROT_ETAPA = { 'novo': 'Recebido', 'confirmado': 'Confirmado', 'aguardando pagamento': 'Aguard. pagamento', 'pago': 'Pago', 'enviado à FOB': 'Na FOB', 'recebido no clube': 'No clube', 'entregue': 'Entregue' };
  var MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

  function el(tag, attrs, filhos) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v == null) return;
      if (k === 'texto') e.textContent = String(v);
      else if (k === 'classe') e.className = v;
      else if (k === 'valor') e.value = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    });
    (filhos || []).forEach(function (f) { if (f != null) e.appendChild(typeof f === 'string' ? document.createTextNode(f) : f); });
    return e;
  }
  function brl(v) { return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function num(s) { s = String(s == null ? '' : s).replace(/[^\d,.\-]/g, ''); if (s.indexOf(',') > -1) s = s.replace(/\./g, '').replace(',', '.'); var n = parseFloat(s); return isNaN(n) ? null : Math.round(n * 100) / 100; }
  function fmtNum(v) { return v == null || v === '' ? '' : Number(v).toFixed(2).replace('.', ','); }
  function bitolaTxt(b) { return Number(b).toFixed(2).replace('.', ','); }
  function mesIndice(p) { var d = new Date(p.criado_em || Date.now()); return isNaN(d) ? new Date().getMonth() : d.getMonth(); }
  function precoTabela(item, p) {
    if (item.tipo !== 'aluminio') return null;
    var b = Number(item.bitola);
    for (var i = 0; i < PRECOS.length; i++) if (PRECOS[i].bitolas.some(function (x) { return Math.abs(x - b) < 0.001; })) return PRECOS[i].mes[mesIndice(p)];
    return null;
  }
  function unitario(item, p) { return item.valor_unitario != null ? Number(item.valor_unitario) : precoTabela(item, p); }

  // ---------------------------------------------------------------- situação: escolher e salvar
  var ST_LISTA = ['novo', 'confirmado', 'aguardando pagamento', 'pago', 'enviado à FOB', 'recebido no clube', 'entregue', 'cancelado'];
  function stClasse(v) { return 'st-' + String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '-'); }
  function dataHora(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function seletorStatus(p, ctx, aoSalvar) {
    var sel = el('select', { classe: 'sel-status ' + stClasse(p.status), 'aria-label': 'Situação do pedido' });
    ST_LISTA.forEach(function (o) { var op = el('option', { value: o, texto: o }); if (o === p.status) op.selected = true; sel.appendChild(op); });
    var bt = el('button', { type: 'button', classe: 'btn btn-primario btn-pequeno ped-st-salvar', texto: 'Salvar situação', disabled: '' });
    var info = el('small', { classe: 'ped-st-info', texto: p.status_em ? '✓ Salva em ' + dataHora(p.status_em) + (p.status_por ? ' por ' + p.status_por : '') : '' });
    sel.addEventListener('change', function () {
      var mudou = sel.value !== p.status;
      sel.className = 'sel-status ' + stClasse(sel.value);
      bt.disabled = !mudou; bt.classList.toggle('pendente', mudou);
      info.textContent = mudou ? 'Alterado de "' + p.status + '" — clique em Salvar situação' : (p.status_em ? '✓ Salva em ' + dataHora(p.status_em) + (p.status_por ? ' por ' + p.status_por : '') : '');
    });
    bt.addEventListener('click', async function () {
      var v = sel.value; if (v === p.status) return;
      if (v === 'cancelado' && !confirm('Cancelar o pedido ' + p.protocolo + ' de ' + p.nome + '?\nEle deixa de contar no total por bitola e no frete do mês.')) return;
      bt.disabled = true; bt.textContent = 'Salvando…'; sel.disabled = true;
      try {
        await ctx.salvarPedido(p, { status: v });
        var antes = p.status; p.status = v; p.status_em = new Date().toISOString(); p.status_por = ctx.quem ? ctx.quem() : p.status_por;
        if (ctx.registrarHist) ctx.registrarHist(p, antes, v);
        ctx.aviso('Situação do pedido ' + p.protocolo + ' salva: "' + v + '".');
        ctx.redesenhar(); if (p._atualizarLinha) p._atualizarLinha();
        aoSalvar();
      } catch (err) { bt.disabled = false; bt.textContent = 'Salvar situação'; sel.disabled = false; ctx.aviso('Não foi possível salvar: ' + err.message, 'vermelho'); }
    });
    if (p.status === 'cancelado') return travado(p, ctx, aoSalvar);
    return el('div', { classe: 'ped-st-box' }, [el('div', { classe: 'ped-st-linha' }, [sel, bt]), info]);
  }

  // pedido cancelado: situação travada; só reabre com motivo + senha de quem está logado
  function travado(p, ctx, aoSalvar) {
    var sel = el('select', { classe: 'sel-status st-cancelado', 'aria-label': 'Situação do pedido', disabled: '' }, [el('option', { texto: 'cancelado' })]);
    var info = el('small', { classe: 'ped-st-info', texto: '🔒 Cancelado' + (p.status_em ? ' em ' + dataHora(p.status_em) + (p.status_por ? ' por ' + p.status_por : '') : '') + ' — travado' });
    var form = el('form', { classe: 'ped-reabrir', hidden: '' });
    var novo = el('select', { 'aria-label': 'Nova situação' });
    ST_LISTA.filter(function (o) { return o !== 'cancelado'; }).forEach(function (o) { novo.appendChild(el('option', { value: o, texto: o })); });
    var motivo = el('input', { type: 'text', maxlength: '300', placeholder: 'Motivo (ex.: associado desistiu do cancelamento)', required: '' });
    var senha = el('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Sua senha do painel', required: '' });
    var erro = el('small', { classe: 'ped-reabrir-erro', hidden: '' });
    var ok = el('button', { type: 'submit', classe: 'btn btn-primario btn-pequeno', texto: 'Confirmar e reabrir' });
    var bt = el('button', { type: 'button', classe: 'btn btn-contorno btn-pequeno ped-bt-reabrir', texto: '🔒 Reabrir pedido', onclick: function () {
      form.hidden = !form.hidden; bt.textContent = form.hidden ? '🔒 Reabrir pedido' : 'Voltar'; if (!form.hidden) motivo.focus();
    } });
    [el('strong', { texto: 'Reabrir pedido cancelado' }),
     el('label', {}, ['Nova situação', novo]), el('label', {}, ['Motivo', motivo]), el('label', {}, ['Confirme com sua senha', senha]),
     erro, ok].forEach(function (x) { form.appendChild(x); });
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault(); erro.hidden = true;
      if (motivo.value.trim().length < 5) { erro.textContent = 'Informe o motivo da reabertura.'; erro.hidden = false; return; }
      ok.disabled = true; ok.textContent = 'Conferindo…';
      try {
        await ctx.reabrir(p, novo.value, motivo.value.trim(), senha.value);
        senha.value = '';
        var antes = p.status; p.status = novo.value; p.status_em = new Date().toISOString(); p.status_por = ctx.quem ? ctx.quem() : p.status_por;
        if (ctx.registrarHist) ctx.registrarHist(p, antes, p.status, 'Reaberto: ' + motivo.value.trim());
        ctx.aviso('Pedido ' + p.protocolo + ' reaberto como "' + p.status + '".');
        ctx.redesenhar(); if (p._atualizarLinha) p._atualizarLinha();
        aoSalvar();
      } catch (err) { senha.value = ''; erro.textContent = err.message; erro.hidden = false; ok.disabled = false; ok.textContent = 'Confirmar e reabrir'; }
    });
    return el('div', { classe: 'ped-st-box' }, [el('div', { classe: 'ped-st-linha' }, [sel, bt]), info, form]);
  }

  // ---------------------------------------------------------------- cartão do pedido
  function cartao(p, ctx) {
    var itens = p._itens || [];
    var s = ctx.socio(p);
    var cancelado = p.status === 'cancelado';
    var card = el('article', { classe: 'ped-card' + (cancelado ? ' ped-cancelado' : ''), 'data-status': p.status });

    // ---- cabeçalho
    var socioChip;
    if (s === undefined) socioChip = el('span', { classe: 'ped-chip cinza', title: 'Conecte a aba Sócios do Clube para conferir', texto: 'Sócio: conectar Clube' });
    else if (s === null) socioChip = el('span', { classe: 'ped-chip vermelho', texto: '⚠ CPF não encontrado no Clube' });
    else socioChip = el('span', { classe: 'ped-chip ' + (s.situacao === 'Ativo' ? 'verde' : 'amarelo'), texto: (s.nro_socio || 'Sócio') + ' · ' + (s.situacao || '') });
    var dt = new Date(p.criado_em);
    var quando = isNaN(dt) ? '' : dt.toLocaleDateString('pt-BR') + ' às ' + dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    card.appendChild(el('header', { classe: 'ped-topo' }, [
      el('div', { classe: 'ped-id' }, [
        el('span', { classe: 'ped-protocolo', texto: p.protocolo }),
        el('span', { classe: 'ped-quando', texto: quando + ' · anilhas ' + (p.ano || '') + ' · preço de ' + MESES[mesIndice(p)] })
      ]),
      el('div', { classe: 'ped-quem' }, [
        el('strong', { classe: 'ped-nome', texto: p.nome }),
        el('div', { classe: 'ped-chips' }, [
          socioChip,
          el('span', { classe: 'ped-chip mod-' + p.modalidade, texto: ctx.MOD[p.modalidade] || p.modalidade }),
          el('span', { classe: 'ped-chip cinza', texto: (p.entrega === 'retirada' ? '🏠 ' : '📦 ') + (ctx.ENT[p.entrega] || p.entrega) })
        ])
      ]),
      el('div', { classe: 'ped-status' }, [
        el('label', { classe: 'ped-rot', texto: 'Situação do pedido' }),
        seletorStatus(p, ctx, function () { var novo = cartao(p, ctx); card.replaceWith(novo); })
      ])
    ]));

    // ---- linha do tempo
    if (!cancelado) {
      var atual = ETAPAS.indexOf(p.status);
      card.appendChild(el('ol', { classe: 'ped-etapas' }, ETAPAS.map(function (e, i) {
        return el('li', { classe: i < atual ? 'feita' : (i === atual ? 'atual' : '') }, [el('span', { classe: 'bola', texto: i < atual ? '✓' : String(i + 1) }), el('span', { classe: 'rot', texto: ROT_ETAPA[e] })]);
      })));
    } else card.appendChild(el('p', { classe: 'ped-cancel-aviso', texto: 'Pedido cancelado — não entra no total por bitola nem no frete do mês.' }));

    // ---- itens
    var corpoItens = el('tbody');
    var entradas = [];
    itens.forEach(function (it) {
      var sug = precoTabela(it, p);
      var inp = el('input', { classe: 'ped-unit', inputmode: 'decimal', valor: fmtNum(unitario(it, p)), placeholder: sug == null ? 'informar' : fmtNum(sug), 'aria-label': 'Valor unitário' });
      var sub = el('td', { classe: 'num ped-sub' });
      entradas.push({ it: it, inp: inp, sub: sub });
      corpoItens.appendChild(el('tr', {}, [
        el('td', {}, [el('strong', { texto: it.especie })]),
        el('td', { texto: it.tipo === 'aco' ? 'Aço' : 'Alumínio' }),
        el('td', { classe: 'num', texto: bitolaTxt(it.bitola) + ' mm' }),
        el('td', { classe: 'num', texto: String(it.quantidade) }),
        el('td', { classe: 'num' }, [el('span', { classe: 'ped-rs', texto: 'R$' }), inp, sug == null && it.valor_unitario == null ? el('small', { classe: 'ped-dica', texto: it.tipo === 'aco' ? 'aço: informar' : 'fora da tabela' }) : null]),
        sub
      ]));
    });
    var totalAnilhas = itens.reduce(function (a, it) { return a + it.quantidade; }, 0);

    // ---- valores
    var inDesc = el('input', { classe: 'ped-val', inputmode: 'decimal', valor: fmtNum(p.desconto), placeholder: '0,00' });
    var inFrete = el('input', { classe: 'ped-val', inputmode: 'decimal', valor: fmtNum(p.frete), placeholder: '0,00' });
    var vAnilhas = el('strong'), vTotal = el('strong', { classe: 'ped-total-v' }), aviso = el('small', { classe: 'ped-dica' });
    function calcular() {
      var soma = 0, faltando = 0;
      entradas.forEach(function (e) {
        var u = num(e.inp.value); if (u == null) u = num(e.inp.placeholder);
        if (u == null) { faltando++; e.sub.textContent = '—'; return; }
        var v = Math.round(u * e.it.quantidade * 100) / 100; soma += v; e.sub.textContent = brl(v);
      });
      var total = Math.max(0, soma - (num(inDesc.value) || 0) + (num(inFrete.value) || 0));
      vAnilhas.textContent = brl(soma); vTotal.textContent = brl(total);
      aviso.textContent = faltando ? '⚠ ' + faltando + ' item(ns) sem valor unitário' : '';
      return { soma: Math.round(soma * 100) / 100, total: Math.round(total * 100) / 100, faltando: faltando };
    }
    [inDesc, inFrete].concat(entradas.map(function (e) { return e.inp; })).forEach(function (i) { i.addEventListener('input', function () { calcular(); btSalvar.disabled = false; btSalvar.textContent = 'Salvar valores'; }); });

    var acoesDesc = [];
    if (p.modalidade === 'bronze') acoesDesc.push(el('button', { type: 'button', classe: 'ped-mini', texto: 'Desconto Bronze', title: '10 anilhas grátis até 4,0 mm ou 5 grátis a partir de 4,2 mm (1º pedido)', onclick: function () {
      var peq = entradas.filter(function (e) { return Number(e.it.bitola) <= 4.0; }), grd = entradas.filter(function (e) { return Number(e.it.bitola) >= 4.2; });
      var alvo = peq.length ? { lista: peq, n: 10 } : { lista: grd, n: 5 };
      if (!alvo.lista.length) return;
      var e0 = alvo.lista.sort(function (a, b) { return (num(b.inp.value) || num(b.inp.placeholder) || 0) - (num(a.inp.value) || num(a.inp.placeholder) || 0); })[0];
      var u = num(e0.inp.value) || num(e0.inp.placeholder) || 0;
      inDesc.value = fmtNum(Math.min(alvo.n, e0.it.quantidade) * u); inDesc.dispatchEvent(new Event('input'));
    } }));
    var nMes = ctx.associadosNoMes(p);
    var acoesFrete = [el('button', { type: 'button', classe: 'ped-mini', texto: 'Frete FOB do mês', title: 'R$ ' + fmtNum(FRETE_FOB) + ' dividido entre os ' + nMes + ' associado(s) com pedido neste mês', onclick: function () {
      inFrete.value = fmtNum(Math.round(FRETE_FOB / Math.max(1, ctx.associadosNoMes(p)) * 100) / 100); inFrete.dispatchEvent(new Event('input'));
    } })];

    var btSalvar = el('button', { type: 'button', classe: 'btn btn-primario btn-pequeno', texto: 'Salvar valores', onclick: async function () {
      var r = calcular();
      btSalvar.disabled = true; btSalvar.textContent = 'Salvando…';
      try {
        for (var i = 0; i < entradas.length; i++) {
          var e = entradas[i], u = num(e.inp.value);
          if (u !== (e.it.valor_unitario == null ? null : Number(e.it.valor_unitario))) {
            await ctx.api('pedidos_anilhas_itens?id=eq.' + encodeURIComponent(e.it.id), { metodo: 'PATCH', corpo: { valor_unitario: u }, prefer: 'return=minimal' });
            e.it.valor_unitario = u;
          }
        }
        var corpo = { desconto: num(inDesc.value), frete: num(inFrete.value), valor_total: r.faltando ? null : r.total };
        await ctx.salvarPedido(p, corpo);
        Object.assign(p, corpo); if (p._atualizarLinha) p._atualizarLinha();
        btSalvar.textContent = '✓ Salvo';
        ctx.aviso('Valores do pedido ' + p.protocolo + ' salvos.' + (r.faltando ? ' Falta o valor de algum item, por isso o total ainda não foi gravado.' : ''));
      } catch (err) { btSalvar.disabled = false; btSalvar.textContent = 'Salvar valores'; ctx.aviso(err.message, 'vermelho'); }
    } });
    btSalvar.disabled = true; btSalvar.textContent = p.valor_total != null ? '✓ Salvo' : 'Salvar valores';
    if (p.valor_total == null) btSalvar.disabled = false;

    function mensagemZap() {
      var r = calcular();
      var linhas = itens.map(function (it, i) { var u = num(entradas[i].inp.value) || num(entradas[i].inp.placeholder); return '• ' + it.quantidade + '× ' + it.especie + ' – ' + bitolaTxt(it.bitola) + ' mm ' + (it.tipo === 'aco' ? 'aço' : 'alumínio') + (u ? ' (R$ ' + fmtNum(u) + ' cada)' : ''); });
      var t = 'Olá, ' + String(p.nome).split(' ')[0] + '! Aqui é da PRESERVE.\n\nSeu pedido de anilhas *' + p.protocolo + '*:\n' + linhas.join('\n') +
        '\n\nAnilhas: ' + brl(r.soma) + ((num(inDesc.value) || 0) ? '\nDesconto: -' + brl(num(inDesc.value)) : '') + ((num(inFrete.value) || 0) ? '\nFrete: ' + brl(num(inFrete.value)) : '') +
        '\n*Total: ' + brl(r.total) + '*' + (PIX ? '\n\nPIX (CNPJ): ' + PIX + '\nDepois de pagar, envie o comprovante por aqui.' : '');
      return t;
    }

    var tabela = el('div', { classe: 'ped-itens' }, [el('table', {}, [
      el('thead', {}, [el('tr', {}, [el('th', { texto: 'Pássaro' }), el('th', { texto: 'Tipo' }), el('th', { classe: 'num', texto: 'Bitola' }), el('th', { classe: 'num', texto: 'Qtd.' }), el('th', { classe: 'num', texto: 'Unitário' }), el('th', { classe: 'num', texto: 'Subtotal' })])]),
      corpoItens,
      el('tfoot', {}, [el('tr', {}, [el('td', { colspan: '3', texto: itens.length + ' bitola(s)' }), el('td', { classe: 'num' }, [el('strong', { texto: String(totalAnilhas) })]), el('td'), el('td')])])
    ])]);
    var valores = el('aside', { classe: 'ped-valores' }, [
      el('div', { classe: 'ped-linha' }, [el('span', { texto: 'Valor das anilhas' }), vAnilhas]),
      el('div', { classe: 'ped-linha' }, [el('span', {}, ['Desconto'].concat(acoesDesc)), el('span', { classe: 'ped-campo' }, ['− R$', inDesc])]),
      el('div', { classe: 'ped-linha' }, [el('span', {}, ['Frete'].concat(acoesFrete)), el('span', { classe: 'ped-campo' }, ['+ R$', inFrete])]),
      el('div', { classe: 'ped-linha ped-total' }, [el('span', { texto: 'Total' }), vTotal]),
      aviso,
      el('div', { classe: 'ped-acoes-val' }, [btSalvar,
        el('a', { classe: 'btn btn-verde btn-pequeno', target: '_blank', rel: 'noopener', href: '#', texto: '📲 Enviar total', onclick: function (ev) { ev.currentTarget.href = ctx.telZap(p.telefone) + '?text=' + encodeURIComponent(mensagemZap()); } }),
        el('button', { type: 'button', classe: 'ped-mini', texto: 'Copiar resumo', onclick: function (ev) { var b = ev.currentTarget; navigator.clipboard.writeText(mensagemZap()).then(function () { b.textContent = '✓ Copiado'; setTimeout(function () { b.textContent = 'Copiar resumo'; }, 1500); }); } })
      ])
    ]);
    card.appendChild(el('div', { classe: 'ped-corpo' }, [tabela, valores]));
    calcular();

    // ---- rodapé: contato, observações
    card.appendChild(el('footer', { classe: 'ped-rodape' }, [
      el('div', { classe: 'ped-contato' }, [
        el('span', {}, ['WhatsApp: ', el('a', { href: ctx.telZap(p.telefone), target: '_blank', rel: 'noopener', texto: p.telefone })]),
        el('span', { texto: 'CPF: ' + ctx.cpfFmt(p.cpf) }),
        s ? el('span', { texto: 'Cadastro no Clube: ' + (s.nome_civil || '') }) : null
      ]),
      p.observacoes ? el('blockquote', { classe: 'ped-obs' }, [el('small', { texto: 'Observação do associado' }), el('span', { texto: p.observacoes })]) : null,
      ctx.obsEditor(p.observacoes_clube, function (v) { return ctx.salvarPedido(p, { observacoes_clube: v }).then(function () { p.observacoes_clube = v; }); })
    ]));
    return card;
  }

  // ---------------------------------------------------------------- lista compacta: nome + bandeira
  var ABERTOS = {};   // protocolos abertos (continuam abertos ao atualizar a lista)
  var COR_ST = { 'novo': 'azul', 'confirmado': 'roxo', 'aguardando pagamento': 'amarelo', 'pago': 'verde', 'enviado à FOB': 'ciano', 'recebido no clube': 'ciano', 'entregue': 'verde-escuro', 'cancelado': 'vermelho' };
  function linha(p, ctx) {
    var box = el('div', { classe: 'ped-item' + (ABERTOS[p.protocolo] ? ' aberto' : ''), 'data-status': p.status });
    var dt = new Date(p.criado_em);
    var detalhe = el('div', { classe: 'ped-detalhe' });
    var flag = el('button', { type: 'button', classe: 'ped-flag ' + (COR_ST[p.status] || 'azul'), 'aria-expanded': ABERTOS[p.protocolo] ? 'true' : 'false',
      title: 'Ver o pedido de anilhas', texto: '🚩 ' + p.protocolo });
    var info = el('span', { classe: 'ped-linha-info' });
    var resumo = el('div', { classe: 'ped-linha-res' }, [el('strong', { classe: 'ped-linha-nome', texto: p.nome }), info]);
    p._atualizarLinha = function () {
      info.textContent = (isNaN(dt) ? '' : dt.toLocaleDateString('pt-BR') + ' · ') + (p.total_anilhas || 0) + ' anilhas · ' + (p.status || '') + (p.valor_total != null ? ' · ' + brl(p.valor_total) : '');
      flag.className = 'ped-flag ' + (COR_ST[p.status] || 'azul'); box.setAttribute('data-status', p.status);
    };
    p._atualizarLinha();
    var topo = el('div', { classe: 'ped-linha-topo' }, [flag, resumo, el('span', { classe: 'ped-seta', texto: '▾' })]);
    function abrir(sim) {
      ABERTOS[p.protocolo] = sim; box.classList.toggle('aberto', sim); flag.setAttribute('aria-expanded', sim ? 'true' : 'false');
      if (sim && !detalhe.firstChild) detalhe.appendChild(cartao(p, ctx));
    }
    topo.addEventListener('click', function () { abrir(!box.classList.contains('aberto')); });
    box.appendChild(topo); box.appendChild(detalhe);
    if (ABERTOS[p.protocolo]) abrir(true);
    return box;
  }

  window.PainelPedidos = {
    abrir: function (prot) { ABERTOS[prot] = true; },
    desenhar: function (lista, ctx) {
      var wrap = document.getElementById('lista-ped'); wrap.innerHTML = '';
      lista.forEach(function (p) { wrap.appendChild(linha(p, ctx)); });
    }
  };
})();
