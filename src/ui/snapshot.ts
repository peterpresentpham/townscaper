import { fileName, type Keepsake } from './keepsake';
import { words } from './language';
import { shutter } from '../sound/touch';

/** Quality of the saved JPEG: no blemish to be seen, at a fraction of the size of a PNG. */
const QUALITY = 0.95;

/** Takes a photo of the town, without buttons or cursor. */
export function createSnapshot(canvas: HTMLCanvasElement, keepsake: Keepsake, toast: (text: string) => void) {
  const flash = document.getElementById('flash')!;
  let waiting = false;
  const ask = () => {
    waiting = true;
  };
  for (const id of ['snapshot', 'snapshotHere']) document.getElementById(id)!.onclick = ask;
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) ask();
  });
  return {
    /** True from the moment the player asks until the next frame is drawn. That frame should be free of markers. */
    get waiting() {
      return waiting;
    },
    /** Call right after a frame is drawn: the browser wipes the canvas soon after. */
    take() {
      if (!waiting) return;
      waiting = false;
      shutter();
      flash.getAnimations().forEach((a) => a.cancel());
      flash.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 320, easing: 'ease-out' });
      canvas.toBlob(
        (photo) => {
          if (photo) keepsake.show(new File([photo], fileName('jpg'), { type: photo.type }));
          else toast(words().toast.noPhoto);
        },
        'image/jpeg',
        QUALITY,
      );
    },
  };
}
