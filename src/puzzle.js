// The four ternary digits are color, shape, fill, and count (minus one).
const Setdle = (() => {
	const deck = Array.from({ length: 81 }, (_, id) => ({
		id,
		color: Math.floor(id / 27),
		shape: Math.floor(id / 9) % 3,
		fill: Math.floor(id / 3) % 3,
		count: id % 3 + 1,
	}));

	function thirdId(a, b) {
		const digit = (x, y) => (6 - x - y) % 3;
		return 27 * digit(a.color, b.color) + 9 * digit(a.shape, b.shape)
			+ 3 * digit(a.fill, b.fill) + digit(a.count - 1, b.count - 1);
	}

	// Stable across browsers. Only the seed changes between puzzles.
	function randomFrom(seed) {
		let state = 2166136261;
		for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
		return () => {
			state = (state + 0x6d2b79f5) | 0;
			let x = Math.imul(state ^ (state >>> 15), 1 | state);
			x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
			return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32;
		};
	}

	function shuffle(cards, random) {
		for (let i = cards.length - 1; i > 0; i--) {
			const j = Math.floor(random() * (i + 1));
			[cards[i], cards[j]] = [cards[j], cards[i]];
		}
		return cards;
	}

	function puzzle(seed) {
		const random = randomFrom(seed);
		const pool = shuffle([...deck], random);
		const cards = [];
		// Each entry counts the pairs that adding this card would complete.
		const completions = new Uint8Array(deck.length);
		function update(card, delta) {
			for (const other of cards) completions[thirdId(card, other)] += delta;
		}

		// Build 17 cards with no sets, then close exactly one pair.
		function search(start) {
			if (cards.length === 17) {
				const last = pool.find(card => completions[card.id] === 1);
				if (!last) return false;
				cards.push(last);
				return true;
			}
			for (let i = start; i <= pool.length - (17 - cards.length); i++) {
				const card = pool[i];
				if (completions[card.id]) continue;
				update(card, 1);
				cards.push(card);
				if (search(i + 1)) return true;
				cards.pop();
				update(card, -1);
			}
			return false;
		}

		if (!search(0)) throw new Error("No puzzle found");
		const last = cards[17];
		const answer = cards.filter(card => card === last ||
			cards.some(other => other !== card && thirdId(card, other) === last.id));
		return { cards: shuffle(cards, random), answer };
	}

	function mismatch(cards) {
		return ["color", "shape", "fill", "count"].find(feature =>
			new Set(cards.map(card => card[feature])).size === 2
		);
	}

	function dateKey(date = new Date()) {
		const pad = n => String(n).padStart(2, "0");
		return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
	}

	function medal(ms) {
		if (ms <= 10000) return "Gold";
		if (ms <= 30000) return "Silver";
		if (ms <= 60000) return "Bronze";
		return null;
	}

	// Results are indexed by local calendar date. UTC day numbers avoid DST gaps.
	function statistics(results, today) {
		const dayNumber = key => Date.parse(key) / 86400000;
		const days = Object.keys(results).filter(key => key <= today).sort();
		const medals = { Gold: 0, Silver: 0, Bronze: 0 };
		let streak = 0, longest = 0, previous = -Infinity;
		let solved = 0, total = 0, best = Infinity;
		for (const key of days) {
			const { won, ms } = results[key];
			const day = dayNumber(key);
			streak = won ? (day === previous + 1 ? streak + 1 : 1) : 0;
			previous = day;
			if (!won) continue;
			longest = Math.max(longest, streak);
			solved++;
			total += ms;
			best = Math.min(best, ms);
			const award = medal(ms);
			if (award) medals[award]++;
		}
		if (dayNumber(today) - previous > 1) streak = 0;
		return { played: days.length, solved, streak, longest, best, average: total / solved, medals };
	}

	return { puzzle, mismatch, dateKey, medal, statistics };
})();
