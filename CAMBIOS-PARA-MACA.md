# Cambios en MR11 después de la 0.2.7

Actualizado el 21 de diciembre de 2026 · Rama `DistribucionCliente`

## Lo urgente

1. **Nadie puede actualizar a la 0.2.7 desde la aplicación.** La release se publicó con
   la etiqueta `v2.0.7` en lugar de `v0.2.7`, y la descarga da error 404.
2. **La 0.2.7 falla al escanear.** El código queda escrito en el campo y el siguiente se
   le pega: después de `1111`, escanear `2222` envía `11112222` y no encuentra el
   producto.

Las dos cosas se resuelven **publicando la 0.2.8** con la etiqueta `v0.2.8`. La publica
Macarena desde su PC, porque ahí está la clave de firma.

## Qué trae la 0.2.8

Todo está en GitHub, en la rama `DistribucionCliente`.

| Cambio | Commit |
|---|---|
| Arreglo del escaneo | `67a7af19` |
| Botones **Cancelar venta** y **Salir** | `67a7af19` |
| Mensaje más claro si falla una actualización | `67a7af19` |
| Calculadora de vuelto | el último de la rama |
| Botón para actualizar una sola PC | el último de la rama |
| Script de firma: busca la clave en cualquier PC y acepta contraseña vacía | el último de la rama |
| Correcciones en `ACTUALIZACIONES.md` y `DESARROLLO-WINDOWS.md` | el último de la rama |

Ningún cambio toca el backend, la base de datos ni las migraciones.

## Antes de publicar: la contraseña de la clave

Si no recordás la contraseña, puede que la clave se haya creado **sin contraseña**.
Probalo así, en **cmd** (no en PowerShell, que descarta el `""` y arruina la prueba):

```
cd /d <carpeta del proyecto>\frontend
echo prueba > %TEMP%\prueba.txt
npx tauri signer sign -f "%USERPROFILE%\.tauri\mr11.key" -p "" "%TEMP%\prueba.txt"
```

- Si muestra un texto largo y termina con `Make sure to include this into the signature
  field...`, la clave no tiene contraseña. Al publicar, cuando pida la contraseña,
  apretá **Enter** sin escribir nada.
- Si dice `Wrong password for that key`, la clave tiene contraseña. **No generes una
  clave nueva** sin hablarlo con Mauro: las PC que ya tienen MR11 rechazarían esas
  actualizaciones y habría que reinstalar a mano en cada una.

## Qué se hizo y cómo

### 1. Arreglo del escaneo

Archivo: `frontend/src/Producto/VentaProducto.tsx`, función `handleKeyDown`.

En la 0.2.7 se había quitado la línea que vaciaba el campo. Se volvió a poner:

```tsx
const codigo = codigoBarra;
setCodigoBarra("");
void escanear(codigo);
```

El campo se vacía antes de enviar, porque la lectora escribe el código siguiente enseguida.

### 2. Botones Cancelar venta y Salir

Están arriba a la derecha en **Ventas**.

- **Cancelar venta** pide confirmación, quita los productos y deja la pantalla lista para
  otra venta. Reutiliza `limpiarVenta()`. No hizo falta cambiar el backend, porque una
  venta sin finalizar no descuenta stock ni suma en caja, resúmenes o deudas.
- **Salir** vuelve a Inicio. Si hay productos cargados, muestra el mismo cartel
  "¿Salir de la venta?" que ya usaba el menú lateral.

Para compartir ese cartel, `rutaPendiente` pasó de `SideBar.tsx` al contexto de
`ConfirmacionVenta.tsx`.

### 3. Mensaje de error de las actualizaciones

Archivo: `frontend/src/Actualizador.tsx`, función `describirError`.

Antes, cualquier falla decía "Revisá la conexión". Ahora un error 404 avisa que el
instalador no está bien publicado, y los demás muestran el detalle real.

### 4. Calculadora de vuelto

Archivos: `VentaProducto.tsx` y `VentaProducto.css`.

Aparece debajo de **Pagó todo** cuando hay productos. Se escribe con cuánto paga el
cliente, o se toca **Justo**, **$10.000** o **$20.000**, y muestra el vuelto o lo que falta.

- Es solo una ayuda en pantalla (estado `pagaCon`): no se envía al backend ni se guarda.
- La venta se registra por el total, igual que antes.
- Se achicó el resumen para que **Finalizar Venta** siga visible en una pantalla de
  1366×768.

### 5. Botón para actualizar una sola PC

Archivos: `scripts/actualizar-local.ps1` y `scripts/actualizar-local.cmd`.

Compila el código de la carpeta y reemplaza el `frontend.exe` instalado. No necesita la
clave de firma y no publica nada.

- Guarda el programa anterior en la subcarpeta `version-anterior`.
- Si MR11 está abierto, pide cerrarlo; no lo cierra a la fuerza.
- Si hay cambios en el backend, se detiene: esos van con el instalador, que respalda la
  base.
- No cambia el número de versión, así que la próxima versión publicada se ofrece igual.

**No reemplaza la actualización normal.** Para todas las PC se sigue publicando una release
firmada.

### 6. Script de firma

Archivo: `scripts/firmar-actualizacion.ps1`.

- Antes buscaba la clave solo en `C:\Users\macar\.tauri\mr11.key`. Ahora la busca en
  la carpeta del usuario de cada PC (`C:\Users\<usuario>\.tauri\mr11.key`), así que en
  tu PC sigue funcionando igual. Con la variable `MR11_KEY_PATH` se puede indicar otra
  ruta.
- Si la contraseña se deja vacía, firma directamente. Antes se quedaba esperando que se
  escribiera la contraseña otra vez.

## Qué se probó

- El frontend compila y pasan las 6 pruebas del backend.
- El escaneo, los botones y el vuelto se probaron en un navegador con un backend
  simulado, sin usar los datos del negocio.
- El instalador de la 0.2.7 está completo y su firma es válida: el problema es solo la
  etiqueta.

**Falta probar** el escaneo con la lectora real y finalizar una venta de verdad.

## Cómo publicar la 0.2.8

1. Traer los cambios y confirmar que aparezca el commit `67a7af19`:

   ```powershell
   git switch DistribucionCliente
   git pull
   git log --oneline -5
   ```

2. Generar y firmar la versión. Pide la contraseña de la clave (si la prueba de arriba
   funcionó con `-p ""`, apretar **Enter** sin escribir nada):

   ```powershell
   npm run actualizar -- 0.2.8 "Arreglo al escanear productos, botones para cancelar o salir de la venta y calculadora de vuelto."
   ```

3. Instalarla en una PC de prueba, escanear dos productos seguidos y finalizar una venta.
4. Hacer commit y push del cambio de versión, incluido el `mr11-backend` generado.
5. Crear la release con la etiqueta **`v0.2.8`**, marcada como *latest*. Adjuntar el
   `.exe`, el `.exe.sig` y `latest.json`.
6. Abrir
   <https://github.com/maurocual99-lang/ProyectoNegocioMR11/releases/latest/download/latest.json>
   y comprobar que diga `0.2.8` y que la dirección de `url` descargue el instalador.

Al terminar, avisarle a Mauro para que actualice.

## Para tener en cuenta

- **Cerrar MR11 antes de `npm run dev`.** Los dos usan el puerto 3000: si MR11 está
  abierto, las pruebas se guardan en la base real.
- **El backend generado se guarda en Git y pesa unos 91 MB.** GitHub rechaza archivos de
  más de 100 MB, así que más adelante conviene sacarlo del repositorio.
- **La clave privada y su contraseña no se comparten** ni se suben a GitHub.
