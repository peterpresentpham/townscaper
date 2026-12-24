import { Vector3 } from 'three';
import { KINDS, type Sky, type WeatherKind } from '../environment/weather';
import { CAR } from '../railway/style';
import { placeAt, speedAt, TRIP } from '../railway/timetable';
import { peal, STROKE, toll, TOWER } from '../sound/bells';
import { cry, type Call } from '../sound/gulls';
import { createMusic } from '../sound/music';
import { createQuay, gulp, slap, strain } from '../sound/quay';
import { createSea } from '../sound/sea';
import { createRain } from '../sound/rain';
import { strike } from '../sound/thunder';
import { createWind } from '../sound/wind';
import { MIX, roughness, windForce } from '../sound/soundscape';
import { prepare, sound, wake } from '../sound/speaker';
import { branch, type Branch, type Stage } from '../sound/stage';
import { pluck, shutter, work } from '../sound/touch';
import { bell, createTrain, horn } from '../sound/train';

/** Seconds between two looks at the knobs, and how far ahead single sounds are placed, as in the game. */
const PULSE = 0.1,
  AHEAD = 0.18;

type Part = keyof typeof MIX;
export interface Knob {
  name: string;
  value: number;
  min?: number;
  max?: number;
  /** Written next to the slider. The usual is a percentage. */
  show?: (value: number) => string;
}
/** A sound that goes on until it is stopped. */
export interface Loop {
  part: Part;
  title: string;
  note: string;
  knobs: Knob[];
  /** Text of a button that starts another version. */
  again?: string;
  start: (stage: Stage, out: AudioNode) => (t: number) => void;
}
/** Short sounds, one button each. */
export interface Shots {
  part?: Part;
  title: string;
  note: string;
  buttons: [string, (stage: Stage, out: AudioNode) => void][];
}

const HOURS = ['Ban ngày', 'Chiều tối', 'Ban đêm'];
export const LOOPS: Loop[] = [
  {
    part: 'music',
    title: 'Nhạc nền',
    note: 'Piano game tự soạn. Trong game có khoảng lặng giữa hai bản.',
    knobs: [{ name: 'Buổi', value: 0, max: 2, min: 0, show: (v) => HOURS[Math.round(v)] }],
    again: 'Bản khác',
    start(stage, out) {
      const music = createMusic(stage, out, 0.2);
      return (t) => {
        const part = Math.round(this.knobs[0].value);
        music.tick(t, AHEAD, 1, Number(part === 2), Number(part === 1));
      };
    },
  },
  {
    part: 'sea',
    title: 'Sóng biển',
    note: 'Sóng dâng lên rồi rút. Gần mặt nước thì thêm tiếng vỗ bờ.',
    knobs: [
      { name: 'Biển động', value: 0.12 },
      { name: 'Gần mặt nước', value: 0.3 },
    ],
    start(stage, out) {
      const sea = createSea(stage, out);
      return (t) => sea.tick(t, AHEAD, this.knobs[0].value, this.knobs[1].value);
    },
  },
  {
    part: 'wind',
    title: 'Gió',
    note: 'Thổi từng cơn, mạnh thì rít. Kéo xong chờ vài giây cho cơn gió mới.',
    knobs: [{ name: 'Sức gió', value: 0.22 }],
    start(stage, out) {
      const wind = createWind(stage, out);
      return (t) => wind.tick(t, this.knobs[0].value);
    },
  },
  {
    part: 'rain',
    title: 'Mưa',
    note: 'Từng giọt gõ xuống mái, đá và vải. Mưa thường 55%, giông 100%.',
    knobs: [{ name: 'Lượng mưa', value: 0.55 }],
    start(stage, out) {
      const rain = createRain(stage, out);
      return (t) => rain.tick(t, this.knobs[0].value);
    },
  },
  {
    part: 'quay',
    title: 'Bến đêm',
    note: 'Dây buồm gõ cột, dây neo kẽo kẹt, nước ọc ạch dưới kè. Gió mạnh thì dây gõ dày hơn.',
    knobs: [
      { name: 'Đêm', value: 1 },
      { name: 'Sức gió', value: 0.22 },
      { name: 'Gần mặt nước', value: 0.5 },
    ],
    start(stage, out) {
      const quay = createQuay(stage, out),
        boats = [new Vector3(-1, 0, 0), new Vector3(1, 0, 0)];
      return (t) => {
        const [night, wind, close] = this.knobs.map((k) => k.value);
        quay.tick(t, AHEAD, boats, ({ x }) => ({ side: 0.5 * x, near: 0.5 }), night, wind, close);
      };
    },
  },
  {
    part: 'train',
    title: 'Tàu chạy qua',
    note: 'Cả chuyến: còi từ xa, bánh qua mối ray, dừng ga, chuông rồi rời đi.',
    knobs: [
      { name: 'Giây của chuyến', value: -TRIP, min: -TRIP, max: TRIP, show: (v) => `${Math.round(v)} s` },
      { name: 'Độ gần', value: 0.4 },
    ],
    start(stage, out) {
      const train = createTrain(stage, out),
        [trip, near] = this.knobs,
        pitch = CAR.length + 0.55;
      let last = stage.ctx.currentTime;
      return (t) => {
        trip.value += t - last;
        last = t;
        // Once it is gone the next one comes.
        if (trip.value > TRIP) trip.value = -TRIP;
        const place = placeAt(trip.value),
          away = place / 40;
        train.tick(t, AHEAD, {
          trip: trip.value,
          place,
          speed: speedAt(trip.value),
          cars: [pitch, 0, -pitch],
          side: Math.max(-1, Math.min(1, -away)),
          near: near.value / (1 + Math.abs(away) ** 1.5),
        });
      };
    },
  },
];

