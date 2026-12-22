# CarMind

[![Controlla](https://github.com/Fablab-Ivrea-DIT/carmind/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/Fablab-Ivrea-DIT/carmind/actions/workflows/check.yml)

Scrivi il cervello di una macchina in poche piccole funzioni, premi Allena e guarda 64 macchine che imparano a guidare.
Poi sfida i tuoi amici. Un progetto del [Fablab Ivrea](https://www.fablabivrea.com).

**Gioca: <https://fablab-ivrea-dit.github.io/carmind/>**. Niente da installare. Funziona con Chrome, Edge,
Firefox e Safari, anche sul telefono: lì guidi con i pulsanti sullo schermo.

Funziona anche senza internet: scarica il progetto e apri `prototype/index.html`.

## Che cosa scrivi

| Funzione | Decidi tu |
|---|---|
| `map_inputs(car)` | Che cosa sa la macchina: una lista di numeri per il cervello |
| `reward(car)` | Chi guida bene: punti, 20 volte al secondo |
| `build_brain()` | Quanto è grande il cervello: `[16, 16]` sono due strati da 16 neuroni |
| `drive(outputs, car)` | Come le tre uscite del cervello diventano sterzo, gas e propulsori |
| `activation(x)` | Come si accende un neurone |
| `update_weight(weight, slope, memory)` | Come impara ogni collegamento (Adam, Momentum e SGD sono già pronti) |

Alla macchina puoi chiedere cose come `car.distance(30)`, `car.goal_angle()` o `car.hole_size()`. L'elenco completo è
sotto l'editor.

## Dove sono le cose

- [PROJECT.md](PROJECT.md): che cos'è il gioco, le sue regole, che cosa manca
- [NOTES.md](NOTES.md): perché è fatto così, quanto impara in fretta, quanto è fluido
- [tracks/](tracks/README.md): le piste, un file per una, e **come aggiungere la tua**
- [brains/](brains/README.md): i cervelli che tutti possono sfidare, e **come aggiungere il tuo**
- [3D.md](3D.md): come funzionano giri della morte, salti, buchi, massi e propulsori
- [CLAUDE.md](CLAUDE.md): come lavorarci, per persone e assistenti AI
- `prototype/engine.js`: macchine, codice dei giocatori e allenamento. `starter.js`: il codice di partenza.
  `index.html`: la pagina. `city.js`: disegna le città. `cockpit.js`: disegna la vista in prima persona
- `prototype/catalog.js`: piste e cervelli raccolti da `tools/catalog.mjs`. Non si modifica a mano. Il sito
  lo rifà a ogni pubblicazione; sul tuo computer, per vedere le ultime piste, lancia `node tools/catalog.mjs`

## Controlli (Node 22 o più recente)

    node tools/catalog.mjs                       # controlla piste e cervelli, e li mette nel gioco
    node tools/referee.mjs                       # fa guidare ogni cervello su ogni pista
    node prototype/train-check.mjs errors        # gli errori dei giocatori danno messaggi utili
    node prototype/train-check.mjs tracks        # larghezze e curve di ogni pista
    node prototype/physics-check.mjs             # colline, buchi, giri della morte, propulsori e sensi
    node prototype/train-check.mjs good curvy    # 40 s di allenamento vero
    node prototype/check.mjs                     # usa tutta la pagina in Chrome, salva le immagini in prototype/shots/

    node prototype/check.mjs google-chrome phone # la pagina su telefoni e tablet, con le dita
    node prototype/browsers.mjs firefox geckodriver   # una visita più corta con un altro browser

`check.mjs` da solo è lento. `check.mjs google-chrome speed` e `check.mjs google-chrome play` sono le sue due metà, e
possono girare insieme.

## Licenza

[GPL 3](LICENSE): puoi usare, cambiare e condividere CarMind. Se distribuisci una tua versione, condividi anche il suo
codice, con la stessa licenza.

I dati delle mappe hanno le loro: Ivrea è © OpenStreetMap contributors
([ODbL](https://www.openstreetmap.org/copyright)), le sue altezze vengono da
[TINITALY](https://doi.org/10.13127/tinitaly/1.1), INGV (CC BY 4.0), Monza, Spa e Interlagos vengono da f1-circuits
([MIT](spikes/tracks/LICENSE-f1-circuits.md)).
