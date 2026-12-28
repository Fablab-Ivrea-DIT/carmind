# I cervelli di tutti

Ogni file `.brain` in questa cartella compare nella pagina **Gara**, e chiunque può sfidarlo.

## Aggiungere il tuo

1. Nel gioco, apri **Gara**, scrivi il tuo soprannome e premi **Esporta** accanto a **Semplice**, o a **Con il codice** se vuoi che tutti lo leggano. Ti arriva un file, per esempio `turbo-lince.brain`.
2. Qui su GitHub premi **Add file → Upload files** e trascina il file. Usa solo lettere minuscole, numeri e trattini nel nome.
3. Scegli **Create a new branch** e apri la pull request. Basta il file: non devi cambiare nient'altro.

Se non fai parte del progetto GitHub ti propone un **fork**, cioè una copia tua: accetta, carica lì il file e apri la pull
request da quella. Serve un account, gratis.

GitHub controlla il file, fa guidare il tuo cervello su ogni pista e scrive i tempi (li trovi in **Checks**, sotto
"I cervelli sanno guidare"). Non deve finirle tutte: basta che il codice non si rompa. Quando la pull request viene
unita, il cervello entra nel gioco da solo.

Vuoi aggiornarlo? Carica un file nuovo con lo stesso nome.

## Che cosa vedono gli altri

Il pulsante **Dettagli** mostra la rete, quanto si è allenata e dove. Se hai scelto **Con il codice**, anche le tue sei
funzioni. Con **Semplice** il file contiene solo una copia mescolata di `map_inputs`, `drive` e `activation`, perché senza
non può guidare. Mescolata non vuol dire segreta: chi è deciso la può leggere.
Usa un soprannome, non il tuo nome vero.

## Per chi accetta le pull request

Un cervello contiene codice di qualcun altro. Nel gioco gira in un Worker, senza rete e con un limite di tempo. Su
GitHub gira in un processo senza segreti che può solo leggere. Prima di unire, guarda che la pull request aggiunga
**solo** file `.brain`, e aspetta che i controlli siano verdi.
