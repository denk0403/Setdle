const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");

const { puzzle, mismatch, dateKey, medal, statistics } = runInNewContext(
	readFileSync(require.resolve("../src/puzzle.js"), "utf8") + "\nSetdle"
);

test("daily seed is local and reproduces the same order and answer", () => {
	const now = new Date(2028, 1, 29, 23, 59, 59);
	assert.equal(dateKey(now), "2028-02-29");
	const today = puzzle(dateKey(now));
	puzzle("endless");
	assert.deepEqual(puzzle(dateKey(now)), today);
	now.setSeconds(60);
	assert.notDeepEqual(puzzle(dateKey(now)).cards, today.cards);
});

test("each board has 18 different cards with exactly one set, checked by exhaustive enumeration", () => {
	for (let day = 1; day <= 730; day++) {
		const seed = dateKey(new Date(2026, 0, day));
		const { cards, answer } = puzzle(seed);
		assert.equal(cards.length, 18);
		assert.equal(new Set(cards.map(c => c.id)).size, 18);
		const matches = [];
		for (let i = 0; i < 16; i++) {
			for (let j = i + 1; j < 17; j++) {
				for (let k = j + 1; k < 18; k++) {
					const triple = [cards[i], cards[j], cards[k]];
					if (["shape", "count", "fill", "color"].every(key =>
						(triple[0][key] + triple[1][key] + triple[2][key]) % 3 === 0
					)) matches.push(triple);
				}
			}
		}
		assert.equal(matches.length, 1, seed);
		assert.deepEqual(new Set(matches[0]), new Set(answer), seed);
		assert.equal(mismatch(answer), undefined);
		assert.ok(mismatch([...answer.slice(0, 2), cards.find(c => !answer.includes(c))]));
	}
});

test("medal limits include the last millisecond", () => {
	assert.equal(medal(10000), "Gold");
	assert.equal(medal(10001), "Silver");
	assert.equal(medal(30000), "Silver");
	assert.equal(medal(30001), "Bronze");
	assert.equal(medal(60000), "Bronze");
	assert.equal(medal(60001), null);
});

test("daily streaks cross DST, end on a miss or give-up, and exclude reveals from times", () => {
	const results = {
		"2026-03-07": { won: true, ms: 7000 },
		"2026-03-08": { won: true, ms: 11000 },
		"2026-03-09": { won: true, ms: 45000 },
	};
	assert.equal(statistics(results, "2026-03-10").streak, 3);
	assert.equal(statistics(results, "2026-03-11").streak, 0);
	results["2026-03-10"] = { won: false, ms: 200 };
	const stats = statistics(results, "2026-03-10");
	assert.equal(stats.played, 4);
	assert.equal(stats.solved, 3);
	assert.equal(stats.streak, 0);
	assert.equal(stats.longest, 3);
	assert.equal(stats.best, 7000);
	assert.equal(stats.average, 21000);
	assert.deepEqual({ ...stats.medals }, { Gold: 1, Silver: 1, Bronze: 1 });
});
