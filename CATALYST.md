# Software Operativo · Campus Experience en Zoho Catalyst

Guía para el equipo técnico: cómo funciona el software en Zoho Catalyst (Web Client Hosting más una función para el servidor) y cómo se publica desde este repositorio de GitHub.

**Proyecto en Catalyst:** Campus-Experience-OS (id `35863000000014061`, organización `20121257243`, centro de datos UE).
**Web (Development):** https://campus-experience-os-20121257243.development.catalystserverless.eu/app/
**Dashboard de registros:** `/app/dashboard.html` (también desde el menú lateral del software, «Dashboard»).

## Estructura del repositorio

```
catalyst.json                 configuración del proyecto Catalyst (obligatoria para desplegar)
.github/workflows/            despliegue automático en Catalyst en cada cambio de main (catalyst-deploy.yml)
client/                       → Web Client Hosting
  client-package.json
  index.html                  la aplicación (generada con build.js)
  login.html                  acceso ISL, primera instalación y cambio de contraseña (fuente: selfhost/public/login.html)
  inicio.html                 inicio ISL con los departamentos (fuente: selfhost/public/inicio.html)
  ce-shim.js                  puente entre la aplicación y la API
  favicon.svg
  dashboard.html              dashboard de registros (ver dashboard/README.md)
  dashboard-menu.js           acceso «Dashboard» en el menú (independiente de index.html)
  cover.jpg                   imagen de portada del dashboard
functions/campus_api/         → función Advanced I/O (Node.js): login, permisos, datos y Zoho CRM
  catalyst-config.json
  package.json                dependencia: zcatalyst-sdk-node
  index.js                    API
  store.js                    acceso al Data Store (todo lo específico de Catalyst está aquí)
functions/dashboard_api/      → función Advanced I/O aparte: datos del dashboard de registros (dashboard.js, ce_engine.js)
dashboard/                    fuente del dashboard de registros y su README
scripts/comprobar_dashboard.sh comprueba que el dashboard sigue incluido antes de publicar
publicar.sh                   publicar desde el Mac (commit, git pull, comprobación, catalyst deploy, push)
index.html                    la aplicación: AQUÍ se hacen los cambios (client/index.html se genera a partir de ella)
build.js                      regenera client/ y selfhost/app/ a partir de index.html
selfhost/                     alternativa: servidor propio (Node + SQLite). No se usa en Catalyst.
```

**Al cambiar la aplicación:** se edita `index.html` (nunca `client/index.html` directamente), se ejecuta `node build.js` y se suben los cambios a GitHub. El despliegue comprueba que `client/` está regenerado y, si no, se para.

**Al cambiar el dashboard:** se edita `dashboard/` y se regenera `client/dashboard.html` (ver `dashboard/README.md`). Los datos salen de `functions/dashboard_api/dashboard.js` y `ce_engine.js`.

## Publicar cambios en Catalyst

### Automático (GitHub Actions)
Cada cambio que llega a la rama `main` se despliega solo en Catalyst (Development) con `.github/workflows/catalyst-deploy.yml`:
1. instala la CLI de Catalyst y las dependencias de `campus_api`;
2. comprueba que `client/` coincide con `index.html`;
3. ejecuta `catalyst deploy` (web y función).

**Activarlo (una sola vez):**
1. En el ordenador, con la CLI de Catalyst ya iniciada: `catalyst token:generate`. Se abre una dirección con un código de verificación; al confirmarlo, la CLI muestra la clave.
2. En GitHub › repositorio › **Settings › Secrets and variables › Actions › New repository secret**: nombre `CATALYST_TOKEN`, valor la clave.
3. Comprobación: en **Actions › Desplegar en Catalyst › Run workflow**.

Mientras no exista el secreto, el flujo solo muestra un aviso. Si se revoca la clave (`catalyst token:revoke`), hay que generar otra y actualizar el secreto.

### Manual (desde el ordenador)
En la carpeta del proyecto:
```bash
git pull origin main
cd functions/campus_api && npm install --omit=dev && cd ../..
catalyst deploy
```

**Nota:** la consola actual de Catalyst ya no tiene «DevOps › Repositories › Git». GitHub está vinculado en Ajustes › Integraciones, pero el despliegue se hace con la CLI (manual o desde GitHub Actions).

## Cómo funciona

- **La web** (`client/`) se sirve como contenido estático. La aplicación carga primero `/server/campus_api/acl.js`:
  - si no hay sesión, redirige a `login.html`;
  - si la hay, recibe los permisos del usuario y arranca.
