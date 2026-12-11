package it.arcade;

import java.sql.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class DataController {
    private static final ZoneId ROME = ZoneId.of("Europe/Rome");
    private final JdbcTemplate db;
    private final OffsetDateTime demoInstant;
    DataController(JdbcTemplate db,@Value("${arcade.demo.istante}") String demoInstant) {
        this.db=db; this.demoInstant="live".equals(demoInstant) ? null : OffsetDateTime.parse(demoInstant);
    }
    @GetMapping("/affluenza/calendario")
    Map<String,Object> calendario() {
        var days=db.query("""
            SELECT DISTINCT i.giorno, e.ora_apertura, e.ora_chiusura
            FROM arcade.v_ingresso i
            JOIN arcade.edizione e ON e.anno = i.edizione
                AND i.giorno BETWEEN e.data_inizio AND e.data_fine
            WHERE e.anno BETWEEN 2024 AND 2026
                AND i.giorno < (now() AT TIME ZONE 'Europe/Rome')::date
            ORDER BY giorno DESC
            """,(rs,index) -> {
                var day=rs.getObject("giorno",LocalDate.class);
                var opening=rs.getObject("ora_apertura",LocalTime.class);
                var closing=rs.getObject("ora_chiusura",LocalTime.class);
                return Map.of("giorno",day,"apertura",opening.toString(),"chiusura",closing.toString(),
                    "offset",day.atTime(opening).atZone(ROME).getOffset().getId());
            });
        var reference=demoInstant==null ? now() : demoInstant;
        return Map.of("giornate",days,"riferimento",reference.format(DateTimeFormatter.ISO_OFFSET_DATE_TIME));
    }
    @GetMapping("/affluenza/adesso")
    Map<String,String> adesso() { return Map.of("istante",now().format(DateTimeFormatter.ISO_OFFSET_DATE_TIME)); }

    private static OffsetDateTime now() { return OffsetDateTime.now(ROME); }

    // The names are constants, never supplied by a request. All values are bound parameters.
    @GetMapping("/affluenza/padiglioni") List<Map<String,Object>> presenze(@RequestParam(required=false) OffsetDateTime istante) { return at("presenze_al",istante); }
    @GetMapping("/affluenza/andamento") List<Map<String,Object>> andamento(@RequestParam(required=false) OffsetDateTime istante) { return at("andamento_al",istante); }
    @GetMapping("/affluenza/ingressi") List<Map<String,Object>> ingressi(@RequestParam(required=false) OffsetDateTime istante) { return at("ingressi_al",istante); }
    @GetMapping("/affluenza/ingressi-varchi")
    List<Map<String,Object>> ingressiVarchi(@RequestParam(required=false) OffsetDateTime istante,
            @RequestParam(defaultValue="false") boolean cinqueMinuti) {
        var instant=affluenzaInstant(istante);
        var start=instant.atZoneSameInstant(ROME).toLocalDate().atStartOfDay(ROME).toOffsetDateTime();
        return db.query("""
            SELECT CASE WHEN ? THEN date_bin(INTERVAL '5 minutes', i.rilevato_il, TIMESTAMPTZ '2000-01-01 00:00:00+00')
                   ELSE date_trunc('hour', i.rilevato_il, 'Europe/Rome') END AS ora,
                   v.padiglione, v.codice AS codice_varco, count(i.rilevato_il) AS ingressi,
                   coalesce(sum(i.persone), 0) AS persone
            FROM arcade.varco v
            LEFT JOIN arcade.v_ingresso i ON i.codice_varco = v.codice
                AND i.rilevato_il >= ? AND i.rilevato_il <= ?
            GROUP BY 1, 2, 3
            ORDER BY 1, 2, 3
            """,ROW,cinqueMinuti,start,instant);
    }
    @GetMapping("/affluenza/passaggi")
    List<Map<String,Object>> passaggi(@RequestParam OffsetDateTime ora, @RequestParam OffsetDateTime istante,
            @RequestParam(required=false) String padiglione, @RequestParam(required=false) String varco,
            @RequestParam(defaultValue="0") int page) {
        var hour=ora.atZoneSameInstant(ROME);
        if(page<0 || hour.getMinute()!=0 || hour.getSecond()!=0 || hour.getNano()!=0
                || !hour.toLocalDate().equals(istante.atZoneSameInstant(ROME).toLocalDate()) || ora.isAfter(istante))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Fascia oraria non valida");
        String sql="""
            SELECT rilevato_il, codice_varco, id_biglietto AS codice_biglietto, persone
            FROM arcade.v_ingresso
            WHERE rilevato_il >= ? AND rilevato_il < ? AND rilevato_il <= ?
            """;
        var parameters=new ArrayList<Object>(List.of(ora,ora.plusHours(1),istante));
        if(padiglione!=null) {
            sql+=" AND padiglione = ?";
            parameters.add(padiglione);
        }
        if(varco!=null) {
            sql+=" AND codice_varco = ?";
            parameters.add(varco);
        }
        // The extra row tells the client whether it can offer a next page.
        parameters.add(50L*page);
        return db.query(sql+" ORDER BY rilevato_il, id LIMIT 51 OFFSET ?",ROW,parameters.toArray());
    }
    @GetMapping("/affluenza/giornata") Map<String,Object> giornata(@RequestParam(required=false) OffsetDateTime istante) {
        var rows=at("giornata_al",istante);
        if(rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Giornata non disponibile");
        return rows.getFirst();
    }
    private List<Map<String,Object>> at(String function, OffsetDateTime requested) {
        return db.query("SELECT * FROM arcade."+function+"(?)",ROW,affluenzaInstant(requested));
    }
    private OffsetDateTime affluenzaInstant(OffsetDateTime requested) {
        var instant=requested!=null ? requested : demoInstant==null ? now() : demoInstant;
        if(requested!=null && (requested.getYear()<2024 || requested.getYear()>2026)
                && !requested.atZoneSameInstant(ROME).toLocalDate().equals(LocalDate.now(ROME)))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Istante demo fuori dalle edizioni disponibili");
        return instant;
    }
    @GetMapping("/espositore/me/visite")
    List<Map<String,Object>> visite(@AuthenticationPrincipal Jwt jwt,@RequestParam int edizione,
            @RequestParam(required=false) String giorno,@RequestParam(required=false) String codiceStand) {
        checkEdition(edizione);
        LocalDate day=checkGiorno(giorno,edizione);
        String stand=checkStand(codiceStand);
        var args=new ArrayList<Object>(List.of(exhibitor(jwt),edizione));
        var sql=new StringBuilder("SELECT edizione,codice_stand,giorno,ora,scansioni FROM arcade.v_espositore_visite_ora WHERE id_espositore = ? AND edizione = ?");
        if(day!=null) { sql.append(" AND giorno = ?"); args.add(day); }
        if(stand!=null) { sql.append(" AND codice_stand = ?"); args.add(stand); }
        sql.append(" ORDER BY giorno,ora,codice_stand");
        return db.query(sql.toString(),ROW,args.toArray());
    }
    @GetMapping("/espositore/me/riepilogo")
    Map<String,Object> riepilogo(@AuthenticationPrincipal Jwt jwt,@RequestParam int edizione,
            @RequestParam(required=false) String codiceStand) {
        checkEdition(edizione);
        String stand=checkStand(codiceStand);
        var rows=stand==null ? riepiloghi(jwt,edizione) :
            db.query("SELECT * FROM arcade.v_espositore_riepilogo WHERE id_espositore = ? AND edizione = ? AND codice_stand = ?",ROW,exhibitor(jwt),edizione,stand);
        if(rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Nessun risultato per questa edizione");
        if(rows.size()>1) throw new ResponseStatusException(HttpStatus.CONFLICT,"Sono presenti più stand: seleziona lo stand per il riepilogo");
        return rows.getFirst();
    }
    @GetMapping("/espositore/me/riepiloghi")
    List<Map<String,Object>> riepiloghi(@AuthenticationPrincipal Jwt jwt,@RequestParam int edizione) {
        checkEdition(edizione);
        return db.query("SELECT * FROM arcade.v_espositore_riepilogo WHERE id_espositore = ? AND edizione = ? ORDER BY codice_stand",ROW,exhibitor(jwt),edizione);
    }
    @GetMapping("/espositore/me/confronto")
    List<Map<String,Object>> confronto(@AuthenticationPrincipal Jwt jwt) {
        return db.query("SELECT edizione,codice_stand,padiglione,mq,imponibile,visite,contatti,ingressi_padiglione FROM arcade.v_espositore_confronto WHERE id_espositore = ? ORDER BY edizione,codice_stand",ROW,exhibitor(jwt));
    }
    @GetMapping("/espositore/me/rinnovo")
    List<Map<String,Object>> rinnovo(@AuthenticationPrincipal Jwt jwt) {
        String id=exhibitor(jwt);
        return db.query("SELECT edizione_rinnovo,codice_stand,padiglione,mq,posizione,prezzo_area_stimato,prelazione_fino_al,gia_rinnovato FROM arcade.v_espositore_rinnovo WHERE id_espositore = ? AND edizione_rinnovo = (SELECT max(edizione)+1 FROM arcade.contratto WHERE id_espositore = ? AND stato = 'firmato') ORDER BY codice_stand",ROW,id,id);
    }
    @GetMapping("/espositore/me/contatti")
    Map<String,Object> contatti(@AuthenticationPrincipal Jwt jwt,@RequestParam int edizione,
            @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="50") int size,
            @RequestParam(defaultValue="") String q,@RequestParam(required=false) String stand,
            @RequestParam(required=false) String fasciaEta,@RequestParam(required=false) String interesse,
            @RequestParam(required=false) List<String> giorni) {
        checkEdition(edizione);
        if(page<0 || size<1 || size>200) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Paginazione non valida");
        String query=q.strip();
        if(query.length()>120) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Ricerca troppo lunga");
        String from=" FROM arcade.v_contatti_espositore WHERE id_espositore = ? AND edizione = ?";
        var parameters=new ArrayList<Object>(List.of(exhibitor(jwt),edizione));
        if(stand!=null && !stand.isBlank()) {
            from+=" AND codice_stand = ?";
            parameters.add(stand);
        }
        if(fasciaEta!=null && !fasciaEta.isBlank()) {
            from+=" AND fascia_eta = ?";
            parameters.add(fasciaEta);
        }
        if(interesse!=null && !interesse.isBlank()) {
            from+=" AND interesse = ?";
            parameters.add(interesse);
        }
        if(!query.isEmpty()) {
            from+=" AND strpos(lower(concat_ws(' ', email, codice_stand, interesse)), lower(?)) > 0";
            parameters.add(query);
        }
        from+=contactDayFilter("(raccolto_il AT TIME ZONE 'Europe/Rome')::date",giorni,edizione,parameters);
        Long total=db.queryForObject("SELECT count(*)"+from,Long.class,parameters.toArray());
        parameters.add(size);
        parameters.add((long)page*size);
        var rows=db.query("SELECT id_contatto,edizione,codice_stand,raccolto_il,email,fascia_eta,provincia,interesse"
            +from+" ORDER BY raccolto_il,id_contatto LIMIT ? OFFSET ?",ROW,parameters.toArray());
        long count=total==null?0:total;
        return Map.of("content",rows,"page",page,"size",size,"totalElements",count,"totalPages",(count+size-1)/size);
    }
    @GetMapping("/espositore/me/contatti/filtri")
    List<Map<String,Object>> filtriContatti(@AuthenticationPrincipal Jwt jwt,@RequestParam int edizione) {
        checkEdition(edizione);
        return db.query("""
            SELECT DISTINCT c.codice_stand, f.tipo, f.valore
            FROM arcade.v_contatti_espositore c
            CROSS JOIN LATERAL (VALUES ('fasciaEta', c.fascia_eta), ('interesse', c.interesse)) AS f(tipo, valore)
            WHERE c.id_espositore = ? AND c.edizione = ? AND f.valore IS NOT NULL AND btrim(f.valore) <> ''
            UNION ALL
            SELECT NULL, 'giorno', (e.data_inizio + d.giorno)::text
            FROM arcade.edizione e
            CROSS JOIN LATERAL generate_series(0, e.data_fine - e.data_inizio) AS d(giorno)
            WHERE e.anno = ?
            ORDER BY codice_stand, tipo, valore
            """,ROW,exhibitor(jwt),edizione,edizione);
    }
    @GetMapping("/espositore/me/contatti/non-utilizzabili")
    List<Map<String,Object>> contattiNonUtilizzabili(@AuthenticationPrincipal Jwt jwt,@RequestParam int edizione,
            @RequestParam(required=false) List<String> giorni) {
        checkEdition(edizione);
        var parameters=new ArrayList<Object>(List.of(exhibitor(jwt),edizione));
        String dayFilter=contactDayFilter("(k.raccolto_il AT TIME ZONE 'Europe/Rome')::date",giorni,edizione,parameters);
        // Return only aggregate reasons for the exhibitor's signed stands.
        return db.query("""
            WITH classificati AS (
                SELECT k.codice_stand,
                       CASE
                           WHEN f.minorenne IS TRUE THEN 'minorenni'
                           WHEN f.minorenne IS NULL THEN 'eta_non_disponibile'
                           WHEN NOT k.consenso_marketing THEN 'senza_consenso'
                           WHEN k.email IS NULL THEN 'senza_email'
                       END AS motivo
                FROM arcade.contatto_stand k
                LEFT JOIN arcade.fascia_eta f ON f.codice = k.fascia_eta
                WHERE k.id_espositore = ? AND k.edizione = ?%s
                  AND EXISTS (
                      SELECT 1 FROM arcade.contratto c
                      WHERE c.id_espositore = k.id_espositore AND c.edizione = k.edizione
                        AND c.codice_stand = k.codice_stand AND c.stato = 'firmato'
                  )
            )
            SELECT codice_stand, motivo, count(*) AS totale
            FROM classificati
            WHERE motivo IS NOT NULL
            GROUP BY codice_stand, motivo
            ORDER BY codice_stand, motivo
            """.formatted(dayFilter),ROW,parameters.toArray());
    }
    private static String contactDayFilter(String column,List<String> days,int edition,List<Object> parameters) {
        if(days==null || days.isEmpty()) return "";
        if(days.size()>31) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Troppe giornate selezionate");
        var dates=days.stream().map(day->checkGiorno(day,edition)).distinct().toList();
        parameters.addAll(dates);
        return " AND "+column+" IN ("+String.join(", ",Collections.nCopies(dates.size(),"?"))+")";
    }
    private static String exhibitor(Jwt jwt) {
        String id=jwt.getClaimAsString("idEspositore");
        if(id==null || id.isBlank()) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Account espositore non valido");
        return id;
    }
    private static void checkEdition(int edition) {
        if(edition<2024 || edition>2026) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Edizione non valida");
    }
    /** Optional ISO date in the requested edition's year. Actual event dates come from the data. */
    private static LocalDate checkGiorno(String giorno,int edizione) {
        if(giorno==null) return null;
        try {
            LocalDate day=LocalDate.parse(giorno);
            if(day.getYear()!=edizione) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Il giorno non appartiene all'edizione richiesta");
            return day;
        } catch(DateTimeParseException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Giorno non valido: usare AAAA-MM-GG");
        }
    }
    /** Optional stand filter: trimmed, at most 10 characters, never used as an identity. */
    private static String checkStand(String codiceStand) {
        if(codiceStand==null) return null;
        String stand=codiceStand.trim();
        if(stand.isEmpty() || stand.length()>10) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Codice stand non valido");
        return stand;
    }
    static final RowMapper<Map<String,Object>> ROW=(rs,index) -> {
        Map<String,Object> row=new LinkedHashMap<>();
        var meta=rs.getMetaData();
        for(int i=1;i<=meta.getColumnCount();i++) {
            String name=meta.getColumnLabel(i);
            if("id_espositore".equals(name)) continue;
            StringBuilder key=new StringBuilder(); boolean upper=false;
            for(char c:name.toCharArray()) { if(c=='_') upper=true; else { key.append(upper?Character.toUpperCase(c):c); upper=false; } }
            Object value;
            if(meta.getColumnType(i)==Types.TIMESTAMP_WITH_TIMEZONE) value=rs.getObject(i,OffsetDateTime.class);
            else if(meta.getColumnType(i)==Types.DATE) value=rs.getObject(i,LocalDate.class);
            else value=rs.getObject(i);
            row.put(key.toString(),value);
        }
        return row;
    };
}
