# Viste lette dalle API

Le specifiche iniziali risalgono al 2026-10-23. Questa pagina descrive le fonti usate dagli endpoint attuali.

I KPI condivisi sono definiti in [`db/viste_api.sql`](../../db/viste_api.sql) e [`db/viste_kpi.sql`](../../db/viste_kpi.sql). I raggruppamenti per varco e i filtri di dettaglio usano le query SQL del controller. [Decisione sui KPI](decisioni/0003-kpi-in-viste-sql.md).

La [specifica OpenAPI](../../api/openapi.yaml) contiene URL, ruoli, parametri e campi JSON. Le tabelle qui sotto indicano i nomi delle colonne SQL.

## Regole

- **Cruscotto: funzioni con l'istante come parametro** (`..._al(istante)`). Il web invia lo stesso istante a tutte le richieste. Può essere l'ora corrente del server o un orario selezionato nello storico. Nessun numero guarda oltre quell'istante.
- **Portale: viste `v_espositore_*` con la colonna `id_espositore`**. L'API filtra sempre con `WHERE id_espositore = <id preso dal token>`, mai da un parametro dell'URL.
- **Accesso ai dettagli**: lo Staff vede il codice del biglietto nel dettaglio delle letture. Gli espositori vedono le email dei soli contatti utilizzabili di loro competenza, tramite `v_contatti_espositore`. Gli altri contatti sono restituiti come aggregati.
- Nel DB i nomi sono in `snake_case`, l'API li restituisce in `camelCase`.

## Endpoint e fonti

### Cruscotto staff (ruolo `STAFF`)

| Endpoint | Fonte | Colonne | Mostra |
|---|---|---|---|
| `GET /affluenza/calendario` | `v_ingresso`, `edizione` | Giornate, orari e offset | Date storiche selezionabili e riferimento iniziale |
| `GET /affluenza/adesso` | Orologio del server | `istante` | Ora reale nel fuso Europe/Rome |
| `GET /affluenza/ingressi-varchi` | `varco`, `v_ingresso` | `ora`, `padiglione`, `codice_varco`, `ingressi`, `persone` | Passaggi orari o a intervalli di cinque minuti per varco |
| `GET /affluenza/passaggi` | `v_ingresso` | `rilevato_il`, `codice_varco`, `codice_biglietto`, `persone` | Letture valide per fascia, con filtri opzionali per varco o padiglione |
| `GET /affluenza/padiglioni` | `presenze_al(istante)` | `padiglione`, `nome_padiglione`, `presenti`, `istante` | Persone presenti ora in ogni padiglione |
| `GET /affluenza/andamento` | `andamento_al(istante)` | `istante`, `padiglione`, `presenti` | Curva della giornata ogni 5 minuti, dall'apertura a ora |
| `GET /affluenza/ingressi` | `ingressi_al(istante)` | `ora`, `padiglione`, `ingressi`, `persone` | Ingressi per ora e padiglione fino a ora |
| `GET /affluenza/giornata` | `giornata_al(istante)` | `giorno`, `visitatori`, `ingressi`, `picco_presenti`, `picco_istante` | Totali della giornata e picco raggiunto finora |

Esempio: `SELECT * FROM presenze_al('2025-12-20 11:55+01')` → P1 11.307, P2 3.140, P3 1.618 (totale 16.065, il picco 2025).

### Portale espositori (ruolo `ESPOSITORE`)

| Endpoint | Fonte | Colonne | Mostra |
|---|---|---|---|
| `GET /espositore/me/riepilogo?edizione=` | `v_espositore_riepilogo` | `id_espositore`, `edizione`, `ragione_sociale`, `codice_stand`, `padiglione`, `nome_padiglione`, `mq`, `posizione`, `imponibile`, `visite`, `contatti`, `contatti_con_consenso`, `costo_per_contatto`, `ora_di_punta`, `media_visite_padiglione` | Riepilogo di fine fiera, con la media del padiglione come termine di paragone |
| `GET /espositore/me/riepiloghi?edizione=` | `v_espositore_riepilogo` | Come il riepilogo singolo | Stesso riepilogo per tutti gli stand dell'espositore |
| `GET /espositore/me/contatti/filtri?edizione=` | `v_contatti_espositore`, `edizione` | `codice_stand`, `tipo`, `valore` | Giorni dell'edizione e opzioni di filtro dei contatti autorizzati |
| `GET /espositore/me/contatti/non-utilizzabili?edizione=` | `contatto_stand`, `fascia_eta`, contratti firmati | `codice_stand`, `motivo`, `totale` | Conteggi per motivo, senza dettagli personali |
| `GET /espositore/me/visite?edizione=&giorno=&codiceStand=` | `v_espositore_visite_ora` | `id_espositore`, `edizione`, `codice_stand`, `giorno`, `ora`, `scansioni` | Visite al proprio stand per giorno e ora, con filtri opzionali per giorno e stand |
| `GET /espositore/me/contatti?edizione=&page=&size=` | `v_contatti_espositore` | `id_contatto`, `id_espositore`, `edizione`, `codice_stand`, `raccolto_il`, `email`, `fascia_eta`, `provincia`, `interesse` | Contatti raccolti (paginati) |
| `GET /espositore/me/confronto` | `v_espositore_confronto` | `id_espositore`, `edizione`, `codice_stand`, `padiglione`, `mq`, `imponibile`, `visite`, `contatti`, `ingressi_padiglione` | Confronto tra edizioni |
| `GET /espositore/me/rinnovo` | `v_espositore_rinnovo` | `id_espositore`, `edizione_rinnovo`, `codice_stand`, `padiglione`, `mq`, `posizione`, `prezzo_area_stimato`, `prelazione_fino_al`, `gia_rinnovato` | Proposta di rinnovo sullo stesso stand |

Note:
- Visite e contatti esistono **solo dal 2025**: per il 2024 `visite`, `contatti` e `contatti_con_consenso` sono `NULL` ("non rilevati", non zero); nel confronto resta il traffico del padiglione.
- `media_visite_padiglione` è una media su tutti gli stand del padiglione: dato aggregato, non di un concorrente.
- `prezzo_area_stimato` = mq × prezzo al mq del padiglione (listino dell'edizione successiva) + maggiorazione di posizione; senza extra e prima degli sconti.

### Comune

| Endpoint | Fonte |
|---|---|
| `POST /auth/login` | tabella `utente` (password in BCrypt) |

## Verifiche fatte (database locale, 2026-10-23)

- `presenze_al` coincide con `v_presenze_stimate` in ogni istante di entrambe le edizioni (0 differenze).
- `giornata_al` a fine giornata dà gli stessi visitatori di `v_kpi_visitatori_giorno`.
- `costo_per_contatto` del riepilogo coincide con `v_kpi_costo_contatto` per tutti gli espositori.
- Somma delle visite in `v_espositore_visite_ora` = 35.301, come nel controllo del caricamento.
- Tempi in locale: `presenze_al` 0,4 s, `andamento_al` 0,8 s, `giornata_al` 1,1-1,3 s, viste del portale sotto 0,25 s.

## Da decidere

- **Soglia di affollamento** per gli avvisi del cruscotto: manca la capienza dei padiglioni, va chiesta al cliente e salvata nella tabella `parametro`.