- **La función** `campus_api` (`/server/campus_api/...`) hace todo lo demás:
  - login con email y contraseña (scrypt con sal) y sesiones con cookie `HttpOnly`, `Secure` y `SameSite=Strict`;
  - **doble control:**
    1. el usuario debe estar **activo en Zoho CRM**; se comprueba al crearlo, al entrar y cada 30 minutos;
    2. después, los permisos por apartado y subapartado (sin acceso, ver o editar) que da el administrador;
  - consulta a Zoho CRM en **solo lectura**: solo acepta consultas COQL `SELECT`;
  - lee las facturas de Zoho Books (solo lectura) para el control de facturas de Administración;
  - guarda los datos del software en el **Data Store**.
- **Cambios en vivo:** como las funciones no mantienen conexiones abiertas, la aplicación pregunta cada 15 segundos si alguien ha cambiado algo (`/api/changes`). Si el administrador cambia los permisos de un usuario, su página se recarga sola.

## Puesta en marcha

### 1. Crear el proyecto y publicar el código
1. En Catalyst, cread un proyecto. Elegid el centro de datos de la UE si vuestro Zoho CRM está en `.eu`.
2. Publicad el repositorio con la CLI (`catalyst deploy`) o activad el despliegue automático (ver «Publicar cambios en Catalyst»).
3. **Dependencias de la función:** `functions/campus_api` usa `zcatalyst-sdk-node`. La carpeta `functions/campus_api/node_modules` está en el repositorio (el `.gitignore` la deja pasar) y el despliegue automático la reinstala con `npm ci --omit=dev`.
4. El `stack` de `catalyst-config.json` está como `node20`.

### 2. Crear las tablas en el Data Store
En Cloud Scale → Data Store creáis estas 5 tablas, con estas columnas y tipos.
- **Permisos de las tablas:** quitad todos los permisos de las tablas a los usuarios de la app (App User). Solo la función accede a ellas, con permisos de administrador.
- **Columnas:** todas deben admitir valores vacíos, salvo las marcadas con *.

**CEUsers**
| columna | tipo |
|---|---|
| email* | Var Char (255) |
| name* | Var Char (255) |
| zoho_id* | Var Char (64) |
| zoho_role | Var Char (255) |
| zoho_profile | Var Char (255) |
| pass_hash* | Var Char (255) |
| is_admin | Boolean |
| active | Boolean |
| perms | Text |
| must_change | Boolean |
| last_login | Var Char (40) |
| zoho_ok_at | BigInt |
| zoho_status | Var Char (20) |
| ver | Int |

**CESessions**
| columna | tipo |
|---|---|
| token_hash* | Var Char (64) |
| user_id* | BigInt |
| created_at | BigInt |
| last_seen | BigInt |
| zoho_checked_at | BigInt |
| ip | Var Char (64) |
| ua | Var Char (255) |

**CEDocs**: horarios, equipos, peticiones y seguimiento. Un documento grande se guarda en trozos de 9.000 caracteres, porque una columna Text admite 10.000.
| columna | tipo |
|---|---|
| col* | Var Char (20) |
| doc_id* | Var Char (200) |
| part | Int |
| parts | Int |
| data | Text |
| updated_at | Var Char (40) |
| updated_by | BigInt |

**CEAudit**: registro de actividad.
| columna | tipo |
|---|---|
| ts | Var Char (40) |
| user_id | BigInt |
| email | Var Char (255) |
| action | Var Char (60) |
| detail | Text |
| ip | Var Char (64) |

**CEMeta**: intentos fallidos de acceso y avisos de cambios.
| columna | tipo |
|---|---|
| k* | Var Char (200) |
| v | Text |

### 3. Credenciales de Zoho CRM (solo lectura)
Cread un **Self Client** en la consola de API de Zoho, con el mismo centro de datos que vuestro CRM.
- **Scopes:** `ZohoCRM.coql.READ,ZohoCRM.modules.READ,ZohoCRM.users.READ,ZohoBooks.invoices.READ,ZohoBooks.creditnotes.READ,Desk.tickets.READ,Desk.basic.READ`
- Los dos de **Zoho Desk** (desde el 18/11) son para leer los tickets en Atención al público › Estadísticas. Sin ellos, el software funciona igual y en Estadísticas sale «No se han podido leer los tickets de Zoho Desk».
- Cambiad el código generado por un *refresh token*:
  ```bash
  curl -X POST "https://accounts.zoho.eu/oauth/v2/token" \
    -d "grant_type=authorization_code" -d "client_id=…" -d "client_secret=…" -d "code=…"
  ```

