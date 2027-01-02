# Port

A 2D top-down port game about trading and making things. Order cargo days ahead, turn logs into lumber, rice and fish into sushi, and lumber and steel into furniture, then sell it in town by truck or ship it out on a contract.

Open `index.html` in a browser. There is no build step or engine.

- `data.js`: goods, recipes, buildings, customers and the balance numbers.
- `roads.js`: roads, stations, routes and traffic, with no browser code.
- `sim.js`: the whole game simulation, with no browser code.
- `ui.js`: drawing and input.
- `sim.test.js`: bots play full games to check balance and catch deadlocks. Run `node --test`, or `V=1 node --test` to see how each game went.

To retake the documentation screenshots, run `node docs/screenshots.js <version>`. It needs Playwright.

## Docs

- [Features](docs/features.md), with screenshots
- [Changelog](CHANGELOG.md)

## Releases

Each version is a git tag, a GitHub release and a container image. To go back to one, set the image in the cluster's `port` deployment to that version, for example `ghcr.io/clincha/port:v0.1.0`.

## Adding a chain

New goods and factories only need entries in `data.js`:

1. Add the goods to `GOODS`. One with `buy` and `lead` can be ordered, one with `price` sells, and one with `contract` appears in contracts of about that size.
2. Add a recipe to `RECIPES`, and a building that uses it to `BUILDINGS`.
3. If it has contracts, add names to `CUSTOMERS`.
4. Optionally, draw its icon in `ART` in `ui.js`. Without one it gets a plain box.

Buildings, ships and the market belong to a port, and a game holds a list of ports, though there is only one for now.
