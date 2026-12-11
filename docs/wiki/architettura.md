# Architettura

Stato al **2026-11-09**: consegna BAD coerente con il modello; script CSV predisposto, sincronizzazione reale ancora da verificare. Vedi [verifica BAD](verifica-bad-2026-11-09.md).

## Idea centrale

Il **database PostgreSQL condiviso** è il punto d'incontro tra BID e BAD. Tutte le interfacce leggono dalla stessa fonte, e i KPI sono calcolati **una sola volta** dentro il DB (viste SQL), così i numeri coincidono ovunque. Vedi [decisione 0002](decisioni/0002-database-condiviso.md) e [decisione 0003](decisioni/0003-kpi-in-viste-sql.md).

BAD gestisce il back-office commerciale in **Dataverse** (ambiente Power Platform del progetto); i dati commerciali vengono copiati in PostgreSQL con una sincronizzazione. Vedi [decisione 0005](decisioni/0005-dataverse-sincronizzato-con-postgresql.md).

```
   CSV cliente                    Power Apps (BAD)
 (biglietti, tornelli, visite)          │
          │                        Dataverse (BAD)
          │                             │  sincronizzazione
          ▼  ETL (BID)                  ▼  (da definire)
   ┌─────────────────────────────────────────────────────┐
   │        PostgreSQL – modello dati condiviso          │
   │   tabelle pulite  +  viste KPI (unica definizione)  │
   └─────────────────────────────────────────────────────┘
          │                                   │
   API Spring Boot (BID)                Power BI (BAD)
     │              │                         │
 Cruscotto staff  Portale espositori    Report direzione
     (BID)            (BID)                 (BAD)
                     ▲
          Scansioni BAD (da fare) -> Dataverse -> PostgreSQL
```

## Componenti

| Componente | Team | Cartella repo | Note |
|---|---|---|---|
| Schema e script DB | BID | `db/` | Tabelle, viste KPI, script di caricamento |
| Dati grezzi | — | `data/` | Copia dei file del cliente (attenzione ai dati personali, vedi sotto) |
| REST API | BID | `api/` | Java / Spring Boot, specifica OpenAPI |
| Interfacce web | BID | `web/` | Cruscotto staff, portale espositori |
| Power Platform | BAD | `power-platform/` | Power Apps, Power Automate, Power BI |
| Documentazione | tutti | `docs/` | Questa wiki |

## Sincronizzazione Dataverse → PostgreSQL

Senza licenze premium Power Automate non può chiamare le API BID (azione HTTP) né scrivere su PostgreSQL. Opzioni:

| Opzione | Chi | Come | Pro | Contro |
|---|---|---|---|---|
| **A. Lettura automatica dalle API Dataverse** | BID | Un job in Spring Boot legge ogni pochi minuti i record nuovi o modificati tramite la Web API di Dataverse e li scrive in PostgreSQL | Automatica, quasi in tempo reale | Serve una registrazione dell'applicazione in Microsoft Entra ID e un utente applicativo nell'ambiente: la scuola potrebbe bloccarla |
| **B. Esportazione e caricamento** | BAD esporta, BID carica | Export da Dataverse in CSV/Excel, poi lo script di caricamento BID lo importa | Nessun permesso speciale, stesso codice del caricamento storico | Manuale, dati aggiornati solo quando si esporta |

Il flusso operativo usa l'opzione B. Il 30 novembre C2026-0200 e quattro righe sono stati importati e reimportati su Supabase. L'[importatore commerciale](../../db/caricamento/importa_commerciale.py) valida il formato senza DB e scrive in transazione con `--applica`. Il primo export reale delle scansioni con UUID sorgente resta da verificare. L'opzione A richiederebbe autorizzazioni Entra ID e non è implementata.

## Punti aperti

- [x] Dove ospitare PostgreSQL: **Supabase**, piano gratuito ([decisione 0006](decisioni/0006-supabase.md), [guida](guida-supabase.md))
- [x] Import commerciale pilota via CSV. Restano export completo e verifica del report Power BI.
- [x] Mappatura commerciale validata su C2026-0200.
- [ ] Formato e endpoint per le scansioni dell'app di BAD: l'app non può chiamare le API BID senza connettori premium, va ripensato (es. scansioni salvate in Dataverse e sincronizzate)
- [x] Cruscotto Staff con polling ogni 30 secondi in modalità Oggi e riproduzione dello storico. Il polling legge gli eventi già acquisiti nel DB.
- [x] API BID: login, ruoli e isolamento verificati il 2/11; accessi BAD da verificare separatamente.
- [ ] I file del cliente contengono dati personali: decidere se versionarli su Git o tenerli fuori (`.gitignore`)

## Sicurezza e privacy (requisiti del cliente)

- **Isolamento espositori**: il filtro sull'espositore va applicato lato server (API/DB), mai solo nel frontend.
- **Minori** (fascia 14-17 e simili): niente dati identificativi esposti; usare solo dati aggregati.
- **Dati personali** (email, nomi): non esporli dove non servono; valutare pseudonimizzazione.
