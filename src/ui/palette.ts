import { addLayer } from './layers';
import { translated, words } from './language';

/** On a small screen only the chosen colour shows. Touching it lays out the others. */
const small = matchMedia('(max-width: 600px), (max-height: 535px)');

export function createPalette(tones: readonly string[], choose: (n: number) => void) {
  const bar = document.getElementById('colors')!;
  let chosen = 0;
  const open = (on: boolean) => {
    bar.classList.toggle('open', on);
    label();
  };
  const isOpen = () => bar.classList.contains('open');
  const swatches = tones.map((tone, n) => {
    const swatch = Object.assign(document.createElement('button'), { className: 'sw' });
    swatch.style.setProperty('--tone', tone);
    swatch.onclick = () => {
      if (small.matches && n === chosen) return open(!isOpen());
      choose(n);
      open(false);
    };
    bar.append(swatch);
    return swatch;
  });
  function label() {
    swatches.forEach((swatch, n) => {
      swatch.title = words().colours[n];
      swatch.setAttribute('aria-label', words().wall(swatch.title));
      swatch.ariaPressed = String(n === chosen);
      if (small.matches && n === chosen) swatch.ariaExpanded = String(isOpen());
      else swatch.removeAttribute('aria-expanded');
    });
  }
  translated(label);
  small.addEventListener('change', () => open(false));
  document.addEventListener('pointerdown', (e) => {
    if (isOpen() && !bar.contains(e.target as Node)) open(false);
  });
  addLayer('palette', { open: isOpen, close: () => open(false) });
  return {
    show(n: number) {
      chosen = n;
      label();
    },
  };
}
