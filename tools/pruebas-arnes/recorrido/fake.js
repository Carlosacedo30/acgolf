(function(){
const KEY='__fakedb';
const load=()=>JSON.parse(localStorage.getItem(KEY)||'null')||{t:{},users:[],session:null,groups:[],n:1};
const save=d=>localStorage.setItem(KEY,JSON.stringify(d));
const clone=x=>x==null?x:JSON.parse(JSON.stringify(x));
const off=()=>localStorage.getItem('__offline')==='1';
const NET={data:null,error:{message:'TypeError: Failed to fetch'}};
window.__log=[]; window.__unk={};
const uid=()=>'00000000-0000-4000-8000-'+String(Math.floor(Math.random()*1e12)).padStart(12,'0');
function Q(table){
  const st={f:[],op:'select',order:null,lim:null,single:null,payload:null,ret:false};
  const q={};
  const get=(r,k)=>k.includes('->>')?((r[k.split('->>')[0]]||{})[k.split('->>')[1]]):r[k];
  const add=f=>{st.f.push(f);return q;};
  q.select=()=>{st.ret=true;return q;};
  q.eq=(k,v)=>add(r=>String(get(r,k))===String(v));
  q.neq=(k,v)=>add(r=>String(get(r,k))!==String(v));
  q.in=(k,v)=>add(r=>v.map(String).includes(String(get(r,k))));
  q.is=(k,v)=>add(r=>(get(r,k)??null)===v);
  q.not=(k,o,v)=>add(r=>o==='is'?(get(r,k)??null)!==v:true);
  q.gte=(k,v)=>add(r=>get(r,k)>=v); q.lte=(k,v)=>add(r=>get(r,k)<=v);
  q.gt=(k,v)=>add(r=>get(r,k)>v); q.lt=(k,v)=>add(r=>get(r,k)<v);
  q.like=q.ilike=(k,v)=>add(r=>new RegExp('^'+String(v).replace(/%/g,'.*')+'$','i').test(get(r,k)||''));
  q.or=()=>q; q.filter=()=>q; q.contains=()=>q; q.match=o=>add(r=>Object.keys(o).every(k=>r[k]===o[k]));
  q.order=(k,o)=>{st.order=[k,!o||o.ascending!==false];return q;};
  q.limit=n=>{st.lim=n;return q;}; q.range=(a,b)=>{st.lim=b-a+1;return q;}; q.abortSignal=()=>q;
  q.single=()=>{st.single='s';return q;}; q.maybeSingle=()=>{st.single='m';return q;};
  q.insert=p=>{st.op='insert';st.payload=p;return q;};
  q.update=p=>{st.op='update';st.payload=p;return q;};
  q.upsert=p=>{st.op='upsert';st.payload=p;return q;};
  q.delete=()=>{st.op='delete';return q;};
  const run=()=>{
    if(off()) return NET;
    const d=load(); const rows=d.t[table]=d.t[table]||[]; let out;
    // como en la base real: la Ryder de otro grupo no se ve hasta cambiar a ese grupo
    const ajena=r=>table==='rounds'&&r.round_name==='Ryder Cup'&&r.grupo_id&&r.grupo_id!==(me(d)||{}).grupo;
    const ok=r=>!ajena(r)&&st.f.every(f=>f(r));
    const now=new Date().toISOString();
    if(st.op==='insert'||st.op==='upsert'){
      out=[].concat(st.payload).map(p=>{const r=Object.assign({id:uid(),created_at:now,updated_at:now},clone(p)); if(p.id){const i=rows.findIndex(x=>x.id===p.id); if(i>=0){Object.assign(rows[i],clone(p));return rows[i];}} rows.push(r);return r;});
      save(d);
    } else if(st.op==='update'){ out=rows.filter(ok); out.forEach(r=>Object.assign(r,clone(st.payload))); save(d);
    } else if(st.op==='delete'){ out=rows.filter(ok); d.t[table]=rows.filter(r=>!ok(r)); save(d);
    } else { out=rows.filter(ok); if(st.order){const[k,a]=st.order; out=out.slice().sort((x,y)=>(x[k]>y[k]?1:x[k]<y[k]?-1:0)*(a?1:-1));} if(st.lim!=null) out=out.slice(0,st.lim); }
    window.__log.push([st.op,table,out.length]);
    if(st.single){ if(!out.length) return {data:null,error:st.single==='s'?{message:'no rows'}:null}; return {data:clone(out[0]),error:null}; }
    return {data:clone(out),error:null,count:out.length};
  };
  q.then=(a,b)=>new Promise(r=>setTimeout(r,250)).then(run).then(a,b);
  q.catch=b=>q.then(x=>x,b);
  return q;
}
const me=d=>d.session&&d.users.find(u=>u.id===d.session);
const prof=d=>{const u=me(d); if(!u||!u.grupo) return null; const g=d.groups.find(g=>g.id===u.grupo); const m=g.members.find(m=>m.u===u.id);
  return {player_name:m.name,es_admin:m.admin,privacidad_version:'2026-10-03',email:u.email,grupo_id:g.id,grupo:g.name,grupo_tipo:'liga',grupo_marca:{},num_grupos:1,es_super:false,es_prueba:false};};
const planes=[{id:'club',nombre:'ACGolf Club',max:null,precio:0},{id:'par',nombre:'ACGolf Par',max:11,precio:0}];
function join(d,g,name,hcp,admin){const u=me(d); const ex=(d.t.league_players=d.t.league_players||[]).find(p=>p.grupo_id===g.id&&p.name.toLowerCase()===name.toLowerCase());
  if(!ex) d.t.league_players.push({id:uid(),grupo_id:g.id,name,hcp,hcp_base:hcp,active:true}); g.members.push({u:u.id,name,admin}); u.grupo=g.id; save(d); return prof(d);}
const R={
  mi_perfil:d=>prof(d),
  planes_acgolf:()=>planes,
  crear_grupo_con_plan:(d,a)=>{const g={id:uid(),name:a.p_nombre,code:'ABCD1234',members:[]};d.groups.push(g);return join(d,g,a.p_player,a.p_hcp,true);},
  info_invitacion:(d,a)=>{const g=d.groups.find(g=>g.code===a.p_codigo);return g?{grupo:g.name,libres:g.libres||[],yaEstoy:g.members.some(m=>m.u===d.session)}:null;},
  nombre_invitacion:(d,a)=>(d.groups.find(g=>g.code===a.p_codigo)||{}).name||null,
  unirse_grupo:(d,a)=>{const g=d.groups.find(g=>g.code===a.p_codigo); if(!g) throw {message:'invitación no vale'}; return join(d,g,a.p_player,a.p_hcp,false);},
  invitacion_de_mi_grupo:d=>{const u=me(d),g=d.groups.find(g=>g.id===u.grupo);return {grupo:g.name,codigo:g.code};},
  mis_grupos:d=>d.groups.filter(g=>g.members.some(m=>m.u===d.session)).map(g=>{const m=g.members.find(m=>m.u===d.session);return{id:g.id,nombre:g.name,jugador:m.name,es_admin:m.admin,activo:true,admins:[]};}),
  mi_plan:d=>{const u=me(d),g=d.groups.find(g=>g.id===u.grupo);return{plan:'club',estado:'activo',es_admin:true,grupo:g.name,planes,usados:g.members.length};},
  is_admin:d=>!!(prof(d)||{}).es_admin,
  save_round_group:(d,a)=>{const r=(d.t.rounds||[]).find(r=>r.id===a.p_id); if(!r) return false; const mg=r.match_groups; while(mg.length<=a.p_group) mg.push({players:[],handicaps:[],scores:{}}); const g=mg[a.p_group]; if(a.p_players)g.players=a.p_players; if(a.p_handicaps)g.handicaps=a.p_handicaps; if(a.p_scores){g.scores=g.scores||{}; for(const k in a.p_scores) g.scores[k]=Object.assign({},g.scores[k],a.p_scores[k]);} r.updated_at=new Date().toISOString(); save(d); return true;},
  quitar_sin_golpes:(d,a)=>{const r=(d.t.rounds||[]).find(r=>r.code===a.p_code); if(!r) return false; const g=r.match_groups[a.p_group], i=g.players.indexOf(a.p_nombre); if(i<0) return true; const sc=g.scores||{}; if(Object.values(sc[i]||{}).some(v=>v!=='')) throw new Error('Ese jugador ya tiene golpes apuntados'); const n={}; Object.keys(sc).forEach(k=>{if(+k<i)n[k]=sc[k]; else if(+k>i)n[k-1]=sc[k];}); g.players.splice(i,1); g.handicaps.splice(i,1); g.scores=n; r.updated_at=new Date().toISOString(); save(d); return true;},
  guardar_golpes_grupo:(d,a)=>{const r=(d.t.rounds||[]).find(r=>r.id===a.p_id); if(r){r.match_groups[a.p_grupo].scores=a.p_scores; r.updated_at=new Date().toISOString(); save(d);} return null;},
  delete_round:(d,a)=>{d.t.rounds=(d.t.rounds||[]).filter(r=>r.code!==a.p_code);save(d);return true;},
  partidas_cerradas:()=>[],
  ryder_grupo:(d,a)=>{const r=(d.t.rounds||[]).find(r=>r.code===a.p_code&&r.round_name==='Ryder Cup'); const g=r&&d.groups.find(g=>g.id===r.grupo_id); return g&&g.members.some(m=>m.u===d.session)?g.id:null;},
  ryder_ins_leer:(d,a)=>(d.t.rounds||[]).find(r=>r.round_name==='Inscripción Ryder'&&(!a.p_code||r.code===a.p_code))||null,
  ryder_elegir:(d,a)=>{const r=(d.t.rounds||[]).find(r=>r.code===a.p_code); const el=r.match_groups.find(g=>g.meta).meta.eleccion, ps=el.partidas, u=ps[ps.length-1], ab=u&&(!u.a||!u.b); const lado=ab?(u.a?'b':'a'):((el.empieza+ps.length)%2?'b':'a'); if(ab) u[lado]=a.p_jugador; else ps.push({[lado]:a.p_jugador}); r.updated_at=new Date().toISOString()+Math.random(); save(d); return r;},
  cambiar_grupo:(d,a)=>{me(d).grupo=a.p_grupo;save(d);return true;},
};
const client={
  from:Q,
  rpc:(n,a)=>{const p=new Promise(r=>setTimeout(r,250)).then(()=>{ if(off()) return NET; window.__log.push(['rpc',n]); const d=load(); const f=JSON.parse(localStorage.getItem('__falla')||'{}'); if(f[n]){const m=f[n]; delete f[n]; localStorage.setItem('__falla',JSON.stringify(f)); return {data:null,error:{message:m}};} if(!R[n]){window.__unk[n]=(window.__unk[n]||0)+1; return {data:null,error:null};} try{return {data:clone(R[n](d,a||{})),error:null};}catch(e){return{data:null,error:{message:e.message||String(e)}};}}); p.abortSignal=()=>p; p.single=()=>p; p.maybeSingle=()=>p; return p;},
  channel:()=>{const c={on(){return c;},subscribe(cb){setTimeout(()=>cb&&cb('SUBSCRIBED'),50);return c;},send(){},track(){},unsubscribe(){}};return c;},
  removeChannel(){}, removeAllChannels(){},
  storage:{from:()=>({getPublicUrl:p=>({data:{publicUrl:''}}),upload:async()=>({data:{},error:null}),list:async()=>({data:[],error:null})})},
  functions:{invoke:async()=>({data:null,error:null})},
  auth:{
    getSession:async()=>{const d=load(),u=me(d);return{data:{session:u?{user:{id:u.id,email:u.email,user_metadata:u.meta||{}},access_token:'x'}:null},error:null};},
    getUser:async()=>{const d=load(),u=me(d);return{data:{user:u?{id:u.id,email:u.email,user_metadata:u.meta||{}}:null},error:null};},
    signUp:async o=>{if(off())return NET;const d=load(); if(d.users.find(u=>u.email===o.email)) return{data:{user:{identities:[]}},error:null}; const u={id:uid(),email:o.email,pass:o.password,meta:(o.options||{}).data};d.users.push(u);d.session=u.id;save(d);return{data:{user:{id:u.id,identities:[1]},session:{user:u}},error:null};},
    signInWithPassword:async o=>{if(off())return NET;const d=load();const u=d.users.find(u=>u.email===o.email&&u.pass===o.password); if(!u) return{data:{},error:{message:'Invalid login credentials'}}; d.session=u.id;save(d);return{data:{session:{user:u}},error:null};},
    signOut:async()=>{const d=load();d.session=null;save(d);return{error:null};},
    onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
    updateUser:async o=>{const d=load(),u=me(d); if(u&&o.data){u.meta=Object.assign({},u.meta,o.data);save(d);} return{data:{},error:null};},
    resetPasswordForEmail:async()=>({error:null}), resend:async()=>({error:null}), signInWithOAuth:async()=>({error:null}),
  }
};
window.supabase={createClient:()=>client};
})();
