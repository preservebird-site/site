// PRESERVE — formulários próprios (cadastro de associado e pedido de anilhas)
// Envia para funções seguras do Supabase. Sem bibliotecas externas.
(function () {
  var CFG = window.PRESERVE_CONFIG || {};
  var URL_SB = (CFG.SUPABASE_URL || '').replace(/\/+$/, '');
  var CHAVE = CFG.SUPABASE_CHAVE || '';
  var CONFIGURADO = /^https:\/\/.+/.test(URL_SB) && CHAVE.length > 20;
  var ZAP = '5562986197639';

  // ------------------------------------------------------------ utilidades
  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function $$(sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); }
  function digitos(s) { return String(s || '').replace(/\D/g, ''); }
  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  function bitFmt(b) { return (parseFloat(String(b).replace(',', '.')) || 0).toFixed(2).replace('.', ','); }
  var TAB_ESPECIES = [];
  try { TAB_ESPECIES = JSON.parse((document.getElementById('dados-bitolas') || {}).textContent || '[]'); } catch (e) {}

  // ------------------------------------------------------------ BUSCA DE BITOLAS
  var buscaB = document.getElementById('busca-bitola');
  if (buscaB) {
    var linhasB = $$('#lista-bitolas tr'), selB = document.getElementById('filtro-bitola');
    var contB = document.getElementById('contador-bitolas'), vazioB = document.getElementById('bitolas-vazio');
    var textos = linhasB.map(function (tr) { return norm(tr.textContent); });
    var filtrar = function () {
      var q = norm(buscaB.value), b = selB.value, n = 0;
      linhasB.forEach(function (tr, i) {
        var ok = (!q || textos[i].indexOf(q) > -1) && (!b || tr.getAttribute('data-b') === b);
        tr.hidden = !ok; if (ok) n++;
      });
      contB.textContent = n + ' espécie' + (n === 1 ? '' : 's');
      vazioB.hidden = n > 0;
    };
    buscaB.addEventListener('input', filtrar); selB.addEventListener('change', filtrar); filtrar();
  }

  function cpfValido(c) {
    c = digitos(c);
    if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
    var s = 0, i, r;
    for (i = 0; i < 9; i++) s += +c[i] * (10 - i);
    r = (s * 10) % 11; if (r === 10) r = 0; if (r !== +c[9]) return false;
    s = 0; for (i = 0; i < 10; i++) s += +c[i] * (11 - i);
    r = (s * 10) % 11; if (r === 10) r = 0; return r === +c[10];
  }
  function mascara(el, tipo) {
    el.addEventListener('input', function () {
      var d = digitos(el.value), v = d;
      if (tipo === 'cpf') { d = d.slice(0, 11); v = d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2'); }
      if (tipo === 'cep') { d = d.slice(0, 8); v = d.replace(/(\d{5})(\d)/, '$1-$2'); }
      if (tipo === 'tel') { d = d.slice(0, 11); v = d.length > 10 ? d.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3') : d.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3'); if (d.length < 3) v = d; }
      el.value = v;
    });
  }

  async function rpc(funcao, dados) {
    var cab = { 'Content-Type': 'application/json', 'apikey': CHAVE };
    if (/^eyJ/.test(CHAVE)) cab['Authorization'] = 'Bearer ' + CHAVE;
    var r = await fetch(URL_SB + '/rest/v1/rpc/' + funcao, { method: 'POST', headers: cab, body: JSON.stringify({ p: dados }) });
    var corpo = null; try { corpo = await r.json(); } catch (e) {}
    if (!r.ok) {
      var msg = (corpo && (corpo.message || corpo.hint)) || 'Não foi possível enviar agora. Tente de novo em instantes.';
      throw new Error(msg);
    }
    return corpo;
  }

  function mostrarErro(form, msg) {
    var box = $('.form-erro', form);
    box.textContent = msg; box.hidden = false;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function limparErro(form) { var box = $('.form-erro', form); box.hidden = true; box.textContent = ''; }

  function marcarInvalido(form) {
    var primeiro = null;
    $$('input,select,textarea', form).forEach(function (el) {
      var ok = el.checkValidity();
      el.classList.toggle('invalido', !ok);
      if (!ok && !primeiro) primeiro = el;
    });
    if (primeiro) { primeiro.focus(); return false; }
    return true;
  }

  function travarSemConfig(form) {
    if (CONFIGURADO) return false;
    var av = $('.form-aviso-config', form); if (av) av.hidden = false;
    $$('button[type=submit]', form).forEach(function (b) { b.disabled = true; });
    return true;
  }

  function sucesso(form, html) {
    var card = document.createElement('div');
    card.className = 'cartao form-sucesso';
    card.innerHTML = html;
    form.replaceWith(card);
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  document.addEventListener('input', limparDestaque, true);
  document.addEventListener('change', limparDestaque, true);
  function limparDestaque(ev) {
    var el = ev.target;
    if (el && el.classList && el.classList.contains('invalido') && el.checkValidity()) el.classList.remove('invalido');
  }

  // ------------------------------------------------------------ CADASTRO
  var pixParam = new URLSearchParams(location.search).get('pix');
  if (pixParam && /^(ouro|prata|bronze)$/.test(pixParam)) {
    var abaPix = document.querySelector('[aria-controls="pix-' + pixParam + '"]');
    if (abaPix) setTimeout(function () { abaPix.click(); var alvo = document.getElementById('pagamento'); if (alvo) alvo.scrollIntoView(); }, 50);
  }
  var fc = document.getElementById('form-cadastro');
  if (fc) {
    travarSemConfig(fc);
    mascara($('[name=cpf]', fc), 'cpf'); mascara($('[name=cep]', fc), 'cep'); mascara($('[name=telefone]', fc), 'tel');
    var cpfC = $('[name=cpf]', fc);
    cpfC.addEventListener('blur', function () { cpfC.setCustomValidity(cpfValido(cpfC.value) ? '' : 'CPF inválido'); });

    // Bronze exige primeira filiação
    var blocoBronze = $('#bloco-bronze', fc), chkPrimeira = $('[name=primeira_filiacao]', fc);
    $$('[name=modalidade]', fc).forEach(function (r) {
      r.addEventListener('change', function () {
        var bronze = $('[name=modalidade]:checked', fc).value === 'bronze';
        blocoBronze.hidden = !bronze; chkPrimeira.required = bronze;
      });
    });

    // Busca de endereço pelo CEP (ViaCEP)
    var cep = $('[name=cep]', fc);
    cep.addEventListener('blur', async function () {
      var d = digitos(cep.value); if (d.length !== 8) return;
      try {
        var r = await fetch('https://viacep.com.br/ws/' + d + '/json/'); var j = await r.json();
        if (j.erro) { cep.setCustomValidity('CEP não encontrado'); return; }
        cep.setCustomValidity('');
        var map = { logradouro: j.logradouro, bairro: j.bairro, cidade: j.localidade, uf: j.uf };
        Object.keys(map).forEach(function (k) { var el = $('[name=' + k + ']', fc); if (el && !el.value && map[k]) el.value = map[k]; });
        var num = $('[name=numero]', fc); if (num && !num.value) num.focus();
      } catch (e) { /* sem internet para o CEP: o associado digita */ }
    });

    fc.addEventListener('submit', async function (ev) {
      ev.preventDefault(); limparErro(fc);
      cpfC.setCustomValidity(cpfValido(cpfC.value) ? '' : 'CPF inválido');
      if (!marcarInvalido(fc)) { mostrarErro(fc, 'Confira os campos destacados em vermelho.'); return; }
      if (!CONFIGURADO) return;
      var f = new FormData(fc), dados = {};
      f.forEach(function (v, k) { dados[k] = typeof v === 'string' ? v.trim() : v; });
      dados.aceite_lgpd = !!$('[name=aceite_lgpd]', fc).checked;
      dados.primeira_filiacao = !!chkPrimeira.checked;
      var btn = $('button[type=submit]', fc); btn.disabled = true; btn.textContent = 'Enviando…';
      try {
        var prot = await rpc('cadastrar_associado', dados);
        var mod = { ouro: 'Ouro', prata: 'Prata', bronze: 'Bronze' }[dados.modalidade];
        var texto = 'Olá! Fiz meu cadastro no site da PRESERVE.\nProtocolo: ' + prot + '\nNome: ' + dados.nome + '\nModalidade: ' + mod;
        sucesso(fc, '<span class="sobrelinha">Cadastro recebido</span><h3>Obrigado, ' + esc(dados.nome.split(' ')[0]) + '!</h3>' +
          '<p>Seu número de protocolo é <strong class="protocolo">' + esc(prot) + '</strong>. Guarde este número.</p>' +
          '<p><strong>Próximo passo:</strong> pague a anuidade <strong>' + mod + '</strong> por PIX e envie o comprovante pelo WhatsApp.</p>' +
          '<div class="acoes"><a class="btn btn-verde" href="' + (document.getElementById('pagamento') ? '' : 'seja-socio.html?pix=' + dados.modalidade) + '#pagamento" data-modalidade="' + dados.modalidade + '">Ir para o pagamento</a>' +
          '<a class="btn btn-contorno" target="_blank" rel="noopener" href="https://wa.me/' + ZAP + '?text=' + encodeURIComponent(texto) + '">Avisar pelo WhatsApp</a></div>');
        var ir = document.querySelector('[data-modalidade]');
        if (ir) ir.addEventListener('click', function () { var b = document.querySelector('[aria-controls="pix-' + dados.modalidade + '"]'); if (b) b.click(); });
      } catch (e) {
        mostrarErro(fc, e.message); btn.disabled = false; btn.textContent = 'Enviar cadastro';
      }
    });
  }

  // ------------------------------------------------------------ PEDIDO DE ANILHAS
  var fp = document.getElementById('form-pedido');
  if (fp) {
    var PRECOS_P = []; try { PRECOS_P = JSON.parse(fp.getAttribute('data-precos') || '[]'); } catch (e) {}
    var MESES_N = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    var MES_ATUAL = parseInt(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(5, 7), 10) - 1;
    $$('[data-mes-preco]', fp).forEach(function (x) { x.textContent = MESES_N[MES_ATUAL]; });
    var brl = function (v) { return v == null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
    var numB = function (b) { return parseFloat(String(b).replace(',', '.')); };
    var precoDe = function (b) {
      var n = numB(b);
      for (var i = 0; i < PRECOS_P.length; i++) if (PRECOS_P[i].bitolas.some(function (x) { return Math.abs(x - n) < 0.001; })) return PRECOS_P[i].mes[MES_ATUAL];
      return null;
    };
    // bitolas da tabela da FOB e aves de cada bitola
    var AVES = {};
    TAB_ESPECIES.forEach(function (x) { var b = bitFmt(x[0]); (AVES[b] = AVES[b] || []).push(x[1]); });
    var BITOLAS = Object.keys(AVES).sort(function (a, b) { return numB(a) - numB(b); });
    BITOLAS.forEach(function (b) { AVES[b] = AVES[b].filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, c) { return a.localeCompare(c, 'pt-BR'); }); });
    var corpo = $('#itens-pedido tbody', fp);
    var modelo = function () {
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td data-rot="Bitola"><select name="bitola" required aria-label="Bitola"><option value="">Selecione…</option>' + BITOLAS.map(function (b) { return '<option value="' + b + '">' + b + ' mm</option>'; }).join('') + '</select></td>' +
        '<td data-rot="Pássaro (espécie)"><select name="especie_sel" required disabled aria-label="Pássaro"><option value="">Escolha a bitola primeiro</option></select>' +
        '<input name="especie_outra" maxlength="80" placeholder="Digite o nome do pássaro" aria-label="Outro pássaro" hidden></td>' +
        '<td data-rot="Tipo"><select name="tipo" required aria-label="Tipo de anel"><option value="aluminio">Alumínio</option><option value="aco">Aço</option></select></td>' +
        '<td data-rot="Quantidade"><input name="quantidade" type="number" inputmode="numeric" min="10" step="5" required placeholder="20" aria-label="Quantidade"></td>' +
        '<td data-rot="Valor unit." class="num preco-unit">—</td>' +
        '<td data-rot="Subtotal" class="num preco-sub">—</td>' +
        '<td class="td-remover"><button type="button" class="remover" aria-label="Remover linha">✕ Remover</button></td>';
      var bit = $('[name=bitola]', tr), qtd = $('[name=quantidade]', tr), ave = $('[name=especie_sel]', tr), outra = $('[name=especie_outra]', tr), tipo = $('[name=tipo]', tr);
      var regra = function () {
        var b = numB(bit.value || '0');
        var min = b && b <= 4.0 ? 20 : 10; qtd.min = min; qtd.placeholder = String(min);
        var q = parseInt(qtd.value, 10), msg = '';
        if (qtd.value !== '') {
          if (q % 5 !== 0) msg = 'Use múltiplos de 5';
          else if (q < min) msg = 'Mínimo de ' + min + ' anilhas para esta bitola';
        }
        qtd.setCustomValidity(msg); qtd.title = msg;
        var p = bit.value && tipo.value === 'aluminio' ? precoDe(bit.value) : null;
        tr.dataset.preco = p == null ? '' : p;
        $('.preco-unit', tr).textContent = !bit.value ? '—' : (p == null ? 'a confirmar' : brl(p));
        $('.preco-sub', tr).textContent = p != null && q > 0 ? brl(Math.round(p * q * 100) / 100) : '—';
        atualizarTotal();
      };
      bit.addEventListener('change', function () {
        var lista = AVES[bit.value] || [], p = precoDe(bit.value);
        ave.innerHTML = '<option value="">' + (bit.value ? 'Selecione…' : 'Escolha a bitola primeiro') + '</option>' +
          lista.map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + (p != null ? ' — ' + brl(p) : '') + '</option>'; }).join('') +
          (bit.value ? '<option value="__outra">Outro pássaro (digitar)…</option>' : '');
        ave.disabled = !bit.value; outra.hidden = true; outra.required = false; outra.value = '';
        regra();
      });
      ave.addEventListener('change', function () { var o = ave.value === '__outra'; outra.hidden = !o; outra.required = o; if (o) outra.focus(); });
      qtd.addEventListener('input', regra); tipo.addEventListener('change', regra);
      $('.remover', tr).addEventListener('click', function () { if ($$('tr', corpo).length > 1) { tr.remove(); atualizarTotal(); } });
      corpo.appendChild(tr);
    };
    function atualizarTotal() {
      var t = 0, v = 0, falta = false;
      $$('tr', corpo).forEach(function (tr) {
        var q = parseInt($('[name=quantidade]', tr).value, 10) || 0; t += q;
        if (q) { if (tr.dataset.preco !== '' && tr.dataset.preco != null) v += Number(tr.dataset.preco) * q; else falta = true; }
      });
      $('#total-anilhas', fp).textContent = t;
      $('#total-valor', fp).textContent = (v || !falta ? (Math.round(v * 100) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : 'a confirmar') + (falta && v ? ' + itens a confirmar' : '');
    }
    modelo();
    $('#adicionar-item', fp).addEventListener('click', modelo);
    // mensagem conforme a forma de entrega
    $$('[name=entrega]', fp).forEach(function (r) {
      r.addEventListener('change', function () { $$('.msg-entrega', fp).forEach(function (m) { m.hidden = m.getAttribute('data-entrega') !== r.value; }); });
    });
    var selAno = $('[name=ano]', fp), corAno = $('.cor-ano', fp);
    var mostrarCor = function () {
      var o = selAno.options[selAno.selectedIndex];
      if (o && corAno) corAno.innerHTML = '<span class="amostra" style="background:' + o.getAttribute('data-hex') + '"></span>Anilha ' + esc(o.getAttribute('data-cor'));
    };
    selAno.addEventListener('change', mostrarCor); mostrarCor();
    mascara($('[name=cpf]', fp), 'cpf'); mascara($('[name=telefone]', fp), 'tel');
    var cpfP = $('[name=cpf]', fp);
    cpfP.addEventListener('blur', function () { cpfP.setCustomValidity(cpfValido(cpfP.value) ? '' : 'CPF inválido'); });

    // Período de pedidos (cronograma)
    var semConfig = travarSemConfig(fp);
    var aberto = true, info = '';
    try {
      var crono = JSON.parse(fp.getAttribute('data-cronograma') || '{}');
      var hojeTxt = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); // AAAA-MM-DD
      var ano = hojeTxt.slice(0, 4);
      var periodos = crono[ano];
      if (periodos && !CFG.PEDIDOS_SEMPRE_ABERTO) {
        aberto = periodos.some(function (p) { return hojeTxt >= p[0] && hojeTxt <= p[1]; });
        if (!aberto) {
          var prox = periodos.filter(function (p) { return p[0] > hojeTxt; })[0];
          var fmt = function (s) { return s.slice(8, 10) + '/' + s.slice(5, 7); };
          info = prox ? 'O próximo período de pedidos é de <strong>' + fmt(prox[0]) + ' a ' + fmt(prox[1]) + '</strong>.' : 'Os pedidos deste ano já foram encerrados. Fique de olho no grupo de WhatsApp para o cronograma do próximo ano.';
        }
      }
    } catch (e) { aberto = true; }
    if (!aberto) {
      var av = $('.form-fechado', fp); av.innerHTML = '<p><strong>Pedidos fechados no momento.</strong> ' + info + ' Volte neste período para enviar seu pedido.</p>'; av.hidden = false;
      $$('button[type=submit]', fp).forEach(function (b) { b.disabled = true; });
    }

    fp.addEventListener('submit', async function (ev) {
      ev.preventDefault(); limparErro(fp);
      cpfP.setCustomValidity(cpfValido(cpfP.value) ? '' : 'CPF inválido');
      if (!marcarInvalido(fp)) { mostrarErro(fp, 'Confira os campos destacados em vermelho.'); return; }
      if (semConfig || !aberto) return;
      var dados = {
        nome: $('[name=nome]', fp).value.trim(), cpf: cpfP.value, telefone: $('[name=telefone]', fp).value.trim(),
        modalidade: ($('[name=modalidade]:checked', fp) || {}).value, ano: $('[name=ano]', fp).value,
        entrega: ($('[name=entrega]:checked', fp) || {}).value, observacoes: $('[name=observacoes]', fp).value.trim(),
        aceite_lgpd: !!$('[name=aceite_lgpd]', fp).checked, site: $('[name=site]', fp).value,
        itens: $$('tr', corpo).map(function (tr) {
          var sel = $('[name=especie_sel]', tr).value;
          return { tipo: $('[name=tipo]', tr).value, bitola: $('[name=bitola]', tr).value, especie: (sel === '__outra' ? $('[name=especie_outra]', tr).value : sel).trim(), quantidade: parseInt($('[name=quantidade]', tr).value, 10) };
        })
      };
      var btn = $('button[type=submit]', fp); btn.disabled = true; btn.textContent = 'Enviando…';
      try {
        var prot = await rpc('criar_pedido_anilhas', dados);
        var linhas = dados.itens.map(function (i) { return '• ' + i.quantidade + ' × ' + i.bitola + ' mm ' + (i.tipo === 'aco' ? 'aço' : 'alumínio') + ' (' + i.especie + ')'; }).join('\n');
        var texto = 'Olá! Fiz um pedido de anilhas pelo site.\nProtocolo: ' + prot + '\nNome: ' + dados.nome + '\n' + linhas;
        sucesso(fp, '<span class="sobrelinha">Pedido recebido</span><h3>Pedido registrado com sucesso!</h3>' +
          '<p>Protocolo: <strong class="protocolo">' + esc(prot) + '</strong>. Não é preciso enviar de novo.</p>' +
          '<p>Em até 24 horas (ou no fechamento do pedido) o clube confirma pelo WhatsApp e informa o valor.</p>' +
          '<pre class="resumo">' + esc(linhas) + '</pre>' +
          '<div class="acoes"><a class="btn btn-verde" target="_blank" rel="noopener" href="https://wa.me/' + ZAP + '?text=' + encodeURIComponent(texto) + '">Avisar o clube pelo WhatsApp</a></div>');
      } catch (e) {
        mostrarErro(fp, e.message); btn.disabled = false; btn.textContent = 'Enviar pedido';
      }
    });
  }

  // ------------------------------------------------------------ CRIATÓRIOS (lista pública + anúncio)
  function cartaoCriatorio(c) {
    var card = document.createElement('div'); card.className = 'cartao criatorio';
    card.setAttribute('data-especies', (c.especies || []).join('|'));
    var selo = document.createElement('img'); selo.className = 'selo-preserve'; selo.src = 'img/logo-128.png'; selo.alt = 'Criatório associado à PRESERVE'; selo.width = 56; selo.height = 56;
    var topo = document.createElement('span'); topo.className = 'ir';
    topo.textContent = (c.ir ? c.ir.replace(/^IR[\s\-]*/i, 'IR ') + ' · ' : '') + 'Criatório associado PRESERVE';
    var h = document.createElement('h3'); h.textContent = c.nome_criatorio || '';
    var quem = document.createElement('p'); quem.className = 'criador';
    quem.textContent = [c.criador, [c.cidade, c.uf].filter(Boolean).join('/')].filter(Boolean).join(' · ');
    var tags = document.createElement('div'); tags.className = 'tags';
    (c.especies || []).forEach(function (e) { var t = document.createElement('span'); t.textContent = e; tags.appendChild(t); });
    var links = document.createElement('div'); links.className = 'links';
    var z = digitos(c.whatsapp);
    if (z) {
      if (z.length <= 11) z = '55' + z;
      var a = document.createElement('a'); a.className = 'btn btn-verde btn-pequeno'; a.target = '_blank'; a.rel = 'noopener';
      a.href = 'https://wa.me/' + z; var l = z.slice(2);
      a.textContent = 'WhatsApp ' + (l.length === 11 ? '(' + l.slice(0, 2) + ') ' + l.slice(2, 7) + '-' + l.slice(7) : l.length === 10 ? '(' + l.slice(0, 2) + ') ' + l.slice(2, 6) + '-' + l.slice(6) : l);
      links.appendChild(a);
    }
    if (c.instagram && /^[A-Za-z0-9._]{1,30}$/.test(c.instagram)) {
      var ig = document.createElement('a'); ig.className = 'btn btn-contorno btn-pequeno'; ig.target = '_blank'; ig.rel = 'noopener';
      ig.href = 'https://www.instagram.com/' + c.instagram + '/'; ig.textContent = '@' + c.instagram; links.appendChild(ig);
    }
    [selo, topo, h, quem, tags, links].forEach(function (x) { card.appendChild(x); });
    return card;
  }

  var listaCri = document.getElementById('lista-criatorios');
  if (listaCri) {
    var selCri = document.getElementById('filtro-especie'), contCri = document.getElementById('contador-criatorios');
    var vazioCri = document.getElementById('criatorios-vazio'), carregCri = document.getElementById('criatorios-carregando');
    var filtrarCri = function () {
      var v = selCri.value, n = 0, cards = listaCri.querySelectorAll('.criatorio');
      cards.forEach(function (c) { var ok = !v || (c.getAttribute('data-especies') || '').split('|').indexOf(v) > -1; c.hidden = !ok; if (ok) n++; });
      contCri.textContent = cards.length ? n + ' criatório' + (n === 1 ? '' : 's') : '';
      vazioCri.hidden = cards.length > 0;
    };
    selCri.addEventListener('change', filtrarCri);
    var cab = { 'Content-Type': 'application/json', apikey: CHAVE };
    if (/^eyJ/.test(CHAVE)) cab.Authorization = 'Bearer ' + CHAVE;
    fetch(URL_SB + '/rest/v1/rpc/criatorios_publicados', { method: 'POST', headers: cab, body: '{}' })
      .then(function (r) { return r.ok ? r.json() : []; })
      .catch(function () { return []; })
      .then(function (dados) {
        var esp = {};
        (dados || []).forEach(function (c) { listaCri.appendChild(cartaoCriatorio(c)); (c.especies || []).forEach(function (e) { esp[e] = 1; }); });
        Object.keys(esp).sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); }).forEach(function (e) {
          var o = document.createElement('option'); o.value = e; o.textContent = e; selCri.appendChild(o);
        });
        selCri.closest('.filtro').hidden = !(dados || []).length;
        if (carregCri) carregCri.hidden = true;
        filtrarCri();
      });
  }

  var fa = document.getElementById('form-criatorio');
  if (fa && !travarSemConfig(fa)) {
    var cpfA = $('[name=cpf]', fa), zapA = $('[name=whatsapp]', fa);
    mascara(cpfA, 'cpf'); mascara(zapA, 'tel');
    cpfA.addEventListener('blur', function () { cpfA.setCustomValidity(cpfValido(cpfA.value) ? '' : 'CPF inválido'); });
    var especiesA = function () {
      var lista = $$('[name=especie]:checked', fa).map(function (c) { return c.value; });
      ($('[name=outras]', fa).value || '').split(/[,;\n]/).forEach(function (x) { x = x.trim(); if (x) lista.push(x.charAt(0).toUpperCase() + x.slice(1)); });
      return lista;
    };
    var previa = document.getElementById('previa-criatorio');
    var atualizarPrevia = function () {
      if (!previa) return;
      var d = new FormData(fa);
      previa.innerHTML = '';
      previa.appendChild(cartaoCriatorio({
        nome_criatorio: d.get('nome_criatorio') || 'Nome do seu criatório', criador: d.get('criador') || 'Seu nome',
        ir: d.get('ir'), cidade: d.get('cidade'), uf: String(d.get('uf') || '').toUpperCase(), especies: especiesA(),
        whatsapp: d.get('whatsapp'), instagram: String(d.get('instagram') || '').replace(/^@|^https?:\/\/(www\.)?instagram\.com\/|\/.*$/g, '')
      }));
    };
    fa.addEventListener('input', atualizarPrevia); fa.addEventListener('change', atualizarPrevia); atualizarPrevia();
    fa.addEventListener('submit', async function (ev) {
      ev.preventDefault(); limparErro(fa);
      cpfA.setCustomValidity(cpfValido(cpfA.value) ? '' : 'CPF inválido');
      var tel = digitos(zapA.value); zapA.setCustomValidity(tel.length >= 10 ? '' : 'WhatsApp inválido');
      var esp = especiesA();
      var caixa = $('.especies-grade', fa);
      if (!marcarInvalido(fa)) { mostrarErro(fa, 'Confira os campos destacados em vermelho.'); return; }
      if (!esp.length) { caixa.classList.add('invalido'); mostrarErro(fa, 'Marque ao menos uma espécie que você cria.'); return; }
      caixa.classList.remove('invalido');
      if ($('[name=site]', fa).value) return;
      var d = new FormData(fa);
      var dados = { nome_criatorio: d.get('nome_criatorio'), criador: d.get('criador'), cpf: digitos(d.get('cpf')), ir: d.get('ir'),
        email: d.get('email'), whatsapp: '55' + tel, instagram: d.get('instagram'), cidade: d.get('cidade'), uf: d.get('uf'),
        especies: esp, aceite: !!d.get('aceite') };
      var btn = $('button[type=submit]', fa); btn.disabled = true; btn.textContent = 'Enviando…';
      try {
        await rpc('anunciar_criatorio', dados);
        sucesso(fa, '<span class="sobrelinha">Anúncio recebido</span><h3>Obrigado, ' + esc(String(dados.criador).split(' ')[0]) + '!</h3>' +
          '<p>A diretoria vai conferir se você é associado e, em seguida, o anúncio do <strong>' + esc(dados.nome_criatorio) + '</strong> aparece na página de criatórios.</p>' +
          '<div class="acoes"><a class="btn btn-primario" href="criatorios.html">Ver criatórios</a></div>');
        if (previa) previa.closest('.previa-bloco').hidden = true;
      } catch (e) { mostrarErro(fa, e.message); btn.disabled = false; btn.textContent = 'Enviar anúncio'; }
    });
  }

  // ------------------------------------------------------------ PARCERIAS
  async function rpcArgs(funcao, args) {
    var cab = { 'Content-Type': 'application/json', apikey: CHAVE };
    if (/^eyJ/.test(CHAVE)) cab.Authorization = 'Bearer ' + CHAVE;
    var r = await fetch(URL_SB + '/rest/v1/rpc/' + funcao, { method: 'POST', headers: cab, body: JSON.stringify(args || {}) });
    var corpo = null; try { corpo = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error((corpo && corpo.message) || 'Não foi possível consultar agora. Tente de novo em instantes.');
    return corpo;
  }
  var fpar = document.getElementById('form-parceria');
  if (fpar && !travarSemConfig(fpar)) {
    var zapP = $('[name=whatsapp]', fpar); mascara(zapP, 'tel');
    fpar.addEventListener('submit', async function (ev) {
      ev.preventDefault(); limparErro(fpar);
      var tel = digitos(zapP.value); zapP.setCustomValidity(tel.length >= 10 ? '' : 'WhatsApp inválido');
      var cn = $('[name=cnpj]', fpar), cnd = digitos(cn.value); cn.setCustomValidity(!cnd || cnd.length === 14 ? '' : 'CNPJ deve ter 14 números');
      if (!marcarInvalido(fpar)) { mostrarErro(fpar, 'Confira os campos destacados em vermelho.'); return; }
      if ($('.isca [name=site]', fpar) && $('.isca [name=site]', fpar).value) return;   // robô
      var d = new FormData(fpar);
      var dados = { empresa: d.get('empresa'), cnpj: cnd, segmento: d.get('segmento'), cidade: d.get('cidade'), uf: d.get('uf'),
        responsavel: d.get('responsavel'), whatsapp: '55' + tel, email: d.get('email'), site: d.get('site_empresa'),
        produto: d.get('produto'), beneficio: d.get('beneficio'), aceite: !!d.get('aceite') };
      var btn = $('button[type=submit]', fpar); btn.disabled = true; btn.textContent = 'Enviando…';
      try {
        var r = await rpc('solicitar_parceria', dados);
        sucesso(fpar, '<span class="sobrelinha">Proposta recebida</span><h3>Obrigado, ' + esc(String(dados.responsavel).split(' ')[0]) + '!</h3>' +
          '<p>Guarde estes dados para consultar a resposta:</p>' +
          '<div class="chaves-parceria"><div><small>Protocolo</small><strong>' + esc(r.protocolo) + '</strong></div><div><small>Código</small><strong>' + esc(r.codigo) + '</strong></div></div>' +
          '<p>A diretoria vai analisar sua proposta. <strong>Volte a esta página em até 48 horas</strong> e use o quadro <strong>“Consulte o andamento”</strong> para ver se foi aprovada.</p>' +
          '<div class="acoes"><button type="button" class="btn btn-contorno" data-copiar-parceria>Copiar protocolo e código</button></div>');
        var bc = document.querySelector('[data-copiar-parceria]');
        if (bc) bc.addEventListener('click', function () { navigator.clipboard.writeText('PRESERVE – proposta de parceria\nProtocolo: ' + r.protocolo + '\nCódigo: ' + r.codigo + '\nConsulta: ' + location.origin + '/seja-parceiro.html#consultar').then(function () { bc.textContent = '✓ Copiado'; }); });
        var fc2 = document.getElementById('form-consulta-parceria');
        if (fc2) { fc2.protocolo.value = r.protocolo; fc2.codigo.value = r.codigo; }
      } catch (e) { mostrarErro(fpar, e.message); btn.disabled = false; btn.textContent = 'Enviar proposta para análise'; }
    });
  }
  var fcon = document.getElementById('form-consulta-parceria');
  if (fcon) {
    var saida = document.getElementById('resultado-parceria');
    var ROT = { 'em análise': ['⏳ Em análise', 'Sua proposta está com a diretoria. Volte mais tarde (prazo de até 48 horas).', 'amarelo'],
      'aprovada': ['✅ Aprovada', 'Parabéns! Sua empresa já aparece em Contato › Empresas parceiras.', 'verde'],
      'recusada': ['❌ Não aprovada', 'Obrigado pelo interesse. Veja a resposta da diretoria abaixo.', 'vermelho'],
      'encerrada': ['Parceria encerrada', '', 'cinza'] };
    var qs = new URLSearchParams(location.search);
    if (qs.get('protocolo')) fcon.protocolo.value = qs.get('protocolo');
    fcon.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var prot = fcon.protocolo.value.trim().toUpperCase(), cod = fcon.codigo.value.trim().toUpperCase();
      if (!prot || !cod) { saida.innerHTML = '<p class="aviso vermelho">Digite o protocolo e o código.</p>'; return; }
      saida.innerHTML = '<p class="contador">Consultando…</p>';
      try {
        var r = await rpcArgs('consultar_parceria', { p_protocolo: prot, p_codigo: cod });
        if (!r || !r.length) { saida.innerHTML = '<p class="aviso vermelho">Não encontramos proposta com esse protocolo e código. Confira e tente de novo.</p>'; return; }
        var x = r[0], st = ROT[x.status] || [x.status, '', 'cinza'];
        var quando = x.atualizado_em ? new Date(x.atualizado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
        saida.innerHTML = '<div class="status-parceria ' + st[2] + '"><strong>' + esc(st[0]) + '</strong><span>' + esc(x.empresa) + ' · ' + esc(x.protocolo) + '</span>' +
          (st[1] ? '<p>' + esc(st[1]) + '</p>' : '') +
          (x.resposta ? '<blockquote><small>Resposta da diretoria' + (quando ? ' · ' + esc(quando) : '') + '</small>' + esc(x.resposta) + '</blockquote>' : '') + '</div>';
      } catch (e) { saida.innerHTML = '<p class="aviso vermelho">' + esc(e.message) + '</p>'; }
    });
  }
  var listaPar = document.getElementById('lista-parceiros');
  if (listaPar) {
    rpcArgs('parceiros_aprovados', {}).then(function (dados) {
      (dados || []).forEach(function (p) {
        var c = document.createElement('div'); c.className = 'cartao parceiro';
        var h = document.createElement('h3'); h.textContent = p.empresa;
        var sg = document.createElement('span'); sg.className = 'tag-parceiro'; sg.textContent = p.segmento;
        var b = document.createElement('p'); b.className = 'beneficio'; b.textContent = '🎁 ' + p.beneficio;
        var cid = document.createElement('p'); cid.className = 'contador'; cid.textContent = [p.cidade, p.uf].filter(Boolean).join('/');
        var ac = document.createElement('div'); ac.className = 'acoes';
        var z = digitos(p.whatsapp); if (z && z.length <= 11) z = '55' + z;
        if (z) { var a = document.createElement('a'); a.className = 'btn btn-verde btn-pequeno'; a.href = 'https://wa.me/' + z + '?text=' + encodeURIComponent('Olá! Sou associado da PRESERVE e vi a parceria no site.'); a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'WhatsApp'; ac.appendChild(a); }
        if (p.site) {
          var u = p.site.trim(); if (/^@/.test(u)) u = 'https://www.instagram.com/' + u.slice(1) + '/'; else if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
          if (/^https:\/\/[\w.\-]+\.[a-z]{2,}(\/[\w\-./%?=&#@]*)?$/i.test(u)) { var s2 = document.createElement('a'); s2.className = 'btn btn-contorno btn-pequeno'; s2.href = u; s2.target = '_blank'; s2.rel = 'noopener nofollow'; s2.textContent = 'Site / Instagram'; ac.appendChild(s2); }
        }
        [sg, h, b, cid, ac].forEach(function (x) { c.appendChild(x); }); listaPar.appendChild(c);
      });
      var bl = document.getElementById('bloco-parceiros'); if (bl) bl.hidden = !(dados || []).length;
    }).catch(function () {});
  }
})();
