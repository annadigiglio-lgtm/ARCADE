# Power Platform (BAD)

Stato della parte BAD: ambiente, soluzione, dati, app, flussi e report.
Aggiornato al **30 novembre 2026**, SAL pianificato per il 4 dicembre ([piano](piano-bad.md)).

## In breve

| Elemento | Stato |
|---|---|
| Ambiente `ARCADE-Milano-BAD-G5` (Developer) | ultimo riscontro BAD 23/11; non interrogato live in questa verifica |
| Soluzione **ARCADE BAD** (`ARCADEBAD`, editore Gruppo5BAD, prefisso `g5`) | 1.0.0.10 scompattata nel repository; ZIP 1.0.0.4 storico |
| Tabelle Dataverse | 7 commerciali e tabella scansioni; XML verificati, dati live Dataverse non riletti |
| App back-office *FUSIONWORK-BACKOFFICE Commerciale* (9 schermate) | v15 generata con correzioni; caricamento e prove in Studio ancora aperti |
| App di scansione allo stand | da fare ([analisi](../../power-platform/app-scansione/README.md)) |
| Flussi Power Automate | 9 definizioni valide; prove BAD registrate il 23/11 ([elenco](../../power-platform/power-automate/README.md)), non rieseguite qui |
| Report Power BI | progetto a 7 pagine, 16 tabelle; 14 sorgenti SQL compatibili, refresh e confronto numeri aperti |
| Sincronizzazione Dataverse → PostgreSQL | C2026-0200 importato e reimportato il 30/11, 4 righe e 10.838 euro; export completo e scansioni ancora aperti |

Il branch `bad/aggiornato-16-novembre` è stato integrato in `main` con
fast-forward, conservando i 19 commit e gli autori. I controlli statici sono
ripetibili con `power-platform/verifica_integrazione.py`; `--live` confronta
le colonne del report con Supabase e controlla i permessi in sola lettura.

Il pacchetto reale `ARCADE-BAD-per-BID_2026-11-23` resta fuori da Git.
Import e reimport locale superati prima dell'applicazione su Supabase;
conteggi e impronta dei 198 contratti storici invariati dopo il caricamento.
Su Supabase il contratto compare nelle viste incassi, saturazione e ricavo/mq;
riepilogo e confronto verificati tramite istanza API locale per ESP057.
Smoke test Render con gli account demo superato; nessun nuovo account condiviso.
Il report PB-04 necessita ancora di refresh per leggere il contratto.

## Tabelle e dati storici

I conteggi della tabella seguente conservano il riscontro BAD iniziale del
4 novembre. Non sono un inventario live: su Supabase, dopo il caricamento
del 30/11, risultano 199 contratti (198 storici e C2026-0200).

Le tabelle hanno gli stessi nomi di `schema.sql` con il prefisso `g5_` (es. `g5_voce_listino`). Specifica in [schema-dataverse.md](schema-dataverse.md), inventario della soluzione esportata in [inventario-dataverse.md](inventario-dataverse.md), corrispondenza con PostgreSQL in [mappatura-dataverse.md](mappatura-dataverse.md).

Lo storico è quello pulito da BID su Supabase: l'abbiamo importato e validato, non ripulito.

| Tabella | Supabase | Dataverse |
|---|---|---|
| edizione | 3 | 3 |
| padiglione | 3 | 3 |
| espositore | 135 | 135 |
| stand | 130 | 130 |
| voce_listino | 20 | 20 |
| contratto | 198 | 201 (198 + 3 contratti 2026 di prova) |
| riga_contratto | 950 | 974 (950 + 24 righe di prova) |

Totali di controllo uguali a Supabase: importo righe 1.604.733,50 €, imponibile 1.528.040,95 €, mq 4.677.

Contratti 2026 creati dall'app durante le prove:

| Contratto | Stato | Note |
|---|---|---|
| C2026-0199 | annullato | prova di annullamento |
| C2026-0200 | firmato | stand P1-A03, 10.838 €, acconto e saldo pagati: è il contratto da portare in PostgreSQL per il SAL del 4/12 |
| C2026-0201 | preventivo | stand P1-A01, 17.440 € |

Come sono stati caricati: edizione, padiglione ed espositore con *Importa dati da Excel* del portale; stand, listino, contratti e righe con la Web API di Dataverse, in upsert sulla chiave alternativa (ripetere il caricamento aggiorna, non duplica). Le date delle edizioni importate da Excel erano indietro di un giorno e sono state corrette il 2026-11-04 ([decisione 0010](decisioni/0010-niente-import-excel-per-le-date.md)).

## App back-office

Nove schermate, solo dati Dataverse:

| Schermata | Cosa fa |
|---|---|
| Panoramica | indicatori dell'edizione, ultimi contratti, occupazione per padiglione |
| Stand | stand per padiglione, libero o venduto (si ricava dai contratti non annullati) |
| Espositori | elenco, ricerca, scheda, nuovo espositore |
| Contratti | elenco, righe, Firma, Annulla, Segna pagato, sollecito |
| Nuovo contratto | procedura in 4 passi: espositore, stand libero, servizi dal listino, sconto e riepilogo |
| Scadenze e incassi | acconti e saldi per urgenza, Segna pagato, sollecito |
| Rinnovi e prelazione | espositori dell'edizione precedente con il loro stand, "Prepara preventivo" |
| Listino | voci per categoria, modifica di prezzo e disponibilità |
| Controlli dati | 8 controlli sulle regole (stand venduto una volta, firmato con data, partita IVA, totali) |

Come si genera e si apre l'app: [guida-app-backoffice.md](guida-app-backoffice.md).

## Regole di business verificate sui 198 contratti

- Prezzo area = mq × prezzo al mq del padiglione (2026: P1 190, P2 170, P3 125 €/mq).
- Maggiorazione sull'area: angolo +10%, penisola +15%, isola +25%.
- Imponibile = listino × (1 − sconto); sconti 0, 5, 10, 15 o 20%.
- Acconto 30% con scadenza firma + 15 giorni; saldo 70% entro 30 giorni prima della fiera (2026: 18/11).
- Numero contratto `C<anno>-<nnnn>`, progressivo su tutte le edizioni.
- Rinnovo = espositore presente nell'edizione precedente.

## Documenti BAD

- [Analisi funzionale](analisi-funzionale.md): requisiti, ruoli, processi, architettura, piano
- [Assunzioni BAD](assunzioni-bad.md): cosa abbiamo dovuto supporre e va confermato
- [Guida ambiente Power Platform](guida-ambiente-power-platform.md): utenti, ruoli, condivisione, export della soluzione
- [Idee di miglioramento](idee-miglioramento.md): cosa aggiungere se avanza tempo
- [Gantt del progetto](../piano/gantt-arcade.html) (da aprire nel browser)

## Punti aperti

- [ ] Sincronizzazione verso PostgreSQL: export CSV (opzione B) per il SAL del 4/12: importatore di BID pronto, mancano i CSV con i record
- [ ] Utenti BID nell'ambiente: l'aggiunta del 2026-11-04 si è fermata con l'errore "Graph throttling"
- [ ] Ambiente Developer non gestito: sospeso dal 2026-12-15, quindi la soluzione va esportata nel repository
- [ ] Tabelle `cre10_*` create all'inizio dal piano automatico di Power Apps, rimaste nell'ambiente fuori dalla soluzione: eliminarle è da decidere
- [ ] Assunzioni A1–A15 da confermare con Anna
