/* Buda — panel de administración (versión de prueba).
   Guarda los cambios en este navegador (localStorage 'buda.admin'); js/ajustes.js los aplica en la tienda. */
(function () {
  'use strict';

  var CDN = 'https://cfluna.com/buda.com.uy/cdn/files/tmp/compressed/thumbs/';
  var DEF = { brilli3x2: true, envioGratisDesde: 3000, envioMontevideo: 180, envioInterior: 200, transferenciaPct: 0 };
  var CATS = window.BUDA_CATS || [];
  var A = window.BUDA_ADMIN;                 // { prods: {id: cambios}, nuevos: [], cfg: {} }
  var TODOS = window.BUDA_TODOS;             // catálogo con los cambios aplicados (incluye ocultas)
  var BASE = {};
  (window.BUDA_BASE || []).forEach(function (p) { BASE[p.id] = p; });
  var porId = {};
  TODOS.forEach(function (p) { porId[p.id] = p; });

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function precio(n) { return '$' + Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function plano(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function mini(f) { return /^(data:|https?:|blob:)/.test(f) ? f : CDN + f; }
  function fotoDe(p) { return p.im[0] ? '<img src="' + mini(p.im[0]) + '" alt="" loading="lazy">' : '<span class="sinfoto">Sin foto</span>'; }
  function cfg(k) { return A.cfg[k] !== undefined ? A.cfg[k] : DEF[k]; }

  // Categorías como lista plana: [slug, nombre, slugs que le corresponden a la pieza]
  var OPC = [];
  CATS.forEach(function (c) {
    if (c[0] === 'outlet') return;
    if (!c[3].length) OPC.push([c[0], c[1], [c[0]]]);
    c[3].forEach(function (s) { OPC.push([s[0], c[1] + ' · ' + s[1], [c[0], s[0]]]); });
  });
  // Categorías donde una pieza puede estar además de en la suya (Nuevos ingresos, Caravanas nueva)
  var EXTRA = CATS.filter(function (c) { return c[4]; }).map(function (c) { return c[0]; });
  function catDe(p) {
    var mejor = null, extra = null;
    OPC.forEach(function (o) {
      if (p.c.indexOf(o[0]) < 0) return;
      if (EXTRA.indexOf(o[0]) > -1) { extra = extra || o; return; }
      if (!mejor || o[0].length > mejor[0].length) mejor = o;
    });
    return mejor || extra;
  }

  /* ---------- Guardar ---------- */
  function guardar(msg) {
    try { localStorage.setItem('buda.admin', JSON.stringify(A)); }
    catch (e) { aviso('No hay más espacio en este dispositivo para guardar fotos. Quitá alguna foto cargada y probá de nuevo.', true); return false; }
    if (msg) aviso(msg);
    return true;
  }
  function cambiar(p, datos) {
    var c = A.prods[p.id] || (A.prods[p.id] = {});
    Object.keys(datos).forEach(function (k) { c[k] = datos[k]; p[k] = datos[k]; });
  }
  var tAviso;
  function aviso(t, malo) {
    var el = $('#toast'); el.textContent = t; el.className = 'toast is-on' + (malo ? ' is-malo' : '');
    clearTimeout(tAviso); tAviso = setTimeout(function () { el.className = 'toast'; }, malo ? 6000 : 2200);
  }
  function confirmar(titulo, texto, si, alAceptar) {
    $('#confTit').textContent = titulo; $('#confTxt').textContent = texto; $('#confSi').textContent = si;
    var d = $('#conf');
    d.onclose = function () { if (d.returnValue === 'si') alAceptar(); };
    d.returnValue = 'no'; d.showModal();
  }

  /* ---------- Resumen y métricas ---------- */
  function pintarResumen() {
    var vis = TODOS.filter(function (p) { return !p.oculto; });
    var con = vis.filter(function (p) { return p.s > 0; });
    var poco = vis.filter(function (p) { return p.s > 0 && p.s <= 2; });
    var unidades = con.reduce(function (t, p) { return t + p.s; }, 0);
    var valor = con.reduce(function (t, p) { return t + p.s * p.p; }, 0);
    var cifras = [
      [vis.length, 'Piezas publicadas', 'todas'], [con.length, 'Con stock', 'todas'], [vis.length - con.length, 'Sin stock', 'sin'],
      [poco.length, 'Poco stock', 'poco'], [unidades, 'Unidades en total', ''], [precio(valor), 'Valor del stock a precio de lista', '']
    ];
    $('#cifras').innerHTML = cifras.map(function (c) {
      return c[2] ? '<button class="cifra" data-ir="' + c[2] + '"><b>' + c[0] + '</b><span>' + c[1] + '</span></button>' : '<div class="cifra"><b>' + c[0] + '</b><span>' + c[1] + '</span></div>';
    }).join('');

    $('#porCat').innerHTML = CATS.filter(function (c) { return c[0] !== 'outlet'; }).map(function (c) {
      var de = vis.filter(function (p) { return p.c.indexOf(c[0]) > -1; }), ok = de.filter(function (p) { return p.s > 0; }).length;
      if (!de.length) return '';
      return '<div class="barra-f"><span>' + esc(c[1]) + '</span><div class="barra-f__v"><i style="width:' + Math.round(ok / de.length * 100) + '%"></i></div><b>' + ok + ' de ' + de.length + '</b></div>';
    }).join('');

    $('#porAgotar').innerHTML = poco.length ? poco.sort(function (a, b) { return a.s - b.s; }).slice(0, 12).map(filaMini).join('') +
      (poco.length > 12 ? '<button class="enlace" data-ir="poco">Ver las ' + poco.length + '</button>' : '') : '<p class="vacio">Ninguna pieza con poco stock.</p>';

    var n = Object.keys(A.prods).length + Object.keys(A.cfg).length, nu = A.nuevos.length;
    $('#cambiosTxt').textContent = n || nu ? 'Hay cambios guardados en este dispositivo: ' + Object.keys(A.prods).length + ' piezas modificadas, ' + nu + ' piezas nuevas.' : 'Todavía no hiciste cambios.';
    $('#btnDeshacer').disabled = !(n || nu);
  }
  function filaMini(p) {
    return '<div class="mini__f"><div class="mini__foto">' + fotoDe(p) + '</div><button class="mini__nom" data-editar="' + p.id + '">' + esc(p.n) + '</button>' +
      '<span class="mini__dato">' + (p.antes > p.p ? '<s>' + precio(p.antes) + '</s> ' + precio(p.p) : p.s + (p.s === 1 ? ' unidad' : ' unidades')) + '</span></div>';
  }

  /* ---------- Lista de piezas ---------- */
  var estado = 'todas', tope = 40;
  function filtradas() {
    var q = plano($('#fBuscar').value.trim()), cat = $('#fCat').value;
    return TODOS.filter(function (p) {
      if (estado === 'ocultas') { if (!p.oculto) return false; }
      else if (estado === 'sin' && !(p.s <= 0 && !p.oculto)) return false;
      else if (estado === 'poco' && !(p.s > 0 && p.s <= 2 && !p.oculto)) return false;
      else if (estado === 'oferta' && !(p.antes > p.p)) return false;
      if (cat && p.c.indexOf(cat) < 0) return false;
      if (q && plano(p.n + ' ' + (p.sku || '')).indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return (b.nuevo ? 1 : 0) - (a.nuevo ? 1 : 0) || a.n.localeCompare(b.n, 'es'); });
  }
  function fila(p) {
    var cat = catDe(p), marcas = '';
    if (p.oculto) marcas += '<em class="marca">Oculta</em>';
    else if (!p.im.length) marcas += '<em class="marca marca--mal">Sin foto: no se muestra</em>';
    else if (p.s <= 0) marcas += '<em class="marca marca--mal">Sin stock</em>';
    else if (p.s <= 2) marcas += '<em class="marca marca--ojo">Poco stock</em>';
    if (p.antes > p.p) marcas += '<em class="marca marca--of">Oferta</em>';
    if (p.nuevo) marcas += '<em class="marca">Nueva</em>';
    return '<article class="pz' + (p.oculto ? ' is-oculta' : '') + '" data-id="' + p.id + '">' +
      '<button class="pz__foto" data-editar="' + p.id + '" aria-label="Editar ' + esc(p.n) + '">' + fotoDe(p) + '</button>' +
      '<div class="pz__txt"><button class="pz__nom" data-editar="' + p.id + '">' + esc(p.n) + '</button>' +
      '<span class="pz__sub">' + esc(cat ? cat[1] : 'Sin categoría') + ' · ' + (p.antes > p.p ? '<s>' + precio(p.antes) + '</s> ' : '') + precio(p.p) + '</span>' + marcas + '</div>' +
      '<div class="paso" role="group" aria-label="Stock de ' + esc(p.n) + '"><button data-stock="-1" aria-label="Bajar stock"' + (p.s <= 0 ? ' disabled' : '') + '>−</button><output>' + p.s + '</output><button data-stock="1" aria-label="Subir stock">+</button></div>' +
      '<button class="btn btn--linea pz__ed" data-editar="' + p.id + '">Editar</button></article>';
  }
  function pintarLista() {
    var l = filtradas();
    $('#listaN').textContent = l.length + (l.length === 1 ? ' pieza' : ' piezas');
    $('#lista').innerHTML = l.length ? l.slice(0, tope).map(fila).join('') : '<p class="vacio">No hay piezas con ese filtro.</p>';
    $('#listaMas').hidden = l.length <= tope;
  }

  /* ---------- Editar / crear ---------- */
  var ed = null;   // { p, fotos, nueva }
  function abrirEditor(p) {
    ed = { p: p, fotos: p ? p.im.slice() : [], nueva: !p };
    $('#dlgTit').textContent = p ? 'Editar pieza' : 'Nueva pieza';
    $('#eNombre').value = p ? p.n : '';
    $('#ePrecio').value = p ? p.p : '';
    $('#eAntes').value = p && p.antes > p.p ? p.antes : '';
    $('#eStock').value = p ? p.s : 1;
    $('#eDesc').value = p ? p.d : '';
    $('#eVisible').checked = p ? !p.oculto : true;
    $('#eOutlet').checked = p ? p.c.indexOf('outlet') > -1 : false;
    $$('[data-extra]').forEach(function (i) { i.checked = p ? p.c.indexOf(i.dataset.extra) > -1 : false; });
    var cat = p ? catDe(p) : null;
    $('#eCat').innerHTML = (cat ? '' : '<option value="">Elegí una categoría</option>') + OPC.map(function (o) { return '<option value="' + o[0] + '"' + (cat && cat[0] === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('');
    $('#eBorrar').hidden = !(p && p.nuevo);
    $('#eOriginal').hidden = !(p && !p.nuevo && A.prods[p.id]);
    $('#eError').hidden = true;
    pintarFotos();
    $('#dlg').showModal();
  }
  function pintarFotos() {
    $('#eFotos').innerHTML = ed.fotos.length ? ed.fotos.map(function (f, i) {
      return '<figure class="ft' + (i === 0 ? ' is-ppal' : '') + '"><img src="' + mini(f) + '" alt="Foto ' + (i + 1) + '">' +
        (i === 0 ? '<figcaption>Principal</figcaption>' : '<button type="button" data-ppal="' + i + '">Hacer principal</button>') +
        '<button type="button" class="ft__x" data-quitar="' + i + '" aria-label="Quitar foto ' + (i + 1) + '">×</button></figure>';
    }).join('') : '<p class="vacio">Todavía no tiene fotos.</p>';
  }
  // Achica la foto antes de guardarla para que entren muchas.
  function leerFoto(archivo) {
    return new Promise(function (ok, mal) {
      var url = URL.createObjectURL(archivo), img = new Image();
      img.onload = function () {
        var m = 900, k = Math.min(1, m / Math.max(img.width, img.height));
        var c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', .8));
      };
      img.onerror = function () { URL.revokeObjectURL(url); mal(); };
      img.src = url;
    });
  }
  function guardarPieza() {
    var n = $('#eNombre').value.trim(), pr = Math.round(+$('#ePrecio').value), antes = Math.round(+$('#eAntes').value) || 0;
    var st = Math.max(0, Math.round(+$('#eStock').value) || 0), slug = $('#eCat').value, err = '';
    if (!n) err = 'Falta el nombre de la pieza.';
    else if (!(pr > 0)) err = 'Falta el precio.';
    else if (antes && antes <= pr) err = 'El precio anterior tiene que ser mayor al precio actual. Si no hay oferta, dejalo vacío.';
    else if (!slug) err = 'Elegí una categoría.';
    else if (!ed.fotos.length && $('#eVisible').checked) err = 'Agregá al menos una foto, o apagá “Visible en la tienda”.';
    if (err) { $('#eError').textContent = err; $('#eError').hidden = false; return; }
    var o = OPC.filter(function (x) { return x[0] === slug; })[0];
    var cats = o[2].slice();
    $$('[data-extra]').forEach(function (i) { if (i.checked && cats.indexOf(i.dataset.extra) < 0) cats.push(i.dataset.extra); });
    if ($('#eOutlet').checked) cats.push('outlet');
    var datos = { n: n, p: pr, s: st, d: $('#eDesc').value.trim(), c: cats, im: ed.fotos.slice(), antes: antes, oculto: !$('#eVisible').checked };
    var p = ed.p, previo = JSON.stringify(A);
    if (ed.nueva) {
      var id = 900000 + (Date.now() % 90000);
      while (porId[id]) id++;
      p = { id: id, u: '', sku: '', m: [], rel: [], nuevo: true };
      Object.keys(datos).forEach(function (k) { p[k] = datos[k]; });
      A.nuevos.push({ id: id, n: n, p: pr, s: st, d: datos.d, c: cats, im: datos.im, m: [] });
      A.prods[id] = { antes: antes, oculto: datos.oculto };
      TODOS.push(p); porId[id] = p;
    } else if (p.nuevo) {
      var reg = A.nuevos.filter(function (x) { return x.id === p.id; })[0];
      ['n', 'p', 's', 'd', 'c', 'im'].forEach(function (k) { reg[k] = datos[k]; p[k] = datos[k]; });
      A.prods[p.id] = { antes: antes, oculto: datos.oculto }; p.antes = antes; p.oculto = datos.oculto;
    } else cambiar(p, datos);
    if (!guardar(ed.nueva ? 'Pieza creada' : 'Cambios guardados')) { A = window.BUDA_ADMIN = JSON.parse(previo); location.reload(); return; }
    $('#dlg').close(); todo();
  }

  /* ---------- Promociones ---------- */
  function pintarPromos() {
    $('#c3x2').checked = !!cfg('brilli3x2');
    $('#cGratis').value = cfg('envioGratisDesde'); $('#cMvd').value = cfg('envioMontevideo');
    $('#cInt').value = cfg('envioInterior'); $('#cTransf').value = cfg('transferenciaPct');
    var of = TODOS.filter(function (p) { return p.antes > p.p; });
    $('#ofertas').innerHTML = of.length ? of.map(filaMini).join('') : '<p class="vacio">No hay piezas en oferta.</p>';
  }

  function todo() { pintarResumen(); pintarLista(); pintarPromos(); }
  function irA(tab, est) {
    $$('.tabs button').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.tab === tab); });
    $$('.panel').forEach(function (s) { s.hidden = s.id !== 't-' + tab; });
    if (est) { estado = est; tope = 40; $$('#fEstado button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.e === est); }); pintarLista(); }
    window.scrollTo(0, 0);
  }

  /* ---------- Eventos ---------- */
  $('#fCat').innerHTML = '<option value="">Todas las categorías</option>' + OPC.map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + '</option>'; }).join('') + '<option value="outlet">Outlet</option>';
  $('.tabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) irA(b.dataset.tab); });
  $('#fBuscar').addEventListener('input', function () { tope = 40; pintarLista(); });
  $('#fCat').addEventListener('change', function () { tope = 40; pintarLista(); });
  $('#fEstado').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) irA('piezas', b.dataset.e); });
  $('#listaMas').addEventListener('click', function () { tope += 40; pintarLista(); });
  $('#btnNueva').addEventListener('click', function () { abrirEditor(null); });

  document.addEventListener('click', function (e) {
    var t = e.target, b;
    if ((b = t.closest('[data-ir]'))) { irA('piezas', b.dataset.ir); return; }
    if ((b = t.closest('[data-editar]'))) { abrirEditor(porId[b.dataset.editar]); return; }
    if ((b = t.closest('[data-stock]'))) {
      var art = b.closest('.pz'), p = porId[art.dataset.id], s = Math.max(0, p.s + (+b.dataset.stock));
      if (p.nuevo) { A.nuevos.filter(function (x) { return x.id === p.id; })[0].s = s; p.s = s; } else cambiar(p, { s: s });
      if (guardar()) { art.outerHTML = fila(p); pintarResumen(); aviso('Stock de ' + p.n + ': ' + s); }
      return;
    }
    if ((b = t.closest('[data-cerrar]'))) { b.closest('dialog').close(); return; }
    if ((b = t.closest('[data-quitar]'))) { ed.fotos.splice(+b.dataset.quitar, 1); pintarFotos(); return; }
    if ((b = t.closest('[data-ppal]'))) { var f = ed.fotos.splice(+b.dataset.ppal, 1)[0]; ed.fotos.unshift(f); pintarFotos(); return; }
    if ((b = t.closest('[data-paso]'))) { $('#eStock').value = Math.max(0, (Math.round(+$('#eStock').value) || 0) + (+b.dataset.paso)); return; }
  });

  $('#eArchivo').addEventListener('change', function () {
    var arch = Array.prototype.slice.call(this.files); this.value = '';
    Promise.all(arch.map(function (a) { return leerFoto(a).catch(function () { return null; }); })).then(function (r) {
      var ok = r.filter(Boolean); ed.fotos = ed.fotos.concat(ok); pintarFotos();
      if (ok.length < r.length) aviso('Alguna foto no se pudo leer. Probá con JPG o PNG.', true);
    });
  });
  $('#formPieza').addEventListener('submit', function (e) { e.preventDefault(); guardarPieza(); });
  $('#eBorrar').addEventListener('click', function () {
    var p = ed.p;
    confirmar('¿Eliminar “' + p.n + '”?', 'La pieza se borra del todo. No se puede deshacer.', 'Eliminar', function () {
      A.nuevos = A.nuevos.filter(function (x) { return x.id !== p.id; }); delete A.prods[p.id];
      TODOS.splice(TODOS.indexOf(p), 1); delete porId[p.id];
      guardar('Pieza eliminada'); $('#dlg').close(); todo();
    });
  });
  $('#eOriginal').addEventListener('click', function () {
    var p = ed.p, o = BASE[p.id];
    confirmar('¿Volver “' + p.n + '” a como estaba?', 'Se pierden los cambios que le hiciste a esta pieza.', 'Volver a como estaba', function () {
      delete A.prods[p.id];
      ['n', 'p', 's', 'd'].forEach(function (k) { p[k] = o[k]; }); p.c = o.c.slice(); p.im = o.im.slice(); p.antes = 0; p.oculto = false;
      guardar('Pieza restaurada'); $('#dlg').close(); todo();
    });
  });

  $('#formPromos').addEventListener('submit', function (e) {
    e.preventDefault();
    function num(id, max) { return Math.min(max || 1e7, Math.max(0, Math.round(+$(id).value) || 0)); }
    A.cfg = { brilli3x2: $('#c3x2').checked, envioGratisDesde: num('#cGratis'), envioMontevideo: num('#cMvd'), envioInterior: num('#cInt'), transferenciaPct: num('#cTransf', 90) };
    guardar('Promociones guardadas'); pintarPromos(); pintarResumen();
  });

  $('#btnCopia').addEventListener('click', function () {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(A, null, 1)], { type: 'application/json' }));
    a.download = 'buda-cambios.json'; document.body.appendChild(a); a.click(); a.remove();
  });
  $('#btnDeshacer').addEventListener('click', function () {
    confirmar('¿Deshacer todos los cambios?', 'Las piezas, el stock, las fotos y las promociones vuelven a como estaban al principio. Las piezas nuevas se borran. No se puede deshacer.', 'Deshacer todo', function () {
      try { localStorage.removeItem('buda.admin'); } catch (e) { /* sin almacenamiento */ }
      location.reload();
    });
  });

  todo();
})();
