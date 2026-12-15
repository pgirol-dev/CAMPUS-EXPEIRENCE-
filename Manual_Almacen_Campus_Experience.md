# Manual del almacén · Campus Experience

Documento vivo: aquí se escribe todo lo que se decide sobre el almacén y la logística (cómo se trabaja, cómo se organiza y qué hace el software operativo). Cada decisión nueva se añade al registro del final con su fecha.

- **Estado:** en definición. Las secciones marcadas como *Propuesta* están pendientes de confirmar por Pau.
- **Responsable del documento:** Pau Girol (Director Campus Experience).
- **Relacionado:** Directrices_Software_Operativo_Campus_Experience.md (software), Reglas_Horarios_Campus_Experience.md (sedes y horarios).

---

## 1. Para qué sirve el almacén

En el almacén se guarda todo el material de Campus Experience. Desde ahí se distribuye a las sedes.

Lo más importante es **saber qué material necesitamos según los inscritos**:
- ropa (equipaciones por tipo y talla);
- mochilas y jerseys;
- welcome packs y todo lo que llevan dentro (botellas, etc.).

## 2. Principios de trabajo (*Propuesta*, 23/11)

1. **Un artículo por cada talla y variante.** «Camiseta blanca» no es un artículo; «Camiseta blanca · talla M» sí.
2. **El stock no se escribe a mano.** Sale siempre de los movimientos: entradas, salidas a sede, devoluciones y recuentos. Cada movimiento guarda quién lo hizo y cuándo.
3. **Kits con escandallo.** El welcome pack y el pack de equipación tienen una lista de componentes. El software multiplica la lista por los inscritos para saber cuánto hace falta de cada componente.
4. **Tres estados del stock:**
   - **Disponible:** libre en el almacén.
   - **Reservado:** apartado para una semana o sede, todavía en el almacén.
   - **En sede:** ya enviado.
5. **Pedir antes de que cierren las inscripciones con una curva de tallas:** reparto de tallas de los inscritos de 2026 aplicado a los inscritos esperados, más un margen de seguridad. Según entran inscripciones, la curva real sustituye a la estimada.
6. **Ubicación con código.** Zonas físicas (recepción, almacenaje, montaje de kits, salida por sede) y código de hueco **zona-estantería-balda** (p. ej. A-02-3). Cada artículo sabe dónde está.
7. **Welcome packs montados con antelación** en la zona de montaje y guardados ya montados. El día de entrega solo se reparten.
8. **Recuentos cíclicos** en vez de un inventario gigante: lo importante (equipaciones y componentes del welcome pack) cada semana en temporada; el resto, cada mes.
9. **Logística inversa:** al cerrar cada semana o campus se registra lo que vuelve de la sede y lo perdido o roto.

## 3. Equipo (*Propuesta*, 23/11)

- **Madrid y nacionales se gestionan desde el mismo almacén y con el mismo equipo** (decisión de Pau, 23/11).

- **Responsable de logística:** lo ve todo y aprueba los pedidos.
- **Almacén:** recibir, ubicar y contar.
- **Preparación y envíos:** montar kits y mandar material a las sedes.

Las funciones pueden recaer en las mismas personas. Los permisos en el software van por apartado y los asigna Pau.

## 4. El bloque «Logística» en el software operativo (estructura aprobada por Pau, 23/11)

Bloque propio en la barra lateral, al nivel de Operativa y Administración, con el nombre **Logística**. **Buses se queda en Operativa.** Apartados en el orden en que se trabaja:

1. **Panel:** alertas de faltantes, próximos envíos a sede y recuentos pendientes.
2. **Necesidades:** se calcula solo desde el CRM (inscripciones activas), por semana, por campus y en total. Incluye ropa por tipo y talla, mochilas, jerseys, welcome packs y sus componentes, y extras del Form 3. Muestra necesidad, stock disponible y **lo que falta**, con la curva de tallas y el margen de seguridad.
3. **Inventario:** catálogo de artículos (talla, ubicación, stock en los tres estados), historial de movimientos y recuentos.
4. **Entradas:** pedidos a proveedor y recepción comprobada contra lo pedido.
5. **Preparación:** montaje de welcome packs y listas de preparación por semana y sede (qué coger y de qué ubicación).
6. **Envíos a sedes:** cada envío confirmado pasa de reservado a en sede. Stock por sede y devoluciones al cerrar.
7. **Configuración:** artículos, kits y sus componentes, ubicaciones, sedes y proveedores.
8. **Peticiones** (aprobado el 23/11): las sedes piden material o cualquier otra cosa cuando lo necesitan; almacén la recibe, responde (aceptada, parcial o rechazada, con comentario) y, si se acepta, la convierte en un envío. Apartado propio porque lo usa otra gente (personal de las sedes) con su propio permiso.

