# Port

A 2D top-down port tycoon. Book ships onto berths, unload and load them before late fees start, spend the money on a better port.

Open `index.html` in a browser. There is no build step or engine.

- `sim.js`: the whole game simulation, with no browser code. Costs, speeds and pay are in `BUILD` and `RULES` at the top.
- `ui.js`: drawing and input.
- `sim.test.js`: bots play full games to check balance and catch deadlocks. Run `node --test`, or `V=1 node --test` to see how each game went.

To retake the documentation screenshots, run `node docs/screenshots.js <version>`. It needs Playwright.

## Docs

- [Features](docs/features.md), with screenshots
- [Changelog](CHANGELOG.md)

## Releases

Each version is a git tag, a GitHub release and a container image. To go back to one, set the image in the cluster's `port` deployment to that version, for example `ghcr.io/clincha/port:v0.1.0`.

## How cargo flows

Cranes move boxes between the ship and the yard. Truck bays bring in colours your booked ships are short of, and take away colours nobody has booked. Each truck trip costs $10, so booking a ship that drops off red before one that collects red is worth more.
