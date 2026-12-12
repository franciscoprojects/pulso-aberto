(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var raiz = document.documentElement;

  // ---------- Separadores: o estado vive no endereço (#propostas / #a-seguir), por isso "voltar" funciona
  var barra = $('#separadores');
  if (barra) {
    var tabs = Array.prototype.slice.call(barra.querySelectorAll('[role="tab"]'));
    var seleciona = function (nome) {
      tabs.forEach(function (t) {
        var on = t.id === 't-' + nome, p = document.getElementById(t.getAttribute('aria-controls'));
        t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1; p.hidden = !on;
      });
    };
    var doEndereco = function () { seleciona(location.hash === '#a-seguir' ? 'a-seguir' : 'propostas'); };
    raiz.classList.add('tabs-js'); barra.hidden = false;
    tabs.forEach(function (t) { t.addEventListener('click', function () { var h = '#' + t.id.slice(2); if (location.hash !== h) location.hash = h; }); });
    barra.addEventListener('keydown', function (e) {
      var i = tabs.indexOf(document.activeElement);
      if (i < 0 || ['ArrowLeft', 'ArrowRight', 'Home', 'End'].indexOf(e.key) < 0) return;
      var j = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
      e.preventDefault(); tabs[j].focus(); location.hash = '#' + tabs[j].id.slice(2);
    });
    window.addEventListener('hashchange', doEndereco); doEndereco();
  }

  // ---------- Números do topo: contagem até ao valor (os valores finais já estão no HTML; sem JS ou com "reduzir movimento" não há animação)
  (function () {
    var dds = document.querySelectorAll('.numeros dd[data-n]');
    if (!dds.length || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var t0 = null, DUR = 1100;
    var passo = function (t) {
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / DUR), e = 1 - Math.pow(1 - k, 3);
      Array.prototype.forEach.call(dds, function (d) { d.textContent = Math.round(Number(d.getAttribute('data-n')) * e).toLocaleString('pt-PT'); });
      if (k < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  })();

  // ---------- Carrossel: sempre em andamento (3 s por frase); pára ao pairar/focar e com "reduzir movimento"
  var car = $('#car'), slides = car ? Array.prototype.slice.call(car.querySelectorAll('.slide')) : [], pontos = $('#dots');
  if (car && slides.length > 1 && pontos) {
    var i = 0, tm = null, MS = 3000;
    var reduzido = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var cx = car.querySelector('.slides');
    car.classList.add('js'); pontos.hidden = false;
    slides.forEach(function (_, k) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Frase ' + (k + 1) + ' de ' + slides.length);
      b.addEventListener('click', function () { ir(k); }); pontos.appendChild(b);
    });
    var ir = function (k) {
      i = (k + slides.length) % slides.length;
      slides.forEach(function (s, j) { s.classList.toggle('on', j === i); });
      Array.prototype.forEach.call(pontos.children, function (b, j) { b.setAttribute('aria-current', j === i ? 'true' : 'false'); });
    };
    var parar = function () { clearInterval(tm); tm = null; cx.setAttribute('aria-live', 'polite'); };
    var arrancar = function () { clearInterval(tm); tm = null; cx.setAttribute('aria-live', 'off'); if (!reduzido) tm = setInterval(function () { if (!document.hidden) ir(i + 1); }, MS); else cx.setAttribute('aria-live', 'polite'); };
    car.addEventListener('mouseenter', parar); car.addEventListener('mouseleave', arrancar);
    car.addEventListener('focusin', parar); car.addEventListener('focusout', arrancar);
    ir(0); arrancar();
  }
})();
