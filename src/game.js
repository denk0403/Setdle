"use strict";

const $ = id => document.getElementById(id);
const main = document.querySelector("main");
const dialog = document.querySelector("dialog");
const { puzzle, mismatch, dateKey, medal, statistics } = Setdle;
const colors = ["red", "green", "purple"];
const inks = ["#dc3645", "#078653", "#793fc5"];
const shapes = ["diamond", "wave", "oval"];
const fills = ["solid", "striped", "open"];
const paths = [
	"M20 3 L37 32 20 61 3 32Z",
	"M7 5 C43 -4 41 22 30 37 C25 44 27 53 34 57 C9 68 -5 52 9 29 C14 21 14 13 7 5Z",
	"M20 3 A16 16 0 0 1 36 19 V45 A16 16 0 0 1 4 45 V19 A16 16 0 0 1 20 3Z",
];
const example = colors.map((_, i) => ({ shape: i, color: i, fill: i, count: i + 1 }));

function describe(card) {
	return `${card.count} ${fills[card.fill]} ${colors[card.color]} ${shapes[card.shape]}${card.count === 1 ? "" : "s"}`;
}

function symbols(card) {
	const ink = inks[card.color];
	const fill = [ink, `url(#stripe${card.color})`, "none"][card.fill];
	const symbol = `<svg class="symbol" aria-hidden="true" viewBox="0 0 40 64">
		<path d="${paths[card.shape]}" stroke="${ink}" stroke-width="4" fill="${fill}"/>
	</svg>`;
	return symbol.repeat(card.count) +
		`<span aria-hidden="true" class="color-label">${colors[card.color][0].toUpperCase()}</span>`;
}

document.querySelector(".defs defs").insertAdjacentHTML("beforeend", inks.map((ink, i) =>
	`<pattern id="stripe${i}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
		<rect width="3" height="7" fill="${ink}" stroke="none"/>
	</pattern>`
).join(""));

let storageAvailable = true;
function read(key, fallback) {
	try {
		return JSON.parse(localStorage.getItem("setdle." + key)) ?? fallback;
	} catch {
		storageAvailable = false;
		return fallback;
	}
}

function write(key, value) {
	try {
		localStorage.setItem("setdle." + key, JSON.stringify(value));
	} catch {
		storageAvailable = false;
	}
}

let results = read("results", {});
document.body.classList.toggle("labels", read("labels", false));
let daily = true;
let endlessNumber = 1;
let runningSince = null;
let currentDay = dateKey();

function newGame(seed, saved) {
	const round = puzzle(seed);
	const state = saved ? (saved.won ? "won" : "revealed") : "ready";
	return { ...round, state, elapsed: saved?.ms ?? 0, selected: saved ? round.answer.slice() : [] };
}

function loadDaily() {
	const game = newGame(currentDay, results[currentDay]);
	const attempt = read("attempt", null);
	if (game.state === "ready" && attempt?.day === currentDay) {
		game.state = "paused";
		game.elapsed = attempt.ms;
		game.selected = game.cards.filter(c => attempt.ids.includes(c.id));
	}
	return game;
}

function newEndless() {
	return newGame("endless-" + Date.now() + "-" + Math.random());
}

let dailyGame = loadDaily();
let endlessGame = newEndless();
let game = dailyGame;

function timeMs() {
	return game.elapsed + (runningSince === null ? 0 : performance.now() - runningSince);
}

function formatTime(ms, precise = false) {
	const seconds = Math.floor(ms / 1000);
	const pad = n => String(n).padStart(2, "0");
	const fraction = precise ? "." + String(Math.floor(ms % 1000)).padStart(3, "0") : "";
	return pad(Math.floor(seconds / 60)) + ":" + pad(seconds % 60) + fraction;
}

function updateClock() {
	const time = formatTime(timeMs(), game.state === "won");
	if ($("time").textContent !== time) $("time").textContent = time;
}

function saveAttempt() {
	if (daily && ["playing", "paused"].includes(game.state)) {
		write("attempt", { day: currentDay, ms: timeMs(), ids: game.selected.map(c => c.id) });
	}
}

