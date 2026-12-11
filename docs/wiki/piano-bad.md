# Piano BAD fino al SAL del 4 dicembre

Aggiornamento integrazione al **30/11/2026**; attività e prove Power Platform
riportate da BAD al 23/11. SAL pianificato per il **4 dicembre 2026** ([programma](programma.md)).
La prova generale dell'1/12 e il calendario sotto sono il piano BAD, da
confermare nel gruppo. Le correzioni iniziali sono nella [verifica del 9/11](verifica-bad-2026-11-09.md).

Il lavoro rimasto è assegnato ad Alessandro; a fine settimana si spiega al resto del team cosa è stato fatto.

## Stato alla consegna (2026-12-11)

| Area | Stato | Dove |
|---|---|---|
| Soluzione Dataverse | ARCADE BAD 1.0.0.16, 8 tabelle, 9 flussi, 3 app | [inventario](inventario-dataverse.md) |
| Back-office | pubblicato: correzioni di BID, numeri assegnati da Dataverse, pulsanti FL-03 e FL-06, planimetria 3D, disponibilità degli sponsor sull'edizione (RF-16), schermata **10 Report Power BI** | [guida](guida-app-backoffice.md) |
| App di scansione | **Scansione Stand** pubblicata: scelta dello stand (QR o elenco), +1 visita, annulla ultima (30 secondi), riepilogo; 3 visite di prova | [scheda](../../power-platform/app-scansione/README.md) |
| Flussi | 9 attivi; FL-05 esporta anche `scansione_stand.csv` | [FL-05](../../power-platform/power-automate/FL-05.md) |
| Power BI | report ARCADE-direzione pubblicato nell'area di lavoro personale, con il tema grafico delle app e i riquadri KPI su PB-04; PB-04 filtrata sul 2026 mostra C2026-0200 con 10.838 € | [report](../../power-platform/powerbi/README.md) |
| Integrazione con BID | C2026-0200 su Supabase dal 2026-11-30; nuovi CSV (contratti 0201 e 0204, 3 scansioni) in `/ARCADE/Export` | [import scansioni](import-scansioni.md) |

Prove della consegna:

| Data | Prova | Esito |
|---|---|---|
| 2026-12-10 | contratto C2026-0204 creato dall'app (Alba Tech, P1-A13, 5 righe) | numero assegnato da Dataverse, righe = listino (21.510 €), firma e scadenze corrette |
| 2026-12-11 | RF-16: nuovo contratto fino al passo Servizi, senza salvare | "restano" uguale ai conteggi della Web API; il "+" si ferma a 0 sugli sponsor esauriti |
| 2026-12-11 | app di scansione: 3 visite | 3 righe in Dataverse con GUID, edizione, stand, ora UTC, origine `app` |
| 2026-12-11 | FL-05 avviato a mano | riuscito, 9 file |
| 2026-12-11 | report pubblicato, pagina PB-04 filtrata sul 2026 | C2026-0200, P1-A03, firmato, 10.838 €, saldo registrato |

Restano fuori dalla consegna: modalità senza rete e PDF dei QR nell'app di scansione; ruolo di sicurezza ARCADE Scansione; riquadri Power BI dentro il back-office (serve un dashboard nel servizio).

Sotto c'è il piano dei giorni precedenti, lasciato come storico.

## Obiettivo del 4 dicembre

- App back-office con le correzioni di BID e una funzione in più per schermata ([idee](idee-miglioramento.md))
- App di scansione allo stand con QR code ([analisi](../../power-platform/app-scansione/README.md))
- Flussi obbligatori attivi nella soluzione e provati ([elenco e schede](../../power-platform/power-automate/README.md))
- Report Power BI con le 7 pagine, letto da PostgreSQL e raggiungibile dal back-office ([pagine](../../power-platform/powerbi/README.md))
- C2026-0200 e le scansioni dell'app in PostgreSQL, senza duplicati al secondo caricamento
- Stessi numeri in app, PostgreSQL, web e Power BI; demo prima / durante / dopo

## Stato al 2026-11-23

