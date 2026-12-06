import Map, { CreateCallback } from "./map.js";
import type { RNG } from "../rng.js";
/**
 * Maze generator - Eller's algorithm
 * See http://homepages.cwi.nl/~tromp/maze.html for explanation
 */
export default class EllerMaze extends Map {
    constructor(width: number, height: number, rng?: RNG);
    create(callback: CreateCallback): this;
}
