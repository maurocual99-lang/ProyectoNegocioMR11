# Próxima versión de MR11: 0.2.9

Actualizado el 30 de diciembre de 2026 · Rama `DistribucionCliente`

## Estado

- La **0.2.8** está publicada (etiqueta `v0.2.8`). Trae el arreglo del escaneo y la
  calculadora de vuelto.
- El cambio de número de versión de la 0.2.8 **no se subió** al repositorio: el código
  todavía dice `0.2.7`. No hace falta corregirlo a mano, pero la próxima versión tiene que
  ser **0.2.9** o mayor. Si no, el aviso de actualización no la ofrece.
- Todo lo de la 0.2.9 ya está en `DistribucionCliente`. El detalle completo, con la
  prueba general, está en [`PROGRESO.md`](PROGRESO.md).

## Qué trae la 0.2.9

| Cambio | Dónde |
|---|---|
| Escaneo desde cualquier lugar de la pantalla de Ventas | `useLectorCodigo.ts` |
| Productos por unidad sin código de barras (se venden con **Buscar producto**) | Ventas y alta de producto |
| **Monto libre**: importe suelto en la venta, también fiado | Ventas + migración `006` |
| Confirmación al salir o cerrar la ventana con productos cargados | `ConfirmacionVenta.tsx` |
| Diseño nuevo de toda la app, Inicio nuevo y logo más grande | `tema.css`, `Inicio.tsx`, `SideBar` |
| Aviso al cargar un producto que ya existe: completa los datos y suma stock | `ProductoCreate.tsx` |
| Cliente que se autocompleta al dejar una venta fiada | `AgregarDeuda.tsx` |
| Deudores en tarjetas, con buscador, filtros y orden por más plata o más antigua | `ListaDeudores.tsx` |
| Resúmenes: gráficos primero y "Personas con deuda" desplegable | `Resumenes.tsx` |

### Cambia la base de datos

La migración `backend/database/migrations/006_monto_libre.sql` permite renglones sin
producto (`detalle_venta.producto_id` acepta NULL) y agrega la columna `descripcion`.

- El instalador hace una copia de seguridad de la base antes de actualizar
  (`C:\ProgramData\MR11\respaldo-mr11-<fecha>.dump`). Si no puede hacerla, no sigue.
- El backend aplica la migración al arrancar. No borra datos.

### Dependencia nueva

Se agregó la letra Inter (`@fontsource-variable/inter`). Después de traer los cambios
hay que correr **`npm install` en `frontend`**.

## Cómo publicar la 0.2.9

1. Traer los cambios e instalar dependencias:

   ```powershell
   git switch DistribucionCliente
   git pull
   cd frontend
   npm install
   cd ..
   ```

2. Generar y firmar la versión (pide la contraseña de la clave):

   ```powershell
   npm run actualizar -- 0.2.9 "Diseño nuevo, deudores en tarjetas, monto libre, productos sin código, cliente que se autocompleta y aviso al cargar un producto repetido."
   ```

3. Instalarla en una PC de prueba y comprobar como mínimo:
   - que abra y muestre los datos;
   - escanear dos productos seguidos y finalizar una venta;
   - dejar una venta fiada eligiendo al cliente con el autocompletar;
   - cerrar con la X teniendo productos cargados: tiene que pedir confirmación.
4. Hacer commit y push del cambio de versión, incluido el `mr11-backend` generado.
5. Crear la release con la etiqueta **`v0.2.9`**, marcada como *latest*. Adjuntar el
   `.exe`, el `.exe.sig` y `latest.json`.
6. Abrir
   <https://github.com/maurocual99-lang/ProyectoNegocioMR11/releases/latest/download/latest.json>
   y comprobar que diga `0.2.9` y que la dirección de `url` descargue el instalador.

## Firmar desde otra PC

Para firmar hacen falta **dos cosas**: el archivo de la clave privada y su contraseña.
La contraseña sola no alcanza.

- El archivo `mr11.key` se copia **por pendrive** (no por chat, mail ni WhatsApp) a
  `C:\Users\<usuario>\.tauri\mr11.key`. Con la variable `MR11_KEY_PATH` se puede usar
  otra ruta.
- **No generar una clave nueva**: las PC que ya tienen MR11 rechazarían esas
  actualizaciones y habría que reinstalar a mano en cada una.
- La clave y su contraseña no se suben a GitHub ni se anotan en el repositorio.

## Para tener en cuenta

- **Cerrar MR11 antes de `npm run dev`.** Los dos usan el puerto 3000: si MR11 está
  abierto, las pruebas se guardan en la base real.
- **Datos de prueba**: `backend/scripts/datos-prueba.js` carga y borra datos de prueba.
  No va en el instalador. Antes de usar una PC de desarrollo para el negocio real,
  borrarlos con `node scripts/datos-prueba.js --borrar`.
- **El backend generado se guarda en Git y pesa unos 91 MB.** GitHub rechaza archivos de
  más de 100 MB, así que más adelante conviene sacarlo del repositorio.
