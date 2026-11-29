(function () {
  'use strict';
  var ROT = { entrada: 'Entrada', admitida: 'Admitida', em_comissao: 'Em comissão', debate: 'Em debate', votada_generalidade: 'Aprovada na generalidade, ainda em processo', votada_final: 'Votada', publicada: 'Publicada', encerrada: 'Encerrada' };
  var DEC = { aprovada: 'Aprovada', rejeitada: 'Rejeitada', retirada: 'Retirada', prejudicada: 'Prejudicada' };
  var PADRAO = { q: '', estado: '', tipo: '', autor: '', comissao: '', partido: '', posicao: 'favor', ordem: 'u', pp: '10', pag: '1' };
  var CAMPOS = { q: 'f-q', tipo: 'f-tipo', autor: 'f-autor', comissao: 'f-comissao', partido: 'f-vpartido', posicao: 'f-vposicao', ordem: 'f-ordem', pp: 'f-pp' };
  var el = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return n.toLocaleString('pt-PT'); };
  var norm = function (s) { return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var dados = [], pagina = 1, estadoSel = '', partidos = [];
  var chipsDef = []; try { chipsDef = JSON.parse(el('chips').getAttribute('data-estados') || '[]'); } catch (e) { chipsDef = []; }
  var estado = function (r) { return r.d ? (r.d === 'aprovada' && r.m === 'publicada' ? 'Aprovada e publicada' : DEC[r.d]) : (ROT[r.m] || 'Em curso'); };
  var data = function (s) { return s ? s.split('-').reverse().join('/') : ''; };
  var atrasar = function (f, ms) { var t; return function () { clearTimeout(t); t = setTimeout(f, ms); }; };
  var unicos = function (campo) { var m = {}; dados.forEach(function (r) { if (r[campo]) m[r[campo]] = 1; }); return Object.keys(m).sort(); };
  function opcoes(sel, lista) { lista.forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = v; sel.appendChild(o); }); }

  // ---------- estado <-> endereço (?estado=aprovada&pag=2): filtros e página sobrevivem ao "voltar" e podem ser partilhados
  function valores() {
    var v = { estado: estadoSel, pag: String(pagina) };
    Object.keys(CAMPOS).forEach(function (k) { v[k] = el(CAMPOS[k]).value; });
    return v;
  }
  function escreverEndereco() {
    var v = valores(), p = [];
    Object.keys(PADRAO).forEach(function (k) {
      if (k === 'posicao' && !v.partido) return;
      if (v[k] !== PADRAO[k]) p.push(encodeURIComponent(k) + '=' + encodeURIComponent(v[k]));
    });
    try { history.replaceState(null, '', location.pathname + (p.length ? '?' + p.join('&') : '') + location.hash); } catch (e) { /* ignorar */ }
  }
  function lerEndereco() {
    var p = new URLSearchParams(location.search);
    Object.keys(CAMPOS).forEach(function (k) {
      var c = el(CAMPOS[k]), v = p.get(k);
      if (v === null) return;
      if (k === 'q') { c.value = v.slice(0, 200); return; }
      if (Array.prototype.some.call(c.options, function (o) { return o.value === v; })) c.value = v;
    });
    var e = p.get('estado'); if (e && chipsDef.some(function (c) { return c[0] === e; })) estadoSel = e;
    var n = parseInt(p.get('pag'), 10); pagina = n > 0 ? n : 1;
  }

  function filtrar(ignorarEstado) {
    var v = valores(), q = norm(v.q).split(/\s+/).filter(Boolean);
    return dados.filter(function (r) {
      if (q.length) { var t = norm(r.ti); for (var i = 0; i < q.length; i++) if (t.indexOf(q[i]) < 0) return false; }
      if (!ignorarEstado && v.estado && (r.d || 'em_curso') !== v.estado) return false;
      if (v.tipo && r.t !== v.tipo) return false;
      if (v.autor) { if (v.autor === 'outros') { if (r.a.some(function (x) { return partidos.indexOf(x) >= 0; })) return false; } else if (r.a.indexOf(v.autor) < 0) return false; }
      if (v.comissao && r.c !== v.comissao) return false;
      if (v.partido && !(r.p[v.partido] && r.p[v.partido].indexOf(v.posicao) >= 0)) return false;
      return true;
    });
  }

  function chips(base) {
    var c = el('chips'); c.innerHTML = '';
    [['', 'Todas']].concat(chipsDef).forEach(function (d) {
      var n = d[0] ? base.filter(function (r) { return (r.d || 'em_curso') === d[0]; }).length : base.length;
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-pressed', estadoSel === d[0] ? 'true' : 'false');
      b.appendChild(document.createTextNode(d[1] + ' ')); var s = document.createElement('b'); s.textContent = fmt(n); b.appendChild(s);
      b.addEventListener('click', function () { estadoSel = d[0]; pagina = 1; mostrar(); });
      li.appendChild(b); c.appendChild(li);
    });
  }

  function botao(txt, alvo, desativado, rotulo, nav) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.disabled = desativado; b.setAttribute('aria-label', rotulo);
    b.addEventListener('click', function () { pagina = alvo; mostrar(true); }); nav.appendChild(b);
  }

  function mostrar(deslocar) {
    var v = valores(), pp = parseInt(v.pp, 10) || 10, ord = v.ordem;
    var porEstado = filtrar(true), L = filtrar(false).sort(function (a, b) { return (b[ord] || '').localeCompare(a[ord] || ''); });
    var paginas = Math.max(1, Math.ceil(L.length / pp)); if (pagina > paginas) pagina = paginas;
    var ini = (pagina - 1) * pp, fim = Math.min(ini + pp, L.length), ul = el('lista'), frag = document.createDocumentFragment();
    chips(porEstado);
    L.slice(ini, fim).forEach(function (r) {
      var li = document.createElement('li'), sc = r.d || 'em_curso';
      li.innerHTML = '<span class="selo ' + sc + '"></span> <span class="mut pequeno"></span><h3><a></a></h3><p class="mut pequeno"></p>';
      li.children[0].textContent = estado(r); li.children[1].textContent = r.t + ' ' + (r.n || '');
      var a = li.querySelector('a'); a.href = '/p/' + r.id + '/'; a.textContent = r.ti;
      li.children[3].textContent = 'Proponentes: ' + r.a.join(', ') + ' · Entrada: ' + data(r.e) + ' · Última fase: ' + data(r.u) + (r.c ? ' · ' + r.c : '');
      frag.appendChild(li);
    });
    ul.innerHTML = ''; ul.appendChild(frag);
    var filtrado = L.length !== dados.length;
    el('resumo').textContent = L.length
      ? 'A mostrar ' + fmt(ini + 1) + '–' + fmt(fim) + ' de ' + fmt(L.length) + (filtrado ? ' filtradas · ' + fmt(dados.length) + ' no total' : ' propostas')
      : 'Nenhuma proposta com estes filtros · ' + fmt(dados.length) + ' no total';
    var nav = el('pag'); nav.innerHTML = ''; nav.hidden = paginas < 2;
    if (paginas > 1) {
      botao('«', 1, pagina === 1, 'Primeira página', nav); botao('‹ Anterior', pagina - 1, pagina === 1, 'Página anterior', nav);
      var s = document.createElement('span'); s.className = 'atual'; s.textContent = 'Página ' + fmt(pagina) + ' de ' + fmt(paginas); nav.appendChild(s);
      botao('Seguinte ›', pagina + 1, pagina === paginas, 'Página seguinte', nav); botao('»', paginas, pagina === paginas, 'Última página', nav);
    }
    var ativos = Object.keys(PADRAO).some(function (k) { return k !== 'pp' && k !== 'pag' && !(k === 'posicao' && !v.partido) && valores()[k] !== PADRAO[k]; });
    el('f-limpar').hidden = !ativos;
    var posicaoOff = !v.partido; el('f-vposicao').disabled = posicaoOff; el('f-ajuda-voto').hidden = !posicaoOff;
    escreverEndereco();
    if (deslocar) { var r = el('resumo'); r.scrollIntoView({ block: 'center' }); r.focus({ preventScroll: true }); }
  }

  function limpar() {
    Object.keys(CAMPOS).forEach(function (k) { if (k !== 'pp') el(CAMPOS[k]).value = PADRAO[k]; });
    estadoSel = ''; pagina = 1; mostrar();
  }

  function iniciar(d) {
    dados = d; partidos = Array.prototype.map.call(el('f-autor').options, function (o) { return o.value; });
    opcoes(el('f-tipo'), unicos('t')); opcoes(el('f-comissao'), unicos('c'));
    lerEndereco();
    var reiniciar = function () { pagina = 1; mostrar(); };
    Object.keys(CAMPOS).forEach(function (k) { el(CAMPOS[k]).addEventListener(k === 'q' ? 'input' : 'change', k === 'q' ? atrasar(reiniciar, 220) : reiniciar); });
    el('f-limpar').addEventListener('click', limpar);
    var v = valores(); if (v.comissao || v.partido || v.ordem !== PADRAO.ordem) el('mais-filtros').open = true;
    mostrar();
  }
  fetch('/indice.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(iniciar, function () { el('resumo').textContent = 'Não foi possível carregar as propostas. Tente novamente mais tarde.'; });
})();
