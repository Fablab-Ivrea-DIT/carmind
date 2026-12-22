# CarMind: appunti e scelte messe in discussione

2026-12-22. Accompagna [PROJECT.md](PROJECT.md).

## La prova di velocità

Il piano si regge su un'ipotesi: JavaScript semplice riesce ad allenare una macchina abbastanza in fretta da essere
divertente. Quindi l'abbiamo misurato. `spikes/ppo-speed/ppo.mjs` è PPO senza librerie, un solo thread, 64 macchine, due
strati nascosti. La macchina vede la sua velocità, le prossime due porte e 7 raggi di distanza, e controlla sterzo e
gas. Nelle curve strette deve frenare. La matematica è stata confrontata con gradienti numerici. Ogni prova è durata 40
secondi.

| Pista | Neuroni per strato | Passo di apprendimento | Seme | Primo giro intero dopo | Passi-macchina | Lo stesso, visto a 1x | Giro migliore |
|---|---|---|---|---|---|---|---|
| Cerchio | 32 | 0,0003 | 1 | 6 s | 74k | 58 s | 12,9 s |
| Cerchio | 32 | 0,0003 | 2 | 8 s | 90k | 70 s | 12,9 s |
| Cerchio | 32 | 0,0003 | 3 | 8 s | 90k | 70 s | 12,9 s |
| Curve | 32 | 0,0003 | 1 | 14 s | 147k | 115 s | 17,8 s |
| Curve | 32 | 0,0003 | 2 | 12 s | 131k | 102 s | 17,9 s |
| Curve | 32 | 0,0003 | 3 | 13 s | 139k | 109 s | 18,0 s |
| Curve | 64 | 0,0003 | 1 | 35 s | 123k | 96 s | 21,9 s |
| Curve | 32 | 0,03 (troppo) | 1 | 8 s | 82k | 64 s | 19,3 s, instabile |

"Visto a 1x" è calcolato: 64 macchine x 20 passi al secondo = 1.280 passi-macchina al secondo. Non conta le pause per
imparare, circa 0,7 s ogni 6,4 s di guida con 32 neuroni.

Che cosa ci dice:

- **Può essere tutto dal vivo.** A velocità normale uno sciame impara la pista Curve in circa due minuti. Nessun
  allenamento nascosto.
- **Le scelte contano.** Il cervello da 64 neuroni andava circa 3 volte più piano ed era indietro dopo 40 s. Il passo
  troppo grande ha fatto il giro presto, poi continuava a dimenticare: 22 controlli su 49 con un giro completo, contro
  36-38 con il passo normale.
- **La parte lenta è imparare**, più del 90% del tempo. Piste più ricche costano poco; cervelli più grandi no.

Che cosa non ci dice:

- Girava in Node su un portatile veloce, senza grafica. **I portatili del fablab non sono stati provati**, quindi M0 deve
  girare su uno di quelli.
- Qui non c'è niente su immagini da telecamera, ostacoli o salti.
- Le due righe con un solo seme sono indizi, non risultati.

## I punti inventati dai giocatori funzionano?

`prototype/train-check.mjs` allena il motore vero senza grafica: 64 macchine, `[16, 16]`, 40 secondi sulla pista Curve.
I punti vengono riscalati nel motore, quindi i giocatori possono usare i numeri che vogliono.

Macchine che partono dalla linea di partenza, come nel gioco:

| Punti | Piste | Primo giro | Visto a 1x | Giro in gara |
|---|---|---|---|---|
| Strada fatta, porte, penalità per gli incidenti | Curve, 2 prove | 5 e 9 s | 134 e 211 s | 18,7 e 17,5 s |
| Solo porte | Curve | 9 s | 237 s | 18,3 s |
| Strada fatta, porte, penalità per gli incidenti | Cerchio | 2 s | 64 s | 12,5 s |
| Strada fatta, porte, penalità per gli incidenti | Le prime tre insieme | 9 s | 250 s | 12,6, 19,5 e 18,7 s |

Una versione precedente spargeva le macchine lungo la pista. Prove singole fatte così, non ripetute dalla partenza:

- Hanno imparato a fare il giro: punti enormi (100.000 al metro), solo velocità, Momentum, SGD, ReLU, seno.
- Mai un giro sulla pista Curve in 40 s: solo un premio a giro finito (troppo raro), e solo una penalità per gli incidenti.

