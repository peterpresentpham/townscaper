import { ring } from './bells';
import { sing } from './gulls';
import { lay } from './masonry';
import { creak, tap } from './quay';
import { shower } from './rain';
import { basics } from './stage';
import { roll } from './thunder';

/** Sounds that take long to work out. Each needs nothing but numbers, so it can be made away from the page. */
export const crafts = { basics, shower, roll, sing, lay, ring, tap, creak };
export type Crafts = typeof crafts;
