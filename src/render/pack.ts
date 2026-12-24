import { joinPieces, type Piece } from './piece';
import { weld } from './weld';

/** Joins the pieces of a cell into one geometry. It has no normals: see `flatShadow`. */
export const pack = (pieces: Piece[]) => weld({ ...joinPieces(pieces) });
