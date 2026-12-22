# SAS CUP 2026 · Sitio oficial y Prode

Sitio web y Prode Oficial de la **SAS CUP 2026** (26 y 27 de diciembre, El Chañar, Santiago Capital), publicado en [sascup.com](https://sascup.com).

- **Home 2026:** equipos, fixture de Cuartos de Final, ranking en vivo y Prode Oficial en 2 etapas.
- **Backend:** Google Apps Script + Google Sheets (sin servidores propios ni build).
- **Archivo 2025:** páginas estáticas de la edición anterior en [`2025/`](2025/), accesibles en [sascup.com/2025/](https://sascup.com/2025/).

## Estructura

```text
.
├── index.html                       # Home 2026: equipos, fixture, Prode y patrocinadores
├── CNAME                            # Dominio personalizado para GitHub Pages (sascup.com)
├── assets/
│   ├── css/inscripcion.css          # Estilos de la home 2026 (Prode, fixture, sponsors)
│   ├── js/inscripcion.js            # Lógica del Prode: estado, formularios, ranking e imagen para compartir
│   └── img/2026/                    # Logos, fondos, escudos, sponsors y premio 2026
├── apps-script/
│   ├── Code.gs                      # Backend del Prode (Apps Script): estado, envíos, edición y ranking
│   └── GUIA.md                      # Instructivo paso a paso del backend
├── 2025/                            # Archivo estático 2025, autocontenido
│   ├── index.html · equipos.html · estadisticas.html · reglamento.html · sponsors.html
│   └── assets/                      # CSS e imágenes propias del archivo 2025
├── .gitignore
└── README.md
```

No hay dependencias ni paso de compilación: el frontend es HTML, CSS y JavaScript estático.

## Cómo funciona el Prode (2026)

El frontend consulta el backend de Apps Script y este lee/escribe en una planilla de Google:

| Hoja | Uso |
| --- | --- |
| `Resultados` | Marcadores oficiales que carga la organización: `Clave`, `Fase`, `Equipo A`, `Goles A`, `Goles B`, `Equipo B`, `Penales (Equipo A / Equipo B)`, `Estado` (`Pendiente`/`Finalizado`). |
| `Prode_Etapa1` | Pronósticos de Cuartos de Final (un jugador por `@Instagram`). |
| `Prode_Etapa2` | Pronósticos de Semifinales y Finales de Oro y Plata. |

**API del Web App** (URL configurada en `SCRIPT_URL`, al inicio de `assets/js/inscripcion.js`):

- `GET ?action=prode`: estado público del Prode (`stage1Open`, `stage2Open`, `stage2Closed`, `results`, `matchStats`, `leaderboard`, `serverNow`). No expone PIN, `@Instagram` completo, códigos de recibo ni totales de votos.
- `POST` con cuerpo JSON y `Content-Type: text/plain;charset=utf-8` (para evitar el preflight CORS que Apps Script no soporta) y `action`:
  - `prode_stage1`: crea o edita el pronóstico de Cuartos.
  - `prode_stage2`: crea o edita el pronóstico de Semifinales y Finales.
  - `prode_lookup`: recupera un pronóstico con `@Instagram` + PIN.
- Incluye un campo honeypot `website` para bots.

**Cierres y etapas:**

- Etapa 1: cierra el **26/12/2026 a las 17:45** (`2026-12-26T17:45:00-03:00`).
- Etapa 2: cierra el **27/12/2026 a las 17:45** (`2026-12-27T17:45:00-03:00`). Se habilita automáticamente cuando los 4 Cuartos (`qf1`–`qf4`) figuran como `Finalizado` en `Resultados`.
- Las fechas están en `STAGE1_CLOSE_ISO` / `STAGE2_CLOSE_ISO` en `apps-script/Code.gs` y como valores por defecto (`STAGE1_CLOSE_DEFAULT` / `STAGE2_CLOSE_DEFAULT`) en `assets/js/inscripcion.js`. El estado del servidor manda sobre el frontend.
- La página se actualiza sola cada **45 segundos** (pausada con la pestaña oculta y al volver a ella) y el servidor cachea el estado 45 segundos; la caché se invalida al instante cuando cambian los resultados oficiales (fingerprint de `Resultados`).

**Puntaje** (según el reglamento mostrado en la web):

- **3 pts** por acertar ganador o empate (45/60 min).
- **+2 pts** por marcador exacto (5 pts en total).
- **+1 pt** extra por acertar los penales en un empate acertado.
- **+5 pts** por acertar el campeón de Copa Oro o Plata. Si además acertás los dos finalistas, se suman aparte los puntos del partido.
- Desempate: mayor cantidad de marcadores exactos.

**Seguridad y privacidad:**

- Nombres/apodos que empiezan con `=`, `+` o `-` se rechazan para evitar fórmulas en Sheets.
- El PIN de 4 dígitos se guarda como hash SHA-256 con sal; nunca se devuelve en el estado público.
- Límite de **5 intentos fallidos de PIN** por `@Instagram` y etapa; al superarlo, la búsqueda queda bloqueada **15 minutos**.
- Si alguien olvida su PIN, la organización borra su `PinHash` (columna E) desde la planilla para permitirle reenviar el formulario.
- El estado público del ranking no incluye `@Instagram`, códigos de recibo ni totales de votos: solo nombre, puntos y pronósticos cuando la etapa ya cerró.

## Backend y planilla

El instructivo completo está en [`apps-script/GUIA.md`](apps-script/GUIA.md). Resumen:

1. Crear un proyecto en [script.google.com](https://script.google.com), pegar [`apps-script/Code.gs`](apps-script/Code.gs) y guardar.
2. Ejecutar la función `setup` (crea la planilla si no existe y las hojas `Resultados`, `Prode_Etapa1`, `Prode_Etapa2`).
3. **Implementar → Nueva implementación → Aplicación web** (Ejecutar como: *Yo*; Acceso: *Cualquier persona*).
4. Copiar la URL `/exec` en `SCRIPT_URL` de `assets/js/inscripcion.js`.

> Para cambiar el backend en producción hay que pegar el nuevo `Code.gs` en el editor de Apps Script y volver a publicar (**Implementar → Gestionar implementaciones → ✏️ → Nueva versión**). La URL `/exec` no cambia. Los cambios en el frontend se publican solos al hacer push a `main`.

Para editar equipos, cruces o etiquetas hay que mantener sincronizados `TEAMS`, `QF_MATCHES` y `MATCH_LABELS` en `assets/js/inscripcion.js` con `BRACKET_PAIRS`, `TEAM_LABELS` y `RESULTS_TEMPLATE` en `apps-script/Code.gs`.

## Desarrollo local

```bash
python3 -m http.server 8000
# abrir http://localhost:8000/
```

- La página local usa el mismo backend de producción (`SCRIPT_URL`): las lecturas son públicas, pero **no envíes pronósticos de prueba** porque se guardarían en la planilla real.
- Al modificar `assets/css/inscripcion.css` o `assets/js/inscripcion.js`, actualizá el parámetro `?v=` en `index.html` para evitar caché vieja en los navegadores.

## Publicación

- **Frontend:** GitHub Pages desde la rama `main` del repo [`xxFranxx121/sas-cup`](https://github.com/xxFranxx121/sas-cup) con dominio propio `sascup.com` (`CNAME`). Basta con commit + `git push origin main`.
- **Backend:** se publica manualmente desde Apps Script (ver arriba).

## Archivo 2025

Las 5 páginas de `2025/` son estáticas y autocontenidas: usan `2025/assets/css/styles.css` y `2025/assets/img/...` con rutas relativas, sin JavaScript de Apps Script ni dependencias del código 2026. Se pueden agregar o reemplazar imágenes en `2025/` sin tocar la home actual. Las imágenes pesadas se optimizaron (planteles y fotos MVP a 1600 px en JPEG; logos/escudos a PNG de hasta 512 px; banderas a 1536 px) para que el archivo cargue rápido.

## Material archivado (fuera del repo)

En tu Mac, fuera de Git, quedó una copia de todo lo que se quitó del sitio:

```text
/Users/franciscodecilia/Desktop/cosas sascup/archivo-sascup/
├── codigo-legado-inscripcion/     # Copia previa de inscripcion.js, inscripcion.css y Code.gs con el formulario viejo de inscripción
├── imagenes-sin-uso/              # 28 imágenes que ninguna página usaba (≈5,3 MB)
├── logos-2026-variantes/          # 8 PNG IMG_*.PNG de la carpeta padre, variantes de logo no usadas (≈7,6 MB)
└── respaldos-antes-de-optimizar/  # Originales de las 31 imágenes 2025 antes de optimizarlas (≈58 MB)
```

Nada de esa carpeta se publica; si hiciera falta recuperar una imagen o el código viejo, se copia de vuelta al repo.