**Datos que ya lee el software** y que usará Necesidades: talla, sexo y posición de la inscripción; extras del Form 3 sumados por cantidad (equipación blanca pack + extra, light blue, portero, mochila, jersey); semanas y modalidad de cada inscrito.

## 5. Reglas de cálculo de necesidades (decisiones de Pau, 23/11)

- **Cada modalidad tiene su welcome pack.** En principio es igual todas las semanas, pero se puede quitar o cambiar algo en una semana concreta.
- **La talla de la inscripción vale para todas las prendas.**
- **La equipación de portero va solo a quien la compra como extra** (Form 3).
- **Curva de tallas:** el equipo la calcula extrapolando el porcentaje de tallas al objetivo de inscritos (así se hizo en 2027 con las sudaderas: 12 % 128, 25 % 140, 22 % 152, 21 % 164, 12 % S, 5 % M, 2 % L, 1 % XL).

### Tipos de kit, kits por modalidad y welcome packs (confirmado por Pau, 23/11)

- **Tres tipos de kit de jugador:** minikit (blanco), light blue y black (negro).
- **Kits por modalidad:**
  - ONE externos: 1 minikit.
  - MAX externos: 1 minikit + 1 light blue.
  - ONE internos: 2 minikits.
  - MAX internos: 1 minikit + 1 light blue.
  - Nacionales: 1 minikit.
  - Institucional: 1 kit, que puede ser minikit o black (se elige por campus o grupo).
- **Welcome pack por modalidad** (cada modalidad tiene el suyo; en principio igual todas las semanas, pero editable por semana):
  - ONE (externos e internos): botella, mochila ONE, gorra.
  - MAX (externos e internos): botella, mochila MAX, gorra, portabotas.
  - Institucional: botella, gymsack, gorra (sin mochila).
  - Nacionales: va por separado aunque de momento lleva lo mismo que ONE externo (por si cambia en el futuro).
- **Medias con cada kit; lanyards y pulseras, uno por participante.**
- **Margen de seguridad:** 5 % por defecto, editable (el Excel antiguo usaba 20 % en welcome packs).
- **Objetivo de la temporada:** 8.000 registros (un registro no es lo mismo que un jugador).

### Kits de staff

- Por función y color: azul royal (monitores, supports, field coordinator), azul navy (coach), burdeos (heads y directores). Externos 1 camiseta + 1 pantalón; internos 2 camisetas + 1 pantalón.
- **Head coach: solo una equipación oficial y es de vuelta.** La devuelve al final de la semana, así que no consume stock (sale y vuelve).
- **Número de staff por función y semana: se pone a mano.** El software propone un valor por defecto con la proporción de Horarios (1 coach por equipo, 1 head y 1 support por grupo) y se puede cambiar. Más adelante saldrá del CRM, cuando el staff esté asignado a personas y cuadrantes.

### Otros

- **Mini almacenes en sede** con stock mínimo (por defecto 20 por talla, 100 lanyards por color…), editable por sede. Cuando baja del mínimo, propone reponer.
- **Serigrafía (Guerrero, Toledo):** es un estado. El material sale «en serigrafía» y al volver pasa de «sin serigrafía» a «serigrafiado».
- **Inventario inicial:** los dos Excel (CONTROL DE ROPA y CONTROL DE MATERIALES). Lo que está con «?» se carga a 0 marcado «Sin contar» hasta el primer recuento.
- **Sedes:** Almacén, VBB, UAM, UEM, Villa, Fleming, Luis A. y Santa Ana, más las de los nacionales. Se pueden añadir y quitar sedes. «Residencia» no es una sede: las residencias son UAM o UEM.
- **Proveedores:** Adidas, FutbolEmotion, Guerrero (serigrafía), China (Curry). Cada pedido lleva quién lo gestiona, fecha, cantidad, estado y ubicación de la mercancía.
- **Peticiones:** las hace el responsable de sede. Cuando esté activo Recursos Humanos y los cuadrantes, el software sabrá quién es el responsable de cada sede.

