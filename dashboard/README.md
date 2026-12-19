# Dashboard de registros · Campus Experience 2027

Versión del dashboard que antes vivía en claude.ai, ahora dentro del software operativo.

- **Acceso en el menú:** `client/dashboard-menu.js`, que `build.js` enlaza en `client/index.html`. No depende de `index.html`: aunque se publique una versión nueva de la aplicación, el acceso sigue.
- **Página:** `client/dashboard.html` (se sirve en `/app/dashboard.html`; en el menú lateral del software, «Dashboard»). Usa el mismo login que el resto del software; la ven **todos los usuarios con sesión**.
- **Datos:** los sirve una función propia, **`dashboard_api`** (independiente de `campus_api`), en `/server/dashboard_api/dashboard.js`:
  - lee de Zoho CRM (solo lectura) las inscripciones **con pago** de Madrid, Andorra, Valencia, Málaga, Alicante, Almería y Torrevieja;
  - calcula las cifras con `functions/dashboard_api/ce_engine.js` (el mismo motor que el dashboard de claude.ai);
  - guarda el resultado en el Data Store (`CEDocs`, col `dash`, y la marca `dash_ts` en `CEMeta`) y lo reutiliza durante 15 minutos (`CE_DASH_TTL_MIN`).
  - Si Zoho falla, se muestran los últimos datos guardados con un aviso. Si los registros de Madrid bajan más de un 10 % de golpe, no se aceptan los datos nuevos.
- **Botón «Actualizar»:** `POST /server/dashboard_api/api/dashboard/refresh` (como mucho una lectura de Zoho por minuto). Queda en el registro de actividad.
- Atención al público ya no forma parte del dashboard (está en el software operativo).

## Institucionales (desde el 24 nov)
- **Sin cobrado ni pendiente (19 dic):** se paga al contado; la cabecera de la sede solo muestra Jugadores, Registros y Facturación (clase `cob-t` en las dos tarjetas ocultas), igual que Dinero.
- **Municipios abiertos:** Yepes y Argés (`INS` en `functions/dashboard_api/dashboard.js` y en `ce_engine.js`; `OPENI` en `template_natv.html`). Para abrir otro municipio, añadirlo en los tres sitios.
- **De dónde salen:** inscripciones con pago con `Ubicacion_Institucionales` = «Yepes» / «Argés» (no tienen `Ubicacion`). Productos «Campus Experience ONE Media Jornada <municipio>». Solo media jornada.
- **Equipación:** la incluida es la **Black** (1 por semana contratada), y el uniforme comprado aparte también cuenta como Black. La Black aparece en Equipaciones solo donde hay alguna.
- **Dónde salen:** vista «Institucionales» (resumen y tarjeta por municipio, que abre su panel completo como una sede nacional), tarjeta de la Portada, totales de la Portada, ritmo general (origen «Institucionales», con marca de apertura el 24 nov) y mapamundi.
- Datos: `ins_sedes` (objeto por municipio) y `storage.ins`.

## Equipaciones (rediseño del 27 nov)
- **Tipos por grupo:** Madrid muestra Minikits, Light blue y Portero; las sedes nacionales, Minikits y Portero; los institucionales, Black y Portero (nunca Light blue). Portero sale siempre, aunque esté a 0. El grupo lo fija `window.__KG` en `useSede`.
- **Cómo se cuentan** (`ce_engine.js`, solo jugadores con pago):
  - Incluidas, por cada semana contratada: ONE Media Jornada y ONE Jornada Completa = 1 minikit; ONE Interno = 2 minikits; MAX (interno o jornada completa) = 1 minikit + 1 light blue. Institucionales: 1 Black por semana.
  - Compradas aparte: «Uniforme Oficial Adidas» = minikit (Black en institucionales) y «Uniforme Portero Oficial Adidas» = portero, por su **Cantidad** (vacía = 1), en la **primera semana** del jugador.
  - Talla: la de la inscripción (`Talla_equipacion`); si no es válida, «Sin talla».
  - **Mochilas** (talla única): incluida 1 por semana contratada, la ONE en los programas ONE (también nacionales e institucionales) y la MAX en los MAX; las compradas aparte («Mochila…», MAX si el nombre lo dice) por su Cantidad en la primera semana.
  - **Jerseys:** nunca incluidos; los comprados aparte («Jersey…») por su Cantidad, con la talla del jugador, en la primera semana.
