import { translated, words } from './language';
import type { Words } from './words';

type Told = keyof Words['hints'];

/** A line at the top that tells how the chosen tool works. Each tool tells it once a visit, then stays quiet. */
export function createHints() {
  const line = document.getElementById('hint')!,
    touch = matchMedia('(pointer: coarse)').matches,
    told = new Set<Told>();
  let shown: Told | undefined;
  const fill = () => {
    if (shown) line.textContent = words().hints[shown][touch ? 'touch' : 'mouse'];
  };
  translated(fill);
  return {
    tell(what: Told) {
      if (told.has(what)) return;
      told.add(what);
      shown = what;
      fill();
      line.hidden = false;
      // Starts the fading of the line anew.
      line.style.animation = 'none';
      void line.offsetWidth;
      line.style.animation = '';
    },
    hide() {
      line.hidden = true;
    },
  };
}
