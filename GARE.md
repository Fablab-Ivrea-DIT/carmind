# Le gare

Una gara è un link. Chi organizza decide le regole e tiene la pagina aperta, magari sul proiettore. Gli altri entrano,
scrivono il loro cervello e lo allenano. La pagina di chi organizza mostra dal vivo come se la cavano tutti, e alla fine
corre la finale. Niente account e niente da installare.

## Organizzare

1. Nel menu ☰ premi **Organizza una gara** e scegli le regole.
2. Compare un codice, come `K7M2-QXPA`. Fallo vedere a tutti, oppure manda il link: **Link per chi gioca**, o **Link per
   chi guarda** per chi vuole solo seguire.
3. Quando ci siete premi **Via!** e il tempo parte.
4. La finale parte da sola quando il tempo finisce, oppure prima, con **Chiudi e corri la finale**. Il pulsante diventa
   verde quando tutti hanno consegnato.

| Regola | Che cosa cambia |
|---|---|
| Durata | Da 10 minuti a 3 giorni. Con **+5 minuti** puoi allungare |
| Limiti | Quanti aggiornamenti e quanti giri finiti; quanti strati, neuroni e ingressi |
| Dove ci si allena | Le altre piste non si possono usare |
| Finale | Una pista qualsiasi. Se è segreta, chi gioca la scopre solo alla fine |
| Chi vince: il cervello allenato meglio | Corrono i cervelli come li hanno allenati i giocatori |
| Chi vince: il codice migliore | Ogni cervello riparte da zero e si allena sul computer di chi organizza: stesse piste, stesso numero di aggiornamenti, stesso caso. Lo stesso codice dà lo stesso identico risultato |
| Da dove si parte | Da zero, oppure anche da un modello già fatto |

Se chiudi la pagina per sbaglio, riaprila dallo stesso browser: la gara è tra **Le tue gare**, nel menu. Intanto il tempo
continua e i giocatori possono allenarsi. Una gara di più giorni ha bisogno del tuo computer solo per iscriversi, per la
diretta e per la finale.

## Partecipare

Apri il link, oppure premi **Partecipa a una gara** e scrivi il codice. Trovi una pagina pulita: il modello che avevi
aperto resta al suo posto. In basso vedi quanto tempo e quanti aggiornamenti ti restano. Il limite vale per un cervello:
se lo azzeri, riparte.

Il cervello arriva da solo a chi organizza, mentre impara. **Ho finito: consegna** dice che sei pronto. Allo scadere del
tempo corre il cervello che hai in quel momento.

Con **Salva per dopo** hai un file da riaprire nella stessa gara, anche su un altro computer. A gara finita il modello è
tuo: **Tieni il mio modello** lo mette tra i tuoi.

## Che cosa vede chi organizza

Il tuo soprannome, il tuo cervello e quanto si è allenato. Il codice completo solo se vince il codice migliore, perché
l'allenamento va rifatto: la pagina te lo dice prima che tu entri.

## Quanto è sicura

Tutto gira nei browser di chi gioca, quindi le regole fermano chi sbircia o si sbaglia, **non chi è deciso a barare**. Chi
organizza controlla la grandezza della rete e il numero di aggiornamenti dichiarato, ma non può sapere se è vero. Se conta
qualcosa, scegli "il codice migliore": lì l'allenamento lo fa il computer di chi organizza, e non c'è niente da
dichiarare.

Il codice degli altri gira solo in un Worker, senza rete e con un limite di tempo.

## Come si parlano i computer

I browser si parlano direttamente (WebRTC). Per trovarsi usano tre caselle postali pubbliche (MQTT) che non sono nostre:
ci passano solo i primi messaggi, chiusi con il codice della gara. Ne basta una che funzioni.

Alcune reti, in certi uffici o con certi telefoni, non lasciano parlare due computer tra loro. Se la pagina resta su
"Cerco chi organizza" provate con lo stesso Wi-Fi. Se non basta, resta la strada senza rete: ognuno esporta il suo
cervello dalla pagina **Gara** e li importate tutti in un computer solo.

Puoi usare una casella tua:

1. `node tools/relay.mjs 9001`
2. Apri il gioco dal disco, crea la gara e aggiungi `@indirizzo:9001` alla fine del link, per esempio
   `#regia=K7M2QXPA@192.168.1.20:9001`.
3. I link che copi da lì hanno già l'indirizzo. Anche chi gioca deve aprire il gioco dal disco, perché un sito `https` non
   può usare una casella senza certificato.
