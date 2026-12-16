/* Rueda México: cuentas de organizador, publicar carrera, panel y administración (Supabase). */
{
const RM=window.RM, CFG=window.RM_CFG||{};
const {esc,has,score,toast}=RM;
const $=s=>document.querySelector(s);
const ok=!!(CFG.url&&CFG.key&&window.supabase);
const sb=ok?window.supabase.createClient(CFG.url,CFG.key,{auth:{flowType:'pkce',persistSession:true,detectSessionInUrl:true}}):null;
let user=null, perfil=null;

const ESTADOS=['Aguascalientes','Baja California','Baja California Sur','Campeche','Chiapas','Chihuahua','Ciudad de México','Coahuila','Colima','Durango','Estado de México','Guanajuato','Guerrero','Hidalgo','Jalisco','Michoacán','Morelos','Nayarit','Nuevo León','Oaxaca','Puebla','Querétaro','Quintana Roo','San Luis Potosí','Sinaloa','Sonora','Tabasco','Tamaulipas','Tlaxcala','Veracruz','Yucatán','Zacatecas'];
const DISC=['Ruta','MTB','Gravel','Pista','BMX','Recreativa'];
const REV={borrador:['Borrador','gris'],en_revision:['En revisión','amarillo'],publicada:['Publicada','verde'],rechazada:['Necesita cambios','rojo']};
const revTag=r=>`<span class="rev ${REV[r]?.[1]||''}">${REV[r]?.[0]||esc(r)}</span>`;
const box=(id,html)=>{const v=$('#v-'+id);v.innerHTML=`<div class="band"><div class="wrap">${html}</div></div>`;return v};
const pronto=id=>box(id,'<h2>Muy pronto</h2><p>Estamos terminando el acceso para organizadores. Mientras tanto, mándanos tu convocatoria por Facebook o Instagram.</p><p><a class="btn p" href="#organizadores">Cómo publicar</a></p>');

function navUpdate(){
  const a=$('#nav-org');if(!a)return;
  a.textContent=user?'Mi cuenta':'Entrar';a.href=user?'#cuenta':'#entrar';a.dataset.v=user?'cuenta':'entrar';
  const pn=$('#nav-panel');if(pn)pn.hidden=!(user&&perfil);
  const ad=$('#nav-admin');if(ad)ad.hidden=!(perfil&&perfil.es_admin);
}
async function loadPerfil(){
  if(!user){perfil=null;return}
  const {data}=await sb.from('perfiles').select('*').eq('id',user.id).maybeSingle();perfil=data||null;
}

/* ---------- Entrar / crear cuenta ---------- */
const siguiente=()=>{const n=sessionStorage.getItem('rm-next');sessionStorage.removeItem('rm-next');return n||(perfil?'panel':'cuenta')};
function vEntrar(arg){
  if(!ok)return pronto('entrar');
  if(arg==='org')sessionStorage.setItem('rm-next','panel');
  if(user){location.hash=siguiente();return}
  const v=box('entrar',`<div class="auth">
    <h2>${arg==='org'?'Cuenta de organizador':'Entra a Rueda México'}</h2>
    <p class="mute">${arg==='org'?'Publica tu carrera gratis, recibe inscripciones, entrega números y sube resultados.':'Una sola cuenta para ti y tu familia: te inscribes con un clic y guardas tus pases. Si organizas carreras, es la misma cuenta.'}</p>
    <div class="tabs" role="tablist"><button type="button" class="tab on" data-m="in">Entrar</button><button type="button" class="tab" data-m="up">Crear cuenta</button></div>
    <form id="fauth" class="form1">
      <label class="field">Correo<input type="email" id="a-mail" autocomplete="email" required></label>
      <label class="field">Contraseña<input type="password" id="a-pass" autocomplete="current-password" minlength="8" required></label>
      <p class="mute small" id="a-hint" hidden>Mínimo 8 caracteres. Guárdala bien.</p>
      <button class="btn p" id="a-go">Entrar</button>
      <p class="err" id="a-err" role="alert"></p>
      <button type="button" class="linkb" id="a-olvide">Olvidé mi contraseña</button>
    </form></div>`);
  let mode='in';
  v.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{mode=b.dataset.m;v.querySelectorAll('.tab').forEach(x=>x.classList.toggle('on',x===b));$('#a-go').textContent=mode==='in'?'Entrar':'Crear cuenta';$('#a-hint').hidden=mode==='in';$('#a-pass').autocomplete=mode==='in'?'current-password':'new-password';$('#a-err').textContent=''});
  $('#fauth').onsubmit=async e=>{e.preventDefault();const email=$('#a-mail').value.trim(),password=$('#a-pass').value;$('#a-err').textContent='';$('#a-go').disabled=true;
    const r=mode==='in'?await sb.auth.signInWithPassword({email,password}):await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin+'/#'+(sessionStorage.getItem('rm-next')||'cuenta')}});
    $('#a-go').disabled=false;
    if(r.error){$('#a-err').textContent=traduce(r.error.message);return}
    if(r.data.session)user=r.data.session.user;
    if(mode==='up'&&!r.data.session){$('#a-err').textContent='Te mandamos un correo para confirmar tu cuenta. Ábrelo y después entra aquí.';return}
    await loadPerfil();navUpdate();location.hash=siguiente()};
  $('#a-olvide').onclick=async()=>{const email=$('#a-mail').value.trim();if(!email){$('#a-err').textContent='Escribe tu correo arriba y vuelve a dar clic.';return}
    const r=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+'/#nueva-clave'});$('#a-err').textContent=r.error?traduce(r.error.message):'Si el correo tiene cuenta, te llegará un enlace para cambiar la contraseña.'};
}
const traduce=m=>/Invalid login/i.test(m)?'Correo o contraseña incorrectos.':/already registered/i.test(m)?'Ese correo ya tiene cuenta. Usa "Entrar".':/Password should/i.test(m)?'La contraseña debe tener al menos 8 caracteres.':/rate limit/i.test(m)?'Demasiados intentos. Espera unos minutos.':m;

