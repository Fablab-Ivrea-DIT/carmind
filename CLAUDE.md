# Working on CarMind

Read [PROJECT.md](PROJECT.md) before changing anything. The rules there win over convenience.

## Guidelines

- **Players write code.** Don't replace a function with a menu. The samples must
  work but stay slow, with obvious things to improve: measure them with `train-check.mjs starter` after any change.
- **Never fake or hide the training.** The cars on screen are the cars that are learning, and they all start from the start line.
- **Make it look great**, then make it fast. Colours come from the Fablab logo and site: `#71c913 #14d4ff #3215c9 #ff8214 #ff14c9`.
- **Write for beginners.** Every mistake a player can make needs a message with the function and, if possible, the line.
- **No build step, no dependencies.** Opening `index.html` from disk must keep working.
- `engine.js` never touches the page, so it also runs in Node. Everything must stay inside the `CarMind` function.
- **Player code is untrusted**, even in a race between friends: only run it in a Worker, with a time limit, and keep the
  Content-Security-Policy that blocks the network.
- Measure before claiming that something learns, and write the result in NOTES.md.

## Git

- Work on a branch and open a pull request. Never force-push, and never rewrite commits that are already pushed.
- This is a personal Fablab project: it belongs to the `Fablab-Ivrea-DIT` organisation, never a company one.
- No secrets, private machine names or personal details in the repo. Players use nicknames.

## Where we left off (2026-12-22)

Works: writing all six functions, real PPO training live on screen, thirteen tracks sharing one brain (six in 3D, with
thrusters), training on several tracks side by side, reset, hand driving through your own code, saving projects, sharing
brains without the code, races, rotating camera.

Whether a level can be learned is for the players to find out: check that features work, don't run training studies.

Next:
1. Try it on a real fablab laptop, with somebody who has never seen it.
2. Decide the on-screen language (it is in English now).
3. Championship on GitHub (see PROJECT.md).
4. A track editor. [3D.md](3D.md) explains how tracks are made.

Open decisions: licence, on-screen language, when to make the repo public.