const call =
  (kind: Call) =>
  ({ ctx, ...rest }: Stage, out: AudioNode) =>
    void cry({ ctx, ...rest }, out, ctx.currentTime + 0.02, 0, 0.6, kind);
const flash = (far: number) => (stage: Stage, out: AudioNode) => strike(stage, out, stage.ctx.currentTime, far);
export const SHOTS: Shots[] = [
  {
    part: 'thunder',
    title: 'Sấm',
    note: 'Trong game đi theo tia chớp, xa thì tới muộn hơn.',
    buttons: [
      ['Ngay trên đầu', flash(0)],
      ['Vừa', flash(0.4)],
      ['Xa', flash(1)],
    ],
  },
  {
    part: 'gulls',
    title: 'Hải âu',
    note: 'Trong game cách nhau 9 đến 32 giây, kêu từ chỗ con chim.',
    buttons: [
      ['Kêu đơn', call('kyow')],
      ['Tràng dài', call('long')],
      ['Khúc khích', call('chuckle')],
    ],
  },
  {
    part: 'train',
    title: 'Còi và chuông tàu',
    note: 'Nghe riêng từng tiếng của chuyến tàu.',
    buttons: [
      ['Còi dài', (s, out) => horn(s, out, s.ctx.currentTime + 0.02, 1.3)],
      ['Còi ngắn', (s, out) => horn(s, out, s.ctx.currentTime + 0.02, 0.35)],
      ['Chuông', (s, out) => bell(s, out, s.ctx.currentTime + 0.02)],
      ['Hợp âm đón tàu', (s, out) => createMusic(s, out).greet(s.ctx.currentTime + 0.1)],
    ],
  },
  {
    part: 'bells',
    title: 'Chuông tháp',
    note: 'Tháp đồng hồ điểm lúc 0, 6, 12, 18 giờ. Tháp chuông đổ hồi lúc 8 và 17 giờ.',
    buttons: [
      ['Một tiếng', (s, out) => toll(s, out, s.ctx.currentTime + 0.1, TOWER)],
      [
        'Điểm 6 giờ',
        (s, out) => {
          for (let n = 0; n < 6; n++) toll(s, out, s.ctx.currentTime + 0.1 + n * STROKE, TOWER, 0, 0.5, 0.8);
        },
      ],
      ['Đổ hồi', (s, out) => peal(s, out, s.ctx.currentTime + 0.1)],
      ['Nghe từ xa', (s, out) => peal(s, out, s.ctx.currentTime + 0.1, 0.4, 0.1)],
    ],
  },
  {
    part: 'quay',
    title: 'Tiếng ở bến',
    note: 'Nghe riêng từng tiếng của bến đêm.',
    buttons: [
      ['Dây buồm', (s, out) => slap(s, out, s.ctx.currentTime + 0.05)],
      ['Dây neo', (s, out) => strain(s, out, s.ctx.currentTime + 0.05)],
      ['Nước dưới kè', (s, out) => gulp(s, out, s.ctx.currentTime + 0.05, 0, 1)],
    ],
  },
  {
    title: 'Thao tác',
    note: 'Tiếng của vật liệu đi cùng nốt nhạc. Xây tầng càng cao thì nốt càng cao.',
    buttons: [
      ['Xây nhà', () => (work('brick'), pluck(3))],
      ['Lát bến', () => (work('slab'), pluck(2))],
      ['Mở kênh', () => (work('pour'), pluck(1))],
      ['Dỡ bỏ', () => (work('rubble'), pluck(0, true))],
      ...Array.from({ length: 8 }, (_, n): [string, () => void] => [`Tầng ${n + 1}`, () => pluck(n)]),
      ['Chụp ảnh', shutter],
    ],
  },
];

