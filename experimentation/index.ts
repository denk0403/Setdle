enum Color {
	RED = 0,
	GREEN = 1,
	PURPLE = 2,
}

const color2string = ["red", "green", "purple"] as const;

enum Shape {
	DIAMOND = 0,
	SQUIGGLE = 1,
	OVAL = 2,
}

const shape2string = ["diamond", "squiggle", "oval"] as const;

enum Count {
	ONE = 0,
	TWO = 1,
	THREE = 2,
}

const count2string = ["one", "two", "three"] as const;

enum Shading {
	SOLID = 0,
	STRIPED = 1,
	OUTLINE = 2,
}

const shading2string = ["solid", "striped", "outline"] as const;

const SHAPE_STRINGS = ["◇", "}", "⬯"] as const;
const COUNT_PATTERNS = [" * ", "* *", "***"] as const;
const COLOR_SHADING_ANSI_CODES = [
	// solid            striped          open
	["\x1b[1;41m", "\x1b[1;4;9;31m", "\x1b[1;31m"], // red
	["\x1b[1;42m", "\x1b[1;4;9;32m", "\x1b[1;32m"], // green
	["\x1b[1;45m", "\x1b[1;4;9;35m", "\x1b[1;35m"], // purple
] as const;

type CardId = number;

class Card {
	public static readonly PROPERTY_COUNT = 4;
	public static readonly DECK_SIZE = 3 ** Card.PROPERTY_COUNT;

	private static readonly CARD_CACHE: Card[] = [];

	// The four properties are the base-3 digits of the card ID.
	static encode(color: Color, shape: Shape, shading: Shading, count: Count): CardId {
		return 27 * color + 9 * shape + 3 * shading + count;
	}

	static parse(id: CardId): Card {
		if (!Number.isInteger(id) || id < 0 || id >= Card.DECK_SIZE) {
			throw new Error("Invalid Card ID");
		}
		return (
			Card.CARD_CACHE[id] ??
			new Card(Math.floor(id / 27), Math.floor(id / 9) % 3, Math.floor(id / 3) % 3, id % 3)
		);
	}

	readonly color: Color;
	readonly shape: Shape;
	readonly shading: Shading;
	readonly count: Count;
	readonly id: CardId;

	constructor(color: Color, shape: Shape, shading: Shading, count: Count) {
		this.color = color;
		this.shape = shape;
		this.shading = shading;
		this.count = count;
		this.id = Card.encode(color, shape, shading, count);

		return (Card.CARD_CACHE[this.id] ??= this);
	}

	toFormatString() {
		const shape = SHAPE_STRINGS[this.shape];

		const pattern = COUNT_PATTERNS[this.count];

		const ansiCode = COLOR_SHADING_ANSI_CODES[this.color][this.shading];
		const symbol = `${ansiCode}${shape}\x1b[0m`;

		const symbols = pattern.replaceAll("*", symbol);
		const card = `[${symbols}]`;

		return card;

		// const visibleLength = this.count + 1;
		// const totalPadding = 3 - visibleLength;
		// const padStart = Math.floor(totalPadding / 2);
		// const padEnd = totalPadding - padStart;

		// const shapeRepeat = shape.repeat(visibleLength);
		// const ansiCode = COLOR_SHADING_ANSI_CODES[this.color][this.shading];
		// const symbols = `${ansiCode}${shapeRepeat}\x1b[0m`;
		// const card = `[${" ".repeat(padStart)}${symbols}${" ".repeat(padEnd)}]`;

		// return card;
	}
}

class Player {
	score = 0;

	constructor(public id: string, public name: string) {}

	incrementScore() {
		this.score = this.score + 1;
	}
}

class SetGame {
	static readonly SET_SIZE = 3;

	static readonly FULL_DECK = Object.freeze(
		Array.from({ length: Card.DECK_SIZE }, (_, id) => Card.parse(id))
	);

	public board: SetGrid | undefined;
	public deck: Card[] | undefined;
	public players: Player[];

	static createNewGame(players: Player[] = []): SetGame {
		return new SetGame(players);
	}

	constructor(players?: Player[], startingBoard?: SetGrid) {
		this.players = players ?? [];

		if (startingBoard) {
			this.board = startingBoard;
			this.deck = SetGame.FULL_DECK.filter((card) => !startingBoard.has(card));
		}

		return this;
	}

