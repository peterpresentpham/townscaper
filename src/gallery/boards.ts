import type * as THREE from 'three';
import type { Bird } from '../birds/bird';
import type { Pose } from '../cats/cat';
import type { Town } from '../core/town';
import type { NightEvent } from '../environment/forecast';
import type { Flash } from '../environment/lightningShape';
import type { WeatherKind } from '../environment/weather';
import type { Materials } from '../render/kit';
import { boats, cats, flowers, gulls, pots, train, trees } from './props';
import { crowns, houses, places, quarter, skies, stilts } from './towns';

export type Point = [number, number, number];
/** A cat that stays where it is put. */
export interface Sitter {
  place: THREE.Vector3;
  turn: number;
  coat: number;
  pose: Pose;
}
/** One thing to look at. */
export interface Spot {
  name: string;
  at: Point;
  /** About how wide or tall it is. */
  size: number;
  /** For the sky: the camera, the time and the weather that show it. `then` is weather that follows right away. */
  look?: {
    eye: Point;
    target: Point;
    hour: number;
    weather: WeatherKind;
    event?: NightEvent;
    /** The only kind of lightning to be seen. */
    flash?: Flash;
    then?: WeatherKind;
  };
  /** Seconds before or after the middle of the stop, for things of the moving train. */
  trip?: number;
  /** Seen from straight ahead instead of from above. */
  level?: boolean;
  /** Stays where it is when the train moves on. */
  fixed?: boolean;
}
export interface Board {
  town: Town;
  spots: Spot[];
  props?: THREE.Object3D[];
  birds?: Bird[];
  cats?: Sitter[];
  boats?: THREE.Vector3[];
  train?: boolean;
}
/** `version` steps through the variants, `irregular` picks the grid. */
export interface Wish {
  version: number;
  irregular: boolean;
  mats: Materials;
}
export interface Category {
  id: string;
  title: string;
  note: string;
  /** How many different versions there are to step through. */
  versions?: number;
  grids?: boolean;
  make: (wish: Wish) => Board;
}

export const CATEGORIES: Category[] = [
  { id: 'nha', title: 'Nhà', note: '10 màu tường', grids: true, make: houses },
  { id: 'noc', title: 'Nóc tháp', note: '7 kiểu', grids: true, make: crowns },
  { id: 'congtrinh', title: 'Công trình', note: 'Sân, cầu, gác, dãy nhà', grids: true, make: places },
  { id: 'cot', title: 'Cột chống', note: '7 kiểu nhà treo', grids: true, make: stilts },
  { id: 'pho', title: 'Góc phố', note: 'Phố khởi đầu của game', grids: true, make: quarter },
  { id: 'cay', title: 'Cây', note: '12 loài, mỗi loài 3 dáng', versions: 3, make: trees },
  { id: 'hoa', title: 'Hoa bồn cửa', note: '10 loài, mỗi loài 4 bồn', versions: 4, make: flowers },
  { id: 'chau', title: 'Cây chậu', note: '7 loại, mỗi loại 2 dáng', versions: 2, make: pots },
  { id: 'chim', title: 'Hải âu', note: '4 loại, bay và đậu', make: gulls },
  { id: 'meo', title: 'Mèo', note: '4 bộ lông, 4 dáng', make: cats },
  { id: 'thuyen', title: 'Thuyền', note: '2 màu', make: boats },
  { id: 'tau', title: 'Tàu trên biển', note: 'Toa, khách, cột, nước bắn', make: train },
  { id: 'troi', title: 'Trời và thời tiết', note: '16 cảnh', make: skies },
];
