# CarMind: notes and challenged choices

2026-12-22. Companion to [PROJECT.md](PROJECT.md).

## The speed test

The plan depends on one assumption: plain JavaScript can train a car fast enough to be fun. So it was measured.
`spikes/ppo-speed/ppo.mjs` is PPO with no libraries, one thread, 64 cars, two hidden layers. The car sees its speed,
the next two gates and 7 depth rays, and controls steering and acceleration. It must brake for tight corners.
The learning maths was checked against numerical gradients. Each run lasted 40 seconds.

| Track | Neurons per layer | Learning rate | Seed | First full lap after | Car-steps | Same, watched at 1x | Best lap |
|---|---|---|---|---|---|---|---|
| Circle | 32 | 0.0003 | 1 | 6 s | 74k | 58 s | 12.9 s |
| Circle | 32 | 0.0003 | 2 | 8 s | 90k | 70 s | 12.9 s |
| Circle | 32 | 0.0003 | 3 | 8 s | 90k | 70 s | 12.9 s |
| Curvy | 32 | 0.0003 | 1 | 14 s | 147k | 115 s | 17.8 s |
| Curvy | 32 | 0.0003 | 2 | 12 s | 131k | 102 s | 17.9 s |
| Curvy | 32 | 0.0003 | 3 | 13 s | 139k | 109 s | 18.0 s |
| Curvy | 64 | 0.0003 | 1 | 35 s | 123k | 96 s | 21.9 s |
| Curvy | 32 | 0.03 (too high) | 1 | 8 s | 82k | 64 s | 19.3 s, unstable |

"Watched at 1x" is calculated: 64 cars x 20 steps per second = 1,280 car-steps per second. It leaves out the learning
pauses, which are about 0.7 s for every 6.4 s of driving with 32 neurons.

What it tells us:

- **It can all be live.** At normal speed a swarm learns the curvy track in about two minutes. No hidden training.
- **Choices matter.** The 64-neuron brain ran about 3x slower and was behind after 40 s. The high learning rate got
  round early, then kept forgetting: 22 of 49 checks completed a lap, against 36 to 38 with the normal rate.
- **Learning is the slow part**, over 90% of the time. Richer tracks are cheap; bigger brains are not.

What it does not tell us:

- It ran in Node on a fast laptop, with no graphics. **Fablab laptops are untested**, so M0 has to run on one.
- Nothing here covers camera images, obstacles or jumping.
- The two single-seed rows are hints, not results.

## Do player-made rewards work?

`prototype/train-check.mjs` trains the real engine without graphics: 64 cars, `[16, 16]`, 40 seconds on the curvy track.
Points are rescaled inside the engine, so players can use any numbers.

Cars leaving from the start line, as in the game:

| Rewards | Levels | First lap | Watched at 1x | Race lap |
|---|---|---|---|---|
| Progress, gates, crash penalty | Curvy, 2 runs | 5 and 9 s | 134 and 211 s | 18.7 and 17.5 s |
| Only gates | Curvy | 9 s | 237 s | 18.3 s |
| Progress, gates, crash penalty | Circle | 2 s | 64 s | 12.5 s |
| Progress, gates, crash penalty | All three together | 9 s | 250 s | 12.6, 19.5 and 18.7 s |

An earlier version scattered the cars around the track. Single runs there, not repeated from the start line:

- Learned to lap: huge point values (100,000 per metre), only speed, Momentum, SGD, ReLU, sine.
- Never lapped the curvy track in 40 s: only a prize per finished lap (too rare), and only a crash penalty.

So: **one brain can drive several levels**, and most reasonable rewards work. A fast brain trained only on the circle
could not lap the others; the slow sample often can. Starting from one line looks right but is slower to learn than scattered starts (3 to 6 s before).

### The sample code

Slow on purpose: two walls and speed as inputs, 6 neurons, plain SGD, and a speed limit hidden in `drive()`.
Two runs per track, 20 s each, watched at 1x. "Tuned" is the good recipe in `train-check.mjs`.

| Track | Sample: first lap after | Sample: race lap | Tuned: race lap |
|---|---|---|---|
| Circle | 26 and 38 s | 25 to 27 s | about 12 s |
| Curvy | 166 s, twice | 32 to 36 s | about 18 s |
| Clover | 205 and 307 s | 34 s; in one run the last brain crashed | 19 s |

## Seven tracks

