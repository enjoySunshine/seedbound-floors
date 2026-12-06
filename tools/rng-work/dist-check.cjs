// Full equivalence check against the rebuilt UMD dist bundle (CommonJS require).
// Mirrors tools/rng-work/compare.js but consumes dist/rot.js so the published
// bundle (used by the browser tests and package "main") is verified too.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const ROT = require("../../dist/rot.js");

const sha1 = s => crypto.createHash("sha1").update(s).digest("hex");
const DIMENSIONS = {
	Arena: [40, 30], Uniform: [40, 30], Digger: [40, 30], Rogue: [60, 30],
	DividedMaze: [40, 30], IceyMaze: [40, 30], EllerMaze: [40, 30], Cellular: [40, 30]
};
const SEEDS = [1, 2, 3];
const here = __dirname;
const baseline = JSON.parse(fs.readFileSync(path.join(here, "baseline", "before.json"), "utf8"));

function cellsOf(gen) { let c = []; gen.create((x, y, v) => c.push([x, y, v])); return c; }
function fpCells(c) { return { cellCount: c.length, sha1: sha1(c.map(q => q.join(",")).join("\n")) }; }
function fpRoom(room) {
	let doors = []; room.getDoors((x, y) => doors.push([x, y])); doors.sort();
	return { x1: room.getLeft(), y1: room.getTop(), x2: room.getRight(), y2: room.getBottom(), doors };
}
function fpMap(gen) {
	let r = { cells: fpCells(cellsOf(gen)) };
	if (typeof gen.getRooms === "function") {
		r.rooms = gen.getRooms().map(fpRoom);
		r.corridors = gen.getCorridors().map(c => [c._startX, c._startY, c._endX, c._endY]);
	}
	return r;
}
function buildCellular(rng, w, h) {
	let tunnels = [];
	let gen = new ROT.Map.Cellular(w, h, {}, rng);
	gen.randomize(0.5);
	for (let i = 0; i < 3; i++) gen.create();
	gen.connect(() => {}, 0, (from, to) => tunnels.push([[from[0], from[1]], [to[0], to[1]]]));
	let cells = [];
	for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) cells.push([x, y, gen._map[x][y]]);
	return { cells: fpCells(cells), tunnels };
}
function make(kind, seed, isolated) {
	let rng = isolated ? ROT.RNG.clone() : ROT.RNG;
	rng.setSeed(seed);
	let [w, h] = DIMENSIONS[kind];
	if (kind === "Cellular") return buildCellular(rng, w, h);
	if (kind === "Arena") return fpMap(new ROT.Map.Arena(w, h));
	if (kind === "DividedMaze" || kind === "EllerMaze") return fpMap(new ROT.Map[kind](w, h, rng));
	if (kind === "IceyMaze") return fpMap(new ROT.Map.IceyMaze(w, h, 0, rng));
	return fpMap(new ROT.Map[kind](w, h, {}, rng));
}

let failures = 0;
// Key-order-insensitive comparison (UMD build may enumerate object keys in a
// different order; only the actual data matters).
function stable(v) {
	if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
	if (v && typeof v === "object") {
		return "{" + Object.keys(v).sort().map(k => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}";
	}
	return JSON.stringify(v);
}
for (let kind of Object.keys(DIMENSIONS)) {
	for (let seed of SEEDS) {
		let want = baseline.maps[kind][seed];
		for (let mode of [false, true]) {
			let got = make(kind, seed, mode);
			let ok = stable(got) === stable(want);
			if (!ok) { failures++; console.log("FAIL", kind, seed, mode ? "isolated" : "legacy"); }
		}
	}
}
// names + simplex + color on the UMD build
ROT.RNG.setSeed(9);
let sg = new ROT.StringGenerator({});
["Alice", "Bob", "Carol", "Dave", "Eve", "Frank"].forEach(n => sg.observe(n));
let names = []; for (let i = 0; i < 5; i++) names.push(sg.generate());
if (stable(names) !== stable(baseline.names)) { failures++; console.log("FAIL names"); }

ROT.RNG.setSeed(42);
let sx = new ROT.Noise.Simplex(256);
let ss = []; for (let i = 0; i < 10; i++) ss.push(sx.get(i * 0.37, i * 0.91));
if (stable(ss) !== stable(baseline.simplex.samples)) { failures++; console.log("FAIL simplex"); }

ROT.RNG.setSeed(42);
let cc = []; for (let i = 0; i < 5; i++) cc.push(ROT.Color.randomize([100, 150, 200], [20, 30, 40]));
if (stable(cc) !== stable(baseline.color.samples)) { failures++; console.log("FAIL color"); }

console.log(failures ? (failures + " DIST CHECK(S) FAILED") : "DIST UMD BUNDLE: ALL 54+3 CHECKS MATCH BASELINE");
process.exit(failures ? 1 : 0);
