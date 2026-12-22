# Perché CarMind è fatto così

## Le scelte

Le regole del gioco sono in [PROJECT.md](PROJECT.md). Qui c'è il perché di qualche scelta tecnica.

- **PPO è già scritto**, con la retropropagazione: è la parte più lunga e meno divertente. Il giocatore decide tutto il
  resto.
- **La macchina sente distanze, come con dei laser.** Un'immagine a colori chiederebbe una rete molto più grande, e
  imparare è la parte lenta.
- **I punti possono avere qualsiasi grandezza:** il motore li riscala.
- **Per una gara basta un file.** GitHub serve solo per far entrare un cervello o una pista nel gioco di tutti.

## Quanto ci mette a imparare

Misurato sul portatile di sviluppo, con 64 macchine. Su un portatile del fablab è ancora da provare.

Il codice di esempio è lento apposta. "Regolato" è la ricetta `good` in `prototype/train-check.mjs`.

| Pista | Esempio: giro in gara | Regolato: giro in gara |
|---|---|---|
| Cerchio | da 25 a 27 s | circa 12 s |
| Curve | da 32 a 36 s | circa 18 s |
| Quadrifoglio | 34 s | 19 s |
| Clessidra | 34 s | 16 s |
| Monza | 52 s | 25 s |

- A velocità normale il codice di esempio fa il primo giro sul Cerchio in circa mezzo minuto, e su Curve in circa tre.
- Un solo cervello può guidare su più piste.
- Una rete grande impara più piano: più del 90% del tempo se ne va nei suoi calcoli.
- Su Spa e Interlagos la ricetta regolata va troppo forte ed esce. Con un limite di velocità, un cervello allenato su
  Interlagos finisce tutte le sette piste piatte.
- `brains/esempio.brain` è il codice di esempio allenato 45 secondi. Finisce Cerchio, Curve, Quadrifoglio e Colline.
- Gli altri cervelli in `brains/` si sono allenati sette minuti alla velocità massima. Stambecco usa i propulsori e
  finisce 12 piste, Grillo è il più veloce e ne finisce 10, Tartaruga va piano e ne finisce 9.
- Nessuno di loro finisce Caos, le due piste di Ivrea o le tre montagne. Stambecco e Tartaruga arrivano alla porta 104
  su 139 delle Officine H.
- Sulle montagne quei cervelli non si sono mai allenati. Lo script di `prototype/physics-check.mjs` le finisce tutte e
  tre.

## Quanto è fluido

Misurato sullo stesso portatile, in Chrome.

- Tutte e diciotto le piste insieme: circa 40 immagini al secondo.
- Le Officine H in prima persona: circa 50 immagini al secondo.
- Le montagne: dall'alto tra 35 e 50 immagini al secondo, dietro alla macchina e in prima persona circa 60.
- Se il computer non ce la fa, la pagina toglie dettagli da sola.

## Da dove vengono le piste vere

- Monza, Spa e Interlagos: [f1-circuits](https://github.com/bacinger/f1-circuits) (MIT), rimpicciolite da
  `tools/tracks/fit.py`. Le strettoie sono inventate.
- Ivrea: OpenStreetMap e TINITALY. Grand Canyon, Vesuvio e Streif: altezze misurate dagli istituti geografici.
  [tracks/README.md](tracks/README.md) dice che cosa è vero e che cosa no.

L'idea del gioco viene dalla [macchina volante di Code Bullet](https://www.youtube.com/watch?v=jnKVe2eIlGo).