function stopClock() {
	game.elapsed = timeMs();
	runningSince = null;
	saveAttempt();
}

function startClock() {
	if (game.state === "playing" && !document.hidden && !dialog.open && runningSince === null) {
		runningSince = performance.now();
		saveAttempt();
	}
}

function changeDay() {
	const today = dateKey();
	if (today === currentDay) return;
	currentDay = today;
	dailyGame = loadDaily();
	if (daily) {
		runningSince = null;
		game = dailyGame;
		if (dialog.open) dialog.close();
		render();
	} else {
		setStreak();
	}
}

function setStreak() {
	const { streak } = statistics(results, currentDay);
	$("streak").querySelector("span").textContent = streak;
	$("streak").setAttribute("aria-label", `Daily streak, ${streak} days. Show statistics`);
}

function showMessage(text, error = false) {
	$("message").textContent = text;
	$("message").classList.toggle("error", error);
}

function renderSelection() {
	const { selected, state, cards } = game;
	const playing = state === "playing";
	const finished = state === "won" || state === "revealed";
	if (playing || finished) {
		Array.from($("board").children).forEach((button, i) => {
			const chosen = selected.includes(cards[i]);
			button.setAttribute("aria-pressed", String(chosen));
			button.classList.toggle("muted", finished && !chosen);
			button.querySelector(".mark").hidden = !chosen;
		});
	}
	const preview = state === "ready" ? example : state === "paused" ? [] : selected;
	$("slots").replaceChildren(...Array.from({ length: 3 }, (_, i) => {
		const card = preview[i];
		const removable = playing && card;
		const tile = document.createElement(removable ? "button" : "div");
		tile.className = card ? "mini" : "mini slot";
		if (card) tile.innerHTML = symbols(card);
		if (removable) {
			tile.setAttribute("aria-label", "Deselect " + describe(card));
			tile.onclick = () => {
				select(card);
				$("board").children[cards.indexOf(card)].focus();
			};
		} else {
			tile.setAttribute("aria-hidden", "true");
		}
		return tile;
	}));
	$("checkButton").disabled = selected.length !== 3;
	if (playing) showMessage(selected.length === 3 ? "Ready to check!" : `${selected.length} of 3 selected`);
	if (finished) {
		const prize = medal(game.elapsed);
		showMessage(state === "revealed" ? "Answer revealed · No medal" :
			prize ? prize + " medal earned!" : "Solved in " + formatTime(game.elapsed, true));
	}
}

function cardTile(card, i) {
	const tile = document.createElement("button");
	tile.className = "card";
	tile.setAttribute("aria-label", `Row ${Math.floor(i / 3) + 1}, column ${i % 3 + 1}, ${describe(card)}`);
	tile.innerHTML = symbols(card) + '<span class="mark" hidden><svg aria-hidden="true"><use href="#check"/></svg></span>';
	tile.disabled = game.state !== "playing";
	tile.tabIndex = i === 0 ? 0 : -1;
	tile.onfocus = () => {
		const previous = $("board").querySelector('[tabindex="0"]');
		if (previous) previous.tabIndex = -1;
		tile.tabIndex = 0;
	};
	tile.onclick = () => select(card);
	tile.onkeydown = event => {
		const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };
		if (!Object.hasOwn(steps, event.key)) return;
		event.preventDefault();
		$("board").children[i + steps[event.key]]?.focus();
	};
	return tile;
}

