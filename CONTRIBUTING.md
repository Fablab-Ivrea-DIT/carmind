# Costruire su CarMind

Puoi aggiungere quasi tutto con un file solo. Scegli da dove partire:

| Voglio aggiungere | Cambio | Devo saper programmare? |
|---|---|---|
| Il mio cervello | un file in [`brains/`](brains/README.md) | No |
| Una pista | un file in [`tracks/`](tracks/README.md) | No, sono numeri |
| Una missione | [`prototype/missions.js`](prototype/missions.js) | Poco |
| Una versione pronta di una funzione | `READY` in [`prototype/starter.js`](prototype/starter.js) | Un po' |
| Una domanda da fare alla macchina | `engine.js` e `starter.js` | Sì |
| Un modo nuovo di disegnare | `index.html`, `city.js`, `light.js` o `cockpit.js` | Sì |

Hai trovato un errore o hai un'idea? [Apri una issue](https://github.com/Fablab-Ivrea-DIT/carmind/issues/new/choose).

## Provare il gioco sul tuo computer

1. Scarica il progetto, con `git clone` o con **Code → Download ZIP**.
2. Apri `prototype/index.html` nel browser. Non c'è niente da installare.
3. Cambia un file, ricarica la pagina.

Serve [Node](https://nodejs.org) 22 o più recente solo per i controlli, e per far entrare nel gioco una pista o un
cervello nuovi: `node tools/catalog.mjs`. Senza Node, apri la pull request: i controlli li fa GitHub.

## Che cosa c'è in ogni file

| File | Che cosa fa |
|---|---|
| `prototype/engine.js` | Piste, macchine, codice dei giocatori, allenamento. Non tocca mai la pagina, quindi gira anche in Node |
| `prototype/index.html` | La pagina: pannelli, telecamera, disegno della strada e delle macchine |
| `prototype/missions.js` | Le missioni: testi, pulsanti e quando sono fatte |
| `prototype/starter.js` | Il codice da cui partono i giocatori, le versioni pronte, l'elenco delle domande |
| `prototype/pen.js` | Disegna con la scheda grafica, con gli stessi comandi di un canvas |
| `prototype/city.js` | Città e montagne |
| `prototype/light.js` | La luce, e le ombre delle macchine |
| `prototype/cockpit.js` | La vista in prima persona |
| `prototype/start.js` | Il menu ☰ e i modelli salvati nel browser |
| `prototype/tournament.js` | Le [gare](GARE.md): limiti, regole e pagina di chi partecipa |
| `prototype/show.js` | La pagina di chi organizza e di chi guarda |
| `prototype/link.html` | L'unica parte che usa la rete: collega i browser di una gara e non esegue mai codice dei giocatori |
| `prototype/catalog.js` | Piste e cervelli raccolti. Lo scrive `tools/catalog.mjs`: non si modifica a mano |
| `prototype/*check.mjs`, `browsers.mjs` | I controlli |
| `tools/` | `catalog.mjs` controlla piste e cervelli, `referee.mjs` fa guidare i cervelli, `relay.mjs` è una casella postale per le gare |
| `tools/tracks/` | I programmi che creano le piste dai luoghi veri |

La pagina manda al motore il codice del giocatore, e riceve di continuo la posizione delle macchine.

## Aggiungere una missione

Copia una missione in `missions.js` e cambiala. L'inizio del file spiega ogni valore.

    { id:'monza', title:'Il re di Monza', task:'Finisci Monza.',
      go:[['Usa questa pista', 'tracks:monza'], ['Allena', 'train']], ...tracksDone('monza'),
      more:['Il rettilineo è lungo: il difficile è frenare in tempo.'] },

- `done` deve guardare una cosa successa davvero, non un pulsante premuto.
- `task` dice che cosa fare in una o due frasi. `more` spiega il perché a chi è curioso.
- Non cambiare l'`id` di una missione che esiste: il browser ricorda con quello chi l'ha già fatta.

Controllo: `node prototype/check.mjs google-chrome missions`

## Aggiungere una domanda per la macchina

1. In `engine.js` cerca `const car = Object.freeze({` e aggiungi la funzione. `cur` è la macchina che sta chiedendo.
2. In `starter.js` aggiungi una riga a `HELP`, con la spiegazione in italiano: compare sotto l'editor.

Per esempio, quanto è larga la strada in quel punto:

    road_width: () => 2 * cur.L.half[index(cur.L, cur.s)],

Una domanda deve rispondere sempre con un numero, o con `true` e `false`. Non deve poter cambiare niente.

Controllo: `node prototype/physics-check.mjs`

## Le regole

Quelle del gioco sono in [PROJECT.md](PROJECT.md#regole-che-non-si-rompono). Per chi lo costruisce:

- Nessuna libreria e nessuna compilazione.
- I testi sullo schermo e i documenti sono in italiano semplice. I nomi delle funzioni e i commenti nel motore in inglese.
- Solo dati con una licenza aperta. Scrivi da dove vengono in `credits`.
- Usa un soprannome: tutto quello che è qui è pubblico.

## Mandare la tua modifica

1. Premi **Fork** in alto su GitHub: è la tua copia del progetto. Se fai parte del Fablab puoi usare un ramo.
2. Fai la modifica, una cosa sola per volta.
3. Lancia i controlli che ti servono. L'elenco completo è nel [README](README.md#controlli-node-22-o-più-recente).
4. Apri la pull request e scrivi che cosa mancava e perché la tua modifica lo risolve.

GitHub prova il gioco in Chrome, Firefox, Edge e Safari. Se è la tua prima volta, i controlli partono dopo che qualcuno
del Fablab li ha approvati. Se qualcosa diventa rosso, premi **Details** per leggere che cosa non va. Quando è tutto
verde qualcuno del Fablab guarda e unisce, e dopo un paio di minuti la tua modifica è nel
[gioco](https://fablab-ivrea-dit.github.io/carmind/).

## Idee per cominciare

- Una pista che assomiglia a una strada che conosci.
- Un editor per disegnare le piste con il mouse.
- I suoni: motori, propulsori, incidenti.
- Un cervello che finisce Caos.

## Licenza

Quello che aggiungi esce con la stessa licenza del progetto, la [GPL 3](LICENSE).
