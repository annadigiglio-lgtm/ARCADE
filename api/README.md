# API e prima demo locale

Percorso iniziale: login → cruscotto staff e login → visite del proprio stand.
Java 21, Spring Boot 3.5, JDBC e PostgreSQL; la pagina web viene servita dalla stessa
applicazione, senza richiedere un secondo server o configurazione CORS.

Per un nuovo PC di Yassin o Daniel, partire dalla
[guida ambiente di sviluppo](../docs/wiki/ambiente-sviluppo.md): descrive l'avvio
con il Supabase già configurato e non richiede un database PostgreSQL sul PC.
L'avvio Java verso Supabase usa `-FileEnv .env.sviluppo.local`; gli account
esistono già e non va eseguito `-PreparaDemo` contro il database condiviso.

## Alternativa: avvio da PowerShell con database locale di prova

Aprire un terminale nella cartella `ARCADE`. Servono Java 21 e il database locale già
caricato con gli script esistenti. Questi comandi **non ricreano il database**.

```powershell
# Solo se Maven non è installato e manca .tools/apache-maven-3.9.9:
powershell -NoProfile -ExecutionPolicy Bypass -File api/prepara-maven.ps1

# Una sola volta: crea uno staff e due espositori nel DB locale esistente.
powershell -NoProfile -ExecutionPolicy Bypass -File api/avvia.ps1 -PreparaDemo

# Avvio normale: compila, esegue i test e avvia l'applicazione.
powershell -NoProfile -ExecutionPolicy Bypass -File api/avvia.ps1
```

Aprire **http://localhost:8080**. Le credenziali generate si trovano in
`api/demo-accounts.local`, escluso da Git. Username: `staff.demo`,
`espositore.demo1`, `espositore.demo2`. La creazione rifiuta di sovrascrivere
il file o account esistenti; non rieseguirla dopo che è riuscita.

Gli utenti espositori sono associati ai primi due espositori con visite 2025.
Le password sono casuali; nel DB vengono salvate soltanto come hash BCrypt.
Il token dura un'ora ed è conservato nella memoria della pagina: ricaricare
la pagina richiede un nuovo login.

## Configurazione

`avvia.ps1` legge `.env.local` dalla radice, con i campi di `.env.local.example`.
La connessione imposta `currentSchema=arcade`, necessario alle funzioni SQL.
Per il solo sviluppo locale viene riusata la connessione di prova già presente.
Per un ambiente condiviso usare l'account applicativo `bid_app` invece
dell'amministratore e impostare una chiave JWT persistente. Nell'installazione
attuale `bid_app` ha anche permessi di scrittura per gli script di caricamento.

Variabili facoltative:

| Variabile | Default | Significato |
|---|---|---|
| `ARCADE_JWT_SECRET` | casuale a ogni avvio dello script | Almeno 32 byte; non versionare |
| `ARCADE_DEMO_ISTANTE` | `2025-12-20T11:55:00+01:00` | Istante fisso della demo; `live` usa l'ora reale |
| `PORT` | `8080` | Porta HTTP |
| `SERVER_ADDRESS` | `127.0.0.1` | Interfaccia di ascolto locale |

**Oggi** usa l'ora di Roma restituita dal server e aggiorna i dati ogni 30 secondi. Nello storico, l'utente sceglie una giornata con ingressi registrati e un orario. La simulazione avanza di 15 minuti per passo e si arresta a fine giornata. `ARCADE_DEMO_ISTANTE` imposta il punto di partenza quando la data è disponibile nello storico.

## Endpoint implementati

[Specifica OpenAPI](openapi.yaml) e [fonti SQL](../docs/wiki/viste-api.md).

- **Staff**: calendario e ora corrente, presenze per padiglione, andamento, ingressi orari per padiglione e per varco, riepilogo della giornata e dettaglio paginato dei passaggi.
- **Espositore**: riepilogo singolo e multi-stand, confronto tra edizioni, visite con filtri, contatti utilizzabili paginati e opzioni di filtro, aggregati di contatti non utilizzabili, stima di rinnovo.

Il JWT determina l'identità espositore. Le visite e i contatti del 2024 non erano rilevati. Le email sono disponibili solo nella vista dei contatti utilizzabili, con consenso, maggiore età ed email presente. I contatti non utilizzabili sono restituiti come aggregati per stand e motivo. Lo staff vede il codice del biglietto nella singola lettura. Gli errori usano `{status, message}` e un problema di connessione al database risponde 503.

## Verifica

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File api/avvia.ps1 -SoloCompila
```

I test automatici verificano credenziali, ruoli, token scaduti, edizioni non
valide e filtri dei due espositori. Usano un DB simulato e non modificano
Supabase. La prova con PostgreSQL reale va eseguita separatamente, accedendo
con i tre account locali e confrontando i dati con le viste SQL.

Con l'applicazione avviata e Node.js disponibile, la verifica HTTP/SQL automatica è:

```powershell
node api/verifica-locale.mjs
```

Controlla i tre login, i quattro endpoint staff, le visite confrontate con SQL,
i ruoli e il tentativo di cambiare espositore tramite URL. Non scrive nel database.
Per riavviare senza ricompilare un pacchetto già aggiornato, aggiungere
`-SenzaCompilare` al comando di avvio.

## Verifica web e pubblicazione

```powershell
node web/app.test.cjs
node api/verifica-condiviso.mjs http://127.0.0.1:8082
```

Il primo comando usa un DOM simulato. Il secondo verifica l'istanza in esecuzione con gli account demo locali, senza scritture sul database. Indicare l'URL effettivo dell'istanza e usare credenziali valide per quell'ambiente.

[Guida alla demo](../docs/wiki/demo-bid.md) e [pubblicazione su Render](../docs/wiki/render.md).
