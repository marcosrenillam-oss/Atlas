# ATLAS — Travel Control Center

**Diseño editorial:** fotos a sangre, titulares altos y estrechos (tipografía Six Caps, licencia OFL, incluida en la app para funcionar sin conexión), fondo claro neutro, negro como color de acción con un rosa salmón de acento, tarjetas de viaje con foto y la barra de pestañas flotante y oscura. Cada viaje usa como portada tu foto o, si no has puesto ninguna, una foto real (Wikimedia Commons, con autor y licencia) del monumento del país de destino, con tu tarjeta de embarque origen → destino encima; sin conexión o sin foto disponible se muestra el avión con los billetes. Bienvenida a pantalla completa. Modo claro y oscuro. Respeta «Reducir movimiento» de iOS. (Capas: `app.css` → `aurora.css` → `routemind.css`; el índice país → foto se genera con `node scripts/gen-cover-photos.mjs`.)

Aplicación web progresiva (PWA) para planificar y gestionar viajes. Es **offline-first**: todo se guarda en tu dispositivo, funciona en modo avión y no necesita cuentas, suscripciones ni servicios de pago.

- **Viajes ilimitados** con varios destinos y etapas, estados (en preparación, próximo, en curso, completado, archivado), búsqueda, filtros, orden, duplicado y archivo.
- **Itinerario por días** con línea temporal: actividades, visitas, restaurantes, transportes, alojamientos, eventos, reservas y notas, con hora, duración, ubicación, localizador, notas y fotos.
- **Mapas** con OpenStreetMap y lugares guardados por categorías. Sin conexión se muestra un plano local con tus puntos.
- **Gastos compartidos** en céntimos exactos, con tres modos de reparto, saldos, liquidación de deudas, pagos registrados, gráficos, varias monedas y categorías propias.
- **Documentos** (PDF, imágenes y otros) guardados en el dispositivo y consultables sin conexión.
- **Equipaje** con listas, cantidades, categorías y plantillas reutilizables: urbano, vacaciones, nieve, snowboard, playa y fin de semana.
- **Copias de seguridad** completas, exportación e importación de viajes sueltos y **sincronización opcional** con un servidor propio gratuito.

---

## 1. Instalación y desarrollo

Requisitos: Node.js 20 o superior (probado con 22).

```bash
npm install
```

```bash
npm run dev
```

Abre la dirección que indica la terminal. Para probarlo en tu iPhone dentro de la misma wifi:

```bash
npx vite --host
```

Y abre `http://IP-DE-TU-ORDENADOR:5173` en Safari. Ojo: el Service Worker y la instalación solo funcionan del todo en **HTTPS** o en `localhost`, así que para probar el modo offline en el iPhone publícalo (sección 2).

Otros comandos:

| Comando | Qué hace |
|---|---|
| `npm run build` | Build de producción en `dist/` (comprueba tipos antes) |
| `npm run preview` | Sirve la build en `http://localhost:4173` |
| `npm test` | Pruebas unitarias (dinero, repartos, saldos, copias, datos) |
| `npm run build && npm run e2e` | Pruebas de extremo a extremo en iPhone emulado (requiere Playwright) |
| `npm run icons` | Regenera iconos y splash screens desde `public/icons/atlas.svg` |
| `npm run sync-server` | Arranca el servidor de sincronización opcional |

## 2. Publicación gratuita

ATLAS es una web estática: basta con alojar la carpeta `dist/`. No necesita backend.

### Opción A — GitHub Pages (incluida)

1. Sube el proyecto a un repositorio de GitHub. En el plan gratuito, el repositorio tiene que ser **público** para usar Pages.
2. En **Settings › Pages › Build and deployment › Source**, elige **GitHub Actions**.
3. Haz push a `main`. El flujo `.github/workflows/deploy.yml` ejecuta las pruebas, compila y publica.
4. La app queda en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

Límites oficiales de GitHub Pages: sitio publicado de hasta 1 GB, ancho de banda con límite blando de 100 GB al mes, y límite blando de 10 builds por hora (no aplica a los despliegues con Actions). ATLAS ocupa unos 2 MB.

