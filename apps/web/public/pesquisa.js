(function () {
  'use strict';
  var abrir = document.getElementById('pesq-abrir'), dlg = document.getElementById('pesq-dlg');
  if (!abrir || !dlg) return;
  if (typeof dlg.showModal !== 'function') { abrir.hidden = true; return; }
  var q = document.getElementById('pesq-q'), res = document.getElementById('pesq-res'), msg = document.getElementById('pesq-msg'), fechar = document.getElementById('pesq-fechar');
  var dados = null, falhou = false;
  var norm = function (x) { return (x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  function carregar() {
    if (dados || falhou) return Promise.resolve();
    return fetch('/indice.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (d) { dados = d; }, function () { falhou = true; });
  }
  function mostrar() {
    res.innerHTML = '';
    if (falhou) { msg.textContent = 'Não foi possível carregar as propostas. Tente novamente mais tarde.'; return; }
    if (!dados) { msg.textContent = 'A carregar…'; return; }
    var ws = norm(q.value).split(/\s+/).filter(Boolean);
    if (!ws.length) { msg.textContent = 'Escreva uma palavra do título, a comissão ou o número da proposta.'; return; }
    var achados = dados.filter(function (r) { var t = norm(r.ti + ' ' + r.t + ' ' + r.n + ' ' + (r.c || '')); return ws.every(function (w) { return t.indexOf(w) >= 0; }); });
    msg.textContent = achados.length ? (achados.length > 8 ? 'A mostrar 8 de ' + achados.length + ' propostas. Afine a pesquisa para ver as outras.' : achados.length + (achados.length === 1 ? ' proposta' : ' propostas')) : 'Nada encontrado. Tente outra palavra ou o número da proposta.';
    var frag = document.createDocumentFragment();
    achados.slice(0, 8).forEach(function (r) {
      var li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('small'), b = document.createElement('b');
      a.href = '/p/' + r.id + '/'; s.textContent = r.t + ' ' + (r.n || '') + (r.c ? ' · ' + r.c : ''); b.textContent = r.ti.replace(/\s+/g, ' ').trim();
      a.appendChild(s); a.appendChild(b); li.appendChild(a); frag.appendChild(li);
    });
    res.appendChild(frag);
  }
  function abrirJanela() {
    if (dlg.open) return;
    dlg.showModal(); q.focus(); mostrar();
    carregar().then(mostrar);
  }
  abrir.addEventListener('click', abrirJanela);
  fechar.addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', function () { abrir.focus(); });
  q.addEventListener('input', mostrar);
  q.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { var a = res.querySelector('a'); if (a) { e.preventDefault(); a.focus(); } }
    if (e.key === 'Enter') { var p = res.querySelector('a'); if (p) location.href = p.href; }
  });
  res.addEventListener('keydown', function (e) {
    var a = document.activeElement; if (!a || a.tagName !== 'A') return;
    var li = a.parentNode, alvo = e.key === 'ArrowDown' ? li.nextElementSibling : e.key === 'ArrowUp' ? li.previousElementSibling : null;
    if (e.key === 'ArrowUp' && !alvo) { e.preventDefault(); q.focus(); return; }
    if (alvo) { e.preventDefault(); alvo.querySelector('a').focus(); }
  });
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); abrirJanela(); }
  });
})();
