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
  map_inputs: { Sample: STARTER.map_inputs, 'Sample 3D': `// A first look at the world in 3D.
// It sees one gate, one hole and one rock.
// Is that enough? See the list below.
function map_inputs(car) {
  return [
    car.speed(),
    car.distance(-45),
    car.distance(45),
    car.goal_angle(),
    car.goal_pitch(),
    car.hole_distance(),
    car.hole_size(),
    car.rock_distance(),
    car.rock_side(),
    car.height(),
    car.fuel(),
  ];
}` }, reward: { Sample: STARTER.reward }, build_brain: { Sample: STARTER.build_brain },
  drive: { Sample: STARTER.drive, 'With boost': `// The brain also fires the thrusters.
// It wastes a lot of fuel: when is boost
// really worth it?
function drive(outputs, car) {
  return {
    steer: outputs[0],
    throttle: outputs[1],
    boost: outputs[2],
  };
}` },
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
  ['Laser: point it anywhere'],
  ['car.distance(30, 0)', 'Metres to a wall, a rock or the road, up to 40. First angle: -90 left, 0 ahead, 90 right. Second: up (+) or down (-)'],
  ['What is coming. Add (1) for the one after, (2)...'],
  ['car.goal_distance()', 'Metres to the next gate'],
  ['car.goal_angle()', 'Degrees left (-) or right (+) to the gate'],
  ['car.goal_pitch()', 'Degrees up (+) or down (-) to the gate'],
  ['car.goal_visible()', 'true if no wall or rock is in the way'],
  ['car.hole_distance()', 'Metres to the next hole. 0 while over it, 100 if there is none'],
  ['car.hole_size()', 'Metres you must jump. While over it: metres still to go'],
  ['car.rock_distance()', 'Metres to the next rock. 100 if there is none'],
  ['car.rock_side()', 'How far the rock is to your left (-) or right (+), in metres'],
  ['How the car is moving'],
  ['car.speed()', 'Metres per second. 30 by engine, more with thrusters'],
  ['car.rising()', 'Metres per second up (+) or down (-)'],
  ['car.slope()', 'Degrees uphill (+) or downhill (-). slope(20) is the road 20 metres ahead'],
  ['car.upright()', '1 is normal, 0 is on a side, -1 is upside down'],
  ['car.on_ground()', 'false while flying'],
  ['car.height()', 'Metres above the road'],
  ['car.fuel()', 'Thruster fuel, 0 to 1. It refills on the road'],
  ['Your last commands'],
  ['car.steering()', '-1 to 1'],
  ['car.throttle()', '-1 to 1'],
  ['car.boost()', '0 to 1'],
  ['What just happened. Good for rewards'],
  ['car.progress()', 'Metres gained along the track in this step. Negative if going back'],
  ['car.passed_gate()', 'true at the moment you cross a gate'],
  ['car.finished_lap()', 'true at the moment you complete a lap'],
  ['car.crashed()', 'true at the moment you hit something or fall'],
  ['car.gates()', 'Gates crossed in this run'],
  ['car.time()', 'Seconds since this run started'],
];
if (typeof module !== 'undefined') module.exports = { STARTER, READY, HELP };
