// Concurrency / interleaving simulation for the per-floor RNG refactor.
//
// Reproduces the server situation: several floors are generated inside one
// process, spread across frames. The Cellular floor yields between its
// iterations while two other dungeon floors are scheduled in between, and
// unrelated code keeps drawing from the *global* ROT.RNG on every frame
// (legacy background load). Every floor owns an independent random source
// seeded only with its own level seed, so its result must be identical to a
// solo, uninterrupted generation with the same seed.
//
// Run directly:  node concurrency-check.mjs
// Exits non-zero if any interleaved fingerprint differs from its solo one.

import crypto from "node:crypto";
import * as ROT from "./lib/index.js";

const W = 40;
const H = 30;

function sha1(text) {
	return crypto.createHash("sha1").update(text).digest("hex");
}

// Independent random source: a fresh RNG instance seeded for this floor only.
function floorRng(seed) {
	let rng = ROT.RNG.clone();
	rng.setSeed(seed);
	return rng;
}

function hashCells(cells) {
	return sha1(cells.map(c => c.join(",")).join("\n"));
}

function readCells(gen) {
	let cells = [];
	gen.create((x, y, value) => cells.push([x, y, value]));
	return cells;
}

function fingerprintDungeon(gen) {
	let cells = readCells(gen);
	let rooms = gen.getRooms().map(room => {
		let doors = [];
		room.getDoors((x, y) => doors.push([x, y]));
		doors.sort();
		return {
			box: [room.getLeft(), room.getTop(), room.getRight(), room.getBottom()],
			doors
		};
	});
	let corridors = gen.getCorridors().map(c => [c._startX, c._startY, c._endX, c._endY]);
	return { cells: hashCells(cells), cellCount: cells.length, rooms, corridors };
}

function fingerprintCellular(gen, tunnels) {
	let cells = [];
	for (let x = 0; x < W; x++) {
		for (let y = 0; y < H; y++) { cells.push([x, y, gen._map[x][y]]); }
	}
	return { cells: hashCells(cells), cellCount: cells.length, tunnels };
}

// A floor generation broken into frame-sized tasks.
function makeJobs() {
	// Floor 1: Cellular, randomize 0.5, three iterations, one connectivity pass.
	let cellRng = floorRng(11);
	let cellular = new ROT.Map.Cellular(W, H, {}, cellRng);
	let cellTunnels = [];
	let cellularJob = {
		kind: "Cellular",
		seed: 11,
		tasks: [
			() => cellular.randomize(0.5),
			() => cellular.create(),
			() => cellular.create(),
			() => cellular.create(),
			() => cellular.connect(() => {}, 0, (from, to) => cellTunnels.push([[from[0], from[1]], [to[0], to[1]]]))
		],
		collect: () => fingerprintCellular(cellular, cellTunnels)
	};

	// Floor 2: Digger dungeon.
	let diggerRng = floorRng(22);
	let digger = new ROT.Map.Digger(W, H, {}, diggerRng);
	let diggerJob = {
		kind: "Digger",
		seed: 22,
		tasks: [() => digger.create()],
		collect: () => fingerprintDungeon(digger)
	};

	// Floor 3: Uniform dungeon.
	let uniformRng = floorRng(33);
	let uniform = new ROT.Map.Uniform(W, H, {}, uniformRng);
	let uniformJob = {
		kind: "Uniform",
		seed: 33,
		tasks: [() => uniform.create()],
		collect: () => fingerprintDungeon(uniform)
	};

	return [cellularJob, diggerJob, uniformJob];
}

// Run every job's tasks one after another, with no other floor in between.
function runSolo(jobs) {
	for (let job of jobs) {
		while (job.tasks.length) { job.tasks.shift()(); }
	}
	return jobs.map(job => job.collect());
}

// Run jobs round-robin, one task per frame, in a given job order. Between
// frames the global RNG is hammered to mimic unrelated legacy activity; with
// per-floor RNGs this must have no effect on any floor.
function runInterleaved(jobs, order, globalChurnPerFrame) {
	let queues = jobs.map(job => job.tasks.slice());
	let frame = 0;
	let guard = 0;
	while (queues.some(q => q.length)) {
		let jobIndex = order[frame % order.length];
		let queue = queues[jobIndex];
		if (queue.length) { queue.shift()(); }
		for (let i = 0; i < globalChurnPerFrame; i++) { ROT.RNG.getUniform(); }
		frame++;
		if (++guard > 10000) { throw new Error("scheduler did not terminate"); }
	}
	return jobs.map(job => job.collect());
}

function summary(fp) {
	let parts = [
		"cells=" + fp.cellCount,
		"rooms=" + (fp.rooms ? fp.rooms.length : "-"),
		"corridors=" + (fp.corridors ? fp.corridors.length : "-"),
		"tunnels=" + (fp.tunnels ? fp.tunnels.length : "-")
	];
	return parts.join(" ");
}

let solo = runSolo(makeJobs());
let scheduleA = runInterleaved(makeJobs(), [0, 1, 2], 25);   // Cellular first each round
let scheduleB = runInterleaved(makeJobs(), [2, 0, 1], 999);  // different order, heavy churn

let kinds = makeJobs().map(j => j.kind);
let seeds = makeJobs().map(j => j.seed);

console.log("Per-floor fingerprints: solo generation vs interleaved/frame-scheduled generation");
console.log("Each floor uses its own RNG instance seeded only with its level seed.\n");

let allOk = true;
for (let i = 0; i < kinds.length; i++) {
	let label = (kinds[i] + " (seed " + seeds[i] + ")").padEnd(20);
	console.log(label + summary(solo[i]));
	let rows = [
		["  solo            ", solo[i]],
		["  interleaved A   ", scheduleA[i]],
		["  interleaved B   ", scheduleB[i]]
	];
	for (let [tag, fp] of rows) {
		let match = fp.cells === solo[i].cells;
		allOk = allOk && match;
		console.log(tag + fp.cells + "   " + (match ? "MATCH" : "MISMATCH"));
	}
	// Full structural equality (rooms, doors, corridors, cellular tunnels).
	let sameA = JSON.stringify(scheduleA[i]) === JSON.stringify(solo[i]);
	let sameB = JSON.stringify(scheduleB[i]) === JSON.stringify(solo[i]);
	allOk = allOk && sameA && sameB;
	console.log("  structure A == solo: " + sameA + " | structure B == solo: " + sameB + "\n");
}

if (allOk) {
	console.log("RESULT: all three floors are byte-for-byte identical regardless of interleaving.");
	process.exit(0);
} else {
	console.log("RESULT: MISMATCH detected - a floor's output depended on interleaving.");
	process.exit(1);
}