### Opción B — Cloudflare Pages

1. Conecta el repositorio en Cloudflare Pages.
2. Comando de build: `npm run build`. Carpeta de salida: `dist`.
3. Si se publica en la raíz del dominio no hace falta `BASE_PATH`.

Plan gratuito: 500 builds al mes, 20.000 archivos y 25 MiB por archivo.

### Instalar en el iPhone

1. En el iPhone, abre **Safari** (tiene que ser Safari) y entra en la dirección publicada, por ejemplo `https://marcosrenillam-oss.github.io/atlas/`.
2. Pulsa el botón **Compartir** (el cuadrado con la flecha hacia arriba, abajo en el centro).
3. Desliza hacia abajo y pulsa **«Añadir a pantalla de inicio»**. Si no aparece, pulsa «Editar acciones» y añádelo.
4. Deja el nombre «ATLAS» y pulsa **Añadir**. Aparecerá el icono degradado en tu pantalla de inicio.
5. Abre ATLAS **desde el icono** una vez con conexión. Al cabo de unos segundos verás «ATLAS ya funciona sin conexión».

A partir de ahí, **usa siempre ATLAS desde el icono**, no desde una pestaña de Safari. En iOS, la app instalada y Safari guardan sus datos por separado: lo que crees en una pestaña de Safari no aparece en la app del icono, y al revés.

### Actualizaciones automáticas y tus datos

- Cada cambio que se sube a la rama `main` se publica solo, con GitHub Actions, en 1 o 2 minutos.
- Al abrir ATLAS desde el icono, o al volver a ella, la app busca una versión nueva. Si la hay, se descarga en segundo plano y se aplica sola; verás el aviso «ATLAS se ha actualizado a la última versión ✨». Si tienes un formulario abierto, espera a que lo cierres para no perder lo que estás escribiendo. Si la abres justo después de publicar un cambio, puede que tengas que cerrarla y abrirla otra vez para verlo.
- **Las actualizaciones nunca borran datos.** Viajes, gastos, documentos y fotos viven en el almacenamiento del iPhone (IndexedDB), separado del código de la app. Entrar, salir, cerrar la app o actualizarla no los toca.
- Lo único que **sí** borra los datos:
  - **Eliminar el icono de la pantalla de inicio.** iOS borra el almacenamiento de esa web app.
  - Usar «Borrar todos los datos» en Perfil, que pide doble confirmación.
  - Cambiar la dirección web de la app: los datos están ligados a la dirección exacta. Por eso **no hay que cambiar nunca el nombre del repositorio**.
- Por si acaso, exporta una copia desde **Perfil › Copias de seguridad** antes de cada viaje.

## 3. Uso sin conexión

Una vez abierta con conexión, la app entera (código, estilos e iconos) queda en caché del Service Worker. Sin conexión puedes:

- Abrir la app y consultar, crear, editar, duplicar y archivar viajes.
- Crear y modificar el itinerario, y marcar actividades y tareas.
- Registrar gastos, repartos y pagos.
- Ver los documentos y fotos importados.
- Crear y marcar listas de equipaje.
- Consultar tus lugares guardados con sus coordenadas, en un plano local.

Necesita conexión, y la app lo indica en cada caso:

- Mapa base de OpenStreetMap.
- Buscar lugares nuevos.
- Buscar fotos de portada en Wikipedia.
- Navegación externa en Apple Maps o Google Maps.
- Sincronización.

Sin conexión, en vez de buscar, puedes pegar coordenadas o usar el GPS («Usar mi ubicación»).

Los estados que verás:

- **Sin conexión** (franja superior): todo se guarda en el dispositivo.
- **Conectado · Solo en este dispositivo**: no hay sincronización configurada.
- **N cambios pendientes**: hay cambios esperando a enviarse a tu servidor.
- **Sincronizado HH:MM**: última sincronización correcta.

## 4. Copias de seguridad

