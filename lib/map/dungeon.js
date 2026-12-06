import Map from "./map.js";
import RNGGlobal from "../rng.js";
/**
 * @class Dungeon map: has rooms and corridors
 * @augments ROT.Map
 */
export default class Dungeon extends Map {
    constructor(width, height, rng = RNGGlobal) {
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