### 4. Variables de entorno de la función `campus_api`
Se configuran en la consola (Serverless → Functions → campus_api → Configuración → Variables de entorno). **No las subáis a GitHub.**

| variable | valor |
|---|---|
| `ZOHO_CLIENT_ID` | del Self Client |
| `ZOHO_CLIENT_SECRET` | del Self Client |
| `ZOHO_REFRESH_TOKEN` | el refresh token |
| `ZOHO_ACCOUNTS_URL` | `https://accounts.zoho.eu` (o `.com`) |
| `ZOHO_API_URL` | `https://www.zohoapis.eu` (o `.com`) |
| `ZOHO_BOOKS_ORG` | id de la organización de Zoho Books (por defecto `20110950454`, ISL Agency RMF) |
| `ZOHO_BOOKS_URL` | `https://www.zohoapis.eu/books/v3` (por defecto) |
| `ZOHO_DESK_ORG` | opcional: id de la organización de Zoho Desk (por defecto `20109649402`, ISL Agency) |
| `ZOHO_DESK_URL` | opcional: `https://desk.zoho.eu/api/v1` (por defecto) |
| `CE_SETUP_KEY` | una clave larga inventada, para crear el primer administrador. **Borradla después.** |
| `CE_LOGIN_URL` | ruta de la pantalla de acceso; por defecto `/app/login.html`. Si el hosting sirve la web en la raíz del dominio, `/login.html` |
| `CE_HOME_URL` | ruta del inicio ISL; por defecto `/app/inicio.html` |
| `CE_SUPERADMINS` | emails de los superadministradores ISL, separados por comas (los ponéis vosotros en la consola; también en `dashboard_api`). Si está vacía, son superadministradores los administradores del software |
| `CE_ALLOWED_ORIGINS` | opcional: dominio de la web, por ejemplo `https://operativa.islagency.com` |
| `SESSION_IDLE_MIN`, `SESSION_MAX_HOURS`, `ZOHO_RECHECK_MIN`, `ZOHO_GRACE_HOURS` | opcionales: 480, 72, 30 y 12 por defecto |
| `CE_DASH_TTL_MIN` | opcional: minutos que se reutilizan los datos del dashboard antes de volver a leer Zoho (15 por defecto) |

**Importante:**
- **No activéis Catalyst Authentication** para esta web. El software tiene su propio acceso y la función tiene que poder recibir peticiones sin usuario de Catalyst.
- Si Catalyst cachea la web, comprobad que `/server/campus_api/acl.js` no se cachea. La función ya responde con `Cache-Control: no-store`.

### 5. Primer administrador
1. Abrid la web. Como todavía no hay usuarios, sale **Primera instalación**.
2. Introducid la clave `CE_SETUP_KEY`, el email de Zoho CRM del administrador (por ejemplo `pgirol@islagency.com`) y una contraseña.
3. Borrad la variable `CE_SETUP_KEY`.
4. A partir de ahí, el administrador da de alta al resto en **Sistema → Usuarios y accesos**.

### 6. Pasar a producción
Catalyst publica primero en el entorno de Development. Desde la consola desplegad a **Production** para que lo use el equipo y, si queréis, configurad un dominio propio.

