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
