/* Rueda México: tienda (compra y venta entre ciclistas). Ver es público; vender y contactar
   piden cuenta con CURP e identificación oficial revisada por un admin. */
{
const RM=window.RM,O=window.RM_ORG;
if(RM&&O&&O.sb){
const {esc,toast}=RM;const sb=O.sb;
const $=s=>document.querySelector(s);
const SITE='https://ruedamexico.mx/';
const DIAS=60;
const box=(id,html)=>{const v=$('#v-'+id);v.innerHTML=`<div class="band"><div class="wrap">${html}</div></div>`;return v};
const pesos=n=>'$'+Number(n).toLocaleString('es-MX',{maximumFractionDigits:0});
const ESTADOS=['Aguascalientes','Baja California','Baja California Sur','Campeche','Chiapas','Chihuahua','Ciudad de México','Coahuila','Colima','Durango','Estado de México','Guanajuato','Guerrero','Hidalgo','Jalisco','Michoacán','Morelos','Nayarit','Nuevo León','Oaxaca','Puebla','Querétaro','Quintana Roo','San Luis Potosí','Sinaloa','Sonora','Tabasco','Tamaulipas','Tlaxcala','Veracruz','Yucatán','Zacatecas'];
const CATS=['Bicicletas','Cuadros','Ruedas y llantas','Componentes','Ropa y calzado','Cascos y protección','Electrónica','Rodillos','Accesorios','Otro'];
const W=(x,y,q)=>`<circle cx="${x}" cy="${y}" r="${q}"/>`;
const ICO={'Bicicletas':W(10,32,8)+W(38,32,8)+'<path d="M10 32l8-16h14L23 32H10M18 16l5 16M32 16l6 16M15 12h6M32 16l-1-5h6"/>','Cuadros':'<path d="M8 36l10-22h20L24 36H8M18 14l6 22M38 14l3 8M15 8l3 6"/>'+W(24,36,3),'Ruedas y llantas':W(24,24,18)+W(24,24,12)+W(24,24,2)+'<path d="M24 12v24M12 24h24"/>','Componentes':W(24,24,11)+W(24,24,4)+'<path d="M24 13V7M24 41v-6M13 24H7M41 24h-6M16 16l-4-4M36 36l-4-4M32 16l4-4M12 36l4-4"/>','Ropa y calzado':'<path d="M17 8l-11 7 4 9 5-3v19h18V21l5 3 4-9-11-7q-7 6-14 0z"/>','Cascos y protección':'<path d="M6 32Q5 11 25 11q17 0 17 18l-5 5Q24 26 10 36zM17 28q2-10 7-12M27 27q0-7 4-10"/>','Electrónica':'<rect x="13" y="6" width="22" height="36" rx="5"/><path d="M18 13h12v14H18zM22 35h4"/>','Rodillos':W(24,19,13)+W(24,19,2)+'<path d="M24 19L10 42M24 19l14 23M6 42h36"/>','Accesorios':'<path d="M17 16h14v24q0 2-2 2H19q-2 0-2-2zM20 16v-5h8v5M21 11V6h6v5M17 25h14"/>','Otro':W(11,24,3)+W(24,24,3)+W(37,24,3)};
const COND=['Nuevo','Como nuevo','Buen estado','Con detalles','Para refacciones'];
const DISC=['Ruta','MTB','Gravel','Pista','BMX','Urbana','Triatlón','Infantil'];
const SIT={activo:['Publicado','verde'],pausado:['Pausado','gris'],vendido:['Vendido','gris'],oculto:['En revisión','rojo'],vencido:['Vencido','amarillo']};
const COLS='id,owner,titulo,categoria,condicion,precio,negociable,disciplina,marca,talla,rodada,descripcion,fotos,estado,ciudad,envio,carrera_ref,situacion,creado,renovado';
const limite=()=>new Date(Date.now()-DIAS*864e5);
const vencido=a=>a.situacion==='activo'&&new Date(a.renovado)<limite();
const situ=a=>vencido(a)?'vencido':a.situacion;
const hace=d=>{const n=Math.floor((Date.now()-new Date(d))/864e5);return n<1?'hoy':n===1?'ayer':n<30?`hace ${n} días`:n<60?'hace un mes':`hace ${Math.floor(n/30)} meses`};
const opts=(l,v,vacio)=>`<option value="">${vacio}</option>`+l.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('');
const foto=(u,alt='')=>u?`<img src="${esc(u)}" alt="${esc(alt)}" loading="lazy">`:'';

if(!document.getElementById('tienda-css')){const st=document.createElement('style');st.id='tienda-css';st.textContent=`
.arts{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:18px 16px}
.art{display:block;text-decoration:none;color:inherit}
.art .ph{position:relative;aspect-ratio:4/3;border-radius:14px;overflow:hidden;background:var(--card)}
.art .ph img{width:100%;height:100%;object-fit:cover;display:block}
.art:hover h3{color:var(--rosa-ink)}
.art .pr{display:block;font:800 26px/1 "Barlow Condensed";margin:10px 0 2px}
.art h3{font:600 16px/1.3 Barlow,sans-serif;margin:0;overflow-wrap:anywhere}
.art small{color:var(--mute);font-size:14px;display:block}
.art .sello{position:absolute;left:8px;top:8px;background:var(--asf);color:#fff;border-radius:999px;padding:2px 10px;font-size:13px;font-weight:700}
.cats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:0 0 16px}
.cats button{display:flex;align-items:center;gap:12px;min-height:72px;padding:10px 14px;border:0;border-radius:14px;background:var(--card);color:var(--ink);font-weight:700;line-height:1.2;text-align:left;cursor:pointer}
.cats button:hover{box-shadow:inset 0 0 0 2px var(--rosa)}.cats button[aria-pressed=true]{background:var(--rosa);color:#fff}
.cats svg{width:38px;height:38px;flex:none;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.cats small{display:block;font-weight:500;font-size:14px;opacity:.8}
.tfil{display:grid;grid-template-columns:minmax(0,2fr) repeat(2,minmax(0,1fr));gap:10px;margin-bottom:8px}
.tfil input,.tfil select{width:100%;min-height:44px;padding:8px 12px;border:1.5px solid var(--line);border-radius:10px;background:var(--bg)}
.gal .main{display:block;width:100%;aspect-ratio:4/3;object-fit:contain;background:var(--card);border-radius:14px}
.gal .mini{display:flex;gap:8px;margin-top:10px;overflow-x:auto;padding:3px}
.gal .mini button{flex:none;width:72px;height:60px;padding:0;border:0;border-radius:10px;overflow:hidden;cursor:pointer;background:var(--card);opacity:.65}
.gal .mini button[aria-pressed=true]{opacity:1;box-shadow:0 0 0 3px var(--rosa)}
.gal .mini img{width:100%;height:100%;object-fit:cover;display:block}
.artg{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);grid-template-areas:"g s" "d s";grid-template-rows:auto 1fr;gap:28px;align-items:start}.artg>.gal{grid-area:g}.artg>.side{grid-area:s}.artg>.det{grid-area:d}
#tienda-inicio .arts{grid-template-columns:repeat(4,minmax(0,1fr))}#fv .field .small{font-weight:400}
.artp{font:800 44px/1 "Barlow Condensed"}
.fotos{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px}
.fotos figure{margin:0;display:grid;gap:4px}.fotos img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px;display:block}
.fotos .acc{display:flex;justify-content:space-between;gap:6px;font-size:14px}
.fotos .mas{display:grid;place-items:center;text-align:center;aspect-ratio:4/3;border:2px dashed var(--rosa);border-radius:10px;cursor:pointer;font-weight:700;padding:6px}
.fotos .mas:focus-within{outline:3px solid var(--sun);outline-offset:2px}
.mio{display:grid;grid-template-columns:96px minmax(0,1fr) auto;gap:14px;align-items:center;padding:14px 0;border-top:1px solid var(--line)}
.mio>img,.mio>.sinf{width:96px;height:76px;object-fit:cover;border-radius:10px;background:var(--card)}
.mio h3{font-size:20px;margin-bottom:4px}.mio .acts{margin:0}
.chkl{display:flex;gap:10px;align-items:flex-start;font-weight:400}.chkl input{margin-top:3px;width:20px;height:20px;flex:none}
.alta h3{margin:0 0 6px}.alta p{margin:0 0 14px}.pasos{display:flex;gap:6px;list-style:none;margin:0 0 16px;padding:0;font-size:13px;font-weight:600;color:var(--mute)}.pasos li{flex:1;border-top:4px solid var(--line);padding-top:6px}.pasos .ya{border-color:#0f7a4a}.pasos .va{border-color:var(--rosa);color:var(--ink)}
.rid{display:grid;grid-template-columns:220px minmax(0,1fr);gap:16px;padding:14px 0;border-top:1px solid var(--line)}.rid img{width:100%;border-radius:10px;display:block;background:var(--card)}@media(max-width:600px){.rid{grid-template-columns:minmax(0,1fr)}}
.tcta{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;background:var(--card);border-radius:16px;padding:20px 22px}
.tcta p{margin:4px 0 0;color:var(--mute)}
@media(max-width:900px){.artg{grid-template-columns:minmax(0,1fr);grid-template-areas:"g" "s" "d";grid-template-rows:none}#tienda-inicio .arts{grid-template-columns:repeat(2,minmax(0,1fr))}.cats{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:600px){.arts{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 12px}.art .pr{font-size:23px}.tfil{grid-template-columns:repeat(2,minmax(0,1fr))}.tfil input{grid-column:1/-1}.cats{grid-template-columns:none;grid-template-rows:auto auto;grid-auto-flow:column;grid-auto-columns:39%;gap:8px;overflow-x:auto;scroll-snap-type:x proximity;margin-right:-16px;padding:3px 16px 6px 0}.cats button{scroll-snap-align:start;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:6px;min-height:88px;padding:10px 12px}.mio{grid-template-columns:72px minmax(0,1fr)}.mio>img,.mio>.sinf{width:72px;height:60px}.mio .acts{grid-column:1/-1}}
`;document.head.append(st)}

/* ---------- Alta: cuenta + CURP + identificación (comprador y vendedor) ---------- */
/* Regresa null si la cuenta está lista; si no, el paso que sigue. 'next' es a dónde volver al terminar. */
async function paso(next){
  if(!O.user){return{f:'cuenta',html:altaHTML(1,'Crea tu cuenta gratis','Comprar y vender pide una cuenta con tu CURP y tu identificación, para que los dos lados sepan que hay una persona real.','#entrar','Entrar o crear mi cuenta'),guarda:next}}
  const r=await sb.rpc('mi_identidad');if(r.error)return{f:'error',html:'<p class="empty">No pudimos revisar tu cuenta. Intenta de nuevo en un momento.</p>'};
  const f=r.data.falta;if(!f)return null;
  if(f==='edad')return{f,html:'<div class="alta"><h3>La tienda es para mayores de edad</h3><p>Pídele a tu papá, mamá o tutor que lo haga desde su cuenta.</p></div>'};
  if(f==='perfil')return{f,html:altaHTML(2,'Llena tus datos con tu CURP','Solo la primera vez. Los mismos datos te sirven para inscribirte a las carreras.','#cuenta','Llenar mis datos'),guarda:next};
  if(f==='curp')return{f,html:altaHTML(2,'Corrige tu CURP','El CURP que tienes en Mis datos no es válido.','#cuenta','Ir a Mis datos')};
  if(f==='pendiente')return{f,html:'<div class="alta"><h3>Estamos revisando tu identificación</h3><p>Una persona de Rueda México la revisa. Vuelve a entrar más tarde: cuando quede aprobada ya podrás comprar y vender.</p></div>'};
  return{f,html:altaHTML(3,f==='rechazada'?'Manda otra vez tu identificación':'Sube tu identificación',f==='rechazada'?`No la pudimos aprobar${r.data.nota?': '+esc(r.data.nota):''}.`:'INE, pasaporte o licencia. Solo la ve quien la revisa y la borramos al terminar.','#identidad','Subir identificación'),guardaId:next};
}
const altaHTML=(n,t,x,h,b)=>`<div class="alta"><ol class="pasos" aria-label="Paso ${n} de 3">${['Cuenta','Datos y CURP','Identificación'].map((l,i)=>`<li class="${i+1<n?'ya':i+1===n?'va':''}"${i+1===n?' aria-current="step"':''}>${l}</li>`).join('')}</ol><h3>${t}</h3><p>${x}</p><a class="btn p" href="${h}">${b}</a></div>`;
const recuerda=q=>{if(q.guarda)sessionStorage.setItem('rm-next',q.guarda);if(q.guardaId)sessionStorage.setItem('rm-id-next',q.guardaId)};
async function vIdentidad(){
  if(!O.user){sessionStorage.setItem('rm-next','identidad');location.hash='entrar';return}
  box('identidad','<p>Cargando…</p>');const q=await paso('identidad');
  if(!q){const nx=sessionStorage.getItem('rm-id-next')||'tienda';box('identidad',`<div class="auth"><h2>Tu identidad ya está aprobada</h2><p>Ya puedes comprar y vender.</p><a class="btn p" href="#${esc(nx)}">Continuar</a></div>`);return}
  if(!['identidad','rechazada'].includes(q.f)){recuerda(q);box('identidad',`<div class="auth">${q.html}</div>`);return}
  const d=(await sb.rpc('mi_identidad')).data||{};
  const v=box('identidad',`<div class="auth"><h2>Sube tu identificación</h2>${q.f==='rechazada'?`<p class="note" style="margin:12px 0">No la pudimos aprobar${d.nota?': '+esc(d.nota):''}. Manda otra foto.</p>`:''}
    <p>Necesitamos el frente de tu INE, pasaporte o licencia. Tiene que coincidir con tus datos: <b>${esc(d.nombre||'')}</b>.</p>
    <form id="fid" class="form1"><div class="field"><label class="btn s upb" style="justify-self:start">Tomar o elegir foto<input type="file" id="idf" accept="image/*" style="position:absolute;opacity:0;width:1px;height:1px"></label><div id="idp"></div></div>
      <ul class="rules"><li>Que se lean tu nombre, tu CURP y se vea tu foto.</li><li>Si quieres, tapa tu domicilio. No lo necesitamos.</li><li>La ve solo quien la revisa. La borramos al terminar y guardamos nada más el resultado.</li></ul>
      <label class="chkl"><input type="checkbox" id="ida" required><span>Acepto que Rueda México use mi CURP y mi identificación para comprobar mi identidad, como dice el <a href="#privacidad" target="_blank">aviso de privacidad</a>.</span></label>
      <button class="btn p" id="idgo">Enviar a revisión</button><span class="err" id="ide" role="alert"></span></form></div>`);
  let blob=null;
  $('#idf').onchange=async()=>{const f=$('#idf').files[0];if(!f)return;$('#ide').textContent='';try{blob=await reducir(f);const u=await new Promise(r=>{const x=new FileReader();x.onload=()=>r(x.result);x.readAsDataURL(blob)});$('#idp').innerHTML=`<img src="${u}" alt="Foto elegida" style="display:block;max-width:100%;max-height:260px;border-radius:10px;margin-top:10px">`}catch(e){blob=null;$('#ide').textContent=e.message}};
  $('#fid').onsubmit=async e=>{e.preventDefault();const er=$('#ide');er.textContent='';if(!blob){er.textContent='Elige la foto de tu identificación.';return}
    $('#idgo').disabled=true;const path=`${O.user.id}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.jpg`;
    const u=await sb.storage.from('identidades').upload(path,blob,{contentType:'image/jpeg',upsert:false});
    const x=u.error?u:await sb.rpc('enviar_identidad',{p_archivo:path,p_acepta:$('#ida').checked});
    if(x.error){if(!u.error)sb.storage.from('identidades').remove([path]).catch(()=>{});$('#idgo').disabled=false;er.textContent=x.error.message;return}
    v.innerHTML=`<div class="band"><div class="wrap"><div class="auth"><h2>Recibimos tu identificación</h2><p>Una persona la va a revisar. Vuelve a entrar más tarde: cuando quede aprobada ya podrás comprar y vender.</p><p>Mientras, ve las <a href="#tienda">bicis y equipo en venta</a> o las <a href="#calendario">próximas carreras</a>.</p></div></div></div>`;window.scrollTo(0,0)};
}

/* ---------- Aviso de privacidad ---------- */
function vPrivacidad(){
  const R=(window.RM_CFG||{}).responsable||{};const f=(x,t)=>x?esc(x):`<mark>[falta: ${t}]</mark>`;
  const S=(t,b)=>`<section class="fsec"><h3>${t}</h3>${b}</section>`;
  box('privacidad',`<div style="max-width:760px"><h2>Aviso de privacidad</h2><p class="mute">Última actualización: 2 de enero de 2027.</p>
  ${S('Quién cuida tus datos',`<p><b>${f(R.nombre,'nombre del responsable')}</b> es responsable de los datos que nos das en ruedamexico.mx. Domicilio: ${f(R.domicilio,'domicilio')}. Contacto: ${f(R.correo,'correo')}.</p>`)}
  ${S('Qué datos usamos','<p>Correo, nombre, CURP (de ahí salen tu fecha de nacimiento y sexo), teléfono, ciudad y estado. Si los llenas: club, talla, foto y contacto de emergencia, y los datos de los familiares que agregues. Para comprar o vender en la tienda, también una foto de tu identificación oficial. No te pedimos datos sensibles: si tu identificación muestra alguno, tápalo.</p>')}
  ${S('Para qué los usamos','<ul class="rules"><li>Crear tu cuenta e inscribirte a las carreras que elijas.</li><li>Comprobar tu identidad y tu edad antes de que compres o vendas.</li><li>Poner en contacto a comprador y vendedor.</li><li>Atender reportes, fraudes o artículos robados.</li></ul><p>No los usamos para publicidad ni los vendemos.</p>')}
  ${S('Quién más los ve','<ul class="rules"><li>El organizador de una carrera recibe los datos de tu inscripción.</li><li>Quien tenga cuenta aprobada y toque "Contactar" en tu anuncio ve tu WhatsApp.</li><li>En tus anuncios salen tu nombre con la inicial del apellido, tu club, tu ciudad y las carreras que has corrido.</li><li>Las autoridades, si lo piden conforme a la ley.</li></ul><p>La información se guarda con Supabase, nuestro proveedor de base de datos. Si pagas en línea, Mercado Pago procesa el pago con su propio aviso.</p>')}
  ${S('Tu identificación','<p>La foto se guarda en un espacio privado que solo puede abrir quien la revisa. Se borra al terminar la revisión. Conservamos tu nombre, tu CURP, la fecha y si quedó aprobada, mientras tengas cuenta y el tiempo que la ley pida después.</p>')}
  ${S('Tus derechos',`<p>Puedes pedir ver, corregir o borrar tus datos, oponerte a que los usemos o retirar tu consentimiento. Escríbenos a ${f(R.correo,'correo')} con tu nombre y lo que necesitas. Te contestamos en un máximo de 20 días y, si procede, lo hacemos en los 15 días siguientes. Si no quedas conforme, puedes acudir a la Secretaría Anticorrupción y Buen Gobierno.</p>`)}
  ${S('Cambios a este aviso','<p>Si cambia, lo publicamos en esta misma página con su fecha.</p>')}</div>`);
}

/* ---------- Lista ---------- */
let LISTA=null;
async function cargar(force){
  if(LISTA&&!force)return LISTA;
  const r=await sb.from('articulos').select(COLS).eq('situacion','activo').gte('renovado',limite().toISOString()).order('renovado',{ascending:false}).limit(500);
  if(r.error)throw r.error;return LISTA=r.data||[];
}
const tarjeta=a=>`<a class="art" href="#articulo-${a.id}"><div class="ph">${foto(a.fotos[0])}${a.condicion==='Nuevo'?'<span class="sello">Nuevo</span>':''}</div><b class="pr">${pesos(a.precio)}</b><h3>${esc(a.titulo)}</h3><small>${esc(a.ciudad)}, ${esc(a.estado)}</small></a>`;
const F={q:'',cat:'',est:'',ord:''};
const plano=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function filtrar(l){
  const ps=plano(F.q).split(/\s+/).filter(Boolean);
  l=l.filter(a=>(!F.cat||a.categoria===F.cat)&&(!F.est||a.estado===F.est)&&ps.every(p=>plano([a.titulo,a.marca,a.categoria,a.disciplina,a.talla,a.rodada,a.descripcion,a.ciudad,a.estado].join(' ')).includes(p)));
  return F.ord==='menor'?l.sort((a,b)=>a.precio-b.precio):F.ord==='mayor'?l.sort((a,b)=>b.precio-a.precio):l;
}
async function vTienda(tab){
  if(tab==='mis')return vMis();
  const v=box('tienda','<p>Cargando…</p>');let l;
  try{l=await cargar(true)}catch(e){box('tienda','<h2>Tienda</h2><p class="empty">No pudimos abrir la tienda. Intenta de nuevo en un momento.</p>');return}
  const ests=[...new Set(l.map(a=>a.estado))].sort((a,b)=>a.localeCompare(b,'es'));if(F.est&&!ests.includes(F.est))F.est='';
  v.innerHTML=`<div class="band"><div class="wrap"><div class="head"><div><h2>Tienda ciclista</h2><p class="mute">Bicis, componentes y equipo de otros ciclistas. Publicar es gratis y no cobramos comisión.</p></div>
    <div class="acts" style="margin:0"><a class="btn p" href="#vender">Vender algo</a>${O.user?'<a class="btn s" href="#tienda/mis">Mis anuncios</a>':''}</div></div>
    ${l.length?`<div class="cats" id="tc" role="group" aria-label="Tipo de artículo">${CATS.map(c=>{const n=l.filter(a=>a.categoria===c).length;return `<button type="button" data-c="${esc(c)}" aria-pressed="${F.cat===c}"><svg viewBox="0 0 48 48" aria-hidden="true">${ICO[c]}</svg><span>${esc(c)}<small>${n===1?'1 anuncio':n?n+' anuncios':''}</small></span></button>`}).join('')}</div><div class="tfil" role="search"><input id="tq" type="search" placeholder="Buscar marca, modelo, talla o ciudad" aria-label="Buscar en la tienda" value="${esc(F.q)}">
      <select id="te" aria-label="Estado">${opts(ests,F.est,'Estado: todos')}</select>
      <select id="to" aria-label="Ordenar">${[['','Más recientes'],['menor','Precio: menor'],['mayor','Precio: mayor']].map(([k,t])=>`<option value="${k}" ${F.ord===k?'selected':''}>${t}</option>`).join('')}</select></div>
      <p class="count" id="tn" role="status"></p><div id="tl"></div>`:`<div class="empty"><p><b>La tienda acaba de abrir.</b></p><p>Publica lo que ya no usas y sé el primer anuncio que vean los ciclistas que entran a buscar carreras.</p><p><a class="btn p" href="#vender">Publicar el primer artículo</a></p></div>`}</div></div>`;
  if(!l.length)return;
  const pinta=()=>{const x=filtrar(l.slice());const ac=F.cat&&l.every(a=>a.categoria!==F.cat);$('#tn').innerHTML=`${x.length===1?'1 artículo':x.length+' artículos'}${F.cat?` en ${esc(F.cat)} · <button class="linkb" type="button" id="tx">Ver todo</button>`:''}`;const tx=$('#tx');if(tx)tx.onclick=()=>{cat('');$('#tq').focus()};$('#tl').innerHTML=x.length?`<div class="arts" style="margin-top:14px">${x.map(tarjeta).join('')}</div>`:`<p class="empty">${ac?'Todavía no hay anuncios aquí. <a href="#vender">Publica el primero</a>, es gratis.':'No hay artículos con esos filtros. Prueba con otro tipo de artículo o estado.'}</p>`};
  for(const [id,k] of [['tq','q'],['te','est'],['to','ord']])$('#'+id).addEventListener(id==='tq'?'input':'change',e=>{F[k]=e.target.value;pinta()});
  const cat=c=>{F.cat=c;$('#tc').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===c));pinta()};
  $('#tc').querySelectorAll('button').forEach(b=>b.onclick=()=>cat(F.cat===b.dataset.c?'':b.dataset.c));
  pinta();
}