## Dashboard de registros
- Página `/app/dashboard.html`; acceso desde el menú lateral («Dashboard», `client/dashboard-menu.js`). La ven **todos los usuarios con sesión**.
- Función propia **`dashboard_api`**, separada de `campus_api` para que una versión nueva del software no la borre. Usa la misma cookie de sesión y las tablas CESessions/CEUsers. **Variables de entorno:** las mismas de Zoho que `campus_api` (`ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REFRESH_TOKEN`, `ZOHO_ACCOUNTS_URL`, `ZOHO_API_URL`) y, opcionales, `CE_LOGIN_URL`, `CE_DASH_TTL_MIN`.
- `GET /server/dashboard_api/dashboard.js`: cifras agregadas de las inscripciones **con pago** (Zoho CRM, solo lectura; incluye la dirección postal del contacto para el mapa por provincias, y los institucionales por `Ubicacion_Institucionales`). Las inscripciones en fase «Gift Awaiting Registration» (tarjetas regalo sin canjear) no entran en las cifras: se leen aparte (`Total`, `Paid`) y se entregan en `gift` (`{n, total, paid, sedes:[{k,name,n,total}]}`). Se guardan en el Data Store (`CEDocs` col `dash`; marca `dash_ts` en `CEMeta`) y se reutilizan 15 minutos. Las líneas de producto se leen con `Producto, Importe, Cantidad, Created_Time, Noches_extra, Semana1, Estado` (las de Estado «Cancelado» se descartan; su `Importe_retenido` va aparte). También se leen las inscripciones en fase «Cancelled» (`id, Deal_Name, Total, Paid`) y sus productos, solo para el dinero retenido y los descuadres para los ingresos adicionales; también lee `Contact_Name.Mailing_City`; para los institucionales lee del Data Store la colección `subvenciones` del software operativo (solo lectura); el municipio de residencia de los nacionales sale de `functions/dashboard_api/cp_es.js` (tabla CP → municipio del INE, va con la función); el mapa municipal descarga los contornos de `cdn.jsdelivr.net` (es-atlas) desde el navegador; las equipaciones salen en `kits_week`, `kits_size` y `kits_matrix` (con el campo `compra`).
- `POST /server/dashboard_api/api/dashboard/refresh`: botón «Actualizar» (máximo una lectura de Zoho por minuto; queda en el registro de actividad).
- `GET|PUT /server/dashboard_api/api/sedes-estado`: estado de cada sede nacional e institucional (Abierta, Sold out, Cerrada, Próximamente). Leer: cualquier usuario con sesión. Guardar: solo los superadministradores (`CE_SUPERADMINS`; si está vacía, los administradores), con la cabecera `X-CE: 1`. Se guarda en CEDocs (`col=sedes_estado`, documento `cfg`: `{estados:{sede:estado}, updated_at, updated_by}`) y cada cambio queda en el registro de actividad (`estado_sedes`).
- `GET|PUT /server/dashboard_api/api/residencias`: bloqueos y asignaciones de las residencias UAM y UEM (Madrid). Leer: cualquier usuario con sesión. Guardar: administradores y usuarios con el permiso **Dashboard › Residencias: Editar** (`dashboard.residencias` = 2, en el catálogo de permisos de `campus_api`). Se guarda en `CEDocs` col `resid`, id `cfg`.
- Detalle en `dashboard/README.md`.

## Capa ISL (24/11)
- **Acceso:** `POST /api/login` ya no consulta Zoho. La sesión empieza con `zoho_checked_at = 0`.
- **Departamentos:** se guardan en la columna `perms` de CEUsers, clave `_isl` (`{"depts":["campus"]}`), sin tocar las tablas. Sin `_isl`, la persona tiene Campus Experience (así siguen los usuarios que ya existían). Al cambiar los permisos de Campus, `_isl` se conserva.
- **Rutas nuevas:** `GET /api/isl/me` (nombre, superadministrador y departamentos; rápida, no lee nada más), `GET /api/isl/stats` (inscripciones de Campus desde la caché del dashboard; se guarda 10 min en memoria) y `POST /api/isl/campus` (entrada a Campus: departamento + Zoho activo; queda en el registro como `entrada_campus`).
- **Campus Experience:** `acl.js` y todas las rutas de Campus comprueban el departamento y Zoho (cada `ZOHO_RECHECK_MIN`). Si falla, `acl.js` manda a `inicio.html?aviso=…` y la API responde 403; la sesión ISL sigue abierta.
- **Administración ISL** (solo superadministradores, en `inicio.html`: «Usuarios ISL» y «Registro de actividad»):
  - `GET /api/isl/admin/users`: todas las personas con sus departamentos, administrador de Campus, estado de Zoho y último acceso.
  - `POST /api/isl/admin/users`: alta con nombre, email de `@CE_ISL_DOMAIN` (por defecto islagency.com), contraseña provisional y departamentos. No necesita Zoho: se guarda `zoho_id = "isl:…"` y, al entrar en Campus, se busca su cuenta de Zoho por email y se enlaza si está activa.
  - `PATCH /api/isl/admin/users/:id`: departamentos, administrador de Campus (`is_admin`), activo y contraseña nueva (cierra sus sesiones). No deja desactivarse a uno mismo ni quitar el último administrador de Campus.
  - `GET /api/isl/admin/audit`: últimas acciones (máx. 300).
  - Los permisos por apartado de Campus siguen en Campus (Sistema › Usuarios y accesos). En el servidor propio, la administración ISL aún no está.
- **Dashboard (`dashboard_api`):** pide el departamento Campus y haber pasado por la entrada a Campus en las últimas 12 horas; si no, manda a `CE_CAMPUS_URL` (por defecto `/app/index.html`).

