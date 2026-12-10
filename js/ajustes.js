/* Aplica sobre el catálogo los cambios hechos desde el panel de administración (admin.html).
   Por ahora los cambios se guardan en este navegador; al publicar la web se conectan a una base de datos. */
(function () {
  'use strict';
  var base = window.BUDA_PRODUCTS || [];
  window.BUDA_BASE = base.map(function (p) { return JSON.parse(JSON.stringify(p)); });
  var a;
  try { a = JSON.parse(localStorage.getItem('buda.admin') || '{}'); } catch (e) { a = {}; }
  a.prods = a.prods || {}; a.nuevos = a.nuevos || []; a.cfg = a.cfg || {};
  window.BUDA_ADMIN = a;
  var todos = base.concat(a.nuevos.map(function (n) {
    return { id: n.id, u: '', n: n.n || 'Pieza nueva', p: n.p || 0, s: n.s || 0, sku: n.sku || '', im: n.im || [], d: n.d || '', c: n.c || [], m: n.m || [], rel: [], nuevo: true };
  }));
  todos.forEach(function (p) {
    var c = a.prods[p.id]; if (!c) return;
    ['n', 'p', 's', 'd', 'c', 'im', 'antes', 'oculto'].forEach(function (k) { if (c[k] !== undefined) p[k] = c[k]; });
  });
  window.BUDA_TODOS = todos;                                   // incluye ocultas: lo usa el panel
  window.BUDA_PRODUCTS = todos.filter(function (p) { return !p.oculto && p.im.length; });
  window.BUDA_CFG = a.cfg;
})();
