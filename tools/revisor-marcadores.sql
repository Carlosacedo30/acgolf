-- © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE.
-- REVISOR DE MARCADORES (2-dic-2026)
-- Prueba, como lo haría cada jugador desde su móvil, las partidas de liga con marcadores en 18 hoyos,
-- 9 hoyos ida y 9 hoyos vuelta, con grupos de 1, 2, 3 y 4 jugadores, y mira también cómo está el Ryder.
--
-- SOLO SE EJECUTA EN LA BASE DE PRUEBAS (qjtsjcfalettgvrlwwnr). NUNCA en la real.
-- Todo se hace dentro de una sola operación que acaba con un error a propósito («REVISOR ...»),
-- así la base de datos vuelve a quedar exactamente como estaba (no deja usuarios, grupos ni partidas).
-- El informe sale en el texto de ese error.
--
-- Qué prueba, por cada campo (18 / 9 ida / 9 vuelta) y por cada tamaño de grupo (2, 3, 4):
--   · completa : círculo de marcadores, anotar, validación cruzada, entrega y tarjetas oficiales
--   · distinta : una marca no coincide → no se puede entregar; al corregirla, sí
--   · falta1   : falta la marca de un hoyo → quién se queda bloqueado y si el administrador puede cerrar
--   · retiro   : un jugador se retira a mitad de partida y los demás pueden terminar y entregar
--   · y además: sin marcador no se anota, nadie anota en tarjeta ajena, el marcador no cambia tras el primer golpe,
--     un grupo de 1 jugador, la partida que sale de «Crear liga», y el Ryder.
-- «FALLO» = algo no funciona como está diseñado. «AVISO» = funciona como está escrito, pero conviene saberlo.

create temp table rv(caso text, prueba text, ok boolean, nivel text, nota text);

create function pg_temp.rv_yo(p_u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_u::text, ''), true);
  perform set_config('request.jwt.claims', case when p_u is null then '' else json_build_object('sub', p_u, 'role', 'authenticated')::text end, true);
end $f$;

create function pg_temp.rv_try(p_q text) returns text language plpgsql as $f$
begin execute p_q; return null; exception when others then return sqlerrm; end $f$;

create function pg_temp.rv_chk(p_caso text, p_prueba text, p_ok boolean, p_nota text default null, p_nivel text default 'FALLO') returns void language sql as $f$
  insert into rv values (p_caso, p_prueba, coalesce(p_ok, false), p_nivel, p_nota);
$f$;

do $rv$
declare
  v_gid uuid := gen_random_uuid();
  v_u uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
  v_nm text[] := array['RV Ana','RV Beto','RV Cris','RV Dani'];
  v_campo record; v_n int; v_var text; v_code text; v_caso text;
  v_jug jsonb; v_hcps jsonb; v_sc jsonb; v_hs int[]; v_est jsonb; v_g jsonb;
  i int; j int; k int; h int; mk int; yo int; gl int; v_err text; v_b boolean; v_r jsonb;
  c1 int; c2 int; c3 int; v_val int; v_okn int; v_antes int; v_despues int; v_bloq int; v_nh int;
  v_informe text := ''; v_linea record; v_tot int; v_malos int; v_avisos int;
  v_lcode text; v_ccode text; v_nom text; v_idxs int[];
