import { DEFAULT_WIDTH, DEFAULT_HEIGHT } from "../constants.js";
import RNGGlobal from "../rng.js";
;
export default class Map {
    /**
     * @class Base map generator
     * @param {int} [width=ROT.DEFAULT_WIDTH]
     * @param {int} [height=ROT.DEFAULT_HEIGHT]
     * @param {ROT.RNG} [rng] Random source; defaults to the global ROT.RNG
     */
    constructor(width = DEFAULT_WIDTH, height = DEFAULT_HEIGHT, rng = RNGGlobal) {
        this._width = width;
        this._height = height;
        this._rng = rng;
    }
    ;
    _fillMap(value) {
        let map = [];
        for (let i = 0; i < this._width; i++) {
            map.push([]);
            for (let j = 0; j < this._height; j++) {
                map[i].push(value);
            }
        }
        return map;
    }
}
