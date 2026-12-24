# Project

Vịnh Mây: a browser game for building a small seaside town. Stack: TypeScript (strict), Three.js (WebGL 2), Vite. No UI framework, no backend.

Read `docs/KY-THUAT.md` first: it maps each task to its source files and lists known pitfalls. The roadmap is `docs/LO-TRINH.md`.

# Where code goes

Folders whose name says it all are left out.

| Folder | Contents |
| --- | --- |
| `src/main.ts`, `src/gallery.ts` | Entry points: the game, and the review page (`gallery.html`) that shows every asset and plays every sound. |
| `src/gallery/` | Parts of the review page. It must show the real thing, so it calls the code of the game and never has its own copy. |
| `src/core/` | Building rules, grids, town codes, undo, support planning, and the limits read from `.env` (`config.ts`). No Three.js and no DOM. |
| `src/building/` | Storeys, facades, openings, roofs, piers. |
| `src/render/` | Geometry kit, materials, shadows, post-processing, profiler. |
| `src/environment/` | Sky, sea, plants, harbour. |
| `src/railway/` | The line across the sea behind the map, its train and timetable. |
| `src/sound/` | Everything that is heard: music, sea, wind, rain, thunder, gulls, train. Made in code with Web Audio, no audio files. |
| `src/ui/` | Interface, its texts in both languages, camera navigation, photos and videos. |
| `vi/`, `en/` | The page that describes the game, one per language, for search engines and new players. Plain HTML, texts included. |
| `seo/` | `robots.txt`, `sitemap.xml`, `llms.txt`, and `about.css` for `vi/` and `en/`. The build fills in `%SITE_URL%` from `vite.config.ts`. |
| `tests/` | `unit/`, `browser/`, `bench/`; `scenes.cjs` holds the shared scenes. |
| `artifacts/` | Test and benchmark output, gitignored. Never overwrite or delete `before/` and `after/`: they are the baseline measurements. |

# Code rules

- **File length:** aim for at most 200 lines. A longer file is fine only while it keeps one responsibility. `src/main.ts` is already too long: put new features in their own module and only wire them up there.
- **Types:** define a type next to the code that owns it and export it from there. No `T` prefix.
- **Constants:** name tuning numbers and thresholds, and add a short comment on what they mean when the name does not say it.
- **UI text** lives in `src/ui/words.ts`, in Vietnamese and in English. Add every text to both, and show it through `words()` or a `data-text` attribute, never as a string in other code. Only the review page is exempt: its texts are in Vietnamese and stay in `src/gallery/` and `gallery.html`.
- **New assets and sounds** also go on the review page: `src/gallery/boards.ts` for things to see, `src/gallery/desk.ts` for things to hear.
- **Sounds of real things** are built from evidence, not from imagination: measure real recordings first (spectrum, pitch, envelope), then compare the result with them. Recordings are for measuring only and never enter the repository.
- **Formatting and linting:** Prettier owns formatting, ESLint owns code problems. Do not hand-format or add style rules to ESLint. Fix the cause of a lint error. Use `eslint-disable-next-line` only for a real exception, with the reason after `--`.
- **TypeScript is installed twice on purpose:** `@typescript/native` (7) provides `tsc`; the package named `typescript` is version 6, because `typescript-eslint` does not support 7 yet. Do not merge them until it does.

# Must not break

- **Graphics quality:** a code change must not alter how the game looks, and above all must not make it look worse, unless the user asked for that visual change. This includes refactors, optimisations and bug fixes. If a change would or might affect the graphics, stop and ask the user first, saying what would look different and why.
- **Speed never costs quality:** do not make the game faster by lowering resolution, detail, effects or counts. Find another way.
- **Saved towns:** the game is still in development, so old town codes and `localStorage` keys need no support. Remove old readers instead of keeping them. A code made by the current version must always load back to the same town.
- **Same code, same town:** anything that shapes the town uses `hash()` from `src/core/grid.ts` or `rng()` from `src/render/kit.ts`, never `Math.random()`. Keep the order of random draws unless the change is meant to alter existing towns. Passing effects such as dust may use `Math.random()`, with an `eslint-disable-next-line` that gives the reason. Sounds use `chance()` from `src/sound/stage.ts`.
- **Irregular grid:** find neighbours with `near()` and `hasAt()`, never by index arithmetic. Check changes on both grids.
- **GPU memory:** dispose of geometry you replace, but not of geometry or materials that are shared.
- **Draw calls** must not grow with the number of windows or other small details: merge or reuse geometry.
- **Test hooks** such as `window.pho.bench` stay out of the normal production build.

# Checks and tests

- Before reporting code changes as done, run `npm run eslint`, `npm run format:check`, `npm test` (about a second) and `npm run build` (includes the type check). These may run without asking.
- **Ask every time before running** `npm run test:browser`, any single file in `tests/browser/`, or `npm run bench`. One approval does not cover the next run.
- What to ask for: `test:browser` after changes to rendering, camera, input or UI; `bench` after changes that may affect performance, compared with a baseline from the same machine. Never run other heavy work during a benchmark.
- Browser tests need the dev server on port 3002. The user often has it running: use it and never stop it. Stop any server you started yourself when you are done.

# Docs

- When features or controls change, keep the description in `index.html` (meta tags, JSON-LD, `<noscript>`), `vi/index.html`, `en/index.html` and `seo/llms.txt` true. Never add made-up ratings or reviews.
- When behaviour, controls or file locations change, update `docs/KY-THUAT.md`. When a roadmap item is finished, remove it from `docs/LO-TRINH.md` and add it to the "Đã xong" line. Do not keep work logs: git has the history.
- Write docs in Vietnamese, except `README.md`, which is in English. Metadata for search engines and link previews is in English on every page.

# Commits

- Commit or push only when the user asks. The GitHub repository is public: never commit secrets or personal data.
- When the user asks for a commit and says nothing else about it, stage **all** changes and make **one single commit**.
- Write commit messages in English.
- Keep the message short: **at most 3 short sentences in total**, counting the subject line.
- **Never create or switch branches on your own.** Ask first. Without confirmation, commit on the current branch, even when that is `main`.
