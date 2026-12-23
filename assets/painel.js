// PRESERVE — Painel da Diretoria (login Supabase + leitura protegida por RLS)
(function () {
  var CFG = window.PRESERVE_CONFIG || {};
  var URL_SB = (CFG.SUPABASE_URL || '').replace(/\/+$/, '');
  var CHAVE = CFG.SUPABASE_CHAVE || '';
  var SESSAO = 'preserve_painel_sessao';
  var DOMINIO_LOGIN = 'preservebird.com.br';
  function emailDe(usuario) { usuario = String(usuario || '').trim().toLowerCase(); return usuario.indexOf('@') > -1 ? usuario : usuario + '@' + DOMINIO_LOGIN; }
  function usuarioDe(email) { email = String(email || ''); var s = '@' + DOMINIO_LOGIN; return email.slice(-s.length) === s ? email.slice(0, -s.length) : email; }

  var ST_CAD = ['novo', 'em análise', 'aprovado', 'pago', 'recusado'];
  var ST_PED = ['novo', 'confirmado', 'aguardando pagamento', 'pago', 'enviado à FOB', 'recebido no clube', 'entregue', 'cancelado'];
  var MOD = { ouro: 'Ouro', prata: 'Prata', bronze: 'Bronze' };
  var ENT = { retirada: 'Retirada', pac: 'Correios', sedex: 'SEDEX', outra: 'Outra' };

  function $(s, r) { return (r || document).querySelector(s); }
  function el(tag, attrs, filhos) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'texto') e.textContent = attrs[k];
      else if (k === 'classe') e.className = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (filhos || []).forEach(function (f) { if (f != null) e.appendChild(typeof f === 'string' ? document.createTextNode(f) : f); });
    return e;
  }
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function dataBR(iso) {
    if (!iso) return '';
    var d = new Date(iso.length <= 19 && iso.indexOf('Z') < 0 && iso.indexOf('+') < 0 ? iso + '-03:00' : iso);
    if (isNaN(d)) return iso;
    return d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function cpfFmt(c) { c = String(c || ''); return c.length === 11 ? c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : c; }
  function telZap(t) { var d = String(t || '').replace(/\D/g, ''); if (d.length === 10 || d.length === 11) d = '55' + d; return 'https://wa.me/' + d; }
  function aviso(msg, tipo) {
    var a = $('#painel-aviso'); a.textContent = msg; a.className = 'aviso ' + (tipo || 'verde'); a.hidden = false;
    clearTimeout(aviso._t); aviso._t = setTimeout(function () { a.hidden = true; }, 4000);
  }

  // ------------------------------------------------------------ sessão / API
  function sessao() { try { return JSON.parse(localStorage.getItem(SESSAO) || 'null'); } catch (e) { return null; } }
  function salvarSessao(s) { try { localStorage.setItem(SESSAO, JSON.stringify(s)); } catch (e) {} }
  function sair() { try { localStorage.removeItem(SESSAO); } catch (e) {} location.hash = ''; mostrarLogin(); }

  async function auth(caminho, corpo, metodo, token) {
    var cab = { 'Content-Type': 'application/json', apikey: CHAVE };
    if (token) cab.Authorization = 'Bearer ' + token;
    var r = await fetch(URL_SB + '/auth/v1/' + caminho, { method: metodo || 'POST', headers: cab, body: corpo ? JSON.stringify(corpo) : undefined });
    var j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok) {
      var m = (j && (j.error_description || j.msg || j.message || j.error)) || 'Erro ' + r.status;
      if (/invalid login credentials/i.test(m)) m = 'Usuário ou senha incorretos.';
      if (/email not confirmed/i.test(m)) m = 'E-mail ainda não confirmado. Peça ao administrador para confirmar o usuário no Supabase.';
      throw new Error(m);
    }
    return j;
  }
  function guardarTokens(j) {
    salvarSessao({ access: j.access_token, refresh: j.refresh_token, expira: Date.now() + ((j.expires_in || 3600) - 60) * 1000, email: (j.user && j.user.email) || (sessao() || {}).email });
  }
  async function tokenValido() {
    var s = sessao(); if (!s) throw new Error('sem sessão');
    if (Date.now() < s.expira) return s.access;
    var j = await auth('token?grant_type=refresh_token', { refresh_token: s.refresh });
    guardarTokens(j); return j.access_token;
  }
  async function api(caminho, opcoes) {
    opcoes = opcoes || {};
    var tk;
    try { tk = await tokenValido(); } catch (e) { sair(); throw new Error('Sessão expirada. Entre novamente.'); }
    var cab = { apikey: CHAVE, Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' };
    if (opcoes.prefer) cab.Prefer = opcoes.prefer;
    var r = await fetch(URL_SB + '/rest/v1/' + caminho, { method: opcoes.metodo || 'GET', headers: cab, body: opcoes.corpo ? JSON.stringify(opcoes.corpo) : undefined });
    if (r.status === 401) { sair(); throw new Error('Sessão expirada. Entre novamente.'); }
    var txt = await r.text(); var j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
    if (!r.ok) { var em = (j && j.message) || 'Erro ' + r.status; if (/row-level security|permission denied/i.test(em)) em = 'Seu usuário não tem permissão para esta alteração (somente ADM).'; throw new Error(em); }
    return j;
  }

  // ------------------------------------------------------------ telas
  function mostrar(id) { ['tela-login', 'tela-senha', 'tela-painel'].forEach(function (t) { $('#' + t).hidden = t !== id; }); }
  function mostrarLogin() { mostrar('tela-login'); }

  $('#form-login').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var b = $('#form-login button[type=submit]'), err = $('#login-erro'); err.hidden = true; b.disabled = true; b.textContent = 'Entrando…';
    try {
      var j = await auth('token?grant_type=password', { email: emailDe($('#login-email').value), password: $('#login-senha').value });
      guardarTokens(j);
      if (window.SociosClube) window.SociosClube.loginSilencioso(emailDe($('#login-email').value), $('#login-senha').value);
      $('#login-senha').value = ''; VEIO_LOGIN = true; await entrar();
    } catch (e) { err.textContent = e.message; err.hidden = false; }
    b.disabled = false; b.textContent = 'Entrar';
  });

  $('#esqueci').addEventListener('click', async function () {
    var em = $('#login-email').value.trim(), err = $('#login-erro');
    if (!em) { err.className = 'aviso vermelho'; err.textContent = 'Digite seu usuário no campo acima e clique de novo em "Esqueci minha senha".'; err.hidden = false; return; }
    if (em.indexOf('@') < 0) { err.className = 'aviso'; err.textContent = 'Para trocar a senha de um usuário, o administrador (ADM) redefine em Supabase › Authentication › Users › usuário › "Reset password" / "Update user". Se você estiver logado, use "Trocar senha" no topo do painel.'; err.hidden = false; return; }
    em = emailDe(em);
    try {
      await auth('recover?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { email: em });
      err.className = 'aviso verde'; err.textContent = 'Se este e-mail estiver cadastrado, você vai receber um link para criar uma nova senha.'; err.hidden = false;
    } catch (e) { err.className = 'aviso vermelho'; err.textContent = e.message; err.hidden = false; }
  });

  // retorno do e-mail de recuperação (#access_token=...&type=recovery)
  var hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  if (hash.get('type') === 'recovery' && hash.get('access_token')) {
    salvarSessao({ access: hash.get('access_token'), refresh: hash.get('refresh_token'), expira: Date.now() + (parseInt(hash.get('expires_in') || '3600', 10) - 60) * 1000 });
    history.replaceState(null, '', location.pathname);
    mostrar('tela-senha');
  }
  $('#form-senha').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var s1 = $('#nova-senha').value, s2 = $('#nova-senha2').value, err = $('#senha-erro'); err.hidden = true;
    if (s1.length < 8) { err.textContent = 'Use pelo menos 8 caracteres.'; err.hidden = false; return; }
    if (s1 !== s2) { err.textContent = 'As senhas não conferem.'; err.hidden = false; return; }
    try { await auth('user', { password: s1 }, 'PUT', await tokenValido()); aviso('Senha alterada com sucesso.'); await entrar(); }
    catch (e) { err.textContent = e.message; err.hidden = false; }
  });

  $('#sair').addEventListener('click', sair);
  $('#trocar-senha').addEventListener('click', function () { $('#senha-erro').hidden = true; mostrar('tela-senha'); });
  $('#cancelar-senha').addEventListener('click', function () { if (sessao()) entrar(); else mostrarLogin(); });

  var VEIO_LOGIN = false;
  async function entrar() {
    var ok = false;
    try { ok = await api('rpc/eh_diretoria', { metodo: 'POST', corpo: {} }); } catch (e) { mostrarLogin(); return; }
    if (ok !== true) {
      try { localStorage.removeItem(SESSAO); } catch (e) {}
      mostrar('tela-login');
      var err = $('#login-erro'); err.className = 'aviso vermelho'; err.textContent = 'Este usuário não tem acesso ao painel. Fale com o administrador.'; err.hidden = false;
      return;
    }
    var quem = usuarioDe((sessao() || {}).email || '');
    try { var m = await api('rpc/meu_acesso', { metodo: 'POST', corpo: {} }); if (m && m[0]) { NOME_LOGADO = m[0].nome || ''; quem = (m[0].nome || quem) + ' · ' + (m[0].papel === 'adm' ? 'ADM' : 'Diretor'); $('[data-aba=editar]').hidden = m[0].papel !== 'adm'; } } catch (e) {}
    $('#usuario').textContent = quem;
    if (VEIO_LOGIN && window.PainelCarregando) { VEIO_LOGIN = false; window.PainelCarregando.mostrar(NOME_LOGADO || quem); }
    mostrar('tela-painel');
    abrirAba(location.hash.replace('#', '') || 'cadastros');
  }

  // ------------------------------------------------------------ abas
  var DADOS = { cadastros: [], pedidos: [], bitolas: [], hist: null };
  var NOME_LOGADO = '';
  if (window.EditarSite) window.EditarSite.iniciar(api, aviso);
  if (window.PainelCriatorios) window.PainelCriatorios.iniciar(api, aviso);
  if (window.PainelParcerias) window.PainelParcerias.iniciar(api, aviso);
  document.querySelectorAll('[data-aba]').forEach(function (b) { b.addEventListener('click', function () { abrirAba(b.getAttribute('data-aba')); }); });
  function abrirAba(nome) {
    if (['cadastros', 'pedidos', 'bitolas', 'socios', 'editar', 'criatorios', 'parcerias', 'situacao'].indexOf(nome) < 0 || (nome === 'editar' && $('[data-aba=editar]').hidden)) nome = 'cadastros';
    document.querySelectorAll('[data-aba]').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-aba') === nome ? 'true' : 'false'); });
    document.querySelectorAll('.aba-painel').forEach(function (p) { p.hidden = p.id !== 'aba-' + nome; });
    history.replaceState(null, '', '#' + nome);
    carregar(nome);
  }
  $('#atualizar').addEventListener('click', function () { carregar(location.hash.replace('#', '') || 'cadastros'); });

  async function carregar(nome) {
    var alvo = $('#aba-' + nome + ' .carregando'); if (alvo) alvo.hidden = false;
    try {
      if (nome === 'cadastros') { DADOS.cadastros = await api('cadastros?select=*&order=criado_em.desc'); desenharCadastros(); }
      if (nome === 'pedidos' || nome === 'situacao') {
        var peds = await api('pedidos_anilhas?select=*&order=criado_em.desc');
        var its = await api('pedidos_anilhas_itens?select=*');
        var porPed = {};
        (its || []).forEach(function (i) { (porPed[i.pedido_id] = porPed[i.pedido_id] || []).push(i); });
        peds.forEach(function (p) {
          p._itens = (porPed[p.id] || []).sort(function (a, b) { return a.bitola - b.bitola; });
          p.recebido_em = p.criado_em;
          p.total_anilhas = p._itens.reduce(function (a, i) { return a + i.quantidade; }, 0);
          p.itens = p._itens.map(function (i) { return i.quantidade + '× ' + Number(i.bitola).toFixed(2).replace('.', ',') + ' mm ' + (i.tipo === 'aco' ? 'aço' : 'alumínio') + ' (' + i.especie + ')'; }).join('; ');
        });
        DADOS.pedidos = peds;
        try { DADOS.hist = await api('pedidos_status_hist?select=*&order=alterado_em.asc'); } catch (eh) { DADOS.hist = null; }
        if (nome === 'pedidos') {
          DADOS.socios = window.SociosClube ? await window.SociosClube.obterSocios(true) : null;
          desenharPedidos();
        } else if (window.PainelSituacao) window.PainelSituacao.desenhar(DADOS, ctxSituacao());
      }
      if (nome === 'socios' && window.SociosClube) { await window.SociosClube.carregar(); }
      if (nome === 'editar' && window.EditarSite) { await window.EditarSite.carregar(); }
      if (nome === 'criatorios' && window.PainelCriatorios) { await window.PainelCriatorios.carregar(); }
      if (nome === 'parcerias' && window.PainelParcerias) { await window.PainelParcerias.carregar(); }
      if (nome === 'bitolas') { DADOS.bitolas = await api('painel_anilhas_por_bitola?select=*'); desenharBitolas(); }
    } catch (e) { aviso(e.message, 'vermelho'); }
    if (alvo) alvo.hidden = true;
  }

  function selStatus(lista, atual, aoMudar) {
    var s = el('select', { classe: 'sel-status st-' + norm(atual).replace(/\s+/g, '-'), 'aria-label': 'Status' });
    lista.forEach(function (o) { var op = el('option', { value: o, texto: o }); if (o === atual) op.selected = true; s.appendChild(op); });
    s.addEventListener('change', async function () {
      var antes = atual; s.disabled = true;
      try { await aoMudar(s.value); atual = s.value; s.className = 'sel-status st-' + norm(atual).replace(/\s+/g, '-'); aviso('Status atualizado para "' + s.value + '".'); }
      catch (e) { s.value = antes; aviso('Não foi possível salvar: ' + e.message, 'vermelho'); }
      s.disabled = false;
    });
    return s;
  }
  function contar(lista, campo) { var c = {}; lista.forEach(function (x) { c[x[campo]] = (c[x[campo]] || 0) + 1; }); return c; }
  function resumo(alvo, lista, statusList) {
    var c = contar(lista, 'status'); alvo.innerHTML = '';
    alvo.appendChild(el('span', { classe: 'chip', texto: 'Total: ' + lista.length }));
    statusList.forEach(function (s) { if (c[s]) alvo.appendChild(el('span', { classe: 'chip st-' + norm(s).replace(/\s+/g, '-'), texto: s + ': ' + c[s] })); });
  }
  function obsEditor(valor, aoSalvar) {
    var ta = el('textarea', { rows: '2', placeholder: 'Anotação interna da diretoria (não aparece para o associado)' }); ta.value = valor || '';
    var b = el('button', { classe: 'btn btn-contorno btn-pequeno', type: 'button', texto: 'Salvar anotação', onclick: async function () {
      b.disabled = true; try { await aoSalvar(ta.value.trim() || null); aviso('Anotação salva.'); } catch (e) { aviso(e.message, 'vermelho'); } b.disabled = false;
    } });
    return el('div', { classe: 'obs-clube' }, [el('strong', { texto: 'Anotação do clube' }), ta, b]);
  }

  // ------------------------------------------------------------ cadastros
  ['#f-cad-busca', '#f-cad-status', '#f-cad-mod'].forEach(function (s) { $(s).addEventListener('input', desenharCadastros); });
  function filtrarCad() {
    var q = norm($('#f-cad-busca').value), st = $('#f-cad-status').value, md = $('#f-cad-mod').value;
    return DADOS.cadastros.filter(function (c) {
      return (!st || c.status === st) && (!md || c.modalidade === md) &&
        (!q || norm([c.protocolo, c.nome, c.cpf, cpfFmt(c.cpf), c.email, c.cidade, c.criatorio, c.telefone].join(' ')).indexOf(q) > -1);
    });
  }
  function desenharCadastros() {
    resumo($('#resumo-cad'), DADOS.cadastros, ST_CAD);
    var lista = filtrarCad(), corpo = $('#tab-cad tbody'); corpo.innerHTML = '';
    $('#vazio-cad').hidden = lista.length > 0;
    lista.forEach(function (c) {
      var det = el('tr', { classe: 'detalhe', hidden: '' }, [el('td', { colspan: '7' }, [
        el('div', { classe: 'grade-det' }, [
          campo('E-mail', c.email), campo('CPF', cpfFmt(c.cpf)), campo('RG', c.rg),
          campo('Nascimento', c.data_nascimento ? c.data_nascimento.split('-').reverse().join('/') : ''),
          campo('Endereço', [c.logradouro, c.numero, c.complemento].filter(Boolean).join(', ') + ' – ' + c.bairro + ', ' + c.cidade + '/' + c.uf + ' – CEP ' + String(c.cep).replace(/(\d{5})(\d{3})/, '$1-$2')),
          campo('Criatório', c.criatorio), campo('Aves que cria', c.aves_que_cria),
          campo('1ª filiação FOB', c.primeira_filiacao ? 'Sim (declarou nunca ter sido filiado)' : 'Não informado'),
          campo('Ano', c.ano)
        ]),
        obsEditor(c.observacoes_clube, function (v) { return api('cadastros?id=eq.' + c.id, { metodo: 'PATCH', corpo: { observacoes_clube: v }, prefer: 'return=minimal' }).then(function () { c.observacoes_clube = v; }); })
      ])]);
      var btn = el('button', { classe: 'btn-det', type: 'button', 'aria-expanded': 'false', texto: 'Ver', onclick: function () {
        det.hidden = !det.hidden; btn.textContent = det.hidden ? 'Ver' : 'Fechar'; btn.setAttribute('aria-expanded', det.hidden ? 'false' : 'true');
      } });
      corpo.appendChild(el('tr', {}, [
        el('td', {}, [el('strong', { texto: c.protocolo })]),
        el('td', { classe: 'num', texto: dataBR(c.criado_em) }),
        el('td', { texto: c.nome }),
        el('td', {}, [el('span', { classe: 'etiqueta ' + (c.modalidade === 'prata' ? '' : c.modalidade), texto: MOD[c.modalidade] || c.modalidade })]),
        el('td', { texto: c.cidade + '/' + c.uf }),
        el('td', {}, [el('a', { href: telZap(c.telefone), target: '_blank', rel: 'noopener', texto: c.telefone })]),
        el('td', { classe: 'td-acoes' }, [selStatus(ST_CAD, c.status, function (v) {
          return api('cadastros?id=eq.' + c.id, { metodo: 'PATCH', corpo: { status: v }, prefer: 'return=minimal' }).then(function () { c.status = v; resumo($('#resumo-cad'), DADOS.cadastros, ST_CAD); });
        }), btn])
      ]));
      corpo.appendChild(det);
    });
  }
  function campo(rot, val) { return el('div', {}, [el('small', { texto: rot }), el('span', { texto: val == null || val === '' ? '—' : String(val) })]); }

  // ------------------------------------------------------------ pedidos
  ['#f-ped-busca', '#f-ped-status', '#f-ped-mes'].forEach(function (s) { $(s).addEventListener('input', desenharPedidos); });
  // Identifica o sócio pelo CPF, na lista do sistema "Clube — Gestão de Associados"
  function socioDoPedido(p) {
    if (!DADOS.socios) return undefined;            // não conectado ao sistema do Clube
    var c = String(p.cpf || '').replace(/\D/g, '');
    if (!c) return null;
    for (var i = 0; i < DADOS.socios.length; i++) if (String(DADOS.socios[i].cpf || '').replace(/\D/g, '') === c) return DADOS.socios[i];
    return null;
  }
  function mesDe(p) { return String(p.recebido_em || p.criado_em || '').slice(0, 7); }
  function filtrarPed() {
    var q = norm($('#f-ped-busca').value), st = $('#f-ped-status').value, ms = $('#f-ped-mes').value;
    return DADOS.pedidos.filter(function (p) {
      return (!st || p.status === st) && (!ms || mesDe(p) === ms) &&
        (!q || norm([p.protocolo, p.nome, p.cpf, cpfFmt(p.cpf), p.itens, p.telefone, (socioDoPedido(p) || {}).nro_socio].join(' ')).indexOf(q) > -1);
    });
  }
  function desenharPedidos() {
    resumo($('#resumo-ped'), DADOS.pedidos, ST_PED);
    var selMes = $('#f-ped-mes'), atual = selMes.value, meses = {};
    DADOS.pedidos.forEach(function (p) { meses[mesDe(p)] = 1; });
    selMes.innerHTML = '<option value="">Todos os meses</option>';
    Object.keys(meses).sort().reverse().forEach(function (m) { var o = el('option', { value: m, texto: m.split('-').reverse().join('/') }); if (m === atual) o.selected = true; selMes.appendChild(o); });
    var lista = filtrarPed();
    $('#vazio-ped').hidden = lista.length > 0;
    if (window.PainelPedidos) {
      var tot0 = lista.reduce(function (a, p) { return a + (p.total_anilhas || 0); }, 0);
      $('#aviso-socio-ped').hidden = DADOS.socios != null;
      window.PainelPedidos.desenhar(lista, {
        api: api, aviso: aviso, MOD: MOD, ENT: ENT, telZap: telZap, cpfFmt: cpfFmt, socio: socioDoPedido, obsEditor: obsEditor,
        selStatus: function (atual, fn) { return selStatus(ST_PED, atual, fn); },
        salvarPedido: function (p, corpo) { return api('pedidos_anilhas?protocolo=eq.' + encodeURIComponent(p.protocolo), { metodo: 'PATCH', corpo: corpo, prefer: 'return=minimal' }); },
        redesenhar: function () { resumo($('#resumo-ped'), DADOS.pedidos, ST_PED); },
        quem: function () { return NOME_LOGADO; },
        registrarHist: function (p, antes, novo, motivo) { if (DADOS.hist) DADOS.hist.push({ pedido_id: p.id, protocolo: p.protocolo, status_antes: antes, status_novo: novo, alterado_em: p.status_em, alterado_por: NOME_LOGADO, motivo: motivo || null }); },
        reabrir: async function (p, novo, motivo, senha) {
          var em = (sessao() || {}).email;
          if (!em) throw new Error('Saia e entre de novo no painel para poder reabrir.');
          if (!senha) throw new Error('Digite sua senha.');
          var j;
          try { j = await auth('token?grant_type=password', { email: em, password: senha }); }
          catch (e) { throw new Error(/incorretos/.test(e.message) ? 'Senha incorreta. O pedido continua cancelado.' : e.message); }
          guardarTokens(j);
          try { await api('rpc/reabrir_pedido', { metodo: 'POST', corpo: { p_protocolo: p.protocolo, p_status: novo, p_motivo: motivo } }); }
          catch (e) { throw new Error(/reabrir_pedido|could not find|404/i.test(e.message) ? 'Falta rodar o 09-trava-pedido-cancelado.sql no Supabase.' : e.message); }
        },
        associadosNoMes: function (p) { var m = mesDe(p), c = {}; DADOS.pedidos.forEach(function (x) { if (mesDe(x) === m && x.status !== 'cancelado') c[x.cpf] = 1; }); return Object.keys(c).length || 1; }
      });
      $('#total-ped').textContent = lista.length + ' pedido(s) · ' + tot0 + ' anilhas';
      return;
    }
    var corpo = $('#tab-ped tbody'); corpo.innerHTML = '';
    $('#aviso-socio-ped').hidden = DADOS.socios != null;
    var tot = 0;
    lista.forEach(function (p) {
      tot += p.total_anilhas || 0;
      var s = socioDoPedido(p), tdSocio;
      if (s === undefined) tdSocio = el('td', { classe: 'contador', texto: '—' });
      else if (s === null) tdSocio = el('td', {}, [el('span', { classe: 'chip st-recusado', title: 'CPF não encontrado no sistema do Clube', texto: 'CPF não encontrado' })]);
      else tdSocio = el('td', {}, [el('strong', { classe: 'mono', texto: s.nro_socio || '—' }), el('br'), el('span', { classe: 'chip st-' + norm(s.situacao).replace(/\s+/g, '-'), texto: s.situacao || '' })]);
      var det = el('tr', { classe: 'detalhe', hidden: '' }, [el('td', { colspan: '9' }, [
        el('div', { classe: 'grade-det' }, [campo('CPF', cpfFmt(p.cpf)), campo('Modalidade', MOD[p.modalidade]), campo('Ano das anilhas', p.ano), campo('Observações do associado', p.observacoes)]),
        obsEditor(p.observacoes_clube, function (v) { return api('pedidos_anilhas?protocolo=eq.' + encodeURIComponent(p.protocolo), { metodo: 'PATCH', corpo: { observacoes_clube: v }, prefer: 'return=minimal' }).then(function () { p.observacoes_clube = v; }); })
      ])]);
      var btn = el('button', { classe: 'btn-det', type: 'button', texto: 'Ver', onclick: function () { det.hidden = !det.hidden; btn.textContent = det.hidden ? 'Ver' : 'Fechar'; } });
      corpo.appendChild(el('tr', {}, [
        el('td', {}, [el('strong', { texto: p.protocolo })]),
        el('td', { classe: 'num', texto: dataBR(p.recebido_em) }),
        el('td', { texto: p.nome }),
        tdSocio,
        el('td', {}, [el('a', { href: telZap(p.telefone), target: '_blank', rel: 'noopener', texto: p.telefone })]),
        el('td', { classe: 'itens', texto: p.itens || '' }),
        el('td', { classe: 'num', texto: String(p.total_anilhas || 0) }),
        el('td', { texto: ENT[p.entrega] || p.entrega }),
        el('td', { classe: 'td-acoes' }, [selStatus(ST_PED, p.status, function (v) {
          return api('pedidos_anilhas?protocolo=eq.' + encodeURIComponent(p.protocolo), { metodo: 'PATCH', corpo: { status: v }, prefer: 'return=minimal' }).then(function () { p.status = v; resumo($('#resumo-ped'), DADOS.pedidos, ST_PED); });
        }), btn])
      ]));
      corpo.appendChild(det);
    });
    $('#total-ped').textContent = lista.length + ' pedido(s) · ' + tot + ' anilhas';
  }

  function ctxSituacao() {
    return { aviso: aviso, MOD: MOD, ENT: ENT, ST_PED: ST_PED, telZap: telZap, cpfFmt: cpfFmt, dataBR: dataBR, norm: norm, baixarCSV: baixarCSV,
      abrirPedido: function (prot) { $('#f-ped-busca').value = prot; $('#f-ped-status').value = ''; $('#f-ped-mes').value = ''; if (window.PainelPedidos && window.PainelPedidos.abrir) window.PainelPedidos.abrir(prot); abrirAba('pedidos'); } };
  }

  // ------------------------------------------------------------ total por bitola
  $('#f-bit-mes').addEventListener('input', desenharBitolas);
  function desenharBitolas() {
    var sel = $('#f-bit-mes'), atual = sel.value, meses = {};
    DADOS.bitolas.forEach(function (b) { meses[b.mes] = 1; });
    sel.innerHTML = '<option value="">Todos os meses</option>';
    Object.keys(meses).sort().reverse().forEach(function (m) { var o = el('option', { value: m, texto: m.split('-').reverse().join('/') }); if (m === atual) o.selected = true; sel.appendChild(o); });
    var lista = DADOS.bitolas.filter(function (b) { return !sel.value || b.mes === sel.value; });
    var corpo = $('#tab-bit tbody'); corpo.innerHTML = ''; var tot = 0;
    $('#vazio-bit').hidden = lista.length > 0;
    lista.forEach(function (b) {
      tot += b.quantidade;
      corpo.appendChild(el('tr', {}, [el('td', { texto: b.mes.split('-').reverse().join('/') }), el('td', { texto: b.tipo }),
        el('td', { classe: 'num' }, [el('strong', { texto: Number(b.bitola).toFixed(2).replace('.', ',') + ' mm' })]),
        el('td', { classe: 'num', texto: String(b.quantidade) }), el('td', { classe: 'num', texto: String(b.pedidos) })]));
    });
    $('#total-bit').textContent = 'Total: ' + tot + ' anilhas';
  }

  // ------------------------------------------------------------ exportar (CSV para Excel)
  function baixarCSV(nome, cab, linhas) {
    var esc = function (v) { v = v == null ? '' : String(v); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var txt = '﻿' + [cab].concat(linhas).map(function (l) { return l.map(esc).join(';'); }).join('\r\n');
    var a = el('a', { href: URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })), download: nome });
    document.body.appendChild(a); a.click(); a.remove();
  }
  var hoje = function () { return new Date().toISOString().slice(0, 10); };
  $('#exp-cad').addEventListener('click', function () {
    baixarCSV('cadastros-' + hoje() + '.csv', ['Protocolo', 'Recebido em', 'Status', 'Modalidade', 'Ano', 'Nome', 'E-mail', 'Telefone', 'CPF', 'RG', 'Nascimento', 'CEP', 'Endereço', 'Número', 'Complemento', 'Bairro', 'Cidade', 'UF', 'Criatório', 'Aves que cria', '1ª filiação', 'Anotação do clube'],
      filtrarCad().map(function (c) { return [c.protocolo, dataBR(c.criado_em), c.status, MOD[c.modalidade], c.ano, c.nome, c.email, c.telefone, cpfFmt(c.cpf), c.rg, c.data_nascimento, c.cep, c.logradouro, c.numero, c.complemento, c.bairro, c.cidade, c.uf, c.criatorio, c.aves_que_cria, c.primeira_filiacao ? 'Sim' : 'Não', c.observacoes_clube]; }));
  });
  $('#exp-ped').addEventListener('click', function () {
    baixarCSV('pedidos-anilhas-' + hoje() + '.csv', ['Protocolo', 'Recebido em', 'Status', 'Nome', 'Nº sócio', 'Situação do sócio', 'CPF', 'Telefone', 'Modalidade', 'Ano', 'Entrega', 'Itens', 'Total de anilhas', 'Observações', 'Anotação do clube', 'Desconto (R$)', 'Frete (R$)', 'Total (R$)'],
      filtrarPed().map(function (p) { var s = socioDoPedido(p); return [p.protocolo, dataBR(p.recebido_em), p.status, p.nome, s ? s.nro_socio : (s === null ? 'CPF não encontrado' : ''), s ? s.situacao : '', cpfFmt(p.cpf), p.telefone, MOD[p.modalidade], p.ano, ENT[p.entrega], p.itens, p.total_anilhas, p.observacoes, p.observacoes_clube, p.desconto == null ? '' : String(p.desconto).replace('.', ','), p.frete == null ? '' : String(p.frete).replace('.', ','), p.valor_total == null ? '' : String(p.valor_total).replace('.', ',')]; }));
  });
  $('#exp-bit').addEventListener('click', function () {
    var ms = $('#f-bit-mes').value;
    baixarCSV('anilhas-por-bitola-' + (ms || 'todos') + '.csv', ['Mês', 'Tipo', 'Bitola (mm)', 'Quantidade', 'Pedidos'],
      DADOS.bitolas.filter(function (b) { return !ms || b.mes === ms; }).map(function (b) { return [b.mes, b.tipo, Number(b.bitola).toFixed(2).replace('.', ','), b.quantidade, b.pedidos]; }));
  });

  // ------------------------------------------------------------ início
  if (!/^https:\/\//.test(URL_SB) || CHAVE.length < 20) { var e0 = $('#login-erro'); e0.textContent = 'Painel sem configuração do Supabase (assets/config.js).'; e0.hidden = false; }
  if ($('#tela-senha').hidden) { if (sessao()) entrar(); else mostrarLogin(); }
})();