Quindi: **un solo cervello può guidare su più piste**, e quasi tutti i punti ragionevoli funzionano. Un cervello veloce
allenato solo sul Cerchio non finiva le altre; l'esempio lento spesso sì. Partire tutti da una linea è giusto da vedere,
ma si impara più piano che partendo sparsi (prima erano 3-6 s).

### Il codice di esempio

Lento apposta: come ingressi due muri e la velocità, 6 neuroni, SGD semplice e un limite di velocità nascosto in
`drive()`. Due prove per pista, 20 s l'una, viste a 1x. "Regolato" è la ricetta `good` in `train-check.mjs`.

| Pista | Esempio: primo giro dopo | Esempio: giro in gara | Regolato: giro in gara |
|---|---|---|---|
| Cerchio | 26 e 38 s | da 25 a 27 s | circa 12 s |
| Curve | 166 s, due volte | da 32 a 36 s | circa 18 s |
| Quadrifoglio | 205 e 307 s | 34 s; in una prova l'ultimo cervello è uscito di pista | 19 s |

## Le sette piste piatte

Monza, Spa e Interlagos sono circuiti veri, rimpiccioliti da `spikes/tracks/fit.py` a partire da
[f1-circuits](https://github.com/bacinger/f1-circuits) (MIT). Le curve strette sono arrotondate e la larghezza è nostra:
da Clessidra in poi ci sono strettoie. Abbiamo provato Monaco, ma a questa misura si accavalla.

Una prova per casella, da 45 a 58 s di allenamento da zero, con le ricette di `train-check.mjs`. Giro in gara alla fine:

| Pista | Punto più stretto | Regolato, veloce | Regolato, con limite di velocità | Codice di esempio |
|---|---|---|---|---|
| Clessidra | 3,6 m | 16,4 s | non allenato lì | 33,6 s |
| Monza | 4,8 m | 24,9 s | non allenato lì | 52,1 s |
| Spa | 4,2 m | mai finita | non allenato lì | non allenato lì |
| Interlagos | 3,6 m | mai finita | 80,6 s | non allenato lì |

Il cervello allenato su Interlagos con il limite di velocità ha poi finito tutte e sette le piste. Quindi quelle
difficili sono possibili, ma per andarci veloci serve qualcosa di meglio della nostra ricetta. È la sfida per i giocatori.

## Scelte messe in discussione

**Menu → codice** (deciso dopo il primo prototipo). Scrivere funzioni è la parte divertente. JavaScript, perché gira
nella pagina a piena velocità senza scaricare niente: `update_weight()` viene chiamata centinaia di migliaia di volte per
ogni aggiornamento del cervello.

**Pull request → prima i file dei cervelli.** Per una gara servono file, non GitHub. Dove sono diverse, questa risposta
sostituisce le due qui sotto su Actions e pull request: ora una macchina contiene codice, quindi l'arbitro esegue davvero
codice scritto da sconosciuti.

**Unity o Godot → nessuno dei due. Una pagina web.**
Unity non è open source, e rompe un requisito. Godot lo è, e sarebbe bellissimo, ma dovremmo comunque scrivere noi la
parte che impara, e la gente modificherebbe un progetto Godot invece di aprire un link. L'aspetto al neon e il 3D si
fanno dentro la pagina.

**Allenare in GitHub Actions → no. Allenare nel browser.**
Con Actions fai push, aspetti e leggi un log. Uccide il divertimento e rompe "devono vedere la simulazione". Actions
resta utile come **arbitro**: fa rigirare un cervello finito e pubblica il tempo ufficiale.

**Fork o pull request → nessuna delle due per giocare, una pull request per gareggiare.**
Chiedere un account GitHub prima che la prima macchina si muova farebbe scappare la gente. Un cervello è un file di dati,
quindi l'arbitro non esegue mai codice di uno sconosciuto. Deve comunque controllare dimensione e forma del file.

**"Scegliere tra formule di retropropagazione" → due scelte separate.**
La retropropagazione è un solo metodo: calcola da che parte spingere ogni collegamento. Quello che si può scegliere è:
- l'**ottimizzatore**, cioè come spingere: SGD, Momentum, Adam;
- il **metodo di allenamento**, cioè da che cosa imparare: PPO, policy gradient semplice, evoluzione.
Si parte con PPO e i tre ottimizzatori. L'evoluzione è un buon secondo metodo: facile da spiegare e bella da guardare.

**Mancava nell'elenco: i punti.**
Sono probabilmente la manopola più divertente. Premia troppo la velocità e le macchine si tuffano nei muri; dimentica la
penalità per gli incidenti e smettono di preoccuparsene. I giocatori vedranno la macchina fare quello che hanno chiesto,
non quello che intendevano.

**Telecamera → dopo. Telecamera di profondità → subito, come laser.**
Una telecamera di profondità è un insieme di distanze: costa poco ed è facile da disegnare come raggi laser. Un'immagine
a colori ha bisogno di una rete molto più grande, e imparare è già la parte lenta. Dovrebbe essere un livello avanzato,
dopo una sua prova di velocità.

**"Libero o ostruito" → teniamolo, ma sulle prime piste non serve.**
Senza ostacoli la risposta è quasi sempre "libero". Comincia a contare con i massi.

**"Prima l'infrastruttura" → prima una fetta sottile.**
Un simulatore generico costruito prima che una macchina guidi tende a crescere nella direzione sbagliata. M0 è una pista,
un cervello e una bella schermata. I pannelli vengono dopo.

**Prima in 2D → fisica piatta, immagine 3D.**
La fisica piatta tiene veloce l'apprendimento. Disegnarla in 3D costa poco ed evita di rifare la grafica per i salti.

**JavaScript semplice, non TypeScript o Python.**
TypeScript è più sicuro, ma va compilato. Python è più amichevole, ma va installato o rende pesante la pagina. Con
JavaScript semplice modifichi un file, ricarichi e vedi il cambiamento. Se il codice cresce molto possiamo ripensarci.

## Rischi principali

| Rischio | Piano |
|---|---|
| I portatili del fablab sono troppo lenti per la grafica o l'apprendimento | Provare a M0. Meno macchine, meno effetti, modalità "leggera" |
| I giocatori scelgono valori che non imparano mai, e lasciano perdere | Buoni esempi, più suggerimenti come "si schiantano tutte alla porta 3" |
| I punteggi cambiano un po' da un browser all'altro | Conta solo il tempo dell'arbitro |
| Il progetto cresce troppo presto verso le macchine volanti | Ogni tappa va mostrata alla gente prima di iniziare la successiva |

## Lavorarci insieme

Il posto comune è il repo su GitHub: ognuno lo clona sul suo computer e le modifiche passano dalle pull request. Nessuno
ha bisogno di entrare nel computer di qualcun altro.

## Chi l'ha già fatto

Una ricerca veloce, non completa, non ha trovato giochi di macchine completi con l'allenamento PPO tutto nel browser.

- [3D Driving AI PPO](https://github.com/fjcollyer/3D-Driving-AI-PPO): pista in Three.js, ma si allena in un server Python
- [ppo-tfjs](https://www.npmjs.com/package/ppo-tfjs): PPO nel browser con TensorFlow.js; una libreria, non un gioco
- [Metacar](https://github.com/thibo73800/metacar): ambiente di guida 2D nel browser
- [Before Evening](https://github.com/omuryildirim/before-evening): gioco di macchine che si allena nel browser con Q-learning

L'[ispirazione originale](https://www.youtube.com/watch?v=jnKVe2eIlGo) è il video della macchina volante di Code Bullet.
È solo l'idea: non abbiamo controllato come è stato fatto.

## Ivrea, e la velocità del disegno

Le due piste di Ivrea sono grandi: 2,3 e 4,4 km, con 156 e 253 palazzi oltre a quelli famosi. Misurato sul portatile di
sviluppo, in Chrome senza schermo:

- **Preparare le mappe solo quando servono:** il motore parte in 54 ms invece di 251.
- **Dipingere le strade a riquadri**, invece che tutte in una volta: da 5,5 a 2,4 ms per disegno sulla pista delle Officine H.
- Quello che è fuori dallo schermo si salta prima di calcolarlo, e i palazzi lontani hanno meno dettagli.
- Seguendo una macchina, un disegno costa 3-5 ms; tutta la pista delle Officine H da lontano, circa 23 ms, metà per le colline.
- Con più piste insieme le colline sono a quadrati più grandi: tutte e quindici vanno a 43 immagini al secondo, invece di 28.
- Se il computer non ce la fa, la pagina toglie dettagli da sola. **Non ancora provato su un portatile del fablab.**

`brains/esempio.brain` è il codice di esempio, allenato 45 s su Cerchio e Curve (893 aggiornamenti). Finisce 4 piste su
15: Cerchio, Curve, Quadrifoglio e Colline.
