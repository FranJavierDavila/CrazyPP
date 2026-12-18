# -*- coding: utf-8 -*-
"""Plantilla HTML del Taller UGC 3.0 (parte 2: script de la app).
Placeholders que rellena el generador: __EMBED__ y __CATALOG__ (JSON).
"""

PART2 = r"""<script>
'use strict';
/* ================= DATOS EMBEBIDOS (offline, sin red) ================= */
const EMBED  = __EMBED__;
const CATALOG= __CATALOG__;

/* ================= UTILIDADES ================= */
const $  = (s,r)=> (r||document).querySelector(s);
const $$ = (s,r)=> Array.prototype.slice.call((r||document).querySelectorAll(s));
function deep(o){ return JSON.parse(JSON.stringify(o)); }
function limpia(m){ const c=deep(m); Object.keys(c).forEach(k=>{ if(k.charAt(0)==='_') delete c[k]; }); return c; }
function get(o,p){ return p.split('.').reduce((a,k)=> (a==null? a : a[k]), o); }
function set(o,p,v){
  const ks=p.split('.'), last=ks.pop(); let t=o;
  for(const k of ks){ if(t[k]==null || typeof t[k]!=='object') t[k]={}; t=t[k]; }
  t[last]=v;
}
function num(v){ const n=parseFloat(v); return isFinite(n)? n : 0; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

/* ================= ESTADO ================= */
const LS_DRAFT='pp_taller_ugc_draft', LS_TENGO='pp_taller_ugc_tengo', LS_SIM='pp_taller_ugc_simwin';
let DRAFT=null, TENGO={};

function guarda(){
  try{
    localStorage.setItem(LS_DRAFT, JSON.stringify(DRAFT));
    localStorage.setItem(LS_TENGO, JSON.stringify(TENGO));
    const t=$('#estado-guardado'); t.classList.add('ver');
    clearTimeout(guarda._tm); guarda._tm=setTimeout(()=>t.classList.remove('ver'), 1200);
  }catch(e){ /* file:// sin permisos: seguir sin persistir */ }
}
function cargaLS(){
  try{
    const d=JSON.parse(localStorage.getItem(LS_DRAFT)||'null');
    const t=JSON.parse(localStorage.getItem(LS_TENGO)||'null');
    if(d && d.id!==undefined) DRAFT=d; if(t && typeof t==='object') TENGO=t;
  }catch(e){}
}

/* ================= CATÁLOGO DE RECURSOS ================= */
const RES=[
 {k:'rival',       f:'rival.webp',      dim:'512x1024', paso:2, nota:'rival cuerpo entero, pies al borde inferior', req:true},
 {k:'rival_est',   f:'<estado>.webp',   dim:'512x1024', paso:2, nota:'un fichero por estado marcado (idle.webp, duelo.webp, derrotado.webp, triunfante.webp…)', req:true},
 {k:'sala_floor',  f:'sala_floor.jpg',  dim:'1296x1678', paso:3, nota:'suelo de la sala', req:true, wall:'floor'},
 {k:'sala_ceil',   f:'sala_ceil.jpg',   dim:'1296x1678', paso:3, nota:'techo', req:true, wall:'ceil'},
 {k:'sala_back',   f:'sala_back.jpg',   dim:'1849x864',  paso:3, nota:'pared trasera (detrás del rival)', req:true, wall:'back'},
 {k:'sala_front',  f:'sala_front.jpg',  dim:'1849x864',  paso:3, nota:'pared frontal (a tu espalda)', req:true, wall:'front'},
 {k:'sala_left',   f:'sala_left.jpg',   dim:'2395x864',  paso:3, nota:'pared izquierda', req:true, wall:'left'},
 {k:'sala_right',  f:'sala_right.jpg',  dim:'2395x864',  paso:3, nota:'pared derecha', req:true, wall:'right'},
 {k:'decor1',      f:'decor1.png',      dim:'PNG alfa',  paso:4, nota:'troquel de cartón 1 · posición en el editor del paso', wall:'decor1'},
 {k:'decor2',      f:'decor2.png',      dim:'PNG alfa',  paso:4, nota:'troquel de cartón 2', wall:'decor2'},
 {k:'decor3',      f:'decor3.png',      dim:'PNG alfa',  paso:4, nota:'troquel de cartón 3 (opcional)', wall:'decor3'},
 {k:'present',     f:'present.webp',    dim:'720x1024',  paso:5, nota:'póster de presentación del campeonato'},
 {k:'superpoder',  f:'superpoder.webp', dim:'720x720',   paso:6, nota:'cartel del aviso de superpoder (los 5 lo usan)', req:true},
 {k:'power0',      f:'power_0.png',     dim:'256x256',   paso:6, nota:'icono del superpoder 1'},
 {k:'power1',      f:'power_1.png',     dim:'256x256',   paso:6, nota:'icono del superpoder 2'},
 {k:'power2',      f:'power_2.png',     dim:'256x256',   paso:6, nota:'icono del superpoder 3'},
 {k:'power3',      f:'power_3.png',     dim:'256x256',   paso:6, nota:'icono del superpoder 4'},
 {k:'bso',         f:'bso.mp3',         dim:'audio',     paso:7, nota:'música del campeonato (también vale bso.ogg / bso.wav; ajusta audio.music)', req:true},
 {k:'risas',       f:'risas.mp3',       dim:'audio',     paso:7, nota:'risa del rival (audio.sounds.laugh)'},
 {k:'insignia',    f:'insignia.png',    dim:'512x512',   paso:8, nota:'insignia/trofeo que aparece en la sala al coronar', req:true},
 {k:'reloj',       f:'reloj.png',       dim:'256x256',   paso:8, nota:'reloj del duelo (opcional)'},
 {k:'mapa',        f:'mapa.png',        dim:'1380x752',  paso:9, nota:'póster del camino (solo si mapa.modo = arte)'},
 {k:'intro',       f:'intro.mp4',       dim:'vídeo',     paso:10, nota:'vídeo de presentación (lo reproduce el núcleo)'},
 {k:'pistol',      f:'pistol.glb',      dim:'modelo',    paso:10, nota:'pistola del jugador (solo si playerGun.activo)'}
];
const RES_TOTAL=RES.length;
function resPor(k){ for(const r of RES) if(r.k===k) return r; return null; }
function iconKey(icon){ const m=String(icon||'').match(/power_(\d)/); return m? 'power'+m[1] : null; }

const STATES_ALL=['present','idle','focused','surprised','hungry','panic','laughing','crazy','angry','picando','loosing','defeated','victory','duelo','derrotado','triunfante'];
const KINDS_POW=['arena','bola','burla','confeti','custom','dinamita','disparo','estampida','globos','mareo','orbe','split'];
const KINDS_STAGE=['duelo','dianas','arkanoid','objetos','tren','escudo','impulso','custom'];

/* ================= DEFINICIÓN DE LOS 11 PASOS ================= */
const STEPS=[
 {n:1, ic:'1', tit:'Identidad del campeonato',
  desc:'El nombre que verá todo el mundo en el menú CAMPEONATOS del juego y la descripción corta de la tienda. El id es el nombre de la carpeta: minúsculas, números, guiones. Nunca cambia tras publicar.',
  html:()=>{
    return campo('id · nombre de carpeta','id','mi_campeonato')
         + campo('title.es (nombre visible, máx 40)','title.es')
         + campo('title.en (recomendado)','title.en')
         + campoTxt('description.es (descripción de tienda, máx 400)','description.es')
         + campoTxt('description.en','description.en')
         + campoSel('estado del ciclo de vida (solo «publicado» aparece en el menú)','estado',['borrador','validacion','listo','publicado','desactivado']);
  }},
 {n:2, ic:'2', tit:'El rival y sus poses',
  desc:'El rival es un plano (billboard) con arte 512x1024: un fichero por emoción. Elige el motor (kind) y marca los estados que vayas a dibujar; el conjunto rico usa 12.',
  html:()=>{
    return campo('rival.name (nombre en el juego)','rival.name')
         + campoSel('rival.kind (clase de motor)','rival.kind',['stock','clown','wizard','forajido'])
         + campo('rival.oppLabel (marcador)','rival.oppLabel')
         + '<div class="campo"><label>Estados del rival (un .webp por estado)</label><div class="chips" id="states-box"></div></div>'
         + '<div class="rejilla">'+caja('rival')+caja('rival_est')+'</div>'
         + '<div class="resumen-vivo" id="resumen-estados"></div>';
  }},
 {n:3, ic:'3', tit:'La sala · 6 planos',
  desc:'createChampRoom viste los 6 planos del decorado. Medidas canónicas: suelo/techo 6,10x7,90 m · trasera/frontal 6,10x2,85 m · laterales 7,90x2,85 m. La maqueta del Simulador se viste según los marques.',
  html:()=> '<div class="rejilla">'
     + caja('sala_floor')+caja('sala_ceil')+caja('sala_back')+caja('sala_front')+caja('sala_left')+caja('sala_right')
     + '</div>'},
 {n:4, ic:'4', tit:'Decoración · troqueles de cartón',
  desc:'PNG con transparencia, recorte exacto al alfa, sin borde añadido. Declara posición (x, z en metros) y altura (h en metros, 0,1..3) de cada troquel; sway = balanceo.',
  html:()=> '<div id="decor-box"></div><div class="acciones"><button type="button" class="btn-mini" id="btn-add-decor">+ añadir troquel</button></div>'
     + '<div class="rejilla" style="margin-top:10px">'+caja('decor1')+caja('decor2')+caja('decor3')+'</div>'},
 {n:5, ic:'5', tit:'Póster y cartel de bienvenida',
  desc:'El cartel de bienvenida lo dibuja el juego con el nombre del campeonato (createCartel) — no necesita arte. El póster present.webp es opcional. Elige cómo se dibuja el mapa del camino.',
  html:()=>{
    return campoSel('mapa.modo · «canvas» lo dibuja el juego (cero arte) · «arte» usa tu póster mapa.png','mapa.modo',['canvas','arte'])
         + '<div class="rejilla">'+caja('present')+'</div>';
  }},
 {n:6, ic:'6', tit:'Superpoderes',
  desc:'Motor de dos fases (aviso congelado + efecto). Máx 4 por campeonato. Icono por poder: power_0.png, power_1.png… powerTrigger gobierna frecuencia (chance) y cooldown.',
  html:()=> '<div id="powers-box"></div><div class="acciones"><button type="button" class="btn-mini" id="btn-add-power">+ añadir superpoder</button></div>'
     + '<div class="rejilla" style="margin-top:10px">'+caja('superpoder')+caja('power0')+caja('power1')+caja('power2')+caja('power3')+'</div>'},
 {n:7, ic:'7', tit:'BSO y sonidos',
  desc:'Música del campeonato y efectos con nombre (laugh = risa del rival). musicVolume recomendado 0,18.',
  html:()=>{
    return campo('audio.music (ruta, ej. assets/bso.mp3)','audio.music')
         + campo('audio.musicVolume (0..1)','audio.musicVolume')
         + '<div id="sounds-box"></div><div class="acciones"><button type="button" class="btn-mini" id="btn-add-sound">+ añadir sonido</button></div>'
         + '<div class="rejilla" style="margin-top:10px">'+caja('bso')+caja('risas')+'</div>';
  }},
 {n:8, ic:'8', tit:'Medallones y trofeos',
  desc:'La insignia aparece en la sala al coronar y encabeza el panel de coronación. Textos del panel épico en es/en.',
  html:()=>{
    return campo('trophy.name.es','trophy.name.es')
         + campo('trophy.name.en','trophy.name.en')
         + campo('trophy.arte (ruta de la insignia)','trophy.arte')
         + campoTxt('coronacion.titulo.es','coronacion.titulo.es')
         + campoTxt('coronacion.mensaje.es','coronacion.mensaje.es')
         + '<div class="rejilla">'+caja('insignia')+caja('reloj')+'</div>';
  }},
 {n:9, ic:'9', tit:'Mapa del camino y etapas',
  desc:'Patrón común de los 5 campeonatos: duelo → prueba → duelo → prueba → duelo final. Nombra las etapas y elige el kind de cada prueba; el objetivo y el premio van en rules.',
  html:()=> '<div id="stages-box"></div>'
     + '<div class="rejilla" style="margin-top:10px">'+caja('mapa')+'</div>'},
 {n:10, ic:'10', tit:'Vídeo de introducción y pistola',
  desc:'Opcional. El intro.mp4 lo reproduce el núcleo al entrar. La pistola (pistol.glb estándar del proyecto) se activa con playerGun.',
  html:()=>{
    return '<div class="campo"><label><input type="checkbox" id="gun-activo" style="width:auto;margin-right:8px">playerGun.activo (pistola láser del jugador)</label></div>'
         + campo('playerGun.cadencia (s entre disparos)','playerGun.cadencia')
         + campo('playerGun.alcance (m)','playerGun.alcance')
         + '<div class="rejilla">'+caja('intro')+caja('pistol')+'</div>';
  }},
 {n:11, ic:'11', tit:'Validar y exportar',
  desc:'Comprobación final contra el contrato (championship.schema.json) y la nomenclatura de arte. Exporta el manifest.json listo para instalar en public/championships/&lt;tu_id&gt;/.',
  html:()=> '<div class="acciones">'
     + '<button type="button" id="btn-validar2">Validar</button>'
     + '<button type="button" id="btn-exportar2">Exportar manifest.json</button>'
     + '<button type="button" id="btn-guia2">Guía de assets</button>'
     + '</div><div class="resumen-vivo" id="resumen-final"></div>'}
];

/* ================= RENDER DE CAJAS Y CAMPOS ================= */
function caja(k){
  const r=resPor(k);
  return '<label class="caja" data-caja="'+r.k+'"><input type="checkbox" data-res="'+r.k+'">'
    + '<span class="t"><b>'+esc(r.f)+'</b><span class="dim">'+esc(r.dim)+'</span>'
    + '<span class="nota">'+esc(r.nota)+'</span></span></label>';
}
function campo(lab, via, ej){
  return '<div class="campo"><label>'+esc(lab)+'</label><input type="text" data-via="'+via+'" value="'+esc(get(DRAFT,via)??'')+'"'+(ej?' placeholder="'+esc(ej)+'"':'')+'></div>';
}
function campoTxt(lab, via){
  return '<div class="campo"><label>'+esc(lab)+'</label><textarea rows="2" data-via="'+via+'">'+esc(get(DRAFT,via)??'')+'</textarea></div>';
}
function campoSel(lab, via, ops){
  const cur=String(get(DRAFT,via)??'');
  return '<div class="campo"><label>'+esc(lab)+'</label><select data-via="'+via+'">'
    + ops.map(o=>'<option value="'+esc(o)+'"'+(o===cur?' selected':'')+'>'+esc(o)+'</option>').join('')
    + '</select></div>';
}

/* ================= RENDER DEL ASISTENTE ================= */
function renderPasosNav(){
  $('#pasos-nav').innerHTML = STEPS.map(s=>'<button type="button" data-go="'+s.n+'">Paso '+s.n+' · '+esc(s.tit)+'</button>').join('');
}
function renderAsistente(){
  $('#asistente').innerHTML = STEPS.map(s=>
    '<section class="paso" id="paso-'+s.n+'" data-paso="'+s.n+'">'
    + '<h2><span class="ic">'+s.ic+'</span> Paso '+s.n+' · '+esc(s.tit)+'</h2>'
    + '<p class="desc">'+s.desc+'</p>' + s.html() + '</section>').join('');
  renderStates(); renderDecor(); renderPowers(); renderSounds(); renderStages();
  syncGun();
}
function renderStates(){
  const box=$('#states-box'); if(!box) return;
  const cur=(DRAFT.rival&&DRAFT.rival.states)||[];
  box.innerHTML=STATES_ALL.map(s=>'<button type="button" class="chip'+(cur.indexOf(s)>=0?' on':'')+'" data-state="'+s+'">'+s+'</button>').join('');
  const box2=$('#resumen-estados');
  if(box2) box2.innerHTML='Ficheros esperados en assets/: <b>'+(cur.length? cur.map(s=>s+'.webp').join(' · ') : '—')+'</b>';
}
function renderDecor(){
  const box=$('#decor-box'); if(!box) return;
  const ps=(DRAFT.decor&&DRAFT.decor.pieces)||[];
  box.innerHTML = ps.map((p,i)=>
    '<div class="fila-edit" data-di="'+i+'">'
    + '<div><div class="mini">file</div><input type="text" data-df="file" value="'+esc(p.file||'assets/decor'+(i+1)+'.png')+'"></div>'
    + '<div><div class="mini">h (m)</div><input type="text" data-df="h" value="'+(p.h!=null?p.h:1.0)+'"></div>'
    + '<div><div class="mini">x (m)</div><input type="text" data-df="x" value="'+(p.x!=null?p.x:0)+'"></div>'
    + '<div><div class="mini">z (m)</div><input type="text" data-df="z" value="'+(p.z!=null?p.z:-2.45)+'"></div>'
    + '<div><div class="mini">sway</div><input type="text" data-df="sway" value="'+(p.sway!=null?p.sway:0.3)+'"></div>'
    + '<button type="button" class="btn-mini" data-del-decor="'+i+'">✕</button></div>').join('');
}
function renderPowers(){
  const box=$('#powers-box'); if(!box) return;
  const ps=DRAFT.powers||[];
  box.innerHTML = ps.map((p,i)=>
    '<div class="fila-edit" style="grid-template-columns:1fr 1.2fr 1fr .5fr .5fr .5fr .5fr auto" data-pi="'+i+'">'
    + '<div><div class="mini">kind</div><select data-pf="kind">'+KINDS_POW.map(o=>'<option'+(o===p.kind?' selected':'')+'>'+o+'</option>').join('')+'</select></div>'
    + '<div><div class="mini">name</div><input type="text" data-pf="name" value="'+esc(p.name||'')+'"></div>'
    + '<div><div class="mini">icon</div><input type="text" data-pf="icon" value="'+esc(p.icon||'assets/power_'+i+'.png')+'"></div>'
    + '<div><div class="mini">chance</div><input type="text" data-pf="chance" value="'+(p.chance!=null?p.chance:'')+'"></div>'
    + '<div><div class="mini">cooldown</div><input type="text" data-pf="cooldown" value="'+(p.cooldown!=null?p.cooldown:'')+'"></div>'
    + '<div><div class="mini">warn</div><input type="text" data-pf="warn" value="'+(p.warn!=null?p.warn:'')+'"></div>'
    + '<div><div class="mini">duration</div><input type="text" data-pf="duration" value="'+(p.duration!=null?p.duration:'')+'"></div>'
    + '<button type="button" class="btn-mini" data-del-power="'+i+'">✕</button></div>').join('');
}
function renderSounds(){
  const box=$('#sounds-box'); if(!box) return;
  const s=(DRAFT.audio&&DRAFT.audio.sounds)||{};
  const claves=Object.keys(s).filter(k=>k.charAt(0)!=='_');
  box.innerHTML = claves.map(k=>
    '<div class="fila-edit" style="grid-template-columns:1fr 1.6fr auto" data-snd data-old-k="'+esc(k)+'">'
    + '<div><div class="mini">nombre</div><input type="text" data-snd-k value="'+esc(k)+'"></div>'
    + '<div><div class="mini">ruta</div><input type="text" data-snd-v value="'+esc(s[k]||'')+'"></div>'
    + '<button type="button" class="btn-mini" data-del-snd="'+esc(k)+'">✕</button></div>').join('');
}
function renderStages(){
  const box=$('#stages-box'); if(!box) return;
  const ss=DRAFT.stages||[];
  box.innerHTML = ss.map((s,i)=>
    '<div class="fila-edit" style="grid-template-columns:.8fr 1.6fr 1fr .5fr 1.4fr auto" data-si="'+i+'">'
    + '<div><div class="mini">id</div><input type="text" value="'+esc(s.id||'')+'" readonly></div>'
    + '<div><div class="mini">name</div><input type="text" data-sf="name" value="'+esc(s.name||'')+'"></div>'
    + '<div><div class="mini">kind</div><select data-sf="kind">'+KINDS_STAGE.map(o=>'<option'+(o===s.kind?' selected':'')+'>'+o+'</option>').join('')+'</select></div>'
    + '<div><div class="mini">objetivo</div><input type="text" data-sf="objetivo" value="'+(s.rules&&s.rules.objetivo!=null?s.rules.objetivo:'')+'"></div>'
    + '<div><div class="mini">premio (rules.premio)</div><input type="text" data-sf="premio" value="'+esc(s.rules&&s.rules.premio||'')+'"></div>'
    + '<button type="button" class="btn-mini" data-del-stage="'+i+'">✕</button></div>').join('');
  const btnAdd='<div class="acciones"><button type="button" class="btn-mini" id="btn-add-stage">+ añadir etapa</button></div>';
  if(!box.nextElementSibling || !box.nextElementSibling.matches('.acciones')) box.insertAdjacentHTML('afterend', btnAdd);
}
function syncGun(){
  const chk=$('#gun-activo'); if(!chk) return;
  chk.checked = !!(DRAFT.playerGun && DRAFT.playerGun.activo);
}

/* ================= SINCRONIZACIÓN GENERAL ================= */
function cambio(){
  guarda(); renderStates(); renderResumen(); simSync();
}
function renderResumen(){
  const n=RES.filter(r=>TENGO[r.k]).length;
  const el=$('#resumen-final');
  if(el) el.innerHTML='Recursos marcados: <b>'+n+' / '+RES_TOTAL+'</b> · '
    + 'superpoderes declarados: <b>'+(DRAFT.powers||[]).length+'</b> · '
    + 'etapas: <b>'+(DRAFT.stages||[]).length+'</b> · '
    + 'estados del rival: <b>'+((DRAFT.rival&&DRAFT.rival.states)||[]).length+'</b>. '
    + 'Pulsa <b>Validar</b> para el informe completo contra el contrato.';
}

/* ================= VALIDAR / EXPORTAR / GUÍA ================= */
function validar(){
  const R=[]; const add=(ok,t)=>R.push({ok:!!ok,t:t});
  const has=(k)=>!!TENGO[k];
  add(!!(DRAFT.title&&DRAFT.title.es&&DRAFT.title.es.length>=2), 'Paso 1 · title.es («'+esc((DRAFT.title&&DRAFT.title.es)||'—')+'»)');
  add(/^[a-z0-9_-]{2,24}$/.test(DRAFT.id||''), 'Paso 1 · id válido como carpeta: «'+esc(DRAFT.id||'—')+'» (a-z 0-9 _ - , 2..24)');
  add(!!(DRAFT.description&&DRAFT.description.es), 'Paso 1 · description.es');
  add(!!(DRAFT.rival&&DRAFT.rival.name), 'Paso 2 · rival.name');
  const st=(DRAFT.rival&&DRAFT.rival.states)||[];
  add(st.indexOf('idle')>=0, 'Paso 2 · al menos el estado «idle» entre los '+st.length+' marcados');
  add(has('rival')&&has('rival_est'), 'Paso 2 · caja rival.webp + <estado>.webp marcada como «lo tengo»');
  ['floor','ceil','back','front','left','right'].forEach(w=>{
    add(has('sala_'+w), 'Paso 3 · sala_'+w+'.jpg marcado');
  });
  const dec=(DRAFT.decor&&DRAFT.decor.pieces)||[];
  add(dec.length>=1 && has('decor1'), 'Paso 4 · '+dec.length+' troquel(es) declarado(s) y decor1.png marcado');
  const pw=DRAFT.powers||[];
  add(pw.length>=1 && pw.length<=4, 'Paso 6 · '+pw.length+' superpoder(es) declarado(s) (1..4)');
  add(has('superpoder'), 'Paso 6 · superpoder.webp marcado');
  pw.forEach(p=>{ const k=iconKey(p.icon); if(k && !has(k)) add(false, 'Paso 6 · icono '+esc(p.icon||'—')+' sin marcar como «lo tengo»'); });
  add(has('bso') || /bso\.(mp3|ogg|wav)/.test((DRAFT.audio&&DRAFT.audio.music)||''), 'Paso 7 · BSO marcada y audio.music apuntando a assets/');
  add(has('insignia'), 'Paso 8 · insignia.png marcada');
  add((DRAFT.stages||[]).length===5, 'Paso 9 · 5 etapas (patrón duelo→prueba→duelo→prueba→final)');
  const m=DRAFT.mapa||{};
  add((m.modo==='arte'&&has('mapa')) || m.modo==='canvas', 'Paso 9 · mapa.modo='+esc(m.modo||'canvas')+(m.modo==='arte'?' con mapa.png marcado':' (canvas, sin arte)'));
  add(true, 'Paso 10 · intro.mp4 '+(has('intro')?'marcado':'(opcional, sin marcar)'));
  add(true, 'Paso 10 · pistol.glb '+(has('pistol')?'marcado':'(opcional, sin marcar)'));

  const okAll=R.every(r=>r.ok);
  const html='<div class="fila-val '+ (okAll?'ok':'ko') +'" style="border:none;padding-bottom:10px"><span class="marca">'+(okAll?'✔':'⚑')+'</span><span><b>Contrato contract 1 + nomenclatura de arte</b><br><span style="color:var(--tx2);font-size:13px">championship.schema.json · LEEME-ARTE.txt</span></span></div>'
    + R.map(r=>'<div class="fila-val '+(r.ok?'ok':'ko')+'"><span class="marca">'+(r.ok?'✓':'☐')+'</span><span>'+r.t+'</span></div>').join('')
    + '<div class="veredicto '+(okAll?'si':'no')+'">'+(okAll?'LISTO PARA INSTALAR EN EL JUEGO · exporta el manifest.json y sigue los 4 pasos del LEEME':'QUEDAN '+R.filter(r=>!r.ok).length+' PENDIENTE(S) · márcalos o rellénalos y vuelve a validar')+'</div>';
  abrirModal(okAll?'Validación · ✔ todo en orden':'Validación · ☐ quedan pendientes', html);
}
function inventario(){
  const inv=[];
  RES.forEach(r=>{ if(TENGO[r.k] && r.f.charAt(0)!=='<') inv.push('assets/'+r.f); });
  const st=(DRAFT.rival&&DRAFT.rival.states)||[];
  if(TENGO.rival) st.forEach(s=>inv.push('assets/'+s+'.webp'));
  return 'Taller UGC 3.0: '+(inv.join(' · ')||'sin recursos marcados todavía');
}
function exportar(){
  const m=limpia(DRAFT);
  m.id=String(DRAFT.id||'mi_campeonato').toLowerCase().replace(/[^a-z0-9_-]/g,'_').replace(/^_+/,'_');
  if(!(m.id)) m.id='mi_campeonato';
  m.version=(DRAFT.version!=null? DRAFT.version : 1);
  m.contract=1;
  if(!m.estado) m.estado='borrador';
  m.assets=inventario();
  try{ window.__ultimoManifest=m; }catch(e){}
  const blob=new Blob([JSON.stringify(m,null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download='manifest.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
}
function guia(){
  const n=RES.filter(r=>TENGO[r.k]).length;
  const filas=RES.map(r=>{
    const ok=!!TENGO[r.k];
    return '<div class="fila-val '+(ok?'ok':'ko')+'"><span class="marca">'+(ok?'✓ LISTO':'☐ falta')+'</span><span><b style="font-family:ui-monospace,Consolas,monospace">'+esc(r.f)+'</b> <span class="dim" style="color:var(--ac);font-size:12px">'+esc(r.dim)+'</span><br><span style="color:var(--tx2);font-size:12.5px">'+esc(r.nota)+' · paso '+r.paso+(r.req?' · recomendado obligatorio':' · opcional')+'</span></span></div>';
  }).join('');
  abrirModal('Guía de assets · '+n+'/'+RES_TOTAL+' listos',
    '<p class="guia-regs">Reglas de oro (LEEME-ARTE.txt): PNG con transparencia = recorte exacto al alfa sin borde · sprites del rival PLANOS 512x1024 con los pies al borde inferior · JPG/WebP comprimidos (el Quest lo agradece) · el nombre del fichero ES el contrato, no renames.</p>'
    + filas);
}
function abrirModal(tit, html){
  $('#modal-tit').textContent=tit; $('#modal-cuerpo').innerHTML=html;
  $('#modal').classList.remove('oculta');
}

/* ================= SIMULADOR (maqueta 3D en tiempo real) ================= */
const S=36, RW=6.10*S, RD=7.90*S, RH=2.85*S;
const sim={abierto:false, rx:-14, ry:0, tz:-140, arrastre:null, winDrag:null, winRedim:null};
function hashHue(){
  let h=0; const s=String((DRAFT&&DRAFT.id)||'plantilla');
  for(let i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))>>>0;
  return h%360;
}
function simInit(){
  const m=$('#sim-mundo');
  const muros=[
    ['floor', 'translate3d('+(-RW/2)+'px, 0px, '+(-RD/2)+'px) rotateX(90deg)', RW+'px', RD+'px'],
    ['ceil',  'translate3d('+(-RW/2)+'px, '+(-RH)+'px, '+(-RD/2)+'px) rotateX(90deg)', RW+'px', RD+'px', true],
    ['back',  'translate3d('+(-RW/2)+'px, '+(-RH)+'px, '+(-RD/2)+'px)', RW+'px', RH+'px'],
    ['front', 'translate3d('+(-RW/2)+'px, '+(-RH)+'px, '+(RD/2)+'px) rotateY(180deg)', RW+'px', RH+'px', true],
    ['left',  'translate3d('+(-RW/2)+'px, '+(-RH)+'px, '+(RD/2)+'px) rotateY(90deg)', RD+'px', RH+'px'],
    ['right', 'translate3d('+(RW/2)+'px, '+(-RH)+'px, '+(-RD/2)+'px) rotateY(-90deg)', RD+'px', RH+'px']
  ];
  muros.forEach(w=>{
    const d=document.createElement('div');
    d.className='muro'+(w[4]?' traslucido':''); d.id='m-'+w[0];
    d.style.transform=w[1]; d.style.width=w[2]; d.style.height=w[3];
    d.innerHTML='<span class="etiq">'+w[0]+'</span>';
    m.insertBefore(d, $('#sim-obj'));
  });
  camApply();
}
function camApply(){
  $('#sim-mundo').style.transform='translateZ('+sim.tz+'px) rotateX('+sim.rx+'deg) rotateY('+sim.ry+'deg)';
}
function simAbrir(){
  $('#sim').classList.remove('oculta'); sim.abierto=true; simRestauraPos(); simSync();
}
function simCerrar(){ $('#sim').classList.add('oculta'); sim.abierto=false; }
function simRestauraPos(){
  try{
    const p=JSON.parse(localStorage.getItem(LS_SIM)||'null');
    if(p){ const w=$('#sim'); w.style.left=p.x+'px'; w.style.top=p.y+'px'; w.style.width=p.w+'px'; w.style.height=p.h+'px'; }
  }catch(e){}
}
function simGuardaPos(){
  try{
    const w=$('#sim');
    localStorage.setItem(LS_SIM, JSON.stringify({x:w.offsetLeft, y:w.offsetTop, w:w.offsetWidth, h:w.offsetHeight}));
  }catch(e){}
}
function elV(cls, w, h, cx, cyM, cz, extra){
  /* cyM = altura del BORDE SUPERIOR sobre el suelo, en metros */
  const d=document.createElement('div');
  d.className='sim-el '+cls;
  d.style.width=w+'px'; d.style.height=h+'px';
  d.style.transform='translate3d('+(cx-w/2)+'px, '+(-cyM*S)+'px, '+(cz*S)+'px)';
  if(extra) d.innerHTML=extra;
  return d;
}
function simSync(){
  if(!DRAFT) return;
  const hue=hashHue();
  const obj=$('#sim-obj'); obj.innerHTML='';
  let decoradas=0;

  /* muros según «lo tengo» */
  RES.filter(r=>r.wall && r.wall!=='decor1' && r.wall!=='decor2' && r.wall!=='decor3').forEach(r=>{
    const w=$('#m-'+r.wall); if(!w) return;
    if(TENGO[r.k]){
      decoradas++;
      w.classList.add('vistida');
      const h1=hue, h2=(hue+24)%360, l1=(r.wall==='ceil')?44:(r.wall==='floor'?22:32), l2=l1-10;
      w.style.background='repeating-linear-gradient(115deg, hsl('+h1+',40%,'+l1+'%) 0 14px, hsl('+h1+',45%,'+(l1+4)+'%) 14px 28px), linear-gradient(180deg, hsl('+h2+',50%,'+l1+'%), hsl('+h2+',45%,'+l2+'%))';
    }else{
      w.classList.remove('vistida');
      w.style.background='';
    }
  });

  /* mesa de ping-pong (siempre: es la estancia base) */
  const wT=1.525*S, dT=2.74*S, hT=0.76*S;
  const top=document.createElement('div');
  top.className='sim-el sim-mesa';
  top.style.width=wT+'px'; top.style.height=dT+'px';
  top.style.transform='translate3d('+(-wT/2)+'px, '+(-hT)+'px, '+(-dT/2)+'px) rotateX(90deg)';
  obj.appendChild(top);
  [[-1,-1],[-1,1],[1,-1],[1,1]].forEach(c=>{
    const pata=document.createElement('div');
    pata.className='sim-el sim-ped';
    pata.style.width='3px'; pata.style.height=hT+'px';
    pata.style.transform='translate3d('+(c[0]*(wT/2-3)-1.5)+'px, '+(-hT)+'px, '+(c[1]*(dT/2-3))+'px)';
    obj.appendChild(pata);
  });
  const red=document.createElement('div');
  red.className='sim-el sim-red';
  red.style.width=wT+'px'; red.style.height=0.14*S+'px';
  red.style.transform='translate3d('+(-wT/2)+'px, '+(-hT-0.14*S)+'px, 0px)';
  obj.appendChild(red);
  const p1=elV('sim-pala', 11, 11, -18, 0.86, 0.9, ''); p1.style.transform+=' rotateX(90deg)'; obj.appendChild(p1);
  const p2=elV('sim-pala', 11, 11, 18, 0.86, -0.9, ''); p2.style.transform+=' rotateX(90deg)'; obj.appendChild(p2);

  /* cartel de bienvenida con el título EN VIVO */
  const titulo=(DRAFT.title&&DRAFT.title.es)||'…';
  const cPos=(DRAFT.cartel&&DRAFT.cartel.pos)||[-1.05,1.62,-3.6];
  const cw=(DRAFT.cartel&&DRAFT.cartel.w)||2.3, ch=(DRAFT.cartel&&DRAFT.cartel.h)||1.15;
  obj.appendChild(elV('sim-cartel', cw*S, ch*S, cPos[0]*S, cPos[1]+ch/2, -RD/(2*S)+0.06, esc(titulo)));

  /* póster de presentación (paso 5) */
  if(TENGO.present){
    obj.appendChild(elV('sim-poster', 0.55*S, 0.8*S, 1.55*S, 1.15, -RD/(2*S)+0.06, 'present'));
  }

  /* mapa del camino (paso 9) */
  const modoMapa=(DRAFT.mapa&&DRAFT.mapa.modo)||'canvas';
  if(modoMapa==='arte' && TENGO.mapa){
    obj.appendChild(elV('sim-poster', 0.9*S, 0.5*S, -0.05*S, 1.35, -RD/(2*S)+0.06, 'mapa.png'));
  }else{
    const nodos=(DRAFT.mapa&&DRAFT.mapa.nodos)||[];
    obj.appendChild(elV('sim-poster', 0.9*S, 0.5*S, -0.05*S, 1.35, -RD/(2*S)+0.06, 'mapa canvas · '+nodos.length+' nodos'));
  }

  /* rival (paso 2) */
  const rv=DRAFT.rivalVisual||{};
  const alto=rv.alto||2.15, pos=rv.pos||[1.26,0,-3.3];
  if(TENGO.rival){
    decoradas++;
    const est=(DRAFT.rival&&DRAFT.rival.states)||[];
    const nombre=((DRAFT.rival&&DRAFT.rival.name)||'RIVAL');
    obj.appendChild(elV('sim-rival', Math.max(alto*0.5*S, 46), alto*S, pos[0]*S, alto, pos[2], esc(nombre)+' · '+est.length+' estados'));
    /* chips de superpoderes declarados (paso 6) sobre la cabeza del rival */
    const pws=DRAFT.powers||[];
    pws.forEach((p,i)=>{
      const c=document.createElement('div');
      const k=iconKey(p.icon);
      c.className='sim-el sim-chip-pow'+((k&&TENGO[k])?' listo':'');
      c.style.transform='translate3d('+(pos[0]*S-(pws.length*9)+i*18)+'px, '+(-(alto+0.28)*S)+'px, '+pos[2]*S+'px)';
      c.title=(p.name||p.kind);
      obj.appendChild(c);
    });
  }
  /* nota musical BSO (paso 7) */
  if(TENGO.bso){
    decoradas++;
    const n=elV('sim-nota', 18, 20, -0.7*S, 1.9, -0.4, '♪');
    n.style.transform+=' rotateY(24deg)';
    obj.appendChild(n);
  }
  /* troquel/insignia al coronar (paso 8) */
  if(TENGO.insignia){
    decoradas++;
    const tp=(DRAFT.trophy&&DRAFT.trophy.pos)||[-1.25,0,-0.95];
    obj.appendChild(elV('sim-ped', 12, 0.55*S, tp[0]*S, 0.55, tp[2], ''));
    obj.appendChild(elV('sim-medalla', 20, 20, tp[0]*S, 1.05, tp[2], '★'));
  }
  /* troqueles decor (paso 4) según el editor */
  const ps=(DRAFT.decor&&DRAFT.decor.pieces)||[];
  ps.slice(0,3).forEach((p,i)=>{
    if(!TENGO['decor'+(i+1)]) return;
    decoradas++;
    const h=(p.h||1)*S;
    const d=document.createElement('div');
    d.className='sim-el sim-decor';
    d.style.width=(h*0.62)+'px'; d.style.height=h+'px';
    d.style.transform='translate3d('+(p.x*S-h*0.31)+'px, '+(-h)+'px, '+(p.z*S)+'px)';
    const hsl='hsl('+((hue+70+i*40)%360)+',55%,55%)';
    d.style.background='linear-gradient(180deg,'+hsl+','+hsl.replace('55%','30%')+')';
    d.style.border='2px solid rgba(0,0,0,.35)';
    d.innerHTML='decor'+(i+1);
    obj.appendChild(d);
  });
  /* pantalla del intro (paso 10) */
  if(TENGO.intro){
    decoradas++;
    obj.appendChild(elV('sim-pantalla', 0.8*S, 0.5*S, 2.0*S, 1.5, -RD/(2*S)+0.06, '▶ intro'));
  }
  /* pistola sobre la mesa (paso 10) */
  if(TENGO.pistol && DRAFT.playerGun && DRAFT.playerGun.activo){
    decoradas++;
    obj.appendChild(elV('sim-pistola', 13, 5, 0.18*S, 0.79, 0.55, ''));
  }
  if(TENGO.rival_est) decoradas++; /* poses declaradas cuentan como decorado */

  const n=RES.filter(r=>TENGO[r.k]).length;
  $('#sim-contador').textContent='decorado '+decoradas+' · recursos '+n+'/'+RES_TOTAL;
}

/* ================= CARGAR PLANTILLAS EMBEBIDAS ================= */
function leerEstado(){ return {draft:DRAFT, tengo:TENGO}; }
try{ window.__leerEstado=leerEstado; window.__ultimoManifest=null; }catch(e){}
function cargarEmbebido(id){
  const m=EMBED[id]; if(!m) return;
  DRAFT=limpia(m);
  renderAsistente(); renderResumen(); cambio();
  abrirModal('Plantilla cargada: '+id, '<p>El manifest de <b>'+esc(id)+'</b> está ahora en el asistente (11 pasos). Ajusta identidad, marca tus recursos con «lo tengo» y mira cómo se decora la maqueta en el <b>Simulador</b>.</p><p style="color:var(--tx2)">Al exportar se genera un manifest.json limpio conforme al contrato (contract 1), listo para public/championships/&lt;tu_id&gt;/.</p>');
}
function empezarDeCero(){
  if(!window.confirm('¿Empezar de cero? Se borra el borrador y las marcas «lo tengo» de este navegador.')) return;
  try{ localStorage.removeItem(LS_DRAFT); localStorage.removeItem(LS_TENGO); }catch(e){}
  DRAFT=limpia(EMBED['_plantilla']); TENGO={};
  renderAsistente(); renderResumen(); simSync();
}

/* ================= EVENTOS ================= */
document.addEventListener('click', e=>{
  const t=e.target;
  /* cajas lo tengo */
  const res=t.closest && t.closest('[data-res]');
  if(res){
    TENGO[res.getAttribute('data-res')]=res.checked;
    res.closest('.caja').classList.toggle('loTengo', res.checked);
    cambio(); return;
  }
  /* chips de estados */
  const st=t.closest && t.closest('[data-state]');
  if(st){
    const s=st.getAttribute('data-state');
    DRAFT.rival=DRAFT.rival||{};
    const cur=(DRAFT.rival.states=DRAFT.rival.states||[]);
    const i=cur.indexOf(s);
    if(i>=0) cur.splice(i,1); else cur.push(s);
    cambio(); return;
  }
  /* borrar filas de editores */
  const dd=t.closest && t.closest('[data-del-decor]');
  if(dd){ DRAFT.decor.pieces.splice(+dd.getAttribute('data-del-decor'),1); renderDecor(); cambio(); return; }
  const dp=t.closest && t.closest('[data-del-power]');
  if(dp){ DRAFT.powers.splice(+dp.getAttribute('data-del-power'),1); renderPowers(); cambio(); return; }
  const ds=t.closest && t.closest('[data-del-snd]');
  if(ds){ delete DRAFT.audio.sounds[ds.getAttribute('data-del-snd')]; renderSounds(); cambio(); return; }
  const dg=t.closest && t.closest('[data-del-stage]');
  if(dg){ DRAFT.stages.splice(+dg.getAttribute('data-del-stage'),1); renderStages(); cambio(); return; }
  /* añadir */
  if(t.id==='btn-add-decor'){ (DRAFT.decor.pieces=DRAFT.decor.pieces||[]).push({file:'assets/decor'+((DRAFT.decor.pieces||[]).length+1)+'.png', h:1, x:0, z:-2.45, sway:0.3}); renderDecor(); cambio(); return; }
  if(t.id==='btn-add-power'){ (DRAFT.powers=DRAFT.powers||[]).push({kind:'confeti', name:'Superpoder', icon:'assets/power_'+(DRAFT.powers||[]).length+'.png', chance:0.35, cooldown:18, warn:2, duration:6}); renderPowers(); cambio(); return; }
  if(t.id==='btn-add-sound'){ (DRAFT.audio.sounds=DRAFT.audio.sounds||{})['efecto']='assets/efecto.mp3'; renderSounds(); cambio(); return; }
  if(t.id==='btn-add-stage'){ (DRAFT.stages=DRAFT.stages||[]).push({id:'etapa'+((DRAFT.stages||[]).length+1), name:'Etapa', kind:'dianas', rules:{objetivo:6, premio:'Premio'}}); renderStages(); cambio(); return; }
  /* botones */
  if(t.id==='btn-nueva' || t.parentElement&&t.parentElement.id==='btn-nueva'){ $('#menu-nueva').classList.toggle('abierto'); return; }
  if(t.id==='btn-simulador'){ sim.abierto? simCerrar() : simAbrir(); return; }
  if(t.id==='sim-cerrar'){ simCerrar(); return; }
  if(t.id==='btn-validar' || t.id==='btn-validar2'){ validar(); return; }
  if(t.id==='btn-exportar' || t.id==='btn-exportar2'){ exportar(); return; }
  if(t.id==='btn-guia' || t.id==='btn-guia2'){ guia(); return; }
  if(t.id==='btn-cero'){ empezarDeCero(); return; }
  if(t.id==='btn-subir-manifest'){ $('#input-manifest').click(); return; }
  if(t.id==='modal-cerrar'){ $('#modal').classList.add('oculta'); return; }
  if(t.id==='modal'){ $('#modal').classList.add('oculta'); return; }
  /* menú embebido */
  const car=t.closest && t.closest('[data-cargar]');
  if(car){ $('#menu-nueva').classList.remove('abierto'); cargarEmbebido(car.getAttribute('data-cargar')); return; }
  /* vistas de cámara */
  const v=t.closest && t.closest('[data-vista]');
  if(v){
    $$('#sim-vistas [data-vista]').forEach(b=>b.classList.remove('on')); v.classList.add('on');
    const vista=v.getAttribute('data-vista');
    if(vista==='jugador'){ sim.rx=-14; sim.ry=0; sim.tz=-140; }
    if(vista==='cenital'){ sim.rx=-62; sim.ry=0; sim.tz=-150; }
    if(vista==='esquina'){ sim.rx=-16; sim.ry=-32; sim.tz=-140; }
    camApply(); return;
  }
  /* cerrar menú si se pulsa fuera */
  if(!t.closest || !t.closest('.menu-wrap')){ const mn=$('#menu-nueva'); if(mn) mn.classList.remove('abierto'); }
});

/* campos con data-via */
document.addEventListener('input', e=>{
  const t=e.target;
  if(t.matches && t.matches('[data-via]')){
    set(DRAFT, t.getAttribute('data-via'), t.value);
    cambio(); return;
  }
  if(t.matches && t.matches('[data-df]')){
    const fila=t.closest('[data-di]'), i=+fila.getAttribute('data-di'), f=t.getAttribute('data-df');
    DRAFT.decor.pieces[i][f]=(f==='file')? t.value : num(t.value);
    cambio(); return;
  }
  if(t.matches && t.matches('[data-pf]')){
    const fila=t.closest('[data-pi]'), i=+fila.getAttribute('data-pi'), f=t.getAttribute('data-pf');
    const v=t.value;
    DRAFT.powers[i][f]=(f==='kind'||f==='name'||f==='icon')? v : num(v);
    cambio(); return;
  }
  if(t.matches && t.matches('[data-sf]')){
    const fila=t.closest('[data-si]'), i=+fila.getAttribute('data-si'), f=t.getAttribute('data-sf');
    if(f==='name') DRAFT.stages[i].name=t.value;
    if(f==='kind') DRAFT.stages[i].kind=t.value;
    if(f==='objetivo'){ DRAFT.stages[i].rules=DRAFT.stages[i].rules||{}; DRAFT.stages[i].rules.objetivo=num(t.value); }
    if(f==='premio'){ DRAFT.stages[i].rules=DRAFT.stages[i].rules||{}; DRAFT.stages[i].rules.premio=t.value; }
    cambio(); return;
  }
  if(t.matches && t.matches('[data-snd-k]')){
    /* la consolidación del renombrado ocurre en 'change' (al salir del campo) */
    return;
  }
  if(t.matches && t.matches('[data-snd-v]')){
    const fila=t.closest('[data-snd]'), k=$('[data-snd-k]',fila).value;
    DRAFT.audio.sounds=DRAFT.audio.sounds||{}; DRAFT.audio.sounds[k]=t.value;
    cambio(); return;
  }
  if(t.id==='gun-activo'){
    DRAFT.playerGun=DRAFT.playerGun||{}; DRAFT.playerGun.activo=t.checked;
    cambio(); return;
  }
});
document.addEventListener('change', e=>{
  const t=e.target;
  if(t.matches && t.matches('[data-via]') && t.tagName==='SELECT'){ set(DRAFT, t.getAttribute('data-via'), t.value); cambio(); return; }
  if(t.matches && t.matches('[data-snd-k]')){
    const fila=t.closest('[data-snd]'), nueva=t.value.trim(), vieja=fila.getAttribute('data-old-k');
    if(nueva && vieja && nueva!==vieja){
      const s=DRAFT.audio.sounds=DRAFT.audio.sounds||{};
      const v=s[vieja]; delete s[vieja]; s[nueva]=v||'assets/'+nueva+'.mp3';
      fila.setAttribute('data-old-k', nueva);
      renderSounds(); cambio();
    }
    return;
  }
  if(t.id==='input-manifest' && t.files && t.files[0]){
    const fr=new FileReader();
    fr.onload=()=>{
      try{
        const m=JSON.parse(fr.result);
        if(!m || !m.id || !m.contract) throw new Error('no parece un manifest de campeonato');
        DRAFT=limpia(m); renderAsistente(); renderResumen(); cambio();
        abrirModal('manifest.json cargado', '<p>Manifest de <b>'+esc(m.id)+'</b> cargado desde tu disco (sin conexión). Continúa en el asistente.</p>');
      }catch(err){ alert('No se pudo cargar: '+err.message); }
    };
    fr.readAsText(t.files[0]); t.value='';
  }
});

/* ================= ARRASTRE DE VENTANA + REDIMENSIÓN + ÓRBITA ================= */
(function(){
  const sim=$('#sim');
  $('#sim-cab').addEventListener('pointerdown', e=>{
    if(e.target.id==='sim-cerrar') return;
    sim.winDrag={dx:e.clientX-sim.offsetLeft, dy:e.clientY-sim.offsetTop};
    $('#sim-cab').setPointerCapture(e.pointerId);
  });
  $('#sim-cab').addEventListener('pointermove', e=>{
    if(!sim.winDrag) return;
    sim.style.left=Math.max(0, Math.min(window.innerWidth-120, e.clientX-sim.winDrag.dx))+'px';
    sim.style.top =Math.max(0, Math.min(window.innerHeight-60, e.clientY-sim.winDrag.dy))+'px';
  });
  $('#sim-cab').addEventListener('pointerup', ()=>{ sim.winDrag=null; simGuardaPos(); });
  const rd=$('#sim-redim');
  rd.addEventListener('pointerdown', e=>{
    sim.winRedim={x:e.clientX, y:e.clientY, w:sim.offsetWidth, h:sim.offsetHeight};
    rd.setPointerCapture(e.pointerId); e.preventDefault();
  });
  rd.addEventListener('pointermove', e=>{
    if(!sim.winRedim) return;
    sim.style.width =Math.max(380, sim.winRedim.w+e.clientX-sim.winRedim.x)+'px';
    sim.style.height=Math.max(300, sim.winRedim.h+e.clientY-sim.winRedim.y)+'px';
  });
  rd.addEventListener('pointerup', ()=>{ sim.winRedim=null; simGuardaPos(); });

  const esc2=$('#sim-escena');
  esc2.addEventListener('pointerdown', e=>{
    sim.arrastre={x:e.clientX, y:e.clientY, rx:sim.rx, ry:sim.ry};
    esc2.setPointerCapture(e.pointerId);
  });
  esc2.addEventListener('pointermove', e=>{
    if(!sim.arrastre) return;
    sim.ry=sim.arrastre.ry+(e.clientX-sim.arrastre.x)*0.35;
    sim.rx=Math.max(-75, Math.min(8, sim.arrastre.rx-(e.clientY-sim.arrastre.y)*0.3));
    camApply();
  });
  esc2.addEventListener('pointerup', ()=>{ sim.arrastre=null; });
  esc2.addEventListener('wheel', e=>{
    e.preventDefault();
    sim.tz=Math.max(-260, Math.min(-60, sim.tz-e.deltaY*0.25));
    camApply();
  }, {passive:false});
})();

/* ================= ARRANQUE ================= */
function init(){
  cargaLS();
  if(!DRAFT) DRAFT=limpia(EMBED['_plantilla']);
  $('#menu-lista').innerHTML=Object.keys(EMBED).map(id=>
    '<button type="button" data-cargar="'+esc(id)+'">'+esc((EMBED[id].title&&EMBED[id].title.es)||id)+' <span style="color:var(--tx2);font-size:12px">('+esc(id)+')</span></button>').join('');
  renderPasosNav(); renderAsistente(); renderResumen();
  /* restaurar marcas lo tengo */
  $$('[data-res]').forEach(inp=>{
    const on=!!TENGO[inp.getAttribute('data-res')];
    inp.checked=on; inp.closest('.caja').classList.toggle('loTengo', on);
  });
  simInit();
}
document.addEventListener('DOMContentLoaded', init);
</script>
</body>
</html>
"""