function vNuevaClave(){
  if(!ok)return pronto('nueva-clave');
  box('nueva-clave',`<div class="auth"><h2>Nueva contraseña</h2><form id="fnc" class="form1"><label class="field">Nueva contraseña<input type="password" id="nc" minlength="8" autocomplete="new-password" required></label><button class="btn p">Guardar</button><p class="err" id="nc-err" role="alert"></p></form></div>`);
  $('#fnc').onsubmit=async e=>{e.preventDefault();const r=await sb.auth.updateUser({password:$('#nc').value});if(r.error){$('#nc-err').textContent=traduce(r.error.message);return}toast('Contraseña actualizada');location.hash='panel'};
}

/* ---------- Perfil y panel ---------- */
const PF=[['nombre','Tu nombre','text',1],['organizacion','Club, comité o empresa que organiza','text',1],['tipo','Tipo de organizador','sel:Club,Comité organizador,Tienda de bicis,Promotor,Asociación o liga,Federación,Ayuntamiento,Otro',1],['whatsapp','WhatsApp (10 dígitos)','tel',1],['facebook','Página de Facebook del club o evento (enlace)','url',1],['instagram','Instagram (opcional)','text',0],['ciudad','Ciudad','text',1],['estado','Estado','sel:'+ESTADOS.join(','),1]];
const inp=(id,lab,type,req,val)=>{val=val??'';if(type.startsWith('sel:'))return `<label class="field">${lab}<select id="${id}" ${req?'required':''}><option value="">Elige…</option>${type.slice(4).split(',').map(o=>`<option ${o===val?'selected':''}>${esc(o)}</option>`).join('')}</select></label>`;
  if(type==='area')return `<label class="field">${lab}<textarea id="${id}" rows="4" ${req?'required':''}>${esc(val)}</textarea></label>`;
  if(type.startsWith('file:'))return `<div class="field"><label for="${id}">${lab}</label><div class="upl"><label class="btn s sm upb">Subir archivo<input type="file" accept="${type.slice(5)}" data-for="${id}" hidden></label><span class="mute small">o pega un enlace:</span></div><input id="${id}" type="url" value="${esc(val)}" placeholder="https://"><span class="mute small" data-st="${id}"></span></div>`;
  return `<label class="field">${lab}<input id="${id}" type="${type}" value="${esc(val)}" ${req?'required':''} ${type==='url'?'placeholder="https://"':''}></label>`};