/* ---------- Un artículo ---------- */
const enlace=id=>SITE+'#articulo-'+id;
const textoAnuncio=a=>`${a.condicion==='Nuevo'?'Vendo (nuevo)':'Vendo'}: ${a.titulo}\n${pesos(a.precio)}${a.negociable?' (a tratar)':''} · ${a.ciudad}, ${a.estado}\nFotos y contacto: ${enlace(a.id)}`;
const waShare=a=>'https://wa.me/?text='+encodeURIComponent(textoAnuncio(a));
async function copiar(t,ok){try{await navigator.clipboard.writeText(t);toast(ok)}catch(e){toast('No se pudo copiar')}}
const carrera=ref=>ref?(RM.carreras?RM.carreras():[]).find(r=>r.ID===ref):null;
const fcorta=f=>{const d=RM.pd(f);return `${d.getDate()} de ${RM.MES[d.getMonth()]}`};
async function vArticulo(id){
  box('articulo','<p>Cargando…</p>');
  const [ra,rv]=await Promise.all([sb.from('articulos').select(COLS).eq('id',id).maybeSingle(),sb.rpc('articulo_vendedor',{p_id:+id})]);
  if(location.hash!=='#articulo-'+id)return;
  const a=ra.data;
  if(!a){box('articulo','<h2>Este artículo ya no está</h2><p class="mute">Se vendió o su dueño lo quitó.</p><p><a class="btn p" href="#tienda">Ver la tienda</a></p>');return}
  document.title=a.titulo+' · Rueda México';
  const w=rv.data||{},mio=O.user&&O.user.id===a.owner,disp=a.situacion==='activo'&&!vencido(a);
  const c=carrera(a.carrera_ref),cv=c&&RM.pd(c.Fecha)>=new Date(new Date().toDateString())?c:null;
  const datos=[['Condición',a.condicion],['Categoría',a.categoria],['Disciplina',a.disciplina],['Marca',a.marca],['Talla',a.talla],['Rodada',a.rodada],['Envío',a.envio?'Sí, lo acuerdas con el vendedor':'Solo entrega en persona']].filter(x=>x[1]);
  const v=box('articulo',`<a class="back2" href="#tienda">← Tienda</a>
    ${mio&&a.situacion==='oculto'?'<p class="note" style="margin:0 0 16px">Tu anuncio está en revisión y nadie más lo ve. En <a href="#tienda/mis">Mis anuncios</a> está el motivo.</p>':''}
    <div class="artg">
      <div class="gal">${a.fotos.length?`<img class="main" id="gm" src="${esc(a.fotos[0])}" alt="${esc(a.titulo)}">`:''}${a.fotos.length>1?`<div class="mini">${a.fotos.map((u,i)=>`<button type="button" data-i="${i}" aria-pressed="${i===0}" aria-label="Foto ${i+1} de ${a.fotos.length}">${foto(u)}</button>`).join('')}</div>`:''}</div>
      <div class="det"><section class="fsec"><h3>Detalles</h3><dl>${datos.map(([k,x])=>`<dt>${k}</dt><dd>${esc(x)}</dd>`).join('')}</dl></section>
      ${a.descripcion?`<section class="fsec"><h3>Descripción</h3><p style="white-space:pre-line;overflow-wrap:anywhere">${esc(a.descripcion)}</p></section>`:''}
      ${cv?`<section class="fsec"><h3>Entrega en la carrera</h3><p>El vendedor va a <a href="#carrera-${esc(cv.ID)}">${esc(cv.Carrera)}</a>, el ${fcorta(cv.Fecha)} en ${esc(cv.Ciudad||cv.Estado||'')}, y te lo puede entregar ahí.</p></section>`:''}
      <section class="fsec"><h3>Compra con cuidado</h3><ul class="rules"><li>Queda en un lugar público y revisa el artículo antes de pagar.</li><li>No mandes anticipos a quien no conoces.</li><li>Si es una bici, pide la factura y compara el número de serie del cuadro.</li></ul><p class="small mute">Rueda México solo publica el anuncio. El trato, el pago y la entrega son entre ustedes.</p></section>
    </div>
    <aside class="side"><div><h2 style="font-size:28px;overflow-wrap:anywhere">${esc(a.titulo)}</h2><p class="mute">${esc(a.ciudad)}, ${esc(a.estado)} · publicado ${hace(a.renovado)}</p></div>
      <div><span class="artp">${pesos(a.precio)}</span>${a.negociable?' <span class="mute">a tratar</span>':''}</div>
      <div id="ac">${a.situacion==='vendido'?'<p class="sold">Ya se vendió</p>':mio?`<a class="btn p" href="#tienda/mis">Administrar mi anuncio</a>`:disp?'<button class="btn p" id="ab" type="button">Contactar por WhatsApp</button>':'<p class="sold">Ya no está disponible</p>'}</div><span class="err" id="ae" role="alert"></span>
      ${w.nombre?`<div class="facts"><span>Vende</span><b>${esc(w.nombre)}</b>${w.club?`<span>Club</span><b>${esc(w.club)}</b>`:''}<span>Identidad</span><b>${w.revisada?'Identificación revisada':'Sin revisar'}</b>${w.vendidos?`<span>Ventas</span><b>${w.vendidos}</b>`:''}${(w.carreras||[]).length?`<span>Ha corrido</span><b>${w.carreras.map(k=>`<a href="#carrera-O${k.id}">${esc(k.carrera)}</a>`).join('<br>')}</b>`:''}</div>`:''}
      <div class="follow"><a class="btn s sm" href="${esc(waShare(a))}" target="_blank" rel="noopener">Compartir por WhatsApp</a><button class="btn s sm" id="acp" type="button">Copiar enlace</button>${mio||!disp?'':'<button class="linkb small" id="arep" type="button">Reportar este anuncio</button>'}</div>
    </aside></div>`);
  v.querySelectorAll('.mini button').forEach(b=>b.onclick=()=>{$('#gm').src=a.fotos[+b.dataset.i];v.querySelectorAll('.mini button').forEach(x=>x.setAttribute('aria-pressed',x===b))});
  $('#acp').onclick=()=>copiar(enlace(a.id),'Enlace copiado');
  const pide=q=>{recuerda(q);$('#ac').innerHTML=q.html;const l=$('#ac a');if(l)l.focus()};
  const ab=$('#ab');if(ab)ab.onclick=async()=>{
    ab.disabled=true;$('#ae').textContent='';const q=await paso('articulo-'+a.id);if(q)return pide(q);const r=await sb.rpc('articulo_contacto',{p_id:a.id});ab.disabled=false;
    if(r.error){$('#ae').textContent=r.error.message;return}
    const t=`Hola, vi tu anuncio "${a.titulo}" en Rueda México. ¿Sigue disponible? ${enlace(a.id)}`;
    $('#ac').innerHTML=`<p style="margin-top:0">WhatsApp de ${esc(w.nombre||'el vendedor')}: <b>${esc(r.data)}</b></p><a class="btn p" href="https://wa.me/52${esc(r.data)}?text=${encodeURIComponent(t)}" target="_blank" rel="noopener">Abrir WhatsApp</a>`;$('#ac a').focus()};
  const ar=$('#arep');if(ar)ar.onclick=async()=>{if(O.user)return reportar(a);pide(await paso('articulo-'+a.id))};
}
function dialogo(html){
  const ant=document.activeElement,d=document.createElement('div');d.className='modal';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
  d.innerHTML=`<form class="card form1" style="max-width:460px;width:100%;margin:auto;background:var(--bg)">${html}</form>`;document.body.append(d);
  const cerrar=()=>{d.remove();ant&&ant.focus&&ant.focus()};d.onkeydown=e=>{if(e.key==='Escape')cerrar()};
  d.querySelector('[data-x]').onclick=cerrar;d.querySelector('input,textarea,select,button').focus();return{d,cerrar};
}
function reportar(a){
  const {d,cerrar}=dialogo(`<h3>Reportar anuncio</h3><label class="field">¿Qué pasa con este anuncio?<select id="rm1" required>${opts(['Creo que es robado','Es un fraude','No es de ciclismo','Datos o fotos falsas','Otro'],'','Elige…')}</select></label><label class="field">Cuéntanos más (opcional)<textarea id="rm2" rows="3" maxlength="400"></textarea></label><div class="acts" style="margin:0"><button class="btn p">Enviar reporte</button><button class="btn s" type="button" data-x>Cancelar</button></div><span class="err" role="alert"></span>`);
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();const r=await sb.rpc('reportar_articulo',{p_id:a.id,p_motivo:[$('#rm1').value,$('#rm2').value.trim()].filter(Boolean).join(': ')});if(r.error){d.querySelector('.err').textContent=r.error.message;return}cerrar();toast('Gracias. Lo vamos a revisar.')};
}

