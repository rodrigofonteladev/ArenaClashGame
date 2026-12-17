import { ArenaMatchSession } from '@arena/application';
import type { CharacterSpecies } from '@arena/domain';
import { computePracticeBotInput } from './ai/LocalPracticeBotController';
import { WebAudioRetroSfx } from './audio/WebAudioRetroSfx';
import { BrowserKeyboardInputMapper } from './input/BrowserKeyboardInputMapper';
import { loadArenaMaps } from './maps/loadArenaMaps';
import type { WelcomeInfo } from './net/NetClient';
import { NetClient } from './net/NetClient';
import { PixiArenaRenderer } from './renderer/PixiArenaRenderer';
import type { GameMode } from './ui/ArenaHud';
import { createArenaHud } from './ui/ArenaHud';
import { byId } from './ui/byId';
import { mountCharacterDialog } from './ui/CharacterDialog';
import { mountKeyBindingsDialog } from './ui/KeyBindingsDialog';
import { mountOnlineLobby } from './ui/OnlineLobby';
import { loadCharacterPrefs } from './ui/playerPreferences';

async function bootstrap(): Promise<void> {
  const mount = byId('pixi-container');
  const netStatusEl = byId('net-status');

  const btnOpenLobby = byId<HTMLButtonElement>('btn-open-lobby');
  const btnCopyLink = byId<HTMLButtonElement>('btn-copy-link');
  const btnLeave = byId<HTMLButtonElement>('btn-leave');
  const btnP2Mode = byId<HTMLButtonElement>('btn-p2-mode');
  const btnModeCap = byId<HTMLButtonElement>('btn-mode-4p');
  const btnAddBot = byId<HTMLButtonElement>('btn-add-bot');
  const btnNextMap = byId<HTMLButtonElement>('btn-next-map');
  const btnSfx = byId<HTMLButtonElement>('btn-sfx');

  const modalLobby = byId('modal-lobby');
  const modalChar = byId('modal-character');
  const modalKeys = byId('modal-keys');

  const arenaMaps = await loadArenaMaps();
  const renderer = new PixiArenaRenderer();
  await renderer.init(mount);
  const sfx = new WebAudioRetroSfx();
  const keyboard = new BrowserKeyboardInputMapper(window);
  const net = new NetClient();

  const charPrefs = loadCharacterPrefs();
  const updateHud = createArenaHud();

  let mode: GameMode = 'lobby';
  let maxPlayersCap = 4;
  let p2IsBot = true;

  function resolveBotSpecies(slotIndex: number): CharacterSpecies {
    if (charPrefs.botRoster === 'outlaw_duck') return 'outlaw_duck';
    if (charPrefs.botRoster === 'chameleon') return 'chameleon';
    return slotIndex % 2 === 0 ? 'outlaw_duck' : 'chameleon';
  }

  function wireSessionEvents(s: ArenaMatchSession): void {
    s.eventBus.subscribe((ev) => {
      renderer.onDomainEvent(ev);
      sfx.onDomainEvent(ev);
    });
  }

  /** Local simulation: P1 (+ bots). Also used as the animated background of the lobby. */
  function createLocalSession(maxPlayers: number, playerName = ''): ArenaMatchSession {
    const s = new ArenaMatchSession({ maps: arenaMaps, config: { maxPlayers } });
    wireSessionEvents(s);
    s.addFighter('p1', playerName, charPrefs.p1Species, charPrefs.p1PaletteIndex);
    for (let slot = 1; slot < 4; slot++) {
      const sp = resolveBotSpecies(slot);
      s.addFighter(`p${slot + 1}`, '', sp, slot);
    }
    s.startRound(1);
    return s;
  }

  /** Online replica: never stepped, only receives server snapshots for rendering. */
  function createReplicaSession(maxPlayers: number): ArenaMatchSession {
    const s = new ArenaMatchSession({ maps: arenaMaps, config: { maxPlayers } });
    wireSessionEvents(s);
    return s;
  }

  let session = createLocalSession(maxPlayersCap);

  // ---------- Mode / UI state ----------
  function setHidden(el: HTMLElement, hidden: boolean): void {
    el.classList.toggle('hidden', hidden);
  }

  function refreshModeUi(): void {
    const online = mode === 'online';
    for (const el of [btnP2Mode, btnModeCap, btnAddBot, btnNextMap, btnOpenLobby]) {
      setHidden(el, online);
    }
    for (const el of [netStatusEl, btnCopyLink, btnLeave]) {
      setHidden(el, !online);
    }
  }

  function syncGameplayKeyboardLock(): void {
    const anyModalOpen =
      modalChar.classList.contains('open') ||
      modalKeys.classList.contains('open') ||
      modalLobby.classList.contains('open');
    keyboard.setEnabled(!anyModalOpen);
  }

  function enterLobby(): void {
    mode = 'lobby';
    session = createLocalSession(4);
    modalChar.classList.remove('open');
    modalKeys.classList.remove('open');
    modalLobby.classList.add('open');
    refreshModeUi();
    syncGameplayKeyboardLock();
  }

  function startLocalPractice(name: string): void {
    mode = 'local';
    session = createLocalSession(maxPlayersCap, name);
    modalLobby.classList.remove('open');
    refreshModeUi();
    syncGameplayKeyboardLock();
  }

  function startOnline(info: WelcomeInfo): void {
    mode = 'online';
    session = createReplicaSession(info.maxPlayers);
    net.onEvents = (events) => {
      for (const ev of events) {
        session.eventBus.publish(ev);
      }
    };
    net.onClosed = (reason) => {
      if (mode === 'online') {
        enterLobby();
        lobby.setLobbyError(reason);
      }
    };
    history.replaceState(null, '', `?room=${info.room}`);
    modalLobby.classList.remove('open');
    refreshModeUi();
    syncGameplayKeyboardLock();
  }

  function leaveOnline(): void {
    net.disconnect();
    history.replaceState(null, '', location.pathname);
    enterLobby();
  }

  function applyCharacterAppearance(): void {
    if (mode === 'online') {
      net.sendLook(charPrefs.p1Species, charPrefs.p1PaletteIndex);
    } else {
      const fighters = session.getFighters();
      const p1 = fighters[0];
      if (p1) {
        session.setFighterAppearance(p1.id, charPrefs.p1Species, charPrefs.p1PaletteIndex);
      }
      for (let i = 1; i < fighters.length; i++) {
        const f = fighters[i]!;
        const sp = resolveBotSpecies(f.slotIndex);
        session.setFighterAppearance(f.id, sp, f.slotIndex);
      }
    }
  }

  const lobby = mountOnlineLobby(net, charPrefs, {
    enterLobby,
    startLocalPractice,
    startOnline,
    leaveOnline,
  });
  const keys = mountKeyBindingsDialog(syncGameplayKeyboardLock, () =>
    modalChar.classList.remove('open'),
  );
  mountCharacterDialog(charPrefs, applyCharacterAppearance, syncGameplayKeyboardLock, () =>
    modalKeys.classList.remove('open'),
  );

  // ---------- Local-only HUD buttons ----------
  btnP2Mode.addEventListener('click', () => {
    p2IsBot = !p2IsBot;
    btnP2Mode.textContent = p2IsBot ? 'P2: Bot IA' : 'P2: Teclado';
    btnP2Mode.blur();
  });

  btnModeCap.addEventListener('click', () => {
    maxPlayersCap = maxPlayersCap === 4 ? 8 : 4;
    btnModeCap.textContent = `Sala: ${maxPlayersCap} Slots`;
    session = createLocalSession(maxPlayersCap, session.getFighters()[0]?.displayName);
    btnModeCap.blur();
  });

  btnAddBot.addEventListener('click', () => {
    const slot = session.getFighters().length;
    if (slot < session.config.maxPlayers) {
      const sp = resolveBotSpecies(slot);
      session.addFighter(`p${slot + 1}`, '', sp, slot);
    }
    btnAddBot.blur();
  });

  btnNextMap.addEventListener('click', () => {
    session.startRound(session.roundNumber + 1, true);
    btnNextMap.blur();
  });

  btnSfx.addEventListener('click', () => {
    const muted = sfx.toggleMute();
    btnSfx.textContent = muted ? '🔇 Mudo' : '🔊 SFX';
    btnSfx.blur();
  });

  refreshModeUi();
  syncGameplayKeyboardLock();
  lobby.joinInvitation();

  // ---------- Main loop ----------
  let lastTimeMs = performance.now();
  let accumulatorSec = 0;

  function frameLoop(nowMs: number): void {
    const elapsedSec = Math.min((nowMs - lastTimeMs) / 1000, 0.1);
    lastTimeMs = nowMs;
    accumulatorSec += elapsedSec;

    const fixedDt = session.config.fixedDeltaSeconds;

    if (mode === 'online') {
      // Send one input frame per 60 Hz step; the server owns the simulation.
      while (accumulatorSec >= fixedDt) {
        net.sendInput(keyboard.sampleProfile(keys.p1));
        keyboard.endTickFrame();
        accumulatorSec -= fixedDt;
      }
      const snapshot = net.sample(nowMs);
      if (snapshot) {
        session.applySnapshot(snapshot);
      }
    } else {
      while (accumulatorSec >= fixedDt) {
        const allFighters = session.getFighters();
        const p1 = allFighters[0];
        if (p1) {
          session.setPlayerInput(
            p1.id,
            mode === 'lobby'
              ? computePracticeBotInput(session, p1)
              : keyboard.sampleProfile(keys.p1),
          );
        }

        const p2 = allFighters[1];
        if (p2) {
          if (p2IsBot || mode === 'lobby') {
            session.setPlayerInput(p2.id, computePracticeBotInput(session, p2));
          } else {
            session.setPlayerInput(p2.id, keyboard.sampleProfile(keys.p2));
          }
        }

        for (let i = 2; i < allFighters.length; i++) {
          const bot = allFighters[i]!;
          session.setPlayerInput(bot.id, computePracticeBotInput(session, bot));
        }

        session.stepTick();
        keyboard.endTickFrame();
        accumulatorSec -= fixedDt;
      }
    }

    renderer.render(
      session.currentMap,
      session.getFighters(),
      session.getItems(),
      session.getCrates(),
      session.getMysteryBlocks(),
      session.getDoors(),
      session.getSpecialChests(),
      session.getProjectiles(),
      elapsedSec,
    );
    updateHud(session, mode, net);
    requestAnimationFrame(frameLoop);
  }

  requestAnimationFrame(frameLoop);
}

void bootstrap();
