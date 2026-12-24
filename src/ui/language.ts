import { LANGUAGES, type Language, type Words } from './words';

const KEY = 'bay-language';
const known = (code: string | null | undefined): Language | undefined => {
  const short = code?.toLowerCase().split('-')[0];
  return short === 'vi' || short === 'en' ? short : undefined;
};

/** `?lang=` wins, then what the player chose before, then the browser. Everyone else reads English. */
function firstLanguage(): Language {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {}
  const address = new URL(location.href);
  const asked = known(address.searchParams.get('lang'));
  if (asked) {
    // Remember it and tidy the address: a copied link must not force a language on a friend.
    try {
      localStorage.setItem(KEY, asked);
    } catch {}
    address.searchParams.delete('lang');
    history.replaceState(history.state, '', address);
  }
  const wishes = [asked, saved, ...navigator.languages];
  return wishes.map(known).find((l) => l !== undefined) ?? 'en';
}

let current = firstLanguage();
const listeners: (() => void)[] = [];

/** All texts in the language of the player. Read it when the text is shown, never keep a copy. */
export const words = (): Words => LANGUAGES[current];

/** Runs `show` now, and again whenever the language changes. */
export function translated(show: () => void) {
  listeners.push(show);
  show();
}

type PageWord = keyof Words['page'];
function fillPage() {
  const { title, page } = words();
  document.documentElement.lang = current;
  document.title = title;
  for (const el of document.querySelectorAll<HTMLElement>('[data-text]'))
    el.textContent = page[el.dataset.text as PageWord];
  for (const el of document.querySelectorAll<HTMLElement>('[data-title]')) {
    el.title = page[el.dataset.title as PageWord];
    el.setAttribute('aria-label', el.title);
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-label]'))
    el.setAttribute('aria-label', page[el.dataset.label as PageWord]);
}

/** Fills in the page, and lets the button in the menu step through the languages. */
export function setupLanguage(button: HTMLElement) {
  const value = button.querySelector('.value')!;
  const all = Object.keys(LANGUAGES) as Language[];
  translated(() => {
    fillPage();
    value.textContent = words().self;
  });
  button.onclick = (e) => {
    // Keep the menu open, so the change can be seen.
    e.stopPropagation();
    current = all[(all.indexOf(current) + 1) % all.length];
    try {
      localStorage.setItem(KEY, current);
    } catch {}
    for (const show of listeners) show();
  };
}
