// Il codice da cui partono i giocatori, le versioni pronte delle funzioni più difficili e l'elenco delle domande per la macchina.
const STARTER = {
  map_inputs: `// Che cosa sa la tua macchina?
// Restituisci una lista di numeri per il
// cervello. Questa è quasi cieca: sente solo
// la sua velocità e due muri.
// Che altro servirebbe? Guarda l'elenco sotto.
function map_inputs(car) {
  return [
    car.speed(),
    car.distance(-45),
    car.distance(45),
  ];
}`,
  reward: `// Chi guida bene? Lo decidi tu!
// Gira 20 volte al secondo e dà dei punti:
// positivi = "fallo ancora"
// negativi = "non farlo"
// Questo maestro odia gli incidenti e non
// chiede mai di andare veloce.
function reward(car) {
  let points = 0;
  points += car.progress();
  if (car.crashed()) points -= 100;
  return points;
}`,
  build_brain: `// Quanto è grande il cervello?
// Un numero per strato: i suoi neuroni.
// Da 1 a 4 strati, fino a 64 neuroni l'uno.
// Più grande è più furbo, ma impara più piano.
function build_brain() {
  return [6];
}`,
  drive: `// Trasforma le tre uscite del cervello in comandi.
// steer:    -1 = tutto a sinistra, 1 = a destra
// throttle: -1 = freno, 1 = acceleratore
// boost:    da 0 a 1 accende i propulsori:
// spingono in su e in avanti, e consumano
// carburante. Questa macchina non li usa mai.
// Prova con boost: outputs[2]
function drive(outputs, car) {
  let throttle = outputs[1];
  // Modalità nonna: oltre questa velocità niente gas.
  if (car.speed() > 12) throttle = Math.min(throttle, 0);
  return {
    steer: outputs[0],
    throttle: throttle,
    boost: 0,
  };
}`,
  activation: `// Quanto si accende un neurone?
// x: tutto quello che ha ricevuto, sommato.
function activation(x) {
  return Math.tanh(x);
}`,
  update_weight: `// Come impara ogni collegamento?
// slope: da che parte l'errore cresce.
// Facciamo un passetto dall'altra (SGD).
// memory: un quaderno per questo collegamento.
// Qui non serve, ma le formule migliori lo usano.
function update_weight(weight, slope, memory) {
  const rate = 0.02;
  return weight - rate * slope;
}`,
};
const READY = {
  map_inputs: { Esempio: STARTER.map_inputs, 'Esempio 3D': `// Un primo sguardo al mondo in 3D.
// Vede una porta, un buco e un masso.
// Basterà? Guarda l'elenco sotto.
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
}` }, reward: { Esempio: STARTER.reward }, build_brain: { Esempio: STARTER.build_brain },
  drive: { Esempio: STARTER.drive, 'Con propulsori': `// Il cervello accende anche i propulsori.
// Spreca molto carburante: quando vale
// davvero la pena di usarli?
function drive(outputs, car) {
  return {
    steer: outputs[0],
    throttle: outputs[1],
    boost: outputs[2],
  };
}` },
  activation: {
    tanh: STARTER.activation,
    ReLU: `// ReLU: muta sotto lo zero, sempre più forte sopra.
function activation(x) {
  return Math.max(0, x);
}`,
    Seno: `// Seno: va su e giù. Strano, ma permesso.
function activation(x) {
  return Math.sin(x);
}`,
  },
  update_weight: {
    Adam: `// Adam: ogni collegamento trova il suo passo.
// slope: da che parte l'errore cresce.
// memory: un quaderno per questo collegamento.
function update_weight(weight, slope, memory) {
  const rate = 0.0005;
  memory.t = (memory.t || 0) + 1;
  memory.mean = 0.9 * (memory.mean || 0) + 0.1 * slope;
  memory.size = 0.999 * (memory.size || 0) + 0.001 * slope * slope;
  const mean = memory.mean / (1 - 0.9 ** memory.t);
  const size = memory.size / (1 - 0.999 ** memory.t);
  return weight - rate * mean / (Math.sqrt(size) + 0.00001);
}`,
    Momentum: `// Momentum: una palla pesante che rotola in discesa.
function update_weight(weight, slope, memory) {
  const rate = 0.01;
  memory.speed = 0.9 * (memory.speed || 0) + slope;
  return weight - rate * memory.speed;
}`,
    SGD: STARTER.update_weight,
  },
};
const HELP = [
  ['Laser: puntalo dove vuoi'],
  ['car.distance(30, 0)', 'Metri fino a un muro, un palazzo, un masso o la strada, al massimo 40. Primo angolo: -90 sinistra, 0 avanti, 90 destra. Secondo: in su (+) o in giù (-)'],
  ['Che cosa arriva. Scrivi (1) per quello dopo, (2)...'],
  ['car.goal_distance()', 'Metri fino alla prossima porta'],
  ['car.goal_angle()', 'Gradi a sinistra (-) o a destra (+) verso la porta'],
  ['car.goal_pitch()', 'Gradi in su (+) o in giù (-) verso la porta'],
  ['car.goal_visible()', 'true se non ci sono muri, palazzi o massi in mezzo'],
  ['car.hole_distance()', 'Metri fino al prossimo buco. 0 se ci sei sopra, 100 se non ce ne sono'],
  ['car.hole_size()', 'Metri da saltare. Se ci sei sopra: quanti ne mancano'],
  ['car.rock_distance()', 'Metri fino al prossimo masso. 100 se non ce ne sono'],
  ['car.rock_side()', 'Quanti metri il masso è alla tua sinistra (-) o destra (+)'],
  ['car.bump_distance()', 'Metri fino al prossimo dosso. Sopra i 12 metri al secondo ti fa saltare. 100 se non ce ne sono'],
  ['Come si muove la macchina'],
  ['car.speed()', 'Metri al secondo. 30 con il motore, di più con i propulsori'],
  ['car.rising()', 'Metri al secondo in su (+) o in giù (-)'],
  ['car.slope()', 'Gradi in salita (+) o in discesa (-). slope(20) è la strada 20 metri più avanti'],
  ['car.upright()', '1 è dritta, 0 è su un fianco, -1 è a testa in giù'],
  ['car.on_ground()', 'false mentre vola'],
  ['car.height()', 'Metri sopra la strada'],
  ['car.fuel()', 'Carburante dei propulsori, da 0 a 1. Si ricarica sulla strada'],
  ['I tuoi ultimi comandi'],
  ['car.steering()', 'Sterzo, da -1 a 1'],
  ['car.throttle()', 'Gas o freno, da -1 a 1'],
  ['car.boost()', 'Propulsori, da 0 a 1'],
  ['Che cosa è appena successo. Utile per i punti'],
  ['car.progress()', 'Metri fatti lungo la pista in questo istante. Negativi se torna indietro'],
  ['car.passed_gate()', 'true nel momento in cui attraversi una porta'],
  ['car.finished_lap()', 'true nel momento in cui completi un giro'],
  ['car.crashed()', 'true nel momento in cui sbatti o cadi'],
  ['car.gates()', 'Porte attraversate in questo tentativo'],
  ['car.time()', 'Secondi dall\'inizio di questo tentativo'],
];
if (typeof module !== 'undefined') module.exports = { STARTER, READY, HELP };