## Seguridad: resumen
- **Contraseñas:** scrypt con sal; nadie puede verlas.
  - Mínimo 10 caracteres, con letras y números.
  - Cambio obligatorio en el primer acceso.
- **Bloqueos:** 5 intentos fallidos por usuario, o 20 por IP, bloquean el acceso 15 minutos.
- **Sesiones:** se cierran tras 8 horas sin uso y como máximo a las 72 horas. También se cierran al desactivar al usuario en el software o en Zoho.
- **Permisos:** los comprueba la función en cada petición.
- **CSRF:** las peticiones que modifican algo exigen la cabecera `X-CE`, y opcionalmente que vengan del origen permitido.
- **Zoho:** solo lectura. Si Zoho no responde, vale la última comprobación correcta de las 12 horas anteriores.
- **Límite conocido:** los datos de inscripciones de Zoho los filtra la interfaz. Un usuario con acceso a Registros, Equipos, Horarios, Buses, Contabilidad, Incidencias o Atención al público los recibe en su navegador. Lo que se guarda en el software sí está protegido por completo por los permisos.

## Qué está probado
Todo el recorrido se ha probado en local con una simulación del SDK de Catalyst y del Data Store:
- primera instalación, login y cambio obligatorio de contraseña;
- alta de usuarios desde Zoho y permisos de ver y editar;
- rechazo de escrituras sin permiso;
- documentos grandes troceados (25.000 caracteres en 3 trozos);
- avisos de cambios y recarga al cambiar permisos.

**Pendiente de comprobar en el proyecto real de Catalyst:**
- el formato exacto de las respuestas de ZCQL (`store.js` admite los dos formatos conocidos);
- la ruta en la que el hosting sirve la web (`/app/`);
- que la dependencia `zcatalyst-sdk-node` se instale en el despliegue.

Zoho indica que `zcatalyst-sdk-node` está en proceso de sustitución por el nuevo JavaScript SDK (`@zcatalyst/...`). Funciona hoy, y si hay que cambiarlo solo afecta a `store.js`.

## Protección de los datos guardados (16/11)
- Archivo `functions/campus_api/protect.js` (el mismo en `selfhost/protect.js`). Colecciones protegidas: `hor`, `hweek`, `hsim`, `hsimd`, `teams`, `reqs`, `hbus`, `happr`.
- **Historial:** antes de sobrescribir un documento protegido se guarda la versión anterior en `CEDocs` col `hist`, id `<col>|<id>` (las 20 últimas). `GET /api/hist?col=&id=` (permiso de lectura de esa colección).
- **Papelera:** al borrar, el documento va a `CEDocs` col `trash`, id `<col>|<id>|<ms>`. `GET /api/trash`, `POST /api/trash/restore {key}` (permiso de edición de esa colección), `DELETE /api/trash[?key=]` (solo administrador).
- **Copia de seguridad diaria:** desde las 3:00 (Madrid), la primera consulta a `/api/changes` la hace. Dos ranuras `CEDocs` col `backup` id `A`/`B`; el puntero está en `CEMeta` clave `backup`. La nueva sustituye a la anterior solo si se ha completado bien. Administrador: `GET /api/admin/backup`, `GET /api/admin/backup/data`, `POST /api/admin/backup/run`, `POST /api/admin/backup/restore {cols}`.
- Colección nueva `hsimd`: horarios del simulador (un documento por día y modalidad), permiso `horarios.simulador`.
- `store.js`: `docs.get(col,id)`; las escrituras grandes se insertan en tandas de 100 filas y, si hay trozos de dos escrituras a la vez, se usa la versión completa más reciente.

## Logística (23/11)
- Permisos nuevos: `logistica.necesidades`, `logistica.inventario`, `logistica.configuracion` (bloque «Logística»). Con cualquiera de ellos se puede leer Zoho CRM (Necesidades usa las inscripciones).
- Colecciones nuevas (protegidas con historial y papelera): `lgcfg` (documento `main`: configuración), `lgart` (un documento por artículo, con su inventario inicial en `ini`) y `lgmov` (movimientos de stock). Leer: cualquier permiso de Logística. Escribir: `lgcfg` con Configuración (editar); `lgart` y `lgmov` con Inventario (editar).
- El inventario inicial (Excel CONTROL DE ROPA 12/11 y CONTROL DE MATERIALES) va dentro del software y se carga una vez con el botón «Cargar inventario inicial» de Inventario.

