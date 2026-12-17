import { sanitizePlayerName } from '@arena/adapters';
import type { NetClient, WelcomeInfo } from '../net/NetClient';
import { byId } from './byId';
import type { SavedCharacterPrefs } from './playerPreferences';
import { loadPlayerName, savePlayerName } from './playerPreferences';

interface LobbyActions {
  enterLobby(): void;
  startLocalPractice(name: string): void;
  startOnline(info: WelcomeInfo): void;
  leaveOnline(): void;
}

export function mountOnlineLobby(
  net: NetClient,
  charPrefs: SavedCharacterPrefs,
  actions: LobbyActions,
) {
  const btnOpenLobby = byId<HTMLButtonElement>('btn-open-lobby');
  const btnCopyLink = byId<HTMLButtonElement>('btn-copy-link');
  const btnLeave = byId<HTMLButtonElement>('btn-leave');
  const lobbyName = byId<HTMLInputElement>('lobby-name');
  const lobbyCode = byId<HTMLInputElement>('lobby-code');
  const lobbyError = byId('lobby-error');
  const btnLobbyCreate = byId<HTMLButtonElement>('btn-lobby-create');
  const btnLobbyLocal = byId<HTMLButtonElement>('btn-lobby-local');
  const btnLobbyJoin = byId<HTMLButtonElement>('btn-lobby-join');
  lobbyName.value = loadPlayerName();

  function setLobbyError(message: string): void {
    lobbyError.textContent = message;
  }

  function setLobbyBusy(busy: boolean): void {
    for (const b of [btnLobbyCreate, btnLobbyJoin, btnLobbyLocal]) {
      b.disabled = busy;
    }
  }

  async function connectOnline(action: 'create' | 'join', code = ''): Promise<void> {
    const name = lobbyName.value.trim();
    savePlayerName(name);
    setLobbyError('');
    setLobbyBusy(true);
    try {
      if (!net.isConnected) {
        await net.connect();
      }
      const info =
        action === 'create'
          ? await net.createRoom(name, charPrefs.p1Species, charPrefs.p1PaletteIndex)
          : await net.joinRoom(code, name, charPrefs.p1Species, charPrefs.p1PaletteIndex);
      actions.startOnline(info);
    } catch (err) {
      net.disconnect();
      setLobbyError((err as Error).message);
    } finally {
      setLobbyBusy(false);
    }
  }

  btnLobbyLocal.addEventListener('click', () => {
    const name = sanitizePlayerName(lobbyName.value);
    savePlayerName(name);
    actions.startLocalPractice(name);
  });
  btnLobbyCreate.addEventListener('click', () => void connectOnline('create'));
  btnLobbyJoin.addEventListener('click', () => {
    const code = lobbyCode.value.trim().toUpperCase();
    if (code.length !== 4) {
      setLobbyError('El código de sala tiene 4 caracteres.');
      return;
    }
    void connectOnline('join', code);
  });
  lobbyCode.addEventListener('input', () => {
    lobbyCode.value = lobbyCode.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  });
  lobbyCode.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      btnLobbyJoin.click();
    }
  });
  btnOpenLobby.addEventListener('click', () => {
    actions.enterLobby();
    btnOpenLobby.blur();
  });
  btnLeave.addEventListener('click', () => {
    actions.leaveOnline();
    btnLeave.blur();
  });
  btnCopyLink.addEventListener('click', () => {
    const code = net.info?.room;
    if (!code) return;
    const link = `${location.origin}${location.pathname}?room=${code}`;
    void navigator.clipboard.writeText(link).then(() => {
      btnCopyLink.textContent = '✅ ¡Copiado!';
      setTimeout(() => {
        btnCopyLink.textContent = '🔗 Copiar enlace';
      }, 1500);
    });
    btnCopyLink.blur();
  });

  function joinInvitation(): void {
    const roomParam = new URLSearchParams(location.search).get('room');
    if (roomParam) {
      lobbyCode.value = roomParam
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 4);
      if (lobbyCode.value.length === 4) {
        void connectOnline('join', lobbyCode.value);
      }
    }
  }

  return { setLobbyError, joinInvitation };
}
