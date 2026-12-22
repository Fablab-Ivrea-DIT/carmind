# CarMind

Write the brain of a car in a few small functions, press Train, and watch 64 cars learn to drive. Then race your friends.
A [Fablab Ivrea](https://www.fablabivrea.com) project.

**Play:** open `prototype/index.html` in a browser. No install and no server. It has only been tested in Chrome.

## What you write

| Function | You decide |
|---|---|
| `map_inputs(car)` | What the car knows: a list of numbers for the brain |
| `reward(car)` | What a good driver is: points, 20 times a second |
| `build_brain()` | How big the brain is: `[16, 16]` is two layers of 16 neurons |
| `drive(outputs, car)` | How the brain's three outputs become steering, throttle and thrusters |
| `activation(x)` | How a neuron fires |
| `update_weight(weight, slope, memory)` | How each connection learns (Adam, Momentum and SGD are ready to use) |

Ask the car things like `car.distance(30)`, `car.goal_angle()` or `car.hole_size()`. The full list is under the editor.

## Where things are

- [PROJECT.md](PROJECT.md): goals, rules, decisions, roadmap
- [NOTES.md](NOTES.md): why we chose this, and what we measured
- [3D.md](3D.md): how loops, jumps, holes, rocks and thrusters work, and how to make a track
- [CLAUDE.md](CLAUDE.md): how to work on it, for people and AI assistants, and where we left off
- `prototype/engine.js`: tracks, cars, player code and training. `starter.js`: starting code. `index.html`: everything you see

## Checks (Node 22 or newer)

    node prototype/train-check.mjs errors        # player mistakes give useful messages
    node prototype/train-check.mjs tracks        # widths and bends of every track
    node prototype/physics-check.mjs             # hills, holes, loops, thrusters and what the car senses
    node prototype/train-check.mjs good curvy    # 40 s of real training
    node prototype/check.mjs                     # plays the whole page in Chrome, saves screenshots in prototype/shots/

The last one is slow. `check.mjs google-chrome speed` and `check.mjs google-chrome play` are its two halves, and can
run at the same time.
