# Demo BID

## Versione corrente

I portali Staff ed Espositore usano il tema **Retro Cabinet** scuro e il menu **Vai alla sezione**. Su desktop largo il menu aperto occupa la colonna sinistra. A menu chiuso il contenuto riprende tutta la larghezza e, durante lo scorrimento, resta la sola icona. Le [schermate del 9 dicembre](../verifica/2026-12-09/README.md) documentano una revisione visiva precedente.

## Avvio e versione

L'app comprende cruscotto staff, confronto espositori, contatti consentiti e
proposta di rinnovo. Le modifiche API/web richiedono build e deploy insieme;
non servono ulteriori script SQL per questi endpoint: usano viste già pubblicate.
La simulazione legge lo storico, non crea eventi 2026 e non dimostra l'integrazione BAD.

Per avviare dal repository con le impostazioni Supabase private già presenti:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File api/avvia.ps1 -FileEnv .env.docker.local
```

Aprire l'URL indicato all'avvio. Java usa la porta 8080 per impostazione
predefinita, oppure il valore di `PORT`. Per Docker usare `APP_PORT`.
Account demo e password nel file locale ignorato `api/demo-accounts.local`.
Non copiare password in slide, wiki, messaggi di gruppo o repository.
Su Render usare il servizio esistente `arcade-milano`, piano Free: **Manual Deploy →
Deploy latest commit**, dopo il push. Non creare nuovi servizi o database.
Controllare che il commit distribuito corrisponda alla versione da mostrare.

## Percorso della dimostrazione

1. Accedere come `staff.demo`. Scegliere **Oggi** per usare l'ora italiana corrente oppure una data con ingressi registrati. Nella demo, il 20 dicembre 2025 alle 11:55 è l'istante iniziale configurato.
2. Scegliere un orario, usare **−15 min** o **+15 min**, poi provare la riproduzione, la pausa e il ritorno a **Oggi**. Nel riepilogo distinguere visitatori entrati, letture dei biglietti e picco simultaneo stimato nei tre padiglioni. In **Traffico per fascia oraria** selezionare un numero per vedere varco, ora, codice del biglietto e persone associate alla lettura.
3. Uscire e accedere come `espositore.demo1`. Partire dal riepilogo in alto:
   edizione 2025, stand P1-C01, visite, contatti, contatti utilizzabili e
   imponibile. Sotto, il confronto 2024/2025: mq, imponibile, visite, contatti,
   ingressi al padiglione. Il trattino indica dato non rilevato; nel 2024
   mancano le visite agli stand, non sono zero.
4. Selezionare 2025 per visite e contatti. Nella sezione visite scegliere un
   giorno (per esempio 20/12/2025) e mostrare che il totale e la tabella si
   restringono senza cambiare i dati a cui l'account ha accesso. Provare anche
   lo stand, poi «Azzera filtri». Nei Contatti, mostrare il filtro per più
   giornate e la distinzione tra contatti utilizzabili paginati e conteggi
   aggregati per motivo di esclusione. Evitare proiezioni con email reali: per la
   presentazione fermarsi alla spiegazione o usare fixture locali.
5. Mostrare la stima rinnovo dell'edizione successiva all'ultimo contratto
   firmato: area/posizione, senza sconti o extra. Prezzi e prelazione sono
   proposte; il flag include preventivi e non prova una vendita firmata.
   Nessun pulsante conclude una prenotazione.
6. Uscire e accedere come `espositore.demo2`: verificare che gli stand siano
   diversi (P1-C11) e che non restino dati del primo account, anche con i
   filtri visita. Su telefono, le tabelle più larghe scorrono nel proprio
   riquadro. Il selettore mostra le edizioni con contratti firmati dell'account.

## Verifiche ripetibili

```powershell
node web/app.test.cjs
node api/verifica-condiviso.mjs http://127.0.0.1:8082
```

Il secondo comando usa gli account demo locali e controlla via HTTP tre login,
ruoli, visite/riepilogo, confronto/rinnovo, contatti paginati, tentativi di
cambiare identità via URL e istanti storici. Non stampa email, password o token.
Dopo il deploy usare `https://arcade-milano.onrender.com` al posto dell'URL locale.
Aprire in anticipo l'ambiente gratuito e verificare che sia pronto prima della demo.

Test privacy SQL: caricare schema e viste KPI in DB locale **vuoto di prova**,
poi `db/test_privacy_portale.sql`; i cinque contatti sono sintetici e il test
termina con ROLLBACK. Mai caricare fixture nel database condiviso.

## Stato e dipendenze

Verifiche del 9/12: 13 test Java, test frontend con DOM simulato, 22 controlli
HTTP su Supabase reale (filtri visite, parametri non validi, isolamento dei due
espositori, ruoli) e revisione visiva desktop/telefono con screenshot
prima/dopo. Nessuna scrittura DB durante la verifica.

Verifiche del 16/11: nove test Java passati, privacy PostgreSQL verificata,
frontend verificato con DOM simulato e flussi HTTP locali su Supabase passati.
Deploy Render eseguito dall'utente e verificato via HTTPS il 16/11:
pagina/asset aggiornati, tre login, endpoint staff e portale, contatti paginati,
isolamento e simulazione superati.

Il contratto C2026-0200 è stato importato e reimportato il 30 novembre (4 righe, imponibile 10.838 euro). Restano da verificare l'export completo, le scansioni reali, il refresh di Power BI e le definizioni ancora aperte. La simulazione staff legge eventi storici. [Stato Power Platform](power-platform.md).
