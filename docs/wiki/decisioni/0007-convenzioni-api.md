# 0007. Convenzioni tra DB, API e web

- **Data:** 2026-10-23
- **Stato:** accettata
- **Chi ha deciso:** BID (Anna, Yassin)

## Contesto

Prima del SAL 1 (2026-10-30) va congelato il contratto API. Servono regole comuni su quali dati l'API legge, in che formato li restituisce, come protegge i dati degli espositori e come si mostra il "tempo reale" in una demo che si svolge quando la fiera non è in corso.

## Decisione

| Tema | Regola |
|---|---|
| Fonte dei numeri | KPI condivisi in `db/viste_api.sql` e `db/viste_kpi.sql`. Le query per varchi e filtri leggono le fonti elencate nella [mappa SQL](../viste-api.md). |
| JSON | Nomi in `camelCase`; date in ISO 8601 con fuso (`2025-12-20T11:55:00+01:00`); importi come numeri; percentuali come frazione (`0.708`). La formattazione la fa il web |
| Autenticazione | Login con JWT (Spring Security); il token contiene `ruolo` e `idEspositore`; password salvate in BCrypt |
| Isolamento espositori | L'`idEspositore` si prende **sempre dal token**; gli URL usano `/espositore/me/...`, mai un id |
| Tempo reale | In modalità **Oggi**, il cruscotto chiede i dati **ogni 30 secondi**. |
| Demo | `ARCADE_DEMO_ISTANTE` configura il riferimento iniziale. Il cruscotto può passare un istante esplicito scelto nello storico oppure leggere l'ora reale da `/affluenza/adesso`. |
| Paginazione | Contatti con `?page=0&size=50` e totali. Dettaglio passaggi con `?page=0` e un risultato aggiuntivo se esiste una pagina seguente. |
| Accesso ai dati | Spring JDBC con parametri bindati. Gli script SQL in `db/` gestiscono schema, migrazioni e viste. |
| Database per lo sviluppo API | Supabase con l'utente `bid_app` (l'API legge soltanto); il database locale è facoltativo |

## Perché

- Una sola fonte per i numeri: cruscotto, portale e Power BI danno gli stessi valori.
- Il polling è il metodo più semplice e funziona con qualunque tecnologia del frontend; le presenze cambiano nell'arco di minuti.
- Con l'istante come parametro la demo "rivede" una giornata vera del 2025 come se fosse in diretta, senza dati inventati.
- Prendere l'id dal token impedisce a un espositore di leggere i dati di un altro cambiando l'URL.

## Conseguenze

- Le funzioni del cruscotto devono rispondere in pochi secondi (oggi 0,4-1,3 s in locale).
- Servono utenti di demo nel database: almeno uno staff e due espositori.