Monza, Spa and Interlagos are real circuits, shrunk by `spikes/tracks/fit.py` from
[f1-circuits](https://github.com/bacinger/f1-circuits) (MIT). Tight corners are rounded and the width is ours: every
track from Hourglass on has choke points. Monaco was tried and folds onto itself at this size.

One run per cell, 45 to 58 s of training from zero, with the recipes in `train-check.mjs`. Race lap at the end:

| Track | Narrowest point | Tuned, fast | Tuned, with the speed limit | Sample code |
|---|---|---|---|---|
| Hourglass | 3.6 m | 16.4 s | not trained there | 33.6 s |
| Monza | 4.8 m | 24.9 s | not trained there | 52.1 s |
| Spa | 4.2 m | never finished | not trained there | not trained there |
| Interlagos | 3.6 m | never finished | 80.6 s | not trained there |

The brain trained on Interlagos with the speed limit then lapped all seven tracks. So the hard ones are possible, but
going fast there needs something better than our tuned recipe. That is the challenge for players.

## Challenged choices

**Menus → code** (decided after the first prototype). Writing functions is the fun part. JavaScript, because it runs in
the page at full speed with no download: `update_weight()` is called hundreds of thousands of times per brain update.

**Pull requests → brain files first.** A race needs files, not GitHub. This replaces the two answers below about Actions
and pull requests where they differ: a car now contains code, so the referee does run code written by strangers.

**Unity or Godot → neither. A web page.**
Unity isn't open source, which breaks a requirement. Godot is, and would look great, but we would still write the
learning code ourselves, and people would be editing a Godot project instead of opening a link. Three.js gives us
the neon look inside the page. Godot becomes interesting again only if M5 needs serious 3D physics.

**Train in GitHub Actions → no. Train in the browser.**
Actions training means push, wait, read a log. That kills the fun and breaks "guys have to see the simulation".
Actions is still useful as the **referee**: it reruns a finished brain and publishes the official time.

**Fork or pull request → neither to play, a pull request to compete.**
Asking for a GitHub account before the first car moves would lose people. A brain is a data file, so the referee never
runs code written by a stranger. It must still check file size and shape before loading one.

**"Pick between back propagation formulas" → two separate choices.**
Backpropagation is one method: it works out which way to nudge each connection. What people can really choose is:
- the **optimiser**, meaning how to nudge: SGD, Momentum, Adam;
- the **training method**, meaning what to learn from: PPO, plain policy gradient, evolution.
Start with PPO and the three optimisers. Evolution is a good second method: easy to explain and fun to watch.

**Missing from the list: rewards.**
Reward sliders are probably the most fun knob. Reward speed too much and the cars dive into walls; forget the crash
penalty and they stop caring. Players will see the car do what they asked for, not what they meant.

**Camera view → later. Depth camera → now, as a strip.**
On a flat track, a depth camera is a row of distances: cheap, and easy to draw as laser beams. A colour image needs a
much bigger network, and learning is already the slow part. It should be an advanced level, after its own speed test.

**"Clear or obstructed" → keep it, but it does nothing on level 1.**
With no obstacles the answer is nearly always "clear". Show it from M4, when it starts to matter.

**"Infrastructure first" → a thin slice first.**
A generic simulator built before any car drives tends to grow in the wrong direction. M0 is one track, one brain and
one good-looking screen. The panels come after it works.

**2D first → flat physics, 3D picture.**
Flat physics keeps learning fast. Drawing it in 3D costs little and avoids redoing the visuals for jumps.

**Plain JavaScript, not TypeScript or Python.**
TypeScript is safer, but needs a build step. Python is friendlier, but needs an install or a heavy page.
With plain JavaScript you edit a file, refresh and see the change. We can revisit this if the code gets large.

## Main risks

| Risk | Plan |
|---|---|
| Fablab laptops are too slow for the graphics or the learning | Test at M0. Fewer cars, fewer effects, "low" preset |
| Players pick settings that never learn, and give up | Good presets, plus hints such as "they all crash at gate 3" |
| Scores differ slightly between browsers | Only the referee's time counts |
| The scope grows towards flying cars too early | Each milestone must be shown to people before the next starts |

## Working on it together

The GitHub repo is the shared place: each person clones it on their own machine and changes go through pull requests.
Nobody needs a login on anybody else's computer, and the live page updates when `main` changes.

## Prior art

A quick search, not exhaustive, found no complete car game with PPO training fully in the browser.

- [3D Driving AI PPO](https://github.com/fjcollyer/3D-Driving-AI-PPO): Three.js track, but it trains in a Python server
- [ppo-tfjs](https://www.npmjs.com/package/ppo-tfjs): PPO in the browser on TensorFlow.js; a library, not a game
- [Metacar](https://github.com/thibo73800/metacar): 2D driving environment in the browser
- [Before Evening](https://github.com/omuryildirim/before-evening): car game that trains in the browser with Q-learning

The [original inspiration](https://www.youtube.com/watch?v=jnKVe2eIlGo) is Code Bullet's flying car video. It is only the
idea: we have not checked how it was made.
