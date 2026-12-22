# Le piste

Una pista è un file `.json` in questa cartella. Il nome del file è il suo nome in codice: lettere minuscole, numeri e
trattini.

## Aggiungere la tua

1. Copia una pista semplice, per esempio `curvy.json`, e cambiale nome.
2. Cambia i numeri. Le misure sono in metri.
3. Provala: `node tools/catalog.mjs`, poi apri `prototype/index.html`. Se qualcosa non va ti dice che cosa.
4. Apri una pull request con il tuo file. GitHub rifà gli stessi controlli, e quando viene unita la pista entra nel gioco.

Senza Node puoi anche aprire subito la pull request: ci pensa GitHub a dirti se funziona.

La più piccola possibile:

    { "name": "Fagiolo", "hint": "Una curva e via", "round": { "radius": 50, "waves": [[8, 2, 0]] } }

## Una forma, a scelta

| Valore | Significato |
|---|---|
| `round: { radius, waves }` | Un cerchio, piegato da onde: ognuna è `[quanto, quante volte, girata di]` |
| `oval: { straight, radius }` | Due rettilinei e due curve |
| `path: [[x, y], ...]` | I punti che vuoi, in ordine. Si chiude da sola. `x` va a destra, `y` va in **basso** |

## La strada

| Valore | Significato |
|---|---|
| `name`, `hint` | Nome e una riga di descrizione |
| `order` | Il posto nell'elenco. Senza, va in fondo |
| `credits` | Da dove vengono i dati, se non sono tuoi |
| `width` | Quanto è larga (12 se non lo dici) |
| `narrow: [[0.5, 5, 0.05]]` | Strettoie: dove (da 0 a 1 lungo il giro), larghezza, lunghezza (parte del giro) |
| `hills: { middle, size, count }` | Colline regolari |
| `height: [[0, 4], [84, 8]]` | L'altezza a certe distanze dalla partenza. La strada le unisce |
| `holes: [[84, 97]]` | Dove manca la strada: da, a |
| `rocks: [[45, -3, 1.6]]` | Massi: dove, quanto lontano dal centro (negativo è a sinistra), raggio |
| `loops: [[90, 13]]` | Giri della morte: dove, raggio |
| `bumps: [120]` | Dossi: sopra i 12 metri al secondo si salta |
| `finish: 900` | Il traguardo, per una discesa: la corsa finisce lì. La forma si chiude lo stesso, ma dal traguardo alla partenza non c'è strada |
| `start` | Una scritta sull'arco della partenza |

Lascia i primi 15 metri liberi e non in salita: da lì partono tutti, e chi non ha ancora imparato niente non sale. Una pista va da 150 a 6000 metri.

## Una città

Se la strada sale e scende serve anche `ground`, il terreno. Le macchine sbattono contro `buildings` e `landmarks`; tutto il resto si guarda e basta.

| Valore | Significato |
|---|---|
| `buildings: [{ height, outline }]` | Palazzi. `outline` è la lista dei loro angoli. Con `island: true` è una rotonda, con `from` comincia più in alto |
| `landmarks: [{ name, height, outline }]` | Edifici importanti, arancioni e con il nome. In più: `floors`, `facade` (`glass`, `bands` o `brick`), `towers`, `logo` |
| `passages: [{ width, height, path }]` | Una strada che passa sotto un palazzo |
| `ground: { x, y, step, rows }` | Il terreno: un'altezza ogni `step` metri, in decimi di metro, a partire dall'angolo `x`, `y`. Vicino alla strada comanda `height` |
| `streets`, `crossings`, `lights` | Strade vere, strisce pedonali, semafori |
| `rails`, `trees`, `parks`, `water`, `names` | Binari, alberi, prati, acqua, scritte |

## Una montagna

Usa `path`, `height` e `ground`, il terreno della tabella qui sopra. Poi scegli i colori con `look`: `canyon`, `lava` o
`snow`. Dove metti un buco in `holes`, sotto si vede il terreno vero. `water` e `names` funzionano anche qui.

Per una montagna che esiste non serve scrivere i numeri a mano: `spikes/tracks/wild.py` li prende dalle mappe.

1. In `wild_heights.py` aggiungi il posto a `PLACES` (ovest, sud, est, nord, e ogni quanti metri vuoi un'altezza) e lancia
   `python3 -I spikes/tracks/wild_heights.py work`. Nella cartella `work` trovi un'immagine del posto.
2. In `wild.py` copia una chiamata a `make` e scrivi i punti della strada, letti sull'immagine. `scale` dice quante volte
   è rimpicciolita, `jumps` dove cercare un burrone da saltare.
3. Lancia `python3 -I spikes/tracks/wild.py work`: disegna la pista e il suo profilo, e scrive il file qui.

Serve Pillow, una libreria di Python.

## Grand Canyon, Vesuvio e Streif

- **Vero:** le montagne. Le altezze sono misurate, da USGS (Grand Canyon), INGV (Vesuvio) e dal modello del terreno
  dell'Austria (Streif), e il corso del Colorado viene da OpenStreetMap.
- **Rimpicciolito, uguale in ogni direzione:** il Grand Canyon 8 volte e il Vesuvio 5. La Streif è a grandezza naturale:
  parte 840 metri sopra il traguardo.
- **Quasi vero:** il percorso della Streif segue la pista da sci della mappa. I suoi tre salti sono messi a occhio.
- **Inventato:** le strade sul canyon e sul vulcano, larghe 24 metri come la Streif, e i buchi, lunghi quanto un pieno di
  propulsori.
- **Lisciato:** la strada toglie gli spigoli più piccoli, e la partenza è piana.

## Ivrea

`ivrea.json` e `ivrea-officine.json` non sono scritti a mano: li crea `spikes/tracks/ivrea.py` da OpenStreetMap
(© OpenStreetMap contributors, licenza ODbL). Per rifarli scarica la mappa con la domanda in
`spikes/tracks/ivrea.overpassql`, salvala come `spikes/tracks/ivrea-osm.json` e lancia `python3 -I spikes/tracks/ivrea.py`.
Le altezze vengono da [TINITALY](https://doi.org/10.13127/tinitaly/1.1) dell'INGV (CC BY 4.0), un punto ogni 10 metri: il
comando per scaricarle è all'inizio di `ivrea.py`. Serve anche Pillow, una libreria di Python.

Che cosa è vero e che cosa no:

- **Vero:** le strade, le salite e le discese, la forma e il posto dei palazzi, rotonde, dossi, strisce, semafori e fiume.
- **Largo apposta:** la pista è larga 34 metri, molto più della strada vera, così si può passare tra i palazzi.
- **Alto apposta:** ogni altezza, anche quella delle colline, è il doppio di quella vera, perché dall'alto Ivrea
  sembrerebbe piatta.
- **Chiuso per la gara:** la pista delle Officine H percorre alcuni sensi unici al contrario.
- **A occhio:** il sottopasso delle Officine H scende di circa 5 metri (`DIG` in `ivrea.py`).
- **Indovinato:** quanto sono lunghe le rampe del sottopasso (65 metri, `RAMP`), l'altezza dei palazzi di cui la mappa non dice i piani, e quale torre del castello è mozzata. Per gli
  edifici UNESCO, quelli segnati con `(?)` in `ivrea.py`.

Gli edifici arancioni sono quelli di *Ivrea, città industriale del XX secolo*, patrimonio UNESCO, trovati con la mappa di
[ivreacittaindustriale.it](https://www.ivreacittaindustriale.it), più il castello e la stazione. Ci sono quelli attorno
alla pista e i più grandi lì vicino, non tutte le case del sito.
