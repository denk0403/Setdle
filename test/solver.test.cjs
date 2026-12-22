const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");

// Load the original solver as a classic script.
const script = readFileSync(require.resolve("../experimentation/dist/index.js"), "utf8");
const { Card, SetGame, SetGrid, SetSolver } = runInNewContext(
	script + "\n({ Card, SetGame, SetGrid, SetSolver })"
);
const deck = SetGame.FULL_DECK;

test("numeric IDs round-trip in deck order and preserve card identity", () => {
	assert.equal(deck.length, 81);
	for (const [id, card] of deck.entries()) {
		const digits = id.toString(3).padStart(4, "0").split("").map(Number);
		assert.deepEqual([card.color, card.shape, card.shading, card.count], digits);
		assert.equal(card.id, id);
		assert.equal(Card.parse(id), card);
		assert.equal(new Card(...digits), card);
	}
	for (const invalid of [-1, 81, 1.5, NaN, Infinity, "0000", "42", null]) {
		assert.throws(() => Card.parse(invalid), /Invalid Card ID/);
	}
});

test("a grid can be solved directly and its cards are excluded from the deck", () => {
	const grid = new SetGrid().addCards(deck[0], deck[1], deck[2]);
	assert.deepEqual([...grid], [deck[0], deck[1], deck[2]]);
	assert.deepEqual(SetSolver.getMaxExclusiveSets(grid), SetSolver.getAllSets(grid.getAllCards()));
	const game = new SetGame([], grid);
	assert.deepEqual(game.deck, deck.slice(3));
});

function enumerate(cards) {
	return SetSolver.getAllTriads(cards).filter((set) => SetSolver.isValidSet(...set));
}

test("pair lookup preserves enumeration order and repeated positions", () => {
	const repeated = [2, 0, 1, 0, 2, 1, 1].map(Card.parse);
	assert.deepEqual(SetSolver.getAllSets(repeated), enumerate(repeated));
	assert.equal(SetSolver.getMaxExclusiveSets(repeated).length, 1);
	assert.deepEqual(SetSolver.getAllSets(deck), enumerate(deck));
	assert.equal(SetSolver.getAllSets(deck).length, 1080);
});

function checkPacking(cards, expected) {
	const sets = SetSolver.getMaxExclusiveSets(cards);
	assert.equal(sets.length, expected);
	assert.ok(SetSolver.areMutuallyExclusive(sets));
	for (const set of sets) {
		assert.ok(SetSolver.isValidSet(...set));
		assert.ok(set.every((card) => cards.includes(card)));
	}
}

test("exact search agrees with exhaustive packing on every subset of a small board", () => {
	function maximum(sets, start = 0, chosen = []) {
		let best = chosen.length;
		for (let i = start; i < sets.length; i++) {
			if (chosen.every((set) => SetSolver.isExclusiveSet(set, sets[i]))) {
				best = Math.max(best, maximum(sets, i + 1, [...chosen, sets[i]]));
			}
		}
		return best;
	}

	const board = [...deck.slice(0, 9), deck[9], deck[18], deck[10], deck[20]];
	for (let mask = 0; mask < 2 ** board.length; mask++) {
		const cards = board.filter((_, i) => mask & (1 << i));
		checkPacking(cards, maximum(enumerate(cards)));
	}
});

test("exact search handles a greedy counterexample and the full deck", () => {
	const cards = [51, 68, 64, 71, 65, 59, 73, 15, 69, 25, 80, 12].map(Card.parse);
	checkPacking(cards, 3);
	checkPacking(deck, 27);
});
