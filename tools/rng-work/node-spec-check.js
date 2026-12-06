// Node-only re-run of the assertions from tests/spec that touch the refactored
// surface (rng.js, dungeon.js, color.js). The repo's own runner needs a browser
// via puppeteer; this mirrors those checks against the rebuilt lib directly.
import * as ROT from "../../lib/index.js";

let failed = 0;
function eq(actual, expected, label) {
	let ok = JSON.stringify(actual) === JSON.stringify(expected);
	if (!ok) { failed++; console.log(" FAIL " + label + " :: " + JSON.stringify(actual) + " != " + JSON.stringify(expected)); }
	else { console.log("  ok  " + label); }
}
function truthy(v, label) {
	if (!v) { failed++; console.log(" FAIL " + label); } else { console.log("  ok  " + label); }
}

// --- tests/spec/rng.js ---
ROT.RNG.setSeed(12345);
eq(ROT.RNG.getUniform(), 0.01198604702949524, "RNG precomputed value for seed 12345");

let seed = 777001;
ROT.RNG.setSeed(seed); let v1 = ROT.RNG.getUniform();
ROT.RNG.setSeed(seed); let v2 = ROT.RNG.getUniform();
eq(v1, v2, "RNG same seed -> same value");

ROT.RNG.getUniform();
let state = ROT.RNG.getState();
let s1 = ROT.RNG.getUniform();
ROT.RNG.setState(state);
let s2 = ROT.RNG.getUniform();
eq(s1, s2, "RNG state save/restore");

let clone = ROT.RNG.clone();
truthy(typeof clone === "object", "RNG.clone returns object");
let n1 = ROT.RNG.getUniform();
let n2 = clone.getUniform();
eq(n1, n2, "RNG clone maintains state");

// cloned RNG is an independent source: mutating it must not move the global one
ROT.RNG.setSeed(12345);
let g = ROT.RNG.clone(); g.setSeed(12345);
let before = ROT.RNG.getUniform();
ROT.RNG.setSeed(12345);
for (let i = 0; i < 50; i++) { g.getUniform(); }
let after = ROT.RNG.getUniform();
eq(before, after, "independent RNG does not perturb the global RNG");

// --- tests/spec/dungeon.js ---
for (let name of ["Digger", "Uniform"]) {
	ROT.RNG.setSeed(1234);
	let map = new ROT.Map[name]();
	map.create();
	let rooms = map.getRooms();
	let corridors = map.getCorridors();
	truthy(rooms.length > 0, name + " generates >0 rooms");
	truthy(corridors.length > 0, name + " generates >0 corridors");
	for (let room of rooms) {
		let doors = 0, walls = 0, empty = 0;
		room.create((x, y, value) => {
			if (value == 2) doors++;
			if (value == 1) walls++;
			if (value == 0) empty++;
		});
		truthy(doors > 0, name + " room has door");
		truthy(walls > 0, name + " room has wall");
		truthy(empty > 0, name + " room has empty cell");
	}
	for (let corridor of corridors) {
		let empty = 0;
		corridor.create(() => { empty++; });
		truthy(empty > 0, name + " corridor has empty cell");
	}
}

// --- tests/spec/color.js randomize ---
let c = ROT.Color.randomize([100, 100, 100], 100);
truthy(c[0] === c[1] && c[1] === c[2], "Color.randomize constant diff when number given");

// isolated RNG path for color
let cr = ROT.RNG.clone(); cr.setSeed(5);
let cc = ROT.Color.randomize([10, 20, 30], [5, 5, 5], cr);
truthy(Array.isArray(cc) && cc.length === 3, "Color.randomize accepts an explicit RNG");

console.log(failed ? ("\n" + failed + " FAILURE(S)") : "\nALL NODE SPEC CHECKS PASSED");
process.exit(failed ? 1 : 0);
