/* Rueda México: cuenta del corredor (mis datos, mi familia, mis inscripciones) e inscripción con un clic. */
{
const RM=window.RM,O=window.RM_ORG;
if(RM&&O&&O.sb){
const {esc,toast}=RM;const sb=O.sb;
const $=s=>document.querySelector(s);
const box=(id,html)=>{const v=$('#v-'+id);v.innerHTML=`<div class="band"><div class="wrap">${html}</div></div>`;return v};
const money=n=>n==null||n===''||isNaN(n)?'—':'$'+Number(n).toLocaleString('es-MX',{maximumFractionDigits:2});
const fecha=d=>{const x=RM.pd(d);return `${x.getDate()} de ${RM.MES[x.getMonth()]} de ${x.getFullYear()}`};
const ESTADOS=['Aguascalientes','Baja California','Baja California Sur','Campeche','Chiapas','Chihuahua','Ciudad de México','Coahuila','Colima','Durango','Estado de México','Guanajuato','Guerrero','Hidalgo','Jalisco','Michoacán','Morelos','Nayarit','Nuevo León','Oaxaca','Puebla','Querétaro','Quintana Roo','San Luis Potosí','Sinaloa','Sonora','Tabasco','Tamaulipas','Tlaxcala','Veracruz','Yucatán','Zacatecas'];
const PAR=['Hijo(a)','Esposo(a)','Hermano(a)','Papá o mamá','Sobrino(a)','Otro'];
const TALLAS=['XCH','CH','M','G','XG','XXG','Infantil'];

/* ---------- CURP y categoría por edad deportiva ---------- */
const CH='0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
const cdig=b=>{let t=0;for(let i=0;i<17;i++)t+=CH.indexOf(b[i])*(18-i);return String((10-t%10)%10)};
const CURP_RE=/^[A-Z][AEIOUX][A-Z]{2}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[HMX](AS|BC|BS|CC|CL|CM|CS|CH|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE)[B-DF-HJ-NP-TV-ZÑ]{3}[0-9A-Z]\d$/;
function curp(raw){const c=String(raw||'').toUpperCase().replace(/\s/g,'');if(!c)return{ok:false,c,err:''};if(c.length!==18)return{ok:false,c,err:`El CURP tiene 18 caracteres; llevas ${c.length}.`};
  if(!CURP_RE.test(c))return{ok:false,c,err:'El formato no corresponde a un CURP.'};
  const yy=+c.slice(4,6),y=(/\d/.test(c[16])?1900:2000)+yy,m=+c.slice(6,8),d=+c.slice(8,10),dt=new Date(y,m-1,d);
  if(dt.getMonth()!==m-1||dt.getDate()!==d)return{ok:false,c,err:'La fecha de nacimiento del CURP no existe.'};
  if(cdig(c)!==c[17])return{ok:false,c,err:'El último dígito no coincide: revisa que esté bien escrito.'};
  return{ok:true,c,f:`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`,sexo:c[10]==='M'?'Femenil':'Varonil'}}
const edadDep=(nac,fc)=>RM.pd(fc).getFullYear()-RM.pd(nac).getFullYear();
const rule=c=>{let m=c.match(/(\d+)\s*(?:-|a)\s*(\d+)/);if(m)return[+m[1],+m[2]];m=c.match(/(\d+)\s*(?:\+|y m[aá]s)/i);if(m)return[+m[1],200];m=c.match(/(?:sub|menores de)\s*-?\s*(\d+)/i);if(m)return[0,+m[1]-1];
  if(/juvenil/i.test(c))return[15,18];if(/infantil/i.test(c))return[5,14];if(/[ée]lite/i.test(c))return[19,200];if(/^m[aá]ster(s)?$/i.test(c.trim()))return[30,200];return null};
/* Categorías que le tocan: por rama y edad deportiva. Si la carrera no define edades, todas las de su rama. */
function elig(cats,p,fc){if(!p.nacimiento)return{a:null,ok:cats.slice(),why:''};const a=edadDep(p.nacimiento,fc);const fem=p.sexo==='Femenil';
  const rama=cats.filter(c=>fem?!/varonil/i.test(c):!/femenil/i.test(c));
  if(fem){const fe=rama.filter(c=>/femenil/i.test(c));const fh=fe.filter(c=>{const q=rule(c);return q&&a>=q[0]&&a<=q[1]});if(fh.length)return{a,ok:fh,why:`rama femenil, edad deportiva ${a}`};if(fe.length&&!fe.some(c=>rule(c)))return{a,ok:fe,why:'rama femenil'}}
  const hit=rama.filter(c=>{const q=rule(c);return q&&a>=q[0]&&a<=q[1]});
  if(hit.length){const top=Math.max(...hit.map(c=>rule(c)[0]));return{a,ok:hit.filter(c=>rule(c)[0]===top),why:`edad deportiva ${a} años`}}
  const open=rama.filter(c=>!rule(c));return{a,ok:a<15&&cats.some(rule)?[]:open,why:`edad deportiva ${a} años`}}

/* ---------- Fotos (privadas) ---------- */
async function reduce(file){const img=await createImageBitmap(file);const k=Math.min(1,600/Math.max(img.width,img.height));const cv=document.createElement('canvas');cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);return await new Promise(r=>cv.toBlob(r,'image/jpeg',.85))}
async function subeFoto(file,cid){const b=await reduce(file);const path=`${O.user.id}/${cid}-${Date.now()}.jpg`;const r=await sb.storage.from('fotos').upload(path,b,{contentType:'image/jpeg',upsert:false});if(r.error)throw r.error;return path}
async function urls(paths){paths=[...new Set(paths.filter(Boolean))];if(!paths.length)return{};const r=await sb.storage.from('fotos').createSignedUrls(paths,3600);const o={};for(const x of r.data||[])if(x.signedUrl)o[x.path]=x.signedUrl;return o}
const avatar=(u,n,s=64)=>u?`<img src="${esc(u)}" alt="" style="width:${s}px;height:${s}px;border-radius:50%;object-fit:cover;flex:none">`:`<span style="width:${s}px;height:${s}px;border-radius:50%;background:var(--card);display:grid;place-items:center;font-weight:800;flex:none">${esc((n||'?').trim()[0]||'?')}</span>`;

/* ---------- Datos ---------- */
let CS=null;
async function corredores(force){if(CS&&!force)return CS;const r=await sb.from('corredores').select('*').eq('cuenta',O.user.id).order('titular',{ascending:false}).order('creado');CS=r.error?[]:r.data;return CS}

/* ---------- Formulario de persona ---------- */
function formPersona(p,titular,onSave,onCancel){
  p=p||{};const d=document.createElement('form');d.className='form1';
  d.innerHTML=`<div class="grid2">
    <label class="field full">CURP *<input name="curp" required maxlength="18" value="${esc(p.curp||'')}" style="text-transform:uppercase" autocomplete="off"><span class="small" data-cinfo></span></label>
    <label class="field full">Nombre completo *<input name="nombre" required maxlength="120" value="${esc(p.nombre||'')}"></label>
    ${titular?'':`<label class="field">Parentesco *<select name="parentesco" required><option value="">Elige…</option>${PAR.map(x=>`<option ${x===p.parentesco?'selected':''}>${x}</option>`).join('')}</select></label>`}
    <label class="field">Club o equipo<input name="club" maxlength="120" value="${esc(p.club||'')}"></label>
    <label class="field">Talla de playera<select name="talla"><option value="">—</option>${TALLAS.map(x=>`<option ${x===p.talla?'selected':''}>${x}</option>`).join('')}</select></label>
    <label class="field">WhatsApp${titular?' *':' (opcional)'}<input name="telefono" type="tel" inputmode="numeric" ${titular?'required':''} value="${esc(p.telefono||'')}"></label>
    ${titular?`<label class="field">Ciudad<input name="ciudad" maxlength="80" value="${esc(p.ciudad||'')}"></label><label class="field">Estado<select name="estado"><option value="">—</option>${ESTADOS.map(x=>`<option ${x===p.estado?'selected':''}>${x}</option>`).join('')}</select></label>`:''}
    <label class="field">Contacto de emergencia<input name="emergencia_nombre" maxlength="80" value="${esc(p.emergencia_nombre||'')}" placeholder="Nombre"></label>
    <label class="field">Teléfono de emergencia<input name="emergencia_tel" type="tel" value="${esc(p.emergencia_tel||'')}"></label>
    <div class="field full"><span>Foto (para tu credencial y para que el organizador te reconozca al entregar tu número)</span><label class="btn s sm upb">${p.foto?'Cambiar foto':'Subir foto'}<input type="file" name="foto" accept="image/*" hidden></label> <span class="small mute" data-fst></span></div>
  </div><div class="acts" style="margin:6px 0 0"><button class="btn p">Guardar</button>${onCancel?'<button class="btn s" type="button" data-x>Cancelar</button>':''}<span class="err" data-err></span></div>`;
  const ci=d.querySelector('[data-cinfo]');const upd=()=>{const c=curp(d.curp.value);ci.className='small '+(c.ok?'ok':'err');ci.textContent=c.ok?`✓ Nació el ${fecha(c.f)} · ${c.sexo}`:c.err};d.curp.oninput=upd;if(p.curp)upd();
  let file=null;d.foto.onchange=()=>{file=d.foto.files[0];d.querySelector('[data-fst]').textContent=file?'✓ '+file.name:''};
  if(onCancel)d.querySelector('[data-x]').onclick=onCancel;
  d.onsubmit=async e=>{e.preventDefault();const err=d.querySelector('[data-err]');err.textContent='';const c=curp(d.curp.value);if(!c.ok){err.textContent=c.err||'Escribe el CURP.';return}
    const tel=d.telefono.value.replace(/\D/g,'');if(tel&&tel.length!==10){err.textContent='El WhatsApp debe tener 10 dígitos.';return}
    const row={nombre:d.nombre.value.trim(),curp:c.c,nacimiento:c.f,sexo:c.sexo,club:d.club.value.trim()||null,talla:d.talla.value||null,telefono:tel||null,emergencia_nombre:d.emergencia_nombre.value.trim()||null,emergencia_tel:d.emergencia_tel.value.replace(/\D/g,'')||null,titular:!!titular};
    if(titular){row.ciudad=d.ciudad.value.trim()||null;row.estado=d.estado.value||null}else row.parentesco=d.parentesco.value;
    d.querySelector('button.btn.p').disabled=true;
    let r=p.id?await sb.from('corredores').update(row).eq('id',p.id).select().single():await sb.from('corredores').insert(row).select().single();
    if(!r.error&&file){try{const path=await subeFoto(file,r.data.id);r=await sb.from('corredores').update({foto:path}).eq('id',r.data.id).select().single()}catch(x){toast('No se pudo subir la foto: '+(x.message||x))}}
    d.querySelector('button.btn.p').disabled=false;
    if(r.error){err.textContent=/duplicate|unique/i.test(r.error.message)?'Ese CURP ya está en tu cuenta.':r.error.message;return}
    CS=null;toast('Guardado');onSave&&onSave(r.data)};
  return d;
}

/* ---------- Mi cuenta ---------- */
async function vCuenta(tab){
  if(!O.user){sessionStorage.setItem('rm-next','cuenta');location.hash='entrar';return}
  box('cuenta','<p>Cargando…</p>');
  const cs=await corredores(true);const yo=cs.find(x=>x.titular);
  if(!yo){const v=box('cuenta',`<h2>Tu cuenta de corredor</h2><p class="mute">Llena tus datos una vez y en cada carrera solo marcas a quién inscribes. Tu edad y tu rama salen de tu CURP.</p><div id="cf"></div>`);
    v.querySelector('#cf').append(formPersona(null,true,()=>{const nx=sessionStorage.getItem('rm-next');if(nx&&nx!=='cuenta'){sessionStorage.removeItem('rm-next');location.hash=nx}else vCuenta()}));return}
  tab=tab||'familia';
  const fam=cs.filter(x=>!x.titular);
  const [U,mis,mr]=await Promise.all([urls(cs.map(x=>x.foto)),sb.rpc('mis_inscripciones'),sb.rpc('mis_resultados')]);
  const ins=mis.data||[];const res=mr.data||[];
  const persona=x=>`<div class="hit">${avatar(U[x.foto],x.nombre)}<div style="flex:1;min-width:180px"><h3>${esc(x.nombre)}</h3><div class="meta">${x.titular?'Titular':esc(x.parentesco||'')} · ${esc(x.sexo||'')} · nació ${x.nacimiento?fecha(x.nacimiento):'—'}${x.club?' · '+esc(x.club):''}${x.talla?' · Talla '+esc(x.talla):''}</div><small class="mute">CURP ${esc(x.curp||'')}</small></div><div><button class="btn s sm" data-ed="${x.id}">Editar</button>${x.titular?'':` <button class="btn s sm" data-del="${x.id}">Quitar</button>`}</div></div>`;
  const v=box('cuenta',`<div class="head"><div style="display:flex;gap:14px;align-items:center">${avatar(U[yo.foto],yo.nombre,72)}<div><h2 style="margin:0">Hola, ${esc(yo.nombre.split(' ')[0])}</h2><p class="mute" style="margin:0">${esc(O.user.email)}</p></div></div><div class="acts" style="margin:0"><a class="btn p" href="#calendario">Buscar carreras</a><button class="btn s" id="salir2" type="button">Salir</button></div></div>
    <nav class="etabs"><a href="#cuenta/familia" class="${tab==='familia'?'on':''}">Mis datos y mi familia</a><a href="#cuenta/inscripciones" class="${tab==='inscripciones'?'on':''}">Mis inscripciones (${ins.length})</a><a href="#cuenta/resultados" class="${tab==='resultados'?'on':''}">Mis resultados (${res.length})</a><a href="#tienda/mis">Mis anuncios</a></nav>
    <div id="ct"></div>
    ${O.perfil?'<p class="small mute" style="margin-top:24px">También eres organizador: <a href="#panel">ir a Mi panel</a>.</p>':'<p class="small mute" style="margin-top:24px">¿Organizas carreras? <a href="#panel">Activa tu panel de organizador</a>.</p>'}`);
  $('#salir2').onclick=async()=>{await sb.auth.signOut();CS=null;location.hash='inicio'};
  const ct=v.querySelector('#ct');
  if(tab==='resultados'){misResultados(ct,cs,res,U);return}
  if(tab==='inscripciones'){ct.innerHTML=ins.length?ins.map(i=>`<div class="hit"><div class="num">${i.numero??'—'}</div><div style="flex:1;min-width:200px"><h3>${esc(i.carrera)}</h3><div class="meta">${fecha(i.fecha)} · ${esc(i.nombre)} · ${esc(i.categoria||'')} <span class="rev ${i.estado==='pagada'?'verde':i.estado==='cancelada'?'gris':'amarillo'}">${i.estado==='pagada'?'Pagado':i.estado==='cancelada'?'Cancelada':'Por pagar '+money(i.costo)}</span>${i.entregado?' · número entregado':''}</div></div><a class="btn p sm" href="#pase-${esc(i.codigo)}">Ver pase</a></div>`).join(''):'<p class="empty">Aún no tienes inscripciones. <a href="#calendario">Busca una carrera</a> con el botón "Inscribirme aquí".</p>';return}
  ct.innerHTML=`<h3 class="h3s">Mis datos</h3><div id="c-yo">${persona(yo)}</div><h3 class="h3s">Mi familia (${fam.length})</h3><p class="small mute">Agrega a tus hijos, pareja o a quien inscribas seguido. Al inscribirte solo los marcas.</p><div id="c-fam">${fam.map(persona).join('')||'<p class="mute">Todavía no agregas familiares.</p>'}</div><p><button class="btn s" id="c-add" type="button">+ Agregar familiar</button></p><div id="c-form"></div>`;
  const abre=(p,tit)=>{const f=$('#c-form');f.innerHTML=`<div class="card"><h3>${p?'Editar a '+esc(p.nombre):tit?'Mis datos':'Nuevo familiar'}</h3></div>`;f.firstChild.append(formPersona(p,tit??p?.titular,()=>vCuenta('familia'),()=>{f.innerHTML=''}));f.scrollIntoView({behavior:'smooth'})};
  $('#c-add').onclick=()=>abre(null,false);
  ct.querySelectorAll('[data-ed]').forEach(b=>b.onclick=()=>abre(cs.find(x=>x.id===b.dataset.ed)));
  ct.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{const x=cs.find(y=>y.id===b.dataset.del);if(!window.confirm(`¿Quitar a ${x.nombre} de tu familia? Sus inscripciones pasadas se conservan.`))return;const r=await sb.from('corredores').delete().eq('id',x.id);if(r.error)return toast(r.error.message);CS=null;vCuenta('familia')});
}

