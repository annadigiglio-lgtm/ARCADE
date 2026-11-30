# Power Platform (BAD)

Cartella del team BAD. Lo stato completo è nella wiki: [`docs/wiki/power-platform.md`](../docs/wiki/power-platform.md).
Il formato di scambio con BID è in [`README.md`](README.md) (scritto da BID).

Aggiornamento al **30/11/2026**: branch BAD integrato in `main`. La versione
di riferimento è la soluzione **scompattata 1.0.0.10**; lo ZIP 1.0.0.4 in Git
è storico, non va reimportato sull'ambiente aggiornato. Il back-office più
recente è **v15**, generato ma ancora da provare in Studio. Nove flussi sono
documentati e con prove registrate da BAD il 23/11; progetto Power BI presente,
refresh e confronto numeri non ancora certificati. C2026-0200 importato in
Supabase e verificato il 30/11. I CSV reali restano fuori da Git.

## Cartelle

| Cartella | Contenuto |
|---|---|
| `solution-build/` | Soluzione ARCADE BAD esportata (`ARCADEBAD_1_0_0_4.zip`, non gestita): si importa da make.powerapps.com → Soluzioni → Importa |
| `solution/ARCADEBAD/` | Soluzione 1.0.0.10 scompattata: tabelle, chiavi, relazioni, app e flussi |
| `canvas-src/` | App back-office: generatore, sorgenti `.pa.yaml`, v13/v14 e ultima versione `FUSIONWORK-BACKOFFICE_v15.msapp` (prove Studio aperte) |
| `solution-src/` | Script della soluzione: `genera_solution.py`, `patch_export.py`, `genera_scansione.py` (soluzione separata con la tabella `g5_scansione_stand`), `inventario.py` (genera `docs/wiki/inventario-dataverse.md`) |
| `import-scripts/` | `prepara_import.py`: dai dati puliti di BID prepara i file di import e il report di validazione. Non scrive in Dataverse |
| `power-automate/` | Flussi Power Automate (Adam) |
| `powerbi/` | Report Power BI (Cristian, Yenje) |
| `app-scansione/` | App di scansione allo stand (Alessandro, Lorenzo) |
| `data/` | CSV con dati personali dei referenti: **esclusa da Git**, non si condivide |

## Rigenerare l'app

Istruzioni in [`docs/wiki/guida-app-backoffice.md`](../docs/wiki/guida-app-backoffice.md). In breve:

```powershell
cd power-platform/canvas-src
python -I genera_schermate.py
pac canvas pack --sources backoffice_src --msapp FUSIONWORK-BACKOFFICE_vN.msapp --layout SourceCode
```

## Esportare la soluzione aggiornata

```powershell
pac auth create --environment https://orgbd2a22ed.crm4.dynamics.com
pac solution export --name ARCADEBAD --path solution-build/ARCADEBAD_x_y_z_w.zip --managed false
pac solution unpack --zipfile solution-build/ARCADEBAD_x_y_z_w.zip --folder solution/ARCADEBAD --packagetype Unmanaged --processCanvasApps
```

Prima di `unpack` conviene svuotare `solution/ARCADEBAD/`, così non restano file di componenti eliminati. Poi, dalla cartella `solution-src/`:

1. `python -I segnaposto_email.py ../solution/ARCADEBAD`: toglie gli indirizzi email dalle variabili d'ambiente (il repository è pubblico; i valori veri restano nell'ambiente);
2. `python -I inventario.py ../solution-build/ARCADEBAD_x_y_z_w.zip` per aggiornare l'inventario;
3. aggiungere lo zip nuovo a `solution-build/.gitignore`: contiene i valori originali.