	startNewGame(): void {
		this.deck = [...SetGame.FULL_DECK];
		this.board = SetGrid.createRandomGrid(3, this.deck);
	}

	addPlayer(player: Player): SetGame {
		this.players.push(player);
		return this;
	}

	removePlayer(removedPlayer: Player): boolean {
		const index = this.players.findIndex((player) => player.id === removedPlayer.id);
		if (index !== -1) {
			this.players.splice(index, 1);
			return true;
		} else {
			return false;
		}
	}
}

type CardSet = readonly [Card, Card, Card];

class SetGrid implements Iterable<Card> {
	private readonly cards = new Set<Card>();

	get size(): number {
		return this.cards.size;
	}

	[Symbol.iterator]() {
		return this.cards.values();
	}

	has(card: Card): boolean {
		return this.cards.has(card);
	}

	static createRandomGrid(rows: number = 3, deck: Card[] = [...SetGame.FULL_DECK]): SetGrid {
		if (rows > 27) {
			throw new Error("A SetGrid cannot have more than 27 rows.");
		}

		if (rows * SetGame.SET_SIZE > deck.length) {
			throw new Error("The given deck does not contain enough cards.");
		}

		const result: SetGrid = new SetGrid();
		for (let row = 0; row < rows; row++) {
			const rowArray: Card[] = [];
			for (let col = 0; col < SetGame.SET_SIZE; col++) {
				const randomIndex = Math.floor(Math.random() * deck.length);
				rowArray.push(deck.splice(randomIndex, 1)[0]);
			}
			result.addCards(rowArray[0], rowArray[1], rowArray[2]);
		}

		return result;
	}

	addCards(card1: Card, card2: Card, card3: Card): SetGrid {
		this.cards.add(card1).add(card2).add(card3);
		return this;
	}

	removeSet(card1: Card, card2: Card, card3: Card): boolean {
		return (
			SetSolver.isValidSet(card1, card2, card3) &&
			this.cards.has(card1) &&
			this.cards.has(card2) &&
			this.cards.has(card3) &&
			this.cards.delete(card1) &&
			this.cards.delete(card2) &&
			this.cards.delete(card3)
		);
	}

	getAllCards(): Card[] {
		return [...this.cards];
	}
}

class SetSolver {
	public static isValidSet(card1: Card, card2: Card, card3: Card): boolean {
		return (
			card1 != card2 &&
			(card1.color + card2.color + card3.color) % 3 === 0 &&
			(card1.shape + card2.shape + card3.shape) % 3 === 0 &&
			(card1.shading + card2.shading + card3.shading) % 3 === 0 &&
			(card1.count + card2.count + card3.count) % 3 === 0
		);
	}

	public static getAllTriads(cards: readonly Card[]): CardSet[] {
		const result: CardSet[] = [];
		for (let i = 0; i < cards.length - 2; i++) {
			for (let j = i + 1; j < cards.length - 1; j++) {
				for (let k = j + 1; k < cards.length; k++) {
					result.push([cards[i], cards[j], cards[k]]);
				}
			}
		}
		return result;
	}

	public static getAllSets(cards: readonly Card[]): CardSet[] {
		// Look up the last position in O(1). Link earlier occurrences for duplicate inputs.
		const last = new Int32Array(Card.DECK_SIZE).fill(-1);
		const previous = new Int32Array(cards.length);
		for (let i = 0; i < cards.length; i++) {
			const id = cards[i].id;
			previous[i] = last[id];
			last[id] = i;
		}

		const result: CardSet[] = [];
		for (let i = 0; i < cards.length - 2; i++) {
			const a = cards[i];
			for (let j = i + 1; j < cards.length - 1; j++) {
				const b = cards[j];
				if (a.id === b.id) continue;

				// Each pair determines exactly one completing card. Only emit i < j < k.
				const third = Card.encode(
					(6 - a.color - b.color) % 3,
					(6 - a.shape - b.shape) % 3,
					(6 - a.shading - b.shading) % 3,
					(6 - a.count - b.count) % 3
				);
				for (let k = last[third]; k > j; k = previous[k]) {
					result.push([a, b, cards[k]]);
				}
			}
		}
		return result;
	}

	public static isExclusiveSet(set1: CardSet, set2: CardSet): boolean {
		return !set1.some((card) => set2.includes(card));
	}