/* ---------- Publicar / editar ---------- */
async function reducir(file){
  let img;try{img=await createImageBitmap(file,{imageOrientation:'from-image'})}catch(e){throw new Error('No pudimos leer esa foto. Prueba con una JPG o PNG.')}
  const k=Math.min(1,1400/Math.max(img.width,img.height)),cv=document.createElement('canvas');cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);
  const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);g.drawImage(img,0,0,cv.width,cv.height);
  return new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(new Error('No pudimos preparar la foto.')),'image/jpeg',.82));
}
async function subirFoto(file){
  const b=await reducir(file),path=`${O.user.id}/tienda-${Date.now()}-${Math.random().toString(36).slice(2,8)}.jpg`;
  const r=await sb.storage.from('archivos').upload(path,b,{contentType:'image/jpeg',upsert:false,cacheControl:'31536000'});if(r.error)throw r.error;
  return sb.storage.from('archivos').getPublicUrl(path).data.publicUrl;
}
const borrarFotos=us=>{const ps=us.map(u=>(u.split('/object/public/archivos/')[1]||'')).filter(p=>p.startsWith(O.user.id+'/'));return ps.length?sb.storage.from('archivos').remove(ps).catch(()=>{}):null};
async function vVender(id){
  const yo='vender'+(id?'-'+id:'');
  box('vender','<p>Cargando…</p>');const q=await paso(yo);
  if(q){if(location.hash!=='#'+yo)return;recuerda(q);box('vender',`<div class="auth"><h2>Vende lo que ya no usas</h2><p style="margin-bottom:20px">Publicar es gratis y no cobramos comisión. El comprador te escribe directo a tu WhatsApp.</p>${q.html}</div>`);return}
  let a=null,priv={};
  if(id){const [x,p]=await Promise.all([sb.from('articulos').select(COLS).eq('id',id).eq('owner',O.user.id).maybeSingle(),sb.from('articulos_privado').select('whatsapp,serie').eq('articulo_id',id).maybeSingle()]);a=x.data;priv=p.data||{};if(!a){box('vender','<h2>No encontramos ese anuncio</h2><p><a href="#tienda/mis">Ver mis anuncios</a></p>');return}}
  const cu=(await sb.from('corredores').select('telefono,ciudad,estado').eq('cuenta',O.user.id).eq('titular',true).limit(1).maybeSingle()).data||{};
  if(location.hash!=='#'+yo)return;
  const d=a||{estado:cu.estado,ciudad:cu.ciudad};const fotos=a?a.fotos.slice():[],nuevas=[],quitadas=[];let subiendo=0;
  const v=box('vender',`<a class="back2" href="${a?'#tienda/mis':'#tienda'}">← ${a?'Mis anuncios':'Tienda'}</a><h2>${a?'Editar anuncio':'Vender un artículo'}</h2><p class="mute">Es gratis. Lo marcado con * es obligatorio.</p>
  <form id="fv" class="form1" style="max-width:820px;margin-top:18px">
    <fieldset><legend>Fotos *</legend><p class="mute small">Hasta 6. La primera es la portada. Con buena luz y mostrando los detalles se vende más rápido.</p><div class="fotos" id="vf"></div><p class="small" id="vfs" role="status"></p></fieldset>
    <fieldset><legend>Qué vendes</legend><div class="grid2">
      <label class="field full">Título *<input name="titulo" required minlength="4" maxlength="90" value="${esc(d.titulo||'')}" placeholder="Bici de ruta Trek Émonda talla 54"></label>
      <label class="field">Categoría *<select name="categoria" required>${opts(CATS,d.categoria,'Elige…')}</select></label>
      <label class="field">Condición *<select name="condicion" required>${opts(COND,d.condicion,'Elige…')}</select></label>
      <label class="field">Precio en pesos *<input name="precio" type="number" inputmode="numeric" required min="1" max="2000000" step="1" value="${d.precio?Math.round(d.precio):''}"></label>
      <label class="field">Marca<input name="marca" maxlength="60" value="${esc(d.marca||'')}"></label>
      <label class="field">Disciplina<select name="disciplina">${opts(DISC,d.disciplina,'No aplica')}</select></label>
      <label class="field">Talla<input name="talla" maxlength="30" value="${esc(d.talla||'')}" placeholder="54, M, 42…"></label>
      <label class="field" data-bici>Rodada<input name="rodada" maxlength="20" value="${esc(d.rodada||'')}" placeholder="29, 700c…"></label>
      <label class="field" data-bici>Número de serie del cuadro<input name="serie" maxlength="60" value="${esc(priv.serie||'')}" autocomplete="off"><span class="small mute">No se publica. Nos ayuda si alguien reporta una bici robada.</span></label>
      <label class="field full">Descripción<textarea name="descripcion" rows="5" maxlength="2000" placeholder="Año, componentes, kilómetros, qué detalles tiene, si incluye factura">${esc(d.descripcion||'')}</textarea></label>
      <label class="chkl full"><input type="checkbox" name="negociable" ${d.negociable?'checked':''}><span>Acepto ofertas (sale "a tratar")</span></label></div></fieldset>
    <fieldset><legend>Dónde y cómo lo entregas</legend><div class="grid2">
      <label class="field">Estado *<select name="estado" required>${opts(ESTADOS,d.estado,'Elige…')}</select></label>
      <label class="field">Ciudad *<input name="ciudad" required minlength="2" maxlength="80" value="${esc(d.ciudad||'')}"></label>
      <label class="field full">¿Vas a una carrera? Puedes entregarlo ahí<select name="carrera_ref"></select></label>
      <label class="chkl full"><input type="checkbox" name="envio" ${d.envio?'checked':''}><span>También puedo mandarlo por paquetería</span></label></div></fieldset>
    <fieldset><legend>Tu contacto</legend><label class="field">WhatsApp (10 dígitos) *<input name="whatsapp" type="tel" inputmode="numeric" required value="${esc(priv.whatsapp||cu.telefono||'')}"><span class="small mute">Solo lo ven personas con identificación aprobada que tocan "Contactar". En el anuncio salen tu nombre con la inicial del apellido, tu club y las carreras que has corrido.</span></label></fieldset>
    ${a?'':'<label class="chkl"><input type="checkbox" name="mio" required><span>El artículo es mío, no es robado y las fotos son del artículo real.</span></label>'}
    <div class="sticky-acts"><button class="btn p" id="vgo">${a?'Guardar cambios':'Publicar gratis'}</button><span class="err" id="verr" role="alert"></span></div></form>`);
  const f=$('#fv');
  const bici=()=>{const b=['Bicicletas','Cuadros'].includes(f.categoria.value);f.querySelectorAll('[data-bici]').forEach(x=>x.hidden=!(b||(f.categoria.value==='Ruedas y llantas'&&x.contains(f.rodada))))};f.categoria.addEventListener('change',bici);bici();
  const llenaCarr=()=>{const hoy=new Date(new Date().toDateString()),sel=f.carrera_ref.value||d.carrera_ref||'',e=f.estado.value;const l=(RM.carreras?RM.carreras():[]).filter(r=>r.Ficha!=='Realizada'&&RM.pd(r.Fecha)>=hoy&&(r.ID===sel||!e||r.Estado===e));
    f.carrera_ref.innerHTML=`<option value="">${l.length?'No, o todavía no sé':'No hay carreras próximas en tu estado'}</option>`+l.map(r=>`<option value="${esc(r.ID)}" ${r.ID===sel?'selected':''}>${esc(fcorta(r.Fecha))} · ${esc(r.Carrera)} (${esc(r.Ciudad||r.Estado)})</option>`).join('')};f.estado.addEventListener('change',llenaCarr);llenaCarr();
  const pintaF=()=>{$('#vf').innerHTML=fotos.map((u,i)=>`<figure>${foto(u,'Foto '+(i+1))}<div class="acc">${i?`<button type="button" class="linkb" data-p="${i}">Portada</button>`:'<b>Portada</b>'}<button type="button" class="linkb" data-q="${i}" aria-label="Quitar foto ${i+1}">Quitar</button></div></figure>`).join('')+(fotos.length+subiendo<6?`<label class="mas"><span>+ ${fotos.length?'Otra foto':'Subir fotos'}</span><input type="file" accept="image/*" multiple style="position:absolute;opacity:0;width:1px;height:1px"></label>`:'');
    $('#vf').querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{fotos.unshift(fotos.splice(+b.dataset.p,1)[0]);pintaF()});
    $('#vf').querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{quitadas.push(fotos.splice(+b.dataset.q,1)[0]);pintaF()});
    const i=$('#vf').querySelector('input');if(i)i.onchange=async()=>{const fs=[...i.files].slice(0,6-fotos.length-subiendo);if(!fs.length)return;subiendo+=fs.length;$('#vfs').className='small';$('#vfs').textContent='Subiendo fotos…';let mal='';pintaF();
      for(const x of fs){try{const u=await subirFoto(x);fotos.push(u);nuevas.push(u)}catch(e){mal=e.message||String(e)}subiendo--;if($('#vf'))pintaF()}
      const st=$('#vfs');if(st&&!subiendo){st.textContent=mal;st.className=mal?'err':'small'}}};pintaF();
  let enviando=false;
  f.onsubmit=async e=>{e.preventDefault();if(enviando)return;const err=$('#verr');err.textContent='';
    if(subiendo){err.textContent='Espera a que terminen de subir las fotos.';return}
    if(!fotos.length){err.textContent='Sube al menos una foto.';$('#vf').scrollIntoView({behavior:'smooth',block:'center'});return}
    const tel=f.whatsapp.value.replace(/\D/g,'');if(tel.length!==10){err.textContent='El WhatsApp debe tener 10 dígitos.';f.whatsapp.focus();return}
    const p={fotos,whatsapp:tel,negociable:f.negociable.checked,envio:f.envio.checked};for(const k of ['titulo','categoria','condicion','precio','marca','disciplina','talla','rodada','serie','descripcion','estado','ciudad','carrera_ref'])p[k]=f[k].value.trim();
    if(f.rodada.closest('[data-bici]').hidden)p.rodada='';if(f.serie.closest('[data-bici]').hidden)p.serie='';
    enviando=true;$('#vgo').disabled=true;const r=await sb.rpc('guardar_articulo',{p_id:a?a.id:null,p});enviando=false;$('#vgo').disabled=false;
    if(r.error){err.textContent=/violates check/i.test(r.error.message)?'Revisa los datos: hay un campo vacío o demasiado largo.':r.error.message;return}
    borrarFotos(quitadas);LISTA=null;pintaInicio();
    if(a){toast('Cambios guardados');location.hash='tienda/mis';return}
    listo({id:r.data,...p,precio:+p.precio})};
}
function listo(a){
  box('vender',`<div class="auth"><h2>Tu anuncio ya está publicado</h2><p>Compártelo en tus grupos: ahí es donde más rápido aparece comprador.</p><div class="form1" style="margin:18px 0"><a class="btn p" href="${esc(waShare(a))}" target="_blank" rel="noopener">Compartir por WhatsApp</a><button class="btn s" type="button" id="lcp">Copiar texto para Facebook</button><a class="btn s" href="#articulo-${a.id}">Ver mi anuncio</a></div><p class="mute small">Dura ${DIAS} días y lo puedes renovar gratis. Cuando lo vendas, márcalo como vendido en <a href="#tienda/mis">Mis anuncios</a>.</p></div>`);
  $('#lcp').onclick=()=>copiar(textoAnuncio(a),'Texto copiado. Pégalo en tu grupo.');window.scrollTo(0,0);
}