## Cuentas (antes Ingresos) (24/11)
- El permiso `contabilidad.ingresos` se llama ahora «Cuentas» (misma clave: quien lo tenía lo conserva). La vista sigue en `#ingresos` (también `#cuentas`).
- `POST /api/books/creditnotes` admite también el permiso `contabilidad.ingresos` (Cuentas lee las notas de crédito para restar las devoluciones). Cada nota de crédito trae `refunds` (fecha e importe de cada reembolso) del detalle de Books.
- 24/11: permiso nuevo `logistica.entradas` y colección `lgped` (pedidos a proveedor; protegida). Con Entradas (editar) también se puede escribir en `lgart` (artículos nuevos) y `lgmov` (movimientos de recepción).
- 15/12: `lgped` pasa a formato v2 (`v:2`): prov, nombre, ref, fact, temp, seri, prev, fecha, by, ivaM (none|line|total), ivaP, envio, lines [{pid, pr, iva, q:{talla:n}}], ent [{id, at, by, q:{línea:{talla:n}}, rev:{ok, at, by}}], recl [{li, t, n, mot, txt, st: abierta|recibido|anulado|abonado, ab, at, by, rAt, rBy}], pag, pagAt, revisado {at, by}, h (historial). Al revisar una entrega se escribe en `lgpart` (ropa y medias) o `lgmov`/`lgart` (material), que Entradas ya podía escribir. Sin cambios en el servidor. Las líneas llevan además `seri` (serigrafiado por producto) y `prT` ({talla: precio}, opcional). `lgcfg` lo puede escribir también quien edita Entradas (proveedores).
- 24/11: permisos `logistica.preparacion`, `logistica.envios` y `logistica.peticiones`; colecciones protegidas `lgpet` (peticiones; escriben Peticiones y Envíos), `lgenv` (envíos; Envíos) y `lgprep` (preparación; Preparación). Con Envíos también se escribe en `lgmov` (salidas y devoluciones) y en `lgcfg` (mínimos de cada sede, clave `minis`).
- 26/11: colección **`presence`** (quién está conectado en Atención al público › Base de datos y Limpieza). Un documento por persona con su id (`u<id>`): nombre, apartado, lista, contacto abierto y hora. Leer: cualquier permiso de Atención al público. Escribir: solo el documento propio. No está protegida (sin historial ni papelera) y no entra en las copias de seguridad. El software la actualiza cada 40 s mientras la página está visible y al abrir o cerrar un contacto; se da por desconectado a quien lleva más de 100 s sin actualizar.
- 26/11: consultas de Atención al público con campos nuevos del CRM (solo lectura): en Deals `Agencia`, `No_contactar`, `Gender` y `A_o_de_nacimiento`; en Leads `Genero` y `Fecha_nacimiento`.
- 26/11: colección **`inverr`** (errores de facturación marcados a mano en Facturas; protegida con historial y papelera). Un documento por inscripción (`d<id del deal>`): `err`, `why`, `at`, `by`, `byName` y `log` con cada cambio (a error / a correcta, quién, cuándo y por qué). Leer: Contabilidad › Facturas o Atención al público › Limpieza. Escribir: Contabilidad › Facturas (editar).
- 26/11: colección **`invst`** (documento `main`): estado automático de facturación de cada inscripción (`s: {id del deal: ok|sin|dif|cobro|none}`), sin importes ni facturas. La guarda el software de quien tiene Contabilidad cuando lee Zoho Books (solo si algo ha cambiado) y la lee Limpieza para la verificación «Facturación». Leer: cualquier permiso de Contabilidad o Limpieza. Escribir: cualquier permiso de Contabilidad. Así las agentes de Atención al público no necesitan acceso a Facturas ni a Zoho Books.
- 26/11: departamentos ISL (`DEPTS` en `campus_api` y `selfhost/server.js`): `campus` (Campus Experience) y `travel` (Travel Experience). Los accesos antiguos `lls` y `ff` cuentan como `travel`. Los programas de Travel (Madrid: LaLiga Select, FF Madrid; Barcelona: BSE, Tournaments; Internacional: UK Experience, FC Bayern) están en `ZONES` de `selfhost/public/inicio.html`; de momento solo estructura, sin acceso por programa.
- 30/11: colección **`lgprod`** (productos de Logística, Fase 1; protegida con historial y papelera). Un documento por producto: `n` nombre, `dep` departamento (ropa|material|tbc), `tipo`, `col` color, `prov` proveedor, `act` activo, `sz` tallas. Escribe quien tiene **Logística › Configuración** (editar). Las variantes (tallas) siguen siendo documentos de `lgart`, que ahora llevan `pid` (id del producto); escribe también Configuración para crear y quitar tallas.
- 03/12: colecciones **`lgpart`** (partidas de Ropa y Medias: `pid, prov, temp, dis, desc, est` pedida|activa|retirada`, cost, fl, fe, q{talla:{pend,sin,ser,env}}, h[{at,by,txt}]`) y **`lgkpart`** (montajes de kits: `kid, dis, note, at, by, rows[{t,n,cam,pan,med,mt}]`). Leen todos los de Logística; escriben inventario o configuración (`lgpart` también entradas). Protegidas con historial y papelera. `lgprod.dep` admite `medias`. Los kits tienen artículos `a-<kit>-<talla>` en `lgart`. `lgprod` lo escriben `logistica.configuracion` o `logistica.inventario` (nivel 2). La configuración de Logística guarda `provs` (lista de proveedores).
- 30/11: la consulta de productos (`Q_WEEKS`, módulo `Campus_y_servicios_extra`) lee también `Estado`, `Fecha_de_cancelaci_n` e `Importe_retenido` (solo lectura). Los productos con Estado «Cancelado» se apartan al montar cada inscripción y no cuentan en nada; se guardan en `r.cancelled` para la ficha. Agentes: precio del software = semanas activas con la comisión descontada + extras activos + importe retenido de los cancelados (sin comisión).
- 30/11: Devoluciones y Cancelaciones leen los reembolsos del módulo **`Refunds_Payments`** del CRM (solo lectura; consulta `Q_RF`: `Name`, `Application`, `Amount_refunded`, `Type`, `Status`, `Reason`, `Details`, `Created_Time`, con `Event = 'Experience'`). Lo permite el scope `ZohoCRM.modules.READ` que ya tiene el token. Si una aplicación con reembolsos no estaba entre las leídas, se lee aparte por su id. Si la consulta falla, se usa `Refund` («Refund amount») como antes y sale un aviso.
- 30/11: colección **`invrsp`** (conversación de cada error de facturación; protegida con historial y papelera). Un documento por inscripción (`d<id del deal>`): `since` (fecha del error al que responde; un error nuevo empieza conversación nueva), `msgs` (`at`, `by`, `byName`, `side` «cont» o «att», `text`) y `updatedAt`. Leer: Contabilidad › Facturas o Atención › Limpieza. Escribir: Atención › Limpieza (editar) o Contabilidad › Facturas (editar).
- 30/11: la consulta de posibles clientes (`Q_FA`, módulo `Leads`) ya no filtra por `Converted__s`: lee todos desde el 01/11/2026 (con `Owner`) y la etiqueta decide la lista: «CE Form Abandonado» → Form abandonado; «CE Dossier Lead» → Leads ESP/ENG.
- 30/11: volcado **`seed/attc_x-leads.json`** (Leads del Excel «Master BBDD Call Center», pestañas Lead esp y Lead eng): se carga en `attc/x-leads` la primera vez que alguien abre Atención al público, igual que `x-b26` y `x-27`. Cada lead: `n` nombre, `e` email, `t` teléfono, `f` fecha del lead, `l` esp/eng, `att` y `log` (estado, fecha, observaciones, ronda). Clave del lead en el software: `e-` + 14 primeros caracteres del SHA-1 del email (o del teléfono si no hay email).

