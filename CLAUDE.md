# Lavorare su CarMind

Leggi [PROJECT.md](PROJECT.md) prima di cambiare qualcosa. Le sue regole valgono più della comodità.

## Linee guida

- **I giocatori scrivono codice.** Non sostituire una funzione con un menu. Gli esempi devono funzionare ma restare
  lenti, con cose evidenti da migliorare.
- **Mai fingere o nascondere l'allenamento.** Le macchine sullo schermo sono quelle che imparano, e partono tutte dalla
  linea di partenza.
- **Fallo bello**, poi fallo veloce. I colori vengono dal logo e dal sito del Fablab: `#71c913 #14d4ff #3215c9 #ff8214 #ff14c9`.
- **Scrivi per chi comincia, in italiano.** Ogni errore che un giocatore può fare merita un messaggio con la funzione e,
  se possibile, la riga. I nomi delle funzioni restano in inglese.
- **Nessuna compilazione, nessuna dipendenza.** Aprire `index.html` dal disco deve continuare a funzionare.
- `engine.js` non tocca mai la pagina, quindi gira anche in Node. Tutto deve stare dentro la funzione `CarMind`.
- **Il codice dei giocatori non è fidato**, neanche in una gara tra amici: eseguilo solo in un Worker, con un limite di
  tempo, e tieni la Content-Security-Policy che blocca la rete.
- Se una pista si può imparare lo scoprono i giocatori: controlla che le funzioni vadano, non fare studi di
  allenamento. Se però affermi che qualcosa impara, misuralo e scrivilo in NOTES.md.

## Git

- Lavora su un ramo e apri una pull request. `main` è protetto: si entra solo con una pull request, con i controlli verdi
  e con "Squash and merge". Il titolo e il testo della pull request diventano il commit. Mai force-push, e mai riscrivere
  commit già pubblicati.
- È un progetto personale del Fablab: sta nell'organizzazione `Fablab-Ivrea-DIT`, mai in quella di un'azienda.
- Niente segreti, nomi di macchine private o dettagli personali nel repo. I giocatori usano soprannomi.
- I documenti e le pull request dicono com'è il gioco adesso, non come ci siamo arrivati.

## Controlli e pubblicazione

A ogni pull request GitHub prova tutto il gioco in Chrome, anche a misura di telefono, e le cose principali in Firefox,
Edge e Safari. Ogni merge su `main` aggiorna <https://fablab-ivrea-dit.github.io/carmind/>. La licenza è la GPL 3.
