import type { Ride } from '../railway/ride';
import { translated, words } from './language';

/** Seconds of the trip until which the bar tells of the train. */
const TO = 14;

/** Tells that a train is coming, and offers to watch it, to get on, and to get off again. */
export function createTrainBar(ride: Ride, watch: () => void) {
  const el = (id: string) => document.getElementById(id)!;
  const [bar, news, see, on, off] = ['train', 'trainNews', 'trainWatch', 'trainRide', 'trainLeave'].map(el);
  let state = '',
    /** Closed by hand: quiet until the next train. */
    dismissed = false;
  const show = () => {
    const say = words().train;
    news.textContent = state === 'riding' ? say.riding : state === 'here' ? say.here : say.coming;
    see.hidden = state === 'riding';
    on.hidden = state !== 'here';
    off.hidden = state !== 'riding';
    bar.hidden = !state;
  };
  see.onclick = watch;
  on.onclick = () => ride.getOn();
  off.onclick = () => ride.getOff();
  el('trainClose').onclick = () => {
    dismissed = true;
  };
  translated(show);
  /** `soon` is true shortly before a trip begins. */
  return (trip: number | null, soon: boolean) => {
    if (trip === null && !soon) dismissed = false;
    const near = (trip === null ? soon : trip < TO) && !dismissed;
    const next = ride.on ? 'riding' : !near ? '' : ride.open(trip) ? 'here' : 'coming';
    if (next === state) return;
    state = next;
    show();
  };
}
