// Exports the full pre-change fingerprint set against whatever `lib` build is
// present. Run once before the RNG refactor; the JSON is kept under baseline/.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as ROT from "../../lib/index.js";
import {
	DIMENSIONS, SEEDS, NAME_SEED, buildLegacy, buildNames, stableStringify
} from "./common.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const outFile = process.argv[2] || path.join(here, "baseline", "before.json");

const KINDS = Object.keys(DIMENSIONS);

let output = {
	generatedAt: new Date().toISOString(),
	rngFirstUniformAfterSeed12345: (() => {
		ROT.RNG.setSeed(12345);
		return ROT.RNG.getUniform();
	})(),
	maps: {},
	names: null,
	simplex: null,
	color: null
};

// 8 generators x seeds 1,2,3, driven through the global RNG (legacy style).
for (let kind of KINDS) {
	output.maps[kind] = {};
	for (let seed of SEEDS) {
		output.maps[kind][seed] = buildLegacy(ROT, kind, seed);
	}
}

// Name generator: seed 9, observe six names, generate five.
ROT.RNG.setSeed(NAME_SEED);
output.names = buildNames(ROT, ROT.RNG);

// Noise and color perturbation use the global RNG too; record their outputs
// so per-instance RNG support can be checked for identical sequences.
ROT.RNG.setSeed(42);
let simplex = new ROT.Noise.Simplex(256);
let samples = [];
for (let i = 0; i < 10; i++) { samples.push(simplex.get(i * 0.37, i * 0.91)); }
output.simplex = { seed: 42, gradients: 256, samples };

ROT.RNG.setSeed(42);
let colors = [];
for (let i = 0; i < 5; i++) { colors.push(ROT.Color.randomize([100, 150, 200], [20, 30, 40])); }
output.color = { seed: 42, base: [100, 150, 200], diff: [20, 30, 40], samples: colors };

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, stableStringify(output) + "\n");
console.log("baseline written to " + outFile);
console.log("generators:", KINDS.join(", "));
for (let kind of KINDS) {
	for (let seed of SEEDS) {
		let fp = output.maps[kind][seed];
		console.log(kind.padEnd(12), "seed", seed, fp.cells.sha1, "cells=" + fp.cells.cellCount);
	}
}
console.log("names:", output.names.join(" | "));
