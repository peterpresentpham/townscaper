import { setupLanguage } from './language';
import { addLayer } from './layers';
import type { Modes } from './modes';

const CAMERA = 'M3 8h4l2-3h6l2 3h4v11H3ZM8.5 13a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0';
const FILM = 'M3 7h12v10H3ZM15 11l6-3.5v9L15 13';
const icons: Record<string, string> = {
  snapshot: CAMERA,
  snapshotHere: CAMERA,
  record: FILM,
  recordHere: FILM,
  keepsakeSave: 'M12 4v11M7 11l5 5 5-5M4 20h16',
  keepsakeShare: 'M12 15V3M7.5 7.5 12 3l4.5 4.5M6 11H4v10h16V11h-2',
  keepsakeClose: 'M6 6l12 12M6 18 18 6',
  trainClose: 'M6 6l12 12M6 18 18 6',
  newsClose: 'M6 6l12 12M6 18 18 6',
  explore: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16.5 7.5l-2.8 6.2-6.2 2.8 2.8-6.2Z',
  undo: 'M9 5 3 11l6 6M3 11h11q7 0 7 8',
  redo: 'M15 5l6 6-6 6m6-6H10q-7 0-7 8',
  exit: 'M2 12q10-15 20 0-10 15-20 0ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  more: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  house: 'M2 11 12 3l10 8m-17-2v12h5v-7h4v7h5V9',
  road: 'M2 9 12 4l10 5-10 5ZM2 14l10 5 10-5M12 14v5',
  water: 'M2 7q2-3 5 0t5 0 5 0 5 0M2 12q2-3 5 0t5 0 5 0 5 0M2 17q2-3 5 0t5 0 5 0 5 0',
  turn: 'M20 12a8 8 0 1 1-2.6-5.9M20 3v5h-5',
  move: 'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
  erase: 'M3 14 14 3l7 7-10 10H9ZM7 10l7 7m-4 3h11',
};
export function setupUI(frame: () => void, modes: Modes) {
  const el = (id: string) => document.getElementById(id)!;
  setupLanguage(el('language'));
  for (const [id, path] of Object.entries(icons)) {
    const button = el(id);
    (button.querySelector('.icon') ?? button).innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
  }
  const menu = el('options'),
    items = [...menu.querySelectorAll('button')];
  function options(open: boolean) {
    menu.hidden = !open;
    el('more').setAttribute('aria-expanded', String(open));
  }
  el('more').onclick = (e) => {
    options(!!menu.hidden);
    // A click without a pointer came from the keyboard.
    if (!menu.hidden && !e.detail) items[0].focus();
  };
  menu.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const now = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(now + step + items.length) % items.length].focus();
  });
  addLayer('options', {
    open: () => !menu.hidden,
    close() {
      const inside = menu.contains(document.activeElement);
      options(false);
      if (inside) el('more').focus();
    },
  });
  el('frame').onclick = frame;
  el('photo').onclick = el('exit').onclick = modes.togglePhoto;
  document.addEventListener('click', (e) => {
    // A switch keeps the menu open, so its new state can be seen.
    if (!(e.target as Element).closest('#more, #options .switch, #options :is(hr, h2)')) options(false);
  });
  document.addEventListener('keydown', (e) => {
    if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'h') {
      options(false);
      modes.togglePhoto();
    }
  });
}