/** The knobs as the game would set them, seen from the usual height. */
const HIGH = 0.2;
export interface Scene {
  name: string;
  weather: WeatherKind;
  hours: number;
  train?: boolean;
  strike?: boolean;
}
export const SCENES: Scene[] = [
  { name: 'Ngày đẹp trời', weather: 'clear', hours: 0 },
  { name: 'Chiều có tàu', weather: 'clear', hours: 1, train: true },
  { name: 'Đêm yên', weather: 'clear', hours: 2 },
  { name: 'Mưa', weather: 'rain', hours: 0 },
  { name: 'Giông bão', weather: 'storm', hours: 0, strike: true },
  { name: 'Tuyết', weather: 'snow', hours: 0 },
];

export function createDesk() {
  void prepare();
  /** Loudness of each part against the game, where 1 is as in the game. */
  const levels = Object.fromEntries(Object.keys(MIX).map((part) => [part, 1])) as Record<Part, number>;
  const buses = new Map<Part, Branch>(),
    playing = new Map<Loop, { own: Branch; stage: Stage; tick: (t: number) => void }>();
  function stageNow() {
    // Someone who switched the sound of the game off still wants to hear it here.
    sound.on = true;
    return wake();
  }
  function bus(part: Part) {
    const stage = stageNow();
    let own = buses.get(part);
    if (!own) buses.set(part, (own = branch(stage, MIX[part] * levels[part])));
    return own.stage;
  }
  function fade(own: Branch) {
    own.level(0, 0.12);
    setTimeout(own.cut, 900);
  }
  function stop(loop: Loop) {
    const now = playing.get(loop);
    if (!now) return;
    playing.delete(loop);
    fade(now.own);
  }
  function start(loop: Loop) {
    stop(loop);
    const own = branch(bus(loop.part), 1);
    playing.set(loop, { own, stage: own.stage, tick: loop.start(own.stage, own.stage.out) });
  }
  setInterval(() => {
    for (const { stage, tick } of playing.values()) if (stage.ctx.state === 'running') tick(stage.ctx.currentTime);
  }, PULSE * 1000);
  const loopOf = (part: Part) => LOOPS.find((l) => l.part === part)!;
  return {
    levels,
    start,
    stop,
    isOn: (loop: Loop) => playing.has(loop),
    stopAll() {
      [...playing.keys()].forEach(stop);
      // Thunder and horns ring on for seconds. The next sound gets a fresh way out.
      for (const own of buses.values()) fade(own);
      buses.clear();
    },
    setLevel(part: Part, level: number) {
      levels[part] = level;
      buses.get(part)?.level(MIX[part] * level);
    },
    shoot({ part }: Shots, play: Shots['buttons'][number][1]) {
      const stage = part ? bus(part) : stageNow();
      play(stage, stage.out);
    },
    /** Sets every knob as the game would, and starts what is heard then. */
    playScene({ weather, hours, train, strike: thunder }: Scene) {
      const sky: Sky = { overcast: 0, rain: 0, snow: 0, mist: 0, storm: 0, ...KINDS[weather].sky };
      loopOf('music').knobs[0].value = hours;
      loopOf('sea').knobs[0].value = roughness(sky, HIGH);
      loopOf('wind').knobs[0].value = windForce(sky, HIGH);
      loopOf('rain').knobs[0].value = sky.rain;
      loopOf('quay').knobs[0].value = Number(hours === 2);
      loopOf('quay').knobs[1].value = windForce(sky, HIGH);
      loopOf('train').knobs[0].value = -TRIP;
      for (const loop of LOOPS)
        if ((loop.part === 'rain' && !sky.rain) || (loop.part === 'train' && !train)) stop(loop);
        else start(loop);
      if (thunder) {
        const stage = bus('thunder');
        strike(stage, stage.out, stage.ctx.currentTime + 1.5, 0.1);
      }
    },
  };
}