**Perfil › Copias de seguridad › Exportar copia completa** genera un archivo `.atlas.json` con todos los viajes, gastos, lugares, listas, plantillas, el perfil, los documentos y las fotos (en base64). En iPhone se abre la hoja de compartir para guardarlo en Archivos o iCloud Drive.

Para restaurar: **Perfil › Importar copia o viaje**. Hay dos modos:

- **Combinar**: añade lo que falta y, para cada elemento, conserva la versión editada más recientemente.
- **Reemplazar**: borra antes todos los datos del dispositivo.

Para compartir un solo viaje: menú **⋯** del viaje › **Exportar para compartir**. La otra persona lo importa desde su Perfil. Si lo reimporta más tarde, se actualiza en vez de duplicarse.

Recomendación: exporta una copia antes de cada viaje y al volver.

## 5. Sincronización opcional (servidor propio y gratuito)

No es necesaria. Sirve para compartir viajes entre tus dispositivos o con acompañantes.

1. En un ordenador, Raspberry Pi o NAS con Node 18 o superior:

   ```bash
   ATLAS_SYNC_TOKEN="una-clave-larga-y-aleatoria" PORT=8787 node server/sync-server.mjs
   ```

2. Exponlo por HTTPS. Una opción gratuita es [Tailscale](https://tailscale.com) con `tailscale serve`, accesible solo para tus dispositivos. Otra es Caddy con tu propio dominio.
3. En ATLAS: **Perfil › Sincronización**. Introduce la dirección, el **espacio** (por ejemplo `familia-garcia`) y la clave. Haz lo mismo en los demás dispositivos o personas.
4. En el **Resumen** del viaje, activa **Sincronizar este viaje**. Solo se envían los viajes marcados.

Cómo funciona:

- Cola persistente de cambios en IndexedDB.
- Envío y recepción cuando hay conexión **y la app está abierta**: al abrirla, al volver a primer plano, al recuperar la red y cada minuto. iOS no garantiza ejecución en segundo plano para PWA y ATLAS no depende de ella.
- Los conflictos se resuelven por elemento: gana la última edición.
- Los datos se guardan en `server/data/<espacio>.json`.
- Archivos de hasta 15 MB por documento. Los mayores se quedan solo en local.

## 6. Funciones por sección

| Sección | Contenido |
|---|---|
| **Inicio** | Saludo y fecha, próximo viaje con cuenta atrás (o «Día N de M» si está en curso), próximos viajes, viajes en preparación, tareas pendientes de todos los viajes, gastos del año y pendientes, accesos rápidos e historial reciente |
| **Viajes** | Próximos, Preparación, Completados y Archivados con contadores; buscador por nombre, destino o descripción; filtro por tipo; orden por fecha, nombre o edición; crear, editar, duplicar, exportar, archivar y eliminar |
| **Viaje › Resumen** | Próxima actividad, destinos con etapas, fechas, viajeros (nombre, identificador, permisos y visibilidad de gastos), alojamiento y transporte tomados del itinerario, presupuesto, tareas, descripción y opciones de compartir |
| **Viaje › Itinerario** | Vista por día con selector de días e «Ideas» sin fecha, y vista resumen. Cada elemento se puede editar, duplicar, subir, bajar, mover a otro día, completar y eliminar, y abrir en Apple o Google Maps. Al poner una hora, se ordena solo |
| **Viaje › Mapa** | Lugares por categoría, recorrido de un día (líneas rectas entre paradas, con km aproximados; no es una ruta) y alta de lugares tocando el mapa |
| **Viaje › Gastos** | Total, disponible y presupuesto; lista por día con filtros; gastos pagados o pendientes; pagos en otra moneda con tipo de cambio manual; reparto a partes iguales, por partes o por importes; saldos, propuesta para quedar en paz, pagos registrados y gráficos por categoría, persona y día |
| **Viaje › Documentos** | Importación múltiple (hasta 80 MB por archivo), tipo detectado por el nombre y editable, descripción, visor de imágenes y PDF, compartir o guardar |
| **Viaje › Equipaje** | Varias listas por viaje, desde plantilla o vacías; categorías, cantidades, ocultar lo preparado, desmarcar todo, duplicar, guardar como plantilla y gestionar plantillas |
| **Explorar** | Todos tus lugares (generales o de cada viaje) en mapa y lista; búsqueda; categorías; ficha con notas, fotos, coordenadas, enlace, navegación externa y «Añadir al itinerario» de cualquier viaje |
| **Gastos** | Resumen de todos los viajes por moneda, tu saldo global, gráfico por categorías y avance de cada presupuesto |
| **Perfil** | Nombre, apariencia (automática, clara u oscura), moneda predeterminada, copias, sincronización, almacenamiento (uso, persistencia, limpieza de archivos sin uso), instalación, privacidad y borrado total con doble confirmación |

## 6b. Novedades: durante el viaje

- **Inicio = itinerario del día** mientras un viaje está en curso: día de hoy (o el que elijas), con su tiempo, sus planes y su diario. Sin cronómetros.
- **Gasto rápido**: teclado grande, categoría en un toque, reparto a partes iguales; admite otra moneda con cambio automático.
- **Cartera**: billetes y entradas a un toque (los billetes y entradas que importas entran solos; se puede marcar cualquier documento).
- **Tiempo** por destino en el resumen y en cada día (Open-Meteo), guardado para verlo sin conexión.
- **Diario** por día con texto y fotos.
- **Resumen del viaje** animado y compartible como imagen para Stories (creada en el móvil).
- **Pasaporte**: mapa de tus viajes, países con bandera, ciudades, días, kilómetros, años y 12 logros.
- **Mapas vectoriales a color** (MapLibre + OpenFreeMap «Liberty» recoloreado con colores suaves): claro/oscuro, nombres en español, pines por categoría, tu ubicación, recorrido del día en curva. Al acercarte a una ciudad aparecen bares, cafés, restaurantes, tiendas, museos, hoteles y transporte de OpenStreetMap; tócalos para ver qué son, cómo llegar o guardarlos como lugar (nombre, categoría y ubicación ya rellenos).

## 6h. Mapa del día a pantalla completa y viaje «Invierno en el Rin»

- **Mapa del día** (Plan › Itinerario › «Mapa del día»): MapLibre a pantalla completa con edificios en 3D, vuelo de entrada inclinado, ruta a pie que se dibuja sola (por calles: la guardada del viaje o, con conexión, OSRM de FOSSGIS, que se guarda en el móvil; si no, línea entre planes), marcadores por tipo (imprescindible, mercado, comer, alojamiento, transporte, para ver), filtros, tu ubicación y tarjetas con foto deslizables sincronizadas con el mapa, con minutos a pie desde el plan anterior o desde ti.
- **Planes imprescindibles**: los planes y lugares pueden marcarse como imprescindibles (estrella en el plan y marcador dorado en el mapa).
- **Viaje preparado «Invierno en el Rin»** (Düsseldorf · Köln · Aachen, 8–11 dic 2026): convertido del cuaderno de viaje con `node scripts/build-rin-trip.mjs <repo MAPS>` → `src/features/presets/rin-2026.json`. Se añade solo la primera vez que abres la app tras la actualización (una única vez: si lo borras, no vuelve; la tarjeta de Inicio/Viajes queda solo como respaldo): 4 días hora a hora (con billetes y trenes paso a paso), 85 lugares (mercados con horario, sitios, joyas y dónde comer) con fotos de Wikimedia Commons que se descargan al añadirlo, rutas a pie de cada día, apartamento, lista de comprobación y kit de viaje (Deutschlandticket, efectivo, Pfand, frases).
- **Pantalla completa real en el iPhone**: la página se desplaza con normalidad (sin rebote ni barra visible) para que el contenido se pinte hasta el borde real. En iOS 26 en modo app el área de la página puede ser más baja que la pantalla: `src/app/viewport.ts` mide ese hueco (`--vgap`) y baja hasta el borde la barra de pestañas, las hojas y las pantallas completas.

## 6g. Mapa en el plan, fotos en grande y animaciones

- **Mapa del día dentro del Plan**: en el itinerario, los planes con ubicación salen numerados en un mapa con la ruta del día. Tocar el número de un plan vuela hasta él en el mapa; tocar un punto del mapa baja la lista hasta ese plan y lo resalta.
- **Portada del viaje a pantalla completa**: la foto ocupa la parte de arriba de borde a borde, con el nombre encima; entra con un zoom lento y se mueve con paralaje al desplazarte. La barra superior flota sobre la foto y se vuelve sólida al bajar.
- **Transición tarjeta → viaje**: al abrir un viaje desde Inicio o Viajes, su foto crece hasta convertirse en la portada (View Transitions; en navegadores que no la tienen, se abre sin animación).
- **Fotos del viaje**: mosaico con todas las fotos del diario y de los planes; al tocar una se abre a pantalla completa creciendo desde su miniatura, se pasa de una a otra deslizando, doble toque para ampliar y deslizar hacia abajo para cerrar.

## 6f. Más sencilla y más visual

- **Crear un viaje en 10 segundos**: basta con el destino (el nombre se pone solo, «Viaje a Lisboa»); fechas opcionales y el resto en «Más opciones».
- **Cuatro secciones por viaje**: Resumen · Plan (Itinerario | Mapa) · Gastos · Maleta (Equipaje | Documentos).
- **Inicio limpio**: tu próximo viaje, «Tus viajes» con foto, tareas solo si hay y una línea de gastos.
- **Qué ver en cada destino**: lugares de interés de Wikivoyage (CC BY-SA; en ciudades grandes, de sus barrios). Un toque y pasan a las Ideas del itinerario con su ubicación; la lista queda guardada para usarla sin conexión.
- **Tu mundo coloreado**: en el Mundo ATLAS, el territorio de los países visitados se pinta en rosa y ves tu progreso («N de 195 países»).
- **Sellos en el Pasaporte**: un sello dibujado por país, con año de entrada y número de visitas.
- **Historia del viaje**: imagen 1080×1920 con foto a sangre, título, ruta, banderas y cifras, lista para Instagram o WhatsApp.

## 6e. Sensación de app nativa en el iPhone

- Sin zoom: ni pellizcando ni con doble toque, y el iPhone no amplía al escribir (todos los campos tienen al menos 16 px). Los mapas y el Mundo 3D sí se amplían con sus propios gestos.
- Sin barra de desplazamiento ni rebote: la página no se mueve; se desplaza el contenido dentro de la app, como en una app nativa.
- Sin menús de copiar al mantener pulsada la interfaz ni vistas previas de fotos o enlaces (el texto que escribes sí se puede seleccionar).
- Se adapta a cada iPhone: del SE de 4" (320 px) al 16 Pro Max (440 px), con el notch o la Dynamic Island y la barra inferior respetados.

## 6d. Compartir, portadas y divisas

- **Compartir itinerario** (icono de compartir en cada viaje): genera una página autónoma (foto, tipografía y estilos dentro del archivo) con portada, días, horas y direcciones enlazadas a Apple Maps. Se envía por WhatsApp, Mail o AirDrop y se abre en cualquier móvil u ordenador sin ATLAS; «Guardar PDF» abre la hoja de impresión del iPhone. Los localizadores de reserva y las notas solo se incluyen si activas el interruptor.
- **Elegir portada**: en el formulario del viaje, «Elegir foto» muestra la foto del país incluida en la app (sin conexión) y, con conexión, las fotos del artículo de Wikipedia de cada destino. La elegida se guarda en el dispositivo con su autor y licencia.
- **Divisas** (Inicio durante un viaje): conversor con la moneda local detectada por el país, tabla de importes típicos y el último tipo guardado cuando no hay red (Frankfurter, tipos de referencia).
- **Fotos**: los 195 países tienen ya su foto real (Wikimedia Commons, con autor y licencia).

## 6c. Mundo ATLAS (Explorar)

Mini-mundo 3D (Three.js) con **un monumento por cada uno de los 195 países** (los 193 miembros de la ONU más el Vaticano y Palestina). Los continentes salen de la latitud y longitud reales de cada monumento, separando automáticamente los que quedarían pegados (Europa, el Caribe). 18 monumentos están modelados a mano y el resto se construye con unos 90 modelos «tipo» low-poly (mezquitas, catedrales, castillos, pagodas, volcanes, cascadas, fiordos, atolones, sabanas…) con retoques por país. Islas de hexágonos con mini-ciudades, desiertos, nieve en el norte, palmeras en el trópico, mar animado, barcos, aviones y nubes; día y noche (luces encendidas). Un dedo mueve, dos dedos acercan y giran; las etiquetas se reparten solas para no amontonarse. Con el buscador (arriba a la derecha) encuentras cualquier país o monumento, o pulsas «Sorpréndeme». Al tocar un monumento la cámara vuela hasta él y se abre su ficha: foto real, historia breve, plato típico, curiosidad, cómo saludar, mejor época y «Planear un viaje». Para que vaya fluido en el iPhone, las piezas de los 195 monumentos se fusionan por material (pocas decenas de llamadas de dibujo) y la sombra sigue a la cámara.

- Las fotos se descargaron **una vez** de Wikimedia Commons con autor y licencia (`public/world/credits.json`, script `scripts/fetch-landmark-photos.py`); no se generan en el momento. Se guardan en el móvil al verlas para usarlas sin conexión.
- Los países de tus viajes vividos aparecen con una marca dorada.

## 7. Limitaciones reales

- **Sin conexión se ve igual**: la app, la tipografía y la foto de bienvenida van en la instalación. Con conexión, ATLAS guarda una vez y en segundo plano las 183 fotos de monumentos (unos 18 MB, desde su propio servidor; primero las de tus viajes), así las portadas, las fichas del Mundo ATLAS y Explorar se ven igual sin red (estado en Perfil › Almacenamiento). **Mapas**: cada zona que abres con conexión queda guardada (hasta 3.000 teselas, 60 días) y sin conexión se ve el mismo mapa a color; las zonas que nunca abriste no se pueden ver sin red (OpenFreeMap permite descargas para uso sin conexión de como mucho 3.000 teselas o 50 MB, y ATLAS no descarga zonas por su cuenta). Si no hay nada guardado, se muestra el plano local con tus lugares. Lo que necesita internet de verdad: buscar direcciones nuevas, el tiempo actualizado y los tipos de cambio del día (se usa el último guardado).
- **Rutas**: ATLAS no calcula rutas. El «recorrido del día» une las paradas en línea recta. Para navegar, usa los botones de Apple Maps o Google Maps.
- **Búsqueda de lugares**: depende de Nominatim, gratuito con condiciones: máximo una petición por segundo, sin autocompletado y servicio sin garantías. Solo funciona con conexión.
- **Fotos de Wikipedia**: no todos los destinos tienen imagen, y su licencia depende de cada archivo. Se guarda el crédito y el enlace a la página.
- **PDF en iPhone**: el visor integrado de Safari a veces solo muestra la primera página. Usa «Compartir» para abrirlo en el visor del sistema.
- **Sincronización**: no es en tiempo real; solo se ejecuta con la app abierta. Los permisos de viajeros son informativos: cualquiera con la clave del espacio accede a los viajes compartidos en él. No hay cifrado de extremo a extremo, así que usa HTTPS y tu propio servidor.
- **Espacio**: depende del navegador. Safari en iPhone suele permitir varios GB a las apps instaladas, pero no hay una cifra garantizada. El uso real aparece en Perfil.
- **Tipos de cambio**: se rellenan solos con tipos de referencia de bancos centrales (no los de tu banco o tarjeta); siempre puedes cambiarlos.
- **Tiempo**: la previsión solo existe hasta 16 días vista; antes, la app lo indica.
- **Mundo ATLAS**: necesita WebGL (todos los iPhone actuales lo tienen). Los monumentos son ilustraciones 3D estilizadas, no réplicas exactas (los de modelo «tipo» se parecen al original en lo esencial). Las fichas con situación delicada recomiendan consultar las recomendaciones oficiales de viaje; las fotos de un monumento solo están sin conexión si abriste antes su ficha con conexión.
- **Idiomas**: la interfaz está en español. La estructura `src/i18n/` está preparada, pero de momento solo la navegación, las acciones comunes, los estados y las pestañas pasan por el diccionario; el resto de textos están en los componentes y habría que extraerlos para traducir la app.
- **Probado**: en Chromium emulando iPhone 13 mini e iPhone SE, incluidos el modo avión, la persistencia y la sincronización. **No se ha probado en un iPhone físico con Safari**: conviene hacer una prueba de instalación real antes de viajar.

## 8. Servicios externos y costes

| Servicio | Para qué | Coste | Condiciones |
|---|---|---|---|
| OpenFreeMap (mapas vectoriales de OpenStreetMap) | Mapa base con MapLibre, solo con conexión | Gratis | Sin clave ni registro; atribución visible; sin descarga masiva |
| Nominatim (OSM) | Buscar lugares, al pulsar Buscar | Gratis | Máx. 1 petición/s, sin autocompletado, atribución |
| Open-Meteo | Tiempo (16 días) y ubicar destinos | Gratis (uso no comercial) | Máx. 10.000 llamadas/día; CC BY 4.0; se guarda para verlo sin conexión |
| Frankfurter | Tipos de cambio de referencia | Gratis | Sin clave; datos de bancos centrales; último tipo guardado para usarlo sin conexión |
| Wikimedia Commons | Fotos de los monumentos (descargadas una vez con `scripts/fetch-landmark-photos.py`, incluidas en la app) | Gratis | Licencias CC/dominio público; autor y licencia en cada ficha |
| Wikipedia REST API | Foto de portada opcional | Gratis | Sin clave; licencia de cada imagen en Wikimedia |
| Apple Maps / Google Maps | Enlaces de navegación externa | Gratis | Abre la app de mapas del dispositivo |
| GitHub Pages / Cloudflare Pages | Alojar la web | Gratis | Ver límites en la sección 2 |
| Servidor de sincronización propio | Opcional | Gratis en tu equipo | Tú lo mantienes |

No hay APIs de pago, claves, analítica, anuncios ni suscripciones. Si no configuras nada, la app funciona entera en local.

## 9. Estructura del proyecto

```
atlas/
├─ index.html                 Metadatos iOS, iconos y splash screens
├─ vite.config.ts             Vite + PWA (Service Worker con Workbox)
├─ public/icons/              Icono SVG, PNG generados y splash de iOS
├─ src/
│  ├─ main.tsx                Arranque: tema, datos iniciales y sincronización
│  ├─ app/                    Armazón: rutas, barras, tema, estado de red
│  ├─ styles/app.css          Sistema visual (tokens claro/oscuro y componentes)
│  ├─ i18n/                   Diccionarios (es)
│  ├─ lib/                    Dinero en céntimos, fechas, identificadores
│  ├─ domain/                 Tipos, estados, repartos y saldos, plantillas
│  ├─ data/                   Dexie (IndexedDB), repositorio, consultas, copias
│  ├─ sync/                   Motor de sincronización y transporte HTTP
│  ├─ maps/                   Proveedor de mapas, Leaflet, plano offline, búsqueda
│  ├─ files/                  Archivos locales, compresión de fotos
│  ├─ ui/                     Componentes reutilizables (hojas, gráficos, controles)
│  └─ features/               Pantallas: home, trips, trip/*, places, explore, expenses, profile
├─ server/sync-server.mjs     Servidor de sincronización opcional (sin dependencias)
├─ tests/unit/                Vitest
├─ tests/e2e/run.mjs          Playwright: 25 escenarios en iPhone emulado
├─ docs/ARQUITECTURA.md       Decisiones técnicas
└─ .github/workflows/         Despliegue gratuito en GitHub Pages
```

Licencia MIT.
