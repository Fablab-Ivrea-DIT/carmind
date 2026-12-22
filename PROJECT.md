# CarMind: definizione del progetto

**Costruisci un cervello, metti 64 macchine in pista e guardale passare dallo sbattere ovunque al fare le gare.**

Un gioco da fablab che gira in una pagina web. I giocatori scrivono poche piccole funzioni: che cosa sente la macchina,
per che cosa prende punti, come è fatta e come impara la sua rete neurale. Premono Allena e guardano lo sciame imparare
dal vivo. Poi fanno le gare.

Stato: prototipo giocabile in `prototype/`. Motivi e misure sono in [NOTES.md](NOTES.md).

## Regole che non si rompono

1. **L'allenamento è lo spettacolo.** Le macchine sullo schermo sono quelle che stanno imparando. Niente calcoli
   nascosti dietro una barra di avanzamento.
2. **Un link, niente da installare.** Apri la pagina e la prima macchina si muove. Niente account, terminale o Python.
3. **Scrivere codice è la parte divertente.** I giocatori scrivono funzioni, non scelgono da un menu. Ognuna è corta e
   fa una cosa sola.
4. **I giocatori inventano i loro punti.** Ogni funzione parte da un esempio che funziona ma è lento apposta, così c'è
   sempre qualcosa da migliorare.
5. **Open source**, leggibile da un ragazzo curioso.
6. **Se bellezza ed efficienza litigano, vince la bellezza**, purché resti fluido su un portatile del fablab.

## Che cosa scrive il giocatore

JavaScript, nella pagina: `map_inputs(car)`, `reward(car)`, `build_brain()`, `drive(outputs, car)`, `activation(x)` e
`update_weight(weight, slope, memory)`. La retropropagazione e PPO ci sono già. Le funzioni difficili hanno versioni
pronte. `car` risponde a domande come `car.distance(30)` o `car.goal_angle()`, e non si può modificare.

Poi: **scrivi → guida tu per provare i punti → allena → guarda → cambia → gareggia.**

## Piste

Quindici: sette piatte, sei in 3D con colline, massi, buchi e giri della morte ([3D.md](3D.md)), e due nella vera Ivrea,
con i palazzi come ostacoli: la circonvallazione, e il giro che parte dal Fablab. Ognuna è un file in
[tracks/](tracks/README.md), e chiunque può aggiungerne una con una pull request. Ne spunti una o più
e ti alleni lì. Puoi cambiarle quando vuoi, anche durante l'allenamento: il cervello è lo stesso e va avanti. Le piste
spuntate si vedono una accanto all'altra e le macchine si dividono. Quella bianca passa alla pista dopo ogni volta che
finisce un giro, e "Segui la macchina" va con lei. Ogni pista dice se il cervello di oggi riesce a finirla. "Azzera il
cervello" dimentica tutto e tiene il codice. Ogni macchina parte dalla linea di partenza.

## Che cosa lo rende spettacolare

- Aspetto al neon in 3D dal primo giorno: bagliori, scie, porte che lampeggiano quando le attraversi.
- 64 macchine insieme; gli incidenti esplodono in scintille; la prima è in evidenza.
- Telecamere: lo sciame dall'alto, dietro alla prima, stile TV.
- **Il cervello della prima disegnato dal vivo**, con i neuroni che si accendono mentre sterza, accanto a quello che
  la macchina "vede".
- Fantasmi delle generazioni: tentativo 1, 10 e 50 in pista insieme.
- Velocità da 1x fino al massimo del portatile, disegnando sempre le macchine.
- Modalità gara: i cervelli di tutti su una griglia, sul proiettore.

## Come è fatto

JavaScript semplice, nessuna compilazione, nessuna dipendenza, si apre direttamente dal disco. `engine.js` (piste,
macchine, codice dei giocatori, PPO) gira in un Web Worker, così un ciclo infinito nel codice di un giocatore non può
bloccare la pagina. `index.html` disegna tutto su un canvas con una sua piccola telecamera 3D.

La lingua è l'italiano, sullo schermo e nei documenti. I nomi delle funzioni e i commenti nel motore sono in inglese.

## Condividere e gareggiare

**I cervelli si condividono, il codice resta privato.** Due file diversi:

- `nome.brain`, da regalare: la rete, più `map_inputs`, `drive` e `activation`, perché una rete non può guidare senza.
  Queste tre sono mescolate, non cifrate: ferma chi sbircia, non chi è deciso. `reward`, `build_brain` e
  `update_weight` non ci sono mai.
- `nome.project.js`, da tenere: tutto il codice e il cervello, per continuare dopo o su un altro computer.

1. **Serata al fablab (funziona già).** Ognuno si allena sul suo portatile ed esporta un cervello. Tutti i cervelli
   finiscono nella pagina Gara di un solo computer, sul proiettore. Niente GitHub, account o server. Ogni macchina gira
   nel suo Worker, quindi una rotta perde solo la sua gara. Le macchine sono fantasmi: non si toccano.
2. **Con una pull request.** Si aggiunge lo stesso file `.brain` in [brains/](brains/README.md), e tutti possono
   sfidarlo dalla pagina Gara. GitHub Actions lo fa guidare su ogni pista e scrive i tempi. Lì non ci si allena mai. Il
   file contiene codice che chi controlla non può leggere a colpo d'occhio, quindi l'arbitro ha un token di sola
   lettura, nessun segreto e un limite di tempo. Manca ancora una classifica.

## Tappe

Ogni tappa è qualcosa che si può mostrare alla gente.

| | Tappa | Stato |
|---|---|---|
| M0 | Uno sciame impara dal vivo ed è bello da vedere | Funziona sul portatile di sviluppo; da provare su uno del fablab |
| M1 | **Livello 1**: i giocatori scrivono tutte le funzioni | Funziona; da provare con qualcuno di nuovo |
| M2 | Condividere i cervelli e farli gareggiare | Funziona |
| M3 | Campionato con le pull request | Cervelli e arbitro pronti; la classifica è da fare |
| M4 | Più piste, ostacoli; un editor di piste | Piste come file, massi e palazzi funzionano; l'editor è da fare |
| M5 | Propulsori e salti, fisica 3D | Funziona; imparare le piste 3D tocca ai giocatori |
| Dopo | Telecamera a colori, altri metodi di allenamento, macchine volanti | |

## Che cosa non facciamo, per ora

Account, server, partite online, fisica realistica, scontri tra macchine, allenamento sul telefono.
