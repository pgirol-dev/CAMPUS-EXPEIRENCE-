# Software Operativo Experience (ISL · Campus Experience)

Herramienta del equipo operativo de Campus Experience (Real Madrid, ISL Agency) para dejar de trabajar con Excel. Desde el 24/11 es la **capa de empresa ISL**: cada departamento (Campus Experience y Travel Experience) es una pata de esta interfaz.

## Capa ISL
- **Acceso ISL** (`login.html`): email @islagency.com y contraseña (las mismas de siempre). Ya **no** consulta Zoho. Foto del césped a pantalla completa.
- **Inicio ISL** (`inicio.html`): saludo y una tarjeta por departamento con su foto y su marca. Cada persona ve solo sus departamentos. Los superadministradores ven todos. **Travel Experience** abre su página de programas por zona: Madrid (LaLiga Select, FF Madrid), Barcelona (BSE, Tournaments) e Internacional (UK Experience, FC Bayern), todos «Próximamente» de momento.
- **Entrar en Campus Experience:** se comprueba que la persona tiene el departamento y que está activa en Zoho CRM (y de nuevo cada 30 min). Si no, vuelve al inicio con el aviso. Dentro de Campus nada cambia; en la barra lateral hay un botón para volver al Inicio ISL.
- **Administración ISL** (superadministradores, menú de arriba del inicio): **Usuarios ISL** (alta con email de ISL y contraseña provisional, departamentos, administrador de Campus, activar/desactivar, contraseña nueva) y **Registro de actividad**. Los permisos por apartado de Campus se dan en Campus, en Sistema › Usuarios y accesos.
- Diseño de referencia: `design/isl/propuesta_capa_isl.html`.

