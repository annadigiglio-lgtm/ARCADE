"""Controlli statici BAD; --live confronta le sorgenti Power BI con Supabase READ ONLY.

Non esegue flussi/app, non aggiorna il report e non importa CSV.
"""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PP = ROOT / 'power-platform'


def controlla():
    model = PP / 'powerbi/ARCADE-direzione.SemanticModel/definition/tables'
    tables, sources = {}, {}
    for path in sorted(model.glob('*.tmdl')):
        content = path.read_text(encoding='utf-8-sig')
        members = re.findall(r"^\t(?:column|measure) (?:'([^']+)'|([^ =\r\n]+))", content, re.M)
        tables[path.stem] = {a or b for a, b in members}
        match = re.search(r'Schema="arcade",\s*Item="([a-z_]+)"', content)
        if not match:
            raise ValueError(f'Sorgente non riconosciuta: {path.name}')
        columns = set(re.findall(r'^\s*sourceColumn: ([a-z_]+)\s*$', content, re.M))
        derived = set(re.findall(r'Table.AddColumn\([^,]+,\s*"([a-z_]+)"', content))
        sources.setdefault(match[1], set()).update(columns - derived)
    if not tables:
        raise ValueError('Modello Power BI assente')
    report = PP / 'powerbi/ARCADE-direzione.Report/definition'
    docs = {p: json.loads(p.read_text(encoding='utf-8-sig')) for p in report.rglob('*.json')}
    def walk(value):
        if isinstance(value, dict):
            for kind in ('Column', 'Measure'):
                field = value.get(kind)
                if isinstance(field, dict):
                    entity = field.get('Expression', {}).get('SourceRef', {}).get('Entity')
                    prop = field.get('Property')
                    if entity and prop and prop not in tables.get(entity, set()):
                        raise ValueError(f'Campo report non trovato: {entity}.{prop}')
            for child in value.values():
                walk(child)
        elif isinstance(value, list):
            for child in value:
                walk(child)
    for value in docs.values():
        walk(value)
    pages = json.loads((report / 'pages/pages.json').read_text(encoding='utf-8-sig'))['pageOrder']
    for page in pages:
        if not (report / 'pages' / page / 'page.json').exists():
            raise ValueError('Pagina Power BI mancante')
    solution = PP / 'solution/ARCADEBAD'
    for path in solution.rglob('*.xml'):
        ET.parse(path)
    flows = list((solution / 'Workflows').glob('*.json'))
    for path in flows:
        json.loads(path.read_text(encoding='utf-8-sig'))
    version = ET.parse(solution / 'Other/Solution.xml').findtext('.//SolutionManifest/Version')
    archives = list((PP / 'solution-build').glob('*.zip')) + list((PP / 'canvas-src').glob('*.msapp'))
    for path in archives:
        with zipfile.ZipFile(path) as archive:
            if archive.testzip():
                raise ValueError(f'Archivio non integro: {path.name}')
    print(f'Statico OK: {len(tables)} tabelle Power BI, {len(pages)} pagine, riferimenti campi coerenti; {len(flows)} flussi JSON; soluzione {version}; {len(archives)} archivi integri.')
    return sources


def live(sources, env_path, psql):
    env = os.environ.copy()
    mapping = dict(DB_HOST='PGHOST', DB_PORT='PGPORT', DB_NAME='PGDATABASE',
                   DB_USER='PGUSER', DB_PASSWORD='PGPASSWORD', DB_SSLMODE='PGSSLMODE')
    for line in env_path.read_text(encoding='utf-8-sig').splitlines():
        match = re.fullmatch(r'\s*([A-Z_]+)\s*=\s*(.*?)\s*', line)
        if match and match[1] in mapping:
            env[mapping[match[1]]] = match[2].strip('\"\'')
    env.update(PGCONNECT_TIMEOUT='12', PGCLIENTENCODING='UTF8')
    sql = """BEGIN READ ONLY;
SET LOCAL statement_timeout='15000';
SELECT json_build_object(
 'columns',(SELECT json_agg(json_build_object('table',table_name,'column',column_name)) FROM information_schema.columns WHERE table_schema='arcade'),
 'permissions',(SELECT json_object_agg(table_name,has_table_privilege('bad_powerbi',quote_ident(table_schema)||'.'||quote_ident(table_name),'SELECT')) FROM information_schema.views WHERE table_schema='arcade'),
 'contract',(SELECT count(*) FROM arcade.contratto WHERE id_contratto='C2026-0200'),
 'scan_uuid',EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='arcade' AND table_name='scansione_stand' AND column_name='g5_id_scansione' AND data_type='uuid'));
COMMIT;"""
    result = subprocess.run([psql, '-X', '-w', '-qAt', '-v', 'ON_ERROR_STOP=1'],
                            input=sql.encode('utf-8'), capture_output=True, env=env, timeout=30)
    if result.returncode:
        raise ValueError('Verifica DB fallita: controllare connessione e permessi; dettagli riservati non stampati')
    data = json.loads(result.stdout.decode('utf-8').strip())
    actual = {}
    for row in data['columns']:
        actual.setdefault(row['table'], set()).add(row['column'])
    for source, columns in sources.items():
        missing = columns - actual.get(source, set())
        if missing:
            raise ValueError(f'Sorgente Power BI {source}: colonne mancanti {sorted(missing)}')
        if not data['permissions'].get(source):
            raise ValueError(f'Permesso BAD non verificato per {source}')
    print(f'Supabase READ ONLY OK: {len(sources)} sorgenti Power BI e relative colonne presenti; SELECT BAD confermato (non prova di login BAD).')
    print('C2026-0200:', 'presente' if data['contract'] else 'assente')
    print('UUID scansioni:', 'presente' if data['scan_uuid'] else 'ASSENTE')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--live', action='store_true')
    parser.add_argument('--env', type=Path, default=ROOT / '.env.docker.local')
    parser.add_argument('--psql', default='psql')
    args = parser.parse_args()
    try:
        sources = controlla()
        if args.live:
            live(sources, args.env, args.psql)
        return 0
    except (ValueError, OSError, ET.ParseError, zipfile.BadZipFile, subprocess.TimeoutExpired) as exc:
        print(f'Verifica fallita: {exc}', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