- **Diseño:** resumen unificado en una tarjeta (arriba las cifras globales: total, por jugador, incluidas, compradas aparte y mochilas/jerseys; debajo un anillo con el % de cada tipo y su leyenda con barra; al pasar el ratón se resalta el tipo), semana a semana en gráfica de columnas (al pulsar una, su pedido por talla), desglose por talla y tabla semana × talla para copiar.
- Campos en `kits_week`, `kits_size` y `kits_matrix`: `compra` (minikits/Black comprados, ya sumados en su tipo), `moch_one`, `moch_max`, `moch_compra` (talla «Única») y `jersey`.
- Selector **Equipaciones | Mochilas | Jerseys** en «Semana a semana»: cambia la gráfica, el desglose por talla y la tabla (mochilas: semana × ONE/MAX). Arriba, mochilas y jerseys como cifras separadas.
- El apartado de equipaciones por grupo en Nacionales e Institucionales (`grpShow`) está preparado pero sin activar.

## Sedes nacionales (27 nov)
- **Estructura de cada sede:** Ritmo de inscripción · Perfil del jugador · Dinero · Ingresos adicionales · Captación · Equipaciones necesarias. El grupo de la sede queda en `#ce[data-grp]` (`M` Madrid, `N` nacional, `I` institucional); `.only-nac` solo se ve en nacionales.
- **Mapa de calor municipal** (Perfil, después de Género): jugadores por municipio de residencia en España y Andorra.
  - Municipio (`muniOf` en `ce_engine.js`, dim `muni`): código postal → municipio con la tabla del INE (`functions/dashboard_api/cp_es.js`, generada del Callejero del Censo Electoral vía github.com/inigoflores/ds-codigos-postales-ine-es); si el CP tiene varios municipios, el que coincide con la ciudad; sin CP válido, por el nombre de la ciudad (`Mailing_City`); si no, «sin ubicar» (`ND`). Andorra = `AD`; el resto de países = `EXT`.
  - Más fluido: el contorno de España tiene dos niveles de detalle (simplificado de lejos y mientras se mueve) y la malla municipal solo se dibuja, al parar, para lo que se ve (con margen). Diseño con la misma línea que el resto de mapas (tierra gris, bordes del color de la tarjeta, controles y tarjetas de sede como el resto del dashboard).
  - **Rendimiento** (`munRender`, compartido por el mapa de sede y el común): el fondo y la malla municipal se dibujan como un solo trazo cada uno (`atlasFor`, calculado una vez por tamaño); solo los municipios con jugadores son elementos propios, con burbujas en las vistas lejanas y nombres al acercarse. Las sombras y el pulso del campus se pausan mientras se mueve el mapa (clase `moving`).
  - Contornos: atlas del IGN `es-atlas@0.6.0` (códigos INE), que el navegador descarga al abrir el mapa desde jsDelivr (o unpkg); Andorra va incrustada (`AD_GEO`).
  - **Panel fijo de municipios** dentro del mapa (a la izquierda; debajo en pantallas estrechas): nombre de la sede, total de jugadores, municipios con su número, % y barra (al pasar por encima se resaltan en el mapa; al pulsar, el mapa se acerca) e internacionales y sin ubicar al pie. Se abre encuadrando el campus y todos sus municipios; + / − / pantalla completa (Esc para salir), rueda o pellizco y arrastre. Burbujas de lejos (zoom < 4) y nombres al acercarse (zoom ≥ 6).