## Estructura del software
- **Inicio:** se elige la temporada (Campus Experience 2027) en una tarjeta con participantes, semanas en Madrid, nacionales e institucionales.
- **Registros**
- **Operativa:** Horarios (con simulador de Madrid, nacionales e institucionales que guarda y «Pasar al horario real», historial, papelera y aceptar avisos), Equipos e Incidencias.
- **Administración:** Contabilidad (pagos, devoluciones, cancelaciones y agentes), Facturas (con «Errores de facturación» marcados a mano, con quién y por qué) y Cuentas (antes Ingresos: cobros y devoluciones de Zoho Books por día y banco, cuadre diario y extracto en PDF de los días cuadrados).
- **Operativa › Buses:** servicio de bus y transfer contratados por semana (Madrid), con la comprobación del pago del bus.
- **Operativa › Listas:** listas para el staff y el equipo operativo. De momento, **Etiquetas › Acreditaciones**: etiquetas de texto para pegar en la acreditación (Madrid por semana y modalidad; nacionales e institucionales por sede), una por niño y semana, ordenadas por equipo. Configuración con tamaño de la etiqueta (70 × 37 mm por defecto; hoja A4 sin márgenes) y, por tipo (Madrid, Nacional, Institucional), campos, orden y títulos. Se imprime en PDF o Word eligiendo qué (todo, modalidad, equipo o niños concretos) y en qué etiqueta empezar. Permiso «Listas · Etiquetas» (ver; editar para cambiar la configuración).
- **Atención al público:** Base de datos (listas para las llamadas comerciales: BBDD 2026, Unpaids, Prerreservas y Form abandonado; con hermanos, duplicados y sedes en Unpaids), Limpieza (inscripciones completadas y pendientes, cuatro estados de documentación con lo que falta, aviso médico, filtros y orden) y Estadísticas. Enlaces al CRM y a Zoho Desk desde cada historial. Buscador general de jugadores (todas las listas de Base de datos y Limpieza; abre la ficha en su apartado), aviso de quién está conectado en Base de datos y Limpieza (colección `presence`), verificación «Facturación» en Limpieza (solo el estado, sin ver facturas) y motivo de Trash en Estadísticas. En todas las listas de niños (salvo Horarios y Logística) los iconos ★ Premium y maletín de Agencia identifican a los inscritos por agentes.
- **Logística:** Inventario por productos (Fase 1: departamentos Ropa, Material y TBC; productos con tipo, color, proveedor, activo, tallas y «Cuenta en Necesidades como»; se crean desde el SO con Configuración; Ropa y Medias por **partidas** (cada compra o devolución: proveedor, temporada, diseño, estado, coste, tallas y serigrafía); **kits** como superproducto de Ropa que se **montan** desde las partidas y tienen stock propio; valor del stock; «Vaciar inventario» en Configuración › General). Panel, Necesidades (kits por tipo y talla, medias, welcome pack y staff según los inscritos, con un welcome pack por semana inscrita, margen y previsión con el objetivo de registros), Inventario (stock por movimientos: almacén, serigrafía y sedes; inventario inicial de los Excel), Entradas (pedidos a proveedor con precios, pago y recepción), Preparación (lista por semana y campus), Envíos a sedes (envíos, stock y mínimos de cada sede, reposición y devoluciones), Peticiones de las sedes y Configuración. Manual: `Manual_Almacen_Campus_Experience.md` (carpeta CLAUDE). **Entradas (15/12):** pedidos por fases con productos del Inventario, entregas parciales con revisión, «En reclamación», conexión con Inventario y pestaña Pagos por proveedor; cada pedido se despliega dentro de la lista y el nuevo pedido se crea arriba de la lista (ver Manual de almacén).
- **Recursos Humanos:** base de datos de trabajadores de Zoho CRM (Activos, Inactivos y Bajas; ficha con contrato, tallas, documentación con caducidades, documentos y llamamientos). Sin datos sensibles; del IBAN solo los 4 últimos dígitos.
- **Administración:** Conciliación (Pagos, Devoluciones, Cancelaciones, Agentes), Facturación, Tesorería y Proveedores (en preparación).
- **Contabilidad** (cierre económico por temporada): **Madrid** (resumen CE, CE MAX, extras y liquidación con la FRM; liquidaciones, gastos FRM, cobros ST y configuración de cánones e IVA). **Nacionales** (fila por sede con PVP, inscritos, programa, extras, devoluciones, canon fijo y pendiente de transferir; detalle de productos por sede; configuración de canon y de quién cobra). Institucionales, en preparación.
- **Marketing:** próximamente.
- **Dashboard** de registros Campus Experience 2027 (solo en Catalyst): `client/dashboard.html`, en el menú lateral. Incluye los **institucionales** (Yepes y Argés), el **ritmo de inscripción general** y el **mapamundi** en la Portada (Registros | Jugadores) y, en la vista Madrid, el **mapa de calor de España**, **Ingresos adicionales** (Extras, Campus Protection Plan y Servicios adicionales: transporte y noches extra) **Equipaciones** (tipos según la sede: Madrid minikit, light blue y portero) y **Residencias** (UAM/UEM); en cada sede nacional, **mapa de calor por municipio** (España y Andorra), y en la vista Nacionales un mapa común con todas las sedes; la vista Storage se quitó el 27 nov; el permiso para editarla se da en Administración › Usuarios (Dashboard › Residencias).
- **Sistema › Usuarios y accesos:** solo en las versiones con login. Los accesos se eligen por **departamento › subdepartamento**, en el mismo orden que la barra lateral (las claves de permiso no cambian). Herramientas: copiar accesos de otro usuario, cambios marcados con «Deshacer», resumen en palabras de lo que puede hacer cada persona, icono de datos sensibles, filtro «Con acceso a…» en la lista y pestaña **«Quién tiene acceso»** (usuarios × departamentos o × subdepartamentos de uno).

## Dónde funciona
| Versión | Carpeta | Guía |
|---|---|---|
| **Zoho Catalyst** (versión en uso: Web Client Hosting y función) | `catalyst.json`, `client/`, `functions/`, `dashboard/` | `CATALYST.md` |
| Servidor propio (Node y SQLite) | `selfhost/` | `selfhost/INSTALACION.md` |
| claude.ai (artefacto) | `index.html` | — |

Las tres usan la misma aplicación, `index.html`. Después de cambiarla, ejecuta `node build.js`: regenera `client/` y `selfhost/app/`. No edites `client/index.html` a mano: se sobrescribe.

## Cómo se publica
Cada cambio que llega a `main` se despliega solo en Catalyst (GitHub Actions, `.github/workflows/catalyst-deploy.yml`) en cuanto el secreto `CATALYST_TOKEN` está configurado. Mientras tanto, o si hace falta, se publica a mano con `catalyst deploy`. Detalles en `CATALYST.md`.

