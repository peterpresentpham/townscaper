import { sing } from './gulls';
import { shower } from './rain';
import { basics } from './stage';
import { roll } from './thunder';

/** Sounds that take long to work out. Each needs nothing but numbers, so it can be made away from the page. */
export const crafts = { basics, shower, roll, sing };
export type Crafts = typeof crafts;
