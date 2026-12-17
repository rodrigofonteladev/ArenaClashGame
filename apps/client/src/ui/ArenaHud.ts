import type { ArenaMatchSession } from '@arena/application';
import { CHAMELEON_PALETTES } from '@arena/domain';
import type { NetClient } from '../net/NetClient';
import { byId } from './byId';

export type GameMode = 'lobby' | 'local' | 'online';

export function createArenaHud() {
  const roundStatusEl = byId('round-status');
  const scoreboardEl = byId('scoreboard');
  const bannerEl = byId('center-banner');
  const netStatusEl = byId('net-status');

  function updateHud(session: ArenaMatchSession, mode: GameMode, net: NetClient): void {
    const fighters = session.getFighters();
    roundStatusEl.textContent = `${session.currentMap.name} · Ronda ${session.roundNumber} (${fighters.length}/${session.config.maxPlayers})`;

    const youId = net.info?.you;
    scoreboardEl.innerHTML = fighters
      .map((f) => {
        const pal = CHAMELEON_PALETTES[f.paletteIndex % CHAMELEON_PALETTES.length]!;
        const swatchColor =
          f.species === 'outlaw_duck' && pal.slotIndex === 0 ? '#f8fafc' : pal.cssColor;
        const speciesIcon = f.species === 'outlaw_duck' ? '🦆' : '🦎';
        const gearIcons = `${f.hasChestplate ? '🛡️' : ''}${f.hasHelmet ? '🪖' : ''}${f.hasJetpack ? '🚀' : ''}`;
        const label = f.displayName
          .replaceAll('&', '&amp;')
          .replaceAll('<', '&lt;')
          .replaceAll('>', '&gt;');
        const you = youId === f.id ? ' (tú)' : '';
        return `<div class="player-pill ${f.isAlive ? '' : 'dead'}">
          <span class="swatch" style="background:${swatchColor}"></span>
          <span>${speciesIcon} ${label}${you} ${gearIcons}: ${f.wins}🏆</span>
        </div>`;
      })
      .join('');

    if (mode === 'online' && net.info) {
      netStatusEl.textContent = `Sala ${net.info.room} · ${fighters.length}/${net.info.maxPlayers} · ${net.pingMs} ms`;
      netStatusEl.classList.toggle('bad', net.pingMs > 150);
    }

    if (mode === 'lobby') {
      bannerEl.style.opacity = '0';
    } else if (session.phase === 'countdown') {
      const secs = Math.ceil(session.phaseTicksRemaining / 30);
      bannerEl.textContent =
        secs > 0 ? `${session.currentMap.name}\n¡PREPARADOS ${secs}!` : '¡FUEGO!';
      bannerEl.style.whiteSpace = 'pre-line';
      bannerEl.style.opacity = '1';
    } else if (session.phase === 'roundOver') {
      const winner = fighters.find((f) => f.id === session.lastRoundWinnerId);
      if (session.tournamentWinnerId && winner) {
        bannerEl.textContent = `🏆 ¡CAMPEÓN DEL TORNEO: ${winner.displayName}! 🏆`;
      } else {
        bannerEl.textContent = winner
          ? `¡RONDA PARA ${winner.displayName}!`
          : '¡DOBLE K.O. — EMPATE!';
      }
      bannerEl.style.opacity = '1';
    } else {
      bannerEl.style.opacity = '0';
    }
  }

  return updateHud;
}
