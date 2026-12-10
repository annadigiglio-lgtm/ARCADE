package it.arcade;

import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={
    "spring.autoconfigure.exclude=org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration",
    "arcade.jwt.secret=test-only-key-with-at-least-32-bytes-long",
    "arcade.demo.istante=2025-12-20T11:55:00+01:00"
})
@AutoConfigureMockMvc
class AccessTest {
    @Autowired MockMvc mvc;
    @Autowired PasswordEncoder passwords;
    @Autowired JwtEncoder encoder;
    @MockitoBean JdbcTemplate db;
    private String token(String role,String id,Instant expires) {
        var claims=JwtClaimsSet.builder().issuer(SecurityConfig.ISSUER).subject("test").issuedAt(Instant.now().minusSeconds(120))
            .expiresAt(expires).claim("ruolo",role);
        if(id!=null) claims.claim("idEspositore",id);
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(),claims.build())).getTokenValue();
    }
    private String token(String role,String id) { return token(role,id,Instant.now().plusSeconds(3600)); }
    @Test void anonymousAndExpiredTokensAreRejected() throws Exception {
        mvc.perform(get("/affluenza/padiglioni")).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.status").value(401));
        mvc.perform(get("/affluenza/padiglioni").header("Authorization","Bearer "+token("STAFF",null,Instant.now().minusSeconds(90)))).andExpect(status().isUnauthorized());
        mvc.perform(get("/affluenza/padiglioni").header("Authorization","Bearer invalid")).andExpect(status().isUnauthorized());
        verifyNoInteractions(db);
    }
    @Test void rolesAreEnforcedBeforeQueryingDatabase() throws Exception {
        mvc.perform(get("/affluenza/padiglioni").header("Authorization","Bearer "+token("ESPOSITORE","ESP001"))).andExpect(status().isForbidden());
        mvc.perform(get("/espositore/me/visite?edizione=2025").header("Authorization","Bearer "+token("STAFF",null))).andExpect(status().isForbidden());
        verifyNoInteractions(db);
    }
    @Test void exhibitorIdentityAlwaysComesFromSignedToken() throws Exception {
        String query="SELECT edizione,codice_stand,giorno,ora,scansioni FROM arcade.v_espositore_visite_ora WHERE id_espositore = ? AND edizione = ? ORDER BY giorno,ora,codice_stand";
        when(db.query(eq(query),eq(DataController.ROW),eq("ESP001"),eq(2025))).thenReturn(List.of(Map.of("codiceStand","P1-A01","scansioni",7)));
        when(db.query(eq(query),eq(DataController.ROW),eq("ESP002"),eq(2025))).thenReturn(List.of(Map.of("codiceStand","P2-B01","scansioni",3)));
        mvc.perform(get("/espositore/me/visite?edizione=2025&idEspositore=ESP002").header("Authorization","Bearer "+token("ESPOSITORE","ESP001")))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].codiceStand").value("P1-A01"));
        mvc.perform(get("/espositore/me/visite?edizione=2025").header("Authorization","Bearer "+token("ESPOSITORE","ESP002")))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].codiceStand").value("P2-B01"));
        verify(db).query(eq(query),eq(DataController.ROW),eq("ESP001"),eq(2025));
        verify(db).query(eq(query),eq(DataController.ROW),eq("ESP002"),eq(2025));
    }
    @Test void invalidEditionAndMissingIdentityAreRejected() throws Exception {
        mvc.perform(get("/espositore/me/visite?edizione=2030").header("Authorization","Bearer "+token("ESPOSITORE","ESP001"))).andExpect(status().isBadRequest());
        mvc.perform(get("/espositore/me/visite?edizione=2025").header("Authorization","Bearer "+token("ESPOSITORE",null))).andExpect(status().isForbidden());
        verifyNoInteractions(db);
    }
    @Test void comparisonIsPrivateAndSupportsEmptyAndMultipleStands() throws Exception {
        String query="SELECT edizione,codice_stand,padiglione,mq,imponibile,visite,contatti,ingressi_padiglione FROM arcade.v_espositore_confronto WHERE id_espositore = ? ORDER BY edizione,codice_stand";
        Map<String,Object> historic=new HashMap<>();
        historic.put("edizione",2024); historic.put("codiceStand","P1-A01"); historic.put("visite",null);
        when(db.query(eq(query),eq(DataController.ROW),eq("ESP001"))).thenReturn(List.of(historic,Map.of("edizione",2025,"codiceStand","P1-A02","visite",0)));
        when(db.query(eq(query),eq(DataController.ROW),eq("ESP002"))).thenReturn(List.of());
        mvc.perform(get("/espositore/me/confronto?idEspositore=ESP002").header("Authorization","Bearer "+token("ESPOSITORE","ESP001")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2))
            .andExpect(jsonPath("$[0].codiceStand").value("P1-A01"))
            .andExpect(jsonPath("$[1].visite").value(0));
        mvc.perform(get("/espositore/me/confronto").header("Authorization","Bearer "+token("ESPOSITORE","ESP002")))
            .andExpect(status().isOk()).andExpect(content().json("[]"));
        mvc.perform(get("/espositore/me/confronto")).andExpect(status().isUnauthorized());
        mvc.perform(get("/espositore/me/confronto").header("Authorization","Bearer "+token("STAFF",null))).andExpect(status().isForbidden());
        mvc.perform(get("/espositore/me/confronto").header("Authorization","Bearer "+token("ESPOSITORE",null))).andExpect(status().isForbidden());
        verify(db).query(eq(query),eq(DataController.ROW),eq("ESP001"));
        verify(db).query(eq(query),eq(DataController.ROW),eq("ESP002"));
        verifyNoMoreInteractions(db);
    }
    @Test void contactsPaginationAndRenewalUseTokenIdentity() throws Exception {
        String count="SELECT count(*) FROM arcade.v_contatti_espositore WHERE id_espositore = ? AND edizione = ?";
        String contacts="SELECT id_contatto,edizione,codice_stand,raccolto_il,email,fascia_eta,provincia,interesse FROM arcade.v_contatti_espositore WHERE id_espositore = ? AND edizione = ? ORDER BY raccolto_il,id_contatto LIMIT ? OFFSET ?";
        when(db.queryForObject(count,Long.class,"ESP001",2025)).thenReturn(21L);
        when(db.query(eq(contacts),eq(DataController.ROW),eq("ESP001"),eq(2025),eq(20),eq(20L))).thenReturn(List.of(Map.of("idContatto","TEST")));
        mvc.perform(get("/espositore/me/contatti?edizione=2025&page=1&size=20&idEspositore=ESP002").header("Authorization","Bearer "+token("ESPOSITORE","ESP001")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalPages").value(2)).andExpect(jsonPath("$.page").value(1)).andExpect(jsonPath("$.content[0].idContatto").value("TEST"));
        verify(db).queryForObject(count,Long.class,"ESP001",2025);
        verify(db).query(eq(contacts),eq(DataController.ROW),eq("ESP001"),eq(2025),eq(20),eq(20L));
        String renewal="SELECT edizione_rinnovo,codice_stand,padiglione,mq,posizione,prezzo_area_stimato,prelazione_fino_al,gia_rinnovato FROM arcade.v_espositore_rinnovo WHERE id_espositore = ? AND edizione_rinnovo = (SELECT max(edizione)+1 FROM arcade.contratto WHERE id_espositore = ? AND stato = 'firmato') ORDER BY codice_stand";
        when(db.query(eq(renewal),eq(DataController.ROW),eq("ESP001"),eq("ESP001"))).thenReturn(List.of());
        mvc.perform(get("/espositore/me/rinnovo?idEspositore=ESP002").header("Authorization","Bearer "+token("ESPOSITORE","ESP001"))).andExpect(status().isOk()).andExpect(content().json("[]"));
        verify(db).query(eq(renewal),eq(DataController.ROW),eq("ESP001"),eq("ESP001"));
        verifyNoMoreInteractions(db);
    }
    @Test void contactSearchFiltersCountAndPageWithinTokenIdentity() throws Exception {
        String filter=" FROM arcade.v_contatti_espositore WHERE id_espositore = ? AND edizione = ?"
            +" AND strpos(lower(concat_ws(' ', email, codice_stand, interesse)), lower(?)) > 0";
        String select="SELECT id_contatto,edizione,codice_stand,raccolto_il,email,fascia_eta,provincia,interesse"
            +filter+" ORDER BY raccolto_il,id_contatto LIMIT ? OFFSET ?";
        when(db.queryForObject("SELECT count(*)"+filter,Long.class,"ESP001",2025,"Beta")).thenReturn(6L);
        when(db.query(eq(select),eq(DataController.ROW),eq("ESP001"),eq(2025),eq("Beta"),eq(5),eq(5L)))
            .thenReturn(List.of(Map.of("idContatto","TEST")));
        mvc.perform(get("/espositore/me/contatti?edizione=2025&page=1&size=5&idEspositore=ESP002")
                .param("q"," Beta ").header("Authorization","Bearer "+token("ESPOSITORE","ESP001")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(6))
            .andExpect(jsonPath("$.totalPages").value(2)).andExpect(jsonPath("$.content[0].idContatto").value("TEST"));
        verify(db).queryForObject("SELECT count(*)"+filter,Long.class,"ESP001",2025,"Beta");
        verify(db).query(eq(select),eq(DataController.ROW),eq("ESP001"),eq(2025),eq("Beta"),eq(5),eq(5L));
        verifyNoMoreInteractions(db);
    }
    @Test void contactFacetsAndFiltersUseTheExhibitorEdition() throws Exception {
        when(db.query(contains("CROSS JOIN LATERAL"),eq(DataController.ROW),eq("ESP001"),eq(2025),eq(2025)))
            .thenReturn(List.of(Map.of("codiceStand","P1-A13","tipo","fasciaEta","valore","18-24")));
        mvc.perform(get("/espositore/me/contatti/filtri?edizione=2025&idEspositore=ESP002")
                .header("Authorization","Bearer "+token("ESPOSITORE","ESP001")))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].valore").value("18-24"));
        String filter=" FROM arcade.v_contatti_espositore WHERE id_espositore = ? AND edizione = ?"
            +" AND codice_stand = ? AND fascia_eta = ? AND interesse = ?";
        when(db.queryForObject("SELECT count(*)"+filter,Long.class,"ESP001",2025,"P1-A13","18-24","evento"))
            .thenReturn(1L);
        mvc.perform(get("/espositore/me/contatti?edizione=2025&stand=P1-A13&fasciaEta=18-24&interesse=evento")
                .header("Authorization","Bearer "+token("ESPOSITORE","ESP001")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
        verify(db).query(contains("CROSS JOIN LATERAL"),eq(DataController.ROW),eq("ESP001"),eq(2025),eq(2025));
        verify(db).queryForObject("SELECT count(*)"+filter,Long.class,"ESP001",2025,"P1-A13","18-24","evento");
        verify(db).query(contains(filter),eq(DataController.ROW),eq("ESP001"),eq(2025),eq("P1-A13"),eq("18-24"),eq("evento"),eq(50),eq(0L));
        verifyNoMoreInteractions(db);
    }
    @Test void contactDaysFilterUsableAndUnusableCounts() throws Exception {
        var first=java.time.LocalDate.parse("2025-12-19");
        var second=java.time.LocalDate.parse("2025-12-21");
        String filter=" FROM arcade.v_contatti_espositore WHERE id_espositore = ? AND edizione = ?"
            +" AND (raccolto_il AT TIME ZONE 'Europe/Rome')::date IN (?, ?)";
        when(db.queryForObject("SELECT count(*)"+filter,Long.class,"ESP001",2025,first,second)).thenReturn(2L);
        String auth="Bearer "+token("ESPOSITORE","ESP001");
        mvc.perform(get("/espositore/me/contatti?edizione=2025").param("giorni","2025-12-19","2025-12-21")
                .header("Authorization",auth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(2));
        mvc.perform(get("/espositore/me/contatti/non-utilizzabili?edizione=2025").param("giorni","2025-12-19","2025-12-21")
                .header("Authorization",auth)).andExpect(status().isOk());
        mvc.perform(get("/espositore/me/contatti?edizione=2025").param("giorni","2024-12-19")
                .header("Authorization",auth)).andExpect(status().isBadRequest());
        verify(db).queryForObject("SELECT count(*)"+filter,Long.class,"ESP001",2025,first,second);
        verify(db).query(contains(filter),eq(DataController.ROW),eq("ESP001"),eq(2025),eq(first),eq(second),eq(50),eq(0L));
        verify(db).query(contains("(k.raccolto_il AT TIME ZONE 'Europe/Rome')::date IN (?, ?)"),
            eq(DataController.ROW),eq("ESP001"),eq(2025),eq(first),eq(second));
        verifyNoMoreInteractions(db);
    }
    @Test void unusableContactReasonsUseTokenIdentity() throws Exception {
        when(db.query(contains("GROUP BY codice_stand, motivo"),eq(DataController.ROW),eq("ESP001"),eq(2025)))
            .thenReturn(List.of(Map.of("codiceStand","P1-A13","motivo","minorenni","totale",2)));
        mvc.perform(get("/espositore/me/contatti/non-utilizzabili?edizione=2025&idEspositore=ESP002")
                .header("Authorization","Bearer "+token("ESPOSITORE","ESP001")))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].motivo").value("minorenni"))
            .andExpect(jsonPath("$[0].totale").value(2)).andExpect(jsonPath("$[0].email").doesNotExist());
        verify(db).query(contains("GROUP BY codice_stand, motivo"),eq(DataController.ROW),eq("ESP001"),eq(2025));
        verifyNoMoreInteractions(db);
    }
    @Test void privateEndpointsRejectInvalidRequestsBeforeDatabase() throws Exception {
        for(String path:List.of("/espositore/me/rinnovo","/espositore/me/contatti?edizione=2025","/espositore/me/contatti/non-utilizzabili?edizione=2025","/espositore/me/contatti/filtri?edizione=2025")) {
            mvc.perform(get(path)).andExpect(status().isUnauthorized());
            mvc.perform(get(path).header("Authorization","Bearer "+token("STAFF",null))).andExpect(status().isForbidden());
            mvc.perform(get(path).header("Authorization","Bearer "+token("ESPOSITORE",null))).andExpect(status().isForbidden());
        }
        for(String query:List.of("edizione=2030","edizione=2025&page=-1","edizione=2025&size=0","edizione=2025&size=201","edizione=2025&page=oops"))
            mvc.perform(get("/espositore/me/contatti?"+query).header("Authorization","Bearer "+token("ESPOSITORE","ESP001"))).andExpect(status().isBadRequest());
        verifyNoInteractions(db);
    }
    @Test void historicalInstantIsReadOnlyAndBoundForEachStaffEndpoint() throws Exception {
        var instant=java.time.OffsetDateTime.parse("2025-12-20T10:00:00+01:00");
        for(String[] pair:List.of(new String[]{"padiglioni","presenze_al"},new String[]{"andamento","andamento_al"},new String[]{"ingressi","ingressi_al"},new String[]{"giornata","giornata_al"})) {
            when(db.query(eq("SELECT * FROM arcade."+pair[1]+"(?)"),eq(DataController.ROW),eq(instant))).thenReturn(List.of(Map.of("test",1)));
            mvc.perform(get("/affluenza/"+pair[0]).param("istante",instant.toString()).header("Authorization","Bearer "+token("STAFF",null))).andExpect(status().isOk());
            verify(db).query(eq("SELECT * FROM arcade."+pair[1]+"(?)"),eq(DataController.ROW),eq(instant));
        }
        mvc.perform(get("/affluenza/padiglioni").param("istante","2030-01-01T10:00:00Z").header("Authorization","Bearer "+token("STAFF",null))).andExpect(status().isBadRequest());
        mvc.perform(get("/affluenza/padiglioni").param("istante","not-a-date").header("Authorization","Bearer "+token("STAFF",null))).andExpect(status().isBadRequest());
        verifyNoMoreInteractions(db);
    }
    @Test void allStandsAreReturnedAndSingleSummaryRequiresSelection() throws Exception {
        String all="SELECT * FROM arcade.v_espositore_riepilogo WHERE id_espositore = ? AND edizione = ? ORDER BY codice_stand";
        String single="SELECT * FROM arcade.v_espositore_riepilogo WHERE id_espositore = ? AND edizione = ? AND codice_stand = ?";
        when(db.query(eq(all),eq(DataController.ROW),eq("ESP001"),eq(2025))).thenReturn(List.of(Map.of("codiceStand","P1-A01"),Map.of("codiceStand","P1-A02")));
        when(db.query(eq(single),eq(DataController.ROW),eq("ESP001"),eq(2025),eq("P1-A02"))).thenReturn(List.of(Map.of("codiceStand","P1-A02")));
        String auth="Bearer "+token("ESPOSITORE","ESP001");
        mvc.perform(get("/espositore/me/riepiloghi?edizione=2025&idEspositore=ESP002").header("Authorization",auth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2));
        mvc.perform(get("/espositore/me/riepilogo?edizione=2025").header("Authorization",auth)).andExpect(status().isConflict());
        mvc.perform(get("/espositore/me/riepilogo?edizione=2025&codiceStand=P1-A02").header("Authorization",auth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.codiceStand").value("P1-A02"));
        mvc.perform(get("/espositore/me/riepilogo?edizione=2025&codiceStand=OTHER").header("Authorization",auth)).andExpect(status().isNotFound());
        when(db.query(eq(all),eq(DataController.ROW),eq("ESP001"),eq(2024))).thenReturn(List.of());
        mvc.perform(get("/espositore/me/riepiloghi?edizione=2024").header("Authorization",auth)).andExpect(content().json("[]"));
        mvc.perform(get("/espositore/me/riepilogo?edizione=2024").header("Authorization",auth)).andExpect(status().isNotFound());
        mvc.perform(get("/espositore/me/riepiloghi?edizione=2025").header("Authorization","Bearer "+token("STAFF",null))).andExpect(status().isForbidden());
        verify(db).query(eq(single),eq(DataController.ROW),eq("ESP001"),eq(2025),eq("P1-A02"));
    }
    @Test void visitFiltersAreValidatedAndNeverChangeIdentity() throws Exception {
        String base="SELECT edizione,codice_stand,giorno,ora,scansioni FROM arcade.v_espositore_visite_ora WHERE id_espositore = ? AND edizione = ?";
        String both=base+" AND giorno = ? AND codice_stand = ? ORDER BY giorno,ora,codice_stand";
        String dayOnly=base+" AND giorno = ? ORDER BY giorno,ora,codice_stand";
        String standOnly=base+" AND codice_stand = ? ORDER BY giorno,ora,codice_stand";
        var day=java.time.LocalDate.parse("2025-12-20");
        when(db.query(eq(both),eq(DataController.ROW),eq("ESP001"),eq(2025),eq(day),eq("P1-C01")))
            .thenReturn(List.of(Map.of("codiceStand","P1-C01","scansioni",7)));
        when(db.query(eq(dayOnly),eq(DataController.ROW),eq("ESP001"),eq(2025),eq(day))).thenReturn(List.of());
        when(db.query(eq(standOnly),eq(DataController.ROW),eq("ESP001"),eq(2025),eq("P2-Z99"))).thenReturn(List.of());
        String auth="Bearer "+token("ESPOSITORE","ESP001");
        mvc.perform(get("/espositore/me/visite?edizione=2025&giorno=2025-12-20&codiceStand=P1-C01&idEspositore=ESP002").header("Authorization",auth))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].scansioni").value(7));
        // Valid filters without rows return an empty collection, not an error.
        mvc.perform(get("/espositore/me/visite?edizione=2025&giorno=2025-12-20").header("Authorization",auth))
            .andExpect(status().isOk()).andExpect(content().json("[]"));
        // A stand of another exhibitor simply matches nothing: identity is still the token.
        mvc.perform(get("/espositore/me/visite?edizione=2025&codiceStand=P2-Z99").header("Authorization",auth))
            .andExpect(status().isOk()).andExpect(content().json("[]"));
        // Whitespace around a valid code is ignored.
        mvc.perform(get("/espositore/me/visite").param("edizione","2025").param("giorno","2025-12-20").param("codiceStand"," P1-C01 ").header("Authorization",auth))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].scansioni").value(7));
        for(String query:List.of("edizione=2025&giorno=20-12-2025","edizione=2025&giorno=2025-13-01",
                "edizione=2025&giorno=2024-12-20","edizione=2025&codiceStand=","edizione=2025&codiceStand=TOO-LONG-CODE"))
            mvc.perform(get("/espositore/me/visite?"+query).header("Authorization",auth)).andExpect(status().isBadRequest());
        verify(db,times(2)).query(eq(both),eq(DataController.ROW),eq("ESP001"),eq(2025),eq(day),eq("P1-C01"));
        verify(db).query(eq(dayOnly),eq(DataController.ROW),eq("ESP001"),eq(2025),eq(day));
        verify(db).query(eq(standOnly),eq(DataController.ROW),eq("ESP001"),eq(2025),eq("P2-Z99"));
        verifyNoMoreInteractions(db);
    }
    @Test void unicodePasswordsRespectBcryptByteLimit() throws Exception {
        mvc.perform(post("/auth/login").contentType("application/json").content("{\"username\":\"unknown\",\"password\":\""+"è".repeat(37)+"\"}"))
            .andExpect(status().isBadRequest());
        verifyNoInteractions(db);
        mvc.perform(post("/auth/login").contentType("application/json").content("{\"username\":\"unknown\",\"password\":\""+"è".repeat(36)+"\"}"))
            .andExpect(status().isUnauthorized());
    }
    @Test void databaseErrorsDoNotLeakDetails() throws Exception {
        when(db.query(anyString(),eq(DataController.ROW),eq("ESP001"))).thenThrow(new org.springframework.dao.DataAccessResourceFailureException("private-database-detail"));
        mvc.perform(get("/espositore/me/confronto").header("Authorization","Bearer "+token("ESPOSITORE","ESP001")))
            .andExpect(status().isServiceUnavailable()).andExpect(jsonPath("$.status").value(503))
            .andExpect(jsonPath("$.message").value("Dati temporaneamente non disponibili"));
    }
    @Test void loginChecksBcryptAndIssuesVerifiableJwt() throws Exception {
        when(db.queryForList("SELECT id, password_hash, ruolo, id_espositore FROM arcade.utente WHERE username = ?","staff"))
            .thenReturn(List.of(Map.of("id",1,"password_hash",passwords.encode("correct-password"),"ruolo","STAFF")));
        mvc.perform(post("/auth/login").contentType("application/json").content("{\"username\":\"staff\",\"password\":\"wrong\"}"))
            .andExpect(status().isUnauthorized());
        mvc.perform(post("/auth/login").contentType("application/json").content("{\"username\":\"staff\",\"password\":\"correct-password\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.accessToken").isString()).andExpect(jsonPath("$.ruolo").value("STAFF")).andExpect(jsonPath("$.idEspositore").doesNotExist());
        mvc.perform(post("/auth/login").contentType("application/json").content("{}"))
            .andExpect(status().isBadRequest());
    }
}
