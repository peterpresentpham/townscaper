import { createHerald, type News, type Wonder } from '../environment/wonders';
import { translated, words } from './language';

/** Tells of something rare in the sky before it comes, and offers to look at it. The train goes first. */
export function createNewsBar(watch: (what: Wonder) => void) {
  const el = (id: string) => document.getElementById(id)!;
  const bar = el('news'),
    train = el('train'),
    herald = createHerald();
  let shown: News | undefined;
  const show = () => {
    bar.hidden = !shown;
    if (shown) el('newsText').textContent = words().wonders[shown.what][shown.here ? 'here' : 'soon'];
  };
  el('newsWatch').onclick = () => {
    if (shown) watch(shown.what);
  };
  el('newsClose').onclick = () => herald.dismiss();
  translated(show);
  return (dt: number, coming: News[]) => {
    // Nothing is told while the train has the word or the interface is hidden, so nothing is missed either.
    const quiet = !train.hidden || document.body.classList.contains('photo');
    const next = quiet ? undefined : herald.update(dt, coming);
    if (next?.what === shown?.what && next?.here === shown?.here) return;
    shown = next;
    show();
  };
}
