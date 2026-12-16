/* Rueda México: cuentas demo de organizador para seriales que están probando la plataforma.
   El admin crea la cuenta (correo + contraseña generada), la marca demo y le carga un serial de ejemplo
   con 3 fechas, inscritos y resultados. Las carreras demo no salen en el calendario. */
{
const RM=window.RM,O=window.RM_ORG,CFG=window.RM_CFG||{};
if(RM&&O&&O.sb){
const {esc,toast}=RM;const sb=O.sb;
const $=s=>document.querySelector(s);
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const dias=n=>{const d=new Date();d.setDate(d.getDate()+n);return iso(d)};
const genPass=()=>{const a='abcdefghjkmnpqrstuvwxyz',n='23456789';const r=k=>{const b=new Uint32Array(1);crypto.getRandomValues(b);return b[0]%k};
  let s='';for(let i=0;i<4;i++)s+=a[r(a.length)];s=s[0].toUpperCase()+s.slice(1);for(let i=0;i<4;i++)s+=n[r(n.length)];return s+'-'+'RM'};

const CATS=['Infantil 9-12','Juvenil 15-17','Élite','Máster 30-39','Máster 40+','Femenil'];
const CLUBES=['Tuercas MTB','Rodadores del Valle','Club Cumbres','Bici Team Norte','Pedal Libre'];
const NOM=[['Infantil 9-12','Varonil','Mateo Ruiz'],['Infantil 9-12','Varonil','Santiago Luna'],['Infantil 9-12','Femenil','Valeria Soto'],['Infantil 9-12','Varonil','Emiliano Cruz'],
 ['Juvenil 15-17','Varonil','Diego Herrera'],['Juvenil 15-17','Varonil','Leonardo Ríos'],['Juvenil 15-17','Femenil','Regina Vega'],['Juvenil 15-17','Varonil','Iker Mendoza'],
 ['Élite','Varonil','Carlos Ramírez'],['Élite','Varonil','Andrés Flores'],['Élite','Varonil','Jorge Castillo'],['Élite','Varonil','Ricardo Navarro'],['Élite','Varonil','Fernando Ortiz'],
 ['Máster 30-39','Varonil','Alejandro Torres'],['Máster 30-39','Varonil','Miguel Ángel Reyes'],['Máster 30-39','Varonil','Raúl Domínguez'],['Máster 30-39','Varonil','Óscar Jiménez'],['Máster 30-39','Varonil','Héctor Salinas'],
 ['Máster 40+','Varonil','Javier Morales'],['Máster 40+','Varonil','Roberto Aguilar'],['Máster 40+','Varonil','Arturo Medina'],['Máster 40+','Varonil','Francisco Guzmán'],['Máster 40+','Varonil','Eduardo Peña'],
 ['Femenil','Femenil','Daniela Romero'],['Femenil','Femenil','Mariana Castro'],['Femenil','Femenil','Fernanda Silva'],['Femenil','Femenil','Paola Juárez']];
const BASE={'Infantil 9-12':38,'Juvenil 15-17':62,'Élite':95,'Máster 30-39':88,'Máster 40+':92,'Femenil':84};
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const hms=m=>{const s=Math.round(m*60);return `${Math.floor(s/3600)}:${String(Math.floor(s%3600/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`};

/* Carga el serial de ejemplo con el cliente de la cuenta demo (c). */
async function ejemplo(c,serial,estado,ciudad){
  seed=7;const ok=r=>{if(r.error)throw new Error(r.error.message);return r.data};
  const fechas=[[dias(-35),'Fecha 1','Pista El Encino'],[dias(-14),'Fecha 2','Cerro de la Cruz'],[dias(21),'Fecha 3','Bosque Las Ánimas']];
  const cars=[];
  for(const [f,n,pista] of fechas){
    const datos={Disciplina:'MTB',Estado:estado||'Querétaro',Ciudad:ciudad||'',Serial:serial,'Hora salida':'09:00','Salida y meta':pista,Categorías:CATS.join(', '),Costo:'350','Costo día de carrera':'450',Distancias:'Infantil 8 km · Juvenil y Máster 25 km · Élite 35 km',
      'Horarios del día':'07:30 Entrega de números\n08:45 Junta técnica\n09:00 Salida Élite y Máster\n09:15 Salida Juvenil y Femenil\n11:30 Salida Infantil\n13:30 Premiación','Entrega de kit':'El día de la carrera de 7:30 a 8:30 en la salida','Kit incluye':'Número, playera y medalla',ejemplo:true};
    cars.push(ok(await c.from('carreras').insert({carrera:`${serial} · ${n}: ${pista}`,fecha:f,revision:'publicada',datos}).select('id,fecha').single()))}
  for(const [i,car] of cars.entries())ok(await c.from('inscripcion_config').upsert({carrera_id:car.id,abierta:i===2,categorias:CATS,costo:350,costo_sitio:450,tallas:['CH','M','G','XG'],num_inicio:1,pago_instrucciones:'En efectivo al recoger tu número o por transferencia.'}));
  const persona=(x,i)=>({nombre:x[2],sexo:x[1],categoria:x[0],club:CLUBES[i%CLUBES.length],talla:['CH','M','G','XG'][i%4],telefono:'4400000'+String(100+i).slice(-3),monto:350});
  for(const [k,car] of cars.entries()){
    const quien=NOM.map((x,i)=>[x,i]).filter(([x,i])=>k===2?i%3!==1:(k===0?i%9!==4:i%7!==3));
    const rows=quien.map(([x,i],j)=>{const p=persona(x,i);const pag=k<2||j%3!==2;return{...p,carrera_id:car.id,estado:pag?'pagada':'pendiente',forma_pago:pag?(j%4===0?'transferencia':'efectivo'):null,entregado:k<2,origen:j%5===0?'en_sitio':'en_linea'}});
    const ins=ok(await c.from('inscripciones').insert(rows).select('nombre,numero,categoria,club'));
    if(k<2){const g={};for(const x of ins)(g[x.categoria]??=[]).push({...x,t:BASE[x.categoria]*(1+rnd()*0.18)});
      const res=[];for(const [cat,l] of Object.entries(g)){l.sort((a,b)=>a.t-b.t);l.forEach((x,i)=>res.push({carrera_id:car.id,categoria:cat,pos:i+1,numero:x.numero,nombre:x.nombre,club:x.club,tiempo:hms(x.t)}))}
      ok(await c.from('resultados').insert(res))}}
  ok(await c.from('seriales_org').insert({nombre:serial,carreras:cars.map(x=>x.id),min_fechas:2}));
  return cars;
}

/* Admin: crear cuenta demo y lista de cuentas demo. */
function admin(el,ps,cs){
  const demos=(ps||[]).filter(p=>p.demo);const nc=id=>(cs||[]).filter(c=>c.owner===id).length;
  el.innerHTML=`<h3 class="h3s">Cuentas demo para seriales (${demos.length})</h3>
    <p class="small mute">Para el serial que quiere probar: le creas una cuenta con un serial de ejemplo de 3 fechas (inscritos, cobros, entrega de números y resultados con ranking). Sus carreras no salen en el calendario ni en el inicio: solo las ve quien tenga el enlace. Puede publicar sus carreras reales sin revisión y probar inscripciones con sus amigos.</p>
    <details class="card" ${demos.length?'':'open'}><summary><b>+ Crear cuenta demo</b></summary>
    <form id="dm-f" class="form1" style="margin-top:10px"><div class="grid2">
      <label class="field">Nombre del serial u organización *<input id="dm-org" required placeholder="Ej. Serial Junior Bike"></label>
      <label class="field">Nombre del contacto *<input id="dm-nom" required></label>
      <label class="field">WhatsApp del contacto (10 dígitos)<input id="dm-wa" inputmode="numeric"></label>
      <label class="field">Correo del contacto * <small class="mute">(con este entra)</small><input id="dm-mail" type="email" required></label>
      <label class="field">Estado<input id="dm-edo" placeholder="Querétaro"></label><label class="field">Ciudad<input id="dm-cd"></label></div>
      <label class="chk"><input type="checkbox" id="dm-ej" checked><span>Cargar un serial de ejemplo con 3 fechas, inscritos y resultados</span></label>
      <div class="acts"><button class="btn p">Crear cuenta demo</button><span class="err" id="dm-err"></span></div></form></details>
    <div id="dm-out"></div>
    ${demos.length?`<div class="scroll"><table class="tbl"><thead><tr><th>Cuenta demo</th><th>Contacto</th><th class="n">Carreras</th><th></th></tr></thead><tbody>${demos.map(p=>`<tr><td><b>${esc(p.organizacion||'—')}</b><br><small class="mute">desde ${new Date(p.creado).toLocaleDateString('es-MX')}</small></td><td>${esc(p.nombre||'')}${p.whatsapp?`<br><a href="https://wa.me/52${esc(String(p.whatsapp).replace(/\D/g,''))}" target="_blank" rel="noopener">WA ${esc(p.whatsapp)}</a>`:''}</td><td class="n">${nc(p.id)}</td><td><button class="btn s sm" data-dmb="${p.id}" type="button">Borrar ejemplo</button> <button class="btn p sm" data-dmr="${p.id}" type="button">Hacer cuenta real</button></td></tr>`).join('')}</tbody></table></div>`:''}`;
  $('#dm-f').onsubmit=async e=>{e.preventDefault();const err=$('#dm-err');err.textContent='';const b=e.submitter||el.querySelector('#dm-f button');b.disabled=true;b.textContent='Creando… (unos segundos)';
    try{const out=await crear({org:$('#dm-org').value.trim(),nom:$('#dm-nom').value.trim(),wa:$('#dm-wa').value.replace(/\D/g,''),mail:$('#dm-mail').value.trim().toLowerCase(),edo:$('#dm-edo').value.trim(),cd:$('#dm-cd').value.trim(),ej:$('#dm-ej').checked});muestra(out)}
    catch(x){err.textContent=/already|registered|exists/i.test(x.message)?'Ese correo ya tiene cuenta. Usa otro, o pídele que entre con el suyo y márcalo demo desde la tabla de organizadores.':x.message;b.disabled=false;b.textContent='Crear cuenta demo'}};
  el.querySelectorAll('[data-dmb]').forEach(b=>b.onclick=async()=>{if(!window.confirm('¿Borrar el serial de ejemplo de esta cuenta? Sus carreras propias se quedan.'))return;await borraEjemplo(b.dataset.dmb);toast('Ejemplo borrado');O.VIEWS.admin()});
  el.querySelectorAll('[data-dmr]').forEach(b=>b.onclick=async()=>{if(!window.confirm('¿Hacer cuenta real? Se borra el serial de ejemplo y sus carreras empiezan a salir en el calendario (las que estén publicadas).'))return;
    await borraEjemplo(b.dataset.dmr);const r=await sb.from('perfiles').update({demo:false,verificado:true}).eq('id',b.dataset.dmr);if(r.error)return toast(r.error.message);toast('Ya es cuenta real y verificada');RM.reload&&RM.reload();O.VIEWS.admin()});
}
async function borraEjemplo(uid){
  const r=await sb.from('carreras').delete().eq('owner',uid).eq('datos->>ejemplo','true').select('id');if(r.error){toast(r.error.message);return}
  const ids=new Set((r.data||[]).map(x=>x.id));const s=await sb.from('seriales_org').select('id,carreras').eq('owner',uid);
  for(const x of s.data||[]){const rest=(x.carreras||[]).map(Number).filter(i=>!ids.has(i));if(!rest.length)await sb.from('seriales_org').delete().eq('id',x.id);else if(rest.length!==x.carreras.length)await sb.from('seriales_org').update({carreras:rest}).eq('id',x.id)}
}
async function crear(d){
  if(!O.perfil?.es_admin)throw new Error('Solo administradores');
  const c=window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'rm-demo-tmp'}});
  const pass=genPass();
  const su=await c.auth.signUp({email:d.mail,password:pass});if(su.error)throw su.error;
  if(!su.data.session)throw new Error('La cuenta quedó pendiente de confirmar el correo. Apaga "Confirm email" en Supabase o pídele que lo confirme.');
  const uid=su.data.user.id;
  let r=await c.from('perfiles').insert({id:uid,nombre:d.nom,organizacion:d.org,tipo:'Serial',whatsapp:d.wa||null,estado:d.edo||null,ciudad:d.cd||null});if(r.error)throw r.error;
  r=await sb.from('perfiles').update({demo:true}).eq('id',uid);if(r.error)throw r.error;
  if(d.ej)await ejemplo(c,d.org,d.edo,d.cd);
  await c.auth.signOut().catch(()=>{});
  return{...d,pass};
}
function muestra(o){
  const link='https://ruedamexico.mx/#entrar-org';
  const msg=`Hola ${o.nom.split(' ')[0]}, te comparto tu cuenta de prueba de Rueda México para ${o.org}:\n\nEntra a ${link}\nCorreo: ${o.mail}\nContraseña: ${o.pass}\n\n${o.ej?'Ya tiene un serial de ejemplo con 3 fechas, inscritos y resultados para que veas cómo funciona todo: inscripciones, cobro, entrega de números, resultados y ranking. ':''}Lo que hagas ahí no sale en la página pública; solo lo ve quien tenga el enlace.`;
  $('#dm-out').innerHTML=`<div class="okbox" style="margin:12px 0"><b>Cuenta demo creada para ${esc(o.org)}.</b><p style="margin:6px 0">Correo: <b>${esc(o.mail)}</b><br>Contraseña: <b>${esc(o.pass)}</b><br>Entra en: ${link}</p><p class="small">Copia el mensaje y mándaselo tú. La contraseña solo se muestra ahora.</p>
    <textarea id="dm-msg" rows="8" style="width:100%">${esc(msg)}</textarea><div class="acts" style="margin:6px 0 0"><button class="btn p sm" id="dm-cp" type="button">Copiar mensaje</button>${o.wa?`<a class="btn s sm" target="_blank" rel="noopener" href="https://wa.me/52${esc(o.wa)}?text=${encodeURIComponent(msg)}">Abrir WhatsApp con el mensaje</a>`:''}</div></div>`;
  $('#dm-cp').onclick=()=>navigator.clipboard.writeText($('#dm-msg').value).then(()=>toast('Mensaje copiado'));
  $('#dm-out').scrollIntoView({behavior:'smooth'});
}

window.RM_DEMO={admin,ejemplo,borraEjemplo};
}
}
