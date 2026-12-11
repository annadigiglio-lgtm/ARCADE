# Pacchetto BAD per BID

Aggiornato al 2026-12-11. Referente BAD: Alessandro Terlingo. Risponde alle tre richieste di Anna: CSV reali con le scansioni dell'app, screenshot di PB-04, conferma del back-office.

## Cosa c'è

| File | A cosa serve |
|---|---|
| `dati/contratto.csv` | i 5 contratti 2026 veri: C2026-0199 (annullato), C2026-0200 (firmato, 10.838 €), C2026-0201 (preventivo, 17.440 €), C2026-0202 (annullato), C2026-0204 (firmato, 21.510 €) |
| `dati/riga_contratto.csv` | le loro 30 righe; per ogni contratto la somma delle righe è uguale all'imponibile a listino |
| `dati/scansione_stand.csv` | 3 visite registrate dall'app Scansione Stand (2 su P1-A13, 1 su P1-A03), nel formato di `import-scansioni.md` |
| `power-bi/PB-04_C2026-0200.png` | pagina PB-04 del report pubblicato, filtrata sul 2026: C2026-0200 con 10.838 € |
| `documenti/FL-05.md` | il flusso di export, ora anche con `scansione_stand.csv` |
| `documenti/power-bi.md` | stato del report e verifiche |
| `documenti/inventario-dataverse.md` | tabelle, colonne, chiavi e flussi della soluzione ARCADE BAD 1.0.0.15 |
| `documenti/app-scansione.md` | l'app di scansione: schermate, prove e cosa scrive in Dataverse |
| `documenti/piano-bad.md` | stato alla consegna |

I CSV non contengono dati personali: l'espositore è indicato solo con il codice. Sono stati letti da Dataverse l'11/12 con le stesse regole di FL-05 e validati con i vostri importatori senza `--applica`:

```text
importa_commerciale.py → Validazione CSV OK: 5 contratti, 30 righe.
importa_scansioni.py   → CSV valido: 3 righe, 3 eventi distinti.
```

**Contratti di prova esclusi.** In Dataverse ci sono anche cinque contratti di prova dei flussi, tutti annullati: C2026-9996…9999 e C2026-10000. Li abbiamo tolti dal pacchetto perché l'importatore li rifiuta (C2026-10000 ha cinque cifre; per 9996–9998 mancano righe o la somma non torna). L'export automatico di FL-05 nella cartella OneDrive li contiene ancora: per l'import usate i file di questo pacchetto.

## Cosa vi chiediamo

1. Importare contratti e righe (C2026-0200 c'è già: il reimport non lo duplica):

   ```powershell
   python db/caricamento/importa_commerciale.py --contratti dati/contratto.csv --righe dati/riga_contratto.csv --applica
   ```

2. Importare le scansioni:

   ```powershell
   python db/caricamento/importa_scansioni.py --scansioni dati/scansione_stand.csv --applica
   ```

3. Dirci se C2026-0204 e le 3 visite compaiono nel portale e nel cruscotto. Dopo il vostro import aggiorniamo il report Power BI: PB-04 dovrà mostrare 2 contratti firmati 2026 per 32.348 €.

## Back-office: conferma (richiesta 3)

Verificato con C2026-0204, creato dall'app il 2026-12-10: numero assegnato da Dataverse, stand P1-A13 libero al momento del salvataggio, 5 righe pari al listino (21.510 €), firma con data e scadenza dell'acconto (2026-12-25). La Panoramica mostra 2/130 stand venduti, 3 prenotati, imponibile firmato 32.348 €.

## Cosa è cambiato da parte nostra

| Data | Cambiamento | Effetto per BID |
|---|---|---|
| 2026-12-11 | app di scansione Scansione Stand pubblicata | una riga per visita, `g5_id_scansione` generato dall'app con `GUID()` e mai cambiato |
| 2026-12-11 | FL-05 scrive anche `scansione_stand.csv` | colonne `g5_id_scansione,edizione,codice_stand,rilevato_il`, ora in UTC con `Z` |
| 2026-12-11 | report Power BI pubblicato e collegato dal back-office | i numeri arrivano dalle vostre viste, nessun KPI ricalcolato |
| 2026-11-30 | (BID) pacchetto del 2026-11-23 ricevuto: C2026-0200 importato due volte su Supabase, 4 righe, 10.838 €, nessun duplicato e storico invariato | — |