/* ---------- Mis anuncios ---------- */
async function vMis(){
  if(!O.user){sessionStorage.setItem('rm-next','tienda/mis');location.hash='entrar';return}
  box('tienda','<p>Cargando…</p>');const r=await sb.rpc('mis_articulos');
  if(r.error){box('tienda','<h2>Mis anuncios</h2><p class="empty">No pudimos cargar tus anuncios. Intenta de nuevo en un momento.</p>');return}
  const l=r.data||[];
  const v=box('tienda',`<a class="back2" href="#tienda">← Tienda</a><div class="head"><h2>Mis anuncios</h2><a class="btn p" href="#vender">Vender algo</a></div>
    ${l.length?l.map(a=>{const s=situ(a);return `<div class="mio">${a.fotos[0]?foto(a.fotos[0]):'<span class="sinf"></span>'}<div><h3><a href="#articulo-${a.id}">${esc(a.titulo)}</a></h3><div class="meta"><b>${pesos(a.precio)}</b><span class="rev ${SIT[s][1]}">${SIT[s][0]}</span><span>${a.interesados===1?'1 persona pidió tu contacto':`${a.interesados} personas pidieron tu contacto`}</span></div>${s==='oculto'?`<p class="err">Rueda México lo ocultó: ${esc(a.nota_admin||'en revisión')}. Escríbenos por Facebook si crees que es un error.</p>`:s==='vencido'?`<p class="small mute">Pasó ${DIAS} días publicado y ya no sale en la tienda.</p>`:''}</div>
      <div class="acts">${s==='activo'?`<button class="btn p sm" data-s="vendido" data-id="${a.id}">Ya se vendió</button><a class="btn s sm" href="${esc(waShare(a))}" target="_blank" rel="noopener">Compartir</a>`:s==='oculto'?'':`<button class="btn p sm" data-s="activo" data-id="${a.id}">${s==='vencido'?'Renovar':'Volver a publicar'}</button>`}<a class="btn s sm" href="#vender-${a.id}">Editar</a><button class="btn s sm" data-b="${a.id}">Borrar</button></div></div>`}).join(''):'<p class="empty">Aún no publicas nada. ¿Tienes una bici, unas ruedas o un casco que ya no usas?</p>'}`);
  const listoMis=async(x,t)=>{if(x.error)return toast(x.error.message);LISTA=null;toast(t);pintaInicio();vMis()};
  v.querySelectorAll('[data-s]').forEach(b=>b.onclick=async()=>{b.disabled=true;await listoMis(await sb.from('articulos').update({situacion:b.dataset.s}).eq('id',b.dataset.id),b.dataset.s==='vendido'?'¡Felicidades por la venta!':'Publicado de nuevo');b.disabled=false});
  v.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{const a=l.find(x=>x.id===+b.dataset.b);const {d,cerrar}=dialogo(`<h3>¿Borrar este anuncio?</h3><p>${esc(a.titulo)}. Se borra con sus fotos y no se puede recuperar.</p><div class="acts" style="margin:0"><button class="btn p">Borrar</button><button class="btn s" type="button" data-x>Cancelar</button></div>`);
    d.querySelector('form').onsubmit=async e=>{e.preventDefault();cerrar();const x=await sb.from('articulos').delete().eq('id',a.id);if(!x.error)borrarFotos(a.fotos);listoMis(x,'Anuncio borrado')}});
}