function render() {
	const { state, cards } = game;
	const hidden = state === "ready" || state === "paused";
	const finished = state === "won" || state === "revealed";
	main.dataset.state = state;
	$("dailyMode").setAttribute("aria-pressed", String(daily));
	$("endlessMode").setAttribute("aria-pressed", String(!daily));
	$("date").textContent = daily
		? new Date(currentDay + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "long", day: "numeric" })
		: "Endless · Round " + endlessNumber;
	$("headline").textContent = {
		ready: "Find the Set", playing: "Find the Set", paused: "Paused", won: "Set found!", revealed: "The answer"
	}[state];
	$("instruction").textContent = finished
		? (daily ? "Come back tomorrow for a new puzzle." : "Ready for another round?")
		: "Select the three cards that form a set.";
	const board = $("board");
	if (!hidden) {
		board.replaceChildren(...cards.map(cardTile));
	} else if (!board.firstElementChild?.classList.contains("back")) {
		board.replaceChildren(...cards.map(() => {
			const back = document.createElement("div");
			back.className = "card back";
			back.setAttribute("aria-hidden", "true");
			return back;
		}));
	}
	$("start").hidden = !hidden;
	$("start").querySelector("span").textContent = state === "paused" ? "Resume" : "Start puzzle";
	$("giveUp").hidden = $("checkButton").hidden = $("pauseButton").disabled = state !== "playing";
	$("learn").hidden = !hidden;
	$("next").hidden = !finished;
	$("next").textContent = daily ? "Play endless" : "Next puzzle";
	$("result").textContent = finished
		? `${$("headline").textContent}. Time: ${formatTime(game.elapsed, true)}. Answer: ${game.answer.map(describe).join(", ")}.`
		: "";
	if (state === "paused") showMessage("Timer paused");
	renderSelection();
	setStreak();
	updateClock();
}

function select(card) {
	const { selected } = game;
	const index = selected.indexOf(card);
	if (index !== -1) selected.splice(index, 1);
	else if (selected.length === 3) return showMessage("Deselect a card to swap it.", true);
	else selected.push(card);
	renderSelection();
	saveAttempt();
}

function finish(won) {
	stopClock();
	game.elapsed = Math.ceil(game.elapsed);
	game.state = won ? "won" : "revealed";
	game.selected = game.answer.slice();
	if (daily) {
		results[currentDay] = { won, ms: game.elapsed };
		write("results", results);
		write("attempt", null);
	}
	render();
	$("next").focus({ preventScroll: true });
}

function pause() {
	stopClock();
	game.state = "paused";
	render();
}

function switchMode(toDaily) {
	if (daily === toDaily) return;
	if (game.state === "playing") {
		stopClock();
		game.state = "paused";
	}
	daily = toDaily;
	game = daily ? dailyGame : endlessGame;
	render();
}

$("dailyMode").onclick = () => switchMode(true);
$("endlessMode").onclick = () => switchMode(false);
$("pauseButton").onclick = () => {
	pause();
	$("start").focus({ preventScroll: true });
};
$("start").onclick = () => {
	changeDay();
	game.state = "playing";
	render();
	startClock();
	$("board").firstElementChild.focus({ preventScroll: true });
};
$("checkButton").onclick = () => {
	const feature = mismatch(game.selected);
	if (!feature) return finish(true);
	const name = { color: "colors", shape: "shapes", count: "counts", fill: "fills" }[feature];
	showMessage(`Not a set. Only two ${name} match.`, true);
	const feedback = matchMedia("(prefers-reduced-motion: no-preference)").matches
		? { translate: ["0", "-5px", "5px", "-3px", "3px", "-1px", "0"] }
		: { backgroundColor: ["#ffd3c2", "#ffd3c2", "#fff1c1"] };
	for (const card of $("board").querySelectorAll('[aria-pressed="true"]')) {
		card.animate(feedback, 360);
	}
};
$("next").onclick = () => {
	if (daily) switchMode(false);
	else {
		endlessNumber++;
		game = endlessGame = newEndless();
		render();
	}
	$("start").focus({ preventScroll: true });
};
document.addEventListener("keydown", event => {
	if (event.key === "Escape" && !dialog.open && game.state === "playing") {
		if ($("slots").contains(document.activeElement) || document.activeElement === $("checkButton")) {
			$("board").querySelector('[tabindex="0"]').focus();
		}
		game.selected = [];
		renderSelection();
		saveAttempt();
	}
});

