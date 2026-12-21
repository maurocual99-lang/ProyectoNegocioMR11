# Publicar una actualización de MR11

La aplicación ya consulta la última release de GitHub al iniciarse. Para que una
versión nueva aparezca en la computadora del negocio, la release debe contener el
instalador, su firma y un `latest.json` válido.

## Forma simple (recomendada)

Desde la carpeta principal del proyecto ejecutar un solo comando, cambiando el
número y la descripción:

```powershell
npm run actualizar -- 0.2.1 "Modal de productos más compacto."
```

El comando actualiza la versión, ejecuta las pruebas, empaqueta el backend,
regenera los recursos, construye el instalador, solicita la contraseña de firma
y crea `latest.json`. Al finalizar solamente quedan por subir los tres archivos
indicados a la release de GitHub con la etiqueta del mismo número (`v0.2.1`).

> **La etiqueta tiene que ser exactamente `v` + el número de versión.** La
> dirección de descarga incluye la etiqueta: si se escribe distinta, la descarga da
> error 404 y nadie puede actualizar. Pasó con la 0.2.7, publicada como `v2.0.7`.

Después de generar los archivos, seguir desde el paso 6 de "Flujo para cada
versión": probar el instalador, subir el código, publicar y comprobar.

Los pasos siguientes explican el mismo proceso por separado y sirven para
diagnóstico si el comando automático informa un error.

## Accesos que necesita la persona que publica

- Permiso para subir cambios y crear releases en
  `maurocual99-lang/ProyectoNegocioMR11`.
- La misma clave privada de Tauri que corresponde a la clave pública incluida en
  `frontend/src-tauri/tauri.conf.json`.
- La contraseña de esa clave, si fue creada con contraseña.

`scripts/firmar-actualizacion.ps1` busca la clave en la carpeta del usuario de la
PC que firma: `C:\Users\<usuario>\.tauri\mr11.key`. Para usar otra ubicación,
definir la variable de entorno `MR11_KEY_PATH` con la ruta del archivo.

### Habilitar otra PC para firmar

Todas las PC que firman usan **la misma clave**, la que ya tiene Macarena. No hay
que generar una nueva con `tauri signer generate`: las instalaciones existentes
rechazarían esas actualizaciones, porque solo aceptan la clave pública de
`tauri.conf.json`.

1. Copiar el archivo `mr11.key` de la PC de Macarena (`C:\Users\macar\.tauri\`)
   con un pendrive. No mandarlo por WhatsApp, mail ni nube.
2. En la PC nueva, crear la carpeta `C:\Users\<usuario>\.tauri\` y pegar ahí
   `mr11.key`.
3. Pedirle la contraseña de la clave en persona.
4. Comprobar que funciona: `npm run actualizar` pide la contraseña al final y, si
   es correcta, genera el `.sig` y `latest.json`.

El archivo `mr11.key.pub` no hace falta: la clave pública ya está en
`tauri.conf.json`.

La clave privada no se envía por chat, no se guarda en este repositorio y no se
incluye en el instalador. Si se pierde, las instalaciones existentes no aceptarán
actualizaciones firmadas con otra clave.

## Flujo para cada versión

1. Guardar los cambios de código, **cerrar MR11** y probarlos con `npm run dev`.

   La aplicación instalada y la de desarrollo usan el puerto 3000. Si MR11 queda
   abierto, las pruebas se guardan en la base real del negocio. También ocurre si
   falta `backend/.env`, porque se usa la configuración de la aplicación instalada.

2. Desde la raíz, elegir un número superior al instalado:

   ```powershell
   npm run version:app -- 0.1.2
   ```

3. Volver a generar el backend que se incluye en la aplicación:

   ```powershell
   cd backend
   npm run build:sidecar
   cd ..\frontend
   npm run installer:assets
   ```

4. Confirmar que existe
   `frontend/src-tauri/resources/postgresql-installer.exe` y cargar la clave solo
   en esa terminal:

   ```powershell
   $env:TAURI_SIGNING_PRIVATE_KEY="C:\ruta-segura\mr11.key"
   $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD="contraseña-de-la-clave"
   npm run tauri build
   ```

   Para una clave sin contraseña, usar una cadena vacía en la segunda variable.
   No usar `tauri.local.conf.json`: esa configuración es solo para instaladores de
   prueba y desactiva la firma de actualización.

5. Regresar a la raíz y generar el manifiesto. El texto entre comillas es lo que
   verá la persona usuaria como novedades:

   ```powershell
   cd ..
   npm run release:manifest -- "Nuevo resumen de caja y correcciones de stock."
   ```

   Si el instalador ya fue compilado pero falta firmarlo, usar este comando. La
   contraseña se pide de forma oculta y no queda escrita en el historial:

   ```powershell
   npm run release:sign -- -Notas "Nuevo resumen de caja y correcciones de stock."
   ```

   Este comando crea tanto el archivo `.sig` como `latest.json`.

6. Instalar esa versión en una PC de prueba. Comprobar como mínimo que abra, que al
   escanear dos productos seguidos se carguen los dos y que se pueda finalizar una
   venta.

7. Hacer commit y push de la versión nueva. Incluir los archivos con el número de
   versión y `frontend/src-tauri/binaries/mr11-backend-x86_64-pc-windows-msvc.exe`,
   para que el código de GitHub coincida con lo publicado.

8. En GitHub, crear una release pública (no borrador ni prerelease) con la etiqueta
   `v0.1.2`, escrita exactamente así, y dejar marcado **Set as the latest
   release**. Adjuntar desde `frontend/src-tauri/target/release/bundle/nsis/`:

   - `MR11_0.1.2_x64-setup.exe`
   - `MR11_0.1.2_x64-setup.exe.sig`
   - `latest.json`

9. Publicar la release. Al próximo inicio, una instalación con versión anterior
   mostrará la ventana de actualización de MR11.

10. Comprobar la publicación. Abrir
    <https://github.com/maurocual99-lang/ProyectoNegocioMR11/releases/latest/download/latest.json>,
    confirmar que `version` sea la nueva y abrir la dirección que figura en `url`:
    tiene que empezar a descargar el instalador. Si da 404, revisar la etiqueta.

## Actualizar solo esta PC, sin clave ni release

Sirve para usar en la PC propia los cambios que todavía no se publicaron. Requiere
tener MR11 instalado y Node.js, Rust y las herramientas de C++ de Visual Studio.

Hacer doble clic en `scripts/actualizar-local.cmd`, o ejecutar:

```powershell
npm run actualizar:local
```

Compila el código de la carpeta y reemplaza el `frontend.exe` instalado. Antes
guarda el anterior en la subcarpeta `version-anterior` de la instalación.

- No publica nada ni cambia las demás computadoras.
- No modifica la base ni el backend. Si hay cambios en el backend se detiene: en ese
  caso hay que usar el instalador, que respalda la base antes.
- No cambia el número de versión. Así, la próxima versión publicada se ofrece
  normalmente.

## Reglas importantes

- El número debe aumentar en cada publicación (`0.1.1` → `0.1.2`).
- Los tres archivos deben provenir de la misma compilación.
- No reutilizar una firma `.sig` anterior.
- Antes de publicar para el negocio, instalar y abrir esa versión en una PC de
  prueba. Las migraciones conservan los datos, pero el instalador crea un respaldo
  antes de aplicarlas.
- Los cambios de interfaz se publican con el frontend; los cambios del servidor o
  de base de datos requieren volver a ejecutar `npm run build:sidecar`.