## 5 bis. Estado en el software (23/11)

- **Construido (fase 1, rama `logistica`):** Panel, Necesidades, Inventario (con el inventario de los dos Excel listo para cargar con un botón) y Configuración.
- **Entradas (24/11):** pedidos a proveedor con proveedor, gestor, fecha, estado (Pedido, En camino, Recibido en parte, Recibido), pagado aparte con su fecha (se puede pagar antes o después de recibir), ubicación, nota y líneas con precio por unidad. Recibir una línea mete el material en el almacén. Serigrafía (Guerrero): enviar y recibir serigrafiado. Una línea con un artículo que no existe lo crea (artículo nuevo de este año). Se cargan los pedidos del Excel una vez; a partir de ahí se trabaja solo en el software. Permiso propio. Proveedores de momento: Adidas, FutbolEmotion, Guerrero, Curry (China).
- **Pendiente:** crear un pedido directamente desde las faltas de Necesidades (más adelante).
- **Peticiones (24/11):** el responsable de sede pide (sede, para cuándo, urgente, texto libre y artículos). Almacén responde (Aceptada, Aceptada en parte, Rechazada) con comentario y puede crear el envío; al enviarse, la petición queda «Enviada». De momento se ven todas las sedes; con RRHH y cuadrantes se limitará a la propia.
- **Envíos a sedes (24/11):** envío con sede, semana/campus, fecha y material; «Enviado» saca el stock del almacén a la sede; «Entregado» lo cierra. Stock en sedes (mini almacén): lo que hay, mínimo editable (por defecto como el Excel: minikit y light blue por talla, botellas, gorras, mochilas y lanyards por color), lo que falta, envío de reposición y devoluciones al almacén.
- **Preparación (24/11):** lista por Week y campus de lo que hay que entregar (desde Necesidades, sin margen) con el artículo propuesto, ubicación y stock; casillas de preparado y «Crear envío con esta lista».
- **Todos los apartados de Logística están activos (24/11).** Se irán afinando con el uso.
- **Cómo se calcula la previsión:** necesidad actual × (objetivo ÷ registros actuales), con las tallas repartidas por la curva de los inscritos 2026 del CRM (13 % 128, 24 % 140, 26 % 152, 17 % 164, 11 % S, 7 % M, 2 % L, 0,5 % XL) hasta que 2027 tenga 500 inscritos con talla.
- **Mochila extra** (corregido por Pau, 23/11): es la que dice el producto. Hoy solo se vende como extra la mochila ONE, también a jugadores MAX, y se cuenta como mochila ONE. Cuando salga a la venta la MAX («Mochila Oficial Adidas MAX»), se sumará a la MAX. No hay más casos: en el CRM solo existe el producto «Mochila Oficial Adidas ONE».
- **Talla de medias** (confirmado por Pau, 23/11): 128 → 31-33, 140 → 34-36, 152 y 164 → 37-39, S y M → 40-42, L y XL → 43-45. Se cambia en Configuración › Medias.
- **Un kit y un welcome pack por cada semana inscrita** (confirmado por Pau, 23/11): un jugador que viene 3 semanas recibe 3. **Todos los extras de equipación** (equipación, portero, mochila, jersey) **se entregan en la primera semana** del participante. Cuentan los extras comprados en el **Form 1 de inscripción** y en el **Form 3**.

## 6. Decisiones pendientes

Ninguna abierta de la fase 1. Siguiente: fase 2 (Peticiones y Envíos a sedes).

## 7. Registro de decisiones

