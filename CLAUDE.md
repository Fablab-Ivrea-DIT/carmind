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

- Lavora su un ramo e apri una pull request. Mai force-push, e mai riscrivere commit già pubblicati.
- È un progetto personale del Fablab: sta nell'organizzazione `Fablab-Ivrea-DIT`, mai in quella di un'azienda.
- Niente segreti, nomi di macchine private o dettagli personali nel repo. I giocatori usano soprannomi.

## A che punto siamo (2026-12-22)

Funziona: scrivere le sei funzioni, allenamento PPO vero dal vivo, quindici piste con un solo cervello (sei in 3D, con i
propulsori, e due nella vera Ivrea), piste e cervelli come file da aggiungere con una pull request, allenarsi su più piste affiancate, azzerare, guidare a mano attraverso il proprio codice, salvare progetti,
condividere cervelli senza il codice, gare, telecamera che ruota, vista in prima persona, tutto in italiano. GitHub prova
tutto il gioco in Chrome a ogni pull request.

Prossimi passi:
1. Provarlo su un vero portatile del fablab, con qualcuno che non l'ha mai visto.
2. Una classifica per i cervelli in `brains/` (vedi PROJECT.md).
3. Un editor di piste. [tracks/README.md](tracks/README.md) spiega come sono fatte.

Il repo è pubblico, e ogni merge su `main` aggiorna <https://fablab-ivrea-dit.github.io/carmind/>. La licenza è la GPL 3.