	public static areMutuallyExclusive(sets: readonly CardSet[]): boolean {
		const dedupeSet = new Set<CardId>();
		for (const set of sets) {
			for (const card of set) {
				if (dedupeSet.has(card.id)) return false;
				dedupeSet.add(card.id);
			}
		}

		return true;
	}

	/** Backtracking algorithm */

	// Given that we want to find the largest set of sets that are all disjoint,
	// this problem is referred to as the maximum disjoint set problem.
	// https://en.wikipedia.org/wiki/Maximum_disjoint_set

	// It is a special case of the maximum independent set problem (a.k.a vertex packing).
	// If we think of the set of all sets as a graph, where each set is a node and
	// each edge is a pair of sets that share a card, then we are trying to find the
	// largest set of nodes that are all disconnected from each other.
	// https://en.wikipedia.org/wiki/Maximal_independent_set

	// Although both problems above are NP-complete, this problem *might* have a more
	// efficient solution due to the restricted structure of sets, i.e. sets are only
	// formed when the modulo 3 sum of each property is 0.

	// It can also be thought of as finding the maximum matching (a.k.a. largest independent edge set)
	// of the hypergraph, where each set is a hyperedge and each card of the set is a vertex.
	// https://en.wikipedia.org/wiki/Hypergraph
	// https://en.wikipedia.org/wiki/Matching_(graph_theory)
	// https://en.wikipedia.org/wiki/3-dimensional_matching

	public static getMaxExclusiveSets(cards: Iterable<Card>): CardSet[] {
		// Cards are interned, so a repeated reference is still just one card.
		const board = [...new Set(cards)];
		const incident: CardSet[][] = new Array(Card.DECK_SIZE);
		for (const card of board) incident[card.id] = [];
		for (const set of SetSolver.getAllSets(board)) {
			for (const card of set) incident[card.id].push(set);
		}

		// Ignore cards that cannot participate in any SET.
		const active = board.filter((card) => incident[card.id].length > 0);
		const available = new Uint8Array(Card.DECK_SIZE);
		for (const card of active) available[card.id] = 1;
		const chosen: CardSet[] = [];

		function remainingSum(): CardId {
			let color = 0, shape = 0, shading = 0, count = 0;
			for (const card of active) {
				if (!available[card.id]) continue;
				color += card.color;
				shape += card.shape;
				shading += card.shading;
				count += card.count;
			}
			return Card.encode(color % 3, shape % 3, shading % 3, count % 3);
		}

		function canTake(set: CardSet): boolean {
			return available[set[0].id] === 1 && available[set[1].id] === 1 && available[set[2].id] === 1;
		}

		// Branch on the card with the fewest remaining options.
		function choosePivot(): CardId {
			let pivot = -1;
			let fewest = Infinity;
			for (const { id } of active) {
				if (!available[id]) continue;
				let degree = 0;
				for (const set of incident[id]) {
					if (canTake(set) && ++degree >= fewest) break;
				}
				if (degree < fewest) {
					if (degree === 0) return id;
					pivot = id;
					fewest = degree;
				}
			}
			return pivot;
		}

		// Cover all remaining cards except exactly 'skips' of them.
		function search(left: number, skips: number): boolean {
			if (left === skips) return true;

			// Every SET sums to zero, so a lone skipped card is forced.
			if (skips === 1) {
				const id = remainingSum();
				if (!available[id]) return false;
				available[id] = 0;
				if (search(left - 1, 0)) return true;
				available[id] = 1;
				return false;
			}

			const pivot = choosePivot();
			for (const set of incident[pivot]) {
				if (!canTake(set)) continue;
				const [a, b, c] = set;
				available[a.id] = available[b.id] = available[c.id] = 0;
				chosen.push(set);
				if (search(left - 3, skips)) return true;
				chosen.pop();
				available[a.id] = available[b.id] = available[c.id] = 1;
			}

			// The pivot may be unused even when it belongs to a valid SET.
			if (skips === 0) return false;
			available[pivot] = 0;
			if (search(left - 1, skips - 1)) return true;
			available[pivot] = 1;
			return false;
		}

		// Try the largest packing first. A perfect cover requires zero sum.
		const n = active.length;
		for (let skips = n % 3; skips < n; skips += 3) {
			if (skips === 0 && remainingSum() !== 0) continue;
			if (search(n, skips)) break;
		}
		return chosen;
	}

