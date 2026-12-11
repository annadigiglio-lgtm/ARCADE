# Verifica portale espositori — 9 dicembre 2026

Queste schermate conservano la verifica del 9 dicembre. Per il portale corrente consultare la [guida demo](../../wiki/demo-bid.md).

Verifica eseguita in locale contro il database Supabase reale, con login reale
dei tre account demo e l'utente applicativo `bid_app`. Lo storico non è stato
modificato.

## Cosa è stato verificato

- Login reale dei tre account demo dalla pagina, senza sessioni iniettate.
- Portale espositore con riepilogo iniziale (edizione, stand, visite, contatti,
  contatti utilizzabili, imponibile) e sezioni separate per confronto, visite,
  contatti e rinnovo.
- Filtri visita per giorno e stand, con elenco limitato ai giorni e agli stand
  dell'espositore autenticato; i filtri non cambiano l'identità.
- Stati di caricamento, errore (503 simulato) e assenza di dati.
- Visualizzazione desktop 1280×900 e telefono 390×844 (schede impilate, nessun
  dato tagliato).
- Due espositori reali (`ESP001`, `ESP002`) con stand e numeri distinti
  (`P1-C01` / 208 visite / 4 contatti; `P1-C11` / 191 visite / 8 contatti).
- Staff con simulazione storica alle 15:30 del 20/12/2025, grafico e tabella
  coerenti.
- API: 22 controlli superati (filtri, 400 su parametri non validi, isolamento
  ESP001/ESP002, 401 senza token, 403 staff sul portale).

## File

| File | Contenuto |
| --- | --- |
| `before-espositore-desktop.png` | Portale precedente, desktop |
| `before-espositore-mobile.png` | Portale precedente, telefono |
| `after-espositore-desktop.png` | Nuovo portale, desktop |
| `after-espositore-mobile.png` | Nuovo portale, prima schermata su telefono |
| `after-espositore-filtri-desktop.png` | Filtro giorno attivo, desktop |
| `after-espositore-filtri-mobile.png` | Filtro giorno attivo, telefono |
| `after-espositore2-desktop.png` | Secondo espositore, desktop |
| `after-espositore2-mobile.png` | Secondo espositore, telefono |
| `after-mobile-top.png` | Riepilogo iniziale su telefono |
| `after-mobile-visite.png` | Sezione visite su telefono |
| `after-mobile-contatti.png` | Sezione contatti su telefono |
| `after-mobile-rinnovo.png` | Sezione rinnovo su telefono |
| `after-stato-caricamento.png` | Stato di caricamento |
| `after-stato-errore.png` | Errore 503 su tutte le sezioni |
| `after-stato-vuoto.png` | Risposte vuote |
| `before-staff-simulazione-desktop.png` | Staff con simulazione, prima |
| `after-staff-simulazione-desktop.png` | Staff con simulazione, dopo |
| `after-staff-simulazione-mobile.png` | Staff con simulazione, telefono |

## Come riprodurre

```powershell
node web/app.test.cjs
node api/verifica-condiviso.mjs http://127.0.0.1:8080
```

Gli screenshot sono stati prodotti con Edge headless partendo dalla pagina di
login e compilando il form con gli account demo, senza iniettare sessioni. I
file `.env.sviluppo.local` e `api/demo-accounts.local` restano esclusi da Git.
