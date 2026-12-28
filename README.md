# CarMind

[![Controlla](https://github.com/Fablab-Ivrea-DIT/carmind/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/Fablab-Ivrea-DIT/carmind/actions/workflows/check.yml)

Scrivi il cervello di una macchina in poche piccole funzioni, premi Allena e guarda 64 macchine che imparano a guidare.
Poi sfida i tuoi amici. Un progetto del [Fablab Ivrea](https://www.fablabivrea.com).

**Gioca: <https://fablab-ivrea-dit.github.io/carmind/>**. Niente da installare. Funziona con Chrome, Edge,
Firefox e Safari, anche sul telefono: lì guidi con i pulsanti sullo schermo.

Funziona anche senza internet: scarica il progetto e apri `prototype/index.html`.

Diciannove missioni ti accompagnano dal primo giro fino a pubblicare il tuo cervello, tra curve, giri della morte, le
strade di Ivrea, il Grand Canyon, il Vesuvio e la discesa di Kitzbühel.

**Vuoi fare una gara?** Scegli le regole, manda un link e metti la pagina sul proiettore: mostra dal vivo i cervelli di
tutti, fino alla finale. [GARE.md](GARE.md) spiega come.

**Vuoi aggiungere qualcosa di tuo?** Una pista, un cervello, una missione: [CONTRIBUTING.md](CONTRIBUTING.md) spiega
come, passo per passo.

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

- [CONTRIBUTING.md](CONTRIBUTING.md): come costruirci sopra, e che cosa c'è in ogni file
- [GARE.md](GARE.md): organizzare una gara e partecipare
- [PROJECT.md](PROJECT.md): che cos'è il gioco, le sue regole, che cosa manca
- [NOTES.md](NOTES.md): perché è fatto così, quanto impara in fretta, quanto è fluido
- [tracks/](tracks/README.md): le piste, un file per una, e **come aggiungere la tua**
- [brains/](brains/README.md): i cervelli che tutti possono sfidare, e **come aggiungere il tuo**
- [3D.md](3D.md): come funzionano giri della morte, salti, buchi, massi e propulsori
- [CLAUDE.md](CLAUDE.md): le istruzioni per gli assistenti AI

## Controlli (Node 22 o più recente)

    node tools/catalog.mjs                       # controlla piste e cervelli, e li mette nel gioco
    node tools/referee.mjs                       # fa guidare ogni cervello su ogni pista
    node prototype/train-check.mjs errors        # gli errori dei giocatori danno messaggi utili
    node prototype/train-check.mjs tracks        # larghezze e curve di ogni pista
    node prototype/physics-check.mjs             # colline, buchi, giri della morte, propulsori e sensi
    node prototype/train-check.mjs good curvy    # 40 s di allenamento vero

    node prototype/check.mjs google-chrome play      # usa la pagina in Chrome: scrive, allena, guida, gareggia
    node prototype/check.mjs google-chrome speed     # i pulsanti della velocità
    node prototype/check.mjs google-chrome missions  # le missioni
    node prototype/check.mjs google-chrome phone     # telefoni e tablet, con le dita
    node prototype/check.mjs google-chrome draw      # ogni pista disegnata dalla scheda grafica
    node prototype/tournament-check.mjs              # due gare intere, con quattro browser
    node prototype/browsers.mjs firefox geckodriver  # una visita più corta con un altro browser

Le cinque parti di `check.mjs` possono girare insieme. Le immagini finiscono in `prototype/shots/`.

## Licenza

[GPL 3](LICENSE): puoi usare, cambiare e condividere CarMind. Se distribuisci una tua versione, condividi anche il suo
codice, con la stessa licenza.

I dati delle mappe hanno le loro licenze:

- Ivrea, la Streif e il fiume Colorado: © OpenStreetMap contributors ([ODbL](https://www.openstreetmap.org/copyright)).
- Altezze di Ivrea e del Vesuvio: [TINITALY](https://doi.org/10.13127/tinitaly/1.1), INGV (CC BY 4.0).
- Altezze del Grand Canyon (USGS 3DEP) e della Streif (DGM Österreich, data.gv.at):
  [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/).
- Monza, Spa e Interlagos: f1-circuits ([MIT](tools/tracks/LICENSE-f1-circuits.md)).