- **Mapa común en la vista Nacionales** (apartado 03 «Mapa de calor», `drawMuniAll`): tarjetas «Todas las sedes» y una por sede (con su color); al elegir una sede el mapa se acerca a ella y el panel lista sus municipios; volver a pulsarla vuelve a todas. Un municipio con jugadores de varias sedes toma el color de la que más aporta y el detalle sale al pasar el ratón.
- **Encuadre:** la proyección se ajusta a España con dos esquinas (`MultiPoint`); antes se usaba un rectángulo con los vértices en sentido contrario y el mapa se dibujaba a escala de todo el mundo (España diminuta y zoom inicial raro).
- **Ingresos adicionales:** solo Extras y Campus Protection Plan (sin Servicios adicionales).
- **Equipaciones:** cada sede hace una sola semana (jornada completa, como ONE Jornada Completa: 1 minikit y 1 mochila ONE, más extras); la gráfica y la tabla muestran solo las semanas con datos.
- En Madrid, el mapa de provincias también pasa a ir después de Género.

## Escala de color de los mapas (27 nov, global)
- Todos los mapas (mundo, provincias de Madrid, municipios de cada sede nacional y mapa común) usan una **escala móvil** (`scaleT`): 5 tramos calculados a partir del máximo del propio mapa, en escalera (cada tramo más ancho que el anterior, con cortes redondeados). Así, al crecer las inscripciones los colores se siguen repartiendo. Con muy pocos jugadores (máximo ≤ 5) cada número tiene su color. La leyenda de cada mapa muestra los tramos del momento.

## Ritmo de inscripción (27 nov, global)
- Las gráficas se abren mostrando los últimos días y el scroll sirve para ir atrás (`toEnd`: se colocan al final al dibujarse o al hacerse visibles, salvo que el usuario ya se haya desplazado).

## Storage (quitado el 27 nov)
- La vista «Storage» (equipaciones necesarias de todas las sedes) se ha quitado del dashboard: ni pestaña ni tarjeta en la Portada. Cada modalidad tendrá su propio apartado más adelante.
- El servidor sigue calculando `storage` (no se ve); un enlace antiguo a Storage lleva a la Portada.

## Mapamundi (Portada, desde el 20 nov)
- Apartado «02 · De dónde son los jugadores», debajo del ritmo de inscripción. Suma Madrid, sedes nacionales e institucionales.
- **País de residencia:** `Contact_Name.Mailing_Country` normalizado a un nombre en español (`paisOf` y `PAIS_AL` en `ce_engine.js`: «Estados Unidos de América» → «Estados Unidos», etc.). Sin país → «España» si la provincia es española; si no, `ND`. Sale en `dims` como `pais`; `check()` comprueba que suma el total.
- **Diseño:** mapa a todo el ancho en proyección Miller (la Equal Earth se veía deformada), color por tramos (1, 2–4, 5–9, 10–19, 20 o más); debajo, tarjeta marino con el número de países e internacionales y ranking de los 8 primeros (resalta el país en el mapa). **Sin banderas** (decisión de Pau).
- Contornos: `countries.geo.json` (johan/world.geo.json), simplificados e incrustados (`W_GEO`); Andorra, Singapur y Baréin como punto.

