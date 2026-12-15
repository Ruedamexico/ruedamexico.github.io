/* Rueda México: seriales de organizadores (puntos propios por serial, mínimo de fechas para premiar),
   ranking por categoría y por club, filtro de categorías en tablas de resultados. */
{
const RM=window.RM,O=window.RM_ORG;
if(RM&&O&&O.sb){
const {esc,toast}=RM;const sb=O.sb;
const $=s=>document.querySelector(s);
const fecha=d=>{const x=RM.pd(d);return `${x.getDate()} de ${RM.MES[x.getMonth()]} de ${x.getFullYear()}`};
const corta=d=>{const x=RM.pd(d);return `${x.getDate()} ${RM.MES[x.getMonth()].slice(0,3)}`};
const PTS=[30,26,23,21,19,17,15,13,11,9,7,5];

if(!document.getElementById('rm-ser-css')){const st=document.createElement('style');st.id='rm-ser-css';st.textContent=`
button.chip{border:0;cursor:pointer;font-family:inherit}.chip.on{background:var(--rosa);color:#fff}
.rtk td.p{text-align:center;white-space:nowrap}.rtk td.p small{display:block;color:var(--mute);font-size:11px}
.rtk tr.no td{opacity:.6}.rtk tr.yo td{background:rgba(255,194,26,.25)}.rtk td.t{font-weight:800;text-align:right}
.leyf{font-size:13px;color:var(--mute);margin:4px 0 14px}.leyf b{color:var(--ink)}
.tagn{display:inline-block;font-size:11px;font-weight:700;border-radius:6px;padding:1px 6px;background:#eee;color:#555;white-space:nowrap}
.tagn.ok{background:#dff5e8;color:#11683b}
.mres .pos{font:800 34px/1 'Barlow Condensed',sans-serif;min-width:64px;text-align:center;color:var(--rosa)}
`;document.head.append(st)}

/* Filtro por categoría: <div class="rbox"><div class="chips rcats">…</div><div data-cat>…</div></div> */
document.addEventListener('click',e=>{const b=e.target.closest('.rcats [data-k]');if(!b)return;e.preventDefault();const box=b.closest('.rbox');
  box.querySelectorAll(':scope>.rcats .chip').forEach(x=>x.classList.toggle('on',x===b));
  box.querySelectorAll(':scope>[data-cat]').forEach(s=>s.hidden=!!b.dataset.k&&s.dataset.cat!==b.dataset.k)});
function chipsCat(g){const ks=Object.keys(g);if(ks.length<2)return '';
  return `<div class="chips rcats" style="margin:8px 0 4px"><button class="chip on" data-k="" type="button">Todas</button>${ks.map(k=>`<button class="chip" data-k="${esc(k)}" type="button">${esc(k)} (${g[k].length})</button>`).join('')}</div>`}

const ptsDe=(s,pos)=>pos==null?0:(pos>=1&&pos<=(s.puntos||[]).length?s.puntos[pos-1]:(s.puntos_resto||0));
async function cargaSerial(id){const r=await sb.from('seriales_org').select('*').eq('id',id).maybeSingle();return r.data}
async function deCarrera(cid){const r=await sb.from('seriales_org').select('*').contains('carreras',[cid]).order('id');return r.data||[]}

/* Ranking de un serial: por categoría y por club. */
async function ranking(s){
  const ids=(s.carreras||[]).map(Number);if(!ids.length)return{s,fechas:[],cats:{},clubes:[]};
  const [cr,rr]=await Promise.all([sb.from('carreras').select('id,carrera,fecha').in('id',ids),sb.from('resultados').select('carrera_id,categoria,pos,nombre,club,clave,tiempo').in('carrera_id',ids)]);
  const fechas=(cr.data||[]).sort((a,b)=>a.fecha<b.fecha?-1:1);const res=rr.data||[];
  const corridas=new Set(res.map(x=>x.carrera_id));
  const cats={};
  for(const x of res){const c=x.categoria||'General';const k=x.clave||x.nombre.toLowerCase();const m=(cats[c]??={});
    const p=(m[k]??={clave:k,nombre:x.nombre,club:x.club,pts:{},pos:{},total:0,n:0});
    const f=fechas.find(y=>y.id===x.carrera_id);if(f&&(!p.f||f.fecha>=p.f)){p.nombre=x.nombre;p.club=x.club||p.club;p.f=f.fecha}
    if(p.pts[x.carrera_id]!=null)continue;const v=ptsDe(s,x.pos);p.pts[x.carrera_id]=v;p.pos[x.carrera_id]=x.pos;p.total+=v;p.n++}
  const out={};const club={};
  for(const [c,m] of Object.entries(cats)){const l=Object.values(m);
    for(const p of l){p.ok=!s.min_fechas||p.n>=s.min_fechas;p.mejor=Math.min(...Object.values(p.pos).filter(v=>v!=null),999)}
    l.sort((a,b)=>b.total-a.total||b.n-a.n||a.mejor-b.mejor||a.nombre.localeCompare(b.nombre));
    l.forEach((p,i)=>{p.lugar=i+1;if(p.club){const k=p.club.trim();(club[k]??={club:k,total:0,n:0});club[k].total+=p.total;club[k].n++}});
    out[c]=l}
  const orden=Object.keys(out).sort((a,b)=>{const ia=(s.cats||[]).indexOf(a),ib=(s.cats||[]).indexOf(b);return a==='General'?1:b==='General'?-1:a.localeCompare(b)});
  const cats2={};for(const k of orden)cats2[k]=out[k];
  return{s,fechas,corridas,cats:cats2,clubes:Object.values(club).sort((a,b)=>b.total-a.total)}}

function tablaRanking(R,yo){
  const {s,fechas,cats,clubes,corridas}=R;if(!Object.keys(cats).length)return '<p class="empty">Todavía no hay resultados publicados en las fechas de este serial.</p>';
  const ley=`<p class="leyf">${fechas.map((f,i)=>`<b>F${i+1}</b> ${esc(f.carrera)} (${corta(f.fecha)})${corridas.has(f.id)?'':' · por correr'}`).join(' · ')}</p>`;
  const sec=(c,l)=>`<div data-cat="${esc(c)}"><h3 class="h3s">${esc(c)}</h3><div class="scroll"><table class="tbl rtk"><thead><tr><th>Lugar</th><th>Nombre</th><th>Club</th>${fechas.map((f,i)=>`<th class="p" title="${esc(f.carrera)}">F${i+1}</th>`).join('')}${s.min_fechas?'<th>Fechas</th>':''}<th class="n">Puntos</th></tr></thead><tbody>${l.map(p=>`<tr class="${p.ok?'':'no'} ${yo&&yo.has(p.clave)?'yo':''}"><td><b>${p.lugar}</b></td><td>${esc(p.nombre)}</td><td>${esc(p.club||'')}</td>${fechas.map(f=>`<td class="p">${p.pts[f.id]!=null?`${p.pts[f.id]}<small>${p.pos[f.id]!=null?p.pos[f.id]+'º':''}</small>`:'—'}</td>`).join('')}${s.min_fechas?`<td>${p.ok?`<span class="tagn ok">${p.n} ✓</span>`:`<span class="tagn">le falta${s.min_fechas-p.n>1?'n':''} ${s.min_fechas-p.n}</span>`}</td>`:''}<td class="t">${p.total}</td></tr>`).join('')}</tbody></table></div></div>`;
  return `${ley}<div class="rbox">${chipsCat(cats)}${Object.entries(cats).map(([c,l])=>sec(c,l)).join('')}</div>
    ${s.min_fechas?`<p class="small mute">Para ser premiado hay que correr al menos <b>${s.min_fechas}</b> fecha${s.min_fechas>1?'s':''}. Los que no llegan salen en gris.</p>`:''}
    ${clubes.length?`<details style="margin-top:14px"><summary><b>Ranking por clubes</b></summary><div class="scroll"><table class="tbl"><thead><tr><th>Lugar</th><th>Club</th><th class="n">Corredores</th><th class="n">Puntos</th></tr></thead><tbody>${clubes.map((c,i)=>`<tr><td><b>${i+1}</b></td><td>${esc(c.club)}</td><td class="n">${c.n}</td><td class="n"><b>${c.total}</b></td></tr>`).join('')}</tbody></table></div></details>`:''}
    <p class="small mute">Puntos por lugar: ${(s.puntos||[]).map((p,i)=>`${i+1}º ${p}`).join(', ')}${s.puntos_resto?`; del ${(s.puntos||[]).length+1}º en adelante ${s.puntos_resto}`:''}.</p>`}

/* Vista pública: #ranking-<id> */
async function vRanking(id){
  const v=$('#v-ranking');v.innerHTML='<div class="band"><div class="wrap"><p>Cargando…</p></div></div>';
  const s=await cargaSerial(+id);if(!s){v.innerHTML='<div class="band"><div class="wrap"><h2>No encontramos ese serial</h2><p><a href="#resultados">Ver resultados</a></div></div>';return}
  const R=await ranking(s);
  v.innerHTML=`<div class="band"><div class="wrap"><a class="back2" href="#resultados">← Resultados</a><h2 style="margin-bottom:2px">Ranking: ${esc(s.nombre)}</h2><p class="mute" style="margin-top:0">${R.fechas.length} fechas · ${R.corridas.size} corridas</p>
    <div class="chips" style="margin-bottom:10px">${R.fechas.map((f,i)=>`<a class="chip" href="#carrera-O${f.id}">F${i+1} ${esc(f.carrera)}</a>`).join('')}</div>${tablaRanking(R)}</div></div>`}

/* Panel del organizador: pestaña "Serial y puntos" de una carrera. */
async function orgSerial(el,cid,carNombre){
  el.innerHTML='<p>Cargando…</p>';
  const [mis,cs]=await Promise.all([sb.from('seriales_org').select('*').eq('owner',O.user.id).order('id'),sb.from('carreras').select('id,carrera,fecha,revision').eq('owner',O.user.id).order('fecha')]);
  const ser=mis.data||[],car=cs.data||[];const mio=ser.filter(s=>(s.carreras||[]).map(Number).includes(cid));
  if(!mio.length){
    el.innerHTML=`<div class="card"><h3>¿Esta carrera es una fecha de un serial?</h3><p class="small mute">Si haces varias fechas que suman puntos, junta tus carreras en un serial. Tú decides cuántos puntos da cada lugar y cuántas fechas hay que correr para ser premiado. El ranking se arma solo con los resultados que publicas en cada fecha.</p>
      ${ser.length?`<div class="tool"><select id="s-sel">${ser.map(s=>`<option value="${s.id}">${esc(s.nombre)}</option>`).join('')}</select><button class="btn p sm" id="s-add" type="button">Agregar a este serial</button></div><p class="small mute" style="margin:10px 0 4px">O crea uno nuevo:</p>`:''}
      <div class="tool"><input id="s-nom" placeholder="Nombre del serial, ej. Serial MTB Potosino 2027" style="min-width:280px"><button class="btn ${ser.length?'s':'p'} sm" id="s-new" type="button">Crear serial</button></div><span class="err" id="s-err"></span></div>`;
    const a=$('#s-add');if(a)a.onclick=async()=>{const s=ser.find(x=>x.id==$('#s-sel').value);const r=await sb.from('seriales_org').update({carreras:[...new Set([...(s.carreras||[]).map(Number),cid])],actualizado:new Date().toISOString()}).eq('id',s.id);if(r.error)return toast(r.error.message);toast('Carrera agregada al serial');orgSerial(el,cid,carNombre)};
    $('#s-new').onclick=async()=>{const n=$('#s-nom').value.trim();if(!n){$('#s-err').textContent='Ponle nombre al serial.';return}
      const r=await sb.from('seriales_org').insert({nombre:n,carreras:[cid],puntos:PTS}).select().single();if(r.error){$('#s-err').textContent=r.error.message;return}toast('Serial creado');orgSerial(el,cid,carNombre)};
    return}
  const s=mio[0];const R=await ranking(s);const link=`https://ruedamexico.mx/#ranking-${s.id}`;
  el.innerHTML=`${mio.length>1?`<p class="note">Esta carrera está en ${mio.length} seriales; te mostramos "${esc(s.nombre)}".</p>`:''}
    <h3 class="h3s">Ranking: ${esc(s.nombre)}</h3>
    <div class="acts" style="margin:4px 0 10px"><a class="btn s sm" href="#ranking-${s.id}" target="_blank" rel="noopener">Ver como lo ve el público</a><button class="btn s sm" id="s-copy" type="button">Copiar enlace del ranking</button></div>
    ${tablaRanking(R)}
    <details style="margin-top:18px" ${R.corridas.size?'':'open'}><summary><b>Ajustes del serial: fechas, puntos y mínimo de fechas</b></summary>
    <form id="fser" class="form1" style="margin-top:10px"><label class="field">Nombre del serial<input id="s-n" value="${esc(s.nombre)}" required></label>
      <div class="field"><b>Fechas del serial</b> <small class="mute">(tus carreras)</small>${car.map(c=>`<label class="chk"><input type="checkbox" data-c="${c.id}" ${(s.carreras||[]).map(Number).includes(c.id)?'checked':''}><span>${esc(c.carrera)} · ${fecha(c.fecha)}</span></label>`).join('')}</div>
      <div class="grid2"><label class="field full">Puntos por lugar (1º, 2º, 3º… separados por coma)<input id="s-p" value="${esc((s.puntos||[]).join(', '))}"></label>
        <label class="field">Puntos para quien termina después del último lugar de la tabla<input id="s-r" type="number" min="0" value="${s.puntos_resto||0}"></label>
        <label class="field">Fechas mínimas para ser premiado (0 = sin mínimo)<input id="s-m" type="number" min="0" value="${s.min_fechas||0}"></label></div>
      <p class="small mute">Cada lugar se cuenta dentro de su categoría. Si dos empatan en puntos, gana quien corrió más fechas y luego quien tuvo el mejor lugar.</p>
      <div class="acts"><button class="btn p">Guardar</button><button class="btn s" type="button" id="s-quita">Quitar esta carrera del serial</button><span class="err" id="s-err"></span></div></form></details>`;
  $('#s-copy').onclick=()=>navigator.clipboard.writeText(link).then(()=>toast('Enlace copiado'));
  $('#fser').onsubmit=async e=>{e.preventDefault();const pts=$('#s-p').value.split(/[,;\s]+/).map(x=>parseInt(x)).filter(x=>!isNaN(x)&&x>=0);
    if(!pts.length){$('#s-err').textContent='Pon al menos los puntos del 1er lugar.';return}
    const cars=[...el.querySelectorAll('[data-c]:checked')].map(x=>+x.dataset.c);if(!cars.length){$('#s-err').textContent='Marca al menos una fecha.';return}
    const r=await sb.from('seriales_org').update({nombre:$('#s-n').value.trim()||s.nombre,carreras:cars,puntos:pts,puntos_resto:Math.max(0,parseInt($('#s-r').value)||0),min_fechas:Math.max(0,parseInt($('#s-m').value)||0),actualizado:new Date().toISOString()}).eq('id',s.id);
    if(r.error){$('#s-err').textContent=r.error.message;return}toast('Serial guardado');orgSerial(el,cid,carNombre)};
  $('#s-quita').onclick=async()=>{if(!window.confirm('¿Quitar esta carrera del serial? Sus resultados ya no sumarán puntos.'))return;
    const rest=(s.carreras||[]).map(Number).filter(x=>x!==cid);const r=rest.length?await sb.from('seriales_org').update({carreras:rest}).eq('id',s.id):await sb.from('seriales_org').delete().eq('id',s.id);
    if(r.error)return toast(r.error.message);toast('Listo');orgSerial(el,cid,carNombre)};
}

O.VIEWS.ranking=async a=>{await O.ready;return vRanking(a)};
window.RM_SER={ranking,tablaRanking,deCarrera,orgSerial,cargaSerial,chipsCat,ptsDe};
}
}
