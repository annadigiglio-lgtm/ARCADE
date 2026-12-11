# ARCADE Milano

Progetto Laboratorio Integrato BAD + BID — ITS ICT Piemonte, 2026.

Piattaforma per Factory Studios: gestione della vendita di spazi e sponsorizzazioni e Business Intelligence per il festival ARCADE Milano.

## Struttura del repository

| Cartella            | Contenuto                       |
| ------------------- | ------------------------------- |
| `docs/`           | Documentazione di progetto (wiki in [`docs/wiki/`](docs/wiki/README.md)) |
| `data/`           | Dati forniti dal cliente        |
| `db/`             | Schema dati PostgreSQL e script |
| `api/`            | REST API Java/Spring Boot       |
| `web/`            | Interfacce web                  |
| `power-platform/` | Soluzione Power Platform        |

## Avviare la prima demo locale

**Yassin e Daniel: iniziare dalla [guida ambiente di sviluppo](docs/wiki/ambiente-sviluppo.md).**
Include strumenti da installare, clone, configurazione privata Supabase, avvio
con Docker o Java, lavoro su API e pagine e verifica prima della pubblicazione.

API Spring Boot e pagine staff/espositore: istruzioni in [`api/README.md`](api/README.md).
Il flusso commerciale da concordare con BAD è descritto in
[`power-platform/README.md`](power-platform/README.md).

## Avvio e condivisione con Docker

Il repository include `Dockerfile`, `compose.yaml` e un file ambiente di esempio.
Istruzioni per avvio sul PC, accesso del gruppo e database:
[`docs/wiki/docker.md`](docs/wiki/docker.md).
La porta di Docker dipende da `APP_PORT`. La configurazione locale descritta nella guida usa **http://localhost:8081**. Per Java la porta predefinita è **8080**.

Per avviare o controllare Docker dalla cartella `ARCADE`:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File avvia-docker.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File avvia-docker.ps1 -Azione stato
```

Ambiente condiviso su Render e Supabase: **https://arcade-milano.onrender.com**. La pubblicazione su Render è manuale e segue il push su GitHub. [Guida di pubblicazione](docs/wiki/render.md).

## Portali Staff ed Espositore

Il portale Staff offre **Oggi**, storico per data e ora, simulazione a passi di 15 minuti e dettaglio dei passaggi per varco. Il portale Espositore mostra i risultati dei propri stand, con confronto tra edizioni e filtri per visite e contatti. Entrambi usano il menu **Vai alla sezione** e il tema scuro **Retro Cabinet**. [Guida alla demo](docs/wiki/demo-bid.md).

## Team

Aggiornamento integrazione **30 novembre 2026**: branch BAD unito a `main`
con i commit originali; soluzione scompattata 1.0.0.10, sorgenti back-office v15,
9 flussi e progetto Power BI a 7 pagine disponibili. C2026-0200 importato e
reimportato su Supabase: 1 contratto, 4 righe, imponibile 10.838 euro, storico
invariato. Riepilogo e confronto API verificati localmente sui dati condivisi;
smoke test Render superato. Refresh/controllo numeri in Power BI e prove app
in Studio restano aperti. Stato operativo in [Power Platform](docs/wiki/power-platform.md).

Il SAL del **4 dicembre 2026** appartiene al [calendario di progetto](docs/wiki/programma.md). Lo stato e le verifiche pendenti sono nella [checklist operativa](docs/wiki/todo.md).

- BID: Anna Digiglio, Daniel Quattrone, Yassin En Naour
- BAD: Alessandro Terlingo, Cristian Provenzano, Lorenzo Musto, Adam Nekkouss, Durand Yenje Boum
