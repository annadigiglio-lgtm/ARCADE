# ARCADE Milano – consegna BAD (Power Platform), Gruppo 5

Consegna del 2026-12-11. Team leader: Alessandro Terlingo. Repository: github.com/annadigiglio-lgtm/ARCADE (cartelle `power-platform/` e `docs/`).

| Cartella | Contenuto |
|---|---|
| `1-soluzione-dataverse` | soluzione **ARCADE BAD 1.0.0.16** non gestita: 8 tabelle `g5_`, 9 flussi Power Automate, app back-office, app di scansione, variabili d'ambiente (le email sono sostituite da `indirizzo-del-team@example.com`) |
| `2-app` | `FUSIONWORK-BACKOFFICE_v17.msapp` (back-office commerciale, 10 schermate) e `ARCADE-ScansioneStand_v1.msapp` (app di scansione da telefono, 5 schermate, con +1 visita e annulla ultima) |
| `3-power-bi` | progetto `ARCADE-direzione.pbip` (7 pagine, 16 tabelle dalle viste SQL di BID), generatore `genera_report.py`, screenshot di PB-04 |
| `4-flussi` | una scheda per ognuno dei 9 flussi (FL-00…FL-08) con trigger, azioni e prove |
| `5-documentazione` | wiki del progetto: analisi funzionale, schema Dataverse, inventario, guide, decisioni, piano BAD |
| `6-integrazione-BID` | pacchetto consegnato a BID: CSV di contratti, righe e scansioni validati con i loro importatori |

## Cosa fa la parte BAD

| Fase | Prodotto | Cosa si vede nella demo |
|---|---|---|
| Prima della fiera | back-office + flussi | preventivo in 4 passi, numero assegnato da Dataverse, firma, scadenze, email di preventivo PDF e promemoria, planimetria 3D, disponibilità degli sponsor sull'edizione |
| Durante | app Scansione Stand | scelta dello stand da QR o elenco, +1 visita, riepilogo; le visite vanno a PostgreSQL con FL-05 |
| Dopo | Power BI + schermata Rinnovi | KPI della direzione (saturazione, ricavo al m², rinnovi, conversione, affluenza, costo per contatto) e inviti al rinnovo |

## Come si importa

1. make.powerapps.com → ambiente → Soluzioni → Importa → `ARCADEBAD_1_0_0_16_unmanaged.zip`.
2. Collegare i riferimenti di connessione (Dataverse, OneDrive for Business, Office 365 Outlook) e impostare le variabili `g5_CartellaExport` e `g5_EmailProva`.
3. Il report Power BI si apre con Power BI Desktop (`ARCADE-direzione.pbip`); la password dell'utente di sola lettura `bad_powerbi` si chiede a BID.

Dettagli e prove: `5-documentazione/wiki/piano-bad.md`.
