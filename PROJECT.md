# CarMind: definizione del progetto

**Costruisci un cervello, metti 64 macchine in pista e guardale passare dallo sbattere ovunque al fare le gare.**

Un gioco da fablab che gira in una pagina web. I giocatori scrivono poche piccole funzioni: che cosa sente la macchina,
per che cosa prende punti, come è fatta e come impara la sua rete neurale. Premono Allena e guardano lo sciame imparare
dal vivo. Poi fanno le gare.

Il gioco è in `prototype/`. Motivi e misure sono in [NOTES.md](NOTES.md).

## Regole che non si rompono

1. **L'allenamento è lo spettacolo.** Le macchine sullo schermo sono quelle che stanno imparando. Niente calcoli
   nascosti dietro una barra di avanzamento.
2. **Un link, niente da installare.** Apri la pagina e la prima macchina si muove. Niente account, terminale o Python.
3. **Scrivere codice è la parte divertente.** I giocatori scrivono funzioni, non scelgono da un menu. Ognuna è corta e
   fa una cosa sola.
4. **I giocatori inventano i loro punti.** Ogni funzione parte da un esempio che funziona ma è lento apposta, così c'è
   sempre qualcosa da migliorare.
5. **Open source**, leggibile da un ragazzo curioso.
6. **Se bellezza ed efficienza litigano, vince la bellezza.** Il gioco non toglie mai dettagli da solo: se è lento si cambia
   il modo di disegnare, non il disegno.

## Che cosa scrive il giocatore

Sei funzioni in JavaScript, nella pagina: il [README](README.md#che-cosa-scrivi) le elenca. La retropropagazione e PPO ci
sono già, e le funzioni difficili hanno versioni pronte. L'oggetto `car` risponde alle domande sulla macchina, e non si
può modificare.

Poi: **scrivi → guida tu per provare i punti → allena → guarda → cambia → gareggia.**

## Missioni

La pagina **Missioni** dice sempre qual è il prossimo passo: guidare a mano, allenare, scrivere le proprie funzioni,
girare tutte le piste, gareggiare e pubblicare il cervello. Ognuna ha i pulsanti che portano nel posto giusto e un
**Approfondisci** per chi vuole capire il perché. Si segna da sola quando è successa davvero, in qualsiasi ordine, e si
può saltare. Solo la pubblicazione la segna il giocatore, perché la pagina non può vedere GitHub. Le missioni dicono dove
guardare, ma il codice lo scrive il giocatore. Nelle altre pagine, una riga ricorda la prossima.

## Piste

Diciotto: sette piatte, sei in 3D con colline, massi, buchi e giri della morte ([3D.md](3D.md)), due nella vera Ivrea,
con i palazzi come ostacoli, e tre su montagne vere, dove i propulsori contano davvero: Grand Canyon, Vesuvio e la
discesa Streif di Kitzbühel, che ha un traguardo invece di un giro. Ognuna è un file in [tracks/](tracks/README.md), e
chiunque può aggiungerne una con una pull request.

Ne spunti una o più e ti alleni lì. Puoi cambiarle quando vuoi, anche durante l'allenamento: il cervello è lo stesso e
va avanti. Le piste spuntate si vedono una accanto all'altra e le macchine si dividono, tutte dalla linea di partenza.
Quella bianca passa alla pista dopo ogni volta che finisce un giro, e la telecamera che la segue va con lei. Ogni pista
spuntata dice se il cervello riesce a finirla, le altre tengono l'ultimo risultato. "Azzera il cervello" dimentica tutto
e tiene il codice. Chi vuole mettersi alla prova può darsi dei limiti: aggiornamenti, giri finiti, grandezza della rete.

## Che cosa lo rende spettacolare

- Aspetto al neon in 3D, con bagliori e scie. Luce e ombre dicono quanto è alta una macchina.
- 64 macchine insieme; gli incidenti esplodono in scintille; quella bianca è in evidenza.
- Tre telecamere: dall'alto, dietro alla macchina bianca, e in prima persona.
- **Il cervello della macchina bianca disegnato dal vivo**, con i neuroni che si accendono mentre sterza, accanto a
  quello che la macchina "vede".
- Velocità da 1x fino al massimo del portatile, disegnando sempre le macchine.
- La pagina di chi organizza una gara: classifica dal vivo, telecamera che cambia da sola, finale e podio.

## Come è fatto

JavaScript semplice, nessuna compilazione, nessuna dipendenza, si apre direttamente dal disco. Il motore gira in un Web
Worker, un programma separato dalla pagina: così un ciclo infinito nel codice di un giocatore non può bloccarla. La pagina
disegna tutto con una sua piccola telecamera 3D. [CONTRIBUTING.md](CONTRIBUTING.md) dice che cosa c'è in ogni file.

La lingua è l'italiano, sullo schermo e nei documenti. I nomi delle funzioni e i commenti nel motore sono in inglese.

## Condividere e gareggiare

All'inizio il menu ☰ propone un modello nuovo, uno dei tuoi, una gara a cui partecipare o una da organizzare. I modelli
restano nel browser.

**Il codice è tuo, e decidi tu se mostrarlo.** Ci sono tre modi di esportare:

- **Semplice** (`nome.brain`): la rete, quanto si è allenata e dove, più `map_inputs`, `drive` e `activation`, perché una
  rete non può guidare senza. Queste tre sono mescolate, non cifrate: ferma chi sbircia, non chi è deciso. Le altre tre
  non ci sono.
- **Con il codice** (`nome.brain`): lo stesso, ma chi lo importa può leggere tutte le funzioni.
- **Completo** (`nome.project.js`): tutto il codice e il cervello, per continuare dopo o su un altro computer.

Si gareggia in tre modi:

1. **Con un link.** Chi organizza sceglie limiti, tempo, piste e finale, gli altri entrano con un codice. La sua pagina è
   fatta per il proiettore o per una diretta. [GARE.md](GARE.md) spiega tutto.
2. **Con i file.** Ognuno esporta un cervello, e tutti finiscono nella pagina Gara di un solo computer. Non serve la rete.
   Ogni macchina gira nel suo Worker, quindi una rotta perde solo la sua gara. Le macchine sono fantasmi: non si toccano.
3. **Con una pull request.** Si aggiunge lo stesso file `.brain` in [brains/](brains/README.md), e tutti possono
   sfidarlo dalla pagina Gara. GitHub Actions lo fa guidare su ogni pista e scrive i tempi. Lì non ci si allena mai. Il
   file contiene codice che chi controlla non può leggere a colpo d'occhio, quindi l'arbitro ha un token di sola
   lettura, nessun segreto e un limite di tempo.

La **classifica** nella pagina Gara fa fare un giro di ogni pista a tutti questi cervelli e al tuo, nel browser di chi
la guarda, ognuno nel suo Worker.

## Che cosa manca

1. Provarlo su un portatile del fablab, con qualcuno che non l'ha mai visto, e fare una gara con tante persone vere.
2. Un editor di piste.

Se vuoi pensarci tu: [CONTRIBUTING.md](CONTRIBUTING.md).

## Che cosa non facciamo

Account, un server nostro, fisica realistica, scontri tra macchine.
