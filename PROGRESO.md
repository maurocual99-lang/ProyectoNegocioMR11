# Progreso — rama `MejorasVentas`

Registro de lo que se hizo en esta rama, para quien siga el trabajo o arme la próxima versión.

Estado: **probado y listo para revisar**. No se generó instalador nuevo: Maca lo publica con los cambios que se suben al repositorio.

---

## 1. Ventas (commit `df16bb7b`)

- **Confirmación al salir con productos cargados**: si hay una venta en curso, pide confirmar antes de salir de Ventas o de cerrar la ventana con la X. Si la venta está vacía, sale directamente.
- **Foco automático en el campo de escaneo** al entrar a Ventas y después de cada acción.
- **Escaneo desde cualquier lugar de la pantalla**: el lector de códigos se detecta aunque el cursor no esté en el campo (teclas a menos de 50 ms, 4 caracteres o más, termina en Enter). Archivo: `frontend/src/Producto/useLectorCodigo.ts`.
- **Productos sin código de barras**: el código pasa a ser opcional. Los productos sin código se agregan con **Buscar producto**.
- **Monto libre**: agrega a la venta un importe suelto, con descripción opcional ("Varios" por defecto). Se puede dejar fiado como cualquier venta.
  - Migración `backend/database/migrations/006_monto_libre.sql`: `detalle_venta.producto_id` acepta NULL y se agrega la columna `descripcion`.
  - Rutas nuevas: `POST /ventas/:id/productos-id`, `POST /ventas/:id/montos` y `DELETE /ventas/:id/renglones/:detalle_id`.

## 2. Diseño nuevo de toda la app

- **Tema global** (`frontend/src/tema.css`): letra Inter (viene con la app y anda sin internet), un mismo azul en todas las pantallas, y tarjetas, botones, campos, tablas y ventanas con estilo moderno y bordes redondeados.
- **Menú lateral**: azul marino, con el logo grande sobre fondo oscuro y la sección activa en azul.
  - Flecha **<** para esconder el menú. El botón para abrirlo aparece solo cuando el menú está cerrado.
  - El logo es una versión más liviana y nítida: `frontend/imagenes/logo-mr11.png`, de 145 KB contra los 840 KB del original.
- **Inicio nuevo** (`frontend/src/Inicio.tsx`):
  - Cuatro tarjetas de totales, la primera con "x % más/menos que ayer".
  - Recuadro **Comenzar venta**, con carrito, y la actividad reciente al lado.
  - Gráfico de línea de los últimos 7 días, con detalle al pasar el mouse.
  - Accesos rápidos.
- **Catálogo**: tabla más compacta; "Agregar stock", "Editar" y "Eliminar" en una sola fila.
- **Agregar producto** (acceso rápido): abre el Catálogo con la ventana de alta ya abierta, en vez de una pantalla vacía.

## 3. Productos: detectar producto existente al cargar uno nuevo

En **Nuevo producto**, al escanear o escribir un código que ya existe (o el nombre exacto de un producto sin código):

- Se completan solos el nombre, la categoría, la forma de venta y el precio actual.
- Aparece un aviso: *"Modificá el precio si hace falta, ingresá el stock que llega y tocá Guardar cambios"*.
- El stock **se suma**: se ve "Stock actual 10 → Quedará 15".
- **No es este** descarta la sugerencia y sigue como alta normal.
- El Enter del lector en el campo de código ya no envía el formulario.

## 4. Deudores

- **Lista en tarjetas**. Cada tarjeta muestra:
  - iniciales, nombre y apodo;
  - cuánto debe, cuántas ventas tiene pendientes y desde cuándo debe;
  - el teléfono.
  - La franja de color indica la antigüedad: azul reciente, naranja desde 15 días, rojo desde 30 días.