	public static getMaxExclusiveSetsGreedy(cards: readonly Card[]): CardSet[] {
		const allSets = SetSolver.getAllSets(cards);

		const connections = new Map<Card, number>();
		for (const set of allSets) {
			for (const card of set) {
				connections.set(card, (connections.get(card) ?? 0) + 1);
			}
		}

		function getConnectionCount(card: Card): number {
			return connections.get(card) ?? 0;
		}

		function getConnectionCountForSet([c1, c2, c3]: CardSet): number {
			return getConnectionCount(c1) + getConnectionCount(c2) + getConnectionCount(c3);
		}

		function sortSetsByConnections(sets: CardSet[]): void {
			sets.sort((s1, s2) => {
				return getConnectionCountForSet(s1) - getConnectionCountForSet(s2);
			});
		}

		const result: CardSet[] = [];
		let remainingSets = allSets;

		while (remainingSets.length !== 0) {
			sortSetsByConnections(remainingSets);

			// const lowestConnectionCount = getConnectionCountForSet(remainingSets[0]);
			// const allLowestSets = remainingSets.filter(
			// 	(set) => getConnectionCountForSet(set) === lowestConnectionCount
			// );
			// perform recursion on all lowest sets...

			const nextSet = remainingSets[0];
			result.push(nextSet);

			remainingSets = remainingSets.filter((set) => set.every((card) => !nextSet.includes(card)));
		}

		return result;
	}
}

function shuffle<T>(arr: T[]): Array<T> {
	for (let i = arr.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * i);
		const temp = arr[i];
		arr[i] = arr[j];
		arr[j] = temp;
	}
	return arr;
}

function testExclusiveWithRows(rows: number, showSets?: boolean) {
	const sg = SetGrid.createRandomGrid(rows, [...SetGame.FULL_DECK]);
	const allCards = sg.getAllCards();
	const total = SetSolver.getAllSets(allCards);

	// console.log("starting test:", rows, "rows");
	const start = performance.now();
	const exclusive = SetSolver.getMaxExclusiveSets(allCards);
	let end = performance.now();
	// console.log(exclusive);
	console.log(SetSolver.areMutuallyExclusive(exclusive));

	console.log(
		`${rows} rows time:`,
		`${(end - start) / 1000}s`,
		"results:",
		showSets ? total : total.length,
		showSets ? exclusive : exclusive.length
	);
}

// const cards = [
// 	new Card(Color.PURPLE, Shape.OVAL, Shading.SOLID, Count.ONE),
// 	new Card(Color.GREEN, Shape.OVAL, Shading.SOLID, Count.ONE),
// 	new Card(Color.RED, Shape.OVAL, Shading.STRIPED, Count.THREE),
// 	new Card(Color.GREEN, Shape.SQUIGGLE, Shading.OPEN, Count.ONE),
// 	new Card(Color.GREEN, Shape.DIAMOND, Shading.OPEN, Count.TWO),
// 	new Card(Color.PURPLE, Shape.OVAL, Shading.STRIPED, Count.ONE),
// 	new Card(Color.PURPLE, Shape.OVAL, Shading.OPEN, Count.ONE),
// 	new Card(Color.GREEN, Shape.SQUIGGLE, Shading.SOLID, Count.ONE),
// 	new Card(Color.GREEN, Shape.DIAMOND, Shading.STRIPED, Count.TWO),
// 	new Card(Color.PURPLE, Shape.DIAMOND, Shading.SOLID, Count.TWO),
// 	new Card(Color.RED, Shape.OVAL, Shading.SOLID, Count.ONE),
// 	new Card(Color.RED, Shape.SQUIGGLE, Shading.SOLID, Count.THREE),
// ];

// const result1 = SetSolver.getAllSets(cards);
// const result2 = SetSolver.getMaxExclusiveSets(cards);

function compareCards(c1: Card, c2: Card): number {
	const numberCompare = c1.count - c2.count;
	if (numberCompare !== 0) return numberCompare;
	const colorCompare = c1.color - c2.color;
	if (colorCompare !== 0) return colorCompare;
	const shapeCompare = c1.shape - c2.shape;
	if (shapeCompare !== 0) return shapeCompare;
	return c1.shading - c2.shading;
}

function formatCardSet([c1, c2, c3]: CardSet) {
	return `${c1.toFormatString()} ${c2.toFormatString()} ${c3.toFormatString()}`;
}

// function formatCardSetWithSorting(set: CardSet) {
// 	return formatCardSet(set.toSorted(compareCards) as CardSet);
// }

