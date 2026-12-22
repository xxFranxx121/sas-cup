# Conectar el formulario con Google (5 minutos)

Las inscripciones llegan a una **Google Sheet** y los archivos (logo, foto y comprobante) se guardan en una **carpeta de Drive**, con una subcarpeta por equipo.

## 1. Crear el script

1. Entrá a <https://script.google.com> con tu cuenta de Google y tocá **Nuevo proyecto**.
2. Ponele de nombre **SAS CUP 2026 Inscripciones** (arriba a la izquierda).
3. Borrá todo lo que aparece en `Código.gs` y pegá el contenido de [`Code.gs`](Code.gs).
4. *(Opcional)* Si querés recibir un mail por cada inscripción, poné tu mail en la línea `const NOTIFY_EMAIL = "";`.
5. Guardá con **⌘ + S**.

## 2. Crear la planilla y la carpeta

1. Arriba, en el menú de funciones, elegí **`setup`** y tocá **▶ Ejecutar**.
2. Google te va a pedir permisos: **Revisar permisos**, elegí tu cuenta, después **Configuración avanzada**, después **Ir a SAS CUP 2026 Inscripciones (no seguro)** y por último **Permitir**.
   > Aparece "no seguro" porque el script es tuyo y no está verificado por Google. Es normal.
3. En el **Registro de ejecución** abajo vas a ver los links a la planilla y a la carpeta. Ya están creadas en tu Drive.

## 3. Publicarlo

1. Tocá **Implementar → Nueva implementación**.
2. En el engranaje ⚙️ elegí **Aplicación web**.
3. Completá así:
   - **Ejecutar como:** Yo
   - **Quién tiene acceso:** **Cualquier persona**
4. Tocá **Implementar** y copiá la **URL de la aplicación web** (termina en `/exec`).

## 4. Pegar la URL en la página

Al principio de `assets/js/inscripcion.js` (línea 10):

```js
const SCRIPT_URL = "https://script.google.com/macros/s/XXXXXXXX/exec";
```

Listo. Hacé una inscripción de prueba y revisá que aparezca en la planilla.

---

### Durante el torneo (Prode oficial en 2 etapas)

- Si actualizaste [`Code.gs`](Code.gs), recordá volver a publicar: **Implementar → Gestionar implementaciones → ✏️ → Versión: Nueva versión → Implementar** (la URL no cambia).
- Opcionalmente ejecutá **`setup`** una vez desde el editor para crear al instante las 3 pestañas nuevas en tu planilla:
  1. **`Resultados`**: cargá ahí `Goles A`, `Goles B`, `Penales` *(solo si empataron, eligiendo `Equipo A` o `Equipo B`)* y cambiá **`Estado`** a `Finalizado` a medida que terminen los partidos.
  2. **`Prode_Etapa1`** y **`Prode_Etapa2`**: guardan cada pronóstico identificado por `@instagram` (completo para que puedas contactar al ganador; en la web se muestra parcialmente oculto) + `PinHash` (PIN de 4 dígitos cifrado para permitir ediciones solo hasta las **17:45 hs**).
- Apenas marques los **4 Cuartos (`qf1` a `qf4`)** como `Finalizado` en **`Resultados`**, la web habilita automáticamente la **Etapa 2 (Semis y Finales de Oro y Plata)** con los cruces reales y calcula el ranking en vivo (la página consulta el estado cada **45 segundos** y también al volver a la pestaña). Los cambios en `Resultados` invalidan la caché al instante en la siguiente consulta.
- **Si alguien olvida su PIN** y te escribe por DM a `@sascupoficial`: entrá a `Prode_Etapa1` (y/o `Prode_Etapa2`), buscá su fila y **borrá el contenido de la celda `PinHash` (columna E)** para dejarla vacía. Con eso el jugador podrá volver a enviar el formulario eligiendo un PIN nuevo sin perder su lugar ni duplicar fila.

### Seguridad del Prode

- **Límite de intentos de PIN:** tras **5 intentos fallidos** para un mismo `@Instagram` y etapa, la búsqueda queda bloqueada **15 minutos** (se guarda en la caché del script).
- **Nombres y planilla:** los nombres/apodos que empiezan con `=`, `+` o `-` se rechazan en el Prode, y las inscripciones antiguas se guardan como texto seguro para evitar fórmulas en Google Sheets.