/* ---------- Inicio ---------- */
async function pintaInicio(){
  const el=$('#tienda-inicio');if(!el)return;let l;try{l=(await cargar(true)).slice(0,4)}catch(e){return}
  el.innerHTML=l.length?`<div class="head"><h2>Lo nuevo en la tienda</h2><div class="acts" style="margin:0"><a class="btn p" href="#vender">Vender algo</a><a class="btn s" href="#tienda">Ver toda la tienda</a></div></div><div class="arts">${l.map(tarjeta).join('')}</div>`
    :`<div class="tcta"><div><h2>Vende lo que ya no usas</h2><p>Bicis, ruedas, cascos y equipo. Publicar es gratis y no cobramos comisión.</p></div><a class="btn p" href="#vender">Publicar un artículo</a></div>`;
  $('#tiendab').hidden=false;
}

/* ---------- Administración: identificaciones por revisar ---------- */
const borraId=p=>sb.storage.from('identidades').remove([p]);
async function pintaIds(){
  const w=$('#v-admin .wrap');if(!w||!O.perfil?.es_admin)return;const r=await sb.rpc('identidades_admin');if(r.error)return;
  let el=w.querySelector('#adm-ids');if(!el){el=document.createElement('div');el.id='adm-ids';w.querySelector('h2').after(el)}
  const l=r.data||[],pend=l.filter(x=>x.estado==='pendiente'),viejas=l.filter(x=>x.estado!=='pendiente');avisoAdmin(pend.length);
  const U={};if(pend.length){const u=await sb.storage.from('identidades').createSignedUrls(pend.map(x=>x.archivo),600);for(const x of u.data||[])if(x.signedUrl)U[x.path]=x.signedUrl}
  el.innerHTML=`<h3 class="h3s">Identificaciones por revisar (${pend.length})</h3>${viejas.length?`<p class="note" style="margin:0 0 12px">Quedaron ${viejas.length} imágenes ya revisadas sin borrar. <button class="linkb" type="button" id="idlimpia" style="color:inherit">Borrarlas ahora</button></p>`:''}
    ${pend.map(x=>`<div class="rid">${U[x.archivo]?`<a href="${esc(U[x.archivo])}" target="_blank" rel="noopener"><img src="${esc(U[x.archivo])}" alt="Identificación de ${esc(x.nombre)}"></a>`:'<p class="err">La imagen ya no está. Pide otra.</p>'}<div><h3>${esc(x.nombre)}</h3><dl style="margin:8px 0 14px"><dt>CURP</dt><dd>${esc(x.curp)}</dd><dt>Nacimiento</dt><dd>${esc(x.nacimiento||'')}</dd><dt>Enviada</dt><dd>${hace(x.enviado)}</dd></dl>${x.repetido?'<p class="err">Este CURP también está en otra cuenta.</p>':''}
      <p class="small mute">Compara nombre, CURP y fecha con la foto. Si dudas del CURP, búscalo en <a href="https://www.gob.mx/curp/" target="_blank" rel="noopener">gob.mx/curp</a>.</p><div class="acts" style="margin:10px 0 0"><button class="btn p sm" data-ok="${esc(x.cuenta)}">Coincide, aprobar</button><button class="btn s sm" data-no="${esc(x.cuenta)}">Rechazar</button></div></div></div>`).join('')||'<p class="empty">No hay identificaciones pendientes.</p>'}`;
  const rev=async(c,ok,n)=>{const x=pend.find(y=>y.cuenta===c);const z=await sb.rpc('identidad_revisar',{p_cuenta:c,p_archivo:x.archivo,p_aprobar:ok,p_nota:n});if(z.error){toast(z.error.message);return}
    const b=await borraId(x.archivo);toast(b.error?'Guardado, pero la imagen no se borró':ok?'Aprobada. La imagen se borró.':'Rechazada. La imagen se borró.');pintaIds()};
  el.querySelectorAll('[data-ok]').forEach(b=>b.onclick=()=>{b.disabled=true;rev(b.dataset.ok,true,null)});
  el.querySelectorAll('[data-no]').forEach(b=>b.onclick=()=>{const {d,cerrar}=dialogo('<h3>Rechazar identificación</h3><label class="field">Motivo (lo verá la persona)<textarea id="idn" rows="3" maxlength="300" required placeholder="No se lee el CURP, manda una foto con más luz"></textarea></label><div class="acts" style="margin:0"><button class="btn p">Rechazar</button><button class="btn s" type="button" data-x>Cancelar</button></div>');
    d.querySelector('form').onsubmit=e=>{e.preventDefault();const n=$('#idn').value.trim();cerrar();rev(b.dataset.no,false,n)}});
  const li=$('#idlimpia');if(li)li.onclick=async()=>{li.disabled=true;for(const x of viejas)await borraId(x.archivo);pintaIds()};
}
const avisoAdmin=n=>{const a=$('#nav-admin');if(a)a.textContent=n?`Admin (${n})`:'Admin'};

