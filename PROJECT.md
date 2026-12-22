# CarMind: project definition

**Build a brain, drop 64 cars on a track, and watch them go from crashing into everything to racing.**

A fablab game that runs in a web page. Players write a few small functions: what the car senses, what it is rewarded
for, how its neural network is built and learns. They press Train and watch the swarm learn live. Then they race.

Status: playable prototype in `prototype/`. Reasons and measurements are in [NOTES.md](NOTES.md).

## Rules we don't break

1. **Training is the show.** The cars on screen are the cars that are learning. No hidden runs behind a progress bar.
2. **One link, zero install.** Open the page and the first car moves. No account, no terminal, no Python.
3. **Coding is the fun part.** Players write functions, not menu choices. Each one is short and does one thing.
4. **Players invent their own rewards.** Every function starts from a sample that works but is slow on purpose, so
   there is always something to improve.
5. **Open source**, readable by a curious teenager.
6. **When looks and efficiency conflict, looks win**, as long as it stays smooth on a fablab laptop.

## What the player writes

JavaScript, in the page: `map_inputs(car)`, `reward(car)`, `build_brain()`, `drive(outputs, car)`, `activation(x)` and
`update_weight(weight, slope, memory)`. Backpropagation and PPO are provided. The hard functions come with ready-made
versions. `car` answers questions such as `car.distance(30)` or `car.goal_angle()`, and cannot be modified.

Then: **write → drive it yourself to test the points → train → watch → change → race.**

## Levels

Thirteen tracks: seven flat ones, then six in 3D with hills, rocks, holes and loops ([3D.md](3D.md)). Tick one or more
and train there. Change them at any time, even while training: it is the same brain and it carries on. Ticked tracks
are shown next to each other and the cars split between them. The white car moves to the next track each time it
finishes a lap, and "Follow car" goes with it. Each track shows whether today's brain can finish it. "Reset the brain"
forgets everything and keeps the code. Every car starts from the start line.

## What makes it spectacular

- 3D neon look from day one, even though level 1 physics is flat: glow, light trails, gates that flash when crossed.
- 64 cars at once; crashes burst into particles; the current leader is highlighted.
- Cameras: overhead swarm, chase the leader, TV style.
- **The leader's brain drawn live**, neurons lighting up as it steers, beside what the car "sees".
- Generation ghosts: attempt 1, attempt 10 and attempt 50 on the track together.
- Speed control from 1x to as fast as the laptop allows, always still drawing the cars.
- Race mode: everybody's saved brains on one grid, on the projector.

## How it is built

Plain JavaScript, no build step, no dependencies, opens straight from disk. `engine.js` (tracks, cars, player code, PPO)
runs in a Web Worker, so an endless loop in player code cannot freeze the page. `index.html` draws it all on a canvas
with its own small 3D camera.

## Sharing and competing

**Brains are shared, code stays private.** Two different files:

- `name.brain`, to give away: the network, plus `map_inputs`, `drive` and `activation`, because a network cannot drive
  without them. These three are scrambled, not encrypted: it stops peeking, not a determined person. `reward`,
  `build_brain` and `update_weight` are never inside.
- `name.project.js`, to keep: all the code and the brain, to continue later or on another computer.

1. **Fablab night (works now).** Everybody trains on their own laptop and exports a brain. All the brains are dropped on
   the Race page of one computer, on the projector. No GitHub, accounts or server. Each car runs in its own Worker, so a
   broken one only loses its own race. Cars are ghosts: they do not touch each other.
2. **Championship (later, optional).** Add the same `.brain` file to `brains/` with a pull request. GitHub Actions races
   it on every track and answers with the times. Training never happens there. The file contains runnable code that
   reviewers cannot read at a glance, so the referee needs a read-only token, no secrets and a time limit.

## Roadmap

Each milestone is something you can show to people.

| | Milestone | Status |
|---|---|---|
| M0 | A swarm learns live and looks good | Works on a development laptop; to try on a fablab one |
| M1 | **Level 1**: players write all the functions | Works; to try with someone new |
| M2 | Share brains and race them | Works |
| M3 | Championship through pull requests | To do |
| M4 | More tracks, obstacles; a track editor | Tracks and rocks work; the editor is to do |
| M5 | Thrusters and jumps, 3D physics | Works; learning the 3D tracks is up to the players |
| Later | Colour camera, more training methods, flying cars | |

## Not doing, for now

Accounts, servers, online multiplayer, realistic car physics, car-to-car collisions, phones as a training device.
