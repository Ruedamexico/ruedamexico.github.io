/* Rueda México: inscripción del corredor, pase con QR y panel del evento
   (inscritos, cobro en sitio, entrega de números, lista para imprimir, resultados y reporte). */
{
const RM=window.RM,O=window.RM_ORG;
if(RM&&O&&O.sb){
const {esc,toast}=RM;const sb=O.sb;
const $=s=>document.querySelector(s);
const SITE='https://ruedamexico.mx/';
const box=(id,html)=>{const v=$('#v-'+id);v.innerHTML=`<div class="band"><div class="wrap">${html}</div></div>`;return v};
const money=n=>n==null||n===''||isNaN(n)?'—':'$'+Number(n).toLocaleString('es-MX',{maximumFractionDigits:2});
const fecha=d=>{const x=RM.pd(d);return `${x.getDate()} de ${RM.MES[x.getMonth()]} de ${x.getFullYear()}`};
const hoy=()=>{const t=new Date();return new Date(t.getFullYear(),t.getMonth(),t.getDate())};
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const hora=t=>t?new Date(t).toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'}):'';
const PAGO={efectivo:'Efectivo',transferencia:'Transferencia',cortesia:'Cortesía',mercadopago:'En línea (Mercado Pago)'};
const FN=n=>(window.RM_CFG?.url||'').replace(/\/$/,'')+'/functions/v1/'+n;
const fnPost=async(n,body,tok)=>{const h={'Content-Type':'application/json',apikey:RM_CFG.key};if(tok)h['x-rm-token']=tok;const r=await fetch(FN(n),{method:'POST',headers:h,body:JSON.stringify(body||{})});const d=await r.json().catch(()=>({}));if(!r.ok||d.error)throw new Error(d.error||'No se pudo conectar. Intenta de nuevo.');return d};
const EST={pendiente:['Por pagar','amarillo'],pagada:['Pagado','verde'],cancelada:['Cancelada','gris']};
const pill=e=>`<span class="rev ${EST[e]?.[1]||''}">${EST[e]?.[0]||esc(e)}</span>`;
const splitCats=t=>String(t||'').split(/\n|;|,(?![^(]*\))/).map(x=>x.replace(/^[\s•\-–*]+/,'').trim()).filter(x=>x&&x.length<80);
const qrSvg=(txt,cell=5)=>{if(!window.qrcode)return '';const q=qrcode(0,'M');q.addData(txt);q.make();return q.createSvgTag({cellSize:cell,margin:2,scalable:true})};
const linkInsc=id=>SITE+'#inscribir-O'+id;
const linkPase=c=>SITE+'#pase-'+c;

if(!document.getElementById('insc-css')){const st=document.createElement('style');st.id='insc-css';st.textContent=`
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:14px 0}
.kpis .card{padding:12px 14px}.kpis b{display:block;font:800 30px/1.1 "Barlow Condensed"}.kpis span{color:var(--mute);font-size:14px}
.etabs{display:flex;flex-wrap:wrap;gap:6px;margin:16px 0}.etabs a{padding:8px 14px;border-radius:999px;background:var(--card);font-weight:700;text-decoration:none;color:inherit}.etabs a.on{background:var(--rosa);color:#fff}
.tool{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin:10px 0}.tool .field{margin:0;min-width:170px;flex:1}
.tbl .n{text-align:right;white-space:nowrap}.tbl small{color:var(--mute)}
.big{font-size:22px;padding:14px 16px;border-radius:14px;border:2px solid var(--line);width:100%}
.hit{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap;padding:14px;border:1px solid var(--line);border-radius:14px;margin:8px 0;background:#fff}
.hit h3{margin:0}.hit .num{font:800 34px/1 "Barlow Condensed";min-width:70px;text-align:center}
.pase{max-width:440px;margin:0 auto;text-align:center}.pase .qr{width:240px;margin:12px auto;background:#fff;padding:6px;border-radius:12px}.pase .qr svg{width:100%;height:auto;display:block}
.pase .num{font:800 64px/1 "Barlow Condensed"}.pase dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;text-align:left;margin:14px 0}.pase dt{color:var(--mute)}.pase dd{margin:0;font-weight:600}
.scan video{width:100%;max-width:420px;border-radius:12px;background:#000}
.mcard{background:#fff;color:var(--ink,#17171c);border-radius:16px;padding:20px;max-width:520px;width:100%;max-height:90vh;overflow:auto}
.mcard h3{margin-top:0}.chk{display:flex;gap:8px;align-items:flex-start;margin:8px 0}.chk input{margin-top:4px}
.rtbl td:first-child{width:3em}
`;document.head.append(st)}

/* ---------- Ficha: botón y resultados de carreras de organizadores ---------- */
async function config(cid){const r=await sb.from('inscripcion_config').select('*').eq('carrera_id',cid).maybeSingle();return r.error?null:r.data}
async function pintaFicha(rid,root){
  if(!/^O\d+$/.test(rid))return;const cid=+rid.slice(1);
  const [cfg,res]=await Promise.all([config(cid),sb.from('resultados').select('*').eq('carrera_id',cid).order('categoria').order('pos')]);
  if(location.hash!=='#carrera-'+rid)return;
  const side=root.querySelector('.side');
  const r=await carreraPub(cid);
  if(cfg&&cfg.abierta&&r&&RM.pd(r.fecha)>=hoy()&&side){
    const h=side.querySelector('h3');const a=document.createElement('div');
    a.innerHTML=`<a class="btn p" href="#inscribir-O${cid}" style="width:100%;margin:6px 0">Inscribirme aquí</a><small>Te damos tu pase con código QR para recoger tu número.</small>`;
    side.querySelectorAll('a.btn.p').forEach(x=>{if(/Inscribirme/.test(x.textContent))x.remove()});side.querySelectorAll('small,p.insn').forEach(x=>{if(/directamente con el organizador|Por anunciar|por confirmar/i.test(x.textContent))x.remove()});
    h?h.after(a):side.prepend(a)}
  if(r&&r.demo&&!root.querySelector('.demob')){const n=document.createElement('div');n.className='note demob';n.style.margin='0 0 14px';n.innerHTML='<b>Carrera de prueba.</b> Esta cuenta está probando Rueda México: la carrera no sale en el calendario.'+(r.datos&&r.datos.ejemplo?' Los datos son de ejemplo.':'');(root.querySelector('.fgrid')||root).before(n)}
  const rows=res.data||[];const sers=window.RM_SER?await RM_SER.deCarrera(cid):[];
  const host=root.querySelector('.fgrid>div');if(!host||location.hash!=='#carrera-'+rid)return;
  const sl=sers.map(x=>`<a class="btn s sm" href="#ranking-${x.id}">Serial ${esc(x.nombre)}: fechas, ranking${x.precio!=null?" y paquete":""}</a>`).join(' ');
  if(rows.length){const s=document.createElement('section');s.className='fsec';s.id='f-ores';
    s.innerHTML=`<h2>Resultados</h2>${sl?`<p>${sl}</p>`:''}${tablaRes(rows)}`;host.prepend(s)}
  else if(sl){const s=document.createElement('section');s.className='fsec';s.innerHTML=`<p>Esta carrera es fecha de un serial. ${sl}</p>`;host.prepend(s)}
}
async function carreraPub(cid){const r=await sb.from('carreras').select('id,carrera,fecha,datos,revision,owner,demo').eq('id',cid).maybeSingle();return r.data}
function tablaRes(rows){
  const g={};for(const x of rows)(g[x.categoria||'General']??=[]).push(x);
  const ch=window.RM_SER?RM_SER.chipsCat(g):'';
  return `<div class="rbox">${ch}${Object.entries(g).map(([c,l])=>`<div data-cat="${esc(c)}"><h3 class="h3s">${esc(c)} <small class="mute">(${l.length})</small></h3><div class="scroll"><table class="tbl rtbl"><thead><tr><th>Lugar</th><th>Núm.</th><th>Nombre</th><th>Club</th><th class="n">Tiempo</th></tr></thead><tbody>${l.sort((a,b)=>(a.pos??999)-(b.pos??999)).map(x=>`<tr><td><b>${x.pos??''}</b></td><td>${x.numero??''}</td><td>${esc(x.nombre)}</td><td>${esc(x.club||'')}</td><td class="n">${esc(x.tiempo||'')}</td></tr>`).join('')}</tbody></table></div></div>`).join('')}</div>`;
}

/* ---------- Inscripción del corredor ---------- */
async function vInscribir(id){
  const cid=+id;const v=box('inscribir','<p>Cargando…</p>');
  const [car,cfg]=await Promise.all([carreraPub(cid),config(cid)]);
  if(!car){box('inscribir','<h2>No encontramos esa carrera</h2><p><a href="#calendario">Ver el calendario</a></p>');return}
  const d=car.datos||{};
  const abierta=cfg&&cfg.abierta&&car.revision==='publicada'&&RM.pd(car.fecha)>=hoy();
  const head=`<a class="back2" href="#carrera-O${cid}">← ${esc(car.carrera)}</a><h2>Inscripción: ${esc(car.carrera)}</h2><p class="mute">${fecha(car.fecha)}${d.Ciudad?' · '+esc(d.Ciudad):''}${d.Estado?', '+esc(d.Estado):''}</p>`;
  if(!abierta){box('inscribir',head+`<p class="note">La inscripción en línea de esta carrera no está abierta. ${d['Inscripción']?'Cómo inscribirte: '+esc(d['Inscripción']):'Consulta con el organizador.'}</p>`);return}
  const cats=cfg.categorias||[];const tallas=cfg.tallas||[];
  box('inscribir',head+`<div class="fgrid" style="margin-top:10px"><div id="k-box"><p>Cargando…</p></div>
  <aside class="side"><h3>Costo</h3><div class="price" style="text-align:left"><b>${money(cfg.costo)}</b>${cfg.costo_sitio?`<small>El día de la carrera: ${money(cfg.costo_sitio)}</small>`:''}</div>
    <h3>Cómo se paga</h3><p class="small">${esc(cfg.pago_instrucciones||'En efectivo, al recoger tu número.')}</p>
    <small>Al terminar te damos un pase con código QR por persona. Muéstralo al recoger el número.</small></aside></div>`);
  if(window.RM_CUENTA)await RM_CUENTA.inscribirConCuenta($('#k-box'),car,cfg);
}

/* ---------- Pase del corredor ---------- */
async function vPase(cod){
  box('pase','<p>Cargando…</p>');
  const r=await sb.rpc('mi_inscripcion',{p_codigo:cod});const p=r.data;
  if(r.error||!p){box('pase','<h2>No encontramos ese pase</h2><p class="mute">Revisa el código o pídele tu pase al organizador.</p>');return}
  const url=linkPase(p.codigo);
  const est=p.entregado?'<p class="okbox"><b>Número entregado.</b> ¡Buena carrera!</p>':p.estado==='pagada'?'<p class="okbox"><b>Pagado.</b> Muestra este código al recoger tu número.</p>':p.estado==='cancelada'?'<p class="note">Esta inscripción está cancelada.</p>':`<p class="note"><b>Pago pendiente${p.costo?': '+money(p.costo):''}.</b> ${esc(p.instrucciones||'Paga en efectivo al recoger tu número.')}</p>`;
  box('pase',`<div class="pase card"><p class="mute small" style="margin:0">Pase de inscripción</p><h2 style="margin:4px 0">${esc(p.carrera)}</h2><p class="mute">${fecha(p.fecha)}${p.hora?' · salida '+esc(p.hora)+' h':''}</p>
    <div class="qr">${qrSvg(url)}</div><p style="letter-spacing:.15em;font-weight:800;font-size:20px;margin:0">${esc(p.codigo)}</p>
    ${p.numero?`<div class="num">#${p.numero}</div><p class="mute small" style="margin:0">Tu número de competidor</p>`:'<p class="mute small">Tu número se asigna al pagar.</p>'}
    <dl><dt>Nombre</dt><dd>${esc(p.nombre)}</dd><dt>Categoría</dt><dd>${esc(p.categoria||'—')}</dd>${p.club?`<dt>Club</dt><dd>${esc(p.club)}</dd>`:''}${p.lugar||p.ciudad?`<dt>Lugar</dt><dd>${esc(p.lugar||p.ciudad)}</dd>`:''}${p.kit?`<dt>Entrega de números</dt><dd style="white-space:pre-line">${esc(p.kit)}</dd>`:''}</dl>
    ${est}<div id="pz-linea"></div>
    <p class="small mute">Toma captura de esta pantalla o guarda el enlace. Con él puedes volver a ver tu pase.</p>
    <div class="acts" style="justify-content:center"><a class="btn s sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Mi pase para '+p.carrera+': '+url)}">Mandármelo por WhatsApp</a><a class="btn s sm" href="#carrera-O${p.carrera_id}">Ver la carrera</a></div></div>`);
  if(p.estado==='pendiente'&&p.pago_linea)pagoLinea($('#pz-linea'),p);
}
async function pagoLinea(el,p){
  const precio=+(p.por_pagar||p.monto||p.costo||0);if(!(precio>0))return;
  const r=await sb.rpc('cargo_servicio',{precio});const cargo=+(r.data||0);const total=Math.round((precio+cargo)*100)/100;
  el.innerHTML=`<div class="card" style="text-align:left;margin:12px 0;border:2px solid var(--rosa)"><b style="font-size:18px">Paga en línea ahora</b>
    <p class="small mute" style="margin:4px 0 10px">Con tarjeta de débito o crédito, en OXXO o por transferencia, con Mercado Pago.</p>
    <table class="tbl" style="width:100%"><tr><td>Inscripción${p.paquete?' (todas las fechas del paquete)':''}</td><td class="n">${money(precio)}</td></tr>
    <tr><td>Cargo por servicio de pago en línea</td><td class="n">${money(cargo)}</td></tr>
    <tr><td><b>Total</b></td><td class="n"><b>${money(total)}</b></td></tr></table>
    <p class="small mute">El cargo por servicio cubre la comisión del cobro en línea para que el organizador reciba completo tu pago. Si pagas en efectivo al organizador, no hay cargo.</p>
    <button class="btn p" type="button" id="pz-btn" style="width:100%">Pagar ${money(total)} en línea</button> <span class="err" id="pz-err"></span></div>`;
  const pb=el.querySelector('#pz-btn');if(!pb)return;pb.onclick=async()=>{const b=pb;b.disabled=true;b.textContent='Abriendo Mercado Pago…';
    try{const d=await fnPost('mp-pagar',{codigo:p.codigo});location.href=d.url}catch(e){el.querySelector('#pz-err').textContent=e.message;b.disabled=false;b.textContent=`Pagar ${money(total)} en línea`}};
}

/* ---------- Panel del evento (organizador) ---------- */
let EV=null;
async function vEvento(arg){
  const [id,tab]=String(arg||'').split('/');const cid=+id;
  if(!O.user){location.hash='entrar-org';return}
  if(!EV||EV.cid!==cid){box('evento','<p>Cargando…</p>');
    const car=await carreraPub(cid);if(!car){box('evento','<h2>No encontramos esa carrera</h2><p><a href="#panel">Volver a mi panel</a></p>');return}
    EV={cid,car,tab:tab||'inscritos',q:'',cat:'',est:'',lst:{cat:'',pend:true,orden:'numero'},prev:null}}
  await cargar();
  if(tab)EV.tab=tab;
  if(!EV.cfg&&EV.tab!=='ajustes')EV.tab='ajustes';
  pinta();
}
async function cargar(){
  const [cfg,ins,res]=await Promise.all([config(EV.cid),sb.from('inscripciones').select('*').eq('carrera_id',EV.cid).order('creado'),sb.from('resultados').select('*').eq('carrera_id',EV.cid).order('categoria').order('pos')]);
  EV.cfg=cfg;EV.ins=ins.data||[];EV.res=res.data||[];if(ins.error)EV.err=ins.error.message;
}
const TABS=[['inscritos','Inscritos'],['entrega','Entrega de números'],['lista','Lista para imprimir'],['resultados','Resultados'],['serial','Serial y puntos'],['reporte','Reporte de ingresos'],['ajustes','Ajustes de inscripción']];
const activos=()=>EV.ins.filter(x=>x.estado!=='cancelada');
const cats=()=>{const s=new Set([...(EV.cfg?.categorias||[]),...EV.ins.map(x=>x.categoria).filter(Boolean)]);return [...s]};
function pinta(){
  const c=EV.car;
  const v=box('evento',`<a class="back2" href="#panel">← Mi panel</a><h2 style="margin-bottom:2px">${esc(c.carrera)}</h2><p class="mute" style="margin-top:0">${fecha(c.fecha)}${EV.cfg?` · Inscripción en línea ${EV.cfg.abierta?'<b class="ok">abierta</b>':'cerrada'}`:''}</p>
    ${EV.err?`<p class="err">${esc(EV.err)}</p>`:''}
    <nav class="etabs">${TABS.map(([k,l])=>`<a href="#evento-${EV.cid}/${k}" class="${EV.tab===k?'on':''}">${l}</a>`).join('')}</nav><div id="etab"></div>`);
  ({inscritos:tInscritos,entrega:tEntrega,lista:tLista,resultados:tResultados,serial:el=>window.RM_SER?RM_SER.orgSerial(el,EV.cid,EV.car.carrera):(el.textContent='Recarga la página'),reporte:tReporte,ajustes:tAjustes})[EV.tab](v.querySelector('#etab'));
}
const kpis=()=>{const a=activos(),p=a.filter(x=>x.estado==='pagada');const por=a.filter(x=>x.estado==='pendiente');
  return `<div class="kpis"><div class="card"><b>${a.length}</b><span>inscritos</span></div><div class="card"><b>${p.length}</b><span>pagados</span></div><div class="card"><b>${money(por.reduce((s,x)=>s+(+x.monto||+EV.cfg?.costo||0),0))}</b><span>por cobrar (${por.length})</span></div><div class="card"><b>${a.filter(x=>x.entregado).length}</b><span>números entregados</span></div><div class="card"><b>${money(p.reduce((s,x)=>s+(+x.monto||0),0))}</b><span>ingresos</span></div></div>`};

function tInscritos(el){
  const cs=cats();
  el.innerHTML=kpis()+`<div class="tool"><label class="field">Buscar<input id="e-q" value="${esc(EV.q)}" placeholder="Nombre, número, club o código"></label>
    <label class="field">Categoría<select id="e-cat"><option value="">Todas</option>${cs.map(x=>`<option ${x===EV.cat?'selected':''}>${esc(x)}</option>`).join('')}</select></label>
    <label class="field">Estado<select id="e-est"><option value="">Todos</option>${Object.entries(EST).map(([k,[l]])=>`<option value="${k}" ${k===EV.est?'selected':''}>${l}</option>`).join('')}</select></label>
    <button class="btn p" id="e-nuevo" type="button">Inscribir en sitio</button><button class="btn s" id="e-csv" type="button">Descargar (Excel)</button></div>
    <div class="scroll"><table class="tbl"><thead><tr><th>Núm.</th><th>Nombre</th><th>Categoría</th><th>Estado</th><th>Pago</th><th></th></tr></thead><tbody id="e-rows"></tbody></table></div>
    <p class="mute small">Las inscripciones en línea llegan solas a esta lista. Enlace para tus redes: <a href="${linkInsc(EV.cid)}" target="_blank" rel="noopener">${linkInsc(EV.cid)}</a></p>`;
  const rows=()=>{const q=norm(EV.q);const l=EV.ins.filter(x=>(!EV.cat||x.categoria===EV.cat)&&(!EV.est||x.estado===EV.est)&&(!q||norm([x.nombre,x.club,x.codigo,x.numero,x.telefono].join(' ')).includes(q)));
    $('#e-rows').innerHTML=l.length?l.map(x=>`<tr><td><b>${x.numero??'—'}</b></td><td><b>${esc(x.nombre)}</b><br><small>${esc([x.club,x.telefono,x.talla&&'Talla '+x.talla].filter(Boolean).join(' · '))}${x.origen==='en_sitio'?' · en sitio':''}${x.paquete?' · <b>paquete del serial</b>':''}</small></td><td>${esc(x.categoria||'')}</td><td>${pill(x.estado)}${x.entregado?'<br><small>✓ número entregado</small>':''}</td><td>${x.estado==='pagada'?`${money(x.monto)}<br><small>${PAGO[x.forma_pago]||''}</small>`:''}</td><td class="n">${x.estado==='pendiente'?`<button class="btn p sm" data-cobrar="${x.id}">Cobrar</button> `:''}<button class="btn s sm" data-edit="${x.id}">Editar</button></td></tr>`).join(''):`<tr><td colspan="6" class="mute">${EV.ins.length?'Nadie coincide con la búsqueda.':'Aún no hay inscritos. Comparte tu enlace o inscribe en sitio.'}</td></tr>`;
    el.querySelectorAll('[data-cobrar]').forEach(b=>b.onclick=()=>cobrar(byId(b.dataset.cobrar),false));
    el.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editar(byId(b.dataset.edit)))};
  rows();
  $('#e-q').oninput=e=>{EV.q=e.target.value;rows()};$('#e-cat').onchange=e=>{EV.cat=e.target.value;rows()};$('#e-est').onchange=e=>{EV.est=e.target.value;rows()};
  $('#e-nuevo').onclick=()=>editar(null);$('#e-csv').onclick=csv;
}
const byId=id=>EV.ins.find(x=>String(x.id)===String(id));
function modal(html){const d=document.createElement('div');d.className='modal';d.innerHTML=`<div class="mcard">${html}</div>`;document.body.append(d);d.onclick=e=>{if(e.target===d)close()};const close=()=>{d.dispatchEvent(new Event('cerrar'));d.remove()};d.close=close;return d}
async function guardar(id,cambios){const r=id?await sb.from('inscripciones').update(cambios).eq('id',id).select().single():await sb.from('inscripciones').insert({carrera_id:EV.cid,...cambios}).select().single();
  if(r.error){toast(/numero/.test(r.error.message)?'Ese número ya lo tiene otro corredor.':r.error.message);return null}
  const i=EV.ins.findIndex(x=>x.id===r.data.id);if(i>=0)EV.ins[i]=r.data;else EV.ins.push(r.data);return r.data}
async function cobrar(x,entregar){
  let her=[];if(x.paquete){const r=await sb.from('inscripciones').select('id,carrera_id,monto,estado').eq('paquete',x.paquete);her=(r.data||[]).filter(y=>y.id!==x.id&&y.estado==='pendiente')}
  const def0=x.monto??(RM.pd(EV.car.fecha)<=hoy()&&EV.cfg?.costo_sitio?EV.cfg.costo_sitio:EV.cfg?.costo);
  const def=her.length?Number(def0||0)+her.reduce((t,y)=>t+(+y.monto||0),0):def0;
  const d=modal(`<h3>Cobrar a ${esc(x.nombre)}</h3><p class="mute">${esc(x.categoria||'')}</p>${her.length?`<p class="note">Se inscribió con <b>paquete del serial</b>: cobra el paquete completo. Se marcan pagadas sus ${her.length+1} fechas.</p>`:''}<form class="form1"><div class="grid2">
    <label class="field">Monto<input id="m-monto" type="number" min="0" step="any" value="${def??''}"></label>
    <label class="field">Forma de pago<select id="m-forma">${Object.entries(PAGO).map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select></label>
    <label class="field">Número de competidor<input id="m-num" type="number" min="1" value="${x.numero??''}" placeholder="Siguiente libre"></label></div>
    <label class="chk"><input type="checkbox" id="m-ent" ${entregar?'checked':''}><span>Entregar el número ahora</span></label>
    <div class="acts" style="margin:0"><button class="btn p">Cobrar</button><button class="btn s" type="button" data-x>Cancelar</button></div></form>`);
  d.querySelector('[data-x]').onclick=d.close;
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();const num=d.querySelector('#m-num').value;const forma=d.querySelector('#m-forma').value;
    const tot=forma==='cortesia'?0:Number(d.querySelector('#m-monto').value||0);const parte=her.length?Math.round(tot/(her.length+1)*100)/100:tot;
    if(her.length){const u=await sb.from('inscripciones').update({estado:'pagada',forma_pago:forma,monto:parte}).in('id',her.map(y=>y.id));if(u.error){toast(u.error.message);return}}
    const r=await guardar(x.id,{estado:'pagada',forma_pago:forma,monto:parte,numero:num?+num:null,entregado:d.querySelector('#m-ent').checked||x.entregado});
    if(r){d.close();toast(`Cobrado. Número ${r.numero}`);pinta()}};
}
function editar(x){
  const n=!x;x=x||{};const cs=cats();const ts=EV.cfg?.tallas||[];
  const d=modal(`<h3>${n?'Inscribir en sitio':'Editar inscripción'}</h3>${n?'':`<p class="mute small">Código ${esc(x.codigo)} · <a href="#pase-${esc(x.codigo)}" target="_blank">ver pase</a></p>`}<form class="form1"><div class="grid2">
    <label class="field full">Nombre completo *<input id="m-nombre" required value="${esc(x.nombre||'')}"></label>
    <label class="field">Rama<select id="m-sexo"><option value="">—</option>${['Varonil','Femenil'].map(o=>`<option ${o===x.sexo?'selected':''}>${o}</option>`).join('')}</select></label>
    <label class="field">Fecha de nacimiento<input id="m-nac" type="date" value="${esc(x.nacimiento||'')}"></label>
    <label class="field">Categoría<input id="m-cat" list="m-cats" value="${esc(x.categoria||'')}"><datalist id="m-cats">${cs.map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label>
    <label class="field">Club<input id="m-club" value="${esc(x.club||'')}"></label>
    <label class="field">Talla<input id="m-talla" list="m-tallas" value="${esc(x.talla||'')}"><datalist id="m-tallas">${ts.map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label>
    <label class="field">WhatsApp<input id="m-tel" type="tel" value="${esc(x.telefono||'')}"></label>
    <label class="field">Número<input id="m-num" type="number" min="1" value="${x.numero??''}" placeholder="${n?'Siguiente libre al pagar':''}"></label>
    ${n?`<label class="field">Pago<select id="m-forma"><option value="efectivo">Ya pagó en efectivo</option><option value="transferencia">Ya pagó por transferencia</option><option value="cortesia">Cortesía</option><option value="">Aún no paga</option></select></label>
    <label class="field">Monto<input id="m-monto" type="number" min="0" step="any" value="${EV.cfg?.costo_sitio??EV.cfg?.costo??''}"></label>`:
    `<label class="field">Estado<select id="m-est">${Object.entries(EST).map(([k,[l]])=>`<option value="${k}" ${k===x.estado?'selected':''}>${l}</option>`).join('')}</select></label>
    <label class="field">Monto<input id="m-monto" type="number" min="0" step="any" value="${x.monto??''}"></label>`}</div>
    <label class="chk"><input type="checkbox" id="m-ent" ${x.entregado||n?'checked':''}><span>Número entregado</span></label>
    <div class="acts" style="margin:0"><button class="btn p">Guardar</button><button class="btn s" type="button" data-x>Cerrar</button></div></form>`);
  d.querySelector('[data-x]').onclick=d.close;
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();const g=k=>d.querySelector('#m-'+k)?.value.trim()||null;
    const o={nombre:g('nombre'),sexo:g('sexo'),nacimiento:g('nac'),categoria:g('cat'),club:g('club'),talla:g('talla'),telefono:(g('tel')||'').replace(/\D/g,'')||null,numero:g('num')?+g('num'):null,entregado:d.querySelector('#m-ent').checked,monto:g('monto')==null?null:Number(g('monto'))};
    if(n){const f=g('forma');o.origen='en_sitio';if(f){o.estado='pagada';o.forma_pago=f;if(f==='cortesia')o.monto=0}else{o.estado='pendiente';o.entregado=false}}
    else{o.estado=g('est');if(o.estado!=='pagada')o.entregado=o.entregado&&o.estado!=='cancelada'}
    const r=await guardar(x.id,o);if(r){d.close();toast(n?`Inscrito${r.numero?' con el número '+r.numero:''}`:'Guardado');pinta()}};
}
function csv(){
  const H=['Número','Nombre','CURP','Rama','Nacimiento','Categoría','Club','Talla','WhatsApp','Correo','Ciudad','Estado','Forma de pago','Monto','Entregado','Origen','Código','Inscrito el'];
  const L=EV.ins.map(x=>[x.numero,x.nombre,x.curp,x.sexo,x.nacimiento,x.categoria,x.club,x.talla,x.telefono,x.correo,x.ciudad,EST[x.estado]?.[0],PAGO[x.forma_pago],x.monto,x.entregado?'Sí':'No',x.origen==='en_sitio'?'En sitio':'En línea',x.codigo,new Date(x.creado).toLocaleString('es-MX')]);
  const s='﻿'+[H,...L].map(r=>r.map(c=>{c=c??'';c=String(c);return /[",;\n]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c}).join(',')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'text/csv;charset=utf-8'}));a.download=`inscritos-${EV.car.carrera.replace(/[^\w]+/g,'-').slice(0,40)}.csv`;a.click();
}

function tEntrega(el){
  const a=activos();
  el.innerHTML=`<p><b>${a.filter(x=>x.entregado).length}</b> de ${a.length} números entregados.</p>
    <div class="tool"><input class="big" id="e-busca" placeholder="Escribe nombre, número o código del pase" autocomplete="off" value="${esc(EV.qe||'')}"><button class="btn p" id="e-scan" type="button">Escanear QR del pase</button></div>
    <div id="e-hits"></div>`;
  const hits=()=>{const q=norm(EV.qe);const h=$('#e-hits');if(!q){h.innerHTML='<p class="mute">Busca al corredor o escanea el código de su pase.</p>';return}
    const l=a.filter(x=>norm([x.nombre,x.codigo,x.numero,x.club].join(' ')).includes(q)||String(x.numero)===q||x.codigo===q.toUpperCase()).slice(0,8);
    h.innerHTML=l.length?l.map(x=>`<div class="hit">${x.foto?`<img data-foto="${esc(x.foto)}" alt="" style="width:64px;height:64px;border-radius:50%;object-fit:cover;background:var(--card)">`:''}<div class="num">${x.numero??'—'}</div><div style="flex:1;min-width:180px"><h3>${esc(x.nombre)}</h3><div class="meta">${esc(x.categoria||'')}${x.club?' · '+esc(x.club):''}${x.talla?' · Talla '+esc(x.talla):''} ${pill(x.estado)}</div></div>
      <div>${x.entregado?`<span class="ok">✓ Entregado ${hora(x.entregado_en)}</span> <button class="btn s sm" data-des="${x.id}">Deshacer</button>`:x.estado==='pendiente'?`<button class="btn p" data-cob="${x.id}">Cobrar y entregar</button>`:`<button class="btn p" data-ent="${x.id}">Entregar número ${x.numero??''}</button>`}</div></div>`).join(''):`<p class="mute">No encontramos a nadie. <button class="linkb" id="e-alta" type="button">Inscribirlo en sitio</button></p>`;
    h.querySelectorAll('[data-ent]').forEach(b=>b.onclick=async()=>{if(await guardar(b.dataset.ent,{entregado:true})){toast('Número entregado');EV.qe='';pinta();$('#e-busca').focus()}});
    h.querySelectorAll('[data-des]').forEach(b=>b.onclick=async()=>{if(await guardar(b.dataset.des,{entregado:false}))pinta()});
    h.querySelectorAll('[data-cob]').forEach(b=>b.onclick=()=>cobrar(byId(b.dataset.cob),true));
    const al=$('#e-alta');if(al)al.onclick=()=>editar(null);
    const fs=[...h.querySelectorAll('[data-foto]')];if(fs.length&&window.RM_CUENTA)RM_CUENTA.urls(fs.map(i=>i.dataset.foto)).then(U=>fs.forEach(i=>{if(U[i.dataset.foto])i.src=U[i.dataset.foto]}))};
  hits();const bi=$('#e-busca');bi.oninput=e=>{EV.qe=e.target.value;hits()};bi.focus();
  $('#e-scan').onclick=()=>escanear(code=>{EV.qe=code;bi.value=code;hits()});
}
function cargaJsQR(){return window.jsQR?Promise.resolve():new Promise((ok,ko)=>{const s=document.createElement('script');s.src='js/jsQR-1.4.0.js';s.onload=ok;s.onerror=ko;document.head.append(s)})}
async function escanear(cb){
  const d=modal(`<h3>Escanear pase</h3><div class="scan"><video playsinline muted></video></div><p class="mute small" id="sc-st">Apunta la cámara al código QR del pase.</p><button class="btn s" type="button" data-x>Cerrar</button>`);
  let stream=null,run=true;d.addEventListener('cerrar',()=>{run=false;stream&&stream.getTracks().forEach(t=>t.stop())});d.querySelector('[data-x]').onclick=d.close;
  try{await cargaJsQR();stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false})}catch(e){d.querySelector('#sc-st').textContent='No se pudo abrir la cámara. Da permiso a la cámara en tu navegador, o escribe el código.';return}
  const vid=d.querySelector('video');vid.srcObject=stream;await vid.play().catch(()=>{});
  const cv=document.createElement('canvas');const cx=cv.getContext('2d',{willReadFrequently:true});
  const tick=()=>{if(!run)return;if(vid.readyState>=2){const w=vid.videoWidth,h=vid.videoHeight,k=Math.min(1,640/w);cv.width=w*k;cv.height=h*k;cx.drawImage(vid,0,0,cv.width,cv.height);
      const q=window.jsQR(cx.getImageData(0,0,cv.width,cv.height).data,cv.width,cv.height,{inversionAttempts:'dontInvert'});
      if(q&&q.data){const m=/pase-([A-Za-z0-9]{6,12})/.exec(q.data)||/^([A-Za-z0-9]{6,12})$/.exec(q.data.trim());if(m){d.close();cb(m[1].toUpperCase());return}}}
    requestAnimationFrame(tick)};
  tick();
}

function tLista(el){
  const o=EV.lst;const cs=cats();
  el.innerHTML=`<p class="mute">Lista por categoría para pasar lista o entregar números. Se abre lista para imprimir o guardar como PDF.</p>
    <div class="tool"><label class="field">Categoría<select id="l-cat"><option value="">Todas (una hoja por categoría)</option>${cs.map(c=>`<option ${c===o.cat?'selected':''}>${esc(c)}</option>`).join('')}</select></label>
    <label class="field">Ordenar por<select id="l-ord"><option value="numero" ${o.orden==='numero'?'selected':''}>Número</option><option value="nombre" ${o.orden==='nombre'?'selected':''}>Nombre</option></select></label>
    <label class="chk" style="align-self:center"><input type="checkbox" id="l-pend" ${o.pend?'checked':''}><span>Incluir los que no han pagado</span></label>
    <button class="btn p" id="l-imp" type="button">Imprimir lista</button></div><div id="l-prev"></div>`;
  const grupos=()=>{const l=activos().filter(x=>(o.pend||x.estado==='pagada')&&(!o.cat||x.categoria===o.cat));const g={};for(const x of l)(g[x.categoria||'Sin categoría']??=[]).push(x);
    for(const k in g)g[k].sort(o.orden==='nombre'?(a,b)=>a.nombre.localeCompare(b.nombre,'es'):(a,b)=>(a.numero??1e9)-(b.numero??1e9)||a.nombre.localeCompare(b.nombre,'es'));
    return Object.entries(g).sort((a,b)=>a[0].localeCompare(b[0],'es'))};
  const tabla=(c,l)=>`<h3 class="h3s">${esc(c)} <small class="mute">(${l.length})</small></h3><table class="tbl"><thead><tr><th style="width:2.2em">✓</th><th>Núm.</th><th>Nombre</th><th>Club</th><th>Talla</th><th>Pago</th><th style="width:28%">Firma</th></tr></thead><tbody>${l.map(x=>`<tr><td>☐</td><td><b>${x.numero??''}</b></td><td>${esc(x.nombre)}</td><td>${esc(x.club||'')}</td><td>${esc(x.talla||'')}</td><td>${x.estado==='pagada'?'Pagado':'<b>Por pagar</b>'}</td><td></td></tr>`).join('')}</tbody></table>`;
  const prev=()=>{const g=grupos();$('#l-prev').innerHTML=g.length?g.map(([c,l])=>tabla(c,l)).join(''):'<p class="mute">No hay inscritos con estos filtros.</p>'};prev();
  $('#l-cat').onchange=e=>{o.cat=e.target.value;prev()};$('#l-ord').onchange=e=>{o.orden=e.target.value;prev()};$('#l-pend').onchange=e=>{o.pend=e.target.checked;prev()};
  $('#l-imp').onclick=()=>{const g=grupos();const w=window.open('','_blank');if(!w){toast('Permite ventanas emergentes para imprimir');return}
    w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Lista ${esc(EV.car.carrera)}</title><style>body{font:14px/1.35 system-ui,sans-serif;margin:24px;color:#111}h1{font-size:20px;margin:0}h3{margin:18px 0 6px;font-size:17px}.sec{page-break-after:always}.sec:last-child{page-break-after:auto}table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:6px 6px;text-align:left}th{background:#eee}small{color:#555}</style></head><body>${g.map(([c,l])=>`<div class="sec"><h1>${esc(EV.car.carrera)}</h1><small>${fecha(EV.car.fecha)} · Rueda México</small>${tabla(c,l).replace(/class="[^"]*"/g,'')}</div>`).join('')||'<p>Sin inscritos.</p>'}<script>onload=()=>setTimeout(()=>print(),200)<\/script></body></html>`);w.document.close()};
}

/* Resultados: pegar desde Excel / CSV o capturar en meta */
const HDR={pos:/^(lugar|pos|posicion|puesto|lug)/,numero:/^(num|no\b|no\.|numero|dorsal|#)/,nombre:/^(nombre|corredor|competidor|atleta|ciclista)/,categoria:/^(cat)/,club:/^(club|equipo|team)/,tiempo:/^(tiempo|time|crono)/};
function parsear(txt){
  const lines=String(txt||'').replace(/\r/g,'').split('\n').filter(l=>l.trim());if(!lines.length)return[];
  const sep=lines[0].includes('\t')?'\t':(lines[0].split(';').length>lines[0].split(',').length?';':',');
  const split=l=>{if(sep==='\t')return l.split('\t');const out=[];let cur='',q=false;for(const ch of l){if(ch==='"'){q=!q;continue}if(ch===sep&&!q){out.push(cur);cur=''}else cur+=ch}out.push(cur);return out};
  let rows=lines.map(l=>split(l).map(c=>c.trim()));
  let map=['pos','numero','nombre','categoria','club','tiempo'];
  const h=rows[0].map(norm);const det=h.map(c=>Object.keys(HDR).find(k=>HDR[k].test(c))||null);
  if(det.filter(Boolean).length>=2){map=det;rows=rows.slice(1)}
  const byNum=Object.fromEntries(EV.ins.filter(x=>x.numero!=null).map(x=>[String(x.numero),x]));
  let out=rows.map(r=>{const o={};map.forEach((k,i)=>{if(k&&r[i]!=null&&r[i]!=='')o[k]=r[i]});
    if(o.numero&&!/^\d+$/.test(o.numero))o.numero=o.numero.replace(/\D/g,'')||null;
    const ins=o.numero&&byNum[o.numero];if(ins){o.nombre=o.nombre||ins.nombre;o.categoria=o.categoria||ins.categoria;o.club=o.club||ins.club}
    o.pos=o.pos&&/\d/.test(o.pos)?parseInt(o.pos.replace(/\D/g,'')):null;return o}).filter(o=>o.nombre);
  const cnt={};for(const o of out){const c=o.categoria||'General';cnt[c]=(cnt[c]||0)+1;if(o.pos==null)o.pos=cnt[c]}
  return out.map(o=>({categoria:o.categoria||null,pos:o.pos,numero:o.numero?+o.numero:null,nombre:o.nombre,club:o.club||null,tiempo:o.tiempo||null}));
}
function tResultados(el){
  const META='rm-meta-'+EV.cid;const mt=JSON.parse(localStorage.getItem(META)||'{"ini":null,"l":[]}');
  el.innerHTML=`${EV.res.length?`<div class="okbox" style="margin:10px 0"><b>Resultados publicados: ${EV.res.length} corredores en ${new Set(EV.res.map(x=>x.categoria||'General')).size} categorías.</b> Ya salen en tu ficha: <a href="#carrera-O${EV.cid}">ver</a>. ¿Es fecha de un serial? Mira la suma de puntos en <a href="#evento-${EV.cid}/serial">Serial y puntos</a>.</div>
    <h3 class="h3s">Resultados por categoría</h3><p class="small mute">Toca una categoría para ver solo esa.</p>${tablaRes(EV.res)}`:''}
    <details id="r-sub" style="margin-top:18px" ${EV.res.length&&!EV.prev?'':'open'}><summary><b>${EV.res.length?'Volver a subir o corregir resultados':'Subir resultados'}</b></summary>
    <div class="grid2"><div class="card"><h3>Opción 1: pegar desde Excel</h3><p class="small mute">Selecciona en tu Excel las columnas <b>Lugar, Número, Nombre, Categoría, Club, Tiempo</b> (con o sin encabezados), cópialas y pégalas aquí. Si solo pones el número, tomamos nombre y categoría de tus inscritos.</p>
      <textarea id="r-txt" rows="7" style="width:100%" placeholder="1	23	Juan Pérez	Élite	Club X	1:45:10"></textarea>
      <div class="acts" style="margin:8px 0 0"><label class="btn s sm upb">O sube un archivo CSV<input type="file" id="r-file" accept=".csv,.txt,.tsv,text/csv" hidden></label><button class="btn p sm" id="r-ver" type="button">Revisar</button></div></div>
    <div class="card"><h3>Opción 2: capturar llegadas en la meta</h3><p class="small mute">Da clic en <b>Arranque</b> al dar la salida. Cuando llegue cada corredor, escribe su número y da Enter: guardamos su tiempo y su lugar en su categoría.</p>
      <div class="tool"><button class="btn ${mt.ini?'s':'p'} sm" id="r-ini" type="button">${mt.ini?'Arranque: '+hora(mt.ini):'Arranque'}</button><input id="r-num" type="number" inputmode="numeric" placeholder="Número que llega" class="big" style="max-width:220px" ${mt.ini?'':'disabled'}></div>
      <p class="small">${mt.l.length} llegadas capturadas. ${mt.l.length?'<button class="linkb" id="r-usar" type="button">Pasarlas a la revisión</button> · <button class="linkb" id="r-borra" type="button">Borrar captura</button>':''}</p></div></div>
    ${EV.res.length?`<p><button class="btn s sm" id="r-del" type="button">Borrar resultados publicados</button></p>`:''}</details>
    <div id="r-prev"></div>`;
  const prev=rows=>{EV.prev=rows;const p=$('#r-prev');if(!rows||!rows.length){p.innerHTML=rows?'<p class="err">No encontramos filas con nombre. Revisa que copiaste las columnas.</p>':'';return}
    p.innerHTML=`<h3 class="h3s">Revisión: ${rows.length} corredores</h3>${tablaRes(rows)}<p class="acts"><button class="btn p" id="r-pub" type="button">Publicar resultados</button><button class="btn s" id="r-can" type="button">Descartar</button></p>`;
    $('#r-can').onclick=()=>prev(null);
    $('#r-pub').onclick=async()=>{const b=$('#r-pub');b.disabled=true;const d=await sb.from('resultados').delete().eq('carrera_id',EV.cid);if(d.error){toast(d.error.message);b.disabled=false;return}
      const r=await sb.from('resultados').insert(rows.map(x=>({...x,carrera_id:EV.cid}))).select();if(r.error){toast(r.error.message);b.disabled=false;return}
      EV.res=r.data;EV.prev=null;toast('Resultados publicados');pinta()};
    p.scrollIntoView({behavior:'smooth'})};
  if(EV.prev)prev(EV.prev);
  $('#r-ver').onclick=()=>prev(parsear($('#r-txt').value));
  $('#r-file').onchange=async e=>{const f=e.target.files[0];if(!f)return;const t=await f.text();$('#r-txt').value=t;prev(parsear(t))};
  const save=()=>localStorage.setItem(META,JSON.stringify(mt));
  $('#r-ini').onclick=()=>{if(mt.ini&&!confirmar('¿Reiniciar el arranque? Las llegadas capturadas se conservan.'))return;mt.ini=Date.now();save();pinta()};
  const ni=$('#r-num');ni.onkeydown=e=>{if(e.key!=='Enter')return;e.preventDefault();const n=ni.value.trim();if(!n)return;
    if(mt.l.some(x=>x.n===n)){toast('El número '+n+' ya llegó');ni.value='';return}
    mt.l.push({n,t:Date.now()});save();const ins=EV.ins.find(x=>String(x.numero)===n);toast(`${n} ${ins?ins.nombre:''}: ${dur(Date.now()-mt.ini)}`);ni.value='';
    el.querySelector('.card:nth-child(2) p.small:last-child').firstChild.textContent=mt.l.length+' llegadas capturadas. '};
  if(mt.ini)ni.focus();
  const u=$('#r-usar');if(u)u.onclick=()=>prev(parsear(['Número\tTiempo',...mt.l.map(x=>`${x.n}\t${dur(x.t-mt.ini)}`)].join('\n')));
  const bo=$('#r-borra');if(bo)bo.onclick=()=>{mt.ini=null;mt.l=[];save();pinta()};
  const de=$('#r-del');if(de)de.onclick=async()=>{const r=await sb.from('resultados').delete().eq('carrera_id',EV.cid);if(r.error)return toast(r.error.message);EV.res=[];toast('Resultados borrados');pinta()};
}
const confirmar=m=>window.confirm(m);
const dur=ms=>{const s=Math.max(0,Math.round(ms/1000));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return `${h}:${String(m).padStart(2,'0')}:${String(x).padStart(2,'0')}`};

function tReporte(el){
  const a=activos(),p=a.filter(x=>x.estado==='pagada');const tot=p.reduce((s,x)=>s+(+x.monto||0),0);
  const por=k=>{const g={};for(const x of a){const c=x[k]||(k==='club'?'Sin club':'—');(g[c]??={n:0,p:0,m:0});g[c].n++;if(x.estado==='pagada'){g[c].p++;g[c].m+=+x.monto||0}}return Object.entries(g).sort((x,y)=>y[1].m-x[1].m||y[1].n-x[1].n)};
  const formas={};for(const x of p){const f=PAGO[x.forma_pago]||'Sin dato';(formas[f]??={n:0,m:0});formas[f].n++;formas[f].m+=+x.monto||0}
  const ts=[...new Set(a.map(x=>x.talla).filter(Boolean))].sort();const cs=cats();
  const dias={};for(const x of a){const d=new Date(x.creado).toLocaleDateString('es-MX',{day:'numeric',month:'short'});dias[d]=(dias[d]||0)+1}
  el.innerHTML=kpis()+`<div class="grid2"><div class="card"><h3>Ingresos por forma de pago</h3><table class="tbl"><tbody>${Object.entries(formas).map(([f,o])=>`<tr><td>${f}</td><td class="n">${o.n}</td><td class="n"><b>${money(o.m)}</b></td></tr>`).join('')||'<tr><td class="mute">Sin pagos todavía.</td></tr>'}<tr><td><b>Total</b></td><td class="n">${p.length}</td><td class="n"><b>${money(tot)}</b></td></tr></tbody></table></div>
    <div class="card"><h3>Inscripciones</h3><table class="tbl"><tbody><tr><td>En línea</td><td class="n">${a.filter(x=>x.origen==='en_linea').length}</td></tr><tr><td>En sitio</td><td class="n">${a.filter(x=>x.origen==='en_sitio').length}</td></tr><tr><td>Canceladas</td><td class="n">${EV.ins.length-a.length}</td></tr></tbody></table>
    <h3 style="margin-top:14px">Por día</h3><table class="tbl"><tbody>${Object.entries(dias).map(([d,n])=>`<tr><td>${d}</td><td class="n">${n}</td></tr>`).join('')}</tbody></table></div></div>
    <h3 class="h3s">Por categoría</h3><div class="scroll"><table class="tbl"><thead><tr><th>Categoría</th><th class="n">Inscritos</th><th class="n">Pagados</th><th class="n">Ingresos</th></tr></thead><tbody>${por('categoria').map(([c,o])=>`<tr><td>${esc(c)}</td><td class="n">${o.n}</td><td class="n">${o.p}</td><td class="n">${money(o.m)}</td></tr>`).join('')}</tbody></table></div>
    ${ts.length?`<h3 class="h3s">Playeras por talla y categoría</h3><div class="scroll"><table class="tbl"><thead><tr><th>Categoría</th>${ts.map(t=>`<th class="n">${esc(t)}</th>`).join('')}</tr></thead><tbody>${cs.map(c=>`<tr><td>${esc(c)}</td>${ts.map(t=>`<td class="n">${a.filter(x=>x.categoria===c&&x.talla===t).length||''}</td>`).join('')}</tr>`).join('')}<tr><td><b>Total</b></td>${ts.map(t=>`<td class="n"><b>${a.filter(x=>x.talla===t).length}</b></td>`).join('')}</tr></tbody></table></div>`:''}
    <h3 class="h3s">Por club</h3><div class="scroll"><table class="tbl"><tbody>${por('club').slice(0,30).map(([c,o])=>`<tr><td>${esc(c)}</td><td class="n">${o.n}</td></tr>`).join('')}</tbody></table></div>
    <p><button class="btn s" id="rp-csv" type="button">Descargar inscritos (Excel)</button> <button class="btn s" id="rp-imp" type="button">Imprimir reporte</button></p>`;
  $('#rp-csv').onclick=csv;
  $('#rp-imp').onclick=()=>{const w=window.open('','_blank');if(!w)return toast('Permite ventanas emergentes para imprimir');w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Reporte</title><style>body{font:14px system-ui;margin:24px}table{border-collapse:collapse;width:100%;margin:6px 0 14px}td,th{border:1px solid #999;padding:5px;text-align:left}.n{text-align:right}.kpis{display:flex;gap:16px;flex-wrap:wrap}.kpis b{display:block;font-size:22px}button,.acts{display:none}</style></head><body><h1>${esc(EV.car.carrera)}</h1><p>${fecha(EV.car.fecha)} · Reporte al ${new Date().toLocaleString('es-MX')}</p>${el.innerHTML}<script>onload=()=>setTimeout(()=>print(),200)<\/script></body></html>`);w.document.close()};
}

function tAjustes(el){
  const c=EV.cfg||{};const d=EV.car.datos||{};
  const cats0=c.categorias?.length?c.categorias:splitCats(d['Categorías']);
  el.innerHTML=`${EV.cfg?'':'<p class="note"><b>Primero configura tu inscripción.</b> Revisa las categorías y el costo, y abre la inscripción para que los corredores se inscriban desde tu ficha.</p>'}
    <form id="fcfg" class="form1"><label class="chk" style="font-size:18px"><input type="checkbox" id="g-ab" ${c.abierta?'checked':''}><span><b>Recibir inscripciones en línea en mi ficha</b></span></label>
    <div class="grid2"><label class="field full">Categorías (una por línea)<textarea id="g-cats" rows="6">${esc(cats0.join('\n'))}</textarea></label>
      <label class="field">Costo de inscripción<input id="g-costo" type="number" min="0" step="any" value="${c.costo??d.Costo??''}"></label>
      <label class="field">Costo el día de la carrera (opcional)<input id="g-sitio" type="number" min="0" step="any" value="${c.costo_sitio??d['Costo día de carrera']??''}"></label>
      <label class="field full">Cómo te pagan (lo ve el corredor al inscribirse)<textarea id="g-pago" rows="3" placeholder="Ej. Paga en efectivo al recoger tu número. O por transferencia: manda tu comprobante por WhatsApp al organizador.">${esc(c.pago_instrucciones||'')}</textarea></label>
      <label class="field">Tallas de playera (opcional, separadas por coma)<input id="g-tallas" value="${esc((c.tallas||[]).join(', '))}" placeholder="CH, M, G, XG"></label>
      <label class="field">Primer número de competidor<input id="g-num" type="number" min="1" value="${c.num_inicio??1}"></label></div>
    <p class="small mute">No pongas aquí números de tarjeta. Si das una cuenta para transferencias, verifica tú mismo cada pago antes de marcarlo como pagado.</p>
    <button class="btn p">Guardar</button> <span class="err" id="g-err"></span></form>
    <div class="card" id="g-mp" style="margin-top:18px"><p class="mute">Cargando pago en línea…</p></div>
    ${EV.cfg?`<div class="card" style="margin-top:18px;display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div style="width:130px">${qrSvg(linkInsc(EV.cid),3)}</div><div><b>Enlace de inscripción</b><br><a href="${linkInsc(EV.cid)}" target="_blank" rel="noopener">${linkInsc(EV.cid)}</a><p class="small mute">Ponlo en tu publicación de Facebook o WhatsApp en lugar del formulario de Google. El QR sirve para tu flyer.</p><button class="btn s sm" type="button" id="g-copy">Copiar enlace</button></div></div>`:''}`;
  $('#fcfg').onsubmit=async e=>{e.preventDefault();const num=v=>v===''?null:Number(v);
    const row={carrera_id:EV.cid,abierta:$('#g-ab').checked,categorias:$('#g-cats').value.split('\n').map(x=>x.trim()).filter(Boolean),costo:num($('#g-costo').value),costo_sitio:num($('#g-sitio').value),pago_instrucciones:$('#g-pago').value.trim()||null,tallas:$('#g-tallas').value.split(',').map(x=>x.trim()).filter(Boolean),num_inicio:Math.max(1,parseInt($('#g-num').value)||1),actualizado:new Date().toISOString()};
    const r=await sb.from('inscripcion_config').upsert(row).select().single();if(r.error){$('#g-err').textContent=r.error.message;return}
    const nuevo=!EV.cfg;EV.cfg=r.data;toast(row.abierta?'Listo: tu inscripción está abierta':'Guardado');if(nuevo)EV.tab='inscritos';pinta()};
  const cp=$('#g-copy');if(cp)cp.onclick=()=>navigator.clipboard.writeText(linkInsc(EV.cid)).then(()=>toast('Enlace copiado'));
  ajustesMP($('#g-mp'));
}
async function ajustesMP(el){
  const [m,ej]=await Promise.all([sb.rpc('mi_mp'),sb.rpc('cargo_servicio',{precio:+(EV.cfg?.costo||350)})]);
  if(m.error){el.innerHTML='<p class="mute small">El pago en línea aún no está instalado.</p>';return}
  const mp=m.data||{};const pr=+(EV.cfg?.costo||350),cg=+(ej.data||0);
  const ejemplo=`<p class="small">Ejemplo con una inscripción de ${money(pr)}: el corredor paga ${money(pr)} + ${money(cg)} de cargo por servicio = <b>${money(pr+cg)}</b>. A ti te llegan los ${money(pr)} completos a tu cuenta de Mercado Pago.</p>`;
  if(!mp.conectado){el.innerHTML=`<h3 style="margin-top:0">Cobrar en línea (tarjeta, OXXO, transferencia)</h3>
    <p class="small">Conecta tu cuenta de Mercado Pago y tus corredores podrán pagar desde su pase. El dinero te llega directo a ti. El corredor paga aparte un cargo por servicio, así que a ti no se te descuenta nada.</p>${ejemplo}
    <button class="btn p" type="button" id="mp-con">Conectar mi Mercado Pago</button> <span class="err" id="mp-err"></span>
    <p class="small mute">Si no tienes cuenta, la puedes crear gratis en el mismo paso.</p>`;
    const mc=el.querySelector('#mp-con');if(!mc)return;mc.onclick=async()=>{const b=mc;b.disabled=true;try{const s=await sb.auth.getSession();const d=await fnPost('mp-conectar',{},s.data.session?.access_token);location.href=d.url}catch(e){el.querySelector('#mp-err').textContent=e.message;b.disabled=false}};return}
  const on=!!EV.cfg?.pago_linea;
  el.innerHTML=`<h3 style="margin-top:0">Cobrar en línea <span class="rev verde">Mercado Pago conectado</span></h3>
    ${EV.cfg?`<label class="chk" style="font-size:17px"><input type="checkbox" id="mp-on" ${on?'checked':''}><span><b>Aceptar pago en línea en esta carrera</b></span></label>`:'<p class="note">Guarda primero los ajustes de arriba.</p>'}
    ${ejemplo}<p class="small mute">Los pagos en línea se marcan como pagados solos y el corredor recibe su número. Los ves en Inscritos con forma de pago "En línea".</p>
    <button class="btn s sm" type="button" id="mp-des">Desconectar mi Mercado Pago</button>`;
  const ck=el.querySelector('#mp-on');if(ck)ck.onchange=async()=>{const r=await sb.from('inscripcion_config').update({pago_linea:ck.checked}).eq('carrera_id',EV.cid).select().single();if(r.error){toast(r.error.message);ck.checked=!ck.checked;return}EV.cfg=r.data;toast(ck.checked?'Listo: tus corredores ya pueden pagar en línea':'Pago en línea apagado')};
  el.querySelector('#mp-des').onclick=async()=>{if(!confirm('¿Desconectar tu cuenta de Mercado Pago? Se apaga el pago en línea en todas tus carreras.'))return;const r=await sb.rpc('mp_desconectar');if(r.error)return toast(r.error.message);if(EV.cfg)EV.cfg.pago_linea=false;toast('Mercado Pago desconectado');ajustesMP(el)};
}

const wrap=f=>async a=>{await O.ready;return f(a)};
Object.assign(O.VIEWS,{inscribir:wrap(vInscribir),pase:wrap(vPase),evento:wrap(vEvento)});
window.RM_INS={pintaFicha,reset:()=>{EV=null}};
{const q=new URLSearchParams(location.search);const pa=q.get('pase'),mp=q.get('mp');
 if(pa||mp){history.replaceState(null,'',location.pathname+location.hash);if(pa)location.hash='pase-'+pa;
  if(mp)setTimeout(()=>toast(mp==='ok'?'Listo: tu Mercado Pago quedó conectado. Actívalo en los ajustes de cada carrera.':'No se pudo conectar Mercado Pago. Intenta de nuevo.'),600);
  if(pa){setTimeout(()=>toast(q.get('status')==='approved'||q.get('collection_status')==='approved'?'¡Pago recibido! En unos segundos tu pase dice Pagado.':'Si ya pagaste, tu pase se actualiza solo en unos minutos.'),600);if(q.get('status')==='approved'||q.get('collection_status')==='approved')setTimeout(()=>{if(location.hash==='#pase-'+pa)vPase(pa)},6000)}}}
}
}