- **Buscador**, **filtros** Con deuda / Al día / Todos, y el total adeudado arriba.
- **Ordenar** por **Más plata** (el que más debe primero) o **Más antigua** (la deuda más vieja primero).
- `GET /deudores` ahora devuelve también `ventas_pendientes`, `deuda_total` y `deuda_desde` de cada cliente.

## 5. Ventas fiadas: autocompletar del cliente

- Al elegir "Queda debiendo", los clientes aparecen **mientras se escribe**, sin tocar "Buscar".
- La búsqueda encuentra nombre, apellido o apodo, en cualquier orden, y muestra primero los que empiezan con lo escrito. La parte que coincide aparece resaltada.
- Con el teclado: ↑ ↓ para moverse, Enter para elegir, Esc para borrar.
- Backend: `buscarCliente` en `backend/src/models/clienteDeudor.js` (máximo 10 resultados).

## 6. Resúmenes

- Los **gráficos** van antes que la lista de deudores.
- **Personas con deuda** es un **desplegable**: cerrado muestra cuántas personas deben y el total. Abierto muestra la lista, con una barra proporcional a lo que debe cada uno.

## 7. Datos de prueba

Script `backend/scripts/datos-prueba.js`:

```
cd backend
node scripts/datos-prueba.js            # carga 39 productos, 12 clientes, ~270 ventas de 45 días y pagos
node scripts/datos-prueba.js --borrar   # borra SOLO lo que cargó el script
```

- Los códigos de barras de prueba empiezan con `200` (rango interno), así que no chocan con productos reales.
- El script guarda los ids creados en `C:\ProgramData\MR11\datos-prueba.json` para poder borrarlos después.
- En la PC de Mauro **están cargados** al momento de este registro.

---

## Prueba general — 21/12/2026

**Chequeos automáticos**
- Tests del backend: 16 de 16 OK.
- `tsc --noEmit` sin errores.
- `npm run build` OK.

**Recorrido completo en el navegador** (Edge controlado por script, contra la base real). Se crearon un producto y un cliente de prueba, y al final se borró todo lo que generó la prueba.

| Paso | Resultado |
|---|---|
| Inicio carga los totales, el gráfico y la actividad | OK |
| Alta de producto nuevo (precio 1000, stock 10) | OK |
| Mismo código otra vez: aviso, datos completados, stock 10 → 15, precio 1200 | OK |
| Catálogo: el buscador encuentra el producto | OK |
| Ventas: el campo de escaneo arranca con el foco | OK |
| Ventas: escaneo fuera del campo agrega el producto | OK |
| Ventas: monto libre de $500, total $1.700, finaliza y descuenta stock | OK |
| Fiado: el autocompletar encuentra al cliente, Enter lo elige, la venta queda anotada | OK |
| Deudores: la tarjeta muestra la deuda, ordenar Más antigua / Más plata | OK |
| Deudores: cobro total, el cliente queda sin deuda | OK |
| Resúmenes: gráficos primero, desplegable cerrado que se abre al tocarlo | OK |

## Publicación

- 30/12/2026: Maca publicó la **0.2.8**, que **no** incluye esta rama (solo el arreglo de escaneo y la calculadora de vuelto).
- `MejorasVentas` se pasó a `DistribucionCliente` para publicarla como **0.2.9**. Los pasos están en [`CAMBIOS-PARA-MACA.md`](CAMBIOS-PARA-MACA.md).
- Para firmar desde la PC de Mauro falta copiar el archivo `mr11.key` (por pendrive) a `C:\Users\hp\.tauri\`.

## Pendiente / a decidir

- **Stock al actualizar un producto existente**: hoy **suma** lo que ingresa. Si se prefiere que **reemplace** el stock, es un cambio chico en `ProductoCreate.tsx`.
- La ruta `GET /ventas/deudores` quedó sin uso desde el frontend: la lista de Deudores usa `GET /deudores`. Se puede borrar más adelante.
- **Modo oscuro**: pedido para ver cómo queda. Va en otra rama, después de la 0.2.9.
