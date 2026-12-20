<img src="assets/icon.svg" width="64" height="64" alt="">

# Ladder

Ladder is a daily word-ladder puzzle. You turn one four-letter word into another by changing one letter at a time, and every step must be a real word.

```
COLD → CORD → CARD → WARD → WARM
```

Each day has one puzzle, and the puzzle is the same for everyone on that date. Par is the fewest steps possible. You can take more steps than par, and reaching the end word always counts as solved.

Ladder is a static site with no backend. Your progress, streak, and statistics stay in your browser's `localStorage`.

## How a day's puzzle is chosen

No list of puzzles exists anywhere in this repository. The page builds the puzzle from the date when it loads.

1. The local date, such as `2026-12-20`, seeds a random number generator.
2. The generator picks a start word from the common words in `data/common.txt`.
3. A breadth-first search over every accepted word finds each word's distance from the start word.
4. The end word is a common word 3, 4, or 5 steps away. It qualifies only if a search that uses common words alone reaches it in the same number of steps.

Step 4 gives two guarantees. Par is the true shortest path, because the search covers every word a player can enter. At least one shortest solution uses common words only.

The code is in `src/core/puzzle.ts`. To see a future puzzle you have to run that code for a future date, so nobody learns an answer by reading the repository.

A change to a word list or to the generator changes the puzzles for later dates.

## Word lists

| File | Use |
| --- | --- |
| `data/dictionary.txt` | Every word the game accepts as a step (3,907 words). |
| `data/common.txt` | Everyday words. Start words, end words, and the guaranteed solution come from this list (926 words). |
| `data/blocklist.txt` | Words kept out of puzzles because they are offensive or awkward. A player can still enter one if the dictionary has it. |

`data/SOURCES.md` records where the lists come from and their licences.

To count the words, run `wc -l data/dictionary.txt data/common.txt`.

## Develop

You need Node.js 22.18 or later.

```sh
npm ci
npm run check    # type check, tests, and build
npm run serve    # serves dist/ at http://localhost:4173/ladder/
```

| Command | Result |
| --- | --- |
| `npm test` | Runs the tests in `test/` with the Node.js test runner. |
| `npm run typecheck` | Checks types with `tsc`. |
| `npm run build` | Writes the site to `dist/`. The styles and the script are inlined into `dist/index.html`. |
| `npm run serve` | Serves `dist/` under the `/ladder/` path, the same kind of sub-path that GitHub Pages uses. |

The tests check two years of daily puzzles. For each one they confirm that the same date gives the same puzzle, that par equals the shortest path through the whole dictionary, and that a solution of par length exists in common words.

### Layout

| Path | Contents |
| --- | --- |
| `src/core/` | Game rules with no browser code: the word graph, the puzzle generator, the game state, statistics, and the share text. |
| `src/app.ts` | The browser layer: drawing, input, storage, and dialogs. |
| `src/index.html`, `src/styles.css` | The page and its styles. |
| `scripts/` | The build, the local server, and the script that rebuilds the word lists. |
| `test/` | Tests for everything in `src/core/`. |

## Deploy

`.github/workflows/pages.yml` runs the type check, the tests, and the build on every pull request and on every push to `main`. A push to `main` also publishes `dist/` to GitHub Pages.

The site uses relative paths only, so it works from any sub-path.

## Licence

The code is under the MIT licence in `LICENSE`. The word lists keep their own terms, which are in `data/SOURCES.md`.