## Institucionales (Yepes, Argés…) (9 dic)
- **Semana:** en el CRM la semana es «Week navidad» (3 días, la misma para los dos municipios). El cálculo reconoce semanas con nombre (`WK_NAMED` en `ce_engine.js`: navidad = semana 0, «Semana de Navidad» / «Navidad» en pantalla). Cada institucional se hace en una sola semana; las gráficas muestran solo las semanas con datos.
- **Dinero:** solo Facturación total (donut: Inscripciones · Ingresos adicionales · **Subvención institucional**) y Ticket medio (facturación total con la subvención / jugadores). Sin cobrado / pendiente ni forma de pago (se paga al contado).
- **Subvención institucional:** se lee de la colección `subvenciones` del software operativo (apartado Subvenciones del «Resumen económico del ejercicio 2027»): documentos del ejercicio 2027 en estado «Aprobada» (o «Cobrada»), sumados por municipio (`campus`). Cuenta como facturado y cobrado. Mientras no haya, Dinero avisa «pendiente de anotar». Detalle en el doc del proyecto «Petición · Subvenciones institucionales».
- **Ingresos adicionales:** solo Extras (equipación Black, portero, mochila Adidas ONE y jersey Adidas). Sin CPP ni servicios adicionales.
- **Captación:** solo Origen de los jugadores.
- **Equipaciones:** 1 equipación **Black** por niño inscrito; **kit de bienvenida** incluido (gymsack, botella y gorra, 1 de cada por niño, talla única; selector «Kit de bienvenida»); la **mochila** y el **portero** solo como extra; jersey extra con la talla del jugador. Tallas: las de la inscripción.

## Captación (30 nov)
- Origen de los jugadores y Códigos de descuento muestran el **top 20** (antes top 10). Las posiciones sin datos salen vacías y se irán llenando. La primera ocupa dos columnas dentro de la rejilla para que las 20 cajas queden cuadradas (7 filas de 3). Los datos ya traían hasta 40 entradas (`src` y `promo` en `ce_engine.js`).

## Productos cancelados (30 nov)
- Cada producto de una inscripción (`Campus_y_servicios_extra`) tiene el campo **`Estado`** (Confirmado, Cancelado, Pendiente de pago, Diferencia pendiente). Las líneas con **Estado = «Cancelado»** se descartan al leerlas en `dashboard.js` (en el código, no en el `where` de COQL): una semana cancelada no cuenta (registros, jugadores por semana, equipaciones, residencias…) y un extra cancelado no suma ni unidades ni importe.
- La facturación sale del `Total` del pedido, que en el CRM ya descuenta lo cancelado (comprobado con Rayan Ibrahim: 2.734,75 € = suma de sus productos confirmados).
- **Retenido por cancelaciones** (decisión de Pau, 01/12): el `Importe_retenido` de los productos cancelados es ingreso de ISL y cuenta como **facturado y cobrado**.
  - Inscripciones activas con productos cancelados: su `Total` ya lleva dentro lo retenido; se separa del reparto por modalidad como partida «Retenido por cancelaciones» (el total no cambia).
  - Inscripciones canceladas del todo: van **siempre a la fase «Cancelled»** (se retenga o no); se leen aparte y solo suma su retenido (antes no contaban).
  - En Dinero: partida en el donut de Facturación total, tarjeta «Retenido por cancelaciones» (importe, % y de cuántas inscripciones; siempre visible, aunque sea 0 €) y fase «Cancelado (retenido)» en cobrado / pendiente. El ticket medio no incluye lo retenido de las canceladas.
- **Descuadres (fallo):** el `Total` de cada inscripción debe ser la suma de sus productos activos más lo retenido de los cancelados. En las inscripciones en Cancelled también vale el total de antes del proceso nuevo (la suma de todos sus productos, cancelados incluidos). Si no coincide (más de 0,50 €), sale un aviso rojo en Dinero con la inscripción, su total y la suma de productos. No debería pasar nunca (p. ej., un precio editado a mano en el CRM).
- Si se cancelan todas las semanas, la inscripción pasa a la fase Cancel y queda fuera por la fase.

