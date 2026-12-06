// Full equivalence check after the RNG refactor.
// For every generator/seed it builds the level three ways:
//   legacy  - reseed the global ROT.RNG, no per-instance RNG (old calling style)
//   isolated- a fresh ROT.RNG clone seeded identically, passed explicitly
// and compares both against the archived pre-change baseline.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as ROT from "../../lib/index.js";
import {
	DIMENSIONS, SEEDS, NAME_SEED, NAME_TRAINING, NAME_COUNT,
	buildLegacy, buildIsolated, buildNames, stableStringify
} from "./common.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const baseline = JSON.parse(fs.readFileSync(path.join(here, "baseline", "before.json"), "utf8"));

let failures = 0;
function check(label, actual, expected) {
	let ok = stableStringify(actual) == stableStringify(expected);
	if (!ok) { failures++; }
	console.log((ok ? "  ok  " : " FAIL ") + label);
	return ok;
}

const KINDS = Object.keys(DIMENSIONS);

console.log("== map generators: baseline vs legacy (global RNG) vs isolated RNG ==");
for (let kind of KINDS) {
	console.log(kind);
	for (let seed of SEEDS) {
		let expected = baseline.maps[kind][seed];
		let legacy = buildLegacy(ROT, kind, seed);
		let isolated = buildIsolated(ROT, kind, seed);
		check("seed " + seed + " legacy   cells/rooms/corridors/tunnels", legacy, expected);
		check("seed " + seed + " isolated cells/rooms/corridors/tunnels", isolated, expected);
	}
}

console.log("== name generator (seed " + NAME_SEED + ", observe " + NAME_TRAINING.length + ", generate " + NAME_COUNT + ") ==");
ROT.RNG.setSeed(NAME_SEED);
let legacyNames = buildNames(ROT, ROT.RNG);
check("legacy names", legacyNames, baseline.names);
let nameRng = ROT.RNG.clone();
nameRng.setSeed(NAME_SEED);
let isolatedNames = buildNames(ROT, nameRng);
check("isolated names", isolatedNames, baseline.names);

console.log("== simplex noise ==");
ROT.RNG.setSeed(baseline.simplex.seed);
let legacySimplex = new ROT.Noise.Simplex(baseline.simplex.gradients);
let legacySamples = [];
for (let i = 0; i < 10; i++) { legacySamples.push(legacySimplex.get(i * 0.37, i * 0.91)); }
check("legacy simplex samples", legacySamples, baseline.simplex.samples);

let noiseRng = ROT.RNG.clone();
noiseRng.setSeed(baseline.simplex.seed);
let isolatedSimplex = new ROT.Noise.Simplex(baseline.simplex.gradients, noiseRng);
let isolatedSamples = [];
for (let i = 0; i < 10; i++) { isolatedSamples.push(isolatedSimplex.get(i * 0.37, i * 0.91)); }
check("isolated simplex samples", isolatedSamples, baseline.simplex.samples);

console.log("== color randomize ==");
ROT.RNG.setSeed(baseline.color.seed);
let legacyColors = [];
for (let i = 0; i < 5; i++) { legacyColors.push(ROT.Color.randomize(baseline.color.base, baseline.color.diff)); }
check("legacy color samples", legacyColors, baseline.color.samples);

let colorRng = ROT.RNG.clone();
colorRng.setSeed(baseline.color.seed);
let isolatedColors = [];
for (let i = 0; i < 5; i++) { isolatedColors.push(ROT.Color.randomize(baseline.color.base, baseline.color.diff, colorRng)); }
check("isolated color samples", isolatedColors, baseline.color.samples);

console.log("");
if (failures) {
	console.log(failures + " CHECK(S) FAILED");
	process.exit(1);
} else {
	console.log("ALL CHECKS PASSED");
}