/* ---------- Mis resultados (yo y mi familia) ---------- */
async function misResultados(ct,cs,res,U){
  if(!res.length){ct.innerHTML='<p class="empty">Aún no hay resultados tuyos ni de tu familia. Cuando el organizador publique los resultados de una carrera donde se inscribieron, aparecen aquí solos, junto con su lugar en el serial si la carrera es de uno.</p>';return}
  const quien=[...new Map(res.map(r=>[r.corredor_id||r.nombre,r.nombre])).entries()];
  const SER={};
  const fila=async r=>{let ser='';
    for(const x of r.seriales||[]){if(!window.RM_SER)break;SER[x.id]??=RM_SER.cargaSerial(x.id).then(s=>s&&RM_SER.ranking(s));const R=await SER[x.id];if(!R)continue;
      const l=R.cats[r.categoria||'General']||[];const p=l.find(y=>y.clave===r.clave);
      if(p)ser+=`<div class="small" style="margin-top:4px">Serial <b>${esc(x.nombre)}</b>: lugar <b>${p.lugar}</b> de ${l.length} con <b>${p.total} pts</b> en ${p.n} fecha${p.n>1?'s':''}${R.s.min_fechas&&!p.ok?` · le falta${R.s.min_fechas-p.n>1?'n':''} ${R.s.min_fechas-p.n} para premiación`:''} · <a href="#ranking-${x.id}">ver ranking</a></div>`}
    const per=cs.find(c=>c.id===r.corredor_id);
    return `<div class="hit mres" data-q="${esc(r.corredor_id||r.nombre)}"><div class="pos">${r.pos?r.pos+'º':'—'}</div>${avatar(per&&U[per.foto],r.nombre,48)}<div style="flex:1;min-width:200px"><h3><a href="#carrera-O${r.carrera_id}">${esc(r.carrera)}</a></h3><div class="meta">${fecha(r.fecha)} · ${esc(r.nombre)} · ${esc(r.categoria||'General')}${r.pos?` · ${r.pos}º de ${r.de}`:''}${r.tiempo?' · '+esc(r.tiempo):''}${r.numero?' · núm. '+r.numero:''}</div>${ser}</div></div>`};
  ct.innerHTML=`${quien.length>1?`<div class="chips" id="mr-q" style="margin:6px 0 12px"><button class="chip on" data-q="" type="button">Todos</button>${quien.map(([k,n])=>`<button class="chip" data-q="${esc(k)}" type="button">${esc(n.split(' ')[0])}</button>`).join('')}</div>`:''}<div id="mr-l"><p>Cargando…</p></div>`;
  $('#mr-l').innerHTML=(await Promise.all(res.map(fila))).join('');
  const q=$('#mr-q');if(q)q.onclick=e=>{const b=e.target.closest('[data-q]');if(!b)return;q.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===b));
    ct.querySelectorAll('#mr-l .mres').forEach(x=>x.hidden=!!b.dataset.q&&x.dataset.q!==b.dataset.q)};
}

