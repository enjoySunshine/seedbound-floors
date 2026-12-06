import Map from "./map.js";
import { Room, Corridor } from "./features.js";
import type { RNG } from "../rng.js";
import RNGGlobal from "../rng.js";

/**
 * @class Dungeon map: has rooms and corridors
 * @augments ROT.Map
 */
export default abstract class Dungeon extends Map {
	_rooms: Room[];
	_corridors: Corridor[];

	constructor(width: number, height: number, rng: RNG = RNGGlobal) {
		super(width, height, rng);
		this._rooms = [];
		this._corridors = [];
	}

	/**
	 * Get all generated rooms
	 * @returns {ROT.Map.Feature.Room[]}
	 */
	getRooms() { return this._rooms; }

	/**
	 * Get all generated corridors
	 * @returns {ROT.Map.Feature.Corridor[]}
	 */
	getCorridors() { return this._corridors; }
}