- **23/11:** Pau abre el desarrollo del almacén. El almacén guarda todo el material y sirve para distribuirlo a las sedes; lo más importante es calcular las necesidades de ropa, mochilas y welcome packs (con todo su contenido) según los inscritos.
- **23/11:** Pau pide una sección nueva en el software llamada **Logistics** y una propuesta de organización de departamentos y apartados hecha como especialista en logística (apartados 2, 3 y 4, pendientes de confirmar).
- **23/11:** Se crea este manual en la carpeta CLAUDE. Todo lo que se decida sobre almacén y sistema de trabajo se apunta aquí.
- **23/11:** Pau aprueba la estructura de apartados; el bloque se llama **Logística**; Buses se queda en Operativa. Pide que las sedes puedan hacer peticiones de material o de cualquier cosa y que almacén las reciba y responda (apartado Peticiones). Welcome pack distinto por modalidad, editable por semana. Talla única de la inscripción para todas las prendas. Portero solo a quien lo compra. Madrid y nacionales desde el mismo almacén y equipo. Curva de tallas: porcentaje de tallas aplicado al objetivo de inscritos. Envía los Excel CONTROL DE ROPA y CONTROL DE MATERIALES como inventario actual.
- **23/11:** Pau corrige y cierra las dudas: tres tipos de kit (minikit, light blue, black); nacionales 1 minikit; institucional 1 kit a elegir entre minikit y black; welcome pack de institucional sin mochila; nacionales con welcome pack propio (igual que ONE externo por ahora); head coach con equipación oficial de vuelta; margen 5 % editable; objetivo 8.000 registros; staff a mano por semana con valor propuesto; serigrafía como estado; «?» a 0 sin contar; sedes editables, sin «Residencia», con Santa Ana; peticiones del responsable de sede.
- **23/11:** Construida la fase 1 de Logística en la demo: Panel, Necesidades, Inventario y Configuración.
- **23/11:** Pau confirma: un welcome pack (y su kit) por cada semana inscrita; la talla 164 lleva medias 37-39.
- **23/11:** Pau confirma que todos los extras de equipación se entregan la primera semana y que también cuentan los extras comprados en el Form 1 de inscripción. Se corrige la lectura de «Mochila Oficial Adidas ONE» (antes no se contaba).
- **23/11:** Pau corrige: la mochila extra que se vende es la ONE (también a jugadores MAX); la MAX no está a la venta todavía y, cuando lo esté, se sumará a la MAX.
- **23/11:** Pau confirma la lógica de mochilas: la mochila incluida va en cada welcome pack, uno por semana (ONE y nacionales: ONE; MAX: MAX; institucional: gymsack). Un jugador ONE de 3 semanas cuenta 3 mochilas ONE. Las mochilas extra (hoy solo la ONE, pronto también la MAX) las puede comprar cualquier participante y se suman en la primera semana de su inscripción.
- **24/11:** Pau aprueba Entradas: estados Pedido/En camino/Recibido en parte/Recibido; pagado como campo aparte; precios por línea; cargar los pedidos del Excel (el Excel solo es referencia, se trabaja en el software); artículos nuevos se crean desde el pedido; pedido desde faltas más adelante; proveedores de momento los cuatro actuales; permiso propio.
- **24/11:** Pau pide tener ya activos todos los apartados de Logística.
- **24/11:** Se activan Peticiones, Envíos a sedes y Preparación. Permisos propios para cada uno.
- **30/11 · Rediseño de Logística (decisiones de Pau):**
  - **Organización por productos, no por artículos sueltos.** Departamento → tipo de producto → producto (color, proveedor, estado activo/inactivo) → variantes por talla. Talla de ropa o de pie según el tipo; medias con talla de pie. Lo que aún no tiene grupo queda como **TBC**.
  - **Serigrafiado es un estado del producto**, no un producto aparte.
  - **Primer departamento: Ropa.** Se parte de los productos actuales de Ropa y Material (copia), y Pau los modifica. El inventario lo sube Pau poco a poco; como mucho se pedirá que se suban productos o que se dejen medio creados.
  - **Kits de jugador** (configurables en Configuración): minikit, kit light blue, kit negro y kit de portero. Todos llevan camiseta, pantalón y medias. Al elegir un kit se descuentan los tres productos correspondientes, por talla (la talla de medias sale de la tabla de Configuración).
  - **Pack:** sustituye al welcome pack como producto. **Un welcome pack no existe hasta que se junta un pack con un kit**; al juntarlos se genera el welcome pack.
  - **Almacenes:** central, mini almacén de internos y mini almacén de VBB. El mínimo por talla (20 por defecto) es editable en Configuración.
  - **Envíos** pasa a ser la sección que agrupa: peticiones de sede (almacén las acepta y pasa a envío), envíos en curso, envíos hechos y **devoluciones al almacén central**. Los envíos se dividen por Madrid, nacionales e institucionales.
  - **Permisos:** uno especial para crear productos y cambiar configuración, y otro de editor para trabajar en el día a día.
  - **Fase 0 cerrada:** Internos es el mini almacén de la sede de internos.
  - **Fase 1 (en curso, rama `logistica-productos`):** catálogo de productos de Ropa y Pack, creables desde el SO.