begin
  perform pg_temp.rv_yo(null);
  insert into grupos(id, nombre) values (v_gid, 'RV grupo');
  for i in 1..4 loop
    insert into auth.users(id, aud, role, email) values (v_u[i], 'authenticated', 'authenticated', 'rv' || i || '@revisor.test');
    insert into league_players(name, hcp, hcp_base, grupo_id) values (v_nm[i], 10 + i, 10 + i, v_gid);
    insert into perfiles(user_id, player_name, privacidad_version, grupo_id) values (v_u[i], v_nm[i], 'rv', v_gid);
    insert into miembros(user_id, grupo_id, player_name, es_admin) values (v_u[i], v_gid, v_nm[i], i = 1);
  end loop;

  for v_campo in select * from (values ('18 hoyos','hato-verde',18), ('9 hoyos ida','hato-verde-9',9), ('9 hoyos vuelta','hato-verde-9v',9)) t(nombre, curso, nh) loop
    v_hs := (select array_agg(x order by x) from generate_series(1, v_campo.nh) x);
    v_nh := v_campo.nh;

    for v_n in 1..4 loop
      foreach v_var in array array['completa','distinta','falta1','retiro'] loop
        if v_n = 1 and v_var <> 'completa' then continue; end if;
        v_code := 'RV' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
        v_caso := v_campo.nombre || ' · ' || v_n || ' jug · ' || v_var;
        v_jug  := (select jsonb_agg(v_nm[kk]) from generate_series(1, v_n) kk);
        v_hcps := (select jsonb_agg(10 + kk) from generate_series(1, v_n) kk);
        v_sc   := (select jsonb_object_agg((kk - 1)::text, (select jsonb_object_agg(hh::text, (3 + ((kk + hh) % 4))::text) from unnest(v_hs) hh)) from generate_series(1, v_n) kk);

        -- ---------- crear la partida y activar marcadores (interruptor «Partida con marcador») ----------
        perform pg_temp.rv_yo(null);
        insert into rounds(code, course_id, course_name, match_groups, scoring_type, round_name, grupo_id)
          values (v_code, v_campo.curso, v_campo.nombre, jsonb_build_array(jsonb_build_object('modo','individual','players',v_jug,'handicaps',v_hcps,'scores','{}'::jsonb)), 'strokeplay', 'Liga RV', v_gid);
        perform pg_temp.rv_yo(v_u[1]);
        v_b := poner_marcador(v_code);
        perform pg_temp.rv_chk(v_caso, 'poner_marcador acepta la partida recién creada', v_b, 'devolvió ' || coalesce(v_b::text, 'nada'));
        v_b := es_partida_liga(v_code);
        perform pg_temp.rv_chk(v_caso, 'la partida cuenta como de liga (con marcadores)', v_b);
        perform pg_temp.rv_yo(null);
        update rounds set match_groups = jsonb_set(match_groups, '{0,scores}', v_sc) where rounds.code = v_code;   -- cada jugador apunta su propia tarjeta

        -- ---------- un jugador solo: no hay a quién marcar ----------
        if v_n = 1 then
          perform pg_temp.rv_yo(v_u[1]);
          v_err := pg_temp.rv_try(format('select elegir_a_quien_marco(%L,0,0)', v_code));
          perform pg_temp.rv_chk(v_caso, 'un jugador solo no puede elegirse marcador (se apunta como siempre)', v_err is not null, v_err);
          v_err := pg_temp.rv_try(format('select entregar_tarjeta(%L,0)', v_code));
          perform pg_temp.rv_chk(v_caso, 'un jugador solo no entrega con marcador', v_err is not null, v_err);
          continue;
        end if;

        -- ---------- sin marcador no se puede anotar ----------
        perform pg_temp.rv_yo(v_u[1]);
        v_err := pg_temp.rv_try(format('select anotar_marca(%L,0,1,%s,4)', v_code, v_hs[1]));
        perform pg_temp.rv_chk(v_caso, 'sin marcador elegido no se puede anotar', v_err is not null, v_err);

        -- ---------- elegir marcadores: pruebas de reglas (solo en la variante completa) ----------
        if v_var = 'completa' and v_n >= 3 then
          perform pg_temp.rv_yo(v_u[1]);   v_err := pg_temp.rv_try(format('select elegir_a_quien_marco(%L,0,0)', v_code));
          perform pg_temp.rv_chk(v_caso, 'nadie puede marcarse a sí mismo', v_err is not null, v_err);
          v_err := pg_temp.rv_try(format('select elegir_a_quien_marco(%L,0,1)', v_code));
          perform pg_temp.rv_chk(v_caso, 'se puede elegir a un compañero', v_err is null, v_err);
          perform pg_temp.rv_yo(v_u[2]);   v_err := pg_temp.rv_try(format('select elegir_a_quien_marco(%L,0,0)', v_code));
          perform pg_temp.rv_chk(v_caso, 'no se permite cerrar un círculo pequeño dejando a alguien sin marcador', v_err is not null, v_err);
          perform pg_temp.rv_yo(v_u[3]);   v_err := pg_temp.rv_try(format('select elegir_a_quien_marco(%L,0,1)', v_code));
          perform pg_temp.rv_chk(v_caso, 'un jugador no puede tener dos marcadores', v_err is not null, v_err);
        end if;

        -- círculo: el jugador idx i marca al idx (i+1) % n
        for i in 1..v_n loop
          perform pg_temp.rv_yo(v_u[i]);
          v_err := pg_temp.rv_try(format('select elegir_a_quien_marco(%L,0,%s)', v_code, i % v_n));
          if v_err is not null then perform pg_temp.rv_chk(v_caso, 'elegir marcador de ' || v_nm[i], false, v_err); end if;
        end loop;
        v_est := estado_marcas(v_code);
        select count(*) filter (where x->>'marcador_idx' is not null), count(distinct x->>'marcador_idx'), count(*) filter (where x->>'marcador_idx' = x->>'idx')
          into c1, c2, c3 from jsonb_array_elements(v_est->0->'jugadores') x;
        perform pg_temp.rv_chk(v_caso, 'todos tienen marcador, ninguno repetido y ninguno a sí mismo', c1 = v_n and c2 = v_n and c3 = 0, c1 || ' con marcador, ' || c2 || ' distintos, ' || c3 || ' a sí mismos');

        -- ---------- anotar: cada marcador apunta los golpes del jugador que marca ----------
        perform pg_temp.rv_yo(v_u[1]);     -- el jugador 0 no marca a sí mismo ni a otro que no sea el suyo
        v_err := pg_temp.rv_try(format('select anotar_marca(%L,0,0,%s,4)', v_code, v_hs[1]));
        perform pg_temp.rv_chk(v_caso, 'nadie puede anotar en su propia tarjeta', v_err is not null, v_err);

        for j in 0..v_n - 1 loop
          mk := (j - 1 + v_n) % v_n;
          perform pg_temp.rv_yo(v_u[mk + 1]);
          foreach h in array v_hs loop
            if v_var = 'falta1' and j = v_n - 1 and h = v_hs[array_upper(v_hs, 1)] then continue; end if;   -- se deja sin anotar el último hoyo
            gl := (3 + ((j + 1 + h) % 4));
            if v_var = 'distinta' and j = 0 and h = v_hs[1] then gl := gl + 1; end if;                          -- una marca que no coincide
            v_err := pg_temp.rv_try(format('select anotar_marca(%L,0,%s,%s,%s)', v_code, j, h, gl));
            if v_err is not null then perform pg_temp.rv_chk(v_caso, 'anotar hoyo ' || h || ' de ' || v_nm[j + 1], false, v_err); end if;
          end loop;
        end loop;

        if v_var = 'completa' then
          perform pg_temp.rv_yo(v_u[1]);
          v_err := pg_temp.rv_try(format('select elegir_a_quien_marco(%L,0,%s)', v_code, 1 % v_n));
          perform pg_temp.rv_chk(v_caso, 'con golpes ya anotados no se puede cambiar el marcador', v_err is not null, v_err);
        end if;

        v_est := estado_marcas(v_code);
        select count(*) filter (where (x->>'ok')::boolean) into v_okn from jsonb_array_elements(v_est->0->'jugadores') x;

        -- ---------- variante completa: todo coincide → entregar → tarjetas oficiales ----------
        if v_var = 'completa' then
          perform pg_temp.rv_chk(v_caso, 'todas las tarjetas coinciden hoyo a hoyo', v_okn = v_n, v_okn || ' de ' || v_n);
          for i in 1..v_n loop
            perform pg_temp.rv_yo(v_u[i]);
            v_err := pg_temp.rv_try(format('select entregar_tarjeta(%L,0)', v_code));
            if v_err is not null then perform pg_temp.rv_chk(v_caso, 'entregar la tarjeta de ' || v_nm[i], false, v_err); end if;
          end loop;
          select count(*) into v_val from tarjetas_validadas where round_code = v_code;
          perform pg_temp.rv_chk(v_caso, 'al entregar todos, todas las tarjetas son oficiales', v_val = v_n, v_val || ' oficiales de ' || v_n);
          perform pg_temp.rv_yo(v_u[v_n]);
          v_err := pg_temp.rv_try(format('select anotar_marca(%L,0,0,%s,9)', v_code, v_hs[1]));
          perform pg_temp.rv_chk(v_caso, 'una tarjeta entregada ya no se puede cambiar', v_err is not null, v_err);
          perform pg_temp.rv_yo(v_u[1]);
          v_err := pg_temp.rv_try(format('select me_retiro(%L,0)', v_code));
          perform pg_temp.rv_chk(v_caso, 'quien ya entregó no se puede retirar', v_err is not null, v_err);
          -- el hándicap global y la revisión no deben romperse con estas tarjetas
        end if;

        -- ---------- variante distinta: una marca no coincide ----------
        if v_var = 'distinta' then
          perform pg_temp.rv_chk(v_caso, 'una marca distinta se detecta (esa tarjeta no coincide)', v_okn = v_n - 1, v_okn || ' coinciden de ' || v_n);
          perform pg_temp.rv_yo(v_u[1]);
          v_err := pg_temp.rv_try(format('select entregar_tarjeta(%L,0)', v_code));
          perform pg_temp.rv_chk(v_caso, 'con una marca distinta no se puede entregar', v_err is not null, v_err);
          -- se corrige la marca
          perform pg_temp.rv_yo(v_u[v_n]);
          v_err := pg_temp.rv_try(format('select anotar_marca(%L,0,0,%s,%s)', v_code, v_hs[1], (3 + ((0 + 1 + v_hs[1]) % 4))));
          perform pg_temp.rv_chk(v_caso, 'el marcador puede corregir la marca', v_err is null, v_err);
          for i in 1..v_n loop
            perform pg_temp.rv_yo(v_u[i]);
            v_err := pg_temp.rv_try(format('select entregar_tarjeta(%L,0)', v_code));
            if v_err is not null then perform pg_temp.rv_chk(v_caso, 'entregar tras corregir (' || v_nm[i] || ')', false, v_err); end if;
          end loop;
          select count(*) into v_val from tarjetas_validadas where round_code = v_code;
          perform pg_temp.rv_chk(v_caso, 'corregida la marca, todas las tarjetas son oficiales', v_val = v_n, v_val || ' oficiales de ' || v_n);
        end if;

        -- ---------- variante falta1: falta la marca de un hoyo (lo que pasó el 2-dic en la liga de los Gurumelos) ----------
        if v_var = 'falta1' then
          perform pg_temp.rv_chk(v_caso, 'una marca que falta se detecta (esa tarjeta no coincide)', v_okn = v_n - 1, v_okn || ' coinciden de ' || v_n);
          v_bloq := 0;
          for i in 1..v_n loop
            perform pg_temp.rv_yo(v_u[i]);
            v_err := pg_temp.rv_try(format('select entregar_tarjeta(%L,0)', v_code));
            if v_err is not null then v_bloq := v_bloq + 1; end if;
          end loop;
          select count(*) into v_val from tarjetas_validadas where round_code = v_code;
          perform pg_temp.rv_chk(v_caso, 'con un hoyo sin marca, ' || v_bloq || ' de ' || v_n || ' jugadores no pueden entregar solos (el que falta y su marcador)', true,
            v_bloq || ' bloqueados; oficiales sin ayuda: ' || v_val || ' de ' || v_n || '. El administrador tiene que cerrar el resto.', 'AVISO');
          -- el administrador (Ana) cierra las que faltan
          perform pg_temp.rv_yo(v_u[1]);
          for j in 0..v_n - 1 loop
            v_err := pg_temp.rv_try(format('select cerrar_tarjeta_admin(%L,0,%s)', v_code, j));
            if v_err is not null then perform pg_temp.rv_chk(v_caso, 'el administrador cierra la tarjeta de ' || v_nm[j + 1], false, v_err); end if;
          end loop;
          select count(*) into v_val from tarjetas_validadas where round_code = v_code;
          perform pg_temp.rv_chk(v_caso, 'el administrador puede dejar oficiales todas las tarjetas', v_val = v_n, v_val || ' oficiales de ' || v_n);
        end if;

        -- ---------- variante retiro: alguien se retira a mitad de partida ----------
        if v_var = 'retiro' then
          select count(*) into v_antes from marcas where round_code = v_code and golpes is not null;
          perform pg_temp.rv_yo(v_u[2]);      -- se retira «RV Beto» (el segundo)
          v_err := pg_temp.rv_try(format('select me_retiro(%L,0)', v_code));
          perform pg_temp.rv_chk(v_caso, 'un jugador puede retirarse antes de entregar', v_err is null, v_err);
          if v_err is null then
            select jsonb_array_length(match_groups->0->'players') into v_nh from rounds where code = v_code;
            perform pg_temp.rv_chk(v_caso, 'tras retirarse quedan ' || (v_n - 1) || ' en el grupo', v_nh = v_n - 1, 'quedan ' || v_nh);
            select count(*) into v_despues from marcas where round_code = v_code and golpes is not null;
            -- se pierde lo suyo (su tarjeta marcada: v_hs hoyos), lo demás se mantiene
            perform pg_temp.rv_chk(v_caso, 'se mantienen las marcas de los demás jugadores', v_despues = v_antes - array_length(v_hs, 1), 'antes ' || v_antes || ', después ' || v_despues);
            if v_n - 1 >= 2 then
              v_est := estado_marcas(v_code);
              select count(*) filter (where x->>'marcador_idx' is not null), count(distinct x->>'marcador_idx'), count(*) filter (where x->>'marcador_idx' = x->>'idx')
                into c1, c2, c3 from jsonb_array_elements(v_est->0->'jugadores') x;
              perform pg_temp.rv_chk(v_caso, 'el círculo se rehace: todos con marcador, ninguno repetido ni a sí mismo', c1 = v_n - 1 and c2 = v_n - 1 and c3 = 0, c1 || ' con marcador, ' || c2 || ' distintos, ' || c3 || ' a sí mismos');
              -- las marcas de los que quedan ya estaban completas: terminan y entregan
              for v_g in select x from jsonb_array_elements(estado_marcas(v_code)->0->'jugadores') x loop
                select s.n2 into k from (select generate_series(1, 4) n2) s where v_nm[s.n2] = (v_g->>'nombre');
                perform pg_temp.rv_yo(v_u[k]);
                v_err := pg_temp.rv_try(format('select entregar_tarjeta(%L,0)', v_code));
                if v_err is not null then perform pg_temp.rv_chk(v_caso, 'tras el retiro, entregar (' || (v_g->>'nombre') || ')', false, v_err); end if;
              end loop;
              select count(*) into v_val from tarjetas_validadas where round_code = v_code;
              perform pg_temp.rv_chk(v_caso, 'tras el retiro, los que quedan terminan y sus tarjetas son oficiales', v_val = v_n - 1, v_val || ' oficiales de ' || (v_n - 1));
            else
              select count(*) into c1 from marcadores where round_code = v_code;
              perform pg_temp.rv_chk(v_caso, 'si solo queda uno, la partida se queda sin marcadores', c1 = 0, c1 || ' marcadores');
            end if;
          end if;
        end if;
      end loop;   -- variantes
    end loop;     -- nº de jugadores

    -- ---------- la partida que sale de «Crear liga» (Liga de amigos + convocatoria de la jornada) ----------
    v_caso := v_campo.nombre || ' · partida de «Crear liga»';
    v_lcode := 'RL' || upper(substr(md5(random()::text), 1, 5));
    v_code  := 'RV' || upper(substr(md5(random()::text || 'x'), 1, 6));
    perform pg_temp.rv_yo(null);
    insert into rounds(code, course_id, course_name, match_groups, scoring_type, round_name, grupo_id)
      values (v_lcode, null, 'RV liga', jsonb_build_array(jsonb_build_object('meta', jsonb_build_object('liga', jsonb_build_object('nombre','RV','hoyos', v_campo.nh)), 'players', '[]'::jsonb, 'scores', '{}'::jsonb, 'handicaps', '[]'::jsonb)), 'strokeplay', 'Liga de amigos', v_gid);
    insert into rounds(code, course_id, course_name, match_groups, scoring_type, round_name, grupo_id)
      values (v_lcode || 'J1', null, 'RV jornada', jsonb_build_array(jsonb_build_object('scores','{}'::jsonb,'players','[]'::jsonb,'handicaps','[]'::jsonb), jsonb_build_object('meta', jsonb_build_object('roundCode', v_code), 'scores','{}'::jsonb,'players','[]'::jsonb,'handicaps','[]'::jsonb)), 'strokeplay', 'Convocatoria', v_gid);
    insert into rounds(code, course_id, course_name, match_groups, scoring_type, round_name, grupo_id)
      values (v_code, v_campo.curso, v_campo.nombre, jsonb_build_array(jsonb_build_object('modo','individual','players', jsonb_build_array(v_nm[1], v_nm[2]),'handicaps','[11,12]'::jsonb,'scores','{}'::jsonb)), 'strokeplay', 'Liga RV jornada', v_gid);
    v_b := es_partida_liga(v_code);
    perform pg_temp.rv_chk(v_caso, 'la jornada de una liga creada cuenta como partida con marcadores sin activar nada', v_b);
    perform pg_temp.rv_yo(v_u[1]);
    v_err := pg_temp.rv_try(format('select elegir_a_quien_marco(%L,0,1)', v_code));
    perform pg_temp.rv_chk(v_caso, 'en esa partida se puede elegir marcador', v_err is null, v_err);
    perform pg_temp.rv_yo(v_u[2]);
    v_err := pg_temp.rv_try(format('select elegir_a_quien_marco(%L,0,0)', v_code));
    perform pg_temp.rv_chk(v_caso, 'en esa partida el otro jugador elige y se cierra el círculo', v_err is null, v_err);
  end loop;       -- campos

  -- ---------- Ryder: cómo está construido ----------
  perform pg_temp.rv_yo(null);
  v_code := 'RY' || upper(substr(md5(random()::text), 1, 6));
  insert into rounds(code, course_id, course_name, match_groups, scoring_type, round_name, grupo_id)
    values (v_code, null, 'Club Hato Verde', jsonb_build_array(
      jsonb_build_object('meta', jsonb_build_object('ryder', true, 'courseId', 'hato-verde'), 'players','[]'::jsonb, 'scores','{}'::jsonb, 'handicaps','[]'::jsonb),
      jsonb_build_object('equipo','A','players', jsonb_build_array(v_nm[1], v_nm[2]), 'scores','{}'::jsonb, 'handicaps','[]'::jsonb),
      jsonb_build_object('equipo','B','players', jsonb_build_array(v_nm[3], v_nm[4]), 'scores','{}'::jsonb, 'handicaps','[]'::jsonb),
      jsonb_build_object('duelo', true, 'tipo','fourball','a', jsonb_build_array(v_nm[1], v_nm[2]), 'b', jsonb_build_array(v_nm[3], v_nm[4]), 'players', jsonb_build_array(v_nm[1], v_nm[2], v_nm[3], v_nm[4]), 'scores','{}'::jsonb, 'handicaps','[]'::jsonb)),
      'matchplay', 'Ryder Cup', v_gid);
  v_b := es_partida_liga(v_code);
  perform pg_temp.rv_chk('Ryder', 'el Ryder funciona con marcadores cruzados (como las ligas)', v_b,
    'es_partida_liga = ' || v_b || '. En el Ryder cada partido lo puede anotar cualquiera de sus jugadores, sin elegir marcador.', 'AVISO');
  perform pg_temp.rv_yo(v_u[1]);
  v_err := pg_temp.rv_try(format('select elegir_a_quien_marco(%L,3,1)', v_code));
  perform pg_temp.rv_chk('Ryder', 'se puede elegir marcador en un partido del Ryder', v_err is null, 'respuesta: ' || coalesce(v_err, 'ok'), 'AVISO');
  perform pg_temp.rv_chk('Ryder', 'el Ryder admite 9 hoyos ida y 9 hoyos vuelta (como las demás partidas)', false,
    'El Ryder se guarda sin campo concreto (course_id vacío) y la pantalla usa siempre los 18 hoyos del campo; no hay opción de ida o vuelta.', 'AVISO');

  -- ---------- informe ----------
  select count(*), count(*) filter (where not ok and nivel = 'FALLO'), count(*) filter (where nivel = 'AVISO') into v_tot, v_malos, v_avisos from rv;
  v_informe := E'REVISOR DE MARCADORES\n' || v_tot || ' pruebas · ' || v_malos || ' FALLOS · ' || v_avisos || E' AVISOS\n';
  -- resumen por campo
  for v_linea in select split_part(caso, ' · ', 1) campo_, count(*) n, count(*) filter (where not ok and nivel = 'FALLO') f from rv where caso <> 'Ryder' group by 1 order by 1 loop
    v_informe := v_informe || '  ' || v_linea.campo_ || ': ' || v_linea.n || ' pruebas, ' || v_linea.f || E' fallos\n';
  end loop;
  for v_linea in select * from rv where (not ok and nivel = 'FALLO') or nivel = 'AVISO' order by nivel desc, caso, prueba loop
    v_informe := v_informe || E'\n' || case when v_linea.nivel = 'AVISO' then 'AVISO ' else 'FALLO ' end || v_linea.caso || ' → ' || v_linea.prueba || coalesce(' [' || v_linea.nota || ']', '');
  end loop;
  raise exception 'REVISOR %', E'\n' || v_informe;
end $rv$;