## Ingresos adicionales (Madrid, desde el 27 nov; antes «Extras»)
- Todo lo que no es una semana de campus, comprado en el form 1 (inscripción) o en el form 3 (después). Se leen todas las líneas de `Campus_y_servicios_extra` del pedido.
- **Se suma siempre el dinero ingresado** (campo `Importe`). El precio que se enseña es solo informativo (el más habitual de la línea).
- **Unidades = `Cantidad`** de la línea (vacía = 1).
- **Origen:** una línea creada más de 30 minutos después de las líneas de semana del pedido (el form 1) cuenta como form 3. No se usa la fecha de creación del pedido, porque los pre-registros crean el pedido semanas antes del form 1. El Campus Protection Plan siempre cuenta como form 1 (solo se contrata ahí).
- Tres bloques (`addl()` en `ce_engine.js`):
  - **Extras:** Minikit («Uniforme Oficial Adidas»), Kit de portero («Uniforme Portero…»), Mochila Adidas ONE, Jersey Adidas.
  - **Campus Protection Plan:** Jornada Completa e Interno.
  - **Servicios adicionales:**
    - Transporte: **Bus externos** («Autobus No Interno», diario desde Zona Bernabéu), **Bus internos** («Autobus interno» / «MAX Autobus interno», desde Zona Bernabéu) y **Transfer aeropuerto** («Servicio de Transfer Aeropuerto» / «Transfer interno»). Importe y número de servicios de cada uno.
    - **Noches extra** (productos con «noche»): las que se cobran al inscribirse con dos semanas seguidas de ONE Interno (el jugador elige en el form si quiere las dos noches, sábado y domingo; si no las quiere **no es un error**) y las del form 3.
- Debajo de las noches se informa de cuántos jugadores con pago tienen dos semanas seguidas de ONE Interno y cuántos han cogido noches (`extras_nexp`).
- Los productos del catálogo salen aunque no tengan ventas.
- El «Servicio de autobús» de la línea semanal no suma (solo cuenta lo cobrado); «Ciudad Real Madrid» como parada es un error de datos.

## Mapa de calor de España (Madrid, desde el 19 nov)
- Tarjeta en «Perfil del jugador» de la vista Madrid, entre «Edad / Nacionalidades» y «Género y posición». Solo jugadores con pago de Madrid (ONE y MAX); no sale en las sedes nacionales.
- **Provincia de residencia:** de la dirección postal del contacto (`Contact_Name.Mailing_Country`, `Mailing_Zip`, `Mailing_State`; los campos de facturación de la inscripción están vacíos). Primero las 2 primeras cifras del código postal; si no sirve, el texto de la provincia (`provOf` en `ce_engine.js`). País distinto de España → `EXT` (internacionales); sin país ni provincia reconocible → `ND`. Sale en `dims` como `prov`; `check()` comprueba que suma el total.
- **Diseño:** mapa por provincias (Canarias en recuadro, Ceuta y Melilla como punto) con color por tramos (0 gris, 1, 2, 3–5, 6–10, más de 10, del rosa claro al marino); a la derecha, tarjeta marino «Viven en España», ranking de las 8 primeras provincias (al pasar el ratón se resalta en el mapa) y la cifra de internacionales.
- Contornos: `spain-provinces.geojson` (codeforgermany/click_that_hood), simplificados e incrustados en `template_natv.html` (`ES_GEO`).
- Mapamundi en la Portada (ver abajo).

## Ritmo de inscripción (desde el 16 nov)
- **Selector Registros | Jugadores** en el ritmo de Madrid (y de cada sede nacional) y en el general de la Portada. Por defecto, **Registros**.
  - Registros = semanas contratadas de cada inscripción, en el día en que se hizo (vistas `rday`, `rweek`, `rhour` del motor; mismo criterio que «Jugadores por semana de campus»). Jugadores = inscripciones con pago (vistas `day`, `week`, `hour`).
  - `check()` comprueba que la suma de `rweek` es igual a la de `campwk`.
