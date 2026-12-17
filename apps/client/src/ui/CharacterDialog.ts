import type { CharacterSpecies } from '@arena/domain';
import { CHAMELEON_PALETTES } from '@arena/domain';
import { byId } from './byId';
import type { BotRosterMode, SavedCharacterPrefs } from './playerPreferences';
import { saveCharacterPrefs } from './playerPreferences';

export function mountCharacterDialog(
  charPrefs: SavedCharacterPrefs,
  onAppearanceChanged: () => void,
  onDialogsChanged: () => void,
  closeKeyBindingsDialog: () => void,
): void {
  const btnOpenChar = byId<HTMLButtonElement>('btn-open-char');
  const modalChar = byId('modal-character');
  const btnCloseChar = byId<HTMLButtonElement>('btn-close-char');
  const palettePickerEl = byId('palette-picker');

  function applyCharacterPrefsLive(): void {
    saveCharacterPrefs(charPrefs);
    onAppearanceChanged();
    renderCharacterModalState();
  }

  function renderCharacterModalState(): void {
    document.querySelectorAll<HTMLElement>('.char-card[data-species]').forEach((card) => {
      card.classList.toggle('selected', card.dataset.species === charPrefs.p1Species);
    });

    palettePickerEl.innerHTML = CHAMELEON_PALETTES.map((pal) => {
      const swatchColor =
        charPrefs.p1Species === 'outlaw_duck' && pal.slotIndex === 0 ? '#f8fafc' : pal.cssColor;
      const label =
        pal.slotIndex === 0
          ? charPrefs.p1Species === 'outlaw_duck'
            ? 'Blanco Clásico'
            : 'Verde Original'
          : pal.name;
      const sel = pal.slotIndex === charPrefs.p1PaletteIndex ? 'selected' : '';
      return `<button class="color-chip ${sel}" data-pal="${pal.slotIndex}">
        <span class="swatch" style="background:${swatchColor}"></span>
        <span>${label}</span>
      </button>`;
    }).join('');

    palettePickerEl.querySelectorAll<HTMLButtonElement>('[data-pal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        charPrefs.p1PaletteIndex = Number(btn.dataset.pal);
        applyCharacterPrefsLive();
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-bot-roster]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.botRoster === charPrefs.botRoster);
    });
  }

  document.querySelectorAll<HTMLElement>('.char-card[data-species]').forEach((card) => {
    card.addEventListener('click', () => {
      charPrefs.p1Species = card.dataset.species as CharacterSpecies;
      applyCharacterPrefsLive();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-bot-roster]').forEach((btn) => {
    btn.addEventListener('click', () => {
      charPrefs.botRoster = btn.dataset.botRoster as BotRosterMode;
      applyCharacterPrefsLive();
    });
  });

  btnOpenChar.addEventListener('click', () => {
    closeKeyBindingsDialog();
    renderCharacterModalState();
    modalChar.classList.add('open');
    onDialogsChanged();
    btnOpenChar.blur();
  });

  btnCloseChar.addEventListener('click', () => {
    modalChar.classList.remove('open');
    onDialogsChanged();
  });

  modalChar.addEventListener('click', (ev) => {
    if (ev.target === modalChar) {
      modalChar.classList.remove('open');
      onDialogsChanged();
    }
  });

  renderCharacterModalState();
}
