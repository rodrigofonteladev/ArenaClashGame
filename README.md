# Arena Clash — Shooter 2D Multijugador Online (Clean Architecture)

Shooter 2D multijugador estilo Arena Todos contra Todos (*Free-For-All*) jugable directamente en cualquier navegador web sin instalación, diseñado bajo **Clean Architecture** y con arte Pixel Art 100 % original generado mediante **PixelLab MCP**.

**[Juega Arena Clash en tu navegador](https://arenaclashgame.onrender.com)** · Disponible en Render.

## Arquitectura Limpia (Monorepo)

- **`packages/domain` (`@arena/domain`)**: Entidades puras, físicas deterministas a 60 Hz (`Fighter`, `Projectile`, `WeaponCrate`, `MysteryBlock`, `ArenaMap`) y eventos de dominio, con **0 dependencias externas**.
- **`packages/application` (`@arena/application`)**: Casos de uso de partida por rondas (`ArenaMatchSession`), snapshots compactos de red (`ArenaSnapshot`) y puertos.
- **`packages/adapters` (`@arena/adapters`)**: Códec binario de inputs de 6 bytes (`InputBitmaskCodec`), protocolo tipado cliente-servidor (`Protocol`), interpolación de snapshots a 60 FPS (`SnapshotInterpolation`) y cargador de mapas JSON.
- **`apps/client` (`@arena/client`)**: Renderizador 2D con PixiJS v8, audio retro WebAudio, lobby online con enlaces `?room=ABCD`, personalización de teclado/mouse y selector de personaje.
- **`apps/server` (`@arena/server`)**: Servidor autoritativo Node.js + WebSockets (`ws`) con simulación a 60 Hz por sala, broadcast de snapshots a 30 Hz, códigos de sala de 4 caracteres, endpoint `/health` y servidor HTTP estático integrado.

### Dónde hacer cambios

| Si quieres modificar… | Empieza aquí |
| --- | --- |
| Movimiento, salto y colisiones | [`FighterMovement.ts`](packages/application/src/use-cases/match/FighterMovement.ts) decide el movimiento a partir de los controles; [`FighterCollision.ts`](packages/application/src/use-cases/match/FighterCollision.ts) resuelve el contacto con la arena. |
| Armas, combate e inventario | [`Weapon.ts`](packages/domain/src/entities/Weapon.ts) define las armas; [`FighterCombat.ts`](packages/application/src/use-cases/match/FighterCombat.ts) ejecuta ataques y [`FighterInventory.ts`](packages/application/src/use-cases/match/FighterInventory.ts) gestiona los objetos y luchadores cargados. |
| Rondas o rotación de mapas | [`ArenaRounds.ts`](packages/application/src/use-cases/match/ArenaRounds.ts) controla las rondas. Para añadir una arena, pon el JSON en [`apps/client/public/maps`](apps/client/public/maps) y añádelo al [catálogo compartido](packages/adapters/src/map-loader/officialArenaMaps.ts). |
| Qué se replica en una partida online | [`ArenaSnapshotState.ts`](packages/application/src/use-cases/match/ArenaSnapshotState.ts) traduce el estado de la simulación a snapshots y los aplica en la réplica; [`Protocol.ts`](packages/adapters/src/network-codec/Protocol.ts) define los mensajes. |
| Arte, efectos o interfaz | [`apps/client/src/renderer`](apps/client/src/renderer) contiene las vistas Pixi separadas por tipo de entidad; [`apps/client/src/ui`](apps/client/src/ui) contiene el lobby, los selectores, el marcador y los estilos. |

[`ArenaMatchSession`](packages/application/src/use-cases/ArenaMatchSession.ts) es el punto de entrada de la simulación: coordina el orden del tick y mantiene el acceso al estado. El modo local y el servidor usan la misma sesión; el cliente online aplica las actualizaciones del servidor a una réplica para dibujarla. Coloca las reglas nuevas en `domain` o `application` según corresponda, de modo que funcionen en ambos modos de juego.

## Personajes Jugables (`🎭 Personaje`)

- **Pato Forajido**: Pato blanco con sombrero de ala ancha, morral cruzado y grito **`¡CUAC!`**.
- **Camaleón Táctico**: Mercenario ágil con chaleco táctico, cola enroscada y grito **`¡KRRK!`**.
- Selector en vivo de especie y 8 paletas de color (replicado en tiempo real al resto de la sala online).

## Arenas Oficiales (Rotación de 5 Mapas)

1. **Bosque Escalonado** (`apps/client/public/maps/forest-ruins-00.json`): Islas flotantes de piedra y pasto con árboles altos y ramas trepables.
2. **Vigas Carmesí** (`apps/client/public/maps/crimson-girders-01.json`): Estructura vertical de vigas de acero rojo, franjas de peligro y columnas de *wall-slide*.
3. **Dojo Multinivel** (`apps/client/public/maps/wooden-dojo-02.json`): Edificio simétrico de varios pisos con vigas lacadas en rojo y pilares de madera.
4. **Bóveda Carmesí** (`apps/client/public/maps/crimson-vault-03.json`): Bóveda industrial simétrica con **puertas automáticas** que bloquean disparos cuando están cerradas y un santuario central con **Cofre Especial**.
5. **Fortaleza Dojo** (`apps/client/public/maps/dojo-fortress-04.json`): Mansión dojo de 4 plantas con patio arbolado, árbol trepable exterior, **puertas automáticas** entre salas y cámara del tesoro con **Cofre Especial**.

## Mecánicas Destacadas y Controles (`⌨️ Controles`)

- **Teclado y Mouse personalizables**: Reasigna cualquier acción a teclas o botones del Mouse (`Clic Izquierdo`, `Clic Derecho`, `Rueda` y `Botones Laterales 4/5`).
- **Cofre Especial y Arsenal de Alto Poder**: Otorga el **Lanzagranadas**, la **Mochila Cohete (`JETPACK`)** con humo de vuelo al mantener Salto en el aire, o el **Revólver de Rebote (`REBOTE ★`)** cuyas balas rebotan en paredes y puertas cerradas durante varios segundos antes de desaparecer. (También pueden aparecer con menor probabilidad en cajas/spawns normales, siendo el revólver de rebote ultra raro).
- **Armaduras Balanceadas (`PECHERA` vs `CASCO`)**: Para resistir impactos de bala es indispensable llevar una **Pechera (`🛡️`)**; el **Casco (`🪖`)** protege contra explosiones y cadáveres lanzados, pero no detiene balas.
- **Puertas Automáticas**: Se abren automáticamente al pasar un jugador y se cierran detrás de él, bloqueando balas normales y haciendo rebotar proyectiles mientras están cerradas.
- **Cargar y Lanzar Rivales o Cadáveres**: Además de secuestrar rivales atrapados con el **Lanzarredes (`REDES`)**, puedes recoger **cuerpos de jugadores muertos** (`E`) y lanzarlos contra otros jugadores vivos para causarles daño letal.
- **Animación de Golpe por Especie (`F` desarmado / `V`)**: El **Camaleón Táctico** golpea extendiendo su brazo escamoso y el **Pato Forajido** con su ala emplumada para romper cajas de madera o abrir cofres especiales.

## Cómo Jugar en Local y Multijugador Online

### Opción A — Desarrollo (2 terminales con recarga en caliente)

```bash
npm install
# Terminal 1: Servidor autoritativo WebSocket en ws://localhost:8080/ws
npm run dev:server
# Terminal 2: Cliente Vite en http://localhost:5173 (con proxy /ws -> :8080)
npm run dev
```

### Opción B — Servidor Online Unificado en 1 solo puerto (igual a producción)

```bash
npm run play:online
```

Abre `http://localhost:8080` en dos o más pestañas/navegadores, pulsa **🌐 Crear sala online** y usa **🔗 Copiar enlace** (`?room=ABCD`) para que tus amigos entren directamente sin instalar nada.

## Verificación y Pruebas

```bash
npm test          # Ejecuta las pruebas de dominio, combate, snapshots y WebSockets reales
npm run typecheck # Verifica TypeScript en los 5 paquetes del monorepo
npm run build     # Compila el cliente web optimizado en apps/client/dist
```

## Despliegue en Servidor / Nube (Docker)

El contenedor compila el cliente web y levanta `@arena/server` sirviendo **tanto el juego en navegador como el WebSocket `/ws` en el mismo puerto** (compatible directamente con Railway, Render, Fly.io o cualquier VPS con HTTPS/WSS automático):

```bash
docker build -t arena-clash .
docker run -p 8080:8080 -e PORT=8080 -e MAX_PLAYERS=4 arena-clash
```

> Para configurar salas de hasta 8 jugadores, usa `MAX_PLAYERS=8`.