- **30/11 · Packs, kits y Preparación (decisiones de Pau):**
  - **Composición de los packs editable en Configuración.** Por defecto: ONE (botella, mochila ONE, gorra), MAX (botella, mochila MAX, gorra, portabotas), institucional (botella, gymsack, gorra). Se pueden cambiar los productos de cada pack.
  - **Composición de los kits** (minikit, kit light blue, kit negro y kit de portero, todos con camiseta, pantalón y medias) **elegida en Configuración**: se seleccionan los productos que lleva cada kit.
  - **Preparación pide solo welcome packs**: pack + equipaciones incluidas por modalidad. **Los extras se piden aparte** y se llevan a sede en una caja aparte.
  - **Al marcar los welcome packs como preparados** se restan los packs y los kits hechos de esa talla. Ejemplo: 20 welcome packs de talla S preparados → se restan 20 kits S y 20 packs.
  - **Tras restar, aparece una petición de kits extras** con lo que queda (ejemplo: 16 kits extras). Son los kits contratados a parte.
- **01/12 · Inventario desde cero y kits como producto (decisiones de Pau):**
  - El inventario volcado del Excel (y los productos creados solos a partir de él) no sirve: **se vacía y Pau crea el inventario poco a poco**. Los pedidos, envíos, peticiones y preparaciones que había eran pruebas y se borran también. Se hace con **Configuración › General › Vaciar inventario** (escribir VACIAR); la configuración no se toca.
  - Se quitan «Cargar inventario inicial» y «Crear productos desde los artículos».
  - **El kit es un superproducto de Ropa** que crea Pau («Nuevo kit»): nombre, qué camiseta, qué pantalón y qué medias lleva (de los productos creados) y para qué cuenta en Necesidades (kit minikit, light blue, black o equipación de portero). Todo editable y se puede borrar.
  - Los kits **no tienen stock propio**: los kits de una talla son el mínimo de camiseta, pantalón y medias de esa talla (medias según la tabla de Configuración › Medias). Necesidades y Preparación cuentan con ellos; Preparación pide sus tres piezas por talla.
  - Cada producto normal puede decir para qué cuenta en Necesidades (botella, mochila ONE/MAX, gymsack, gorra, portabotas, lanyard, pulsera, sudadera).
- **02/12 · Kit de los extras:** los extras de equipación (Uniforme Oficial Adidas) son del kit que diga cada modalidad en Configuración › Kits y welcome packs, columna «Kit de los extras». Por defecto black en institucional (la única modalidad que va de negro) y minikit en el resto; se cambia a mano.
- **03/12 · Ropa y Medias por partidas; kits montados (decisiones de Pau):**
  - **Producto** (Ropa: camiseta, pantalón, portero, sudadera…; Medias en su apartado): nombre, tipo, tallas, activo. Muestra stock actual, pendiente de llegar (con fecha estimada), valor del stock y en qué kits se usa.
  - **Partida** = cada compra, pedido o devolución de las sedes: proveedor, temporada, **diseño (año)**, descripción, estado, precio de coste, fecha de llegada / estimada y, por talla, pendientes, almacén sin serigrafiar, serigrafiadas y en serigrafía (Medias: pendientes y almacén). Siempre se puede crear a mano.
  - Estados: Pedida (suma a pendiente), Activa (suma al stock), Retirada (a mano, no cuenta) y **Agotada** (sale sola al llegar a 0). «Recibir lo pendiente» pasa lo pendiente al almacén sin serigrafiar con la fecha de hoy. Cada cambio queda en el historial de la partida con quién y por qué.
  - El diseño se generaliza por años: 2026 y 2027 llevan diseño 2026 y se pueden mezclar; diseños distintos, no.
  - **La ropa suelta no sale del almacén.** Solo se gasta al **montar kits**: se elige el diseño y, por talla, cuántos kits y de qué partida salen camisetas, pantalones y medias. Solo valen piezas **serigrafiadas**; camiseta y pantalón van en la misma talla; las medias según la tabla de Configuración. Se resta de las partidas y se suma al stock del kit; el montaje queda guardado (fecha, quién, diseño y partidas).
  - **El kit tiene stock propio** (ya no es el mínimo de sus piezas): del almacén salen kits enteros a las sedes y, si vuelven montados, vuelven al stock de kits (Devolución de sede).
  - Solo existe el **valor del stock** (unidades × coste de cada partida; los kits, con el coste de sus piezas). Sin precio medio.
  - Material y TBC siguen como estaban. Pendiente (fase B): que Entradas cree las partidas solas al hacer un pedido.