## Recursos Humanos (09/12/2026)
- `GET /api/rrhh/trabajadores` (permiso `rrhh.trabajadores` ≥ 1; `?refresh=1` relee): devuelve `{workers, docs, calls, at}` de los módulos de Zoho CRM `Trabajadores`, `Documentos_del_trabajador` y `LLamamientos`, con caché de 60 s.
- Campos que se leen: los de `RRHH_F` en `functions/campus_api/index.js` (contacto, formación, tallas, contrato y documentación). **No se leen** DNI, nº de Seguridad Social, fecha de nacimiento, domicilio, código postal, alergias ni problemas médicos. El IBAN se lee en el servidor y solo sale `iban4` (los 4 últimos dígitos).
- `/api/zoho/coql` rechaza (403) cualquier consulta `from Trabajadores`, `from LLamamientos` o `from Documentos_del_trabajador`.
- El permiso `rrhh.general` pasa a `rrhh.trabajadores` («Base de datos de trabajadores»): hay que volver a darlo en Administración › Usuarios.

## Permisos de Administración y Contabilidad (10/12/2026)
- `contabilidad.*` sigue igual por dentro; en Usuarios se muestra como Conciliación, Facturación y Tesorería. Nuevo `contabilidad.proveedores`.
- Nuevo bloque `contgen` (Contabilidad general): `contgen.madrid`, `contgen.nacionales`, `contgen.institucionales`.
- Colección `contmad` (Contabilidad › Madrid): `cfg-<temporada>` (porcentajes, mínimos, IVA), `liq-*` (liquidaciones FRM), `gas-*` (gastos FRM), `otr-*` (cobros directos de ST). Lee con `contgen.madrid` ≥ 1 y escribe con ≥ 2; con historial y papelera (`protect.js`).
- `contgen.madrid` también da lectura a `/api/books/invoices`, `/api/books/creditnotes` y `/api/zoho/coql` (para calcular el cierre). Solo lectura.
- Colección `contnac` (Contabilidad › Nacionales): `cfg-<temporada>` (`v.sedes.<sede>.canon` y `.cobra` = frm | st) y `liq-*` (liquidaciones FRM con `sede`). Lee con `contgen.nacionales` ≥ 1 y escribe con ≥ 2; con historial y papelera. `contgen.nacionales` también da lectura a las facturas y rectificativas de Books.
- Colección `eqcfg`, doc `ratios` (`v.ONE`, `v.MAX`, `v.camp`, `v.inst`): ratios de Equipos. Lee quien vea Equipos u Horarios; escribe quien tenga edición en Equipos (Madrid o campus). Con historial y papelera.
- `eqcfg/max` (`v.<clave de semana y modalidad>` = nº máximo de equipos) y `teams/<clave>.ok` (equipos con excepción aprobada, por la lista de sus jugadores).
- Colección `invtest`: un documento por factura de Books marcada como pago de test (`i<invoice_id>`: num, total, cust, at, by, byName). Lee `contabilidad.facturas` ≥ 1, escribe ≥ 2. Con historial y papelera.
- Permiso nuevo `listas.etiquetas` (Operativa › Listas). Colección `lstcfg`, doc `acred`: configuración de las acreditaciones (`w`, `h` en mm; `types.mad|nac|inst.fields` = [{k: name|team|size|bus|prog, on, tit}]). Lee quien tenga Listas ≥ 1; escribe `listas.etiquetas` ≥ 2. Con historial y papelera. Quien tiene Listas también lee `teams` (para poner el equipo en la acreditación).
- 17/12: Rectificativas 2027: `cnBase` quita el prefijo («R-», «R», «RECT-»…) y `is2027CN` reconoce la serie del número (Madrid C-2027, nacionales XXX27, institucionales YEP27/ARG27, Andorra AND27). `cnInvNum` usa la factura de origen o, si falta, el propio número para sacar la sede. Aviso en Tesorería de rectificativas no reconocidas. Sin cambios en el servidor.
- 17/12: `Campus_y_servicios_extra.Estado` = «Pendiente de pago» → `prodPend`; esas líneas se apartan en `build()` (`r.pending`) igual que las canceladas (`r.cancelled`). Sin cambios en el servidor.
- 17/12: Registros deja de pedir al CRM `Rooming_request` y `Please_let_us_know_the_name_of_the_other_player` (borrados en Zoho). Semanas: `w.lbl` (= `Semana1`) y `wTag(w)` para las semanas sin número.
- 19/12: Registros lee además `Stage`, `Email_contacto_de_giftcard`, `URL_registro_regalo` (Deals) y `Giftcard` (Campus_y_servicios_extra). Las inscripciones en `Gift Awaiting Registration` van a `S.giftRows` (fuera de `S.allRows`); `finRows()` = participantes + tarjetas regalo, para Conciliación, Facturación, Tesorería y Contabilidad. Las reservas sin registrar (`S.resDeals`) leen también jugador, tutor, teléfono, fecha, importes, código y modalidad. Sin cambios en el servidor.
- 19/12: Permiso nuevo `registros.errores`. Colecciones nuevas: `errrev` (marcas «Revisado»: lee quien tiene registros.errores, escribe quien lo tiene en editar; protegida en `protect.js`) y `errsum` (doc `2027`: n, byT, eur, jug, mapa, at; lo escribe el SO al calcular los errores y lo puede leer el dashboard). Lecturas nuevas del CRM: productos de las canceladas (`Q_XWEEKS`), dirección del tutor (`Contact_Name.Mailing_*`, `Q_ADDR`), `Created_Time` de las líneas y `Agencia`/`Created_Time` de las canceladas.
