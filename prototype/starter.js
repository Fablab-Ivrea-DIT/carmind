// The code players start from, ready-made versions of the harder functions, and the list of car functions.
const STARTER = {
  map_inputs: `// What does your car know?
// Return a list of numbers for the brain.
// This car is almost blind: it only feels
// its speed and two walls.
// What else would help? See the list below.
function map_inputs(car) {
  return [
    car.speed(),
    car.distance(-45),
    car.distance(45),
  ];
}`,
  reward: `// What is a good driver? You decide!
// This runs 20 times a second. Return points:
// positive = "do that again"
// negative = "don't"
// This teacher hates crashes and never
// asks for speed.
function reward(car) {
  let points = 0;
  points += car.progress();
  if (car.crashed()) points -= 100;
  return points;
}`,
  build_brain: `// How big is the brain?
// One number per layer: its neurons.
// 1 to 4 layers, up to 64 neurons each.
// Bigger is smarter, but slower to teach.
function build_brain() {
  return [6];
}`,
  drive: `// Turn the three brain outputs into commands.
// steer:    -1 = full left,  1 = full right
// throttle: -1 = full brake, 1 = full gas
// boost:    0 to 1 fires the thrusters. They
// push up and forward, and burn fuel. This
// car never does. Try boost: outputs[2]
function drive(outputs, car) {
  let throttle = outputs[1];
  // Grandma mode: no gas above this speed.
  if (car.speed() > 12) throttle = Math.min(throttle, 0);
  return {
    steer: outputs[0],
    throttle: throttle,
    boost: 0,
  };
}`,
  activation: `// How strongly does a neuron fire?
// x: all the neuron received, added up.
function activation(x) {
  return Math.tanh(x);
}`,
  update_weight: `// How does each connection learn?
// slope: which way makes the mistake bigger.
// We take a small step the other way (SGD).
// memory: a notebook for this connection.
// Not used here, but better formulas do.
function update_weight(weight, slope, memory) {
  const rate = 0.02;
  return weight - rate * slope;
}`,
};
const READY = {
  map_inputs: { Sample: STARTER.map_inputs }, reward: { Sample: STARTER.reward }, build_brain: { Sample: STARTER.build_brain },
  drive: { Sample: STARTER.drive },
  activation: {
    tanh: STARTER.activation,
    ReLU: `// ReLU: silent below zero, louder above it.
function activation(x) {
  return Math.max(0, x);
}`,
    Sine: `// Sine: goes up and down. Strange, but legal.
function activation(x) {
  return Math.sin(x);
}`,
  },
  update_weight: {
    Adam: `// Adam: every connection finds its own step.
// slope: which way makes the mistake bigger.
// memory: a notebook for this connection.
function update_weight(weight, slope, memory) {
  const rate = 0.0005;
  memory.t = (memory.t || 0) + 1;
  memory.mean = 0.9 * (memory.mean || 0) + 0.1 * slope;
  memory.size = 0.999 * (memory.size || 0) + 0.001 * slope * slope;
  const mean = memory.mean / (1 - 0.9 ** memory.t);
  const size = memory.size / (1 - 0.999 ** memory.t);
  return weight - rate * mean / (Math.sqrt(size) + 0.00001);
}`,
    Momentum: `// Momentum: a heavy ball rolling downhill.
function update_weight(weight, slope, memory) {
  const rate = 0.01;
  memory.speed = 0.9 * (memory.speed || 0) + slope;
  return weight - rate * memory.speed;
}`,
    SGD: STARTER.update_weight,
  },
};
const HELP = [
  ['car.speed()', 'Metres per second, 0 to 30'],
  ['car.distance(30)', 'Metres to the wall or rock in that direction, up to 40. 0 is ahead, -90 left, 90 right'],
  ['car.goal_distance()', 'Metres to the next gate. goal_distance(1) is the gate after that'],
  ['car.goal_angle()', 'Degrees to the next gate. Negative is left. goal_angle(1) also works'],
  ['car.goal_visible()', 'true if no wall is in the way of the next gate'],
  ['car.wall_distance()', 'Metres to the closest side of the track'],
  ['car.obstacle(0)', 'Metres to a rock in that direction, ignoring walls. 40 if there is none'],
  ['car.hole_ahead()', 'Metres until the road is missing, up to 40'],
  ['car.slope()', 'Degrees uphill (positive) or downhill'],
  ['car.on_ground()', 'false while flying'],
  ['car.height()', 'Metres above the road'],
  ['car.fuel()', 'Thruster fuel, 0 to 1. It refills on the road'],
  ['car.boost()', 'Your last boost command, 0 to 1'],
  ['car.steering()', 'Your last steering command, -1 to 1'],
  ['car.throttle()', 'Your last throttle command, -1 to 1'],
  ['car.progress()', 'Metres gained along the track in this step. Negative if going back'],
  ['car.passed_gate()', 'true at the moment you cross a gate'],
  ['car.finished_lap()', 'true at the moment you complete a lap'],
  ['car.crashed()', 'true at the moment you hit a wall'],
  ['car.gates()', 'Gates crossed in this run'],
  ['car.time()', 'Seconds since this run started'],
];
if (typeof module !== 'undefined') module.exports = { STARTER, READY, HELP };