- **03/12 (tarde) · Ajustes de Pau tras probarlo:**
  - Inventario con pestañas **Ropa, Medias, Kits, Material y TBC**. Los kits son un departamento propio. El producto se crea siempre en la pestaña en la que estás (no se pregunta el departamento).
  - Tipos de Ropa: solo **camiseta, pantalón y jersey**. En Medias no hay tipo.
  - Botón **«Todas»** para marcar todas las tallas del producto.
  - Quien edita Inventario (o Configuración) puede crear y editar productos, partidas y kits: «Editar producto» al final del producto y «Editar partida» en cada partida.
  - **Proveedores** en Configuración › Proveedores; en la partida se eligen de esa lista.
  - Años y fechas desde **2025** (antes no existía el proyecto).
  - Una partida hecha **a mano** solo lleva almacén sin serigrafiar y serigrafiadas: **sin pendientes, sin fecha estimada y sin «en serigrafía»**. Lo pendiente y la fecha estimada solo vendrán de Entradas.
  - **Serigrafía, después de crear la partida:** «Enviar a serigrafía» (de sin serigrafiar a en serigrafía) y «Vuelta de serigrafía» (de en serigrafía a serigrafiadas), por talla. Queda en el historial.
- **03/12 · Estructura del inventario (decisión de Pau):**
  - **Superproductos:** Kits (de jugador y de staff).
  - **Productos:** Equipaciones (Ropa y Medias) y Material (Material y TBC, como estaban).
  - Cada producto de Ropa dice si es de **Jugador o Staff**; la de staff va igual que la de jugador (con partidas) y también tendrá sus kits.
  - **Filtros** en Equipaciones y Kits: para (jugador/staff), tipo, diseño, proveedor, stock y activos.
- **03/12 · Kits rehechos (decisión de Pau):**
  - **El kit dice qué productos lleva:** nombre, Jugador o Staff, qué camiseta, qué pantalón y qué medias (solo productos de su misma clase, jugador o staff) y a qué necesidad cuenta.
  - **Cada partida de kits es un montaje:** se elige de qué **partida** de cada producto salen las camisetas, los pantalones y las medias, y cuántos kits se han montado de cada talla. El pantalón solo puede ser de una partida del **mismo diseño** que la camiseta; solo cuentan las serigrafiadas. Al lado de cada talla sale el máximo que permiten esas partidas («Montar el máximo» lo rellena).
  - Al guardar, se resta de las partidas y los kits entran en el almacén. La partida queda con fecha, quién, diseño y de qué partidas salió.
  - **Deshacer partida:** devuelve las piezas a sus partidas y saca los kits del almacén (solo si siguen todos en el almacén).
  - Dentro del kit se ven los kits del almacén por talla (pulsando una talla se manda a sede, se registra una devolución o se cuenta).

- 11/12: **Logística › Necesidades rehecha.** Ámbitos: Temporada, Madrid, W1–W9 (con una tabla para ONE y otra para MAX), Nacionales (todas) y cada ciudad, Institucionales (todas) y cada ciudad. Dos pestañas: **Jugadores** (cajas Equipaciones jugador, Extras y Packs) y **Staff** (Uniformes y Pack de staff). «Con los inscritos» = datos reales, **sin margen**. «Previsión» solo en Temporada: con objetivo de registros o con % de crecimiento sobre los registros de hoy (Configuración › General); usa las tallas de los inscritos y el margen de seguridad. Los kits extra se suman a los kits; Extras = sudadera, camiseta de portero, mochilas, portabotas (qué extras tiene cada modalidad, en Configuración › Kits y extras). Las medias ya no se calculan aparte (van en el kit). Los «welcome packs» de Configuración pasan a ser **Packs**: Pack ONE (ONE y nacionales), Pack MAX, Pack Institucional y un **Pack de staff** igual para todos; al pulsar un pack se ven sus componentes. Staff: de momento con Configuración › Staff por semana (Madrid); nacionales e institucionales, pendiente de los cuadrantes de RRHH.