function formatCardSetAsSortedSet(set: CardSet) {
	const [c1, c2, c3] = set.toSorted(compareCards);
	return `<${c1.toFormatString()} ${c2.toFormatString()} ${c3.toFormatString()}>`;
}

function formatCardSetAsSortedSetWithExplanation(set: CardSet): [string, string[]] {
	if (!SetSolver.isValidSet(...set)) throw new Error("Invalid Set");

	const [c1, c2, c3] = set.toSorted(compareCards);

	const colorStr =
		c1.color === c2.color
			? `All colors are the same: ${color2string[c1.color]}.`
			: `All colors are different: ${color2string[c1.color]}, ${color2string[c2.color]}, ${
					color2string[c3.color]
			  }.`;

	const shapeStr =
		c1.shape === c2.shape
			? `All shapes are the same: ${shape2string[c1.shape]}.`
			: `All shapes are different: ${shape2string[c1.shape]}, ${shape2string[c2.shape]}, ${
					shape2string[c3.shape]
			  }.`;

	const shadingStr =
		c1.shading === c2.shading
			? `All shadings are the same: ${shading2string[c1.shading]}.`
			: `All shadings are different: ${shading2string[c1.shading]}, ${
					shading2string[c2.shading]
			  }, ${shading2string[c3.shading]}.`;

	const countStr =
		c1.count === c2.count
			? `All counts are the same: ${count2string[c1.count]}.`
			: `All counts are different: ${count2string[c1.count]}, ${count2string[c2.count]}, ${
					count2string[c3.count]
			  }.`;

	const explanation = [colorStr, shapeStr, shadingStr, countStr];

	return [formatCardSet([c1, c2, c3]), explanation];
}

function formatSetGrid(sg: SetGrid) {
	const cards = sg.getAllCards();
	const rows: string[] = [];
	for (let i = 0; i < cards.length; i += SetGame.SET_SIZE) {
		const row = cards.slice(i, i + SetGame.SET_SIZE);
		rows.push(row.map((card) => card.toFormatString()).join(" "));
	}
	return rows.join("\n");
}

function formatCardSetList(cardSets: readonly CardSet[]) {
	return `${cardSets.map(formatCardSetAsSortedSet).join("\n")}`;
}

function logCardSetWithExplanation(set: CardSet) {
	const [formatted, explanation] = formatCardSetAsSortedSetWithExplanation(set);
	console.group(formatted);
	for (const line of explanation) {
		console.log(line);
	}
	console.groupEnd();
}

function logCardSetListWithExplanations(sets: readonly CardSet[]) {
	for (const set of sets) {
		logCardSetWithExplanation(set);
	}
}

const sg = SetGrid.createRandomGrid(6);
const allCards = sg.getAllCards();

console.log("All Cards:");
console.log(formatSetGrid(sg));

const allSets = SetSolver.getAllSets(allCards);
console.log("All Sets:");
logCardSetListWithExplanations(allSets);

console.time("Max Exclusive Sets Time");
const exclusive = SetSolver.getMaxExclusiveSets(allCards);
console.timeEnd("Max Exclusive Sets Time");
console.log("Max Mutually Exclusive Sets:");
console.log(formatCardSetList(exclusive), exclusive.length);

// console.log(SetSolver.getMaxExclusiveSetsGreedy(allCards));

// const sg2 = SetGrid.createRandomGrid(6);
// console.log(sg2.size);
// console.log(SetSolver.getAllSets(sg2.getAllCards()).length);

// console.log(formatCardSetList(result1), result1.length, '\n');
// console.log(formatCardSetList(result2), result2.length);

// testExclusiveWithRows(3);
// testExclusiveWithRows(5, true);
// testExclusiveWithRows(6);
// testExclusiveWithRows(10);
// testExclusiveWithRows(12);
// testExclusiveWithRows(1);
// testExclusiveWithRows(1);
// testExclusiveWithRows(1);
// testExclusiveWithRows(5);

// function test(rows: number) {
// 	const sg = SetGrid.createRandomGrid(rows);
// 	const allCards = sg.getAllCards();

// 	const exclusive = SetSolver.getMaxExclusiveSets(allCards);
// 	const exclusive2 = SetSolver.getMaxExclusiveSets2(allCards);

// 	console.log("1", exclusive);
// 	console.log();
// 	console.log("2", exclusive2);
// }

// test(5);
