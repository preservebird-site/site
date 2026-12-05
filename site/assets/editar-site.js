// PRESERVE — Painel: aba "Editar site" (somente ADM)
//   * Corpo diretor: incluir, alterar, reordenar e remover cargos
//   * Links para editar os textos de cada página (modo edição)
//   * Últimas alterações, com "voltar ao original"
(function () {
  var raiz = document.getElementById('aba-editar');
  if (!raiz) return;
  var CARGOS = JSON.parse(raiz.getAttribute('data-cargos') || '[]');
  var PADRAO = JSON.parse(raiz.getAttribute('data-diretoria') || '[]');
  var api = null, aviso = null;
  var lista = [];

  function $(s) { return raiz.querySelector(s); }
  function el(tag, attrs, filhos) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (k === 'texto') e.textContent = v == null ? '' : String(v);
      else if (k === 'classe') e.className = v;
      else if (k === 'valor') e.value = v == null ? '' : v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    });
    (filhos || []).forEach(function (f) { if (f != null) e.appendChild(typeof f === 'string' ? document.createTextNode(f) : f); });
    return e;
  }
  function dataHora(v) { return v ? new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''; }
  function semTags(h) { var d = document.createElement('div'); d.innerHTML = String(h || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ''); return d.textContent || ''; }

  // ------------------------------------------------ corpo diretor
  function lerLinhas() {
    return Array.prototype.map.call($('#dir-linhas').children, function (tr) {
      var sel = tr.querySelector('select'), outro = tr.querySelector('.dir-outro');
      return {
        cargo: (sel.value === '__outro' ? outro.value : sel.value).trim(),
        nome: tr.querySelector('.dir-nome').value.trim(),
        email: tr.querySelector('.dir-email').value.trim().toLowerCase()
      };
    });
  }
  function desenharDiretoria() {
    var tb = $('#dir-linhas'); tb.innerHTML = '';
    lista.forEach(function (d, i) {
      var conhecido = CARGOS.indexOf(d.cargo) > -1;
      var sel = el('select', { 'aria-label': 'Cargo' }, [el('option', { value: '', texto: 'Escolha o cargo…' })]
        .concat(CARGOS.map(function (c) { return el('option', { value: c, texto: c }); }))
        .concat([el('option', { value: '__outro', texto: 'Outro (digitar)…' })]));
      sel.value = d.cargo ? (conhecido ? d.cargo : '__outro') : '';
      var outro = el('input', { classe: 'dir-outro', placeholder: 'Nome do cargo', valor: conhecido ? '' : d.cargo });
      outro.hidden = sel.value !== '__outro';
      sel.addEventListener('change', function () { outro.hidden = sel.value !== '__outro'; if (!outro.hidden) outro.focus(); });
      var mover = function (delta) { lista = lerLinhas(); var j = i + delta; if (j < 0 || j >= lista.length) return; var t = lista[i]; lista[i] = lista[j]; lista[j] = t; desenharDiretoria(); };
      tb.appendChild(el('tr', {}, [
        el('td', {}, [sel, outro]),
        el('td', {}, [el('input', { classe: 'dir-nome', placeholder: 'Nome completo', valor: d.nome })]),
        el('td', {}, [el('input', { classe: 'dir-email', type: 'email', placeholder: 'e-mail (opcional)', valor: d.email })]),
        el('td', { classe: 'dir-acoes' }, [
          el('button', { type: 'button', classe: 'btn-det', title: 'Subir', texto: '↑', onclick: function () { mover(-1); } }),
          el('button', { type: 'button', classe: 'btn-det', title: 'Descer', texto: '↓', onclick: function () { mover(1); } }),
          el('button', { type: 'button', classe: 'btn-det remover', title: 'Remover', texto: '✕', onclick: function () { lista = lerLinhas(); lista.splice(i, 1); desenharDiretoria(); } })
        ])
      ]));
    });
    $('#dir-vazio').hidden = lista.length > 0;
  }
  async function salvarDiretoria() {
    var nova = lerLinhas().filter(function (d) { return d.cargo || d.nome || d.email; });
    for (var i = 0; i < nova.length; i++) {
      var d = nova[i];
      if (!d.cargo || !d.nome) { aviso('Linha ' + (i + 1) + ': preencha o cargo e o nome.', 'vermelho'); return; }
      if (d.email && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(d.email)) { aviso('Linha ' + (i + 1) + ': e-mail inválido.', 'vermelho'); return; }
    }
    var b = $('#dir-salvar'); b.disabled = true;
    try {
      await api('conteudo_site?on_conflict=chave', { metodo: 'POST', corpo: [{ chave: 'diretoria', pagina: 'diretoria', valor: { lista: nova } }], prefer: 'resolution=merge-duplicates,return=minimal' });
      lista = nova; desenharDiretoria();
      aviso('Corpo diretor salvo. Já aparece no site.');
      carregarHistorico();
    } catch (e) { aviso(e.message, 'vermelho'); }
    finally { b.disabled = false; }
  }

  // ------------------------------------------------ últimas alterações
  async function carregarHistorico() {
    var tb = $('#hist-linhas'); tb.innerHTML = '';
    var linhas = await api('conteudo_site?select=chave,pagina,valor,atualizado_em,atualizado_por&order=atualizado_em.desc&limit=30');
    $('#hist-vazio').hidden = linhas.length > 0;
    linhas.forEach(function (l) {
      var v = l.valor || {}, txt;
      if (l.chave === 'diretoria') txt = 'Corpo diretor (' + (v.lista || []).length + ' cargos)';
      else if (v.oculto) txt = '🚫 Bloco ocultado';
      else if (v.secao) txt = '➕ Seção nova: ' + (semTags(v.secao.titulo) || semTags(v.secao.texto) || '(sem texto)') + (v.secao.img ? ' · com imagem' : '');
      else if (v.src) txt = '🖼 Imagem trocada';
      else txt = semTags(v.html || v.texto);
      var pag = l.pagina === 'geral' ? 'Rodapé (todas)' : l.pagina;
      tb.appendChild(el('tr', {}, [
        el('td', {}, [el('a', { href: (l.pagina === 'geral' ? 'index' : l.pagina) + '.html?editar=1', target: '_blank', rel: 'noopener', texto: pag })]),
        el('td', { texto: txt.length > 110 ? txt.slice(0, 110) + '…' : txt }),
        el('td', { classe: 'contador', texto: dataHora(l.atualizado_em) + (l.atualizado_por ? ' · ' + l.atualizado_por : '') }),
        el('td', {}, [el('button', { type: 'button', classe: 'btn-det', texto: (l.valor && l.valor.secao) ? 'Excluir seção' : 'Voltar ao original', onclick: async function () {
          if (!confirm((l.valor && l.valor.secao) ? 'Excluir esta seção nova do site?' : 'Desfazer esta alteração e voltar ao original do site?')) return;
          try {
            await api('conteudo_site?chave=eq.' + encodeURIComponent(l.chave), { metodo: 'DELETE' });
            if (l.chave === 'diretoria') { lista = PADRAO.slice(); desenharDiretoria(); }
            aviso('Voltou ao original.'); carregarHistorico();
          } catch (e) { aviso(e.message, 'vermelho'); }
        } })])
      ]));
    });
  }

  async function carregar() {
    var r = await api('conteudo_site?select=valor&chave=eq.diretoria');
    lista = (r[0] && r[0].valor && Array.isArray(r[0].valor.lista)) ? r[0].valor.lista : PADRAO.slice();
    desenharDiretoria();
    await carregarHistorico();
  }

  $('#dir-incluir').addEventListener('click', function () { lista = lerLinhas(); lista.push({ cargo: '', nome: '', email: '' }); desenharDiretoria(); var u = $('#dir-linhas').lastChild; if (u) u.querySelector('select').focus(); });
  $('#dir-salvar').addEventListener('click', salvarDiretoria);

  window.EditarSite = {
    iniciar: function (fnApi, fnAviso) { api = fnApi; aviso = fnAviso; },
    carregar: carregar
  };
})();
