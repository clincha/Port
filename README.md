# Port

A 2D top-down port tycoon. Book ships onto berths, unload and load them before late fees start, spend the money on a better port.

Open `index.html` in a browser. There is no build step or engine.

- `sim.js`: the whole game simulation, with no browser code. Costs, speeds and pay are in `BUILD` and `RULES` at the top.
- `ui.js`: drawing and input.
- `sim.test.js`: bots play full games to check balance and catch deadlocks. Run `node --test`, or `V=1 node --test` to see how each game went.

## How cargo flows

Cranes move boxes between the ship and the yard. Truck bays bring in colours your booked ships are short of, and take away colours nobody has booked. Each truck trip costs $10, so booking a ship that drops off red before one that collects red is worth more.
