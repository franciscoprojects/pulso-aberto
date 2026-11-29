(function () {
  var PAGINA = 40;
  var ROT = { entrada: 'Entrada', admitida: 'Admitida', em_comissao: 'Em comissão', debate: 'Em debate', votada_generalidade: 'Aprovada na generalidade, ainda em processo', votada_final: 'Votada', publicada: 'Publicada', encerrada: 'Encerrada' };
  var DEC = { aprovada: 'Aprovada', rejeitada: 'Rejeitada', retirada: 'Retirada', prejudicada: 'Prejudicada' };
  var el = function (id) { return document.getElementById(id); };
  var norm = function (s) { return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var dados = [], filtrado = [], mostrados = 0;
  var estado = function (r) { return r.d ? (r.d === 'aprovada' && r.m === 'publicada' ? 'Aprovada e publicada' : DEC[r.d]) : (ROT[r.m] || 'Em curso'); };
  var data = function (s) { return s ? s.split('-').reverse().join('/') : ''; };
  var tipos = function () { var m = {}; dados.forEach(function (r) { m[r.t] = 1; }); return Object.keys(m).sort(); };
  var comissoes = function () { var m = {}; dados.forEach(function (r) { if (r.c) m[r.c] = 1; }); return Object.keys(m).sort(); };
  function atrasar(f, ms) { var t; return function () { clearTimeout(t); t = setTimeout(f, ms); }; }
  function opcoes(sel, lista) { lista.forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = v; sel.appendChild(o); }); }
  function aplicar() {
    var q = norm(el('f-q').value).split(/\s+/).filter(Boolean), es = el('f-estado').value, ti = el('f-tipo').value, au = el('f-autor').value, co = el('f-comissao').value, vp = el('f-vpartido').value, vo = el('f-vposicao').value, ord = el('f-ordem').value;
    var partidos = Array.prototype.map.call(el('f-autor').options, function (o) { return o.value; });
    filtrado = dados.filter(function (r) {
      if (q.length) { var t = norm(r.ti); for (var i = 0; i < q.length; i++) if (t.indexOf(q[i]) < 0) return false; }
      if (es && (r.d || 'em_curso') !== es) return false;
      if (ti && r.t !== ti) return false;
      if (au) { if (au === 'outros') { if (r.a.some(function (x) { return partidos.indexOf(x) >= 0; })) return false; } else if (r.a.indexOf(au) < 0) return false; }
      if (co && r.c !== co) return false;
      if (vp && !(r.p[vp] && r.p[vp].indexOf(vo) >= 0)) return false;
      return true;
    }).sort(function (a, b) { return (b[ord] || '').localeCompare(a[ord] || ''); });
    mostrados = 0; el('lista').innerHTML = ''; mais();
    el('resumo').textContent = filtrado.length + ' de ' + dados.length + ' propostas' + (filtrado.length === 0 ? '. Nenhuma proposta com estes filtros.' : '.');
  }
  function mais() {
    var frag = document.createDocumentFragment();
    filtrado.slice(mostrados, mostrados + PAGINA).forEach(function (r) {
      var li = document.createElement('li'), sc = r.d || 'em_curso';
      li.innerHTML = '<span class="selo ' + sc + '"></span> <span class="mut pequeno"></span><h3><a></a></h3><p class="mut pequeno"></p>';
      li.children[0].textContent = estado(r); li.children[1].textContent = r.t + ' ' + (r.n || '');
      var a = li.querySelector('a'); a.href = '/p/' + r.id + '/'; a.textContent = r.ti;
      li.children[3].textContent = 'Proponentes: ' + r.a.join(', ') + ' · Entrada: ' + data(r.e) + ' · Última fase: ' + data(r.u) + (r.c ? ' · ' + r.c : '');
      frag.appendChild(li);
    });
    el('lista').appendChild(frag); mostrados += PAGINA; el('mais').hidden = mostrados >= filtrado.length;
  }
  fetch('/indice.json').then(function (r) { return r.json(); }).then(function (d) {
    dados = d; opcoes(el('f-tipo'), tipos()); opcoes(el('f-comissao'), comissoes());
    ['f-q', 'f-estado', 'f-tipo', 'f-autor', 'f-comissao', 'f-vpartido', 'f-vposicao', 'f-ordem'].forEach(function (id) { el(id).addEventListener(id === 'f-q' ? 'input' : 'change', id === 'f-q' ? atrasar(aplicar, 220) : aplicar); });
    function posicao() { var t = !el('f-vpartido').value; el('f-vposicao').disabled = t; el('f-ajuda-voto').hidden = !t; }
    el('f-vpartido').addEventListener('change', posicao); posicao();
    el('f-limpar').addEventListener('click', function () { setTimeout(function () { posicao(); aplicar(); }, 0); }); el('mais').addEventListener('click', mais); aplicar();
  }).catch(function () { el('resumo').textContent = 'Não foi possível carregar as propostas. Tente novamente mais tarde.'; });
})();
