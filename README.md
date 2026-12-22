# Setdle

Find the only set among 18 cards. Race the clock on the daily puzzle or play as many rounds as you like in **Endless**.

## How to play

Press **Start puzzle** to reveal the cards and start the clock. Choose three cards and press **Check**. You can change your selection before checking or try again after a wrong guess.

Compare **color**, **shape**, **fill**, and **number** separately. For each feature, the three cards must be **all the same** or **all different**. Two matching and one different breaks the set.

For example, one solid red diamond, two striped green waves, and three open purple ovals form a set. All four features differ.

| Finish time | Medal |
| --- | --- |
| Up to 10 seconds | Gold |
| Over 10 through 30 seconds | Silver |
| Over 30 through 60 seconds | Bronze |
| Over 60 seconds | None |

The clock pauses when you hide the tab. **Give up** reveals the answer and ends the round.

### Daily progress

Everyone playing on the same local calendar date gets the same shuffled board. The puzzle changes at local midnight. Solve on consecutive days to build a streak. Missing a day or giving up breaks it. Endless rounds leave daily results untouched.

Open the bar chart to see your streak, times, and medals. Progress lives in this browser's local storage. Clearing site data removes it.

### Keyboard and accessibility

Use the arrow keys to move between cards, **Space** or **Enter** to toggle a card, and **Escape** to clear your selection. With three cards selected, press **Tab** to reach **Check**. Screen readers announce each card's position and features. To show **R**, **G**, and **P** on the cards, enable **Show color initials** in **How to play**.

## Run locally

Open [src/index.html](src/index.html) in a browser, or run the local server with npm and Python 3 for a consistent browser storage location.

```sh
npm start
```

Visit [localhost on port 4173](http://127.0.0.1:4173/). The game uses plain HTML, CSS, and JavaScript, with fonts and artwork served locally.

## Build and test

Use Node.js 22 and npm. The static site and game tests run without installing dependencies.

```sh
npm run build
node --test test/game.test.cjs
```

The build copies [src/](src/) into `dist/`. Edit the source files directly. The [puzzle generator](src/puzzle.js) deals 17 cards without a set, then adds a card that completes exactly one pair. The game tests independently check every triple across 730 daily boards.

To include the original [TypeScript solver](experimentation/index.ts) and its tests, install the development dependencies and run the full suite.

```sh
npm ci
npm test
```

## Deploy to GitHub Pages

In the repository, open **Settings → Pages** and select **GitHub Actions** under **Build and deployment → Source**. Push to `main` or run **Deploy Setdle to GitHub Pages** manually from the **Actions** tab on `main`.

The [Pages workflow](.github/workflows/pages.yml) runs the game tests, builds the site, and publishes `dist/`. The deployment summary shows the live URL. The game loads its assets using relative paths.

Shared links use a [preview image](src/setdle.jpg) with the example set from the instructions. If the domain or repository name changes, update the absolute URLs for the canonical link, Open Graph, and X cards in [src/index.html](src/index.html).

## Licenses

See the [project license](LICENSE) and the bundled font licenses for [Fraunces](src/fonts/fraunces-LICENSE.txt) and [Nunito Sans](src/fonts/nunito-sans-LICENSE.txt).
