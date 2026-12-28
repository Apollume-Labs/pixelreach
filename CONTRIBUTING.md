# Contributing

Bug reports, ideas and pull requests are welcome.

## Set up

```bash
npm install
npx playwright install chromium
npm run dev
```

## Before you open a pull request

```bash
npm run check     # lint, format, types, build, unit tests
npm run test:e2e  # the built planner in a real browser, on a computer and a phone screen
```

To use a Chromium that is already installed, set `CHROMIUM_PATH` to its program file.

## Where things are

| Folder        | Job                                                                    |
| ------------- | ---------------------------------------------------------------------- |
| `src/core`    | Geometry, coverage, suggestions, file format. No page, no 3D, no React |
| `src/workers` | Runs the heavy parts of `core` away from the page                      |
| `src/state`   | The open plan, selection, undo and autosave                            |
| `src/view`    | The 3D site and the picture through a camera                           |
| `src/ui`      | React components and wording                                           |
| `src/scenes`  | The examples                                                           |

## House rules

- A change to a formula comes with a test whose expected value is worked out by hand, and with an
  update to [how-it-counts.md](docs/how-it-counts.md).
- A change to the file format raises `FORMAT_VERSION` and still opens older files.
- Everything that can be dragged can also be typed.
- Interface text says what happens in plain words.
- One subject for each pull request.