- **15/12 · Entradas rehecha (decisiones de Pau):**
  - **Crear pedido por fases** (no se guarda nada hasta «Guardar pedido»): 1) proveedor, nombre del pedido («Pedido 2027», «Anexo Mochilas 2027»), nº de pedido del proveedor (opcional), temporada, previsión de recepción y **si es serigrafiado o no**; 2) productos **del Inventario** (nunca kits): por tallas si el producto va por tallas, por unidades si no, con su precio; 3) importe: **sin IVA, IVA en cada producto o IVA sobre el total** (porcentajes editables) y gastos de envío. Lo gestiona quien lo crea; se guarda la fecha de creación.
  - **Ficha del pedido** (al pulsarlo): datos, productos con pedido / recibido / pendiente / anulado / precio / importe, totales (base, envío, IVA, total, abonos), entregas, reclamaciones, pago, cierre e **historial** (todo cambio queda con quién y cuándo). Botones: Editar pedido (con «Guardar cambios»), Descargar desglose (PDF o Excel) y Borrar pedido (editores; lo que ya entró al Inventario se queda).
  - **Previsión de recepción** orientativa y editable; cuando llega, se ve la **fecha de recepción** y **quién lo recibió**.
  - **Entregas (totales o parciales):** «Recibir mercancía» → qué ha llegado; cada entrega se **revisa**: **Correcto** (todo entra al Inventario) o **Incorrecto** (cuántas han llegado bien y el motivo del resto). Lo correcto entra; el resto pasa a **«En reclamación»**, que se cierra como **Recibido** (entra al Inventario), **Anulado** (se resta del pedido y baja el importe) o **Abonado** (con la cantidad abonada, editable). Lo no recibido queda pendiente de recepción.
  - **Al Inventario:** ropa y medias como **partida nueva** (activa; ropa serigrafiada o sin serigrafiar según el pedido; medias al almacén) con proveedor, pedido y precio; material y TBC como entrada al almacén. Hasta entonces el producto sale a 0 y, aparte, **«+ N pendientes · fecha prevista»**. Necesidades también cuenta lo pedido.
  - **Cierre:** check «Revisado» cuando está todo recibido, todas las entregas revisadas y sin reclamaciones abiertas.
  - **Pago:** check Pagado, fecha y nº de factura del proveedor. Pestaña **Pagos**: gastado, pagado y pendiente de pagar por proveedor (filtro por temporada) y descarga en PDF o Excel.
  - Los pedidos del formato anterior (artículos sueltos) se ven como «Antiguo» y solo se pueden borrar. El adjunto de factura o albarán queda para cuando se conecte un almacén de archivos.
- **15/12 (tarde) · Ajustes de Pau en Entradas:**
  - Formulario sin números: **cada paso aparece al completar el anterior** (datos → productos → importe; «Guardar pedido» solo sale cuando ya hay cantidades).
  - Los productos se eligen con un **buscador con fichas** (agrupadas: Ropa jugadores, Ropa staff, Medias, Material, TBC) y siempre con su **nombre completo**: nombre · tipo (camiseta, pantalón…) · color · jugador/staff.
  - **Serigrafiado producto por producto** (ropa y material; las medias no se serigrafían), no para todo el pedido.
  - **Precio distinto por talla** (opcional): precio general y, si hace falta, uno por talla. En la ficha y en las descargas, precio e importe talla por talla; en Inventario, cada precio entra como su propia partida.
  - Botón **Configuración** en Entradas (panel a la derecha, como en Necesidades) con los **Proveedores**; quien edita Entradas puede añadirlos y cambiarlos.
  - **Desplegables** de todo el software integrados en el diseño (mismo fondo, borde y flecha), nunca el cuadro blanco del navegador.
- **15/12 (tarde) · Entradas sin panel lateral:**
  - Al pulsar un pedido, **la fila se despliega hacia abajo** dentro de la lista con toda su ficha (datos, productos, entregas, reclamaciones, pago, cierre, historial). Pulsando otra vez la fila se recoge. Solo hay un pedido abierto a la vez.
  - **«Nuevo pedido»** abre el formulario como una tarjeta en la parte de arriba de la lista. Al guardar, se convierte en la fila del pedido ya desplegada.
  - **Editar** un pedido se hace también dentro de su fila.
  - En **Pagos** funciona igual: el pedido se despliega debajo de su línea, dentro del proveedor.
- **15/12 · Formulario de pedido:** «Nº de pedido del proveedor» y «Gastos de envío» indican «Opcional» dentro de la casilla. Todas las casillas de cada fila quedan alineadas y del mismo alto (también el precio junto a las tallas).