- **Ritmo general en la Portada** (debajo de las tarjetas): suma Madrid + sedes nacionales + institucionales, con columnas apiladas por origen (Madrid rosa, Nacionales marino, Institucionales gris). La leyenda muestra el total de cada origen y permite ocultarlo. Encima: hoy, últimos 7 días y tendencia frente a los 7 anteriores.
- **Aperturas de sede:** círculo rosa numerado con línea discontinua en el día de cada apertura (lista `TL_MARKS` en `template_natv.html`); el detalle sale al pasar el ratón. **Sin leyenda debajo del gráfico** (decisión de Pau: ensucia la tabla).

## Residencias (Madrid, desde el 16 nov)
Apartado «Residencias» en la vista Madrid: ocupación de la **UAM** y la **UEM** en las semanas 2 a 8 (las que tienen programa interno).
- **Quién cuenta:** jugadores **con pago** de MAX Interno y ONE Interno, por semana (`resid` en `ce_engine.js`: `[{week, max, one}]`). Las noches extra no entran.
- **Por semana y residencia:** bloqueo (plazas) editable y residencia abierta o cerrada esa semana. Cada modalidad se asigna a la UAM, a la UEM, se divide entre las dos (plazas a la UAM, resto a la UEM) o queda sin asignar.
- **Totales:** cada residencia tiene sus plazas contratadas (editables, independientes de la suma de bloqueos) y arriba va el total de las dos, con el mismo formato que las tarjetas destacadas del dashboard.
- **Colores:** por debajo del bloqueo en rojo; cerca (desde el 80 %) en ámbar; bloqueo cubierto o superado en verde con ✓. Fondo de la tarjeta: tono UAM (rosado) mientras no se cubre el bloqueo; gris azulado (tono UEM) cuando se cubre o se supera.
- **Quién edita:** los administradores y quien tenga el permiso **Dashboard › Residencias: Editar**, que se da en el software en *Administración › Usuarios* (permiso `dashboard.residencias` = 2 del catálogo de `campus_api`). El resto lo ve en solo lectura. Lo comprueba el servidor.
- **API:** `GET /server/dashboard_api/api/residencias` → `{cfg, canEdit}`; `PUT` con `{cfg}` (cabecera `X-CE: 1`). Se guarda en `CEDocs` col `resid`, id `cfg`, y cada cambio queda en el registro de actividad (`residencias_editadas`).
- **Línea estética:** todo lo nuevo usa los mismos componentes del dashboard (tarjeta destacada marino con título en Archivo 900 cursiva, cifra grande rosa en Instrument Serif cursiva, subtítulo en cursiva). No se introducen estilos nuevos que rompan esa línea.

## Cambiar el diseño
Se edita `dashboard/template_natv.html` (o `cat_ui.js`, el botón) y se regenera la página:

```bash
cd dashboard && python3 mk_cat.py ../client/dashboard.html
```

Si cambia el cálculo, se cambia `functions/dashboard_api/ce_engine.js`.

Después de cualquier cambio: subir a GitHub (`main`). Se despliega solo en Catalyst (ver «Publicar cambios en Catalyst» en `CATALYST.md`).

## Archivos
| archivo | qué es |
|---|---|
| `template_natv.html` | diseño del dashboard (HTML, CSS y JS de los paneles) |
| `cat_ui.js` | botón «Actualizar», marca de hora y avisos |
| `mk_cat.py` | genera `client/dashboard.html` (usa el CSS de la barra que hay en `mk_tpl.py`) |
| `mk_tpl.py` | generador de la versión antigua de claude.ai; aquí solo se usa por el CSS de la barra |

