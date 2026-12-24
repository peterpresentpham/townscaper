/** Something that lies over the town, such as a menu, a card or a mode, and that Esc puts away. */
export interface Layer {
  open: () => boolean;
  close: () => void;
}
/** From the one on top to the one at the bottom. */
const ORDER = ['keepsake', 'options', 'palette', 'photo', 'ride', 'walk', 'pointer'] as const;
type Place = (typeof ORDER)[number];
const layers = new Map<Place, Layer>();

export const addLayer = (place: Place, layer: Layer) => void layers.set(place, layer);

/** Esc closes one layer at a time: the topmost that is open. */
addEventListener(
  'keydown',
  (e) => {
    if (e.key !== 'Escape' || e.repeat) return;
    const top = ORDER.map((place) => layers.get(place)).find((layer) => layer?.open());
    if (!top) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    top.close();
  },
  { capture: true },
);
