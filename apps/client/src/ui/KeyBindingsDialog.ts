import type { BindableAction } from '../input/BrowserKeyboardInputMapper';
import {
  BINDABLE_ACTIONS_ORDER,
  cloneProfile,
  DEFAULT_PLAYER_1_KEYS,
  DEFAULT_PLAYER_2_KEYS,
  formatKeyCode,
  loadSavedKeyBindings,
  mouseButtonToCode,
  saveKeyBindings,
} from '../input/BrowserKeyboardInputMapper';
import { byId } from './byId';

export function mountKeyBindingsDialog(
  onDialogsChanged: () => void,
  closeCharacterDialog: () => void,
) {
  const btnOpenKeys = byId<HTMLButtonElement>('btn-open-keys');
  const modalKeys = byId('modal-keys');
  const btnCloseKeys = byId<HTMLButtonElement>('btn-close-keys');
  const tabKeysP1 = byId<HTMLButtonElement>('tab-keys-p1');
  const tabKeysP2 = byId<HTMLButtonElement>('tab-keys-p2');
  const keybindListEl = byId('keybind-list');
  const btnResetKeys = byId<HTMLButtonElement>('btn-reset-keys');

  const profiles = loadSavedKeyBindings();
  let p1Keys = profiles.p1;
  let p2Keys = profiles.p2;

  let editingPlayer: 1 | 2 = 1;
  let listeningAction: BindableAction | null = null;
  let listeningArmedAtMs = 0;
  let suppressMenuClickUntilMs = 0;

  function renderKeybindRows(): void {
    tabKeysP1.classList.toggle('active', editingPlayer === 1);
    tabKeysP2.classList.toggle('active', editingPlayer === 2);
    const activeProfile = editingPlayer === 1 ? p1Keys : p2Keys;

    keybindListEl.innerHTML = BINDABLE_ACTIONS_ORDER.map(({ action, label }) => {
      const isListening = listeningAction === action;
      const codes = activeProfile[action];
      const text = isListening
        ? 'Tecla o Clic Mouse...'
        : codes.map((c) => formatKeyCode(c)).join(' / ');
      return `<div class="keybind-row">
        <span class="keybind-label">${label}</span>
        <button class="keybind-btn ${isListening ? 'listening' : ''}" data-action="${action}">${text}</button>
      </div>`;
    }).join('');

    keybindListEl.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        if (performance.now() < suppressMenuClickUntilMs) {
          ev.preventDefault();
          return;
        }
        listeningAction = btn.dataset.action as BindableAction;
        listeningArmedAtMs = performance.now();
        renderKeybindRows();
      });
    });
  }

  window.addEventListener('keydown', (ev) => {
    if (listeningAction) {
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.code !== 'Escape') {
        const targetProfile = editingPlayer === 1 ? p1Keys : p2Keys;
        targetProfile[listeningAction] = [ev.code];
        saveKeyBindings(p1Keys, p2Keys);
      }
      listeningAction = null;
      renderKeybindRows();
      return;
    }

    if (ev.code === 'Escape') {
      closeCharacterDialog();
      modalKeys.classList.remove('open');
      onDialogsChanged();
    }
  });

  window.addEventListener(
    'mousedown',
    (ev) => {
      if (!listeningAction) {
        return;
      }
      if (performance.now() - listeningArmedAtMs < 45) {
        return;
      }
      if ((ev.target as Element | null)?.closest('#btn-close-keys')) {
        listeningAction = null;
        return;
      }
      ev.preventDefault();
      ev.stopPropagation();
      const targetProfile = editingPlayer === 1 ? p1Keys : p2Keys;
      targetProfile[listeningAction] = [mouseButtonToCode(ev.button)];
      saveKeyBindings(p1Keys, p2Keys);
      listeningAction = null;
      suppressMenuClickUntilMs = performance.now() + 180;
      renderKeybindRows();
    },
    true,
  );

  window.addEventListener(
    'contextmenu',
    (ev) => {
      if (listeningAction || performance.now() < suppressMenuClickUntilMs) {
        ev.preventDefault();
      }
    },
    true,
  );

  btnOpenKeys.addEventListener('click', () => {
    closeCharacterDialog();
    listeningAction = null;
    renderKeybindRows();
    modalKeys.classList.add('open');
    onDialogsChanged();
    btnOpenKeys.blur();
  });

  btnCloseKeys.addEventListener('click', () => {
    listeningAction = null;
    modalKeys.classList.remove('open');
    onDialogsChanged();
  });

  modalKeys.addEventListener('click', (ev) => {
    if (ev.target === modalKeys) {
      listeningAction = null;
      modalKeys.classList.remove('open');
      onDialogsChanged();
    }
  });

  tabKeysP1.addEventListener('click', () => {
    editingPlayer = 1;
    listeningAction = null;
    renderKeybindRows();
  });

  tabKeysP2.addEventListener('click', () => {
    editingPlayer = 2;
    listeningAction = null;
    renderKeybindRows();
  });

  btnResetKeys.addEventListener('click', () => {
    p1Keys = cloneProfile(DEFAULT_PLAYER_1_KEYS);
    p2Keys = cloneProfile(DEFAULT_PLAYER_2_KEYS);
    listeningAction = null;
    saveKeyBindings(p1Keys, p2Keys);
    renderKeybindRows();
  });

  return {
    get p1() {
      return p1Keys;
    },
    get p2() {
      return p2Keys;
    },
  };
}