function openDialog(title, body) {
	stopClock();
	$("dialogTitle").textContent = title;
	$("content").innerHTML = body;
	dialog.showModal();
}

dialog.querySelector(".close").onclick = () => dialog.close();
dialog.onclose = startClock;

$("learn").onclick = $("help").onclick = () => {
	openDialog("How to play", `
		<div class="rules">
			<p>Find the only set of three cards. Look at each feature separately: <strong>color, shape, fill, and number</strong>.</p>
			<p>For every feature, all three must be <strong>the same</strong> or <strong>all different</strong>. Two matching and one different breaks the set.</p>
			<div class="example" aria-hidden="true">${example.map(c => '<div class="mini">' + symbols(c) + '</div>').join("")}</div>
			<p>One solid red diamond, two striped green waves, and three open purple ovals form a set. All four features differ.</p>
			<p>Tap to select or deselect, then press <strong>Check</strong>. Your time is your score. Earn gold in 10 seconds, silver in 30, or bronze in 60.</p>
			<p>Daily resets at local midnight. Only daily solves count toward your streak. Play as many rounds as you like in Endless.</p>
			<h3>Accessibility</h3>
			<label><input type="checkbox" id="labels"> Show color initials (R, G, P)</label>
			<small>Move with the arrow keys. Press Space or Enter to select, Escape to clear, and Tab to reach Check.</small>
		</div>
		<button class="primary" id="dismiss">Got it</button>`);
	$("labels").checked = document.body.classList.contains("labels");
	$("labels").onchange = event => {
		document.body.classList.toggle("labels", event.target.checked);
		write("labels", event.target.checked);
	};
	$("dismiss").onclick = () => dialog.close();
};

$("giveUp").onclick = () => {
	openDialog("Give up?", `
		<p>Reveal the answer and end this ${daily ? "daily puzzle. This breaks your daily streak." : "round. Your daily streak is safe."}</p>
		<button class="outline" id="cancel">Keep playing</button>
		<button class="primary" id="reveal">Reveal answer</button>`);
	$("cancel").onclick = () => dialog.close();
	$("reveal").onclick = () => {
		dialog.close();
		finish(false);
	};
};

$("streak").onclick = $("stats").onclick = () => {
	const stats = statistics(results, currentDay);
	const values = {
		Played: stats.played, Solved: stats.solved, "Current streak": stats.streak, "Best streak": stats.longest,
		"Best time": stats.solved ? formatTime(stats.best, true) : "—",
		"Average time": stats.solved ? formatTime(stats.average, true) : "—"
	};
	openDialog("Daily stats", `
		<dl>${Object.entries(values).map(([key, val]) => `<div><dt>${key}</dt><dd>${val}</dd></div>`).join("")}</dl>
		<div class="medals">${Object.entries(stats.medals).map(([name, count]) =>
			`<span class="${name.toLowerCase()}"><svg aria-hidden="true"><use href="#medallion"/></svg><span class="sr">${name}</span> ${count}</span>`
		).join("")}</div>
		<p>Keep your streak by solving each day. Giving up or missing a day ends it.</p>
		<small>${storageAvailable ? "Daily results are saved in this browser." : "Storage is unavailable. Results will only last until you reload."}</small>
		<button class="primary" id="dismiss">Done</button>`);
	$("dismiss").onclick = () => dialog.close();
};

document.addEventListener("visibilitychange", () => {
	if (document.hidden) stopClock();
	else {
		changeDay();
		startClock();
	}
});
window.addEventListener("pagehide", stopClock);
window.addEventListener("pageshow", startClock);
window.addEventListener("storage", event => {
	if (event.key !== "setdle.results") return;
	results = read("results", results);
	if (results[currentDay]) {
		dailyGame = loadDaily();
		if (daily) {
			runningSince = null;
			if (dialog.open) dialog.close();
			game = dailyGame;
			render();
		}
	}
	setStreak();
});

render();
$("start").disabled = false;
setInterval(() => {
	if (!document.hidden) changeDay();
	if (runningSince !== null) updateClock();
}, 100);
