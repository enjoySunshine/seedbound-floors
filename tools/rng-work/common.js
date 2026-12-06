// Shared helpers for RNG refactoring verification scripts.
// Imported by baseline-export.js, compare.js and concurrency-check.js.
import crypto from "node:crypto";

// Dimensions per generator; identical in every run so fingerprints are comparable.
export const DIMENSIONS = {
	Arena:        [40, 30],
	Uniform:      [40, 30],
	Digger:       [40, 30],
	Rogue:        [60, 30],
	DividedMaze:  [40, 30],
	IceyMaze:     [40, 30],
	EllerMaze:    [40, 30],
	Cellular:     [40, 30]
};

export const SEEDS = [1, 2, 3];

// Fixed training set for the name generator: six observed names, then five generated.
export const NAME_TRAINING = ["Alice", "Bob", "Carol", "Dave", "Eve", "Frank"];
export const NAME_SEED = 9;
export const NAME_COUNT = 5;

// Collect every cell produced by a map generator's create()/connect() callback.
export function collectCells(map, method = "create") {
	let cells = [];
	map[method]((x, y, value) => cells.push([x, y, value]));
	return cells;
}

function sha1(data) {
	return crypto.createHash("sha1").update(data).digest("hex");
}

function fingerprintCells(cells) {
	let rows = cells.map(c => c.join(","));
	return {
		cellCount: cells.length,
		sha1: sha1(rows.join("\n"))
	};
}

function fingerprintRoom(room) {
	let doors = [];
	room.getDoors((x, y) => doors.push([x, y]));
	doors.sort();
	return {
		x1: room.getLeft(),
		y1: room.getTop(),
		x2: room.getRight(),
		y2: room.getBottom(),
		doors
	};
}

function fingerprintCorridor(corridor) {
	return [corridor._startX, corridor._startY, corridor._endX, corridor._endY];
}

// Full structural fingerprint of one generated level.
export function fingerprintMap(gen) {
	let cells = collectCells(gen, "create");
	let result = {
		cells: fingerprintCells(cells)
	};
	if (typeof gen.getRooms === "function") {
		result.rooms = gen.getRooms().map(fingerprintRoom);
		result.corridors = gen.getCorridors().map(fingerprintCorridor);
	}
	return result;
}

// Cellular: randomize at 0.5, run three iterations, then one connectivity pass.
// tunnels records every passage dug while connecting disconnected regions.
export function buildCellular(ROT, rng, width, height) {
	let tunnels = [];
	let gen = new ROT.Map.Cellular(width, height, {}, rng);
	gen.randomize(0.5);
	for (let i = 0; i < 3; i++) { gen.create(); }
	gen.connect(() => {}, 0, (from, to) => tunnels.push([[from[0], from[1]], [to[0], to[1]]]));

	let cells = [];
	for (let x = 0; x < width; x++) {
		for (let y = 0; y < height; y++) { cells.push([x, y, gen._map[x][y]]); }
	}
	return {
		cells: fingerprintCells(cells),
		tunnels
	};
}

// Name generator: seed, observe six names, generate five.
export function buildNames(ROT, rng) {
	let sg = new ROT.StringGenerator({}, rng);
	for (let name of NAME_TRAINING) { sg.observe(name); }
	let names = [];
	for (let i = 0; i < NAME_COUNT; i++) { names.push(sg.generate()); }
	return names;
}

// Legacy entry point: reseed the shared global RNG and build without passing one.
export function buildLegacy(ROT, kind, seed) {
	ROT.RNG.setSeed(seed);
	let [w, h] = DIMENSIONS[kind];
	if (kind == "Cellular") {
		return buildCellular(ROT, ROT.RNG, w, h);
	}
	let gen = new ROT.Map[kind](w, h);
	return fingerprintMap(gen);
}

// New entry point: an isolated RNG instance (clone of the global one, so it is
// a real independent random source) seeded per level and passed explicitly.
// Constructor signatures differ per generator, so build each one explicitly.
export function buildIsolated(ROT, kind, seed) {
	let rng = ROT.RNG.clone();
	rng.setSeed(seed);
	let [w, h] = DIMENSIONS[kind];
	if (kind == "Cellular") {
		return buildCellular(ROT, rng, w, h);
	}
	let gen;
	switch (kind) {
		case "Arena":
			gen = new ROT.Map.Arena(w, h);
			break;
		case "DividedMaze":
		case "EllerMaze":
			gen = new ROT.Map[kind](w, h, rng);
			break;
		case "IceyMaze":
			gen = new ROT.Map.IceyMaze(w, h, 0, rng);
			break;
		default:
			gen = new ROT.Map[kind](w, h, {}, rng);
	}
	return fingerprintMap(gen);
}

export function stableStringify(value) {
	if (Array.isArray(value)) {
		return "[" + value.map(stableStringify).join(",") + "]";
	}
	if (value && typeof value == "object") {
		let keys = Object.keys(value).sort();
		return "{" + keys.map(k => JSON.stringify(k) + ":" + stableStringify(value[k])).join(",") + "}";
	}
	return JSON.stringify(value);
}
