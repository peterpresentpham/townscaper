import * as THREE from 'three';
import { TRIP } from './railway/timetable';
import { CATEGORIES, type Board, type Spot } from './gallery/boards';
import { createSoundPanel } from './gallery/soundPanel';
import { createStudio } from './gallery/studio';
import type { WeatherKind } from './environment/weather';

function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Thiếu phần tử #${id}`);
  return el as T;
}
const WEATHER: [WeatherKind, string][] = [
  ['clear', 'Quang'],
  ['cloudy', 'Mây'],
  ['rain', 'Mưa'],
  ['sunshower', 'Mưa nắng'],
  ['storm', 'Giông'],
  ['fog', 'Sương'],
  ['snow', 'Tuyết'],
];
const studio = createStudio($('view')),
  sounds = createSoundPanel($('sounds'));
const hour = $<HTMLInputElement>('hour'),
  trip = $<HTMLInputElement>('trip');
trip.min = String(-TRIP);
trip.max = String(TRIP);

let category = CATEGORIES[0],
  board: Board,
  chosen = -1,
  version = 0,
  irregular = false;
let tags: { el: HTMLElement; at: THREE.Vector3 }[] = [];

/** The address keeps the place, so a link opens the same thing: #cay/3, or #am-thanh. */
const remember = (place: string) => history.replaceState(null, '', `#${place}`);

function choose(n: number) {
  // The sky has no picture of everything at once.
  if (n < 0 && board.spots[0].look) n = 0;
  chosen = n;
  if (n < 0) studio.overview();
  else studio.focus(board.spots[n]);
  remember(n < 0 ? category.id : `${category.id}/${n + 1}`);
  update();
}
function rebuild() {
  board = studio.show(category, version % (category.versions ?? 1), irregular);
  tags = board.spots.map((spot: Spot, n) => {
    const el = Object.assign(document.createElement('button'), { className: 'tag', textContent: spot.name });
    el.onclick = () => choose(n);
    return { el, at: new THREE.Vector3(spot.at[0], spot.at[1] - spot.size * 0.42, spot.at[2]) };
  });
  const labelled = !board.train && !board.spots[0].look && board.spots.length > 1;
  $('tags').replaceChildren(...(labelled ? tags.map((t) => t.el) : []));
  $('items').replaceChildren(
    ...board.spots.map((spot, n) => {
      const el = Object.assign(document.createElement('button'), { textContent: spot.name });
      el.onclick = () => choose(n);
      return el;
    }),
  );
}
function open(id: string, n = -1) {
  category = CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
  version = 0;
  studio.run(false);
  rebuild();
  choose(board.spots[n] ? n : -1);
}

const kinds = CATEGORIES.map((c) => {
  const el = document.createElement('button');
  el.append(c.title, Object.assign(document.createElement('small'), { textContent: c.note }));
  el.onclick = () => open(c.id);
  return el;
});
$('categories').append(...kinds);
const skies = WEATHER.map(([kind, name]) => {
  const el = Object.assign(document.createElement('button'), { className: 'chip', textContent: name });
  el.onclick = () => {
    studio.setWeather(kind);
    update();
  };
  return el;
});
$('weather').append(...skies);

/** Shows on the page what the studio is doing. */
function update() {
  kinds.forEach((el, n) => (el.ariaPressed = String(CATEGORIES[n] === category)));
  [...$('items').children].forEach((el, n) => (el.ariaPressed = String(n === chosen)));
  skies.forEach((el, n) => (el.ariaPressed = String(WEATHER[n][0] === studio.weather)));
  hour.value = String(studio.hour);
  const minutes = Math.round((studio.hour % 1) * 60);
  $('clock').textContent = `${Math.floor(studio.hour)}:${String(minutes).padStart(2, '0')}`;
  $('version').hidden = !category.versions;
  $('version').textContent = `Dáng khác (${version + 1}/${category.versions ?? 1})`;
  $('galaxy').hidden = !board.spots[0].look || studio.night < 0.9;
  $('grid').hidden = !category.grids;
  $('grid').ariaPressed = String(irregular);
  $('trainbox').hidden = !board.train;
  $('run').textContent = studio.held ? 'Chạy' : 'Dừng';
}
hour.oninput = () => {
  studio.setHour(hour.valueAsNumber);
  update();
};
$('version').onclick = () => {
  version = (version + 1) % (category.versions ?? 1);
  rebuild();
  update();
};
$('galaxy').onclick = () => studio.renewGalaxy();
$('grid').onclick = () => {
  irregular = !irregular;
  rebuild();
  choose(chosen);
};
$('all').onclick = () => choose(-1);
trip.oninput = () => {
  studio.run(false);
  studio.setTrip(trip.valueAsNumber);
  update();
};
$('run').onclick = () => {
  if (studio.trip === null || studio.trip > TRIP - 1) studio.setTrip(1 - TRIP);
  studio.run(studio.held);
  update();
};
function step(by: number) {
  const all = board.spots.length;
  choose((chosen + by + (chosen < 0 && by < 0 ? 1 : 0) + all) % all);
}
$('before').onclick = () => step(-1);
$('next').onclick = () => step(1);

function showSounds(on: boolean) {
  document.body.classList.toggle('listening', on);
  $('tabLook').ariaPressed = String(!on);
  $('tabSound').ariaPressed = String(on);
  studio.pause(on);
  if (!on) sounds.stopAll();
}
$('tabSound').onclick = () => {
  showSounds(true);
  remember('am-thanh');
};
$('tabLook').onclick = () => {
  showSounds(false);
  choose(chosen);
};
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || document.body.classList.contains('listening')) return;
  if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === 'ArrowRight') step(1);
  else if (e.key === 'Escape') choose(-1);
});

const spot = new THREE.Vector3();
studio.onFrame(() => {
  const { clientWidth, clientHeight } = $('view');
  for (const { el, at } of tags) {
    spot.copy(at).project(studio.camera);
    el.hidden = spot.z > 1;
    el.style.transform = `translate(${((spot.x + 1) / 2) * clientWidth}px,${((1 - spot.y) / 2) * clientHeight}px) translate(-50%,0)`;
  }
  if (!board.train) return;
  trip.value = String(studio.trip ?? TRIP);
  $('seconds').textContent = `${Math.round(trip.valueAsNumber)} s`;
  $('run').textContent = studio.held ? 'Chạy' : 'Dừng';
});

const [start, item] = location.hash.slice(1).split('/');
open(start, Number(item) - 1);
if (start === 'am-thanh') {
  showSounds(true);
  remember('am-thanh');
} else showSounds(false);