## Reglas de los datos (validadas)
- **Conceptos (desde el 13 nov):** **jugador** = persona física inscrita con pago (antes «inscripción», «participante» o «registro de jugador»); **registro** = cada semana contratada (antes «semana contratada»). Un jugador con 3 semanas son 1 jugador y 3 registros. En las sedes nacionales cada inscripción es una semana: 1 jugador = 1 registro.
- Solo inscripciones con pago: se excluyen Unpaid, Cancelled, Refund, Trash y Reservation Payment Completed. Layout ISL - Real Madrid y Ano_Campus = 2027.
- **Tarjetas regalo (desde el 19 dic):** las inscripciones en fase «Gift Awaiting Registration» (tarjeta regalo pagada que la familia aún no ha registrado: sin niño ni semana) no cuentan como jugador, semana ni facturación en ninguna sede. Se leen aparte en cada sede (Madrid, nacionales e institucionales) y la Portada muestra la tarjeta «Tarjetas regalo · sin canjear» con su número, importe y reparto por sede. Cuando la familia registra al niño, la inscripción cambia de fase y pasa a contar normal. (Antes de esto, una tarjeta regalo hacía saltar el control «inscripción sin línea de modalidad» y el dashboard se quedaba con los últimos datos buenos.)
- **Ubicación = dirección de residencia (desde el 15 dic):** todos los mapas y la tarjeta «País de residencia» de Perfil (antes «Nacionalidades») salen de la dirección postal del contacto (país, código postal, provincia y ciudad), nunca del pasaporte (`Nationality`). Así se ve de dónde vienen los jugadores aunque tengan otro pasaporte.
- Modalidad y semanas: de las líneas del subformulario «Campus y servicios extra», no de los campos Weeks/Tipo_Modalidad.
- Sedes nacionales: cada inscripción es una semana; los productos llevan la ciudad al final («… Jornada Completa Andorra»).
- Sedes: abiertas Andorra, Valencia, Málaga, Alicante (desde el 11 nov), Torrevieja y Almería (desde el 13 nov). Institucionales abiertos: Yepes y Argés (desde el 24 nov). Ya no queda ninguna «Próximamente» (la lista `OPEN` está en `template_natv.html`). Para abrir una sede, añadirla a `OPEN` y regenerar. **Estado de las sedes (desde el 15 dic):** cada sede nacional e institucional está Abierta, Sold out, Cerrada o Próximamente. Es solo una etiqueta: la sede sigue viva (se siguen leyendo sus inscripciones de Zoho y su panel funciona igual). Lo cambia solo el administrador desde el propio dashboard (botón «Cambiar estado de las sedes» encima de la lista de Nacionales y de Institucionales); se guarda en el software operativo (`/api/sedes-estado`), no en Zoho. La tarjeta muestra el estado y, con Sold out o Cerrada, el panel de la sede lleva la etiqueta bajo el nombre. Si no se ha guardado nada para una sede, vale lo de las listas `OPEN`, `OPENI` y `SOLD` de `template_natv.html` (Yepes y Argés, Sold out).

## Por qué está separado del resto del software
El software operativo se edita a menudo partiendo de copias propias (el artefacto «Operativa Campus Experience»). Dos veces (11 y 12 nov) una publicación borró el dashboard porque vivía dentro de `index.html` y de `campus_api`. Desde el 12 nov:
- los datos están en la función **`dashboard_api`** (comparte login y Data Store, pero tiene su propio código);
- el acceso del menú está en **`client/dashboard-menu.js`**;
- el permiso «Dashboard › Residencias» está en el catálogo de `campus_api` (`k: "dashboard"`); si una versión nueva lo quita, deja de poder darse desde Administración;
- `scripts/comprobar_dashboard.sh` comprueba que todo sigue ahí; lo ejecutan `publicar.sh` y el despliegue automático, y si falta algo **no se publica**.

`dashboard_api` necesita en Catalyst las mismas variables de Zoho que `campus_api` (`ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REFRESH_TOKEN`, `ZOHO_ACCOUNTS_URL`, `ZOHO_API_URL`; opcional `CE_LOGIN_URL`, `CE_DASH_TTL_MIN`).

- 17/12: los productos con Estado «Pendiente de pago» no cuentan como venta (ni en recuentos ni en importes) hasta que pasan a «Confirmado». Igual que en el resto del software.
