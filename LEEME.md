# Buda — borrador de web nueva

Borrador de rediseño. **No toca buda.com.uy**: es una carpeta aparte, estática.

## Cómo verla

```bash
cd /Users/user/Desktop/Claude/CLIENTES/BUDA/web_nueva && python3 -m http.server 4173
```

Y abrir http://localhost:4173

## Qué hay

- `index.html`, `css/styles.css`, `js/app.js`: la web (una sola página, sin dependencias).
- `js/data.js`: catálogo relevado de buda.com.uy el 9/12/2026 (281 productos, 262 con stock). Es una foto de ese día: precios y stock no se actualizan solos.
- Las fotos de producto se cargan desde el CDN de la web actual (cfluna.com).
- Reglas del negocio (envío gratis, costos de envío, 3x2 Brilli, WhatsApp) al principio de `js/app.js`, en `CFG`.

## Pendiente para publicar

- Conectar carrito y pago a LUNA (hoy el pedido sale por WhatsApp).
- Newsletter, login y cuenta de cliente.

## Estado al 9/12/2026

- Publicado como borrador en https://scarlattopablo-star.github.io/buda-web-borrador/ (repo `scarlattopablo-star/buda-web-borrador`, GitHub Pages). Para actualizarlo: commit y push a `main`.
- Panel de administración de prueba en `admin.html` (`js/admin.js`, `js/ajustes.js`, `css/admin.css`). Guarda en el navegador (`localStorage`, clave `buda.admin`); no tiene login ni base de datos.

## Para migrar (dejar LUNA y reemplazar buda.com.uy)

1. Base de datos y login para el panel, así los cambios de Giovanna los ven todos.
2. Copiar todas las fotos a hosting propio: hoy se cargan del CDN de LUNA y dejan de verse si se da de baja.
3. Checkout y pagos (Mercado Pago), stock que baje con cada venta, registro de pedidos y métricas de ventas.
4. Dominio buda.com.uy, redirecciones desde las URLs actuales, quitar el `noindex`, pasar Tag Manager y píxeles.
5. Volver a relevar el catálogo justo antes del cambio: `js/data.js` es una foto del 9/12/2026.
6. Completar Términos y condiciones y conectar el newsletter.
