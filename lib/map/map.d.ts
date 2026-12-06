import type { RNG } from "../rng.js";
export interface CreateCallback {
    (x: number, y: number, contents: number): any;
}
export default abstract class Map {
    _width: number;
    _height: number;
    _rng: RNG;
    /**
     * @class Base map generator
     * @param {int} [width=ROT.DEFAULT_WIDTH]
     * @param {int} [height=ROT.DEFAULT_HEIGHT]
     * @param {ROT.RNG} [rng] Random source; defaults to the global ROT.RNG
     */
    constructor(width?: number, height?: number, rng?: RNG);
    abstract create(callback?: CreateCallback): void;
    _fillMap(value: number): number[][];
}
