# Conectar el Prode con Google (5 minutos)

El backend es un **Google Apps Script** que guarda los pronósticos del Prode en una **Google Sheet** y calcula el ranking en el servidor.

## 1. Crear el script

1. Entrá a <https://script.google.com> con tu cuenta de Google y tocá **Nuevo proyecto**.
2. Ponele de nombre **SAS CUP 2026 Prode** (arriba a la izquierda).
3. Borrá todo lo que aparece en `Código.gs` y pegá el contenido de [`Code.gs`](Code.gs).
4. Guardá con **⌘ + S**.

## 2. Crear la planilla

1. Arriba, en el menú de funciones, elegí **`setup`** y tocá **▶ Ejecutar**.
2. Google te va a pedir permisos: **Revisar permisos**, elegí tu cuenta, después **Configuración avanzada**, después **Ir a SAS CUP 2026 Prode (no seguro)** y por último **Permitir**.
   > Aparece "no seguro" porque el script es tuyo y no está verificado por Google. Es normal.
3. En el **Registro de ejecución** abajo vas a ver el link a la planilla. Ya quedaron creadas las hojas **`Resultados`**, **`Prode_Etapa1`** y **`Prode_Etapa2`**.

## 3. Publicarlo

1. Tocá **Implementar → Nueva implementación**.
2. En el engranaje ⚙️ elegí **Aplicación web**.
3. Completá así:
   - **Ejecutar como:** Yo
   - **Quién tiene acceso:** **Cualquier persona**
4. Tocá **Implementar** y copiá la **URL de la aplicación web** (termina en `/exec`).

## 4. Pegar la URL en la página

Al principio de `assets/js/inscripcion.js` (línea 8):

```js
const SCRIPT_URL = "https://script.google.com/macros/s/XXXXXXXX/exec";
```

Listo. Abrí la web y verificá que el estado del Prode cargue (el ranking y los botones de envío se actualizan con el estado del servidor).

---

### Durante el torneo

- Si actualizaste [`Code.gs`](Code.gs), recordá volver a publicar: **Implementar → Gestionar implementaciones → ✏️ → Versión: Nueva versión → Implementar** (la URL no cambia).
- Opcionalmente ejecutá **`setup`** una vez desde el editor para crear al instante las 3 pestañas en tu planilla si faltan:
  1. **`Resultados`**: cargá ahí `Goles A`, `Goles B`, `Penales` *(solo si empataron, eligiendo `Equipo A` o `Equipo B`)* y cambiá **`Estado`** a `Finalizado` a medida que terminen los partidos.
  2. **`Prode_Etapa1`** y **`Prode_Etapa2`**: guardan cada pronóstico identificado por `@instagram` (completo para que puedas contactar al ganador; en la web se muestra parcialmente oculto) + `PinHash` (PIN de 4 dígitos cifrado para permitir ediciones solo hasta las **17:45 hs**).
- Apenas marques los **4 Cuartos (`qf1` a `qf4`)** como `Finalizado` en **`Resultados`**, la web habilita automáticamente la **Etapa 2 (Semis y Finales de Oro y Plata)** con los cruces reales y calcula el ranking en vivo (la página consulta el estado cada **45 segundos** y también al volver a la pestaña). Los cambios en `Resultados` invalidan la caché al instante en la siguiente consulta.
- **Si alguien olvida su PIN** y te escribe por DM a `@sascupoficial`: entrá a `Prode_Etapa1` (y/o `Prode_Etapa2`), buscá su fila y **borrá el contenido de la celda `PinHash` (columna E)** para dejarla vacía. Con eso el jugador podrá volver a enviar el formulario eligiendo un PIN nuevo sin perder su lugar ni duplicar fila.

### Seguridad del Prode

- **Límite de intentos de PIN:** tras **5 intentos fallidos** para un mismo `@Instagram` y etapa, la búsqueda queda bloqueada **15 minutos** (se guarda en la caché del script).
- **Nombres y planilla:** los nombres/apodos que empiezan con `=`, `+` o `-` se rechazan antes de escribirlos en la planilla para evitar fórmulas en Google Sheets.