async function subir(file){
  if(file.size>15*1024*1024)throw new Error('El archivo pesa más de 15 MB.');
  const nom=file.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w.\-]+/g,'_').slice(-60);
  const path=`${user.id}/${Date.now()}-${nom}`;
  const r=await sb.storage.from('archivos').upload(path,file,{contentType:file.type||(/\.gpx$/i.test(file.name)?'application/gpx+xml':/\.kml$/i.test(file.name)?'application/vnd.google-earth.kml+xml':'application/octet-stream'),upsert:false});
  if(r.error)throw r.error;
  return sb.storage.from('archivos').getPublicUrl(path).data.publicUrl;
}
function enlazarSubidas(root){root.querySelectorAll('input[type=file][data-for]').forEach(f=>f.onchange=async()=>{const file=f.files[0];if(!file)return;const st=root.querySelector(`[data-st="${f.dataset.for}"]`);st.textContent='Subiendo '+file.name+'…';
  try{const u=await subir(file);const t=root.querySelector('#'+f.dataset.for);t.value=u;t.dispatchEvent(new Event('input',{bubbles:true}));st.innerHTML=(/^image\//.test(file.type)?`<img src="${esc(u)}" alt="" style="display:block;max-width:160px;max-height:160px;border-radius:8px;margin:6px 0">`:'')+'✓ Subido: '+esc(file.name)}catch(e){st.textContent='No se pudo subir: '+(e.message||e)}})}

function perfilForm(cont,after){
  const p=perfil||{};
  cont.innerHTML=`<form id="fperfil" class="form1 grid2">${PF.map(([k,l,t,r])=>inp('p-'+k,l,t,r,p[k])).join('')}<div class="full"><button class="btn p">Guardar mis datos</button> <span class="err" id="p-err" role="alert"></span></div></form>`;
  $('#fperfil').onsubmit=async e=>{e.preventDefault();const row={id:user.id};for(const [k] of PF)row[k]=$('#p-'+k).value.trim()||null;
    if(row.whatsapp&&row.whatsapp.replace(/\D/g,'').length!==10){$('#p-err').textContent='El WhatsApp debe tener 10 dígitos.';return}
    if(row.facebook&&!/^https?:\/\//.test(row.facebook))row.facebook='https://'+row.facebook;
    const r=await sb.from('perfiles').upsert(row).select().single();if(r.error){$('#p-err').textContent=r.error.message;return}perfil=r.data;toast('Datos guardados');after&&after()};
}

async function vPanel(){
  if(!ok)return pronto('panel');
  if(!user){location.hash='entrar-org';return}
  await loadPerfil();navUpdate();
  if(!perfil){const v=box('panel',`<h2>Bienvenido a Rueda México</h2><p class="mute">Primero cuéntanos quién organiza. Con estos datos comprobamos que el evento es real antes de publicarlo.</p><div id="pf"></div>`);perfilForm(v.querySelector('#pf'),vPanel);return}
  const {data:cs}=await sb.from('carreras').select('id,carrera,fecha,revision,nota_admin,datos,verificado,actualizado').eq('owner',user.id).order('fecha');
  const v=box('panel',`<div class="head"><div><h2>Hola, ${esc(perfil.nombre||'organizador')}</h2><p class="mute">${esc(perfil.organizacion||'')} · ${esc(user.email)}</p></div><div class="acts" style="margin:0"><a class="btn p" href="#publicar">Publicar una carrera</a><button class="btn s" id="salir" type="button">Salir</button></div></div>
    ${perfil.demo?'<div class="note" style="margin:10px 0"><b>Cuenta de prueba.</b> Tus carreras no salen en el calendario de Rueda México: solo las ve quien tenga el enlace. Prueba todo con confianza: inscripciones, cobro, entrega de números, resultados y ranking de tu serial. Las carreras marcadas "ejemplo" son de muestra.</div>':''}
    <div class="verif ${perfil.verificado?'si':''}">${perfil.verificado?'<b>Organizador verificado.</b> Tus carreras salen con el sello y los cambios que hagas se publican al momento.':`<b>Verificación pendiente.</b> Para confirmar que tu evento es real te escribiremos desde la página de Facebook de Rueda México a <a href="${esc(perfil.facebook||'#')}" target="_blank" rel="noopener">tu página</a>, o por WhatsApp al ${esc(perfil.whatsapp||'')}. Contesta el mensaje y te verificamos. Mientras, tus carreras se revisan antes de publicarse.`}</div>
    <h3 style="margin:24px 0 10px">Mis carreras</h3>
    <div class="races">${(cs||[]).length?cs.map(c=>{const r={...c.datos,Fecha:c.fecha,Carrera:c.carrera};return `<div class="race mine"><div class="date"><b>${RM.pd(c.fecha).getDate()}</b><span>${RM.MES[RM.pd(c.fecha).getMonth()].slice(0,3)}</span></div><div><h3>${esc(c.carrera)}</h3><div class="meta">${revTag(c.revision)}<span>Ficha ${score(r)} de 8</span>${c.nota_admin&&c.revision==='rechazada'?`<span class="err">Nota: ${esc(c.nota_admin)}</span>`:''}</div></div><div class="acts" style="margin:0"><a class="btn p sm" href="#evento-${c.id}">Inscritos y resultados</a><a class="btn s sm" href="#publicar-${c.id}">Editar</a><a class="btn s sm" href="#carrera-O${c.id}">Ver ficha</a></div></div>`}).join(''):'<p class="empty">Aún no publicas carreras. Empieza con "Publicar una carrera".</p>'}</div>
    <details style="margin-top:28px"><summary><b>Mis datos de organizador</b></summary><div id="pf" style="margin-top:12px"></div></details>`);
  perfilForm(v.querySelector('#pf'),vPanel);
  $('#salir').onclick=async()=>{await sb.auth.signOut();location.hash='inicio'};
  navUpdate();
}

/* ---------- Publicar / editar carrera ---------- */
const SECS=[
 ['1. Lo básico',[['Carrera','Nombre de la carrera','text',1],['Fecha','Fecha','date',1],['Disciplina','Disciplina','sel:'+DISC.join(','),1],['Estado','Estado','sel:'+ESTADOS.join(','),1],['Ciudad','Ciudad o municipio','text',1],['Serial','¿Es fecha de un serial? Nombre del serial (opcional)','text',0]]],
 ['2. Salida y horarios',[['Hora salida','Hora de salida','time',0],['Salida y meta','Lugar de salida y meta','text',0],['Ubicación salida','Enlace de Google Maps de la salida (opcional)','url',0],['Horarios del día','Horarios del día, uno por línea ("07:00 Entrega de números")','area',0]]],
 ['3. Números y kit',[['Entrega de kit','Dónde y cuándo se entregan los números, uno por línea ("Sábado 12 dic: 12:00 a 17:00 en …")','area',0],['Kit incluye','¿Qué incluye el kit?','text',0]]],
 ['4. Ruta',[['Distancias','Distancias ("32 y 57 km")','text',0],['Desnivel','Desnivel positivo ("1,200 m")','text',0],['Ruta y abastecimientos','Descripción de la ruta y abastecimientos','area',0],['Ruta GPX','Ruta: archivo GPX o mapa, o enlace de Strava, RideWithGPS o Wikiloc','file:.gpx,.kml,.kmz,.pdf,image/*',0]]],
 ['5. Categorías y premiación',[['Categorías','Categorías, separadas por coma','area',0],['Premiación','Premiación. Para tabla por lugar, una línea por categoría: "Élite: 5000, 3000, 2000"','area',0]]],
 ['6. Costo e inscripción',[['Costo','Costo de inscripción (número)','number',0],['Precios','Precios por fase o kit, uno por línea ("Preventa: $400")','area',0],['Costo día de carrera','Costo el día de la carrera (número)','number',0],['Inscripción','Enlace para inscribirse o cómo inscribirse','text',0]]],
 ['7. Convocatoria y contacto',[['Convocatoria / flyer','Convocatoria completa (PDF o imagen)','file:application/pdf,image/*',0],['Flyer','Imagen de tu carrera o flyer (sale en el calendario y en tu ficha)','file:image/*',0],['Reglas','Reglas importantes, una por línea','area',0],['Contacto público','Contacto para dudas (WhatsApp o teléfono)','text',0],['Redes del organizador','Facebook o Instagram del evento (enlace)','url',0]]]];

const MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function leerTexto(t){
  const o={};if(!t||!t.trim())return o;
  const n=t.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const l1=t.split('\n').map(x=>x.replace(/[*_~]/g,'').trim()).find(x=>x.length>3&&x.length<90&&!/^\W+$/.test(x));
  if(l1)o.Carrera=l1.replace(/^[^\wÁÉÍÓÚÑáéíóúñ¡¿]+/,'').replace(/[^\wÁÉÍÓÚÑáéíóúñ!?)]+$/,'').trim();
  let m=new RegExp('(\\d{1,2})\\s*(?:de\\s*)?('+MESES.join('|')+')(?:\\s*(?:de|del)?\\s*(20\\d\\d))?','i').exec(n);
  if(m){const mi=MESES.indexOf(m[2].toLowerCase());const hoy=new Date();let y=m[3]?+m[3]:hoy.getFullYear();if(!m[3]&&new Date(y,mi,+m[1])<new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate()))y++;o.Fecha=`${y}-${String(mi+1).padStart(2,'0')}-${String(+m[1]).padStart(2,'0')}`}
  m=/(?:salida|arranque|banderazo|disparo|inicio)[^\d\n]{0,25}(\d{1,2})[:.](\d{2})/i.exec(n)||/\b(\d{1,2})[:.](\d{2})\s*(?:hrs?|h\b|am)/i.exec(n);
  if(m)o['Hora salida']=String(+m[1]).padStart(2,'0')+':'+m[2];
  m=/(?:inscripcion|costo|cuota|precio|preventa)[^$\d\n]{0,30}\$\s?(\d{2,4}(?:,\d{3})?)/i.exec(n)||/\$\s?(\d{2,4})(?![\d,])/.exec(n);
  if(m)o.Costo=m[1].replace(/,/g,'');
  const kms=[...new Set([...n.matchAll(/(\d{1,3}(?:[.,]\d)?)\s?(?:km|kms|kilometros)\b/gi)].map(x=>x[1].replace(',','.')))];
  if(kms.length)o.Distancias=(kms.length>1?kms.slice(0,-1).join(', ')+' y '+kms.at(-1):kms[0])+' km';
  m=/desnivel[^\d\n]{0,20}([\d.,]{3,6})\s?m/i.exec(n)||/([\d.,]{3,6})\s?m(?:ts|etros)?\s*(?:de\s*)?(?:desnivel|d\+|\+)/i.exec(n);
  if(m)o.Desnivel=m[1]+' m';
  if(/\bgravel\b/i.test(n))o.Disciplina='Gravel';else if(/\b(mtb|montana|xc[om]?|enduro|downhill|maraton mtb)\b/i.test(n))o.Disciplina='MTB';else if(/\bpista\b|velodromo/i.test(n))o.Disciplina='Pista';else if(/\bbmx\b/i.test(n))o.Disciplina='BMX';else if(/\bruta\b|criterium|contrarreloj/i.test(n))o.Disciplina='Ruta';
  m=/categor[ií]as?\s*:?\s*([^\n]{4,200})/i.exec(t);if(m)o['Categorías']=m[1].replace(/[*_]/g,'').trim();
  m=/cupo[^\d\n]{0,20}(\d{2,4})/i.exec(n);if(m)o.Reglas='Cupo limitado a '+m[1]+' participantes';
  m=/(?:kit|incluye)\s*:?\s*([^\n]{4,160})/i.exec(t);if(m)o['Kit incluye']=m[1].replace(/[*_]/g,'').trim();
  m=/(?:premiaci[oó]n|premios|bolsa)[^:\n]{0,15}:\s*([^\n]{4,200})/i.exec(t);if(m)o['Premiación']=m[1].replace(/[*_]/g,'').trim();
  m=/(?:salida y meta|salida|sede|lugar)\s*(?:en|:)\s*([^\n,]{4,90})/i.exec(t)||/(?:salida|sede)[^\n]*?\ben\s+((?:la|el|los|las|explanada|plaza|parque|unidad)\s[^\n,.]{3,80})/i.exec(t);if(m&&!/^\d/.test(m[1]))o['Salida y meta']=m[1].replace(/[*_]/g,'').trim();
  return o;
}
async function vPublicar(id){
  if(!ok)return pronto('publicar');
  if(!user){location.hash='entrar-org';return}
  if(!perfil)await loadPerfil();
  if(!perfil){location.hash='panel';return}
  let row=null;
  if(id){const r=await sb.from('carreras').select('*').eq('id',id).maybeSingle();row=r.data;if(!row){box('publicar','<h2>No encontramos esa carrera</h2><p><a href="#panel">Volver a mi panel</a></p>');return}}
  const d=row?{...row.datos,Fecha:row.fecha,Carrera:row.carrera}:{Organizador:perfil.organizacion,'Contacto público':perfil.whatsapp?'WhatsApp '+perfil.whatsapp:'','Redes del organizador':perfil.facebook||'',Estado:perfil.estado,Ciudad:perfil.ciudad};
  const v=box('publicar',`<a class="back2" href="#panel">← Mi panel</a><h2>${row?'Editar carrera':'Publicar una carrera'}</h2>
    <p class="mute">Entre más secciones llenes, mejor se ve tu ficha. Solo lo marcado con * es obligatorio. ${row?revTag(row.revision):''}</p>
    <div class="meter2"><div class="bar"><i id="mbar"></i></div><span id="mtxt"></span></div>
    <div class="atajo" ${window.RM_CFG&&RM_CFG.autollenado?"":"hidden"}><h3>Atajo: sube tu convocatoria y llenamos lo que se pueda</h3>
      <p class="mute small">Sube el flyer o la convocatoria y pega el mensaje con el que la anuncias en WhatsApp o Facebook. Después revisa y completa lo que falte.</p>
      <div class="grid2"><div class="field"><span>Flyer o convocatoria (imagen o PDF)</span><label class="btn s sm upb">Elegir archivo<input type="file" id="at-file" accept="image/*,application/pdf" hidden></label><span class="mute small" id="at-st"></span></div>
      <label class="field">Mensaje de WhatsApp o Facebook (opcional)<textarea id="at-txt" rows="4" placeholder="Pega aquí el texto de tu publicación"></textarea></label></div>
      <button type="button" class="btn p sm" id="at-go">Llenar con estos datos</button>
      <div id="at-res"></div></div>
    <form id="fcar" class="form1">${SECS.map(([t,fs])=>`<fieldset><legend>${t}</legend><div class="grid2">${fs.map(([k,l,ty,rq])=>`<div class="${ty==='area'?'full':''}">${inp('c-'+k.replace(/\W/g,'_'),l+(rq?' *':''),ty,rq,d[k])}</div>`).join('')}</div></fieldset>`).join('')}
      <div class="sticky-acts"><button class="btn s" type="button" id="c-borr">Guardar borrador</button><button class="btn p" id="c-env">${row&&row.revision==='publicada'?'Guardar cambios':'Enviar a revisión'}</button><span class="err" id="c-err" role="alert"></span></div>
    </form>`);
  const all=SECS.flatMap(s=>s[1]);
  const read=()=>{const o={};for(const [k,,ty] of all){let x=$('#c-'+k.replace(/\W/g,'_')).value.trim();if(ty==='number')x=x===''?null:Number(x);o[k]=x===''?null:x}return o};
  const meter=()=>{const s=score(read());$('#mbar').style.width=Math.round(s/8*100)+'%';$('#mtxt').textContent=`Tu ficha tiene ${s} de 8 secciones`};
  $('#fcar').addEventListener('input',e=>{e.target.classList&&e.target.classList.remove('auto');meter()});meter();
  enlazarSubidas(v);
  let atFile=null;
  $('#at-file').onchange=async()=>{const f=$('#at-file').files[0];if(!f)return;$('#at-st').textContent='Subiendo '+f.name+'…';
    try{const u=await subir(f);atFile={u,type:f.type,file:f};$('#at-st').innerHTML=(/^image\//.test(f.type)?`<img src="${esc(u)}" alt="" style="display:block;max-width:160px;max-height:160px;border-radius:8px;margin:6px 0">`:'')+'✓ '+esc(f.name);
      const set=(k,val)=>{const el=$('#c-'+k.replace(/\W/g,'_'));if(el&&!el.value){el.value=val;el.classList.add('auto')}};
      if(/^image\//.test(f.type))set('Flyer',u);set('Convocatoria / flyer',u);meter()}catch(e){$('#at-st').textContent='No se pudo subir: '+(e.message||e)}};
  $('#at-go').onclick=async()=>{
    const res=$('#at-res');const txt=$('#at-txt').value;
    if(!txt.trim()&&!atFile){res.innerHTML='<p class="err">Sube un archivo o pega el texto de tu publicación.</p>';return}
    let datos={};
    if(atFile&&window.RM_LEER){res.innerHTML='<p class="mute">Leyendo tu convocatoria… puede tardar unos segundos.</p>';try{datos=await window.RM_LEER(atFile.file,txt)||{}}catch(e){datos={}}}
    const t=leerTexto(txt);for(const k in t)if(!datos[k])datos[k]=t[k];
    const puestos=[];
    for(const [k,val] of Object.entries(datos)){const el=$('#c-'+k.replace(/\W/g,'_'));if(!el||val==null||val==='')continue;if(el.value)continue;
      if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===val))continue;el.value=val;el.classList.add('auto');puestos.push(k)}
    meter();
    res.innerHTML=puestos.length?`<p class="okbox"><b>Esto leímos y ya lo pusimos</b> (en amarillo): ${puestos.map(esc).join(', ')}. Revísalo y llena lo demás.</p>`:(atFile&&!txt.trim()?'<p class="mute">Ya guardamos tu archivo en la ficha. Para que se llene solo, pega también el texto de tu publicación.</p>':'<p class="mute">No encontramos datos que llenar en ese texto. Llénalos abajo.</p>');
    const prim=v.querySelector('.auto');prim&&prim.scrollIntoView({behavior:'smooth',block:'center'})};
  const save=async rev=>{const o=read();$('#c-err').textContent='';
    if(!o.Carrera||!o.Fecha){$('#c-err').textContent='Pon al menos el nombre y la fecha.';return}
    const {Carrera,Fecha,...rest}=o;rest.Organizador=perfil.organizacion||null;
    const payload={carrera:Carrera,fecha:Fecha,datos:rest,revision:rev};
    const r=row?await sb.from('carreras').update(payload).eq('id',row.id).select().single():await sb.from('carreras').insert(payload).select().single();
    if(r.error){$('#c-err').textContent=r.error.message;return}
    toast(r.data.revision==='publicada'?'Cambios publicados':rev==='borrador'?'Borrador guardado':'Enviada a revisión. Te avisamos al publicarla.');location.hash='panel'};
  $('#c-borr').onclick=()=>save('borrador');
  $('#fcar').onsubmit=e=>{e.preventDefault();save('en_revision')};
}

/* ---------- Administración (Campeon) ---------- */
async function vAdmin(){
  if(!ok)return pronto('admin');
  if(!user){location.hash='entrar-org';return}
  await loadPerfil();navUpdate();
  if(!perfil?.es_admin){box('admin','<h2>Solo administradores</h2>');return}
  const [{data:ps},{data:cs}]=await Promise.all([sb.from('perfiles').select('*').order('creado',{ascending:false}),sb.from('carreras').select('*').neq('revision','borrador').order('actualizado',{ascending:false})]);
  const pend=(cs||[]).filter(c=>c.revision==='en_revision');
  const pmap=Object.fromEntries((ps||[]).map(p=>[p.id,p]));
  const v=box('admin',`<h2>Administración</h2><div id="adm-demo"></div>
    <h3 class="h3s">Carreras por revisar (${pend.length})</h3>
    <div class="races">${pend.length?pend.map(c=>{const p=pmap[c.owner]||{};return `<div class="race mine"><div class="date"><b>${RM.pd(c.fecha).getDate()}</b><span>${RM.MES[RM.pd(c.fecha).getMonth()].slice(0,3)}</span></div><div><h3>${esc(c.carrera)}</h3><div class="meta"><span>${esc(p.organizacion||'')}</span>${p.verificado?'<span class="ok">verificado</span>':'<span class="err">sin verificar</span>'}<span>Ficha ${score({...c.datos})} de 8</span></div></div><div class="acts" style="margin:0"><a class="btn s sm" href="#carrera-O${c.id}">Ver ficha</a><button class="btn p sm" data-pub="${c.id}">Publicar</button><button class="btn s sm" data-rech="${c.id}">Pedir cambios</button></div></div>`}).join(''):'<p class="empty">No hay carreras pendientes.</p>'}</div>
    <h3 class="h3s">Organizadores (${(ps||[]).length})</h3>
    <div class="scroll"><table class="tbl"><thead><tr><th>Organizador</th><th>Contacto</th><th>Lugar</th><th>Estado</th><th></th></tr></thead><tbody>${(ps||[]).map(p=>`<tr><td><b>${esc(p.organizacion||'—')}</b><br>${esc(p.nombre||'')} · ${esc(p.tipo||'')}</td><td>${p.facebook?`<a href="${esc(p.facebook)}" target="_blank" rel="noopener">Facebook</a><br>`:''}${p.whatsapp?`<a href="https://wa.me/52${esc(String(p.whatsapp).replace(/\D/g,''))}" target="_blank" rel="noopener">WA ${esc(p.whatsapp)}</a>`:''}</td><td>${esc(p.ciudad||'')}, ${esc(p.estado||'')}</td><td>${p.demo?'<b>Demo</b>':p.es_admin?'Admin':p.verificado?'<span class="ok">Verificado</span>':'Pendiente'}</td><td>${p.es_admin?'':`<button class="btn s sm" data-ver="${p.id}" data-val="${p.verificado?0:1}">${p.verificado?'Quitar sello':'Verificar'}</button>`}</td></tr>`).join('')}</tbody></table></div>
    <h3 class="h3s">Publicadas</h3><div class="races">${(cs||[]).filter(c=>c.revision==='publicada').map(c=>`<div class="race mine"><div class="date"><b>${RM.pd(c.fecha).getDate()}</b><span>${RM.MES[RM.pd(c.fecha).getMonth()].slice(0,3)}</span></div><div><h3>${esc(c.carrera)}</h3><div class="meta"><span>${esc(pmap[c.owner]?.organizacion||'')}</span></div></div><div class="acts" style="margin:0"><a class="btn s sm" href="#carrera-O${c.id}">Ver</a><button class="btn s sm" data-rech="${c.id}">Despublicar</button></div></div>`).join('')||'<p class="empty">Ninguna todavía.</p>'}</div>`);
  if(window.RM_DEMO)RM_DEMO.admin(v.querySelector('#adm-demo'),ps,cs);
  v.querySelectorAll('[data-pub]').forEach(b=>b.onclick=async()=>{const r=await sb.from('carreras').update({revision:'publicada',nota_admin:null}).eq('id',b.dataset.pub);if(r.error)return toast(r.error.message);toast('Publicada');RM.reload();vAdmin()});
  v.querySelectorAll('[data-rech]').forEach(b=>b.onclick=()=>pedir(b.dataset.rech));
  v.querySelectorAll('[data-ver]').forEach(b=>b.onclick=async()=>{const r=await sb.from('perfiles').update({verificado:b.dataset.val==='1'}).eq('id',b.dataset.ver);if(r.error)return toast(r.error.message);toast(b.dataset.val==='1'?'Organizador verificado':'Sello quitado');vAdmin()});
  function pedir(id){const d=document.createElement('div');d.className='modal';d.innerHTML=`<form class="card form1" style="max-width:460px;margin:auto"><h3>¿Qué le falta o qué debe corregir?</h3><label class="field">Nota para el organizador<textarea id="nota" rows="3" required></textarea></label><div class="acts" style="margin:0"><button class="btn p">Enviar</button><button class="btn s" type="button" id="cn">Cancelar</button></div></form>`;document.body.append(d);d.querySelector('#nota').focus();
    d.querySelector('#cn').onclick=()=>d.remove();d.querySelector('form').onsubmit=async e=>{e.preventDefault();const r=await sb.from('carreras').update({revision:'rechazada',nota_admin:d.querySelector('#nota').value.trim()}).eq('id',id);d.remove();if(r.error)return toast(r.error.message);toast('Nota enviada');RM.reload();vAdmin()}}
}

/* ---------- Carreras de organizadores en el calendario ---------- */
const toRace=c=>({...c.datos,ID:'O'+c.id,Ficha:c.revision==='publicada'?'Confirmada':'Vista previa',Fecha:c.fecha,Carrera:c.carrera,Verificado:c.verificado,_rev:c.revision});
async function publicadas(){
  if(!ok)return[];
  const {data,error}=await sb.from('carreras').select('id,carrera,fecha,datos,verificado,revision').eq('revision','publicada').eq('demo',false);
  return error?[]:(data||[]).map(toRace);
}
async function una(id){
  if(!ok)return null;const {data}=await sb.from('carreras').select('id,carrera,fecha,datos,verificado,revision').eq('id',id).maybeSingle();return data?toRace(data):null;
}

const ready=(async()=>{
  if(!ok)return;
  try{const {data}=await sb.auth.getSession();user=data.session?.user||null;await loadPerfil()}catch(e){user=null}
  navUpdate();
  if(/[?&]code=/.test(location.search))history.replaceState(null,'',location.pathname+location.hash);
  sb.auth.onAuthStateChange((ev,s)=>{const nu=s?.user||null;if((nu&&nu.id)!==(user&&user.id)){user=nu;setTimeout(async()=>{await loadPerfil();navUpdate()},0)}if(ev==='PASSWORD_RECOVERY')location.hash='nueva-clave'});
})();
const wrap=f=>async a=>{await ready;return f(a)};
const VIEWS={entrar:wrap(vEntrar),'nueva-clave':wrap(vNuevaClave),panel:wrap(vPanel),publicar:wrap(vPublicar),admin:wrap(vAdmin)};
window.RM_ORG={VIEWS,publicadas,una,ready,sb,get user(){return user},get perfil(){return perfil}};
}
