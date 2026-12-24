import { addLayer } from './layers';

/** `vinh-may-2026-12-23-104512.jpg`, in the time of the player. */
export function fileName(ending: string, now = new Date()) {
  const two = (n: number) => String(n).padStart(2, '0');
  const day = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join('-');
  return `vinh-may-${day}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}.${ending}`;
}

/** The card that shows a photo or a video that was just taken, to save or share it. */
export function createKeepsake() {
  const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const card = el('keepsake'),
    picture = el<HTMLImageElement>('keepsakePicture'),
    film = el<HTMLVideoElement>('keepsakeFilm'),
    save = el('keepsakeSave'),
    share = el('keepsakeShare');
  let file: File | undefined,
    address = '';

  function close() {
    // A button that is gone would hold on to the keys until the next picture is drawn.
    if (card.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    card.hidden = true;
    picture.removeAttribute('src');
    film.removeAttribute('src');
    // Lets go of the video that was loaded.
    film.load();
    if (address) URL.revokeObjectURL(address);
    address = '';
    file = undefined;
  }
  el('keepsakeClose').onclick = close;
  save.onclick = () => {
    if (!file) return;
    const link = document.createElement('a');
    link.href = address;
    link.download = file.name;
    link.click();
  };
  share.onclick = () => {
    // Turning the share sheet away is not an error.
    if (file) navigator.share({ files: [file] }).catch(() => {});
  };
  addLayer('keepsake', { open: () => !card.hidden, close });
  return {
    show(taken: File) {
      close();
      file = taken;
      address = URL.createObjectURL(file);
      const moving = file.type.startsWith('video/');
      picture.hidden = moving;
      film.hidden = !moving;
      (moving ? film : picture).src = address;
      share.hidden = !navigator.canShare?.({ files: [file] });
      card.hidden = false;
      save.focus({ preventScroll: true });
    },
  };
}
export type Keepsake = ReturnType<typeof createKeepsake>;
