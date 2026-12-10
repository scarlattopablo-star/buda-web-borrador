/* Buda — borrador de rediseño. Tienda de una sola página, sin dependencias.
   Los datos del catálogo vienen de js/data.js (relevados de buda.com.uy). */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     Configuración del negocio. Todo lo que cambia seguido está acá.
     ------------------------------------------------------------------ */
  var CFG = {
    cdn: 'https://cfluna.com/buda.com.uy/cdn/files/tmp/compressed/normal/',
    cdnMini: 'https://cfluna.com/buda.com.uy/cdn/files/tmp/compressed/thumbs/',
    sitioActual: 'https://buda.com.uy',
    whatsapp: '59891793081',
    envioGratisDesde: 3000,
    envioMontevideo: 180,
    envioInterior: 200,
    transferenciaPct: 0,            // sin descuento por transferencia (poner 15 para volver a activarlo)
    transferenciaExcluye: ['caravanas/caravanas-brilli', 'bombillas'],
    brilli3x2: true,                // false para apagar el 3x2
    brilliCat: 'caravanas/caravanas-brilli'
  };

  Object.keys(window.BUDA_CFG || {}).forEach(function (k) { CFG[k] = window.BUDA_CFG[k]; });   // ajustes del panel de administración

  var CATS = window.BUDA_CATS || [];
  var PRODS = window.BUDA_PRODUCTS || [];
  var porId = {};
  PRODS.forEach(function (p) { porId[p.id] = p; });

  /* ---------- Utilidades ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function precio(n) { return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function esUrl(f) { return /^(data:|https?:|blob:)/.test(f); }                // fotos cargadas desde el panel
  function foto(p, i) { var f = p.im[i || 0] || p.im[0]; return esUrl(f) ? f : CFG.cdn + f; }
  function fotoMini(p) { return esUrl(p.im[0]) ? p.im[0] : CFG.cdnMini + p.im[0]; }
  function sinAcentos(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function enCat(p, slug) { return p.c.indexOf(slug) > -1; }
  function nombreCat(slug) {
    for (var i = 0; i < CATS.length; i++) {
      if (CATS[i][0] === slug) return CATS[i][1];
      for (var j = 0; j < CATS[i][3].length; j++) if (CATS[i][3][j][0] === slug) return CATS[i][1] + ' ' + CATS[i][3][j][1];
    }
    return slug;
  }
  function catPrincipal(p) {
    for (var i = 0; i < CATS.length; i++) if (CATS[i][0] !== 'outlet' && !CATS[i][4] && enCat(p, CATS[i][0])) return CATS[i];
    return CATS.filter(function (c) { return enCat(p, c[0]); })[0] || null;
  }
  function cuenta(slug) { return PRODS.filter(function (p) { return enCat(p, slug); }).length; }
  function llevaTransferencia(p) {
    return CFG.transferenciaPct > 0 && !CFG.transferenciaExcluye.some(function (c) { return enCat(p, c); });
  }
  // Precio a mostrar: de lista, o con el descuento por transferencia si la llave está prendida.
  function precioVista(p) {
    if (verTransf && llevaTransferencia(p)) return '<s>' + precio(p.p) + '</s> ' + precio(p.p * (1 - CFG.transferenciaPct / 100));
    if (p.antes > p.p) return '<s>' + precio(p.antes) + '</s> ' + precio(p.p);   // precio de oferta cargado en el panel
    return precio(p.p);
  }
  function esBrilli(p) { return CFG.brilli3x2 && enCat(p, CFG.brilliCat); }

  var mem = {
    leer: function (k, d) { try { var v = localStorage.getItem('buda.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    guardar: function (k, v) { try { localStorage.setItem('buda.' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }
  };

  /* ---------- Estado ---------- */
  var carrito = mem.leer('carrito', {});      // { id: cantidad }
  var favs = mem.leer('favs', []);            // [id]
  var pago = mem.leer('pago', 'transferencia');
  var envio = mem.leer('envio', 'retiro');
  var verTransf = mem.leer('verTransf', false);
  Object.keys(carrito).forEach(function (id) { if (!porId[id]) delete carrito[id]; });
  favs = favs.filter(function (id) { return porId[id]; });

  function calcular() {
    var lineas = Object.keys(carrito).map(function (id) { return { p: porId[id], q: carrito[id] }; });
    var subtotal = 0, unidades = 0, brilli = [], baseTransf = 0;
    lineas.forEach(function (l) {
      subtotal += l.p.p * l.q; unidades += l.q;
      if (esBrilli(l.p)) for (var i = 0; i < l.q; i++) brilli.push(l.p.p);
      if (llevaTransferencia(l.p)) baseTransf += l.p.p * l.q;
    });
    brilli.sort(function (a, b) { return a - b; });
    var desc3x2 = 0;
    for (var k = 0; k < Math.floor(brilli.length / 3); k++) desc3x2 += brilli[k];
    var descTransf = pago === 'transferencia' ? Math.round(baseTransf * CFG.transferenciaPct / 100) : 0;
    var neto = subtotal - desc3x2 - descTransf;
    var costoEnvio = 0;
    if (unidades && envio !== 'retiro' && neto < CFG.envioGratisDesde) costoEnvio = envio === 'montevideo' ? CFG.envioMontevideo : CFG.envioInterior;
    return { lineas: lineas, subtotal: subtotal, unidades: unidades, desc3x2: desc3x2, descTransf: descTransf, neto: neto, envio: costoEnvio, total: neto + costoEnvio, brilli: brilli.length };
  }

  /* ---------- Avisos flotantes ---------- */
  var avisoT;
  function avisar(txt) {
    var el = $('#avisoFlot');
    el.textContent = txt; el.classList.add('is-on');
    clearTimeout(avisoT); avisoT = setTimeout(function () { el.classList.remove('is-on'); }, 2600);
  }

  /* ---------- Carrito ---------- */
  function sumar(id, cant, origen) {
    var p = porId[id]; if (!p) return;
    if (p.s <= 0) { avisar('Esa pieza está sin stock por ahora.'); return; }
    var actual = carrito[id] || 0, nueva = Math.min(actual + (cant || 1), p.s);
    if (nueva === actual) { avisar('Ya tenés todas las unidades disponibles de esta pieza.'); return; }
    carrito[id] = nueva;
    mem.guardar('carrito', carrito);
    volar(p, origen);
    pintarEstadoCarrito();
    avisar('Sumaste ' + p.n.trim() + ' a tu alhajero.');
  }
  function fijarCantidad(id, cant) {
    var p = porId[id]; if (!p) return;
    if (cant <= 0) delete carrito[id]; else carrito[id] = Math.min(cant, p.s);
    mem.guardar('carrito', carrito);
    pintarEstadoCarrito(); pintarCarrito();
  }

  function volar(p, origen) {
    var destino = $('#dropCaja'), r = destino.getBoundingClientRect();
    if (r.bottom < 80 || r.top > innerHeight - 40 || !$('#vista').hidden) { destino = $('#btnCarrito'); r = destino.getBoundingClientRect(); }
    var desde = origen && origen.getBoundingClientRect ? origen.getBoundingClientRect() : null;
    if (origen && origen.x != null && !desde) desde = { left: origen.x, top: origen.y, width: 0, height: 0 };
    if (desde && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      var f = document.createElement('div'); f.className = 'fantasma';
      f.innerHTML = '<img src="' + fotoMini(p) + '" alt="">';
      f.style.left = (desde.left + desde.width / 2) + 'px'; f.style.top = (desde.top + desde.height / 2) + 'px';
      document.body.appendChild(f);
      requestAnimationFrame(function () {
        f.classList.add('is-vuela');
        f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = (r.top + r.height / 2) + 'px';
      });
      setTimeout(function () { f.remove(); }, 650);
    }
    setTimeout(function () {
      destino.classList.remove('is-suma', 'is-pop'); void destino.offsetWidth;
      destino.classList.add(destino.id === 'dropCaja' ? 'is-suma' : 'is-pop');
    }, 450);
  }

  function pintarEstadoCarrito() {
    var c = calcular();
    $('#nCarrito').textContent = c.unidades;
    $('#ticketN').textContent = c.unidades + (c.unidades === 1 ? ' pieza' : ' piezas');
    $('#ticketTotal').textContent = precio(c.subtotal - c.desc3x2);
    var cont = $('#cajaPiezas'), ult = c.lineas.slice(-4);
    cont.innerHTML = ult.map(function (l) { return '<img src="' + fotoMini(l.p) + '" alt="">'; }).join('') +
      (c.lineas.length > 4 ? '<b>+' + (c.lineas.length - 4) + '</b>' : '');
  }

  function pintarCarrito() {
    var c = calcular(), el = $('#carritoCuerpo');
    if (!c.unidades) {
      el.innerHTML = '<div class="vacio"><img src="img/alhajero-abierto.png" alt=""><h3>Tu alhajero está vacío</h3>' +
        '<p>Elegí una pieza de la vitrina y llevala con vos.</p><a class="btn btn--tinta" href="#/tienda" data-cerrar>Ir a la tienda</a></div>';
      return;
    }
    var falta = CFG.envioGratisDesde - c.neto;
    var meta = '<div class="meta"><span>' + (falta > 0
      ? 'Te faltan <b>' + precio(falta) + '</b> para el envío gratis.'
      : '<b>Tenés envío gratis</b> a todo el país.') + '</span>' +
      '<div class="meta__barra"><i style="width:' + Math.min(100, Math.round(c.neto / CFG.envioGratisDesde * 100)) + '%"></i></div></div>';

    var items = '<ul class="items">' + c.lineas.map(function (l) {
      var p = l.p;
      return '<li class="item"><a class="item__foto" href="#/p/' + p.id + '" data-cerrar><img src="' + fotoMini(p) + '" alt=""></a>' +
        '<div><a class="item__nom" href="#/p/' + p.id + '" data-cerrar>' + esc(p.n) + '</a>' +
        '<span class="item__sub">' + precio(p.p) + ' c/u' + (esBrilli(p) ? ' · 3x2' : '') + '</span><br>' +
        '<span class="cant"><button data-cant="' + p.id + '" data-d="-1" aria-label="Quitar una unidad">−</button><span>' + l.q + '</span>' +
        '<button data-cant="' + p.id + '" data-d="1" aria-label="Sumar una unidad"' + (l.q >= p.s ? ' disabled' : '') + '>+</button></span>' +
        '<button class="item__quitar" data-quitar="' + p.id + '">Quitar</button></div>' +
        '<div class="item__pre">' + precio(p.p * l.q) + '</div></li>';
    }).join('') + '</ul>';

    function radio(grupo, valor, actual, titulo, sub) {
      return '<label><input type="radio" name="' + grupo + '" value="' + valor + '"' + (actual === valor ? ' checked' : '') + '><span>' + titulo + '<small>' + sub + '</small></span></label>';
    }
    var opciones = '<div class="opc"><h3>¿Cómo pagás?</h3><div class="opc__fila">' +
      radio('pago', 'transferencia', pago, 'Transferencia', CFG.transferenciaPct ? CFG.transferenciaPct + '% de descuento' : 'Bancaria') +
      radio('pago', 'tarjeta', pago, 'Tarjeta o Mercado Pago', 'Crédito y débito') + '</div></div>' +
      '<div class="opc"><h3>¿Cómo lo recibís?</h3><div class="opc__fila">' +
      radio('envio', 'retiro', envio, 'Retiro en tienda', 'Sin costo') +
      radio('envio', 'montevideo', envio, 'Montevideo', c.neto >= CFG.envioGratisDesde ? 'Gratis' : precio(CFG.envioMontevideo)) +
      radio('envio', 'interior', envio, 'Interior', c.neto >= CFG.envioGratisDesde ? 'Gratis' : precio(CFG.envioInterior)) + '</div></div>';

    var res = '<div class="resumen"><div><span>Subtotal</span><span>' + precio(c.subtotal) + '</span></div>' +
      (c.desc3x2 ? '<div class="es-desc"><span>3x2 Caravanas Brilli</span><span>−' + precio(c.desc3x2) + '</span></div>' : '') +
      (CFG.brilli3x2 && c.brilli % 3 === 2 ? '<div class="es-desc"><span>Sumá otra Brilli y te la llevás gratis</span><span></span></div>' : '') +
      (c.descTransf ? '<div class="es-desc"><span>Descuento transferencia (' + CFG.transferenciaPct + '%)</span><span>−' + precio(c.descTransf) + '</span></div>' : '') +
      '<div><span>Envío</span><span>' + (envio === 'retiro' ? 'Retiro en tienda' : (c.envio ? precio(c.envio) : 'Gratis')) + '</span></div>' +
      '<div class="es-total"><span>Total</span><span>' + precio(c.total) + '</span></div>' +
      '<button class="btn btn--tinta btn--ancho" id="btnPedido">Enviar pedido por WhatsApp</button>' +
      '<small>Borrador: el pago online se conecta al publicar. Por ahora el pedido se envía por WhatsApp para coordinarlo.</small></div>';

    el.innerHTML = meta + items + opciones + res;
  }

  function textoPedido() {
    var c = calcular();
    var t = ['Hola Buda, quiero hacer este pedido:', ''];
    c.lineas.forEach(function (l) { t.push('• ' + l.q + ' x ' + l.p.n.trim() + ' (' + l.p.sku + ') — ' + precio(l.p.p * l.q)); });
    t.push('');
    t.push('Subtotal: ' + precio(c.subtotal));
    if (c.desc3x2) t.push('3x2 Brilli: -' + precio(c.desc3x2));
    if (c.descTransf) t.push('Transferencia ' + CFG.transferenciaPct + '%: -' + precio(c.descTransf));
    t.push('Pago: ' + (pago === 'transferencia' ? 'Transferencia' : 'Tarjeta o Mercado Pago'));
    t.push('Entrega: ' + ({ retiro: 'Retiro en tienda', montevideo: 'Envío en Montevideo', interior: 'Envío al interior' })[envio] + (c.envio ? ' (' + precio(c.envio) + ')' : ''));
    t.push('Total: ' + precio(c.total));
    return t.join('\n');
  }

  /* ---------- Favoritos ---------- */
  function alternarFav(id) {
    id = +id;
    var i = favs.indexOf(id);
    if (i > -1) favs.splice(i, 1); else { favs.push(id); avisar('Guardada en favoritos.'); }
    mem.guardar('favs', favs);
    pintarEstadoFavs();
  }
  function pintarEstadoFavs() {
    var n = $('#nFavs'); n.textContent = favs.length; n.hidden = !favs.length;
    $$('[data-fav]').forEach(function (b) {
      var on = favs.indexOf(+b.dataset.fav) > -1;
      b.classList.toggle('is-on', on); b.classList.toggle('fav-on', on); b.setAttribute('aria-pressed', on);
    });
    if (!$('#panelFavs').hidden) pintarFavs();
  }
  function pintarFavs() {
    var el = $('#favsCuerpo');
    if (!favs.length) { el.innerHTML = '<div class="vacio"><h3>Todavía no guardaste nada</h3><p>Tocá el corazón de una pieza para tenerla a mano.</p></div>'; return; }
    el.innerHTML = '<ul class="items">' + favs.map(function (id) {
      var p = porId[id];
      return '<li class="item"><a class="item__foto" href="#/p/' + p.id + '" data-cerrar><img src="' + fotoMini(p) + '" alt=""></a>' +
        '<div><a class="item__nom" href="#/p/' + p.id + '" data-cerrar>' + esc(p.n) + '</a><span class="item__sub">' + precio(p.p) + '</span><br>' +
        '<button class="item__quitar" style="margin:6px 0 0" data-fav="' + p.id + '">Quitar</button></div>' +
        '<button class="btn btn--tinta" style="padding:10px 16px;font-size:13.5px" data-add="' + p.id + '"' + (p.s <= 0 ? ' disabled' : '') + '>' + (p.s <= 0 ? 'Sin stock' : 'Sumar') + '</button></li>';
    }).join('') + '</ul>';
  }

  /* ---------- Tarjeta de producto ---------- */
  var ICO_FAV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.6 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z"/></svg>';
  function tarjeta(p) {
    var agotado = p.s <= 0, sello = '';
    if (agotado) sello = '<span class="tar__sello">Sin stock</span>';
    else if (esBrilli(p)) sello = '<span class="tar__sello tar__sello--promo">3x2</span>';
    else if (p.s <= 2) sello = '<span class="tar__sello">' + (p.s === 1 ? 'Última' : 'Últimas 2') + '</span>';
    return '<article class="tar' + (agotado ? ' is-agotado' : '') + '">' +
      '<a class="tar__foto" href="#/p/' + p.id + '"><img src="' + foto(p) + '" alt="' + esc(p.n) + '" loading="lazy" width="330" height="440">' + sello + '</a>' +
      '<button class="tar__fav' + (favs.indexOf(p.id) > -1 ? ' is-on' : '') + '" data-fav="' + p.id + '" aria-label="Guardar ' + esc(p.n) + ' en favoritos">' + ICO_FAV + '</button>' +
      (agotado ? '' : '<button class="tar__mas" data-add="' + p.id + '" aria-label="Sumar ' + esc(p.n) + ' al alhajero">Agregar al alhajero</button>') +
      '<div class="tar__inf"><a class="tar__nom" href="#/p/' + p.id + '">' + esc(p.n) + '</a><span class="tar__pre">' + precioVista(p) + '</span></div>' +
      (p.m.length ? '<div class="tar__mat">' + esc(p.m.join(' · ')) + '</div>' : '') + '</article>';
  }

  /* ==================================================================
     INICIO
     ================================================================== */
  var TABS = [['elegidas', 'Elegidas'], ['collares', 'Collares'], ['caravanas', 'Caravanas'], ['anillos', 'Anillos'], ['pulseras', 'Pulseras'], ['ear-cuff-plata', 'Ear cuff'], ['miniaturas', 'Miniaturas']];
  var tabAct = 'elegidas';

  function elegidas() {
    var orden = ['collares', 'caravanas/caravanas-en-plata', 'pulseras', 'anillos', 'ear-cuff-plata', 'caravanas/caravanas-brilli', 'pulseras-enchapadas-en-plata', 'alhajeros', 'caravanas/aros', 'lentes', 'bombillas', 'miniaturas'];
    var res = [], usados = {};
    for (var vuelta = 0; vuelta < 2; vuelta++) orden.forEach(function (c) {
      var lista = PRODS.filter(function (p) { return enCat(p, c) && p.s > 0 && !usados[p.id]; });
      if (!lista.length) return;
      var p = lista[Math.floor(lista.length * (vuelta ? .25 : .6))];
      usados[p.id] = 1; res.push(p);
    });
    return res;
  }

  function pintarEstante() {
    var lista = tabAct === 'elegidas' ? elegidas() : PRODS.filter(function (p) { return enCat(p, tabAct) && p.s > 0; }).slice(0, 18);
    $('#estante').innerHTML = lista.map(function (p) {
      return '<div class="pieza" data-id="' + p.id + '">' +
        '<button class="pieza__mas" data-add="' + p.id + '" aria-label="Sumar ' + esc(p.n) + ' al alhajero">+</button>' +
        '<a class="pieza__foto" href="#/p/' + p.id + '" draggable="false" aria-label="' + esc(p.n) + ', ' + precio(p.p) + '"><img src="' + foto(p) + '" alt="" draggable="false"></a>' +
        '<div class="pieza__base"></div>' +
        '<div class="pieza__placa"><b>' + esc(p.n) + '</b><span>' + precioVista(p) + '</span></div></div>';
    }).join('');
    $('#estante').scrollLeft = 0;
    $$('#estanteTabs .chip').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.tab === tabAct); });
  }

  /* Catálogo en stock, a la vista en la portada. Mezcla categorías para que se vea variedad. */
  var hoyCat = '', hoyVer = 24;
  function enStockMezclado() {
    var grupos = CATS.filter(function (c) { return c[0] !== 'outlet'; }).map(function (c) {
      return PRODS.filter(function (p) { return p.s > 0 && catPrincipal(p) === c; });
    });
    var res = [], quedan = true;
    for (var i = 0; quedan; i++) { quedan = false; grupos.forEach(function (g) { for (var k = i * 2; k < i * 2 + 2; k++) if (g[k]) { res.push(g[k]); quedan = true; } }); }
    PRODS.forEach(function (p) { if (p.s > 0 && res.indexOf(p) < 0) res.push(p); });
    return res;
  }
  function pintarHoy() {
    var todo = enStockMezclado();
    var l = hoyCat ? todo.filter(function (p) { return enCat(p, hoyCat); }) : todo;
    $('#hoyChips').innerHTML = '<button class="chip' + (!hoyCat ? ' is-act' : '') + '" data-hoy="">Todo <small>' + todo.length + '</small></button>' +
      CATS.map(function (c) {
        var n = todo.filter(function (p) { return enCat(p, c[0]); }).length;
        return n ? '<button class="chip' + (hoyCat === c[0] ? ' is-act' : '') + '" data-hoy="' + c[0] + '">' + esc(c[1]) + ' <small>' + n + '</small></button>' : '';
      }).join('');
    $('#hoyGrilla').innerHTML = l.slice(0, hoyVer).map(tarjeta).join('');
    $('#hoyMas').innerHTML = l.length > hoyVer ? '<span>Viendo ' + hoyVer + ' de ' + l.length + ' piezas en stock</span><button class="btn btn--linea" id="hoyVerMas">Ver más piezas</button>' : '<span>Estás viendo las ' + l.length + ' piezas en stock</span>';
  }

  function iniciarInicio() {
    // Franja de beneficios según lo configurado en el panel
    $('#benefEnvio').textContent = 'desde ' + precio(CFG.envioGratisDesde);
    $('#benef3x2').hidden = !CFG.brilli3x2;
    $('.benef').style.gridTemplateColumns = CFG.brilli3x2 ? '' : (matchMedia('(max-width: 720px)').matches ? '' : '1fr 1fr');
    // Menú grande y menú móvil
    var mega = '', mov = '', pie = '';
    CATS.forEach(function (c) {
      mega += '<a href="#/tienda/' + c[0] + '">' + esc(c[1]) + ' <small>' + cuenta(c[0]) + '</small></a>';
      mov += '<a href="#/tienda/' + c[0] + '">' + esc(c[1]) + '</a>';
      c[3].forEach(function (s) { mega += '<a class="sub" href="#/tienda/' + s[0] + '">' + esc(s[1]) + ' <small>' + cuenta(s[0]) + '</small></a>'; });
    });
    CATS.slice(0, 6).forEach(function (c) { pie += '<a href="#/tienda/' + c[0] + '">' + esc(c[1]) + '</a><br>'; });
    $('#mega').innerHTML = mega + '<div class="mega__foto"><img src="' + CFG.cdn + 's0v1hv2mq33lhbfg498h.jpg" alt="" loading="lazy"></div>';
    $('#menuMovilCats').innerHTML = mov;
    $('#pieCats').innerHTML = pie + '<a href="#/tienda">Ver todo</a>';

    $('#hoyN').textContent = PRODS.filter(function (p) { return p.s > 0; }).length;
    pintarHoy();

    // Estante
    $('#estanteTabs').innerHTML = TABS.map(function (t) { return '<button class="chip" role="tab" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('');
    pintarEstante();

    // Categorías
    $('#cats').innerHTML = CATS.map(function (c) {
      var n = cuenta(c[0]);
      if (!n) return '';                                   // las categorías vacías aparecen cuando tienen piezas
      var img = c[2] ? CFG.cdn + c[2] : foto(PRODS.filter(function (p) { return enCat(p, c[0]); })[0]);
      return '<a class="cat" href="#/tienda/' + c[0] + '"><img src="' + img + '" alt="" loading="lazy">' +
        '<span class="cat__txt"><b>' + esc(c[1]) + '</b><small>' + n + (n === 1 ? ' pieza' : ' piezas') + '</small></span></a>';
    }).join('');

    // Reseñas e Instagram, tal como están hoy en buda.com.uy
    var RES = [["Las caravanas Brilli son hermosas y llegaron al día siguiente. La atención por WhatsApp fue rapidísima y súper amable, me ayudaron a elegir. Vuelvo a comprar seguro.", "Valentina C.", "Montevideo"], ["Compré un collar de plata 925 para regalar y vino en una cajita divina. La calidad es excelente, se nota que es plata de verdad. Mi hermana quedó encantada.", "Florencia L.", "Canelones"], ["Aproveché la promo 3x2 en las Brilli y me llevé tres pares por el precio de dos. Tal cual la foto, brillan un montón. La transferencia con descuento fue fácil.", "Carolina R.", "Maldonado"], ["Pedí un anillo grabado a mano y quedó perfecto, tal como lo pedí. La atención fue impecable de principio a fin, me fueron contando todo el proceso. Recomiendo 100%.", "Martina S.", "Montevideo"], ["El envío al interior llegó sin problema y bien embalado. Las pulseras son tal cual la web, muy buena terminación. Excelente relación precio calidad.", "Paula G.", "Salto"], ["Lo que más me gustó fue la atención. Me respondieron todas las dudas con paciencia y me ayudaron a elegir el regalo ideal para mi mamá. Joyas preciosas y trato cálido.", "Daniela A.", "Montevideo"]];
    $('#resenas').innerHTML = RES.map(function (r) {
      return '<figure class="resena"><span class="resena__est" aria-label="5 de 5 estrellas">★★★★★</span><blockquote>' + esc(r[0]) + '</blockquote><figcaption>' + esc(r[1]) + ' <small>' + esc(r[2]) + ' · Compra verificada</small></figcaption></figure>';
    }).join('');
    var IG = [["https://www.instagram.com/buda_uy/reel/DYZyo3OhnHV/", "img/ig-1.jpg"], ["https://www.instagram.com/buda_uy/reel/DYMpwuRpF2f/", "img/ig-2.jpg"], ["https://www.instagram.com/buda_uy/reel/DX-SjKIumkH/", "img/ig-3.jpg"], ["https://www.instagram.com/buda_uy/reel/DX922ITPW_X/", "img/ig-4.jpg"], ["https://www.instagram.com/buda_uy/reel/DTkwTd3DUe9/", "img/ig-5.jpg"], ["https://www.instagram.com/buda_uy/reel/DaA4-D9Bx1d/", "img/ig-6.jpg"]];
    $('#ig').innerHTML = IG.map(function (x) {
      return '<a class="ig__t" href="' + x[0] + '" target="_blank" rel="noopener" aria-label="Ver reel de Buda en Instagram"><img src="' + x[1] + '" alt="" loading="lazy"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7.500v9l7.500-4.500L9 7.500Z"/></svg></a>';
    }).join('');

    // ¿Está abierto el local? (hora de Montevideo)
    try {
      var partes = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Montevideo', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
      var d = {}, est = $('#localEstado'); if (!est) return;
      partes.forEach(function (x) { d[x.type] = x.value; });
      var h = +d.hour + (+d.minute) / 60, abierto = false;
      if (['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].indexOf(d.weekday) > -1) abierto = h >= 11 && h < 19;
      if (d.weekday === 'Sat') abierto = h >= 10 && h < 14;
      est.textContent = abierto ? 'Abierto ahora' : 'Cerrado en este momento';
      est.classList.toggle('is-abierto', abierto);
    } catch (e) { /* sin Intl: no se muestra el estado */ }
  }

  /* ---------- Arrastrar una pieza al alhajero ---------- */
  var arr = null;
  function iniciarArrastre() {
    var est = $('#estante');
    var zonaCaja = $('.ritual') || $('#dropCaja');
    function levantar(x, y) {
      arr.activo = true;
      arr.f = document.createElement('div'); arr.f.className = 'fantasma' + (arr.tipo === 'touch' ? ' fantasma--dedo' : '');
      arr.f.innerHTML = '<img src="' + fotoMini(porId[arr.id]) + '" alt="">';
      document.body.appendChild(arr.f);
      document.body.classList.add('is-arrastrando');
      llevar(x, y);
    }
    function llevar(x, y) {
      arr.f.style.left = x + 'px'; arr.f.style.top = y + 'px';
      var p = { clientX: x, clientY: y };
      $('#dropCaja').classList.toggle('is-sobre', sobre(arr.tipo === 'touch' ? zonaCaja : $('#dropCaja'), p, 10));
    }
    function terminar(x, y, vale) {
      var a = arr; arr = null;
      if (!a) return;
      clearTimeout(a.espera);
      if (!a.activo) return;
      document.body.classList.remove('is-arrastrando');
      $('#dropCaja').classList.remove('is-sobre');
      a.f.remove();
      a.el.dataset.arrastrada = '1';
      setTimeout(function () { delete a.el.dataset.arrastrada; }, 400);
      var p = { clientX: x, clientY: y };
      if (vale && (sobre(a.tipo === 'touch' ? zonaCaja : $('#dropCaja'), p, 30) || sobre($('#btnCarrito'), p, 20))) sumar(a.id, 1, { x: x, y: y });
    }

    // Mouse y lápiz
    est.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') return;
      var f = e.target.closest('.pieza__foto'); if (!f || e.button > 0) return;
      arr = { id: +f.closest('.pieza').dataset.id, x: e.clientX, y: e.clientY, el: f, activo: false, tipo: 'mouse', pid: e.pointerId };
    });
    window.addEventListener('pointermove', function (e) {
      if (!arr || arr.tipo !== 'mouse' || e.pointerId !== arr.pid) return;
      if (!arr.activo) {
        if (Math.hypot(e.clientX - arr.x, e.clientY - arr.y) <= 8) return;
        try { arr.el.setPointerCapture(arr.pid); } catch (err) { /* puntero ya liberado */ }
        levantar(e.clientX, e.clientY);
      }
      llevar(e.clientX, e.clientY);
      e.preventDefault();
    }, { passive: false });
    function soltar(e) {
      if (!arr || arr.tipo !== 'mouse' || e.pointerId !== arr.pid) return;
      terminar(e.clientX, e.clientY, e.type === 'pointerup');
    }
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);

    // Dedo: la pieza se levanta al arrastrarla hacia abajo o al mantenerla apretada un instante.
    // Deslizar hacia los costados sigue moviendo el estante y hacia arriba sigue bajando la página.
    function dedo(e) { for (var i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === arr.pid) return e.changedTouches[i]; }
    est.addEventListener('touchstart', function (e) {
      var f = e.target.closest('.pieza__foto'); if (!f || arr || e.touches.length > 1) return;
      var t = e.changedTouches[0];
      arr = { id: +f.closest('.pieza').dataset.id, x: t.clientX, y: t.clientY, el: f, activo: false, tipo: 'touch', pid: t.identifier };
      arr.espera = setTimeout(function () {
        if (!arr || arr.activo) return;
        levantar(arr.x, arr.y);
        if (navigator.vibrate) { try { navigator.vibrate(12); } catch (err) { /* sin vibración */ } }
      }, 260);
    }, { passive: true });
    window.addEventListener('touchmove', function (e) {
      if (!arr || arr.tipo !== 'touch') return;
      var t = dedo(e); if (!t) return;
      if (!arr.activo) {
        var dx = t.clientX - arr.x, dy = t.clientY - arr.y;
        if (dy > 4 && dy > Math.abs(dx) * 1.2 && e.cancelable) { clearTimeout(arr.espera); levantar(t.clientX, t.clientY); }
        else { if (Math.hypot(dx, dy) > 9) { clearTimeout(arr.espera); arr = null; } return; }   // es un deslizamiento normal
      }
      if (e.cancelable) e.preventDefault();
      llevar(t.clientX, t.clientY);
    }, { passive: false });
    function soltarDedo(e) {
      if (!arr || arr.tipo !== 'touch') return;
      var t = dedo(e); if (!t) return;
      if (arr.activo && e.cancelable) e.preventDefault();      // que no se abra la ficha al soltar
      terminar(t.clientX, t.clientY, e.type === 'touchend');
    }
    window.addEventListener('touchend', soltarDedo, { passive: false });
    window.addEventListener('touchcancel', soltarDedo);
    est.addEventListener('contextmenu', function (e) { if (e.target.closest('.pieza__foto') && matchMedia('(pointer: coarse)').matches) e.preventDefault(); });

    est.addEventListener('click', function (e) { var f = e.target.closest('.pieza__foto'); if (f && f.dataset.arrastrada) e.preventDefault(); }, true);
    est.addEventListener('dragstart', function (e) { e.preventDefault(); });

    // Con el mouse cerca del borde izquierdo o derecho, el estante se desliza solo hacia ese lado.
    var vel = 0, corriendo = false, antes = 0;   // vel en píxeles por segundo
    function paso(t) {
      if (!vel || (arr && arr.activo)) { corriendo = false; return; }
      est.scrollLeft += vel * Math.min(50, t - antes) / 1000; antes = t;
      requestAnimationFrame(paso);
    }
    est.addEventListener('mousemove', function (e) {
      var r = est.getBoundingClientRect(), zona = Math.min(180, r.width * .18), x = e.clientX - r.left;
      if (x < zona) vel = -(120 + 520 * (1 - x / zona));
      else if (x > r.width - zona) vel = 120 + 520 * (1 - (r.width - x) / zona);
      else vel = 0;
      if (vel && !corriendo && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        corriendo = true; antes = performance.now(); requestAnimationFrame(paso);
      }
    });
    est.addEventListener('mouseleave', function () { vel = 0; });

    function mover(dir) { est.scrollBy({ left: dir * est.clientWidth * .7, behavior: 'smooth' }); }
    $('#estPrev').addEventListener('click', function () { mover(-1); });
    $('#estNext').addEventListener('click', function () { mover(1); });
    est.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') mover(.4); if (e.key === 'ArrowLeft') mover(-.4); });
  }
  function sobre(el, e, margen) {
    var r = el.getBoundingClientRect(), m = margen || 0;
    return e.clientX > r.left - m && e.clientX < r.right + m && e.clientY > r.top - m && e.clientY < r.bottom + m;
  }

  /* ---------- Demostración al abrir: una pieza viaja sola del estante al alhajero ---------- */
  function demoAlhajero() {
    if (calcular().unidades || !$('#vista').hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var pieza = $('#estante .pieza'), caja = $('#dropCaja');
    if (!pieza) return;
    var a = $('.pieza__foto', pieza).getBoundingClientRect(), b = caja.getBoundingClientRect();
    if (a.bottom < 0 || b.top > innerHeight - 70) return;      // si el alhajero no se ve, no hay nada que mostrar
    var ax = a.left + a.width / 2, ay = a.top + a.height / 2, bx = b.left + b.width / 2, by = b.top + b.height / 2;
    var cx = ax + (bx - ax) * .85, cy = ay - 30;               // curva: sale hacia el costado y baja
    function punto(t) { var u = 1 - t; return [u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by]; }
    var capa = document.createElement('div'); capa.className = 'demo'; capa.setAttribute('aria-hidden', 'true');
    var puntos = '';
    for (var i = 1; i < 16; i++) { var p = punto(i / 16); puntos += '<i style="left:' + p[0] + 'px;top:' + p[1] + 'px;animation-delay:' + (350 + i * 62) + 'ms"></i>'; }
    capa.innerHTML = puntos + '<div class="demo__pieza"><img src="' + fotoMini(porId[pieza.dataset.id]) + '" alt=""></div><div class="demo__dedo"></div>';
    document.body.appendChild(capa);
    var cuadros = [];
    for (var k = 0; k <= 12; k++) { var q = punto(k / 12); cuadros.push({ transform: 'translate(' + q[0] + 'px,' + q[1] + 'px)' }); }
    var op = { duration: 1250, delay: 380, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' };
    var vueltas = 0, viva = true, temporizador;
    function vuelta() {
      if (!viva) return;
      capa.classList.remove('is-on'); void capa.offsetWidth; capa.classList.add('is-on');
      document.body.classList.add('is-arrastrando');
      $('.demo__pieza', capa).animate(cuadros, op);
      $('.demo__dedo', capa).animate(cuadros, op);
      temporizador = setTimeout(function () {
        if (!viva) return;
        document.body.classList.remove('is-arrastrando');
        caja.classList.remove('is-suma'); void caja.offsetWidth; caja.classList.add('is-suma');
        capa.classList.add('is-fin');
        temporizador = setTimeout(function () { capa.classList.remove('is-fin'); if (++vueltas < 2) vuelta(); else cortar(); }, 1100);
      }, 1700);
    }
    function cortar() {
      if (!viva) return; viva = false; clearTimeout(temporizador);
      capa.remove(); document.body.classList.remove('is-arrastrando');
      ['pointerdown', 'wheel', 'keydown', 'scroll', 'hashchange', 'resize'].forEach(function (ev) { window.removeEventListener(ev, cortar, true); });
    }
    ['pointerdown', 'wheel', 'keydown', 'scroll', 'hashchange', 'resize'].forEach(function (ev) { window.addEventListener(ev, cortar, true); });
    vuelta();
  }

  /* ==================================================================
     TIENDA
     ================================================================== */
  var filtros = { cat: '', m: '', pr: '', q: '', orden: 'destacados', stock: true, ver: 24 };
  var RANGOS = { a: [0, 500, 'Hasta $500'], b: [500, 1000, '$500 a $1.000'], c: [1000, 2000, '$1.000 a $2.000'], d: [2000, 3000, '$2.000 a $3.000'], e: [3000, 1e9, 'Más de $3.000'] };

  function filtrar() {
    var q = sinAcentos(filtros.q.trim());
    var l = PRODS.filter(function (p) {
      if (filtros.cat && !enCat(p, filtros.cat)) return false;
      if (filtros.m && p.m.indexOf(filtros.m) < 0) return false;
      if (filtros.pr && !(p.p >= RANGOS[filtros.pr][0] && p.p < RANGOS[filtros.pr][1])) return false;
      if (filtros.stock && p.s <= 0) return false;
      if (q && sinAcentos(p.n + ' ' + p.d + ' ' + p.m.join(' ') + ' ' + p.sku).indexOf(q) < 0) return false;
      return true;
    });
    if (filtros.orden === 'menor') l.sort(function (a, b) { return a.p - b.p; });
    else if (filtros.orden === 'mayor') l.sort(function (a, b) { return b.p - a.p; });
    else if (filtros.orden === 'nombre') l.sort(function (a, b) { return a.n.trim().localeCompare(b.n.trim(), 'es'); });
    else l.sort(function (a, b) { return (a.s > 0 ? 0 : 1) - (b.s > 0 ? 0 : 1); });
    return l;
  }

  function pintarGrilla() {
    var l = filtrar(), visibles = l.slice(0, filtros.ver);
    $('#tiendaN').textContent = l.length + (l.length === 1 ? ' pieza' : ' piezas');
    $('#tiendaGrilla').innerHTML = visibles.length ? visibles.map(tarjeta).join('')
      : (filtros.cat && !cuenta(filtros.cat)
        ? '<div class="sin-res" style="grid-column:1/-1"><h3>Todavía no hay piezas en esta categoría</h3><a class="btn btn--linea" href="#/tienda">Ver toda la tienda</a></div>'
        : '<div class="sin-res" style="grid-column:1/-1"><h3>No encontramos piezas con esos filtros</h3><button class="btn btn--linea" id="limpiarFiltros">Limpiar filtros</button></div>');
    $('#tiendaMas').innerHTML = l.length > visibles.length
      ? '<span>Viendo ' + visibles.length + ' de ' + l.length + '</span><button class="btn btn--linea" id="verMas">Ver más piezas</button>' : '';
  }

  function vistaTienda(ruta, params) {
    filtros.cat = ruta.slice(1).join('/');
    filtros.m = params.m || ''; filtros.q = params.q || ''; filtros.pr = ''; filtros.ver = 24;
    var padre = filtros.cat.split('/')[0];
    var cat = CATS.filter(function (c) { return c[0] === padre; })[0];
    if (filtros.cat && !cat) { filtros.cat = ''; }
    var sub = cat ? cat[3].filter(function (x) { return x[0] === filtros.cat; })[0] : null;
    var titulo = !filtros.cat ? 'Tienda' : esc(cat[1]) + (sub ? ' <em>' + esc(sub[1].toLowerCase()) + '</em>' : '');
    var migas = '<a href="#/">Inicio</a> / <a href="#/tienda">Tienda</a>' + (cat ? ' / <a href="#/tienda/' + cat[0] + '">' + esc(cat[1]) + '</a>' : '');
    var chips = '<a class="chip' + (!filtros.cat ? ' is-act' : '') + '" href="#/tienda">Todo</a>';
    if (cat && cat[3].length) {
      chips = '<a class="chip" href="#/tienda">← Todo</a><a class="chip' + (filtros.cat === cat[0] ? ' is-act' : '') + '" href="#/tienda/' + cat[0] + '">Todas las ' + esc(cat[1].toLowerCase()) + '</a>' +
        cat[3].map(function (s) { return '<a class="chip' + (filtros.cat === s[0] ? ' is-act' : '') + '" href="#/tienda/' + s[0] + '">' + esc(s[1]) + '</a>'; }).join('');
    } else {
      chips += CATS.map(function (c) { return '<a class="chip' + (filtros.cat === c[0] ? ' is-act' : '') + '" href="#/tienda/' + c[0] + '">' + esc(c[1]) + '</a>'; }).join('');
    }
    var bajada = '';
    if (filtros.cat === CFG.brilliCat && CFG.brilli3x2) bajada = 'Elegí tres pares y pagá dos. El descuento se aplica solo en tu alhajero.';
    else if (padre === 'miniaturas') bajada = 'Dijes en plata 925. Se venden de a unidad.';
    else if (padre === 'anillos') bajada = 'Varios se hacen a mano y por encargue. <a href="#/ayuda/medidas">Medí tu anillo desde la pantalla</a>.';
    else if (padre === 'collares') bajada = 'Las medidas de los collares son 40 y/o 45 cm.';
    else if (padre === 'outlet') bajada = 'Últimas unidades.';

    var mats = {}; PRODS.forEach(function (p) { p.m.forEach(function (m) { mats[m] = 1; }); });
    $('#vista').innerHTML = '<div class="pag"><nav class="migas" aria-label="Estás en">' + migas + '</nav>' +
      '<h1 class="pag__tit">' + titulo + '</h1>' + (bajada ? '<p class="pag__bajada">' + bajada + '</p>' : '') +
      '<div class="subcats">' + chips + '</div>' +
      '<div class="barra"><span class="barra__n" id="tiendaN"></span>' +
      '<label class="campo"><span class="sr">Buscar</span><svg viewBox="0 0 24 24" style="width:16px;height:16px" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input type="search" id="fQ" placeholder="Buscar acá" value="' + esc(filtros.q) + '"></label>' +
      '<label class="campo"><span class="sr">Material</span><select id="fM"><option value="">Material</option>' + Object.keys(mats).sort().map(function (m) { return '<option' + (filtros.m === m ? ' selected' : '') + '>' + esc(m) + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo"><span class="sr">Precio</span><select id="fP"><option value="">Precio</option>' + Object.keys(RANGOS).map(function (k) { return '<option value="' + k + '">' + RANGOS[k][2] + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo"><span class="sr">Ordenar</span><select id="fO"><option value="destacados">Ordenar</option><option value="menor">Menor precio</option><option value="mayor">Mayor precio</option><option value="nombre">Nombre A–Z</option></select></label>' +
      '<label class="campo campo--check"><input type="checkbox" id="fS"' + (filtros.stock ? ' checked' : '') + '> Solo con stock</label></div>' +
      '<div class="grilla" id="tiendaGrilla"></div><div class="mas" id="tiendaMas"></div></div>';
    $('#fO').value = filtros.orden;
    pintarGrilla();
    document.title = (cat && filtros.cat ? nombreCat(filtros.cat) : 'Tienda') + ' · Buda';
  }

  /* ==================================================================
     PRODUCTO
     ================================================================== */
  function vistaProducto(id) {
    var p = porId[id];
    if (!p) { $('#vista').innerHTML = '<div class="pag"><div class="sin-res"><h1 class="pag__tit">No encontramos esa pieza</h1><a class="btn btn--tinta" href="#/tienda">Ir a la tienda</a></div></div>'; return; }
    var cat = catPrincipal(p), agotado = p.s <= 0;
    var stock = agotado ? '<span class="prod__stock es-nada">Sin stock por ahora</span>'
      : p.s <= 3 ? '<span class="prod__stock es-poco">' + (p.s === 1 ? 'Queda la última' : 'Quedan ' + p.s) + '</span>'
        : '<span class="prod__stock">En stock</span>';
    var transf = llevaTransferencia(p) ? '<span class="prod__transf">' + precio(p.p * (1 - CFG.transferenciaPct / 100)) + ' con transferencia</span>'
      : (esBrilli(p) ? '<span class="prod__transf">3x2: llevá tres, pagá dos</span>' : '');
    var medidas = '';
    if (enCat(p, 'collares')) medidas = '<details><summary>Medidas</summary><div><p>Las medidas de los collares son 40 y/o 45 cm. Si la descripción indica otra medida, vale la de la descripción.</p></div></details>';
    if (enCat(p, 'anillos')) medidas = '<details><summary>¿Cómo sé mi medida?</summary><div><p>Medí el diámetro interno de un anillo que te quede bien, en milímetros (1 cm = 10 mm).</p><p><a class="enlace" href="#/ayuda/medidas">Medilo desde la pantalla</a></p></div></details>';
    var rel = p.rel.map(function (i) { return porId[i]; }).filter(Boolean);
    if (rel.length < 4 && cat) rel = rel.concat(PRODS.filter(function (x) { return x.id !== p.id && enCat(x, cat[0]) && rel.indexOf(x) < 0; })).slice(0, 4);

    $('#vista').innerHTML = '<div class="pag"><nav class="migas" aria-label="Estás en"><a href="#/">Inicio</a> / <a href="#/tienda">Tienda</a>' +
      (cat ? ' / <a href="#/tienda/' + cat[0] + '">' + esc(cat[1]) + '</a>' : '') + '</nav>' +
      '<div class="prod"><div class="prod__gal"><div class="prod__foto" id="prodFoto"><img src="' + foto(p) + '" alt="' + esc(p.n) + '"></div>' +
      (p.im.length > 1 ? '<div class="prod__minis">' + p.im.map(function (f, i) { return '<button data-img="' + i + '" aria-current="' + (i === 0) + '" aria-label="Foto ' + (i + 1) + '"><img src="' + (esUrl(f) ? f : CFG.cdnMini + f) + '" alt=""></button>'; }).join('') + '</div>' : '') + '</div>' +
      '<div class="prod__inf">' + (p.m.length ? '<p class="ojo">' + esc(p.m.join(' · ')) + '</p>' : '') +
      '<h1>' + esc(p.n) + '</h1>' +
      '<div class="prod__pre">' + (p.antes > p.p ? '<s>' + precio(p.antes) + '</s> ' : '') + '<b>' + precio(p.p) + '</b>' + transf + '</div>' + stock +
      (p.d && sinAcentos(p.d) !== sinAcentos(p.n.trim()) ? '<p class="prod__desc">' + esc(p.d) + '</p>' : '') +
      '<div class="prod__compra"><span class="cant"><button id="pMenos" aria-label="Menos">−</button><span id="pCant">1</span><button id="pMas" aria-label="Más">+</button></span>' +
      '<button class="btn btn--tinta" id="pSumar"' + (agotado ? ' disabled' : '') + '>' + (agotado ? 'Sin stock' : 'Sumar a mi alhajero · ' + precio(p.p)) + '</button>' +
      '<button class="prod__fav' + (favs.indexOf(p.id) > -1 ? ' fav-on' : '') + '" data-fav="' + p.id + '" aria-label="Guardar en favoritos">' + ICO_FAV + '</button></div>' +
      (agotado ? '<a class="enlace" target="_blank" rel="noopener" href="https://wa.me/' + CFG.whatsapp + '?text=' + encodeURIComponent('Hola Buda, quiero saber cuándo vuelve a estar disponible: ' + p.n.trim()) + '">Avisame cuando vuelva, por WhatsApp</a>' : '') +
      '<div class="acord">' +
      '<details><summary>Envíos y retiro</summary><div><p>Retiro sin costo en Río Negro 1342, a partir de 2 días hábiles de recibido el pago.</p><p>Montevideo: 2 a 3 días hábiles, ' + precio(CFG.envioMontevideo) + '. Interior: 4 a 7 días por Agencia DAC, ' + precio(CFG.envioInterior) + '. Gratis en compras desde ' + precio(CFG.envioGratisDesde) + '.</p></div></details>' +
      medidas +
      '<details><summary>Cuidados</summary><div><p>Si tu joya tiene baño o enchapado, evitá el contacto con líquidos, perfumes y cremas para preservar su color. No te bañes con ella.</p><p>Guardala en un alhajero o empaque hermético, cada pieza por separado.</p></div></details>' +
      (p.u ? '</div><p class="prod__sku">Código ' + esc(p.sku) + ' · <a href="' + CFG.sitioActual + p.u + '" target="_blank" rel="noopener">Ver en la web actual</a></p></div></div>' : '</div></div></div>') +
      (rel.length ? '<section class="rel"><h2>También te puede interesar</h2><div class="grilla grilla--4">' + rel.slice(0, 4).map(tarjeta).join('') + '</div></section>' : '') + '</div>';

    var cant = 1;
    function pintarCant() { $('#pCant').textContent = cant; if (!agotado) $('#pSumar').textContent = 'Sumar a mi alhajero · ' + precio(p.p * cant); }
    $('#pMenos').onclick = function () { cant = Math.max(1, cant - 1); pintarCant(); };
    $('#pMas').onclick = function () { cant = Math.min(Math.max(p.s, 1), cant + 1); pintarCant(); };
    $('#pSumar').onclick = function () { sumar(p.id, cant, $('#prodFoto')); };
    var pf = $('#prodFoto');
    pf.onclick = function () { pf.classList.toggle('is-zoom'); if (!pf.classList.contains('is-zoom')) pf.firstChild.style.transformOrigin = ''; };
    pf.onmousemove = function (e) { if (!pf.classList.contains('is-zoom')) return; var r = pf.getBoundingClientRect(); pf.firstChild.style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + '% ' + ((e.clientY - r.top) / r.height * 100) + '%'; };
    $$('.prod__minis button').forEach(function (b) { b.onclick = function () { pf.firstChild.src = foto(p, +b.dataset.img); $$('.prod__minis button').forEach(function (x) { x.setAttribute('aria-current', x === b); }); }; });
    document.title = p.n.trim() + ' · Buda';
  }

  /* ==================================================================
     AYUDA, SOBRE BUDA, CONTACTO
     ================================================================== */
  function vistaAyuda(sec) {
    $('#vista').innerHTML = '<div class="pag"><nav class="migas"><a href="#/">Inicio</a> / Ayuda</nav><h1 class="pag__tit">Ayuda</h1><p class="pag__bajada">Envíos, pagos, retiro en tienda, medidas y cuidados.</p>' +
      '<div class="doc"><nav class="doc__nav" aria-label="Temas"><a href="#/ayuda/pedidos-y-pagos">Pedidos y pagos</a><a href="#/ayuda/pick-up">Pick up y local</a><a href="#/ayuda/medidas">Medidas</a><a href="#/ayuda/cuidados">Cuidados</a></nav><div>' +

      '<section class="doc__sec" id="pedidos-y-pagos"><h2>Pedidos y pagos</h2>' +
      '<div class="datos"><div class="dato"><b>2 a 3 días</b><span>hábiles en Montevideo</span></div><div class="dato"><b>4 a 7 días</b><span>al interior, por Agencia DAC</span></div><div class="dato"><b>' + precio(CFG.envioGratisDesde) + '</b><span>envío gratis desde este monto</span></div></div>' +
      '<p>Los pedidos dentro de Montevideo se entregan de 10:30 a 18:30 h, entre 2 y 3 días hábiles después de recibido el pago y su comprobante (en caso de transferencias bancarias o depósitos).</p>' +
      '<p>Los pedidos para el interior del país se entregan por Agencia DAC en los 4 a 7 días posteriores a la recepción del pago y su comprobante.</p>' +
      '<p>Las compras superiores a ' + precio(CFG.envioGratisDesde) + ' no pagan envío, ni en Montevideo ni al interior. Las compras de menor valor tienen un costo de envío de ' + precio(CFG.envioMontevideo) + ' dentro de Montevideo y ' + precio(CFG.envioInterior) + ' para el interior.</p>' +
      '<p>Los pedidos pick up se pueden retirar en nuestra tienda Buda Centro a partir de 2 días hábiles luego de recibido el pago y el comprobante.</p>' +
      '<p>Medios de pago: transferencia bancaria, tarjetas de crédito y débito, y Mercado Pago.</p>' +
      '<p class="nota"><b>Importante:</b> los tiempos de preparación y entrega pueden verse afectados en épocas de alto volumen de ventas (Navidad, Día de la Madre).</p>' +
      '<p style="margin-top:12px">Los comprobantes de pago se envían por WhatsApp al <a href="https://wa.me/59898306506" target="_blank" rel="noopener">098 306 506</a>.</p></section>' +

      '<section class="doc__sec" id="pick-up"><h2>Pick up y local</h2>' +
      '<p>Nuestra tienda está en <b>Río Negro 1342, esquina 18 de Julio</b>, Montevideo.</p>' +
      '<div class="datos"><div class="dato"><b>11 a 19 h</b><span>lunes a viernes</span></div><div class="dato"><b>10 a 14 h</b><span>sábados</span></div></div>' +
      '<p>Teléfono: <a href="tel:+59829083806">2908 3806</a>. WhatsApp: <a href="https://wa.me/' + CFG.whatsapp + '" target="_blank" rel="noopener">091 793 081</a>.</p>' +
      '<p><a class="btn btn--linea" href="https://www.google.com/maps/search/?api=1&query=Rio+Negro+1342+Montevideo" target="_blank" rel="noopener">Abrir en el mapa ↗</a></p></section>' +

      '<section class="doc__sec" id="medidas"><h2>Medidas</h2>' +
      '<p>Las medidas de los collares son 40 y/o 45 cm.</p>' +
      '<p><b>¿Cómo saber la medida de un anillo?</b> Medí el diámetro interno de un anillo que te quede bien. La medida es en milímetros: 1 cm = 10 mm.</p>' +
      '<div class="medidor"><h3>Medí tu anillo desde la pantalla</h3>' +
      '<div class="medidor__paso"><p><b>1.</b> Apoyá una tarjeta (débito, crédito o cédula) sobre la pantalla y mové el control hasta que el rectángulo tenga su mismo ancho.</p>' +
      '<div class="medidor__lienzo"><div class="tarjeta-ref" id="tarjetaRef">tu tarjeta</div></div>' +
      '<label class="sr" for="medCal">Ancho de la tarjeta en pantalla</label><input type="range" id="medCal" min="180" max="520" step="1"></div>' +
      '<div class="medidor__paso"><p><b>2.</b> Apoyá tu anillo sobre el círculo y ajustá hasta que el borde interno coincida.</p>' +
      '<div class="medidor__lienzo"><div class="aro-ref" id="aroRef"></div></div>' +
      '<label class="sr" for="medDia">Diámetro del anillo</label><input type="range" id="medDia" min="13" max="23" step="0.5" value="17">' +
      '<p class="medidor__res">Diámetro interno: <b id="medRes">17 mm</b>. Pasanos esta medida en las notas del pedido o por WhatsApp.</p></div></div></section>' +

      '<section class="doc__sec" id="cuidados"><h2>Cuidados</h2>' +
      '<p>Trabajamos con plata, plata con baño en oro, acero quirúrgico y acero blanco.</p>' +
      '<ul><li>Si tu joya tiene un baño o enchapado, evitá el contacto con cualquier tipo de líquido para preservar su color por más tiempo.</li>' +
      '<li>Evitá bañarte con ella, y el contacto con perfumes y cremas.</li>' +
      '<li>En lo posible, guardala dentro de un alhajero o empaque hermético, cada pieza por separado, para evitar daños, desgaste o rayaduras.</li></ul>' +
      '<p style="margin-top:14px"><a class="enlace" href="#/tienda/alhajeros">Ver alhajeros</a></p></section>' +
      '</div></div></div>';

    // Medidor: calibra con el ancho real de una tarjeta (85,6 mm)
    var cal = $('#medCal'), dia = $('#medDia');
    cal.value = mem.leer('tarjetaPx', Math.round(85.6 * 96 / 25.4));
    function medir() {
      var pxmm = cal.value / 85.6;
      $('#tarjetaRef').style.width = cal.value + 'px';
      var d = +dia.value, a = $('#aroRef');
      a.style.width = a.style.height = (d * pxmm + 6) + 'px';
      a.textContent = d.toString().replace('.', ',');
      $('#medRes').textContent = d.toString().replace('.', ',') + ' mm';
    }
    cal.oninput = function () { mem.guardar('tarjetaPx', +cal.value); medir(); };
    dia.oninput = medir; medir();
    document.title = 'Ayuda · Buda';
    if (sec) setTimeout(function () { var s = document.getElementById(sec); if (s) s.scrollIntoView(); }, 30);
    $$('.doc__nav a').forEach(function (a) { a.classList.toggle('is-act', a.getAttribute('href') === '#/ayuda/' + sec); });
  }

  function vistaSobre() {
    $('#vista').innerHTML = '<div class="pag"><nav class="migas"><a href="#/">Inicio</a> / Sobre Buda</nav><h1 class="pag__tit">Sobre Buda</h1>' +
      '<div class="historia" style="padding:30px 0 0;max-width:none;align-items:start"><div class="historia__foto" style="position:sticky;top:90px"><img src="' + CFG.cdn + 's0v1hv2mq33lhbfg498h.jpg" alt="Pulsera de plata de Buda"></div>' +
      '<div class="historia-larga">' +
      '<p>Buda nació de una convicción simple: que los accesorios tienen el poder de transformar cómo nos sentimos.</p>' +
      '<p>Lo que comenzó como un pequeño emprendimiento fue creciendo con cada clienta que encontraba en nuestras joyas algo más que un complemento. Encontraba una forma de expresarse.</p>' +
      '<p>Apostamos por materiales nobles: Plata 925, acero y alpaca. No por seguir una tendencia, sino por una decisión de calidad. Un accesorio que te acompaña todos los días merece estar hecho para durar toda la vida.</p>' +
      '<p>Desde nuestro local en Río Negro 1342, Montevideo, y a través de nuestra tienda online, llevamos nuestras joyas a todo el país. Crecimos, pero sin perder lo que nos define: la atención personalizada y la cercanía con quienes nos eligen.</p>' +
      '<p class="cierre">Porque en Buda no solo vendemos joyas. Cuidamos a los nuestros.</p>' +
      '<div class="datos"><div class="dato"><b>Plata 925</b><span>92,5% de plata pura. Hipoalergénica, no se oxida y resiste el agua y el uso diario.</span></div>' +
      '<div class="dato"><b>Acero</b><span>Quirúrgico y blanco, en dorado y plateado.</span></div>' +
      '<div class="dato"><b>Alpaca</b><span>En bombillas y anillos con piedra, sola o combinada con plata.</span></div></div>' +
      '<p><a class="btn btn--tinta" href="#/tienda">Conocer las piezas</a></p></div></div></div>';
    document.title = 'Sobre Buda';
  }

  function vistaContacto() {
    $('#vista').innerHTML = '<div class="pag"><nav class="migas"><a href="#/">Inicio</a> / Contacto</nav><h1 class="pag__tit">Escribinos</h1><p class="pag__bajada">Te respondemos por WhatsApp, en el horario del local.</p>' +
      '<div class="contacto"><form class="form" id="formContacto" novalidate>' +
      '<label for="cNombre">Nombre<input id="cNombre" autocomplete="name" required></label>' +
      '<label for="cEmail">Email<input id="cEmail" type="email" autocomplete="email"></label>' +
      '<label for="cMsg">Tu consulta<textarea id="cMsg" required></textarea></label>' +
      '<p class="form__err" id="cErr" role="alert"></p>' +
      '<button class="btn btn--tinta" type="submit">Enviar por WhatsApp</button></form>' +
      '<div class="local__dato" style="background:var(--rosa)"><h3>Buda Store</h3><p>Río Negro 1342, esquina 18 de Julio<br>Montevideo</p>' +
      '<h3>Horario</h3><p>Lunes a viernes de 11 a 19 h<br>Sábados de 10 a 14 h</p>' +
      '<h3>Teléfonos</h3><p><a href="tel:+59829083806">2908 3806</a><br><a href="https://wa.me/' + CFG.whatsapp + '" target="_blank" rel="noopener">WhatsApp 091 793 081</a></p>' +
      '<a class="btn btn--linea" href="https://www.google.com/maps/search/?api=1&query=Rio+Negro+1342+Montevideo" target="_blank" rel="noopener">Cómo llegar ↗</a></div></div></div>';
    $('#formContacto').onsubmit = function (e) {
      e.preventDefault();
      var n = $('#cNombre').value.trim(), m = $('#cMsg').value.trim(), em = $('#cEmail').value.trim();
      if (!n || !m) { $('#cErr').textContent = 'Completá tu nombre y tu consulta para poder enviarla.'; return; }
      $('#cErr').textContent = '';
      window.open('https://wa.me/' + CFG.whatsapp + '?text=' + encodeURIComponent('Te escribo desde la web con la siguiente consulta:\n' + m + '\n\n' + n + (em ? ' · ' + em : '')), '_blank', 'noopener');
    };
    document.title = 'Contacto · Buda';
  }

  /* ==================================================================
     RUTAS
     ================================================================== */
  function ruta() {
    var h = location.hash.replace(/^#\/?/, ''), partes = h.split('?');
    var seg = partes[0].split('/').filter(Boolean).map(decodeURIComponent), params = {};
    (partes[1] || '').split('&').forEach(function (kv) { if (kv) { var a = kv.split('='); params[a[0]] = decodeURIComponent(a[1] || ''); } });
    var inicio = !seg.length;
    $('#vistaInicio').hidden = !inicio; $('#vista').hidden = inicio;
    cerrarTodo();
    if (inicio) { document.title = 'Buda · Joyas en plata 925, acero y alpaca'; }
    else if (seg[0] === 'tienda') vistaTienda(seg, params);
    else if (seg[0] === 'p') vistaProducto(+seg[1]);
    else if (seg[0] === 'ayuda') vistaAyuda(seg[1]);
    else if (seg[0] === 'sobre-buda') vistaSobre();
    else if (seg[0] === 'contacto') vistaContacto();
    else { location.hash = '#/'; return; }
    if (!(seg[0] === 'ayuda' && seg[1])) window.scrollTo(0, 0);
    $$('.cab__link').forEach(function (a) { a.classList.toggle('is-act', !inicio && a.getAttribute('href') === '#/' + seg[0]); });
  }

  /* ---------- Paneles ---------- */
  function abrir(panel) {
    cerrarTodo();
    if (panel === 'carrito') pintarCarrito();
    if (panel === 'favs') pintarFavs();
    var el = { carrito: $('#panelCarrito'), favs: $('#panelFavs'), buscar: $('#buscador') }[panel];
    el.hidden = false; if (panel !== 'buscar') $('#velo').hidden = false;
    document.body.style.overflow = 'hidden';
    if (panel === 'buscar') { $('#buscarInput').value = ''; pintarBusqueda(); $('#buscarInput').focus(); }
    else el.querySelector('[data-cerrar]').focus();
  }
  function cerrarTodo() {
    ['#panelCarrito', '#panelFavs', '#buscador', '#velo', '#menuMovil'].forEach(function (s) { $(s).hidden = true; });
    $('#btnMenu').setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }
  function pintarBusqueda() {
    var q = sinAcentos($('#buscarInput').value.trim()), el = $('#buscarRes');
    if (q.length < 2) { el.innerHTML = '<p class="buscador__nada">Probá con: ' + ['punto de luz', 'ojo turco', 'ear cuff', 'nácar', 'acero dorado'].map(function (s) { return '<button class="chip" style="background:var(--papel);margin:0 4px 6px 0" data-sug="' + s + '">' + s + '</button>'; }).join('') + '</p>'; return; }
    var l = PRODS.filter(function (p) { return sinAcentos(p.n + ' ' + p.d + ' ' + p.c.join(' ')).indexOf(q) > -1; });
    el.innerHTML = l.length ? l.slice(0, 12).map(tarjeta).join('') + (l.length > 12 ? '<p class="buscador__nada"><a class="enlace" href="#/tienda?q=' + encodeURIComponent($('#buscarInput').value.trim()) + '">Ver los ' + l.length + ' resultados</a></p>' : '')
      : '<p class="buscador__nada">No encontramos piezas con “' + esc($('#buscarInput').value) + '”. Probá con otra palabra o <a href="https://wa.me/' + CFG.whatsapp + '" target="_blank" rel="noopener">consultanos por WhatsApp</a>.</p>';
  }

  /* ---------- Eventos ---------- */
  function eventos() {
    document.addEventListener('click', function (e) {
      var t = e.target, b;
      if ((b = t.closest('[data-add]'))) { e.preventDefault(); sumar(+b.dataset.add, 1, b.closest('.tar, .pieza, .item') || b); if (!$('#panelFavs').hidden) pintarFavs(); return; }
      if ((b = t.closest('[data-fav]'))) { e.preventDefault(); alternarFav(b.dataset.fav); return; }
      if ((b = t.closest('[data-cant]'))) { fijarCantidad(b.dataset.cant, (carrito[b.dataset.cant] || 0) + (+b.dataset.d)); return; }
      if ((b = t.closest('[data-quitar]'))) { fijarCantidad(b.dataset.quitar, 0); return; }
      if ((b = t.closest('[data-tab]'))) { tabAct = b.dataset.tab; pintarEstante(); return; }
      if ((b = t.closest('[data-sug]'))) { $('#buscarInput').value = b.dataset.sug; pintarBusqueda(); return; }
      if ((b = t.closest('[data-hoy]'))) { hoyCat = b.dataset.hoy; hoyVer = 24; pintarHoy(); return; }
      if (t.closest('#hoyVerMas')) { hoyVer += 24; pintarHoy(); return; }
      if (t.closest('#verMas')) { filtros.ver += 24; pintarGrilla(); return; }
      if (t.closest('#limpiarFiltros')) { location.hash = '#/tienda'; filtros.stock = false; filtros.orden = 'destacados'; ruta(); return; }
      if (t.closest('#btnPedido')) { window.open('https://wa.me/' + CFG.whatsapp + '?text=' + encodeURIComponent(textoPedido()), '_blank', 'noopener'); return; }
      if (t.closest('[data-cerrar]') || t.id === 'velo') { cerrarTodo(); return; }
      if (t.closest('.buscador__res a, .menu-movil a')) cerrarTodo();
    });
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (t.name === 'pago') { pago = t.value; mem.guardar('pago', pago); pintarCarrito(); }
      if (t.name === 'envio') { envio = t.value; mem.guardar('envio', envio); pintarCarrito(); }
      if (t.id === 'fM') { filtros.m = t.value; filtros.ver = 24; pintarGrilla(); }
      if (t.id === 'fP') { filtros.pr = t.value; filtros.ver = 24; pintarGrilla(); }
      if (t.id === 'fO') { filtros.orden = t.value; pintarGrilla(); }
      if (t.id === 'fS') { filtros.stock = t.checked; filtros.ver = 24; pintarGrilla(); }
    });
    document.addEventListener('input', function (e) {
      if (e.target.id === 'fQ') { filtros.q = e.target.value; filtros.ver = 24; pintarGrilla(); }
      if (e.target.id === 'buscarInput') pintarBusqueda();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') cerrarTodo();
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); abrir('buscar'); }
      if (e.key === 'Enter' && e.target.id === 'buscarInput' && e.target.value.trim()) location.hash = '#/tienda?q=' + encodeURIComponent(e.target.value.trim());
    });
    $('#btnCarrito').addEventListener('click', function () { abrir('carrito'); });
    $('#dropCaja').addEventListener('click', function () { abrir('carrito'); });
    $('#ticketVer').addEventListener('click', function () { abrir('carrito'); });
    $('#btnFavs').addEventListener('click', function () { abrir('favs'); });
    $('#btnBuscar').addEventListener('click', function () { abrir('buscar'); });
    $('#btnMenu').addEventListener('click', function () {
      var abierto = this.getAttribute('aria-expanded') === 'true';
      cerrarTodo();
      if (!abierto) { $('#menuMovil').hidden = false; this.setAttribute('aria-expanded', 'true'); document.body.style.overflow = 'hidden'; }
    });
    $('#formNews').addEventListener('submit', function (e) {
      e.preventDefault();
      var v = $('#newsEmail').value.trim(), ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      $('#newsMsg').textContent = ok ? 'Email válido. En este borrador la suscripción todavía no se envía: se conecta al publicar.' : 'Revisá el email: falta el formato nombre@dominio.com.';
    });
    window.addEventListener('scroll', function () { $('#cab').classList.toggle('is-scroll', scrollY > 8); }, { passive: true });
    window.addEventListener('hashchange', ruta);
  }

  iniciarInicio();
  iniciarArrastre();
  eventos();
  pintarEstadoCarrito();
  pintarEstadoFavs();
  ruta();
  var demoHecha = false, demoT;
  function intentarDemo() {
    clearTimeout(demoT);
    demoT = setTimeout(function () {
      if (demoHecha) return;
      var b = $('#dropCaja').getBoundingClientRect(), a = $('#estante').getBoundingClientRect();
      if ($('#vista').hidden && a.top > 40 && b.bottom < innerHeight) { demoHecha = true; window.removeEventListener('scroll', intentarDemo); demoAlhajero(); }
    }, 700);
  }
  window.addEventListener('scroll', intentarDemo, { passive: true });
  intentarDemo();
})();
