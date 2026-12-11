# Avvio Power BI — riscontro per BAD, 2026-11-09

## Stato corrente — 30 novembre 2026

21 viste leggibili dal ruolo BAD, comprese le quattro estensioni già pubblicate.
Il modello Power BI ricevuto nel branch BAD usa 14 sorgenti SQL: tutte le
colonne richieste risultano presenti e SELECT verificato in sola lettura.
Non è una prova di login con password BAD o di refresh in Power BI Desktop.
Host, database, utente e schema indicati nella sezione Connessione restano invariati.

C2026-0200 è ora importato su Supabase: 4 righe, imponibile 10.838 euro,
saldo registrato, nessun importo monetario incassato disponibile. Import e
reimport superati; nessuna modifica ai 198 contratti storici.
I CSV template in `power-platform/` restano vuoti; il pacchetto reale del
23/11 ricevuto fuori da Git è stato usato per la prova.
UUID scansioni già pubblicato; primo export reale scansioni ancora atteso.
Le sezioni datate sotto sono riscontri storici, superati da questo aggiornamento.

## Pubblicazione verificata — 13 novembre 2026

L'utente ha eseguito `db/pubblica_api_supabase.sql` nello SQL Editor.
Verifica successiva su Supabase in transazione READ ONLY: tutte e quattro
le nuove viste presenti, interrogabili dall'account BID e con SELECT per
`bad_powerbi`. Non è una prova di login nel programma Power BI con password BAD.

| Controllo | Risultato |
|---|---|
| Rinnovo 2025 | 70 su 88, tasso 0.7955 (79,55%); 18 persi, 40 nuovi, 110 attuali |
| Conversione 2024 | 34.447 entrati / 35.719 venduti, tasso 0.9644 |
| Conversione 2025 | 41.041 entrati / 42.556 venduti, tasso 0.9644 |
| Vendite biglietti 2024 | 35.719 biglietti, somma prezzi 944.396,60 euro |
| Vendite biglietti 2025 | 42.556 biglietti, somma prezzi 1.245.772,50 euro |
| Riconciliazione | Totali vendite uguali a `biglietto`; conversione uguale ai biglietti distinti con passaggi validi nella stessa edizione |
| Pagamenti | 198 righe come i contratti; importi incassati tutti NULL, come previsto |
| C2026-0200 | Non ancora importato alla verifica del 13 novembre |

Alla verifica del 13 novembre il 2026 non conteneva contratti: i 110 espositori indicati come persi sono
una differenza provvisoria rispetto al 2025, **non un risultato commerciale**.
Non usare il tasso di rinnovo 2026 per conclusioni prima del caricamento.
Per le verifiche aperte dopo l'import vedere la sezione finale.

## Connessione

- Server Session Pooler: `aws-1-eu-central-1.pooler.supabase.com`
- Porta: `5432`; database: `postgres`; SSL richiesto.
- Utente Power BI: `bad_powerbi.woomhgyyabzwkmbftkqo`.
- Schema da selezionare: `arcade`.

Il ruolo `bad_powerbi` ha accesso alle 21 viste verificate con l'account BID. Il controllo dei permessi è distinto dalla prova di connessione con la password dedicata. Le credenziali vanno condivise in privato con chi usa Power BI.

## Verifiche ancora aperte

1. Provare login e refresh in Power BI Desktop con il ruolo `bad_powerbi`.
2. Confrontare C2026-0200 e gli indicatori del report con i risultati in PostgreSQL.
3. Provare l'import del primo export reale delle scansioni con UUID sorgente e verificare il reinvio.
4. Confermare le formule KPI e gli importi effettivamente incassati con il team.

[Stato Power Platform](power-platform.md) e [istruzioni di importazione](../../power-platform/README.md).
