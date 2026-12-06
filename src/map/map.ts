import { DEFAULT_WIDTH, DEFAULT_HEIGHT } from "../constants.js";
import type { RNG } from "../rng.js";
import RNGGlobal from "../rng.js";

export interface CreateCallback { (x: number, y: number, contents: number): any };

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
	constructor(width = DEFAULT_WIDTH, height = DEFAULT_HEIGHT, rng: RNG = RNGGlobal) {
		this._width = width;
		this._height = height;
		this._rng = rng;
	};

	abstract create(callback?: CreateCallback): void;

	_fillMap(value: number) {
		let map: number[][] = [];
		for (let i=0;i<this._width;i++) {
			map.push([]);
			for (let j=0;j<this._height;j++) { map[i].push(value); }
		}
		return map;
	}
}