/* ---------- Administración: se agrega al final de #admin ---------- */
async function pintaAdmin(){
  const w=$('#v-admin .wrap');if(!w||!O.perfil?.es_admin)return;const r=await sb.rpc('tienda_admin');if(r.error)return;
  let el=w.querySelector('#adm-tienda');if(!el){el=document.createElement('div');el.id='adm-tienda';w.append(el)}
  const l=(r.data||[]).sort((a,b)=>(b.reportes.length&&!b.revisado)-(a.reportes.length&&!a.revisado));
  el.innerHTML=`<h3 class="h3s">Tienda (${l.length} anuncios)</h3>${l.length?`<div class="scroll"><table class="tbl"><thead><tr><th>Anuncio</th><th>Vende</th><th>Reportes</th><th>Estado</th><th></th></tr></thead><tbody>${l.map(a=>`<tr><td><a href="#articulo-${a.id}"><b>${esc(a.titulo)}</b></a><br>${pesos(a.precio)} · ${esc(a.ciudad)}, ${esc(a.estado)}${a.serie?`<br><span class="small mute">Serie ${esc(a.serie)}</span>`:''}</td><td>${esc(a.vendedor||'—')}<br><a href="https://wa.me/52${esc(a.whatsapp)}" target="_blank" rel="noopener">WA ${esc(a.whatsapp)}</a></td><td>${a.reportes.length?a.reportes.map(x=>`<div class="err">${esc(x)}</div>`).join(''):'Ninguno'}</td><td><span class="rev ${SIT[situ(a)][1]}">${a.situacion==='oculto'?'Oculto':SIT[situ(a)][0]}</span></td><td><button class="btn s sm" data-m="${a.id}" data-o="${a.situacion==='oculto'?0:1}">${a.situacion==='oculto'?'Restaurar':'Ocultar'}</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">Todavía no hay anuncios.</p>'}`;
  const mod=async(id,o,n)=>{const x=await sb.rpc('tienda_moderar',{p_id:+id,p_ocultar:o,p_nota:n});if(x.error)return toast(x.error.message);LISTA=null;toast(o?'Anuncio oculto':'Anuncio restaurado');pintaInicio();pintaAdmin()};
  el.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{if(b.dataset.o==='0')return mod(b.dataset.m,false,null);
    const {d,cerrar}=dialogo('<h3>Ocultar anuncio</h3><label class="field">Motivo (lo verá el vendedor)<textarea id="mot" rows="3" maxlength="300" required></textarea></label><div class="acts" style="margin:0"><button class="btn p">Ocultar</button><button class="btn s" type="button" data-x>Cancelar</button></div>');
    d.querySelector('form').onsubmit=e=>{e.preventDefault();const n=$('#mot').value.trim();cerrar();mod(b.dataset.m,true,n)}});
}

const wrap=f=>async a=>{await O.ready;return f(a)};
const adm=O.VIEWS.admin;
Object.assign(O.VIEWS,{identidad:wrap(vIdentidad),privacidad:wrap(vPrivacidad),tienda:wrap(vTienda),articulo:wrap(vArticulo),vender:wrap(vVender),admin:async a=>{await adm(a);await pintaIds();await pintaAdmin()}});
document.addEventListener('DOMContentLoaded',pintaInicio);
O.ready.then(async()=>{if(O.perfil?.es_admin){const r=await sb.rpc('identidades_admin');if(!r.error)avisoAdmin((r.data||[]).filter(x=>x.estado==='pendiente').length)}}).catch(()=>{});
}
}