/* ---------- Inscripción con cuenta (la usa #inscribir-O<id>) ---------- */
async function inscribirConCuenta(el,car,cfg,op){op=op||{};const SER=op.serial;const NX=op.next||('inscribir-O'+car.id);
  if(!O.user){el.innerHTML=`<div class="card"><h3>Entra para inscribirte</h3><p class="mute">Con tu cuenta, tus datos y los de tu familia se llenan solos en cada carrera, y guardas tus pases y resultados.</p><div class="acts" style="margin:0"><a class="btn p" href="#entrar" data-next>Entrar o crear mi cuenta</a></div></div>`;
    el.querySelector('[data-next]').onclick=()=>sessionStorage.setItem('rm-next',NX);return}
  const cs=await corredores(true);
  if(!cs.some(x=>x.titular)){sessionStorage.setItem('rm-next',NX);el.innerHTML=`<div class="card"><h3>Primero tus datos de corredor</h3><p class="mute">Solo la primera vez. Después te inscribes con un clic.</p><a class="btn p" href="#cuenta">Llenar mis datos</a></div>`;return}
  const cats=cfg.categorias||[];const U=await urls(cs.map(x=>x.foto));
  const fila=x=>{const e=elig(cats,x,car.fecha);const sel=e.ok[0]||'';
    const opts=cats.length?(e.ok.length?cats.map(c=>e.ok.includes(c)?`<option ${c===sel?'selected':''}>${esc(c)}</option>`:`<option disabled>${esc(c)} (no corresponde)</option>`).join(''):''):'';
    return `<label class="hit" style="cursor:pointer"><input type="checkbox" data-p="${x.id}" ${x.titular?'checked':''} ${cats.length&&!e.ok.length?'disabled':''} style="width:22px;height:22px">${avatar(U[x.foto],x.nombre,48)}<div style="flex:1;min-width:180px"><h3>${esc(x.nombre)}</h3><div class="meta">${x.titular?'Tú':esc(x.parentesco||'')} · ${esc(x.sexo||'')}${e.a!=null?' · '+e.why:''}</div></div>
      <div style="min-width:200px">${cats.length?(e.ok.length?`<select data-c="${x.id}" ${e.ok.length===1?'disabled':''}>${opts}</select>`:'<span class="err small">No hay categoría para su edad o rama en esta carrera</span>'):`<input data-c="${x.id}" placeholder="Categoría">`}</div></label>`};
  el.innerHTML=`<h3 class="h3s">¿A quién inscribes?</h3>${cs.map(fila).join('')}<p class="small"><a href="#cuenta/familia">+ Agregar familiar</a></p>
    <label class="chk"><input type="checkbox" id="k-resp"><span>Acepto la carta responsiva por mí y por los menores que inscribo: participamos por voluntad propia, conocemos los riesgos del ciclismo, estamos en condiciones de salud para competir y usaremos casco.</span></label>
    <div class="acts"><button class="btn p" id="k-go" type="button">Inscribir</button><span id="k-tot" class="mute"></span><span class="err" id="k-err"></span></div>`;
  const marcados=()=>[...el.querySelectorAll('[data-p]:checked')].map(c=>c.dataset.p);
  const tot=()=>{const n=marcados().length;$('#k-tot').textContent=n?`${n} ${n===1?'persona':'personas'} · total ${money((SER?SER.precio:(cfg.costo||0))*n)}${SER?` por las ${SER.n} fechas`:''}`:'';$('#k-go').textContent=SER?(n>1?`Inscribir a ${n} en todo el serial`:'Inscribirme a todo el serial'):(n>1?`Inscribir a ${n}`:'Inscribir')};
  el.querySelectorAll('[data-p]').forEach(c=>c.onchange=tot);tot();
  $('#k-go').onclick=async()=>{const err=$('#k-err');err.textContent='';const ids=marcados();if(!ids.length){err.textContent='Marca al menos a una persona.';return}
    if(!$('#k-resp').checked){err.textContent='Acepta la carta responsiva.';return}
    const p=ids.map(id=>({corredor_id:id,categoria:(el.querySelector(`[data-c="${id}"]`)?.value||'').trim()}));
    if(p.some(x=>!x.categoria)){err.textContent='Falta la categoría de alguien.';return}
    $('#k-go').disabled=true;const r=SER?await sb.rpc('inscribir_serial',{p_serial:SER.id,p}):await sb.rpc('inscribir_cuenta',{p_carrera:car.id,p});$('#k-go').disabled=false;
    if(r.error){err.textContent=r.error.message;return}
    if(SER){el.innerHTML=`<div class="okbox"><b>¡Listo! Quedaron inscritos a las ${SER.n} fechas de ${esc(SER.nombre)}.</b> Cada fecha tiene su pase con QR para recoger el número.</div>${(r.data||[]).map(x=>`<h3 class="h3s">${esc(x.nombre)}</h3>${x.fechas.map(f=>`<div class="hit"><div style="flex:1"><b>${esc(f.carrera)}</b><div class="meta">${fecha(f.fecha)} · código ${esc(f.codigo)}</div></div><a class="btn p sm" href="#pase-${esc(f.codigo)}">Ver pase</a></div>`).join('')}`).join('')}<p><a href="#cuenta/inscripciones">Ver todas mis inscripciones</a></p>`;return}
    const l=r.data||[];if(l.length===1){location.hash='pase-'+l[0].codigo;return}
    el.innerHTML=`<div class="okbox"><b>¡Listo! Quedaron inscritos:</b></div>${l.map(x=>`<div class="hit"><div style="flex:1"><h3>${esc(x.nombre)}</h3><div class="meta">${x.nuevo?'Inscrito':'Ya estaba inscrito'} · código ${esc(x.codigo)}</div></div><a class="btn p sm" href="#pase-${esc(x.codigo)}">Ver pase</a></div>`).join('')}<p><a href="#cuenta/inscripciones">Ver todas mis inscripciones</a></p>`};
}

const wrap=f=>async a=>{await O.ready;return f(a)};
Object.assign(O.VIEWS,{cuenta:wrap(vCuenta)});
window.RM_CUENTA={inscribirConCuenta,urls,curp,elig,reset:()=>{CS=null}};
}
}
