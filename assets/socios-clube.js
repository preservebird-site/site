// PRESERVE — Aba "Sócios do Clube": lê AO VIVO o sistema "Clube — Gestão de Associados" (Netlify).
// Só leitura. Não copia nada para o banco do site. Usa o login do próprio sistema do Clube.
(function () {
  var CRM_URL = 'https://ysadqucgfbchxvpjmfkv.supabase.co';
  var CRM_CHAVE = 'sb_publishable_R-a1PQ56xMsAoVm9catD0Q__cjs7ogA';
  var CRM_SITE = 'https://preservebird.netlify.app/';
  var SESSAO = 'preserve_clube_sessao';
  var SOCIOS = [];
  var CARREGADO = false;      // já leu os sócios nesta visita
  var LOGIN_PENDENTE = null;  // login silencioso em andamento

  function $(s) { return document.querySelector(s); }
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
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function dig(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function dataBR(v) { v = String(v || '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split('-').reverse().join('/') : (v || ''); }
  function zap(t) { var d = dig(t); if (d.length === 10 || d.length === 11) d = '55' + d; return 'https://wa.me/' + d; }

  function sessao() { try { return JSON.parse(localStorage.getItem(SESSAO) || 'null'); } catch (e) { return null; } }
  function guardar(j) {
    var s = { access_token: j.access_token, refresh_token: j.refresh_token, expira: Date.now() + (j.expires_in || 3600) * 1000, email: (j.user && j.user.email) || '' };
    try { localStorage.setItem(SESSAO, JSON.stringify(s)); } catch (e) {}
    return s;
  }
  function sairClube() { try { localStorage.removeItem(SESSAO); } catch (e) {} }

  async function auth(tipo, corpo) {
    var r = await fetch(CRM_URL + '/auth/v1/token?grant_type=' + tipo, { method: 'POST', headers: { apikey: CRM_CHAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok) throw new Error(/invalid login/i.test(j.error_description || j.msg || '') ? 'E-mail ou senha do sistema do Clube incorretos.' : (j.error_description || j.msg || 'Falha no login do sistema do Clube.'));
    return guardar(j);
  }
  async function token() {
    var s = sessao(); if (!s) return null;
    if (Date.now() < s.expira - 60000) return s.access_token;
    try { return (await auth('refresh_token', { refresh_token: s.refresh_token })).access_token; } catch (e) { sairClube(); return null; }
  }

  // ---------- tela ----------
  function mostrarLoginClube(msg) {
    $('#clube-login').hidden = false; $('#clube-conteudo').hidden = true;
    var e = $('#clube-erro'); e.hidden = !msg; e.textContent = msg || '';
  }
  async function carregar() {
    var t = await token();
    if (!t) { mostrarLoginClube(''); return; }
    $('#clube-login').hidden = true; $('#clube-conteudo').hidden = false;
    $('#aba-socios .carregando').hidden = false;
    try {
      var r = await fetch(CRM_URL + '/rest/v1/associados?select=*&order=nro_socio.asc', { headers: { apikey: CRM_CHAVE, Authorization: 'Bearer ' + t } });
      if (r.status === 401) { sairClube(); mostrarLoginClube('Sessão do sistema do Clube expirou. Entre de novo.'); return; }
      if (!r.ok) throw new Error('Não consegui ler os sócios do sistema do Clube (erro ' + r.status + ').');
      SOCIOS = await r.json(); CARREGADO = true;
      $('#clube-quem').textContent = 'Conectado ao sistema do Clube como ' + ((sessao() || {}).email || '') + ' · dados ao vivo, só leitura';
      desenhar();
    } catch (e) {
      $('#clube-vazio').hidden = false; $('#clube-vazio').textContent = e.message;
    } finally { $('#aba-socios .carregando').hidden = true; }
  }

  function filtrados() {
    var q = norm($('#f-soc-busca').value), qd = dig($('#f-soc-busca').value), sit = $('#f-soc-sit').value, cat = $('#f-soc-cat').value;
    return SOCIOS.filter(function (a) {
      if (sit && a.situacao !== sit) return false;
      if (cat && a.categoria !== cat) return false;
      if (!q) return true;
      var txt = norm([a.nro_socio, a.nome_civil, a.nome_social, a.apelido, a.cidade, a.uf, a.email].join(' '));
      return txt.indexOf(q) > -1 || (qd.length >= 3 && dig(a.cpf).indexOf(qd) > -1);
    });
  }
  function opcoes(sel, valores) {
    var atual = sel.value, prim = sel.options[0];
    sel.innerHTML = ''; sel.appendChild(prim);
    valores.forEach(function (v) { var o = el('option', { value: v, texto: v }); if (v === atual) o.selected = true; sel.appendChild(o); });
  }
  function campo(rot, val) { return el('div', {}, [el('small', { texto: rot }), el('span', { texto: val == null || val === '' ? '—' : String(val) })]); }

  function desenhar() {
    var unicos = function (k) { var m = {}; SOCIOS.forEach(function (a) { if (a[k]) m[a[k]] = 1; }); return Object.keys(m).sort(); };
    opcoes($('#f-soc-sit'), unicos('situacao'));
    opcoes($('#f-soc-cat'), unicos('categoria'));
    var res = $('#resumo-soc'); res.innerHTML = '';
    res.appendChild(el('span', { classe: 'chip', texto: 'Total: ' + SOCIOS.length }));
    unicos('situacao').forEach(function (s) {
      var n = SOCIOS.filter(function (a) { return a.situacao === s; }).length;
      res.appendChild(el('span', { classe: 'chip st-' + norm(s).replace(/\s+/g, '-'), texto: s + ': ' + n }));
    });
    var lista = filtrados(), tb = $('#tab-soc tbody'); tb.innerHTML = '';
    $('#clube-vazio').hidden = lista.length > 0;
    $('#clube-vazio').textContent = SOCIOS.length ? 'Nenhum sócio encontrado com esses filtros.' : 'Nenhum sócio retornado. Confira se este usuário enxerga os sócios em ' + CRM_SITE;
    $('#total-soc').textContent = lista.length + ' sócio(s) na lista';
    lista.forEach(function (a) {
      var tel = a.whatsapp || a.celular || '';
      var end = [a.endereco, a.numero, a.complemento].filter(Boolean).join(', ') + (a.bairro ? ' – ' + a.bairro : '');
      var det = el('tr', { classe: 'detalhe', hidden: '' }, [el('td', { colspan: '8' }, [el('div', { classe: 'grade-det' }, [
        campo('CPF', a.cpf), campo('RG', [a.rg, a.rg_emissor].filter(Boolean).join(' ')), campo('Nascimento', dataBR(a.nascimento)), campo('Sexo', a.sexo),
        campo('E-mail', a.email), campo('Endereço', end), campo('CEP', a.cep), campo('Cidade/UF', [a.cidade, a.uf].filter(Boolean).join('/')),
        campo('Filiação', dataBR(a.data_filiacao)), campo('Acesso', a.acesso), campo('Repassado à FOB', a.repassado_fob ? 'Sim' + (a.repassado_fob_em ? ' em ' + dataBR(a.repassado_fob_em) : '') : 'Não'), campo('Apelido / nome social', a.apelido || a.nome_social)
      ])])]);
      var btn = el('button', { classe: 'btn-det', type: 'button', texto: 'Ver', onclick: function () { det.hidden = !det.hidden; btn.textContent = det.hidden ? 'Ver' : 'Fechar'; } });
      tb.appendChild(el('tr', {}, [
        el('td', { classe: 'mono', texto: a.nro_socio || '—' }),
        el('td', {}, [el('strong', { texto: a.nome_civil || '' })]),
        el('td', { texto: a.categoria || '—' }),
        el('td', {}, [el('span', { classe: 'chip st-' + norm(a.situacao).replace(/\s+/g, '-'), texto: a.situacao || '—' })]),
        el('td', { texto: a.cidade ? a.cidade + '/' + (a.uf || '') : '—' }),
        el('td', {}, [tel ? el('a', { href: zap(tel), target: '_blank', rel: 'noopener', texto: tel }) : '—']),
        el('td', { texto: a.ano_taxa || '—' }),
        el('td', {}, [btn])
      ]));
      tb.appendChild(det);
    });
  }

  function csv() {
    var esc = function (v) { v = v == null ? '' : String(v); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var cab = ['Nº sócio', 'Nome', 'Categoria', 'Situação', 'Ano taxa', 'CPF', 'RG', 'Nascimento', 'Sexo', 'E-mail', 'Celular', 'WhatsApp', 'Endereço', 'Número', 'Complemento', 'Bairro', 'CEP', 'Cidade', 'UF', 'Filiação', 'Repassado FOB'];
    var lin = filtrados().map(function (a) { return [a.nro_socio, a.nome_civil, a.categoria, a.situacao, a.ano_taxa, a.cpf, a.rg, dataBR(a.nascimento), a.sexo, a.email, a.celular, a.whatsapp, a.endereco, a.numero, a.complemento, a.bairro, a.cep, a.cidade, a.uf, dataBR(a.data_filiacao), a.repassado_fob ? 'Sim' : 'Não']; });
    var txt = '﻿' + [cab].concat(lin).map(function (l) { return l.map(esc).join(';'); }).join('\r\n');
    var a = el('a', { href: URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })), download: 'socios-clube-' + new Date().toISOString().slice(0, 10) + '.csv' });
    document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------- eventos ----------
  $('#form-clube').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var b = this.querySelector('button[type=submit]'); b.disabled = true;
    try { await auth('password', { email: $('#clube-email').value.trim().toLowerCase(), password: $('#clube-senha').value }); $('#clube-senha').value = ''; await carregar(); }
    catch (e) { mostrarLoginClube(e.message); }
    finally { b.disabled = false; }
  });
  ['#f-soc-busca', '#f-soc-sit', '#f-soc-cat'].forEach(function (s) { $(s).addEventListener('input', desenhar); });
  $('#exp-soc').addEventListener('click', csv);
  $('#clube-sair').addEventListener('click', function () { sairClube(); SOCIOS = []; CARREGADO = false; mostrarLoginClube(''); });
  $('#sair').addEventListener('click', function () { sairClube(); SOCIOS = []; CARREGADO = false; });

  // Lista de sócios para outras abas (ex.: identificar o nº do sócio pelo CPF nos pedidos).
  // Retorna null se não estiver conectado ao sistema do Clube.
  async function obterSocios(forcar) {
    if (LOGIN_PENDENTE) { try { await LOGIN_PENDENTE; } catch (e) {} }
    if (CARREGADO && !forcar) return SOCIOS;
    var t = await token(); if (!t) return null;
    try {
      var r = await fetch(CRM_URL + '/rest/v1/associados?select=*&order=nro_socio.asc', { headers: { apikey: CRM_CHAVE, Authorization: 'Bearer ' + t } });
      if (!r.ok) return null;
      SOCIOS = await r.json(); CARREGADO = true; return SOCIOS;
    } catch (e) { return null; }
  }   // sair do painel também desconecta do Clube

  window.SociosClube = {
    carregar: carregar,
    obterSocios: obterSocios,
    // tenta entrar no Clube com o mesmo e-mail/senha do painel (se forem iguais, não pede de novo)
    loginSilencioso: function (email, senha) {
      if (sessao()) return;
      LOGIN_PENDENTE = auth('password', { email: email, password: senha }).catch(function () {}).then(function () { LOGIN_PENDENTE = null; });
    }
  };
})();
