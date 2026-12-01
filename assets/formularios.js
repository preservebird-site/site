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
          '<p><strong>Próximo passo:</strong> pague a anuidade <strong>' + mod + '</strong> logo abaixo e envie o comprovante pelo WhatsApp.</p>' +
          '<div class="acoes"><a class="btn btn-verde" href="#pagamento" data-modalidade="' + dados.modalidade + '">Ir para o pagamento</a>' +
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
    var BITOLAS = ['2,00','2,20','2,50','2,70','3,00','3,20','3,40','3,50','3,70','3,80','4,00','4,20','4,30','4,50','4,80','5,00','5,50','6,00','6,50','7,00','7,50','8,00','8,50','9,00','9,50','10,00','11,00','12,00','13,00','15,00'];
    var corpo = $('#itens-pedido tbody', fp);
    var modelo = function () {
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td data-rot="Tipo"><select name="tipo" required aria-label="Tipo de anel"><option value="aluminio">Alumínio</option><option value="aco">Aço</option></select></td>' +
        '<td data-rot="Bitola"><select name="bitola" required aria-label="Bitola"><option value="">Bitola…</option>' + BITOLAS.map(function (b) { return '<option value="' + b + '">' + b + ' mm</option>'; }).join('') + '</select></td>' +
        '<td data-rot="Pássaro (espécie)"><input name="especie" list="lista-especies" required maxlength="80" placeholder="Ex.: Calopsita" aria-label="Espécie"></td>' +
        '<td data-rot="Quantidade"><input name="quantidade" type="number" inputmode="numeric" min="10" step="5" required placeholder="20" aria-label="Quantidade"></td>' +
        '<td class="td-remover"><button type="button" class="remover" aria-label="Remover linha">✕ Remover</button></td>';
      var bit = $('[name=bitola]', tr), qtd = $('[name=quantidade]', tr);
      var regra = function () {
        var b = parseFloat((bit.value || '0').replace(',', '.'));
        var min = b && b <= 4.0 ? 20 : 10; qtd.min = min; qtd.placeholder = String(min);
        var q = parseInt(qtd.value, 10);
        var msg = '';
        if (qtd.value !== '') {
          if (q % 5 !== 0) msg = 'Use múltiplos de 5';
          else if (q < min) msg = 'Mínimo de ' + min + ' anilhas para esta bitola';
        }
        qtd.setCustomValidity(msg); qtd.title = msg;
        atualizarTotal();
      };
      bit.addEventListener('change', function () { bit.dataset.manual = '1'; regra(); });
      qtd.addEventListener('input', regra);
      var esp = $('[name=especie]', tr);
      esp.addEventListener('change', function () {
        var q = norm(esp.value); if (!q) return;
        var achados = TAB_ESPECIES.filter(function (x) { return norm(x[1]) === q; });
        var bits = achados.map(function (x) { return bitFmt(x[0]); }).filter(function (v, i, a) { return a.indexOf(v) === i; });
        if (bits.length === 1 && (!bit.value || !bit.dataset.manual)) { bit.value = bits[0]; regra(); esp.title = 'Bitola pela tabela da FOB: ' + bits[0] + ' mm'; }
        else if (bits.length > 1) { esp.title = 'Esta espécie tem mais de uma bitola na tabela: ' + bits.join(' ou ') + ' mm. Escolha a bitola.'; }
      });
      $('.remover', tr).addEventListener('click', function () { if ($$('tr', corpo).length > 1) { tr.remove(); atualizarTotal(); } });
      corpo.appendChild(tr);
    };
    function atualizarTotal() {
      var t = 0; $$('[name=quantidade]', corpo).forEach(function (q) { t += parseInt(q.value, 10) || 0; });
      $('#total-anilhas', fp).textContent = t;
    }
    modelo();
    $('#adicionar-item', fp).addEventListener('click', modelo);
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
          return { tipo: $('[name=tipo]', tr).value, bitola: $('[name=bitola]', tr).value, especie: $('[name=especie]', tr).value.trim(), quantidade: parseInt($('[name=quantidade]', tr).value, 10) };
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
})();
