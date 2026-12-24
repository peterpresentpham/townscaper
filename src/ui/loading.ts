import { words } from './language';

/** Pictures drawn behind the loading screen before it goes. The first few still hold up the page. */
const BEHIND = 3;
/** Milliseconds to wait for the loading screen to be painted. A page in a hidden tab never paints. */
const PAINTED = 150;
/** Milliseconds the card gets to finish those pictures. After that the screen goes in any case. */
const FINISHES = 3000;

/**
 * The loading screen from index.html. Test pages take it away at once: their pictures must not show it fading.
 */
export function createLoading(fades: boolean) {
  const screen = document.getElementById('loading')!,
    state = screen.querySelector('.state')!;
  let left = BEHIND,
    since = 0,
    open = true;
  state.textContent = words().loading;
  // Without this the screen would stand there for ever when the game cannot run.
  const fail = () => {
    screen.classList.add('failed');
    state.textContent = words().cannotStart;
  };
  addEventListener('error', fail);
  addEventListener('unhandledrejection', fail);
  const lift = () => {
    open = false;
    removeEventListener('error', fail);
    removeEventListener('unhandledrejection', fail);
    screen.classList.add('done');
    if (fades) setTimeout(() => screen.remove(), 800);
    else screen.remove();
  };
  return {
    /** While it is there, the game keeps drawing. */
    get open() {
      return open;
    },
    /** Resolves once the screen is to be seen. After that the page may be busy for a while. */
    shown: () =>
      new Promise<void>((done) => {
        setTimeout(done, PAINTED);
        requestAnimationFrame(() => setTimeout(done));
      }),
    /** Call after every picture. */
    drawn() {
      left--;
    },
    /**
     * Call on every tick. True while the game has to wait with the next picture, until the card is `done` with the
     * last one. If it kept drawing, a slow card would never be done, and this screen would never go.
     */
    holds(done: () => boolean) {
      if (!open || (fades && left > 0)) return false;
      since ||= performance.now();
      if (fades && !done() && performance.now() - since < FINISHES) return true;
      lift();
      return false;
    },
  };
}