Las versiones con login tienen doble control para entrar en Campus Experience:
1. La persona debe tener el departamento Campus Experience y ser usuario activo del Zoho CRM de ISL (se comprueba al entrar en Campus, no en el acceso ISL).
2. Después, el administrador decide qué apartados puede ver o editar.

## Documentación
- `CATALYST.md`: cómo funciona y cómo se publica en Zoho Catalyst.
- `dashboard/README.md`: el dashboard de registros.
- `CLAUDE.md`: reglas de trabajo para seguir desarrollando (también para Claude).
- `Directrices_Software_Operativo_Campus_Experience.md`: decisiones y criterios.
- `Reglas_Horarios_Campus_Experience.md`: reglas para crear los horarios.

**Productos cancelados (30/11):** cada producto de una inscripción trae su «Estado» del CRM. Los cancelados no cuentan en ningún recuento (semanas, equipaciones, noches, buses, logística, comisiones de agentes) y salen en la ficha del jugador, en «Semanas contratadas › Productos cancelados», con la fecha de cancelación y el importe retenido.

**Devoluciones con «Refunds» (30/11):** los reembolsos se leen del módulo «Refunds Payments» del CRM (Identifier, importe, tipo, estado, motivo y detalle de cada reembolso). El importe a devolver de una inscripción es la suma de sus reembolsos que no estén «Failed»; las antiguas sin reembolsos ahí siguen con «Refund amount». Sale de pendientes cuando las rectificativas de Books cubren el importe. Cancelaciones usa el mismo importe.

**Conversación de los errores de facturación (30/11):** cada error de facturación tiene su conversación entre Contabilidad y Atención al público. Las agentes responden desde la ficha del niño en Limpieza («Responder a Contabilidad») y Olivia desde Facturas («Responder»); se ve quién, cuándo y qué. «Respuesta nueva» avisa a Contabilidad; cuando está resuelto, Olivia pulsa «Volver a correcta». Los contactos de Limpieza no se mezclan.

**Leads de la web (30/11):** Base de datos › Leads ESP/ENG lee en directo los posibles clientes con la etiqueta «CE Dossier Lead» (pidieron el dossier en la web). Form abandonado lee los de «CE Form Abandonado», convertidos o no. Si una familia está en los dos, sale solo en Form abandonado.

**Volcado de leads del Excel (30/11):** los leads de las pestañas «Lead esp» y «Lead eng» del «Master BBDD Call Center» (1.770 leads y 2.275 contactos, que no están en el CRM) se cargan una vez en el software (`functions/campus_api/seed/attc_x-leads.json` → documento `attc/x-leads`) y salen en Leads ESP/ENG con su historial. Desde el 30/11 el Excel deja de usarse: los leads nuevos llegan del CRM y se gestionan solo en el software.

**Orden alfabético (30/11):** en Atención al público, Base de datos y Limpieza se pueden ordenar por nombre o por apellido (A–Z); la elección se recuerda.

**Pulido visual (30/11):** siempre en gris (sin modo oscuro), alertas con una sola señal, tipografía con menos mayúsculas, Registros con filtros desplegables y columnas fijas, formulario de pedidos más claro, etiquetas en minúscula en todo el software y, en Administración, un solo código de color (verde correcto, azul marino pendiente, gris saldo, rosa error; una sola señal por fila). En Facturas, Devoluciones y Cancelaciones las facturas de cada fila van en un desplegable «Facturas» que se abre al pasar el ratón. Las reglas están al final de la hoja de estilos de `index.html` («PULIDO VISUAL»).

- Registros: los productos «Pendiente de pago» del CRM no cuentan hasta que se confirman; salen en la ficha con aviso y marca «Pago pendiente» (17/12).
- Registros: apartados «Prerregistros» y «Tarjetas regalo» (sin canjear y canjeadas); Atención al público: lista «Regalos sin canjear» (19/12).
- Registros › Errores (19/12): inscripciones que no cuadran en Zoho, por tipo, con marca «Revisado» y avisos en Conciliación, Logística y Atención al público.