| Area | Fatto | Da fare |
|---|---|---|
| Soluzione Dataverse | 1.0.0.10 scompattata; 8 tabelle ([inventario](inventario-dataverse.md)) | export finale e verifica delle scadenze effettive dell'ambiente con il tutor |
| Tabella scansioni | `g5_scansione_stand` ricreata il 2026-11-23 con 6 colonne e chiave ([procedura](../../power-platform/app-scansione/README.md#511-correzione-della-tabella-dellexport-1005)) | — |
| Flussi | 9 flussi attivi (FL-00…FL-08), una scheda per flusso | prove registrate nelle schede; correzioni elencate in "Da sistemare" |
| Report Power BI | `ARCADE-direzione.pbip` generato, si apre in Power BI Desktop | primo aggiornamento con la password di `bad_powerbi`, controllo dei numeri, pubblicazione |
| Back-office | app nella soluzione (versione del 2026-11-04) | correzioni di BID, pulsanti per FL-03 e FL-06, schermata Report |
| App di scansione | analisi e bozza grafica | tutta l'app |
| Integrazione con BID | C2026-0200 in Supabase, import/reimport e viste/API verificati il 30/11 | export completo, scansioni reali e refresh/confronto Power BI |
| Git | branch `bad/aggiornato-16-novembre` integrato in `main` il 30/11 con i commit originali | nessuna riscrittura degli autori |

## Elenco del lavoro, in ordine

Ogni voce si chiude con una verifica scritta qui (data ed esito).

### 1. Dati commerciali in PostgreSQL

- [x] Chiarire i 206 contratti in Dataverse (attesi 201: 198 storici + C2026-0199, 0200, 0201). 2026-11-23: i 5 in più erano prove (C2026-9996…9999 dei flussi, C2026-10000 creato dall'app con la numerazione "massimo + 1"); annullati. Nessuno stand con due contratti non annullati nella stessa edizione.
- [x] FL-05: esportare solo i contratti e le righe dal 2026 (l'importatore di BID rifiuta lo storico) ([FL-05](../../power-platform/power-automate/FL-05.md)). 2026-11-23: filtri `anno ge '2026'` salvati nel flusso, provati sulla Web API (8 contratti, 36 righe).
- [x] CSV di C2026-0200 e delle sue righe nel [formato di scambio](../../power-platform/README.md#formato-proposto); validazione con `importa_commerciale.py`. 2026-11-23: letti da Dataverse (1 contratto, 4 righe, somma righe 10.838 = imponibile a listino), file in `power-platform/data/` (fuori da Git), validazione senza connessione superata.
- [x] Import e reimport locale e su Supabase il 30/11: 1 contratto, 4 righe, 10.838 euro; impronta dei 198 contratti storici invariata.
- [x] C2026-0200 disponibile nelle viste SQL e in riepilogo/confronto API locale per ESP057.
- [ ] Aggiornare PB-04 dal DB e confrontare il contratto nel report Power BI.

### 2. Back-office

2026-11-23: le correzioni sotto sono nella **v16**, la versione con la grafica nuova fatta in Studio, pubblicata nell'ambiente (soluzione 1.0.0.12) con FL-03 e FL-06 collegati; Verifica app senza errori (5 avvisi di delega). Restano da provare dall'app.

- [ ] Panoramica: distinguere **prenotati** (contratti non annullati) e **venduti** (firmati), come nelle viste SQL. 2026-11-23: nella v15 (schede, imponibile, acconti, barre dei padiglioni); **da provare**
- [ ] Nuovo contratto: numero ed ID espositore non calcolati dal telefono; ricontrollo dello stand subito prima della scrittura; recupero se le righe non si salvano. 2026-11-23: numerazione automatica attiva in Dataverse (C2026-0202, ESP136), app v14 (poi v15) generata senza calcolo dei numeri e con annullamento se le righe falliscono ([guida](guida-app-backoffice.md#numero-del-contratto-e-id-espositore)); **da caricare in Studio e provare**
- [ ] Contratti e Controlli: togliere il limite di 16 righe (`Sequence(16)`). 2026-11-23: nella v15 i passaggi sono quanti il numero di riga più alto; **da provare**
- [ ] Listino: modificare la voce cercando edizione **e** codice. 2026-11-23: nella v15, e il listino caricato è solo quello dell'edizione scelta; **da provare**
- [ ] Pulsante "Invia preventivo" (FL-03) in Contratti e "Invia inviti" (FL-06) in Rinnovi. 2026-11-23: nella v15; al caricamento aggiungere i due flussi all'app ([guida](guida-app-backoffice.md#flussi-chiamati-dallapp)); **da provare**
- [ ] Prova con due sessioni insieme e con un errore a metà salvataggio, esiti in [avanzamento.md](avanzamento.md)

### 3. App di scansione ARCADE Scan

- [ ] App Canvas (telefono) nella soluzione, `.msapp` in `power-platform/app-scansione/`
- [ ] Schermate: Inquadra QR, Elenco, Conta (+1), Senza rete, Riepilogo
- [ ] QR che apre direttamente lo stand (parametro nel link); salvataggio senza rete e invio al ritorno della rete
- [ ] PDF con i QR dei 130 stand (cartello A5)
- [ ] Ruolo di sicurezza ARCADE Scansione
- [ ] FL-05: file `scansione_stand.csv` nel formato di [import-scansioni.md](import-scansioni.md), con paginazione; import di BID senza duplicati

### 4. Flussi

- [x] Prove di FL-01…FL-08 registrate nelle schede. 2026-11-23: FL-00, 01, 02, 03, 04, 06, 08 provati e riusciti (in FL-03 e FL-06 corretto l'ordine di *Rispondi errore*); FL-07 provato con il contratto di prova C2026-0202 (poi annullato); FL-05 con i filtri riuscito alle 17:20 (9 contratti, 37 righe)
- [x] FL-03 e FL-06: risposta all'app anche in caso di errore. 2026-11-23: azione *Rispondi errore* dopo l'avviso di errore
- [x] FL-02: partire anche quando un contratto viene creato già firmato. 2026-11-23: trigger *creata o modificata*
- [x] FL-01: riepilogo al commerciale solo se ci sono rate da segnalare (2026-11-23)
- [x] Togliere dalla soluzione i 4 riferimenti di connessione creati in automatico e non usati da nessun flusso ([inventario](inventario-dataverse.md#riferimenti-di-connessione)). 2026-11-23: tolti dalla soluzione (restano nell'ambiente, senza dipendenze); soluzione 1.0.0.9

### 5. Power BI

- [ ] Primo aggiornamento con la password di `bad_powerbi` (la dà Anna in privato)
- [ ] Controllo dei numeri delle 7 pagine con le viste SQL
- [ ] Pubblicazione nel servizio Power BI e schermata Report nel back-office (licenza da verificare)

### 6. Chiusura

- [ ] Numeri uguali in app, PostgreSQL, web e Power BI (tabella di confronto in [avanzamento.md](avanzamento.md))
- [x] Push del branch e pull request verso `main`. 2026-11-23: branch `bad/aggiornato-16-novembre` pubblicato, [pull request n. 1](https://github.com/annadigiglio-lgtm/ARCADE/pull/1) aperta (da aggiornare con i commit dei giorni successivi)
- [ ] Assunzioni con ID univoci e separati dai codici delle anomalie di BID ([assunzioni-bad.md](assunzioni-bad.md))
- [ ] Prova generale con BID il 2026-12-01; correzioni il 2026-12-02; export finale di soluzione e report il 2026-12-03

## Calendario

| Giorno | Lavoro |
|---|---|
| lun 2026-11-23 | ✔ soluzione 1.0.0.6, schede dei flussi, report Power BI generato, tabella scansioni corretta |
| mar 2026-11-24 | 1. dati commerciali in PostgreSQL; push e pull request |
| mer 2026-11-25 | 2. correzioni del back-office |
| gio 2026-11-26 | 2. pulsanti dei flussi; 3. app di scansione (schermate) |
| ven 2026-11-27 | 3. QR, salvataggio senza rete, PDF dei QR, export delle scansioni |
| sab 2026-11-28 | 4. prove dei flussi; 5. Power BI collegato e controllato |
| dom 2026-11-29 | 5. pubblicazione e schermata Report; ruolo di sicurezza |
| lun 2026-11-30 | 6. verifica dei numeri, export della soluzione, documentazione |
| mar 2026-12-01 | **prova generale** con BID |
| mer 2026-12-02 | correzioni dalla prova; slide della demo |
| gio 2026-12-03 | export finale di soluzione e report, pull request, copia di sicurezza |
| **ven 2026-12-04** | **SAL** |
