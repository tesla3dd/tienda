# Tienda Tesla 3D

Tienda estática para GitHub Pages: catálogo con stock, carrito con total y pedido por WhatsApp.

## Cómo editar

- **Datos de la tienda** (WhatsApp, correo, Hoja de Google): `config.js`.
- **Productos, precios y stock**: `productos.csv`, o una Hoja de Google publicada como CSV con las mismas columnas:
  `id, nombre, categoria, precio, stock, descripcion, incluye, foto, origen`.
  - `stock` vacío = "Consultar stock". `precio` vacío = "Precio por confirmar" (no se puede agregar al carrito).
  - `disponible_desde` (opcional): `proximamente` muestra el producto sin fecha y sin poder comprarlo. Con una fecha
    (`2027-01-31`) hay cuenta regresiva y, al llegar, **se vuelve comprable solo** si tiene precio y stock.
    Para ponerlo a la venta, borra ese valor y escribe el stock real.
- El stock **no baja solo**: actualízalo cuando confirmes una venta por WhatsApp.
- **Adorno de Año Nuevo**: `anioNuevo` en `config.js`. Se quita solo al pasar la fecha `hasta`; con `activo: false` se quita de inmediato.

## Publicar

Settings → Pages → Branch `main`, carpeta `/ (root)`.
