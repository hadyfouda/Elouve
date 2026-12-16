'use strict';
/* Elouve management app: owner sections (home, stock, making, money, more) and the
   "new order" form that owners and staff both use. Loaded after index.html's main script and
   reuses its helpers ($, $$, esc, money, sb, S, toast, errMsg, route, openOrder, ...).
   Every write goes through an owner_* / staff_* database function that re-checks the role. */

/* ---------------- shared bits ---------------- */
const O={colors:[],purchases:[],products:[],stock:[],costs:{},suppliers:[],smoves:[],materials:[],runs:[],vaults:[],moves:[],employees:[],emoves:[]};
const N=s=>{s=String(s??'').trim().replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/,/g,'');return s===''?null:Number(s)};
const todayISO=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'});
const fmtDay=d=>d?new Date(d+'T12:00:00').toLocaleDateString('ar-EG-u-nu-latn',{day:'numeric',month:'short'}):'';
const cname=c=>{const k=O.colors.find(x=>x.key===c);return k?k.name_ar:(COLOR_AR[c]||c||'بدون لون')};
const SRC_AR={web:'الموقع',whatsapp:'واتساب',instagram:'إنستجرام',facebook:'فيسبوك',phone:'تليفون',store:'من المحل',other:'تاني'};
const UNIT_AR={meter:'متر',piece:'قطعة',kg:'كيلو',roll:'توب',yard:'ياردة'};
const SUP_KIND={fabric:'قماش',workshop:'ورشة',accessories:'إكسسوارات وتغليف',other:'تاني'};
const VAULT_KIND={cash:'كاش',wallet:'محفظة',bank:'بنك',courier:'شركة شحن',other:'تاني'};
const MOVE_AR={opening:'رصيد بداية',order:'تحصيل أوردر',refund:'رد فلوس أوردر',expense:'مصروف',supplier:'دفعة مورد',salary:'مرتب',advance:'سلفة',transfer:'تحويل',owner_in:'فلوس داخلة من المالك',owner_out:'سحب المالك',adjust:'تصحيح رصيد',workshop:'مصاريف تشغيلة'};
const EXP_CAT={marketing:'إعلانات',photoshoot:'تصوير',shipping:'شحن ومرتجعات',rent:'إيجار',utilities:'فواتير (كهربا، نت…)',packaging:'تغليف',supplies:'نثريات ومستلزمات',other:'أخرى'};
const DELETABLE=['expense','transfer','owner_in','owner_out','adjust','opening'];
const opt=(v,l,sel)=>`<option value="${esc(v)}"${String(v)===String(sel??'')?' selected':''}>${esc(l)}</option>`;
const amt=n=>`<span class="tnum ltr">${(Number(n)||0).toLocaleString('en-US',{maximumFractionDigits:2})}</span>`;

const OPS_ERR=[[/^out_of_stock:([^:]+):([^:]*):(.+)$/,m=>`${prodName(m[1])} ${cname(m[2])} مقاس ${m[3]}: مفيش كمية كفاية في المخزن`],
 [/^sold_out:([^:]+):(.+)$/,m=>`${prodName(m[1])} مقاس ${m[2]}: خلصان`],[/^preorder_only/,()=>'المنتج ده طلب مسبق بس'],
 [/^not_enough_material:(.+)$/,m=>`الخامة "${m[1]}" مش كفاية في المخزن`],[/^no_pieces/,()=>'اكتب عدد القطع اللي استلمتها'],
 [/^run_pieces_sold:(.+)$/,m=>`قطع ${m[1]} من التشغيلة دي اتباعت أو محجوزة لأوردرات، فمينفعش تقلّل عددها`],
 [/^fit_out_of_range:([^:]+):(\w+)$/,m=>`رقم مش منطقي في مقاس ${m[1]} (${{wmin:'الوزن',wmax:'الوزن',hmin:'الطول',hmax:'الطول',chest:'عرض الصدر',length:'طول القطعة',shoulder:'الكتف',sleeve:'الكم'}[m[2]]||m[2]})`],
 [/^fit_range:(.+)$/,m=>`"من" أكبر من "إلى" في مقاس ${m[1]}`],
 [/^video_too_long/,()=>'الفيديو أطول من 45 ثانية. قصّه الأول وارفعه تاني'],
 [/^video_too_big/,()=>'الفيديو كبير أوي بعد التصغير. قصّره شوية وجرّب تاني'],
 [/^video_unsupported/,()=>'المتصفح ده مش بيقدر يجهّز الفيديو. جرّب من كروم أو سفاري بنسخة حديثة، أو ارفع فيديو MP4 أقل من 30 ميجا'],
 [/^(bad_video_file|video_failed)/,()=>'مش قادر أقرا الفيديو ده. جرّب فيديو تاني أو صوّره من الكاميرا العادية'],
 [/^video_lib/,()=>'مقدرتش أحمّل أداة تجهيز الفيديو. اتأكد من النت وجرّب تاني'],
 [/^bad_video/,()=>'بيانات الفيديو مش مظبوطة'],
 [/^run_has_payments/,()=>'فيه دفعات متسجلة للورشة دي على التشغيلة، فمينفعش تغيّر الورشة. امسح الدفعات من صفحة الورشة الأول'],
 [/^need_workshop/,()=>'اختار الورشة عشان تسجّل الدفعة'],[/^bad_vault/,()=>'اختار الخزنة'],[/^same_vault/,()=>'اختار خزنتين مختلفين'],
 [/^need_category/,()=>'اختار نوع المصروف'],[/^deduct_too_big/,()=>'الخصم أكبر من السلفة أو المرتب'],[/^bad_date/,()=>'التاريخ مش مظبوط'],
 [/^bad_number/,()=>'في رقم مش مظبوط'],[/^bad_price/,()=>'السعر لازم يكون رقم صحيح'],[/^bad_name/,()=>'اكتب الاسم'],[/^bad_phone/,()=>'رقم الموبايل مش مظبوط'],
 [/^unknown_governorate/,()=>'اختار المحافظة'],[/^bad_size|^bad_color/,()=>'اللون أو المقاس مش موجود في الموديل'],[/^bad_items/,()=>'ضيف قطعة واحدة على الأقل'],
 [/^cannot_delete/,()=>'الحركة دي بتتظبط لوحدها ومينفعش تتمسح'],[/^bad_list/,()=>'الألوان أو المقاسات مش مظبوطة'],[/^unknown_product/,()=>'الموديل ده مش موجود أو مش متاح'],
 [/^bad_discount/,()=>'الخصم أكبر من قيمة الأوردر'],[/^coupon_/,()=>'كود الخصم مش شغال']];
function opsErr(e){const m=String((e&&e.message)||e||'');for(const [re,f] of OPS_ERR){const x=m.match(re);if(x)return f(x)}return errMsg(e)}
function prodName(id){const p=O.products.find(x=>x.id===id);return p?(p.name_ar||p.name):id}

function sheet(title,body){
 $('#sheet').innerHTML=`<div class="sheet-wrap" id="sw"><div class="sheet" role="dialog" aria-modal="true"><header><h2>${title}</h2><button class="x" id="sx" aria-label="إغلاق">✕</button></header>${body}</div></div>`;
 $('#sx').onclick=closeSheet;$('#sw').onclick=e=>{if(e.target.id==='sw')closeSheet()};return $('.sheet')}
// Runs a database call from a button: disables it, shows the error under the form, toasts on success.
async function act(btn,errEl,fn,okMsg){btn.disabled=true;if(errEl)errEl.textContent='';
 try{const r=await fn();if(r&&r.error)throw r.error;if(okMsg)toast(typeof okMsg==='function'?okMsg(r&&r.data):okMsg);return r?r.data??true:true}
 catch(x){if(errEl)errEl.textContent=opsErr(x);else toast(opsErr(x));return null}finally{btn.disabled=false}}
const rpc=(fn,args)=>sb.rpc(fn,args);
const vaultSel=(id,sel,label='الخزنة')=>`<label class="f">${label}<select id="${id}">${O.vaults.filter(v=>v.active).map(v=>opt(v.id,`${v.name} (${money(v.balance)})`,sel)).join('')}</select></label>`;
const subSeg=(base,cur,list)=>`<div class="seg">${list.map(([k,l])=>`<button data-sub="${k}" aria-pressed="${k===cur}">${l}</button>`).join('')}</div>`;
function bindSeg(base){$$('[data-sub]').forEach(b=>b.onclick=()=>{location.hash=base+'/'+b.dataset.sub})}
const part=(def,list)=>{const p=location.hash.split('/')[1];return list.includes(p)?p:def};

async function loadProducts(){const [r]=await Promise.all([sb.from('products').select('*').order('sort').order('name'),loadColors()]);if(r.error)throw r.error;O.products=r.data||[]}
async function loadVaults(){const {data,error}=await rpc('owner_dashboard');if(error)throw error;O.vaults=data.vaults||[];return data}
async function loadStock(){const [s,c]=await Promise.all([rpc('owner_stock'),sb.from('product_costs').select('*')]);if(s.error)throw s.error;O.stock=s.data||[];O.costs={};(c.data||[]).forEach(r=>O.costs[r.product_id]=+r.unit_cost)}
async function loadSuppliers(){const [s,m]=await Promise.all([sb.from('suppliers').select('*').order('name'),sb.from('supplier_moves').select('*').order('happened_on',{ascending:false}).order('id',{ascending:false}).limit(2000)]);
 if(s.error)throw s.error;O.suppliers=s.data||[];O.smoves=m.data||[]}
const supBalance=id=>O.smoves.filter(m=>m.supplier_id===id).reduce((a,m)=>a+ +m.amount,0);
async function loadMaterials(){const {data,error}=await sb.from('materials').select('*').order('name');if(error)throw error;O.materials=data||[]}
function loadingInto(title){app.innerHTML=`${title?`<h1>${title}</h1>`:''}<div id="ov"><div class="empty">جاري التحميل…</div></div>`;return $('#ov')}
const failed=(el,e)=>{if(el)el.innerHTML=`<p class="err">${esc(opsErr(e))}</p><button class="btn ghost small" onclick="route()">حاول تاني</button>`};

/* ---------------- delete / stop, with the server's preview first ---------------- */
async function confirmDelete(kind,id,extra,box,onDone){
 if(!box)return;box.innerHTML='<p class="small muted">لحظة…</p>';
 const args={p_kind:kind,p_id:String(id),p_extra:extra??null};
 const {data,error}=await rpc('owner_delete',{...args,p_confirm:false});
 if(error){box.innerHTML=`<p class="err">${esc(opsErr(error))}</p>`;return}
 const lbl={delete:'امسح نهائي',archive:'وقّفه',restore:'رجّعه'}[data.action];
 box.innerHTML=`<div class="confirm" style="margin-top:8px"><span>${esc(data.message)}</span>${data.effects.length?`<ul style="margin:0;padding-inline-start:18px">${data.effects.map(e=>`<li class="small">${esc(e)}</li>`).join('')}</ul>`:''}
  <div class="row">${data.action==='blocked'?'<button class="btn small ghost" data-n>تمام</button>':`<button class="btn small ${data.action==='restore'?'ok':'bad'}" data-y>${lbl}</button><button class="btn small ghost" data-n>لأ</button>`}</div><p class="err small" data-e></p></div>`;
 $('[data-n]',box).onclick=()=>box.innerHTML='';
 const y=$('[data-y]',box);if(y)y.onclick=async()=>{const r=await act(y,$('[data-e]',box),()=>rpc('owner_delete',{...args,p_confirm:true}),d=>d.action==='archive'?'اتوقف':d.action==='restore'?'رجع للقوايم':'اتمسح');if(r&&onDone)onDone(r)}}
const delBtn=(label,attrs='')=>`<button type="button" class="btn small bad" ${attrs}>${label}</button>`;

/* ---------------- owner home ---------------- */
async function ownerHome(){
 // On a live refresh the page keeps showing the old numbers until the new ones arrive (no flashing).
 const prev=$('#ov'),again=!!(prev&&prev.dataset.v==='home');
 const el=again?prev:loadingInto(`أهلاً ${esc((S.me.name||'').split(' ')[0])}`);el.dataset.v='home';let d;
 try{d=await loadVaults()}catch(e){return again?null:failed(el,e)}if(!el.isConnected)return;
 const cash=O.vaults.filter(v=>v.active).reduce((a,v)=>a+ +v.balance,0),m=d.month||{};
 el.innerHTML=`<div class="row" style="margin-bottom:12px"><button class="btn" id="newOrd">+ أوردر جديد (واتساب / إنستجرام)</button></div>
 <div class="kpis">
  <a class="kpi${d.to_ship?' alert':''}" href="#orders/open"><b class="tnum">${d.to_ship}</b><span>محتاجة تتجهز وتتشحن</span></a>
  <a class="kpi" href="#orders/shipped"><b class="tnum">${d.on_the_way}</b><span>في الطريق</span></a>
  <a class="kpi" href="#orders/all"><b class="tnum">${money(d.sales_today)}</b><span>مبيعات النهارده (${d.orders_today} أوردر)</span></a>
  <a class="kpi${d.awaiting_transfers?' alert':''}" href="#orders/awaiting"><b class="tnum">${d.awaiting_transfers}</b><span>تحويل مستني تأكيد</span></a>
  <a class="kpi" href="#money"><b class="tnum">${money(cash)}</b><span>الفلوس في الخزن</span></a>
  <a class="kpi${+d.owed_suppliers>0?' alert':''}" href="#making/suppliers"><b class="tnum">${money(d.owed_suppliers)}</b><span>عليك للموردين والورش</span></a>
  <a class="kpi" href="#money/report"><b class="tnum">${money(m.revenue)}</b><span>مبيعات اتسلمت الشهر ده</span></a>
  <a class="kpi" href="#money/report"><b class="tnum" style="color:${+m.net<0?'var(--bad)':'var(--ok)'}">${money(m.net)}</b><span>صافي مكسب الشهر</span></a>
 </div>
 <h2>مقاسات قربت تخلص</h2>
 ${d.low_stock.length?`<div class="card"><div class="items">${d.low_stock.map(x=>`<a class="item" href="#stock/${esc(x.id)}" style="text-decoration:none"><span>${esc(x.name)}<br><span class="small muted">${esc(cname(x.color))} · مقاس ${esc(x.size)}</span></span><b class="tnum" style="color:${x.available<=0?'var(--bad)':'var(--warn)'}">${x.available<=0?'خلص':'فاضل '+x.available}</b></a>`).join('')}</div></div>`:'<p class="small muted">مفيش مقاسات قربت تخلص في الموديلات اللي متابع مخزنها.</p>'}
 ${d.low_materials.length?`<h2>خامات قربت تخلص</h2><div class="card"><div class="items">${d.low_materials.map(x=>`<div class="item"><span>${esc(x.name)}</span><b class="tnum" style="color:var(--warn)">${amt(x.on_hand)} ${UNIT_AR[x.unit]||''}</b></div>`).join('')}</div></div>`:''}
 <h2>آخر الأوردرات</h2>
 <div class="list">${S.orders.slice(0,5).map(orderRow).join('')||'<div class="empty">مفيش أوردرات لسه</div>'}</div>
 <p class="small muted" style="margin-top:14px">آخر تحديث ${ago(S.loadedAt)}</p>`;
 $('#newOrd').onclick=openNewOrder;bindOrderRows()}

/* ---------------- stock (models) ---------------- */
let stockQ='',showArchived=false;
async function stockView(){
 const el=loadingInto('الموديلات والمخزن');
 try{await Promise.all([loadProducts(),loadStock()])}catch(e){return failed(el,e)}if(!el.isConnected)return;
 const want=location.hash.split('/')[1];
 const sumAvail=id=>O.stock.filter(s=>s.product_id===id).reduce((a,s)=>a+Math.max(0,s.available),0);
 const draw=()=>{const q=stockQ.trim().toLowerCase();const list=O.products.filter(p=>(showArchived?p.archived:!p.archived)&&(!q||p.name.toLowerCase().includes(q)||(p.name_ar||'').includes(q)||(p.category||'').toLowerCase().includes(q)));
  $('#plist').innerHTML=list.map(p=>`<button class="ord" data-p="${esc(p.id)}" style="grid-template-columns:56px minmax(0,1fr);display:grid;gap:4px 12px;align-items:center"><span style="grid-row:span 2;width:56px;aspect-ratio:4/5;border-radius:8px;background:var(--mist) center/cover no-repeat${firstImg(p)?`;background-image:url('${firstImg(p)}')`:''}"></span><div class="l1"><b>${esc(p.name_ar||p.name)}</b><b class="tnum">${money(p.price)}</b></div>
   <div class="meta">${p.category?`<span>${esc(p.category)}</span>`:''}${p.active?(firstImg(p)?'<span class="badge s-delivered">على الموقع</span>':'<span class="badge p-awaiting">ملوش صور</span>'):'<span class="badge s-cancelled">مش ظاهر</span>'}
   ${p.archived?'<span class="badge s-cancelled">موقوف</span>':''}${p.is_preorder?'<span class="badge s-preparing">طلب مسبق</span>':''}${p.track_stock?`<span>متاح ${sumAvail(p.id)} قطعة</span>`:'<span class="badge p-awaiting">المخزن مش متسجل</span>'}${O.costs[p.id]?`<span>تكلفة القطعة ${money(O.costs[p.id])}</span>`:''}</div></button>`).join('')||`<div class="empty">${showArchived?'مفيش موديلات موقوفة':'مفيش موديلات'}</div>`;
  $$('[data-p]').forEach(b=>b.onclick=()=>openProduct(O.products.find(p=>p.id===b.dataset.p)))};
 el.innerHTML=`<div class="row" style="margin-bottom:10px"><button class="btn" id="newP">+ موديل جديد</button></div>
 <input type="search" id="pq" placeholder="دوّر باسم الموديل" value="${esc(stockQ)}" style="margin-bottom:10px">
 <p class="small muted">الموديلات بتظهر على الموقع بنفس الترتيب ده. "المخزن مش متسجل" يعني الموديل بيتباع من غير حد، لحد ما تكتب كمياته.</p>
 <label class="toggle" style="margin-bottom:10px"><input type="checkbox" id="pArch"${showArchived?' checked':''}> اعرض الموديلات الموقوفة${O.products.some(p=>p.archived)?` (${O.products.filter(p=>p.archived).length})`:''}</label>
 <div class="list" id="plist"></div>`;
 $('#pArch').onchange=e=>{showArchived=e.target.checked;draw()};
 $('#pq').oninput=e=>{stockQ=e.target.value;draw()};$('#newP').onclick=()=>openProduct(null);draw();
 if(want){const p=O.products.find(x=>x.id===decodeURIComponent(want));if(p)openProduct(p)}}

const CATS={Dresses:'فساتين',Tops:'بلوزات وقمصان',Trousers:'بناطيل',Skirts:'جيبات',Outerwear:'جواكت وبليزرات',Sets:'أطقم',Accessories:'إكسسوارات'};
const STORE=SB_URL+'/storage/v1/object/public/products/';
const psrc=x=>!x?'':x.startsWith('img/')?'../'+x:STORE+x;
const firstImg=p=>{const a=(p.images||{})[p.colors[0]]||Object.values(p.images||{}).flat();return a&&a[0]?psrc(a[0].thumb):''};
async function loadColors(){const {data,error}=await sb.from('colors').select('*').order('sort');if(error)throw error;O.colors=data||[];O.colors.forEach(c=>COLOR_AR[c.key]=c.name_ar)}

// Photos are resized in the browser and saved as WebP (small and sharp). Chrome and Android make WebP
// themselves; Safari (iPhone, iPad, Mac) can't, so there a small WebP encoder is loaded from vendor/
// the first time a photo is added. If that ever fails the photo is saved as JPEG instead.
let webpEnc=null;
const SIMD=()=>{try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))}catch(_){return false}};
function loadWebpEncoder(){
 if(!webpEnc)webpEnc=(async()=>{const f=SIMD()?'webp_enc_simd':'webp_enc';
  const mod=await import(new URL('vendor/'+f+'.js?v=1',location.href).href);
  return mod.default({noInitialRun:true,locateFile:p=>new URL('vendor/'+p+'?v=1',location.href).href})})();
 webpEnc.catch(()=>{webpEnc=null});return webpEnc}
const toBlob=(cv,type,q)=>new Promise(r=>cv.toBlob(r,type,q));
async function encodeWebp(cv){
 const b=await toBlob(cv,'image/webp',0.82);if(b&&b.type==='image/webp')return b;
 try{const m=await loadWebpEncoder(),d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height);
  const out=m.encode(d.data,cv.width,cv.height,{quality:82,target_size:0,target_PSNR:0,method:4,sns_strength:50,filter_strength:60,filter_sharpness:0,filter_type:1,partitions:0,segments:4,pass:1,show_compressed:0,preprocessing:0,autofilter:0,partition_limit:0,alpha_compression:1,alpha_filtering:1,alpha_quality:100,lossless:0,exact:0,image_hint:0,emulate_jpeg_size:0,thread_level:0,low_memory:0,near_lossless:100,use_delta_palette:0,use_sharp_yuv:0});
  if(out&&out.length)return new Blob([out],{type:'image/webp'})}catch(e){console.warn('webp encoder',e)}
 return null}
// Draws the photo with its long side = max (never enlarged).
function drawScaled(src,max){const w0=src.width||src.naturalWidth,h0=src.height||src.naturalHeight,sc=Math.min(1,max/Math.max(w0,h0));
 const cv=document.createElement('canvas');cv.width=Math.round(w0*sc);cv.height=Math.round(h0*sc);
 const g=cv.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(src,0,0,cv.width,cv.height);return cv}
async function openPhoto(file){try{return await createImageBitmap(file,{imageOrientation:'from-image'})}
 catch(e){return await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('bad_image'));i.src=URL.createObjectURL(file)})}}
// Returns the big (1600) and card (700) versions, both WebP, or both JPEG if WebP can't be made.
async function shrinkPair(file){
 const src=await openPhoto(file);
 const big=drawScaled(src,1600),small=drawScaled(big,700);if(src.close)src.close();
 let a=await encodeWebp(big),b=a&&await encodeWebp(small);
 if(!a||!b){a=await toBlob(big,'image/jpeg',0.85);b=await toBlob(small,'image/jpeg',0.85)}
 big.width=big.height=small.width=small.height=0;
 if(!a||!b)throw new Error('bad_image');return [a,b]}
// Video for "See it live": made smaller in the browser (720 on the short side, H.264 MP4, no sound) before upload.
const loadScript=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>no(new Error('video_lib'));document.head.appendChild(s)});
async function processVideo(file,onProg){
 const url=URL.createObjectURL(file),v=document.createElement('video');v.muted=true;v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';v.src=url;
 const once=(el,ev)=>new Promise((ok,no)=>{const f=()=>{el.removeEventListener(ev,f);ok()};el.addEventListener(ev,f);el.addEventListener('error',()=>no(new Error('bad_video_file')),{once:true})});
 try{
  await once(v,'loadeddata');const dur=v.duration;if(!(dur>0)||!v.videoWidth)throw new Error('bad_video_file');if(dur>46)throw new Error('video_too_long');
  const sc=Math.min(1,720/Math.min(v.videoWidth,v.videoHeight)),W=Math.max(2,Math.round(v.videoWidth*sc/2)*2),H=Math.max(2,Math.round(v.videoHeight*sc/2)*2);
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const cx=cv.getContext('2d');
  v.currentTime=Math.min(0.4,dur/3);await once(v,'seeked');cx.drawImage(v,0,0,W,H);
  const poster=await new Promise(r=>cv.toBlob(r,'image/jpeg',0.85));if(!poster)throw new Error('bad_video_file');
  const plain=()=>{if(file.type==='video/mp4'&&file.size<=30*1024*1024)return {mp4:file,poster,w:W,h:H,kept:true};throw new Error('video_unsupported')};
  if(!('VideoEncoder' in window)||!('VideoFrame' in window)||!v.requestVideoFrameCallback)return plain();
  let cfg=null;for(const c of ['avc1.640028','avc1.4d0028','avc1.42e028','avc1.42001f']){const t={codec:c,width:W,height:H,bitrate:2000000,framerate:30,avc:{format:'avc'}};try{if((await VideoEncoder.isConfigSupported(t)).supported){cfg=t;break}}catch(e){}}
  if(!cfg)return plain();
  if(!window.Mp4Muxer)await loadScript('https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.js');
  const muxer=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:'avc',width:W,height:H},fastStart:'in-memory',firstTimestampBehavior:'offset'});
  let encErr=null,n=0,last=-1;const enc=new VideoEncoder({output:(ch,meta)=>muxer.addVideoChunk(ch,meta),error:e=>{encErr=e}});enc.configure(cfg);
  v.currentTime=0;await once(v,'seeked');
  const drain=()=>new Promise(r=>{const c=()=>enc.encodeQueueSize<3?r():setTimeout(c,15);c()});
  await new Promise((ok,no)=>{let done=false;const fin=()=>{if(!done){done=true;ok()}};
   const step=(now,md)=>{if(encErr){done=true;return no(encErr)}const t=md.mediaTime;
    if(t-last>=1/30-0.004){cx.drawImage(v,0,0,W,H);const f=new VideoFrame(cv,{timestamp:Math.round(t*1e6),duration:33333});enc.encode(f,{keyFrame:n%60===0});f.close();n++;last=t;onProg&&onProg(Math.min(0.99,t/dur))}
    if(v.ended)return fin();v.requestVideoFrameCallback(step);
    if(enc.encodeQueueSize>6){v.pause();drain().then(()=>v.play().catch(no))}};
   v.requestVideoFrameCallback(step);v.addEventListener('ended',()=>setTimeout(fin,80));v.play().catch(no)});
  await enc.flush();enc.close();if(encErr)throw encErr;if(n<5)throw new Error('video_failed');muxer.finalize();
  return {mp4:new Blob([muxer.target.buffer],{type:'video/mp4'}),poster,w:W,h:H}}
 finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}}
async function uploadVideo(productId,file,onProg){
 const r=await processVideo(file,onProg);if(r.mp4.size>30*1024*1024)throw new Error('video_too_big');
 const base=`p/${productId}/video-${Date.now().toString(36)}${Math.random().toString(36).slice(2,6)}`;
 const up=async(path,blob)=>{const {error}=await sb.storage.from('products').upload(path,blob,{contentType:blob.type,cacheControl:'31536000',upsert:false});if(error)throw error};
 await up(`${base}.mp4`,r.mp4);await up(`${base}-poster.jpg`,r.poster);
 return {src:`${base}.mp4`,poster:`${base}-poster.jpg`,size:r.mp4.size}}
async function uploadPhoto(productId,color,file){
 const [big,small]=await shrinkPair(file);
 const ext=big.type==='image/webp'?'webp':'jpg',base=`p/${productId}/${color}-${Date.now().toString(36)}${Math.random().toString(36).slice(2,6)}`;
 const up=async(path,blob)=>{const {error}=await sb.storage.from('products').upload(path,blob,{contentType:blob.type,cacheControl:'31536000',upsert:false});if(error)throw error};
 await up(`${base}-1600.${ext}`,big);await up(`${base}-700.${ext}`,small);
 return {src:`${base}-1600.${ext}`,thumb:`${base}-700.${ext}`}}
const removePhotoFiles=x=>{const paths=[x.src,x.thumb].filter(v=>v&&!v.startsWith('img/'));if(paths.length)sb.storage.from('products').remove(paths).catch(()=>{})};

function openProduct(p){
 const isNew=!p;p=p||{id:'',name:'',name_ar:'',category:'Dresses',price:'',compare_at_price:null,colors:[],sizes:['XS','S','M','L','XL'],is_preorder:false,active:false,track_stock:true,sold_out_sizes:[],images:{},sort:100};
 const cols=[...p.colors],sizes=[...p.sizes];const colName=c=>{const k=O.colors.find(x=>x.key===c);return k?k.name_ar:c},colHex=c=>{const k=O.colors.find(x=>x.key===c);return k?k.hex:'#ccc'};
 const st=(c,s)=>O.stock.find(x=>x.product_id===p.id&&x.c===c&&x.s===s);
 const sw=c=>`<span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${colHex(c)};border:1px solid var(--line);vertical-align:-2px"></span>`;
 const sh=sheet(isNew?'موديل جديد':esc(p.name_ar||p.name),`<div class="grid">
 <div class="card form">
  <div class="two"><label class="f">الاسم بالإنجليزي (بيظهر على الموقع)<input type="text" id="pn" value="${esc(p.name)}" maxlength="80" dir="ltr" placeholder="The Linen Dress"></label>
   <label class="f">الاسم بالعربي<input type="text" id="pna" value="${esc(p.name_ar||'')}" maxlength="80" dir="rtl" placeholder="الفستان الكتان"></label></div>
  <div class="two"><label class="f">النوع<select id="pc">${Object.entries(CATS).map(([k,l])=>opt(k,l,p.category)).join('')}${p.category&&!CATS[p.category]?opt(p.category,p.category,p.category):''}</select></label>
   <label class="f">الكوليكشن<select id="pcoll">${opt('','من غير كوليكشن',p.collection||'')}${opt('Summer','كوليكشن الصيف',p.collection)}${opt('Winter','كوليكشن الشتا',p.collection)}</select></label></div>
  <div class="two"><label class="f">سعر البيع<input type="number" id="pp" min="0" step="1" value="${p.price}" class="tnum"></label>
   <label class="f">السعر قبل الخصم (اختياري)<input type="number" id="pw" min="0" step="1" value="${p.compare_at_price??''}" class="tnum"></label></div>
  <div class="two"><label class="f">تكلفة القطعة عليك<input type="number" id="pcost" min="0" step="0.01" value="${O.costs[p.id]??''}" class="tnum" placeholder="بتتحسب من التشغيلات"></label>
   <label class="f">الترتيب على الموقع (الأصغر الأول)<input type="number" id="psort" step="1" value="${p.sort??100}" class="tnum"></label></div>
  <div id="pSug"></div>
  <label class="f">الوصف بالإنجليزي<textarea id="pd" rows="3" dir="ltr">${esc(p.description||'')}</textarea></label>
  <label class="f">الوصف بالعربي<textarea id="pda" rows="3" dir="rtl">${esc(p.description_ar||'')}</textarea></label>
  <div class="two"><label class="f">القماش والغسيل (إنجليزي)<input type="text" id="pf" value="${esc(p.fabric||'')}" dir="ltr" placeholder="Linen. Cool wash."></label>
   <label class="f">القماش والغسيل (عربي)<input type="text" id="pfa" value="${esc(p.fabric_ar||'')}" dir="rtl" placeholder="كتان. غسيل بارد."></label></div>
  <div><span class="small muted">الألوان:</span><div class="chips" id="colChips" style="flex-wrap:wrap;margin-top:6px"></div>
   <div class="row" style="margin-top:6px"><select id="colAdd" style="max-width:220px"></select></div><div id="newColor"></div></div>
  <div><span class="small muted">المقاسات:</span><div class="chips" id="sizeChips" style="flex-wrap:wrap;margin-top:6px"></div>
   <input type="text" id="psz" dir="ltr" placeholder="ضيف مقاسات (افصل بفاصلة)، مثلاً: XXL" style="margin-top:6px"></div><div id="varDel"></div>
  <label class="toggle"><input type="checkbox" id="pa"${p.active?' checked':''}> ظاهر على الموقع ومتاح للبيع</label>
  <label class="toggle"><input type="checkbox" id="pnew"${p.is_new?' checked':''}> عليه علامة "جديد"</label>
  <label class="toggle"><input type="checkbox" id="pbest"${p.is_best?' checked':''}> من "الأكثر مبيعًا" في الصفحة الرئيسية</label>
  <label class="toggle"><input type="checkbox" id="ppre"${p.is_preorder?' checked':''}> طلب مسبق بس (لسه مش متوفر)</label>
  <div class="two" id="etaBox"${p.is_preorder?'':' hidden'}><label class="f">هيوصل إمتى (إنجليزي)<input type="text" id="peta" value="${esc(p.eta||'')}" dir="ltr" placeholder="mid-January"></label><label class="f">هيوصل إمتى (عربي)<input type="text" id="petaa" value="${esc(p.eta_ar||'')}" dir="rtl" placeholder="منتصف يناير"></label></div>
  <label class="toggle"><input type="checkbox" id="ptr"${p.track_stock?' checked':''}> بيع على قد المخزن (المقاس يتقفل لوحده لما يخلص)</label>
  <div id="manualSold"${p.track_stock?' hidden':''}><span class="small muted">مقاسات خلصانة (تقفلها بإيدك):</span><div class="sizes" style="margin-top:6px">${p.sizes.map(z=>`<button type="button" class="sz" data-z="${esc(z)}" aria-pressed="${(p.sold_out_sizes||[]).includes(z)}">${esc(z)}</button>`).join('')}</div></div>
  <p class="err" id="pErr"></p><button class="btn" id="pSave">${isNew?'إضافة الموديل':'حفظ'}</button>
  ${isNew?'<p class="small muted" style="margin:0">بعد ما تضيفه هتقدر ترفع صوره. الموديل مش هيظهر على الموقع غير لما تعلّم "ظاهر على الموقع" ويكون ليه صور.</p>':''}
 </div>
 ${isNew?'':`<div class="card"><h2 style="margin-top:0">الصور</h2><p class="small muted">أول صورة في كل لون هي اللي بتظهر في كارت الموديل، والتانية بتظهر لما الماوس يعدي عليه. الصور بتتصغّر لوحدها قبل الرفع.</p><div id="photos" class="grid"></div></div>`}
 ${isNew?'':`<div class="card"><h2 style="margin-top:0">المخزن</h2>
  <p class="small muted">اكتب عدد القطع اللي عندك فعلاً في المخزن، بما فيها القطع المحجوزة لأوردرات لسه ما اتشحنتش. "متاح" = اللي ممكن يتباع دلوقتي.</p>
  ${!p.track_stock?'<p class="small" style="color:var(--warn)">أول ما تحفظ الكميات، الموقع هيبيع على قد المخزن بس، والمقاس اللي كميته صفر هيتقفل.</p>':''}
  <div class="tw"><table class="t"><thead><tr><th>اللون</th>${p.sizes.map(z=>`<th class="ltr">${esc(z)}</th>`).join('')}</tr></thead><tbody>
  ${(p.colors.length?p.colors:['']).map(c=>`<tr><td>${c?sw(c)+' ':''}${esc(colName(c)||'—')}</td>${p.sizes.map(z=>{const v=st(c,z);const held=v?v.on_hand-v.available:0;return `<td><input type="number" min="0" step="1" class="tnum" data-c="${esc(c)}" data-s="${esc(z)}" value="${v?v.on_hand:0}" style="min-width:62px;max-width:76px;padding:6px 8px;min-height:38px">
   ${v?`<div class="small ${v.available<=0?'err':'muted'}" style="margin-top:2px">متاح ${v.available}${held>0?` · محجوز ${held}`:''}</div>`:''}</td>`}).join('')}</tr>`).join('')}
  </tbody></table></div>
  <p class="err" id="sErr"></p><button class="btn ghost" id="sSave" style="margin-top:8px">حفظ الكميات</button></div>`}
 ${isNew?'':`<div class="card"><h2 style="margin-top:0">فيديو «شوفها لايف»</h2>
  <p class="small muted">فيديو قصير للقطعة وهي ملبوسة (أقصى حاجة 45 ثانية). بيظهر على الموقع كزرار "شوفها لايف" فوق صور الموديل. البرنامج بيصغّره قبل الرفع وبيشيل الصوت.</p>
  <div id="vidBox"></div></div>`}
 ${isNew?'':`<div class="card"><h2 style="margin-top:0">المقاسات و«اعرف مقاسك»</h2>
  <p class="small muted">لكل مقاس اكتب مين اللي بيلبسه (الوزن بالكيلو والطول بالسنتي)، ومقاسات القطعة نفسها بالسنتي وهي مفرودة. عرض الصدر من تحت الإبط للإبط. سيب أي خانة مش عارفها فاضية.</p>
  <p class="small muted">زرار «اعرف مقاسك» بيظهر في صفحة الموديل على الموقع لما تكتب الوزن من/إلى لمقاسين على الأقل، و«دليل المقاسات» بيظهر لما تكتب أي مقاس للقطعة.</p>
  <div class="tw"><table class="t" id="fitT"><thead><tr><th>المقاس</th><th>وزن من</th><th>وزن إلى</th><th>طول من</th><th>طول إلى</th><th>عرض الصدر</th><th>طول القطعة</th><th>الكتف</th><th>الكم</th></tr></thead><tbody>
  ${p.sizes.map(z=>{const f=(p.fit||{})[z]||{};return `<tr data-z="${esc(z)}"><td class="ltr"><b>${esc(z)}</b></td>${['wmin','wmax','hmin','hmax','chest','length','shoulder','sleeve'].map(k=>`<td><input type="number" min="0" step="0.5" class="tnum" data-k="${k}" value="${f[k]??''}" style="min-width:58px;max-width:72px;padding:6px 8px;min-height:38px"></td>`).join('')}</tr>`}).join('')}
  </tbody></table></div>
  <p class="err" id="fitErr"></p><div class="row"><button class="btn ghost" id="fitSave" style="margin-top:8px">حفظ المقاسات</button><span class="okmsg" id="fitOk"></span></div></div>`}
 ${isNew?'':`<div class="card">${p.archived?`<button class="btn small ok" id="pDel">رجّع الموديل للقوايم</button>`:delBtn('مسح الموديل','id="pDel"')}<div id="pDelBox"></div></div>`}
 </div>`);
 const reopen=async()=>{await Promise.all([loadProducts(),loadStock()]);if(curRoute()==='stock')await stockView();const np=O.products.find(x=>x.id===p.id);if(np)openProduct(np);else closeSheet()};

 // colours
 const drawCols=()=>{$('#colChips',sh).innerHTML=cols.map(c=>`<span class="chip">${sw(c)} ${esc(colName(c))} <button type="button" class="x" data-rmc="${esc(c)}" style="width:22px;height:22px;font-size:.7rem" aria-label="شيل ${esc(colName(c))}">✕</button></span>`).join('')||'<span class="small muted">مفيش ألوان لسه</span>';
  $('#colAdd',sh).innerHTML=`<option value="">+ ضيف لون…</option>${O.colors.filter(c=>!cols.includes(c.key)).map(c=>opt(c.key,c.name_ar+' · '+c.name_en)).join('')}<option value="__new">+ لون جديد مش في القايمة…</option>`;
  $$('[data-rmc]',sh).forEach(b=>b.onclick=()=>{const c=b.dataset.rmc;if(!isNew&&p.colors.includes(c))confirmDelete('color',p.id,c,$('#varDel',sh),reopen);else{cols.splice(cols.indexOf(c),1);drawCols()}})};
 $('#colAdd',sh).onchange=e=>{const v=e.target.value;if(!v)return;if(v==='__new'){e.target.value='';openColorForm($('#newColor',sh),key=>{if(key&&!cols.includes(key))cols.push(key);drawCols()});return}cols.push(v);drawCols()};
 drawCols();
 // sizes
 const drawSizes=()=>{$('#sizeChips',sh).innerHTML=sizes.map(z=>`<span class="chip ltr">${esc(z)} <button type="button" class="x" data-rms="${esc(z)}" style="width:22px;height:22px;font-size:.7rem" aria-label="شيل ${esc(z)}">✕</button></span>`).join('');
  $$('[data-rms]',sh).forEach(b=>b.onclick=()=>{const z=b.dataset.rms;if(!isNew&&p.sizes.includes(z))confirmDelete('size',p.id,z,$('#varDel',sh),reopen);else{sizes.splice(sizes.indexOf(z),1);drawSizes()}})};
 drawSizes();
 $('#ppre',sh).onchange=e=>{$('#etaBox',sh).hidden=!e.target.checked};
 $('#ptr',sh).onchange=e=>{$('#manualSold',sh).hidden=e.target.checked};
 $$('.sz',sh).forEach(b=>b.onclick=()=>b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true'));
 let lastRun=null;
 const sug=()=>{const box=$('#pSug',sh);if(!box)return;box.innerHTML=priceBox(N($('#pcost',sh).value)||0,N($('#pp',sh).value)||0,{useBtn:true,P:lastRun?runPricing(lastRun):null,
   src:lastRun?`حسب تسعير آخر تشغيلة للموديل ده (<span class="ltr">${esc(lastRun.code)}</span>).`:'حسب التسعير الافتراضي، لأن الموديل ده مالوش تشغيلات لسه.'});
  const u=$('[data-usesug]',box);if(u)u.onclick=()=>{$('#pp',sh).value=u.dataset.usesug;sug();toast('السعر اتغيّر. دوس حفظ عشان يتسجل')}};
 ['#pcost','#pp'].forEach(k=>$(k,sh).addEventListener('input',sug));sug();loadPricing().then(sug,()=>{});
 if(!isNew)sb.from('workshop_runs').select('code,pricing').eq('product_id',p.id).order('happened_on',{ascending:false}).order('id',{ascending:false}).limit(1).then(({data})=>{if(data&&data[0]){lastRun=data[0];sug()}},()=>{});
 const list=s=>String(s||'').split(/[,،]/).map(x=>x.trim().toUpperCase()).filter(Boolean);
 $('#pSave',sh).onclick=async e=>{const price=N($('#pp',sh).value),was=N($('#pw',sh).value),cost=N($('#pcost',sh).value),err=$('#pErr',sh);
  const allSizes=[...sizes,...list($('#psz',sh).value).filter(z=>!sizes.includes(z))];
  if(!$('#pn',sh).value.trim())return err.textContent='اكتب اسم الموديل بالإنجليزي (ده اللي بيظهر في لينك الموديل)';
  if(price==null||!(price>=0)||price%1)return err.textContent='اكتب سعر البيع رقم صحيح';
  if(was!=null&&was<=price)return err.textContent='السعر قبل الخصم لازم يكون أكبر من سعر البيع، أو سيبه فاضي';
  if(!cols.length)return err.textContent='ضيف لون واحد على الأقل';
  if(!allSizes.length)return err.textContent='ضيف مقاس واحد على الأقل';
  const body={id:p.id||null,name:$('#pn',sh).value,name_ar:$('#pna',sh).value,category:$('#pc',sh).value,collection:$('#pcoll',sh).value,price,compare_at_price:was,unit_cost:cost,sort:N($('#psort',sh).value)??100,
   description:$('#pd',sh).value,description_ar:$('#pda',sh).value,fabric:$('#pf',sh).value,fabric_ar:$('#pfa',sh).value,eta:$('#peta',sh).value,eta_ar:$('#petaa',sh).value,
   is_new:$('#pnew',sh).checked,is_best:$('#pbest',sh).checked,is_preorder:$('#ppre',sh).checked,active:$('#pa',sh).checked,track_stock:$('#ptr',sh).checked,
   sold_out_sizes:$$('.sz[aria-pressed=true]',sh).map(b=>b.dataset.z),colors:cols,sizes:allSizes};
  const id=await act(e.target,err,()=>rpc('owner_save_product',{p:body}),isNew?'اتضاف الموديل. ارفع صوره دلوقتي':'اتحفظ');
  if(id){p.id=id;await reopen()}};

 // "See it live" video
 const vb=$('#vidBox',sh);
 const drawVid=()=>{if(!vb)return;const v=p.video;
  vb.innerHTML=`${v&&v.src?`<video src="${psrc(v.src)}" poster="${psrc(v.poster)}" controls muted playsinline preload="metadata" style="width:100%;max-width:260px;border-radius:10px;background:#000;display:block"></video>`:''}
   <div class="row" style="margin-top:10px;gap:10px;flex-wrap:wrap"><label class="btn ghost small" style="cursor:pointer">${v&&v.src?'غيّر الفيديو':'ارفع فيديو'}<input type="file" accept="video/*" id="vidIn" hidden></label>${v&&v.src?`<button type="button" class="btn ghost small" id="vidDel">شيل الفيديو</button>`:''}</div>
   <p class="small muted" id="vidSt" style="margin:6px 0 0"></p><p class="err" id="vidErr"></p>`;
  const old=v&&v.src?{...v}:null,stE=$('#vidSt',vb),errE=$('#vidErr',vb);
  const rmFiles=o=>{if(o)sb.storage.from('products').remove([o.src,o.poster].filter(x=>x&&x.startsWith('p/'))).catch(()=>{})};
  const setVid=async val=>{const {data,error}=await rpc('owner_set_video',{p_product:p.id,p_video:val});if(error)throw error;p.video=data;const op=O.products.find(x=>x.id===p.id);if(op)op.video=data};
  $('#vidIn',vb).onchange=async e=>{const f=e.target.files[0];if(!f)return;$$('button,input',vb).forEach(b=>b.disabled=true);errE.textContent='';stE.textContent='بيتجهز الفيديو… خليك على الصفحة دي';
   let nv=null;try{nv=await uploadVideo(p.id,f,x=>{stE.textContent=`بيتجهز الفيديو… ${Math.round(x*100)}%`});stE.textContent='بيترفع…';
    await setVid({src:nv.src,poster:nv.poster});rmFiles(old);toast(`اترفع الفيديو (${(nv.size/1048576).toFixed(1)} ميجا)`);drawVid()}
   catch(x){if(nv)rmFiles(nv);stE.textContent='';errE.textContent=opsErr(x);$$('button,input',vb).forEach(b=>b.disabled=false)}};
  const d=$('#vidDel',vb);if(d)d.onclick=async()=>{d.disabled=true;try{await setVid(null);rmFiles(old);toast('اتشال الفيديو');drawVid()}catch(x){errE.textContent=opsErr(x);d.disabled=false}}};
 drawVid();
 // size finder data
 if($('#fitSave',sh))$('#fitSave',sh).onclick=async e=>{const err=$('#fitErr',sh),ok=$('#fitOk',sh);err.textContent='';ok.textContent='';const body={};
  for(const tr of $$('#fitT tbody tr',sh)){const z=tr.dataset.z,r={};for(const i of $$('input',tr)){const v=i.value.trim();if(v==='')continue;const n=N(v);if(n==null||n<=0)return err.textContent=`رقم مش مظبوط في مقاس ${z}`;r[i.dataset.k]=n}
   if((r.wmin!=null)!==(r.wmax!=null))return err.textContent=`اكتب الوزن من وإلى الاتنين في مقاس ${z}`;
   if(r.wmin!=null&&r.wmin>r.wmax)return err.textContent=`الوزن "من" أكبر من "إلى" في مقاس ${z}`;
   if(r.hmin!=null&&r.hmax!=null&&r.hmin>r.hmax)return err.textContent=`الطول "من" أكبر من "إلى" في مقاس ${z}`;
   if(Object.keys(r).length)body[z]=r}
  const d=await act(e.target,err,()=>rpc('owner_save_fit',{p_id:p.id,p:body}),null);
  if(d){p.fit=d;const op=O.products.find(x=>x.id===p.id);if(op)op.fit=d;const n=Object.values(d).filter(r=>r.wmin!=null).length;
   ok.textContent=n>=2?'اتحفظ. «اعرف مقاسك» ظاهر على الموقع للموديل ده.':'اتحفظ. اكتب الوزن لمقاسين على الأقل عشان «اعرف مقاسك» يظهر.'}};
 // photos
 if($('#photos',sh)){const imgs=JSON.parse(JSON.stringify(p.images||{}));
  const saveImgs=async(msg)=>{const {data,error}=await rpc('owner_set_images',{p_product:p.id,p_images:imgs});if(error){toast(opsErr(error));return false}p.images=data;const op=O.products.find(x=>x.id===p.id);if(op)op.images=data;if(msg)toast(msg);return true};
  const drawPhotos=()=>{$('#photos',sh).innerHTML=p.colors.map(c=>{const a=imgs[c]||[];return `<div data-pc="${esc(c)}"><div class="row" style="justify-content:space-between"><b>${sw(c)} ${esc(colName(c))}</b><span class="small muted">${a.length} صورة</span></div>
   <div class="row" style="margin-top:6px;align-items:flex-start">${a.map((x,i)=>`<div style="display:grid;gap:4px;width:92px"><img src="${psrc(x.thumb)}" alt="" style="width:92px;aspect-ratio:4/5;object-fit:cover;border-radius:8px;border:1px solid var(--line);background:var(--mist)">
    <div class="row" style="gap:4px">${i?`<button type="button" class="btn small ghost" data-main="${i}" style="min-height:28px;padding:0 6px;font-size:.72rem">الأساسية</button>`:'<span class="small muted" style="font-size:.72rem">الأساسية</span>'}<button type="button" class="x" data-rmi="${i}" style="width:28px;height:28px;font-size:.75rem" aria-label="مسح الصورة">✕</button></div></div>`).join('')}
    <label class="btn small ghost" style="width:92px;aspect-ratio:4/5;height:auto;white-space:normal;text-align:center">+ صور<input type="file" accept="image/*" multiple hidden data-up></label></div><p class="small muted" data-st></p></div>`}).join('<hr style="border:0;border-top:1px dashed var(--line);width:100%">')||'<p class="small muted">ضيف ألوان للموديل الأول.</p>';
   $$('[data-pc]',sh).forEach(box=>{const c=box.dataset.pc;
    $('[data-up]',box).onchange=async e=>{const files=[...e.target.files].slice(0,12);if(!files.length)return;const stEl=$('[data-st]',box);imgs[c]=imgs[c]||[];let done=0,failedN=0;
     for(const f of files){stEl.textContent=`بيرفع ${done+1} من ${files.length}…`;try{imgs[c].push(await uploadPhoto(p.id,c,f));done++}catch(x){failedN++}}
     imgs[c]=imgs[c].slice(0,12);if(done)await saveImgs(`اترفعت ${done} صورة`);if(failedN)toast(`${failedN} صورة ما اترفعتش. اتأكد إنها صورة ومش أكبر من 20 ميجا.`);drawPhotos()};
    $$('[data-main]',box).forEach(b=>b.onclick=async()=>{const i=+b.dataset.main;const [x]=imgs[c].splice(i,1);imgs[c].unshift(x);if(await saveImgs('اتغيرت الصورة الأساسية'))drawPhotos()});
    $$('[data-rmi]',box).forEach(b=>b.onclick=async()=>{const i=+b.dataset.rmi;const [x]=imgs[c].splice(i,1);if(await saveImgs('اتمسحت الصورة')){removePhotoFiles(x);drawPhotos()}else{imgs[c].splice(i,0,x)}})})};
  drawPhotos()}

 if($('#pDel',sh))$('#pDel',sh).onclick=()=>confirmDelete(p.archived?'product_restore':'product',p.id,null,$('#pDelBox',sh),async r=>{if(r.action==='delete'){Object.values(p.images||{}).flat().forEach(removePhotoFiles);closeSheet();await loadProducts();if(curRoute()==='stock')stockView()}else reopen()});
 if($('#sSave',sh))$('#sSave',sh).onclick=async e=>{const items=[];let bad=false;
  $$('input[data-s]',sh).forEach(i=>{const v=N(i.value);if(v==null||v<0||v%1)bad=true;items.push({c:i.dataset.c,s:i.dataset.s,on_hand:v})});
  if(bad)return $('#sErr',sh).textContent='الكميات لازم تكون أرقام صحيحة';
  const ok=await act(e.target,$('#sErr',sh),()=>rpc('owner_set_stock',{p_product:p.id,p_items:items}),'اتحفظت الكميات');
  if(ok)reopen()};
}

// Small form for a new colour (or editing one): names in both languages and the swatch colour.
function openColorForm(box,onDone,c){c=c||{key:'',name_en:'',name_ar:'',hex:'#8A7B6A'};
 box.innerHTML=`<div class="card form" style="margin-top:8px"><div class="two"><label class="f">الاسم بالعربي<input type="text" data-k="ar" value="${esc(c.name_ar)}" dir="rtl" maxlength="30" placeholder="كحلي"></label><label class="f">الاسم بالإنجليزي<input type="text" data-k="en" value="${esc(c.name_en)}" dir="ltr" maxlength="30" placeholder="Navy"></label></div>
  <label class="f">اللون<input type="color" data-k="hex" value="${esc(c.hex)}" style="width:72px;height:44px;padding:2px"></label><p class="err" data-k="err"></p>
  <div class="row"><button type="button" class="btn small" data-k="save">حفظ اللون</button><button type="button" class="btn small ghost" data-k="no">إلغاء</button></div></div>`;
 $('[data-k=no]',box).onclick=()=>box.innerHTML='';
 $('[data-k=save]',box).onclick=async e=>{const body={key:c.key||null,name_ar:$('[data-k=ar]',box).value,name_en:$('[data-k=en]',box).value,hex:$('[data-k=hex]',box).value};
  if(!body.name_ar.trim()||!body.name_en.trim())return $('[data-k=err]',box).textContent='اكتب اسم اللون بالعربي والإنجليزي';
  const key=await act(e.target,$('[data-k=err]',box),()=>rpc('owner_save_color',{p:body}),'اتحفظ اللون');if(!key)return;await loadColors();box.innerHTML='';onDone&&onDone(key)}}

async function colorsView(){const el=loadingInto('الألوان');try{await loadColors()}catch(e){return failed(el,e)}if(!el.isConnected)return;
 el.innerHTML=`<p class="small muted">الألوان دي بتظهر على الموقع بأسمائها ودايرة اللون. أي موديل بتختار ألوانه من القايمة دي.</p>
 <div class="row" style="margin-bottom:10px"><button class="btn" id="newCol">+ لون جديد</button></div><div id="colForm"></div>
 <div class="list">${O.colors.map(c=>`<div class="card" data-col="${esc(c.key)}"><div class="row" style="justify-content:space-between"><span><span style="display:inline-block;width:20px;height:20px;border-radius:50%;background:${c.hex};border:1px solid var(--line);vertical-align:-5px"></span> <b>${esc(c.name_ar)}</b> <span class="muted ltr">${esc(c.name_en)}</span></span>
  <span class="row"><button class="btn small ghost" data-edit>تعديل</button><button class="btn small bad" data-del>مسح</button></span></div><div data-box></div></div>`).join('')}</div>`;
 $('#newCol').onclick=()=>openColorForm($('#colForm'),()=>colorsView());
 $$('[data-col]').forEach(card=>{const c=O.colors.find(x=>x.key===card.dataset.col);
  $('[data-edit]',card).onclick=()=>openColorForm($('[data-box]',card),()=>colorsView(),c);
  $('[data-del]',card).onclick=()=>confirmDelete('color_def',c.key,null,$('[data-box]',card),()=>colorsView())})}

/* ---------------- making: runs, materials, suppliers ---------------- */
/* ---------------- Suggested selling price ----------------
   price = full cost ÷ (1 − margin − returns), rounded up. Full cost = cost per piece (from the runs)
   + packaging + the piece's share of ads. Margin and returns are shares of the selling price. */
let PRICING=null;
const PRICING0={packaging:0,ads:0,returns_pct:0,margin_pct:40,round_to:50,set:false};
async function loadPricing(force){if(PRICING&&!force)return PRICING;
 const {data,error}=await sb.from('owner_settings').select('pricing').eq('id',1).maybeSingle();if(error)throw error;
 PRICING={...PRICING0,...((data&&data.pricing)||{})};return PRICING}
function priceMath(cost,price,P=PRICING||PRICING0){
 const full=(+cost||0)+(+P.packaging||0)+(+P.ads||0),m=(+P.margin_pct||0)/100,r=(+P.returns_pct||0)/100,step=+P.round_to||1;
 const raw=full/(1-m-r),sug=full>0?Math.ceil(raw/step-1e-9)*step:0;
 let now=null;if(price>0){const keep=price*(1-r),profit=keep-full;now={profit,margin:profit/price,maxDisc:Math.max(0,1-full/keep),low:profit/price<m-0.005}}
 return {full,sug,now,m,r}}
const pct=x=>`${Math.round(x*1000)/10}%`;
// The box shown in a run, in the new-run form and in the product editor. cost: cost per piece; price: current selling price (or 0).
// P: the pricing to use (a run's own, or the defaults). run: id of the run it belongs to (shows an edit button). src: line saying which pricing this is.
const runPricing=r=>({...PRICING0,...((r&&r.pricing)||PRICING||{})});
function priceBox(cost,price,{useBtn=false,P=null,run=null,src='',links=true}={}){P=P||PRICING||PRICING0;
 if(!(+cost>0))return `<div class="psug small muted">اكتب تكلفة القطعة، أو سجّل تشغيلة للموديل ده، عشان يطلع السعر المقترح.</div>`;
 const x=priceMath(cost,price,P),parts=[`تكلفة القطعة ${money(+cost)}`];
 if(+P.packaging)parts.push(`تغليف ${money(+P.packaging)}`);if(+P.ads)parts.push(`إعلانات ${money(+P.ads)}`);
 return `<div class="psug"><div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><span>السعر المقترح</span><b class="tnum" style="font-size:1.25rem">${money(x.sug)}</b></div>
  <div class="small muted">التكلفة الكاملة ${money(Math.round(x.full*100)/100)}${parts.length>1?` (${parts.join(' + ')})`:''} · هامش ${pct(x.m)}${x.r?` · مرتجعات ${pct(x.r)}`:''}${+P.round_to>1?` · تقريب لأقرب ${P.round_to}`:''}</div>
  ${x.now?`<div class="small" style="margin-top:6px;${x.now.low?'color:var(--warn)':''}">سعرك الحالي ${money(price)}: ${x.now.profit>=0?`بيكسّبك ${money(Math.round(x.now.profit))} في القطعة (هامش ${pct(x.now.margin)})${x.now.low?'، أقل من الهامش اللي حاطه':''}.`:`بتخسر ${money(Math.round(-x.now.profit))} في القطعة.`}
   ${x.now.profit>0?` أقصى خصم من غير خسارة: ${pct(Math.floor(x.now.maxDisc*100)/100)}.`:''}</div>`:''}
  ${src?`<div class="small muted" style="margin-top:6px">${src}</div>`:''}
  ${links?`<div class="row small" style="gap:12px;margin-top:6px">${useBtn&&x.sug&&x.sug!==price?`<button type="button" class="linkbtn" data-usesug="${x.sug}">استخدم السعر ده</button>`:''}${run?`<button type="button" class="linkbtn" data-runpr="${run}">عدّل تسعير التشغيلة دي</button>`:'<a href="#pricing">التسعير الافتراضي</a>'}</div>`:''}</div>`}
// The pricing inputs, shared by the defaults page, each run and the new-run form.
function pricingFields(P){return `
 <div class="card"><h2 style="margin-top:0">مصاريف على كل قطعة (بالجنيه)</h2>
  <label class="f">التغليف (الكيس، التيكت، الكارت…)<input type="number" name="pk" min="0" step="0.5" class="tnum" value="${+P.packaging||0}"></label>
  <label class="f">نصيب القطعة من الإعلانات<input type="number" name="ad" min="0" step="0.5" class="tnum" value="${+P.ads||0}"></label>
  <div class="row small" style="gap:6px;flex-wrap:wrap;align-items:center"><span class="muted">احسبها:</span><input type="number" name="adm" min="0" step="100" class="tnum" placeholder="صرف الإعلانات في الشهر" style="max-width:170px"><span>÷</span><input type="number" name="adp" min="1" step="1" class="tnum" placeholder="قطع بتتباع في الشهر" style="max-width:160px"><button type="button" class="linkbtn" data-adgo>احسب</button></div></div>
 <div class="card"><h2 style="margin-top:0">نسب من سعر البيع</h2>
  <label class="f">الهامش اللي عايزه (%)<input type="number" name="mg" min="0" max="85" step="1" class="tnum" value="${+P.margin_pct||0}"></label>
  <p class="small muted" style="margin:0">من كل 100 جنيه بتبيع بيها، كام يفضل لك مكسب.</p>
  <label class="f">المرتجعات (%)<input type="number" name="rt" min="0" max="50" step="0.5" class="tnum" value="${+P.returns_pct||0}"></label>
  <p class="small muted" style="margin:0">تقريبًا كام في المية من الأوردرات بترجع ومصاريفها عليك.</p></div>
 <div class="card"><label class="f">تقريب السعر لأقرب<select name="rd">${[1,5,10,25,50,100].map(v=>opt(v,v===1?'جنيه (من غير تقريب)':v+' جنيه',P.round_to)).join('')}</select></label></div>`}
const readPricing=root=>({packaging:N($('[name=pk]',root).value)||0,ads:N($('[name=ad]',root).value)||0,margin_pct:N($('[name=mg]',root).value)||0,returns_pct:N($('[name=rt]',root).value)||0,round_to:+$('[name=rd]',root).value,set:true});
const pricingProblem=v=>v.margin_pct>85?'الهامش كبير أوي':v.margin_pct+v.returns_pct>=90?'الهامش والمرتجعات مع بعض لازم يكونوا أقل من 90%':'';
// Wires the inputs: the ads calculator and a callback on every change.
function bindPricing(root,onChange,errEl){const go=$('[data-adgo]',root);
 if(go)go.onclick=()=>{const m=N($('[name=adm]',root).value),n=N($('[name=adp]',root).value);if(!(m>=0)||!(n>0)){if(errEl)errEl.textContent='اكتب صرف الإعلانات وعدد القطع';return}$('[name=ad]',root).value=Math.round(m/n*100)/100;if(errEl)errEl.textContent='';onChange()};
 $$('input,select',root).forEach(i=>{i.addEventListener('input',onChange);i.addEventListener('change',onChange)})}
const pricingErr=x=>/bad_pricing_pct/.test(x.message||'')?'الهامش والمرتجعات مش مظبوطين':opsErr(x);
async function pricingView(){const el=loadingInto('التسعير الافتراضي');let P;try{P=await loadPricing(true)}catch(e){return failed(el,e)}if(!el.isConnected)return;
 el.innerHTML=`<p class="small muted" style="margin-top:0">كل تشغيلة ليها إعدادات تسعير خاصة بيها، وتقدر تغيّرها من التشغيلة نفسها. الأرقام اللي هنا بتتحط تلقائيًا في أي تشغيلة جديدة، وتغييرها مش بيغيّر التشغيلات اللي اتسجلت قبل كده. ومش بتغيّر أسعار الموقع لوحدها.</p>
 <form class="form" id="prForm" novalidate>${pricingFields(P)}
 <div class="card"><h2 style="margin-top:0">مثال</h2><div class="row small" style="gap:8px;align-items:center"><span>لو تكلفة القطعة</span><input type="number" id="prEx" min="0" step="1" class="tnum" value="400" style="max-width:110px"><span>ج.م</span></div><div id="prPrev" style="margin-top:10px"></div></div>
 <div class="row"><button class="btn">حفظ</button><span class="okmsg" id="prOk"></span></div><p class="err" id="prErr"></p></form>`;
 const f=$('#prForm');
 const prev=()=>{$('#prOk').textContent='';const v=readPricing(f),bad=pricingProblem(v);$('#prErr').textContent=bad;if(bad)return;$('#prPrev').innerHTML=priceBox(N($('#prEx').value)||0,0,{P:v,links:false})};
 bindPricing(f,prev,$('#prErr'));$('#prEx').oninput=prev;prev();
 f.onsubmit=async e=>{e.preventDefault();const v=readPricing(f),err=$('#prErr'),ok=$('#prOk'),b=$('button.btn',f);
  if(pricingProblem(v))return;b.disabled=true;
  try{const {data,error}=await rpc('owner_save_pricing',{p:v});if(error)throw error;PRICING={...PRICING0,...data};ok.textContent='اتحفظ'}catch(x){err.textContent=pricingErr(x)}finally{b.disabled=false}}}
// Edit one run's pricing, inside its card.
function openRunPricing(box,r,done){const P=runPricing(r);
 box.innerHTML=`<form class="form" novalidate style="margin-top:10px"><p class="small muted" style="margin:0">التسعير ده للتشغيلة <span class="ltr">${esc(r.code)}</span> بس.</p>${pricingFields(P)}
  <div data-prev></div><div class="row"><button class="btn">حفظ</button><button type="button" class="btn ghost" data-cancel>إلغاء</button><button type="button" class="linkbtn" data-def>رجّع التسعير الافتراضي</button></div><p class="err"></p></form>`;
 const f=$('form',box),err=$('.err',f),prod=O.products.find(p=>p.id===r.product_id)||{};
 const prev=()=>{const v=readPricing(f),bad=pricingProblem(v);err.textContent=bad;if(!bad)$('[data-prev]',f).innerHTML=priceBox(r.cost_per_piece,prod.price||0,{P:v,links:false})};
 bindPricing(f,prev,err);prev();
 $('[data-cancel]',f).onclick=()=>{box.innerHTML=''};
 $('[data-def]',f).onclick=()=>{const D={...PRICING0,...(PRICING||{})};$('[name=pk]',f).value=+D.packaging||0;$('[name=ad]',f).value=+D.ads||0;$('[name=mg]',f).value=+D.margin_pct||0;$('[name=rt]',f).value=+D.returns_pct||0;$('[name=rd]',f).value=D.round_to;prev()};
 f.onsubmit=async e=>{e.preventDefault();const v=readPricing(f);if(pricingProblem(v))return;const b=$('button.btn',f);b.disabled=true;
  try{const {data,error}=await rpc('owner_save_run_pricing',{p_run:r.id,p:v});if(error)throw error;r.pricing=data;box.innerHTML='';done();toast('اتحفظ تسعير التشغيلة')}catch(x){err.textContent=pricingErr(x)}finally{b.disabled=false}}}

const runSug=r=>{const P=runPricing(r),D={...PRICING0,...(PRICING||{})},same=['packaging','ads','margin_pct','returns_pct','round_to'].every(k=>+P[k]===+D[k]);
 return priceBox(r.cost_per_piece,(O.products.find(p=>p.id===r.product_id)||{}).price||0,{P,run:r.id,src:same?'تسعير التشغيلة دي زي التسعير الافتراضي.':'التشغيلة دي ليها تسعير خاص بيها.'})};
async function makingView(){
 const sub=part('runs',['runs','materials','suppliers']);
 app.innerHTML=`<h1>التصنيع</h1>${subSeg('making',sub,[['runs','التشغيلات'],['materials','الخامات'],['suppliers','الموردين والورش']])}<div id="ov"><div class="empty">جاري التحميل…</div></div>`;bindSeg('making');
 const el=$('#ov');
 try{await Promise.all([loadProducts(),loadSuppliers(),loadMaterials(),loadVaults(),loadPricing().catch(()=>null)]);
  if(sub==='materials'){const {data,error}=await sb.from('purchases').select('*,purchase_items(*)').order('happened_on',{ascending:false}).order('id',{ascending:false}).limit(50);if(error)throw error;O.purchases=data||[]}
  if(sub==='runs'){const {data,error}=await sb.from('workshop_runs').select('*').order('happened_on',{ascending:false}).order('id',{ascending:false}).limit(200);if(error)throw error;O.runs=data||[]}}
 catch(e){return failed(el,e)}if(!el.isConnected)return;
 if(sub==='runs'){
  el.innerHTML=`<div class="row" style="margin-bottom:10px"><button class="btn" id="newRun">+ تشغيلة جديدة</button></div>
  <p class="small muted">التشغيلة: خامات من مخزنك راحت للورشة ورجعت قطع جاهزة. لما تسجلها، القطع بتدخل المخزن والخامات بتتخصم، وبتتحسب تكلفة القطعة.</p>
  <div class="list">${O.runs.map(r=>{const ws=O.suppliers.find(s=>s.id===r.workshop_id);return `<div class="card"><div class="row" style="justify-content:space-between"><b>${esc(prodName(r.product_id))}</b><span class="small muted">${fmtDay(r.happened_on)} · <span class="ltr">${esc(r.code)}</span></span></div>
   <div class="small">${r.pieces} قطعة · القطعة بـ <b>${money(r.cost_per_piece)}</b> · الإجمالي ${money(r.total_cost)}</div>
   <div class="small muted">${ws?esc(ws.name)+' · ':''}خامات ${money(r.materials_cost)} · مصنعية ${money(r.fee_per_piece*r.pieces)}${+r.extras?` · مصاريف تانية ${money(r.extras)}`:''}${r.notes?` · ${esc(r.notes)}`:''}</div>
   <div data-sug="${r.id}">${runSug(r)}</div><div data-prbox="${r.id}"></div>
   <div class="row" style="margin-top:6px"><button class="btn small ghost" data-editrun="${r.id}">تعديل</button><button class="btn small ghost" data-delrun="${r.id}">إلغاء التشغيلة</button></div><div data-box="run${r.id}"></div></div>`}).join('')||'<div class="empty">مفيش تشغيلات لسه</div>'}</div>`;
  $('#newRun').onclick=()=>openRun();
  $$('[data-editrun]',el).forEach(b=>b.onclick=()=>editRun(O.runs.find(r=>r.id===+b.dataset.editrun),b));
  const wireSug=r=>{const b=$(`[data-runpr="${r.id}"]`,el);if(b)b.onclick=()=>openRunPricing($(`[data-prbox="${r.id}"]`,el),r,()=>{$(`[data-sug="${r.id}"]`,el).innerHTML=runSug(r);wireSug(r)})};
  O.runs.forEach(wireSug);
  $$('[data-delrun]',el).forEach(b=>b.onclick=()=>confirmDelete('run',b.dataset.delrun,null,$(`[data-box="run${b.dataset.delrun}"]`,el),()=>makingView()))}
 if(sub==='materials'){
  el.innerHTML=`<div class="row" style="margin-bottom:10px"><button class="btn" id="buy">+ شراء خامات</button><button class="btn ghost" id="newMat">+ خامة</button></div>
  <div class="list">${[...O.materials].sort((a,b)=>b.active-a.active).map(m=>`<button class="ord" data-m="${m.id}"><div class="l1"><b>${esc(m.name)}${m.color?` <span class="muted">· ${esc(m.color)}</span>`:''}</b><b class="tnum" style="color:${+m.low_alert>0&&+m.on_hand<=+m.low_alert?'var(--warn)':'inherit'}">${amt(m.on_hand)} ${UNIT_AR[m.unit]}</b></div>
   <div class="meta"><span>متوسط التكلفة ${money(m.avg_cost)} / ${UNIT_AR[m.unit]}</span>${m.active?'':'<span class="badge s-cancelled">مش مستخدمة</span>'}</div></button>`).join('')||'<div class="empty">مفيش خامات. سجّل أول شراء خامات.</div>'}</div>
  ${O.purchases.length?`<h2>آخر فواتير الشراء</h2><div class="list">${O.purchases.map(pu=>{const sp=O.suppliers.find(x=>x.id===pu.supplier_id);return `<div class="card"><div class="row" style="justify-content:space-between"><b>${esc(sp?sp.name:'')}</b><b class="tnum">${money(pu.total)}</b></div>
   <div class="small muted">${fmtDay(pu.happened_on)} · ${(pu.purchase_items||[]).map(i=>{const m=O.materials.find(x=>x.id===i.material_id);return `${esc(m?m.name:'')} ${amt(i.qty)}`}).join('، ')}${+pu.paid?` · دفعت ${money(pu.paid)}`:''}</div>
   <div class="row" style="margin-top:6px"><button class="btn small ghost" data-delpur="${pu.id}">إلغاء الفاتورة</button></div><div data-box="pur${pu.id}"></div></div>`}).join('')}</div>`:''}`;
  $('#buy').onclick=()=>openPurchase();
  $$('[data-delpur]',el).forEach(b=>b.onclick=()=>confirmDelete('purchase',b.dataset.delpur,null,$(`[data-box="pur${b.dataset.delpur}"]`,el),()=>makingView()));$('#newMat').onclick=()=>openMaterial(null);
  $$('[data-m]').forEach(b=>b.onclick=()=>openMaterial(O.materials.find(m=>m.id===+b.dataset.m)))}
 if(sub==='suppliers'){
  const total=O.suppliers.reduce((a,s)=>a+Math.max(0,supBalance(s.id)),0);
  el.innerHTML=`<div class="row" style="margin-bottom:10px;justify-content:space-between"><button class="btn" id="newSup">+ مورد / ورشة</button><span>عليك: <b class="tnum">${money(total)}</b></span></div>
  <div class="list">${O.suppliers.map(s=>{const b=supBalance(s.id);return `<button class="ord" data-s="${s.id}"><div class="l1"><b>${esc(s.name)}</b><b class="tnum" style="color:${b>0?'var(--bad)':b<0?'var(--ok)':'inherit'}">${b>0?'ليه '+money(b):b<0?'دافع مقدم '+money(-b):'خالص'}</b></div>
   <div class="meta"><span>${SUP_KIND[s.kind]}</span>${s.phone?`<span class="ltr">${esc(s.phone)}</span>`:''}${s.active?'':'<span class="badge s-cancelled">موقوف</span>'}</div></button>`}).join('')||'<div class="empty">مفيش موردين</div>'}</div>`;
  $('#newSup').onclick=()=>openSupplier(null);$$('[data-s]').forEach(b=>b.onclick=()=>openSupplier(O.suppliers.find(s=>s.id===+b.dataset.s)))}
}

function openMaterial(m){const isNew=!m;m=m||{name:'',unit:'meter',color:'',on_hand:0,avg_cost:0,low_alert:0,active:true};
 const sh=sheet(isNew?'خامة جديدة':esc(m.name),`<div class="card form">
  <label class="f">الاسم<input type="text" id="mn" value="${esc(m.name)}" maxlength="80" dir="auto" placeholder="ميلتون 400 جرام"></label>
  <div class="two"><label class="f">الوحدة<select id="mu">${Object.entries(UNIT_AR).map(([k,l])=>opt(k,l,m.unit)).join('')}</select></label>
   <label class="f">اللون (اختياري)<input type="text" id="mc" value="${esc(m.color||'')}" dir="auto"></label></div>
  <div class="two"><label class="f">${isNew?'عندك كام دلوقتي':'الموجود فعلاً (لو عايز تصحّح)'}<input type="number" id="mq" min="0" step="0.01" value="${m.on_hand}" class="tnum"></label>
   <label class="f">تكلفة الوحدة${isNew?'':' (المتوسط)'}<input type="number" id="ma" min="0" step="0.01" value="${m.avg_cost}" class="tnum"></label></div>
  <label class="f">نبهني لما يقل عن (اختياري)<input type="number" id="ml" min="0" step="0.01" value="${+m.low_alert||''}" class="tnum"></label>
  ${isNew?'':`<label class="toggle"><input type="checkbox" id="mact"${m.active?' checked':''}> لسه بستخدمها</label>`}
  <p class="err" id="mErr"></p><button class="btn" id="mSave">حفظ</button>
  ${isNew?'':`${delBtn('مسح الخامة','id="mDel"')}<div id="mDelBox"></div>`}</div>`);
 if($('#mDel',sh))$('#mDel',sh).onclick=()=>confirmDelete('material',m.id,null,$('#mDelBox',sh),()=>{closeSheet();makingView()});
 $('#mSave',sh).onclick=async e=>{const body={id:m.id||null,name:$('#mn',sh).value,unit:$('#mu',sh).value,color:$('#mc',sh).value,on_hand:N($('#mq',sh).value)??0,avg_cost:N($('#ma',sh).value)??0,low_alert:N($('#ml',sh).value)??0};
  if($('#mact',sh))body.active=$('#mact',sh).checked;
  if(await act(e.target,$('#mErr',sh),()=>rpc('owner_save_material',{p:body}),'اتحفظت الخامة')){closeSheet();makingView()}}}

function openPurchase(){
 const sups=O.suppliers.filter(s=>s.active&&s.kind!=='workshop').concat(O.suppliers.filter(s=>s.active&&s.kind==='workshop'));
 if(!sups.length){sheet('شراء خامات',`<div class="card"><p>ضيف المورد الأول.</p><button class="btn" id="goSup">+ مورد</button></div>`);$('#goSup').onclick=()=>openSupplier(null);return}
 const mats=O.materials.filter(m=>m.active);
 const lineHTML=()=>`<div class="card line" style="display:grid;gap:8px;padding:10px"><label class="f">الخامة<select data-k="mat">${mats.map(m=>opt(m.id,`${m.name}${m.color?' · '+m.color:''} (${UNIT_AR[m.unit]})`)).join('')}<option value="new">+ خامة جديدة…</option></select></label>
  <div class="two" data-k="newbox" hidden><input type="text" data-k="nname" placeholder="اسم الخامة الجديدة" dir="auto"><select data-k="nunit">${Object.entries(UNIT_AR).map(([k,l])=>opt(k,l)).join('')}</select></div>
  <div class="two"><label class="f">الكمية<input type="number" data-k="qty" min="0" step="0.01" class="tnum"></label><label class="f">سعر الوحدة<input type="number" data-k="price" min="0" step="0.01" class="tnum"></label></div>
  <button type="button" class="btn small ghost" data-k="rm">شيل</button></div>`;
 const sh=sheet('شراء خامات',`<div class="form">
  <label class="f">المورد<select id="bs">${sups.map(s=>opt(s.id,`${s.name} (${SUP_KIND[s.kind]})`)).join('')}</select></label>
  <div id="lines"></div><button type="button" class="btn ghost small" id="addLine">+ خامة تانية</button>
  <div class="card tot"><div class="g"><span>إجمالي الفاتورة</span><span id="bTot" class="tnum">0</span></div></div>
  <div class="two"><label class="f">دفعت كام دلوقتي (الباقي على حسابه)<input type="number" id="bp" min="0" step="0.01" value="0" class="tnum"></label>${vaultSel('bv')}</div>
  <label class="f">التاريخ<input type="date" id="bd" value="${todayISO()}"></label>
  <label class="f">ملاحظات (اختياري)<input type="text" id="bn" dir="auto"></label>
  <p class="err" id="bErr"></p><button class="btn" id="bSave">تسجيل الشراء</button></div>`);
 const addLine=()=>{$('#lines',sh).insertAdjacentHTML('beforeend',lineHTML());const l=$('#lines',sh).lastElementChild;
  const sel=$('[data-k=mat]',l);const tog=()=>{$('[data-k=newbox]',l).hidden=sel.value!=='new'};sel.onchange=tog;if(!mats.length)sel.value='new';tog();
  $('[data-k=rm]',l).onclick=()=>{l.remove();calc()};$$('input',l).forEach(i=>i.oninput=calc)};
 const calc=()=>{let t=0;$$('.line',sh).forEach(l=>{t+=(N($('[data-k=qty]',l).value)||0)*(N($('[data-k=price]',l).value)||0)});$('#bTot',sh).textContent=money(Math.round(t*100)/100)};
 $('#addLine',sh).onclick=addLine;addLine();
 $('#bSave',sh).onclick=async e=>{const err=$('#bErr',sh);err.textContent='';const lines=$$('.line',sh);if(!lines.length)return err.textContent='ضيف خامة';
  const items=[];for(const l of lines){const q=N($('[data-k=qty]',l).value),pr=N($('[data-k=price]',l).value);if(!(q>0)||pr==null||pr<0)return err.textContent='اكتب الكمية والسعر لكل خامة';
   const sel=$('[data-k=mat]',l).value;if(sel==='new'&&!$('[data-k=nname]',l).value.trim())return err.textContent='اكتب اسم الخامة الجديدة';
   items.push({l,sel,q,pr})}
  const paid=N($('#bp',sh).value)||0;e.target.disabled=true;
  try{for(const it of items){if(it.sel==='new'){const {data,error}=await rpc('owner_save_material',{p:{name:$('[data-k=nname]',it.l).value,unit:$('[data-k=nunit]',it.l).value}});if(error)throw error;it.sel=data;$('[data-k=mat]',it.l).insertAdjacentHTML('afterbegin',opt(data,$('[data-k=nname]',it.l).value));$('[data-k=mat]',it.l).value=data}}
   const {error}=await rpc('owner_record_purchase',{p:{supplier_id:+$('#bs',sh).value,items:items.map(i=>({material_id:+i.sel,qty:i.q,unit_price:i.pr})),paid,vault_id:paid>0?+$('#bv',sh).value:null,happened_on:$('#bd',sh).value,notes:$('#bn',sh).value}});
   if(error)throw error;toast('اتسجّل الشراء');closeSheet();makingView()}catch(x){err.textContent=opsErr(x)}finally{e.target.disabled=false}}}

function openSupplier(s){const isNew=!s;s=s||{name:'',kind:'fabric',phone:'',notes:'',active:true};
 const bal=isNew?0:supBalance(s.id),moves=isNew?[]:O.smoves.filter(m=>m.supplier_id===s.id);
 const KM={purchase:'فاتورة خامات',workshop:'مصنعية تشغيلة',payment:'دفعة',adjust:'تعديل رصيد'};
 const sh=sheet(isNew?'مورد / ورشة جديدة':esc(s.name),`<div class="grid">
  ${isNew?'':`<div class="card"><div class="row" style="justify-content:space-between"><span>الرصيد</span><b class="tnum" style="color:${bal>0?'var(--bad)':'var(--ok)'}">${bal>0?'ليه عندك '+money(bal):bal<0?'دافعله مقدم '+money(-bal):'خالص'}</b></div>
   <div class="form" style="margin-top:10px"><div class="two"><label class="f">دفعة جديدة<input type="number" id="pa" min="0" step="0.01" class="tnum" value="${bal>0?bal:''}"></label>${vaultSel('pv')}</div>
   <div class="two"><label class="f">التاريخ<input type="date" id="pd" value="${todayISO()}"></label><label class="f">ملاحظة<input type="text" id="pn" dir="auto"></label></div>
   <p class="err" id="payErr"></p><button class="btn ok" id="pay">تسجيل الدفعة</button></div></div>`}
  <div class="card form"><label class="f">الاسم<input type="text" id="sn" value="${esc(s.name)}" maxlength="80" dir="auto"></label>
   <div class="two"><label class="f">النوع<select id="sk">${Object.entries(SUP_KIND).map(([k,l])=>opt(k,l,s.kind)).join('')}</select></label><label class="f">التليفون<input type="text" id="sp" value="${esc(s.phone||'')}" dir="ltr"></label></div>
   <label class="f">ملاحظات<input type="text" id="sno" value="${esc(s.notes||'')}" dir="auto"></label>
   ${isNew?'<label class="f">ليه عندك فلوس من قبل كده؟ (اختياري)<input type="number" id="so" min="0" step="0.01" class="tnum"></label>':`<label class="toggle"><input type="checkbox" id="sa"${s.active?' checked':''}> لسه بتعامل معاه</label>`}
   <p class="err" id="sErr"></p><button class="btn ${isNew?'':'ghost'}" id="sSave">حفظ</button>${isNew?'':`${delBtn('مسح المورد','id="supDel"')}<div id="supDelBox"></div>`}</div>
  ${isNew?'':`<div class="card"><h2 style="margin-top:0">كشف الحساب</h2><div class="items">${moves.map(m=>`<div class="item"><span>${KM[m.kind]}${m.note?` <span class="small muted">· ${esc(m.note)}</span>`:''}<br><span class="small muted">${fmtDay(m.happened_on)}</span>
   ${m.kind==='payment'?`<button class="btn small ghost" data-sdel="supplier_payment" data-sid="${m.id}" style="min-height:26px;padding:0 8px;font-size:.75rem">مسح الدفعة</button>`:m.kind==='purchase'&&m.purchase_id?`<button class="btn small ghost" data-sdel="purchase" data-sid="${m.purchase_id}" style="min-height:26px;padding:0 8px;font-size:.75rem">إلغاء الفاتورة</button>`:m.kind==='workshop'&&m.run_id?`<button class="btn small ghost" data-sdel="run" data-sid="${m.run_id}" style="min-height:26px;padding:0 8px;font-size:.75rem">إلغاء التشغيلة</button>`:''}<span data-sbox></span></span><b class="tnum" style="color:${+m.amount>0?'var(--bad)':'var(--ok)'}">${+m.amount>0?'+':'−'} ${money(Math.abs(m.amount))}</b></div>`).join('')||'<p class="small muted">مفيش حركات لسه</p>'}</div><p class="small muted">+ يعني زاد اللي ليه عندك، − يعني دفعتله.</p></div>`}</div>`);
 $('#sSave',sh).onclick=async e=>{const body={id:s.id||null,name:$('#sn',sh).value,kind:$('#sk',sh).value,phone:$('#sp',sh).value,notes:$('#sno',sh).value};
  if(isNew)body.opening_owed=N($('#so',sh).value)||0;else body.active=$('#sa',sh).checked;
  if(await act(e.target,$('#sErr',sh),()=>rpc('owner_save_supplier',{p:body}),'اتحفظ')){closeSheet();if(curRoute()==='making')makingView()}};
 const afterSup=async()=>{if(curRoute()==='making')await makingView();else await Promise.all([loadSuppliers(),loadVaults()]);const ns=O.suppliers.find(x=>x.id===s.id);if(ns)openSupplier(ns);else closeSheet()};
 if($('#supDel',sh))$('#supDel',sh).onclick=()=>confirmDelete('supplier',s.id,null,$('#supDelBox',sh),afterSup);
 $$('[data-sdel]',sh).forEach(b=>b.onclick=()=>confirmDelete(b.dataset.sdel,b.dataset.sid,null,b.parentElement.querySelector('[data-sbox]'),afterSup));
 if($('#pay',sh))$('#pay',sh).onclick=async e=>{const a=N($('#pa',sh).value);if(!(a>0))return $('#payErr',sh).textContent='اكتب المبلغ';
  if(await act(e.target,$('#payErr',sh),()=>rpc('owner_pay_supplier',{p:{supplier_id:s.id,amount:a,vault_id:+$('#pv',sh).value,happened_on:$('#pd',sh).value,note:$('#pn',sh).value}}),'اتسجلت الدفعة')){if(curRoute()==='making')await makingView();else await Promise.all([loadSuppliers(),loadVaults()]);openSupplier(O.suppliers.find(x=>x.id===s.id))}}}

// Loads what a run used, then opens the run form filled in.
async function editRun(r,btn){if(!r)return;btn.disabled=true;
 try{const [pc,rm,mm]=await Promise.all([sb.from('run_pieces').select('color,size,qty').eq('run_id',r.id),sb.from('run_materials').select('material_id,qty').eq('run_id',r.id),sb.from('money_moves').select('vault_id').eq('run_id',r.id).eq('kind','workshop').limit(1)]);
  const e=pc.error||rm.error||mm.error;if(e)throw e;
  openRun({...r,pcs:pc.data||[],mats:rm.data||[],exVault:(mm.data&&mm.data[0]||{}).vault_id})}
 catch(x){toast(opsErr(x))}finally{btn.disabled=false}}
function openRun(E=null){
 if(!O.products.length){toast('ضيف موديل الأول');return}
 const used=id=>E?E.mats.filter(x=>x.material_id===id).reduce((a,x)=>a+ +x.qty,0):0;
 const wss=O.suppliers.filter(s=>(s.active||(E&&s.id===E.workshop_id))&&s.kind==='workshop').concat(O.suppliers.filter(s=>(s.active||(E&&s.id===E.workshop_id))&&s.kind!=='workshop'));
 const mats=O.materials.filter(m=>(m.active&&+m.on_hand>0)||used(m.id)>0);
 const sh=sheet(E?`تعديل التشغيلة ${E.code}`:'تشغيلة جديدة',`<div class="form">
  ${E?`<p class="small muted" style="margin:0">غيّر اللي محتاجه واحفظ. المخزن والخامات وحساب الورشة والمصاريف وتكلفة القطعة هيتظبطوا على الفرق بس. الدفعات للورشة مش بتتغير من هنا.</p>`:''}
  <label class="f">الموديل<select id="rp"${E?' disabled':''}>${O.products.filter(p=>!p.archived||(E&&p.id===E.product_id)).map(p=>opt(p.id,p.name_ar||p.name,E&&E.product_id)).join('')}</select></label>
  <label class="f">الورشة<select id="rw"><option value="">— من غير ورشة —</option>${wss.map(s=>opt(s.id,s.name,E&&E.workshop_id)).join('')}</select></label>
  <div class="card"><b>الخامات اللي راحت للورشة</b>${mats.length?'':'<p class="small muted">مفيش خامات في المخزن. تقدر تسجل التشغيلة من غير خامات، أو سجّل شراء الخامات الأول.</p>'}<div id="rml" class="grid" style="margin-top:8px"></div>${mats.length?'<button type="button" class="btn ghost small" id="rmAdd" style="margin-top:8px">+ خامة</button>':''}</div>
  <div class="card"><b>القطع اللي استلمتها</b><div id="rpc" style="margin-top:8px"></div></div>
  <div class="two"><label class="f">مصنعية القطعة<input type="number" id="rf" min="0" step="0.01" value="0" class="tnum"></label><label class="f">مصاريف تانية (نقل، طباعة…)<input type="number" id="rx" min="0" step="0.01" value="0" class="tnum"></label></div>
  <div id="rxv" hidden>${vaultSel('rxvault','','المصاريف التانية اتدفعت من')}</div>
  <div class="card tot"><div><span>عدد القطع</span><span id="sPcs" class="tnum">0</span></div><div><span>الخامات</span><span id="sMat" class="tnum">0</span></div><div><span>المصنعية</span><span id="sFee" class="tnum">0</span></div><div><span>مصاريف تانية</span><span id="sX" class="tnum">0</span></div><div class="g"><span>تكلفة القطعة</span><span id="sCpp" class="tnum">—</span></div></div><div id="sSug"></div>
  <details class="card" id="rPr"${E?' hidden':''}><summary><b>تسعير التشغيلة دي</b> <span class="small muted">(متظبط على التسعير الافتراضي، غيّره لو التشغيلة دي مختلفة)</span></summary><div style="margin-top:10px">${pricingFields({...PRICING0,...(PRICING||{})})}</div><p class="err" id="rPrErr"></p></details>
  <div class="two"${E?' hidden':''}><label class="f">دفعت للورشة دلوقتي (الباقي على حسابها)<input type="number" id="rpd" min="0" step="0.01" value="0" class="tnum"></label>${vaultSel('rpv')}</div>
  <div class="two"><label class="f">التاريخ<input type="date" id="rd" value="${E?E.happened_on:todayISO()}"></label><label class="f">ملاحظات<input type="text" id="rn" dir="auto" value="${E?esc(E.notes||''):''}"></label></div>
  <p class="err" id="rErr"></p><button class="btn" id="rSave">${E?'حفظ التعديل':'تسجيل التشغيلة'}</button></div>`);
 if(E){$('#rf',sh).value=+E.fee_per_piece||0;$('#rx',sh).value=+E.extras||0;if(E.exVault&&$('#rxvault',sh))$('#rxvault',sh).value=E.exVault}
 const piecesGrid=()=>{const p=O.products.find(x=>x.id===$('#rp',sh).value),cols=p.colors.length?p.colors:[''];
  $('#rpc',sh).innerHTML=`<div class="tw"><table class="t"><thead><tr><th>اللون</th>${p.sizes.map(z=>`<th class="ltr">${esc(z)}</th>`).join('')}</tr></thead><tbody>${cols.map(c=>`<tr><td>${esc(cname(c))}</td>${p.sizes.map(z=>{const q=E&&E.product_id===p.id?E.pcs.filter(x=>x.color===c&&x.size===z).reduce((a,x)=>a+x.qty,0):0;return `<td><input type="number" min="0" step="1" class="tnum" data-c="${esc(c)}" data-s="${esc(z)}" value="${q||''}" style="min-width:56px;max-width:70px;padding:6px 8px;min-height:38px"></td>`}).join('')}</tr>`).join('')}</tbody></table></div>`;
  $$('#rpc input',sh).forEach(i=>i.oninput=calc);calc()};
 const addMat=(mid,qty)=>{$('#rml',sh).insertAdjacentHTML('beforeend',`<div class="mline"><select data-k="m">${mats.map(m=>opt(m.id,`${m.name}${m.color?' · '+m.color:''} (عندك ${(+m.on_hand+used(m.id)).toLocaleString('en-US')} ${UNIT_AR[m.unit]})`,mid)).join('')}</select><input type="number" data-k="q" min="0" step="0.01" placeholder="الكمية" class="tnum" value="${qty??''}"></div>`);
  const l=$('#rml',sh).lastElementChild;$$('select,input',l).forEach(i=>i.oninput=i.onchange=calc)};
 const calc=()=>{let pcs=0;$$('#rpc input',sh).forEach(i=>pcs+=Math.max(0,Math.floor(N(i.value)||0)));
  let mat=0;$$('.mline',sh).forEach(l=>{const m=O.materials.find(x=>x.id===+$('[data-k=m]',l).value);mat+=(N($('[data-k=q]',l).value)||0)*(m?+m.avg_cost:0)});
  const fee=(N($('#rf',sh).value)||0)*pcs,x=N($('#rx',sh).value)||0;$('#rxv',sh).hidden=!(x>0);
  $('#sPcs',sh).textContent=pcs;$('#sMat',sh).textContent=money(Math.round(mat*100)/100);$('#sFee',sh).textContent=money(fee);$('#sX',sh).textContent=money(x);
  $('#sCpp',sh).textContent=pcs?money(Math.round((mat+fee+x)/pcs*100)/100):'—';
  const pr=O.products.find(p=>p.id===$('#rp',sh).value),v=readPricing($('#rPr',sh)),bad=pricingProblem(v);$('#rPrErr',sh).textContent=bad;
  $('#sSug',sh).innerHTML=pcs&&!bad?priceBox((mat+fee+x)/pcs,pr?pr.price:0,{P:v,links:false}):''};
 $('#rp',sh).onchange=piecesGrid;if($('#rmAdd',sh))$('#rmAdd',sh).onclick=()=>addMat();['#rf','#rx'].forEach(k=>$(k,sh).oninput=calc);bindPricing($('#rPr',sh),()=>calc(),$('#rPrErr',sh));piecesGrid();if(E&&E.mats.length)E.mats.forEach(x=>addMat(x.material_id,+x.qty));else if(mats.length)addMat();calc();
 $('#rSave',sh).onclick=async e=>{const pieces=$$('#rpc input',sh).map(i=>({c:i.dataset.c,s:i.dataset.s,q:Math.max(0,Math.floor(N(i.value)||0))})).filter(x=>x.q>0);
  if(!pieces.length)return $('#rErr',sh).textContent='اكتب عدد القطع اللي استلمتها';
  const materials=$$('.mline',sh).map(l=>({material_id:+$('[data-k=m]',l).value,qty:N($('[data-k=q]',l).value)||0})).filter(x=>x.qty>0);
  const paid=N($('#rpd',sh).value)||0,extras=N($('#rx',sh).value)||0,pricing=readPricing($('#rPr',sh));
  if(pricingProblem(pricing)){$('#rPr',sh).open=true;return $('#rErr',sh).textContent='راجع تسعير التشغيلة: '+pricingProblem(pricing)}
  if(E){const u=await act(e.target,$('#rErr',sh),()=>rpc('owner_update_run',{p_run:E.id,p:{workshop_id:$('#rw',sh).value?+$('#rw',sh).value:null,materials,pieces,
    fee_per_piece:N($('#rf',sh).value)||0,extras,extras_vault_id:extras>0&&$('#rxvault',sh)?+$('#rxvault',sh).value:null,happened_on:$('#rd',sh).value,notes:$('#rn',sh).value}}),
    d=>`اتعدلت التشغيلة ${d.code}: ${d.pieces} قطعة، القطعة بـ ${money(d.cost_per_piece)}`);
   if(u){closeSheet();makingView()}return}
  const r=await act(e.target,$('#rErr',sh),()=>rpc('owner_record_run',{p:{product_id:$('#rp',sh).value,workshop_id:$('#rw',sh).value?+$('#rw',sh).value:null,materials,pieces,
   fee_per_piece:N($('#rf',sh).value)||0,extras,extras_vault_id:extras>0?+$('#rxvault',sh).value:null,paid,vault_id:paid>0?+$('#rpv',sh).value:null,happened_on:$('#rd',sh).value,notes:$('#rn',sh).value,pricing}}),
   d=>`اتسجلت التشغيلة ${d.code}: ${d.pieces} قطعة، القطعة بـ ${money(d.cost_per_piece)}`);
  if(r){closeSheet();makingView();if(!r.tracking)setTimeout(()=>toast('القطع اتضافت للمخزن. الموديل ده لسه بيتباع من غير حد على الموقع، فعّل "بيع على قد المخزن" من صفحة الموديل.'),3200)}}}

/* ---------------- money ---------------- */
async function moneyView(){
 const sub=part('vaults',['vaults','staff','report']);
 app.innerHTML=`<h1>الفلوس</h1>${subSeg('money',sub,[['vaults','الخزن والحركات'],['staff','الموظفين'],['report','حساب الشهر']])}<div id="ov"><div class="empty">جاري التحميل…</div></div>`;bindSeg('money');
 const el=$('#ov');
 try{await loadVaults();
  if(sub==='vaults'){const {data,error}=await sb.from('money_moves').select('*').order('happened_on',{ascending:false}).order('id',{ascending:false}).limit(300);if(error)throw error;O.moves=data||[]}
  if(sub==='staff'){const [e,m]=await Promise.all([sb.from('employees').select('*').order('name'),sb.from('employee_moves').select('*').order('happened_on',{ascending:false}).order('id',{ascending:false}).limit(1000)]);if(e.error)throw e.error;O.employees=e.data||[];O.emoves=m.data||[]}}
 catch(e){return failed(el,e)}if(!el.isConnected)return;
 if(sub==='vaults')vaultsPart(el);if(sub==='staff')staffPart(el);if(sub==='report')reportPart(el)}

/* Total spent: money that actually left the vaults for running the brand — expenses, supplier and
   workshop payments, workshop extras, salaries and advances. Transfers between vaults, owner withdrawals,
   customer refunds and balance corrections are not counted. */
const SPEND_KINDS={expense:'مصاريف',supplier:'دفعات موردين وورش',workshop:'مصاريف تشغيلات',salary:'مرتبات',advance:'سلف موظفين'};
let spendPeriod='month';
function spendRange(k){const t=todayISO(),y=+t.slice(0,4),m=+t.slice(5,7),f=(yy,mm)=>`${yy}-${String(mm).padStart(2,'0')}-01`;
 if(k==='month')return [f(y,m),null];if(k==='last')return m===1?[f(y-1,12),f(y,1)]:[f(y,m-1),f(y,m)];if(k==='year')return [`${y}-01-01`,null];return [null,null]}
async function spendBox(box){
 const periods=[['month','الشهر ده'],['last','الشهر اللي فات'],['year','السنة دي'],['all','من الأول']];
 box.innerHTML=`<div class="card" style="margin-top:12px"><div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><h2 style="margin:0">إجمالي المصروفات</h2><b class="tnum" id="spT" style="font-size:1.35rem">…</b></div>
  <div class="chips" style="margin:10px 0;flex-wrap:wrap;overflow:visible">${periods.map(([k,l])=>`<button class="chip" data-sp="${k}" aria-pressed="${k===spendPeriod}">${l}</button>`).join('')}</div>
  <div class="tot" id="spL"></div><p class="small muted" style="margin:8px 0 0">اللي خرج فعلًا من الخزن على الشغل. التحويل بين الخزن وسحب المالك ورد فلوس العملاء مش محسوبين.</p></div>`;
 $$('[data-sp]',box).forEach(b=>b.onclick=()=>{spendPeriod=b.dataset.sp;spendBox(box)});
 const [from,to]=spendRange(spendPeriod);
 let q=sb.from('money_moves').select('kind,category,amount').in('kind',Object.keys(SPEND_KINDS)).lt('amount',0);
 if(from)q=q.gte('happened_on',from);if(to)q=q.lt('happened_on',to);
 const {data,error}=await q.limit(10000);if(!box.isConnected)return;
 if(error){$('#spT',box).textContent='';$('#spL',box).innerHTML=`<p class="err">${esc(opsErr(error))}</p>`;return}
 const by={},cat={};let total=0;
 (data||[]).forEach(m=>{const v=-N(m.amount);total+=v;by[m.kind]=(by[m.kind]||0)+v;if(m.kind==='expense'){const c=m.category||'other';cat[c]=(cat[c]||0)+v}});
 $('#spT',box).textContent=money(Math.round(total*100)/100);
 $('#spL',box).innerHTML=total?Object.keys(SPEND_KINDS).filter(k=>by[k]).map(k=>`<div><span>${SPEND_KINDS[k]}</span><span class="tnum">${money(Math.round(by[k]*100)/100)}</span></div>`+
   (k==='expense'?Object.entries(cat).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`<div class="small muted" style="padding-inline-start:12px"><span>${EXP_CAT[c]||c}</span><span class="tnum">${money(Math.round(v*100)/100)}</span></div>`).join(''):'')).join('')
  :'<div class="small muted"><span>مفيش مصروفات في الفترة دي</span></div>'}

let vaultFilter=0;
function vaultsPart(el){
 const vname=id=>(O.vaults.find(v=>v.id===id)||{}).name||'';
 const moves=O.moves.filter(m=>!vaultFilter||m.vault_id===vaultFilter);
 el.innerHTML=`<div class="kpis">${O.vaults.filter(v=>v.active).map(v=>`<button class="kpi" data-v="${v.id}" style="text-align:start;cursor:pointer${vaultFilter===v.id?';outline:2px solid var(--ink)':''}"><b class="tnum" style="color:${+v.balance<0?'var(--bad)':'inherit'}">${money(v.balance)}</b><span>${esc(v.name)}</span></button>`).join('')}</div>
 <div id="spBox"></div>
 <div class="row" style="margin:12px 0"><button class="btn" id="mExp">+ مصروف</button><button class="btn ghost" id="mTr">تحويل بين خزن</button><button class="btn ghost" id="mOwn">فلوس داخلة / طالعة</button><button class="btn ghost" id="mVault">+ خزنة</button></div>
 <p class="small muted">فلوس الأوردرات بتدخل لوحدها: الدفع عند الاستلام لما الأوردر يتسلّم، والتحويلات لما تأكد إنها وصلت. دفعات الموردين والمرتبات بتتسجل من صفحاتها.</p>
 <div class="row" style="justify-content:space-between;margin-top:6px"><h2 style="margin:8px 0">${vaultFilter?'حركات '+esc(vname(vaultFilter)):'آخر الحركات'}</h2>${vaultFilter?`<button class="btn small ghost" id="vEdit">تعديل الخزنة</button>`:''}</div>
 ${vaultFilter?'<button class="chip" id="vAll" style="margin-bottom:8px">كل الخزن</button>':''}
 <div class="card"><div class="items">${moves.map(m=>`<div class="item" data-mv="${m.id}"><span>${MOVE_AR[m.kind]}${m.kind==='expense'&&m.category?' · '+(EXP_CAT[m.category]||m.category):''}${m.note?` <span class="small muted">· ${esc(m.note)}</span>`:''}<br><span class="small muted">${fmtDay(m.happened_on)} · ${esc(vname(m.vault_id))}</span>${DELETABLE.includes(m.kind)?` <button class="btn small ghost" data-del="${m.id}" style="min-height:26px;padding:0 8px;font-size:.75rem">مسح</button>`:''}<span data-ask></span></span><b class="tnum" style="color:${+m.amount<0?'var(--bad)':'var(--ok)'}">${+m.amount<0?'−':'+'} ${money(Math.abs(m.amount))}</b></div>`).join('')||'<p class="small muted">مفيش حركات لسه</p>'}</div></div>`;
 $$('[data-v]',el).forEach(b=>b.onclick=()=>{vaultFilter=vaultFilter===+b.dataset.v?0:+b.dataset.v;vaultsPart(el)});
 if($('#vAll'))$('#vAll').onclick=()=>{vaultFilter=0;vaultsPart(el)};if($('#vEdit'))$('#vEdit').onclick=()=>openVault(O.vaults.find(v=>v.id===vaultFilter));
 spendBox($('#spBox',el));$('#mExp').onclick=openExpense;$('#mTr').onclick=openTransfer;$('#mOwn').onclick=openOwnerMoney;$('#mVault').onclick=()=>openVault(null);
 $$('[data-del]',el).forEach(b=>b.onclick=()=>{const m=O.moves.find(x=>x.id===+b.dataset.del),a=b.parentElement.querySelector('[data-ask]');
  a.innerHTML=`<div class="confirm" style="margin-top:6px"><span>تمسح الحركة دي؟${m.kind==='transfer'?' (التحويل هيتمسح من الخزنتين)':''}</span><div class="row"><button class="btn small bad">امسح</button><button class="btn small ghost">لأ</button></div></div>`;
  const [y,n]=$$('button',a);n.onclick=()=>a.innerHTML='';y.onclick=async()=>{if(await act(y,null,()=>rpc('owner_delete_move',{p_id:m.id}),'اتمسحت'))moneyView()}})}

function openExpense(){const sh=sheet('مصروف جديد',`<div class="form">
 <div class="two"><label class="f">المبلغ<input type="number" id="ea" min="0" step="0.01" class="tnum"></label><label class="f">النوع<select id="ec">${Object.entries(EXP_CAT).map(([k,l])=>opt(k,l)).join('')}</select></label></div>
 ${vaultSel('ev','','اتدفع من')}<div class="two"><label class="f">التاريخ<input type="date" id="ed" value="${todayISO()}"></label><label class="f">تفاصيل (اختياري)<input type="text" id="en" dir="auto"></label></div>
 <p class="small muted">مصاريف شحن الأوردرات اللي بتدفعها لشركة الشحن سجّلها هنا تحت "شحن ومرتجعات".</p>
 <p class="err" id="eErr"></p><button class="btn" id="eSave">تسجيل</button></div>`);
 $('#eSave',sh).onclick=async e=>{const a=N($('#ea',sh).value);if(!(a>0))return $('#eErr',sh).textContent='اكتب المبلغ';
  if(await act(e.target,$('#eErr',sh),()=>rpc('owner_add_money',{p:{kind:'expense',amount:a,category:$('#ec',sh).value,vault_id:+$('#ev',sh).value,happened_on:$('#ed',sh).value,note:$('#en',sh).value}}),'اتسجل المصروف')){closeSheet();if(curRoute()==='money')moneyView()}}}
function openTransfer(){const act_=O.vaults.filter(v=>v.active);if(act_.length<2)return toast('محتاج خزنتين على الأقل');
 const sh=sheet('تحويل بين خزن',`<div class="form"><div class="two">${vaultSel('tf',act_[0].id,'من')}${vaultSel('tt',act_[1].id,'إلى')}</div>
 <label class="f">المبلغ<input type="number" id="ta" min="0" step="0.01" class="tnum"></label>
 <div class="two"><label class="f">التاريخ<input type="date" id="td" value="${todayISO()}"></label><label class="f">ملاحظة<input type="text" id="tn" dir="auto" placeholder="مثلاً: شركة الشحن حوّلت فلوس الأوردرات"></label></div>
 <p class="err" id="tErr"></p><button class="btn" id="tSave">تحويل</button></div>`);
 $('#tSave',sh).onclick=async e=>{const a=N($('#ta',sh).value);if(!(a>0))return $('#tErr',sh).textContent='اكتب المبلغ';
  if(await act(e.target,$('#tErr',sh),()=>rpc('owner_transfer',{p:{from_vault:+$('#tf',sh).value,to_vault:+$('#tt',sh).value,amount:a,happened_on:$('#td',sh).value,note:$('#tn',sh).value}}),'اتحوّل')){closeSheet();moneyView()}}}
function openOwnerMoney(){const sh=sheet('فلوس داخلة / طالعة',`<div class="form">
 <label class="f">النوع<select id="ok"><option value="owner_in">فلوس حطيتها في البراند (رأس مال)</option><option value="owner_out">فلوس سحبتها لنفسك</option><option value="adjust:in">تصحيح: الخزنة فيها أكتر من المسجل</option><option value="adjust:out">تصحيح: الخزنة فيها أقل من المسجل</option></select></label>
 <div class="two"><label class="f">المبلغ<input type="number" id="oa" min="0" step="0.01" class="tnum"></label>${vaultSel('ov2')}</div>
 <div class="two"><label class="f">التاريخ<input type="date" id="od" value="${todayISO()}"></label><label class="f">ملاحظة<input type="text" id="on" dir="auto"></label></div>
 <p class="err" id="oErr2"></p><button class="btn" id="oSave">تسجيل</button></div>`);
 $('#oSave',sh).onclick=async e=>{const a=N($('#oa',sh).value);if(!(a>0))return $('#oErr2',sh).textContent='اكتب المبلغ';const [kind,dir]=$('#ok',sh).value.split(':');
  if(await act(e.target,$('#oErr2',sh),()=>rpc('owner_add_money',{p:{kind,direction:dir||null,amount:a,vault_id:+$('#ov2',sh).value,happened_on:$('#od',sh).value,note:$('#on',sh).value}}),'اتسجل')){closeSheet();moneyView()}}}
function openVault(v){const isNew=!v;v=v||{name:'',kind:'cash',active:true};
 const sh=sheet(isNew?'خزنة جديدة':esc(v.name),`<div class="form"><label class="f">الاسم<input type="text" id="vn" value="${esc(v.name)}" maxlength="60" dir="auto" placeholder="مثلاً: بوسطة، البنك الأهلي"></label>
 <label class="f">النوع<select id="vk">${Object.entries(VAULT_KIND).map(([k,l])=>opt(k,l,v.kind)).join('')}</select></label>
 ${isNew?'<label class="f">فيها كام دلوقتي<input type="number" id="vo" step="0.01" class="tnum" value="0"></label>':`<label class="toggle"><input type="checkbox" id="va"${v.active?' checked':''}> شغالة</label>`}
 <p class="err" id="vErr"></p><button class="btn" id="vSave">حفظ</button>${isNew?'':`${delBtn('مسح الخزنة','id="vDel"')}<div id="vDelBox"></div>`}</div>`);
 if($('#vDel',sh))$('#vDel',sh).onclick=()=>confirmDelete('vault',v.id,null,$('#vDelBox',sh),()=>{vaultFilter=0;closeSheet();moneyView()});
 $('#vSave',sh).onclick=async e=>{const body={id:v.id||null,name:$('#vn',sh).value,kind:$('#vk',sh).value};if(isNew)body.opening=N($('#vo',sh).value)||0;else body.active=$('#va',sh).checked;
  if(await act(e.target,$('#vErr',sh),()=>rpc('owner_save_vault',{p:body}),'اتحفظت الخزنة')){closeSheet();moneyView()}}}

function staffPart(el){
 const owed=id=>O.emoves.filter(m=>m.employee_id===id).reduce((a,m)=>a+(m.kind==='advance'?+m.amount:m.kind==='deduct'?-m.amount:0),0);
 el.innerHTML=`<div class="row" style="margin-bottom:10px"><button class="btn" id="newEmp">+ موظف</button></div>
 <div class="list">${O.employees.map(e=>{const o=owed(e.id);return `<button class="ord" data-e="${e.id}"><div class="l1"><b>${esc(e.name)}</b><b class="tnum">${money(e.salary)}</b></div><div class="meta">${e.job?`<span>${esc(e.job)}</span>`:''}${o>0?`<span style="color:var(--warn)">عليه سلفة ${money(o)}</span>`:''}${e.active?'':'<span class="badge s-cancelled">مش شغال</span>'}</div></button>`}).join('')||'<div class="empty">مفيش موظفين</div>'}</div>`;
 $('#newEmp').onclick=()=>openEmployee(null,0);$$('[data-e]',el).forEach(b=>b.onclick=()=>{const e=O.employees.find(x=>x.id===+b.dataset.e);openEmployee(e,owed(e.id))})}
function openEmployee(e,owed){const isNew=!e;e=e||{name:'',job:'',phone:'',salary:0,active:true};
 const month=todayISO().slice(0,7),hist=isNew?[]:O.emoves.filter(m=>m.employee_id===e.id).slice(0,30);
 const KM={salary:'مرتب',advance:'سلفة',deduct:'خصم من السلفة',bonus:'مكافأة'};
 const sh=sheet(isNew?'موظف جديد':esc(e.name),`<div class="grid">
 ${isNew?'':`<div class="card form"><label class="f">العملية<select id="ek"><option value="salary">صرف مرتب</option><option value="advance">سلفة</option><option value="bonus">مكافأة</option></select></label>
  <div class="two"><label class="f">المبلغ<input type="number" id="eam" min="0" step="0.01" class="tnum" value="${e.salary}"></label><label class="f" id="ewm">عن شهر<input type="month" id="em" value="${month}"></label></div>
  <label class="f" id="edw"${owed>0?'':' hidden'}>اخصم من السلفة (عليه ${money(owed)})<input type="number" id="ede" min="0" step="0.01" value="0" class="tnum"></label>
  ${vaultSel('evlt','','من خزنة')}<label class="f">التاريخ<input type="date" id="edt" value="${todayISO()}"></label>
  <p class="err" id="ePayErr"></p><button class="btn ok" id="ePay">تسجيل</button></div>`}
 <div class="card form"><label class="f">الاسم<input type="text" id="enm" value="${esc(e.name)}" dir="auto"></label>
  <div class="two"><label class="f">الشغلانة<input type="text" id="ej" value="${esc(e.job||'')}" dir="auto" placeholder="تغليف، مودريتور…"></label><label class="f">التليفون<input type="text" id="eph" value="${esc(e.phone||'')}" dir="ltr"></label></div>
  <label class="f">المرتب الشهري<input type="number" id="esal" min="0" step="0.01" value="${e.salary}" class="tnum"></label>
  ${isNew?'':`<label class="toggle"><input type="checkbox" id="eact"${e.active?' checked':''}> لسه شغال</label>`}
  <p class="err" id="eErr"></p><button class="btn ${isNew?'':'ghost'}" id="eSave">حفظ</button>${isNew?'':`${delBtn('مسح الموظف','id="empDel"')}<div id="empDelBox"></div>`}</div>
 ${isNew?'':`<div class="card"><h2 style="margin-top:0">آخر الحركات</h2><div class="items">${hist.map(m=>`<div class="item"><span>${KM[m.kind]}<br><span class="small muted">${fmtDay(m.happened_on)}</span> <button class="btn small ghost" data-emdel="${m.id}" style="min-height:26px;padding:0 8px;font-size:.75rem">مسح</button><span data-embox></span></span><b class="tnum">${money(m.amount)}</b></div>`).join('')||'<p class="small muted">مفيش حركات</p>'}</div></div>`}</div>`);
 if(!isNew){const sync=()=>{const k=$('#ek',sh).value;$('#edw',sh).hidden=!(k==='salary'&&owed>0);$('#ewm',sh).hidden=k==='advance';if(k!=='salary')$('#eam',sh).value='';else $('#eam',sh).value=e.salary};$('#ek',sh).onchange=sync;
  $('#ePay',sh).onclick=async b=>{const a=N($('#eam',sh).value);if(!(a>0))return $('#ePayErr',sh).textContent='اكتب المبلغ';const k=$('#ek',sh).value;
   if(await act(b.target,$('#ePayErr',sh),()=>rpc('owner_pay_employee',{p:{employee_id:e.id,kind:k,amount:a,deduct:k==='salary'?(N($('#ede',sh).value)||0):0,vault_id:+$('#evlt',sh).value,for_month:$('#em',sh).value?$('#em',sh).value+'-01':null,happened_on:$('#edt',sh).value}}),'اتسجل')){closeSheet();moneyView()}}}
 if($('#empDel',sh))$('#empDel',sh).onclick=()=>confirmDelete('employee',e.id,null,$('#empDelBox',sh),()=>{closeSheet();moneyView()});
 $$('[data-emdel]',sh).forEach(b=>b.onclick=()=>confirmDelete('employee_move',b.dataset.emdel,null,b.parentElement.querySelector('[data-embox]'),()=>{closeSheet();moneyView()}));
 $('#eSave',sh).onclick=async b=>{const body={id:e.id||null,name:$('#enm',sh).value,job:$('#ej',sh).value,phone:$('#eph',sh).value,salary:N($('#esal',sh).value)||0};if(!isNew)body.active=$('#eact',sh).checked;
  if(await act(b.target,$('#eErr',sh),()=>rpc('owner_save_employee',{p:body}),'اتحفظ')){closeSheet();moneyView()}}}

async function reportPart(el,month){
 month=month||todayISO().slice(0,7);
 el.innerHTML=`<label class="f" style="max-width:220px;margin-bottom:12px">الشهر<input type="month" id="rm" value="${month}"></label><div id="rv"><div class="empty">جاري الحساب…</div></div>`;
 $('#rm').onchange=e=>reportPart(el,e.target.value);
 const {data:r,error}=await rpc('owner_month_report',{p_month:month+'-01'});const rv=$('#rv');if(!rv)return;if(error)return failed(rv,error);
 const exp=Object.entries(r.expenses||{});
 rv.innerHTML=`<div class="card tot">
  <div><span>مبيعات اتسلمت (${r.orders} أوردر، ${r.pieces} قطعة)</span><span class="tnum">${money(r.revenue)}</span></div>
  <div class="small muted"><span>منها مصاريف شحن دفعها العملاء</span><span class="tnum">${money(r.delivery_fees)}</span></div>
  <div><span>تكلفة القطع اللي اتباعت</span><span class="tnum">− ${money(r.cogs)}</span></div>
  <div class="g"><span>مكسب البضاعة</span><span class="tnum">${money(r.gross)}</span></div>
  ${exp.map(([k,v])=>`<div><span>${EXP_CAT[k]||k}</span><span class="tnum">− ${money(v)}</span></div>`).join('')}
  <div><span>مرتبات ومكافآت</span><span class="tnum">− ${money(r.salaries)}</span></div>
  <div class="g" style="border-top:1px solid var(--line);padding-top:6px;margin-top:4px"><span>صافي المكسب</span><span class="tnum" style="color:${+r.net<0?'var(--bad)':'var(--ok)'}">${money(r.net)}</span></div></div>
 ${r.missing_cost?'<p class="small" style="color:var(--warn)">فيه قطع اتباعت من غير ما تكون تكلفتها متسجلة، فالمكسب هنا أعلى من الحقيقي. سجّل تكلفة القطعة من صفحة الموديل أو سجّل تشغيلاته.</p>':''}
 <p class="small muted">المبيعات هنا هي الأوردرات اللي اتسلمت في الشهر ده بس. شراء الخامات والمصنعية مش مصاريف هنا، لأنهم داخلين في تكلفة القطعة.</p>`}

/* ---------------- more: pre-orders, delivery, codes, team, order money ---------------- */
function moreView(){const w=S.preorders.filter(r=>!r.notified).length;
 app.innerHTML=`<h1>المزيد</h1><div class="list">${[['preorders','طلبات "أبلغني لما يتوفر"',w?`${w} مستني`:''],['texts','نصوص الموقع (الصفحات والتواصل والمقاسات)',''],['subscribers','مشتركين واتساب («First to know»)',''],['pricing','التسعير الافتراضي (للتشغيلات الجديدة)',PRICING&&!PRICING.set?'لسه':''],['payment','بيانات الدفع (إنستاباي وفودافون كاش)',''],['shipping','مصاريف الشحن والشحن المجاني',''],['codes','أكواد الخصم',''],['colors','الألوان',''],['team','الفريق والصلاحيات',''],['ordervaults','فلوس الأوردرات بتدخل أنهي خزنة','']].map(([k,l,n])=>`<a class="ord" href="#${k}" style="text-decoration:none"><div class="l1"><b>${l}</b>${n?`<span class="badge p-awaiting">${n}</span>`:'<span class="muted">‹</span>'}</div></a>`).join('')}</div>`}

async function shippingView(){const el=loadingInto('مصاريف الشحن');el.id='sv';
 const [z,s]=await Promise.all([sb.from('shipping_zones').select('*').order('sort'),sb.from('store_settings').select('*').eq('id',1).maybeSingle()]);if(!el.isConnected)return;
 if(z.error||s.error)return failed(el,z.error||s.error);
 el.innerHTML=`<div class="card"><div class="tw"><table class="t"><thead><tr><th>المنطقة</th><th>المصاريف (ج.م)</th><th>المدة (أيام)</th><th>متاحة</th></tr></thead><tbody>${z.data.map(r=>`<tr data-z="${r.id}"><td>${esc(r.name_ar)}<div class="small muted">${r.governorates.map(g=>GOV_AR[g]||g).join('، ')}</div></td><td><input type="number" min="0" data-k="fee" value="${r.fee}" class="tnum" style="max-width:110px"></td><td><input type="text" data-k="days" value="${esc(r.days||'')}" style="max-width:90px" dir="ltr"></td><td><input type="checkbox" data-k="active"${r.active?' checked':''}></td></tr>`).join('')}</tbody></table></div>
 <label class="f" style="margin-top:12px">شحن مجاني للطلبات من (ج.م) — اكتب 0 عشان تقفله<input type="number" min="0" id="fso" value="${s.data?s.data.free_shipping_over:0}" class="tnum" style="max-width:180px"></label>
 <div class="row" style="margin-top:12px"><button class="btn" id="saveShip">حفظ</button><span class="okmsg" id="shipOk"></span><span class="err" id="shipErr"></span></div></div>`;
 $('#saveShip').onclick=async e=>{e.target.disabled=true;$('#shipErr').textContent='';$('#shipOk').textContent='';
  try{for(const tr of $$('tr[data-z]')){const fee=parseInt($('[data-k=fee]',tr).value,10);if(!(fee>=0))throw new Error('اكتب مصاريف كل منطقة');
    const {data,error}=await sb.from('shipping_zones').update({fee,days:$('[data-k=days]',tr).value.trim()||null,active:$('[data-k=active]',tr).checked}).eq('id',+tr.dataset.z).select('id');if(error||!data.length)throw error||new Error('not_allowed')}
   const v=parseInt($('#fso').value,10)||0;const {data,error}=await sb.from('store_settings').update({free_shipping_over:Math.max(0,v)}).eq('id',1).select('id');if(error||!data.length)throw error||new Error('not_allowed');
   $('#shipOk').textContent='اتحفظ. الموقع هيستخدم الأرقام الجديدة على طول.'}catch(x){$('#shipErr').textContent=x.message&&!/^[a-z_]+$/.test(x.message)&&!x.code?x.message:errMsg(x)}finally{e.target.disabled=false}}}

/* Where customers send InstaPay / Vodafone Cash transfers. Shown at checkout on the site;
   a method stays hidden from customers until its details are filled in. */
async function paymentView(){const el=loadingInto('بيانات الدفع');el.id='sv';
 const {data:s,error}=await sb.from('store_settings').select('instapay_address,instapay_link,vodafone_number,pay_discounts').eq('id',1).maybeSingle();if(!el.isConnected)return;if(error)return failed(el,error);
 const v=s||{},pd=v.pay_discounts||{};
 el.innerHTML=`<p class="small muted" style="margin-top:0">اللي هتكتبه هنا هو اللي العميل هيشوفه في صفحة الدفع على الموقع. لو سبت طريقة فاضية مش هتظهر للعملاء خالص، وهيفضل الدفع عند الاستلام شغال عادي.</p>
 <form class="form" id="payForm">
 <div class="card"><h2 style="margin-top:0">إنستاباي</h2>
  <label class="f">عنوان إنستاباي (أو الموبايل المربوط بيه)<input type="text" id="ipA" maxlength="100" dir="ltr" placeholder="elouve@instapay" value="${esc(v.instapay_address||'')}"></label>
  <label class="f">رابط الدفع (اختياري)<input type="url" id="ipL" maxlength="300" dir="ltr" placeholder="https://ipn.eg/S/..." value="${esc(v.instapay_link||'')}"></label>
  <p class="small muted" style="margin:0">الرابط بتجيبه من تطبيق إنستاباي: «طلب فلوس» أو «رابط الدفع». العميل بيدوس عليه فيفتح التطبيق على حسابك على طول.</p></div>
 <div class="card"><h2 style="margin-top:0">فودافون كاش</h2>
  <label class="f">رقم المحفظة<input type="tel" id="vfN" maxlength="14" dir="ltr" inputmode="numeric" placeholder="010xxxxxxxx" value="${esc(v.vodafone_number||'')}"></label></div>
 <div class="card"><h2 style="margin-top:0">خصم حسب طريقة الدفع (%)</h2>
  <p class="small muted" style="margin-top:0">نسبة بتتخصم من سعر المنتجات (بعد كود الخصم لو فيه، ومن غير الشحن) لما العميل يختار الطريقة دي على الموقع. اكتب 0 لو مفيش خصم. أقصى نسبة 50%.</p>
  <div class="row" style="gap:10px;flex-wrap:wrap">
   <label class="f" style="flex:1;min-width:140px">الدفع عند الاستلام<input type="number" id="pdC" min="0" max="50" step="0.5" class="tnum" value="${+pd.cod||0}"></label>
   <label class="f" style="flex:1;min-width:140px">إنستاباي<input type="number" id="pdI" min="0" max="50" step="0.5" class="tnum" value="${+pd.instapay||0}"></label>
   <label class="f" style="flex:1;min-width:140px">فودافون كاش<input type="number" id="pdV" min="0" max="50" step="0.5" class="tnum" value="${+pd.vodafone||0}"></label></div>
  <p class="small muted" style="margin:0">الخصم ده للأوردرات اللي بتيجي من الموقع. الأوردرات اللي بتضيفها بإيدك اكتب خصمها بنفسك.</p></div>
 <div class="card"><h2 style="margin-top:0">العميل هيشوف كده</h2><div id="payPrev"></div></div>
 <div class="row"><button class="btn">حفظ</button><span class="okmsg" id="payOk"></span></div><p class="err" id="payErr"></p></form>`;
 const digits=x=>x.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g,'');
 const prev=()=>{const a=$('#ipA').value.trim(),n=digits($('#vfN').value);
  const d=k=>{const x=parseFloat($(k).value)||0;return x>0?` · خصم ${x}%`:''};
  $('#payPrev').innerHTML=`<dl class="kv"><dt>الدفع عند الاستلام</dt><dd>ظاهر دايمًا${d('#pdC')}</dd><dt>إنستاباي</dt><dd>${a?`ظاهر · <span class="ltr">${esc(a)}</span>${d('#pdI')}`:'<span class="muted">مخفي</span>'}</dd><dt>فودافون كاش</dt><dd>${n?`ظاهر · <span class="ltr tnum">${esc(n)}</span>${d('#pdV')}`:'<span class="muted">مخفي</span>'}</dd></dl>`};
 ['#ipA','#vfN','#pdC','#pdI','#pdV'].forEach(k=>$(k).oninput=()=>{$('#payOk').textContent='';prev()});prev();
 $('#payForm').onsubmit=async e=>{e.preventDefault();const err=$('#payErr'),ok=$('#payOk'),btn=e.target.querySelector('button');err.textContent='';ok.textContent='';
  const a=$('#ipA').value.trim(),l=$('#ipL').value.trim(),n=digits($('#vfN').value);
  if(a&&a.length<3)return err.textContent='عنوان إنستاباي قصير أوي';
  if(l&&!/^https:\/\/[^\s<>"']+$/.test(l))return err.textContent='الرابط لازم يبدأ بـ https://';
  if(l&&!a)return err.textContent='اكتب عنوان إنستاباي الأول، الرابط لوحده مش كفاية';
  if(n&&!/^01[0-9]{9}$/.test(n))return err.textContent='رقم فودافون كاش لازم يكون 11 رقم ويبدأ بـ 01';
  const pds={cod:parseFloat($('#pdC').value)||0,instapay:parseFloat($('#pdI').value)||0,vodafone:parseFloat($('#pdV').value)||0};
  if(Object.values(pds).some(x=>x<0||x>50))return err.textContent='نسبة الخصم لازم تكون بين 0 و 50';
  btn.disabled=true;
  try{const {data,error}=await sb.from('store_settings').update({instapay_address:a||null,instapay_link:l||null,vodafone_number:n||null,pay_discounts:pds}).eq('id',1).select('id');if(error||!data.length)throw error||new Error('not_allowed');
   $('#vfN').value=n;ok.textContent='اتحفظ. الموقع هيعرض البيانات الجديدة على طول.'}
  catch(x){err.textContent=errMsg(x)}finally{btn.disabled=false}}}

async function codesView(){const el=loadingInto('أكواد الخصم');el.id='sv';
 const {data,error}=await sb.from('coupons').select('*').order('created_at',{ascending:false});if(!el.isConnected)return;if(error)return failed(el,error);
 const today=todayISO();
 el.innerHTML=`<div class="card"><h2 style="margin-top:0">كود جديد</h2><form class="form" id="newCode">
  <div class="two"><label class="f">الكود<input type="text" id="cc" required maxlength="30" dir="ltr" style="text-transform:uppercase" placeholder="SUMMER15"></label><label class="f">النوع<select id="ck">${Object.entries(KIND).map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select></label></div>
  <div class="two"><label class="f" id="cvw">القيمة<input type="number" id="cv" min="0" value="10" class="tnum"></label><label class="f">أقل طلب (ج.م)<input type="number" id="cm" min="0" value="0" class="tnum"></label></div>
  <div class="two"><label class="f">آخر يوم (اختياري)<input type="date" id="cu" min="${today}"></label><label class="f">أقصى عدد استخدام (اختياري)<input type="number" id="cx" min="1" class="tnum"></label></div>
  <p class="err" id="codeErr"></p><button class="btn">إضافة الكود</button></form></div>
 <h2>الأكواد</h2><div class="list">${data.map(c=>{const expired=c.valid_until&&c.valid_until<today,usedUp=c.max_uses&&c.used_count>=c.max_uses;return `<div class="card" data-c="${esc(c.code)}"><div class="row" style="justify-content:space-between"><b class="ltr">${esc(c.code)}</b>${!c.active?'<span class="badge s-cancelled">متوقف</span>':expired?'<span class="badge s-cancelled">انتهى</span>':usedUp?'<span class="badge s-cancelled">خلص</span>':'<span class="badge s-delivered">شغال</span>'}</div>
  <div class="small">${c.kind==='percent'?`خصم ${c.value}%`:c.kind==='fixed'?`خصم ${money(c.value)}`:'شحن مجاني'}${c.min_order?` · على طلب من ${money(c.min_order)}`:''}${c.valid_until?` · لحد ${esc(c.valid_until)}`:''}</div>
  <div class="small muted">اتستخدم ${c.used_count}${c.max_uses?` من ${c.max_uses}`:''} مرة</div>
  <div class="row" style="margin-top:8px"><button class="btn small ghost" data-act>${c.active?'إيقاف':'تشغيل'}</button><button class="btn small bad" data-del>حذف</button></div><div data-ask></div></div>`}).join('')||'<div class="empty">مفيش أكواد</div>'}</div>`;
 const kindSync=()=>{const k=$('#ck').value;$('#cvw').hidden=k==='free_shipping';$('#cvw').firstChild.textContent=k==='percent'?'النسبة %':'المبلغ (ج.م)'};$('#ck').onchange=kindSync;kindSync();
 $('#newCode').onsubmit=async e=>{e.preventDefault();$('#codeErr').textContent='';const kind=$('#ck').value,value=kind==='free_shipping'?0:parseInt($('#cv').value,10);
  if(kind==='percent'&&!(value>=1&&value<=100))return $('#codeErr').textContent='النسبة لازم تكون من 1 لـ 100';
  if(kind==='fixed'&&!(value>0))return $('#codeErr').textContent='اكتب مبلغ الخصم';
  const row={code:$('#cc').value.trim().toUpperCase().replace(/\s+/g,''),kind,value,min_order:parseInt($('#cm').value,10)||0,valid_until:$('#cu').value||null,max_uses:parseInt($('#cx').value,10)||null};
  if(!row.code)return $('#codeErr').textContent='اكتب الكود';
  const {error:er}=await sb.from('coupons').insert(row);if(er)return $('#codeErr').textContent=errMsg(er);toast('اتضاف الكود '+row.code);codesView()};
 $$('[data-c]').forEach(card=>{const code=card.dataset.c,c=data.find(x=>x.code===code);
  $('[data-act]',card).onclick=async()=>{const {data:d,error:er}=await sb.from('coupons').update({active:!c.active}).eq('code',code).select('code');if(er||!d.length)return toast(errMsg(er||'not_allowed'));codesView()};
  $('[data-del]',card).onclick=()=>{const a=$('[data-ask]',card);a.innerHTML=`<div class="confirm" style="margin-top:8px"><span>تحذف الكود ${esc(code)} نهائي؟ (الأوردرات القديمة اللي استخدمته مش هتتأثر)</span><div class="row"><button class="btn small bad">احذف</button><button class="btn small ghost">لأ</button></div></div>`;
   const [y,n]=$$('button',a);n.onclick=()=>a.innerHTML='';y.onclick=async()=>{const {error:er}=await sb.from('coupons').delete().eq('code',code);if(er)return toast(errMsg(er));toast('اتحذف');codesView()}}})}

async function orderVaultsView(){const el=loadingInto('فلوس الأوردرات بتدخل فين');
 try{await loadVaults()}catch(e){return failed(el,e)}const {data:st,error}=await sb.from('owner_settings').select('*').eq('id',1).maybeSingle();if(!el.isConnected)return;if(error)return failed(el,error);
 el.innerHTML=`<div class="card form"><p class="small muted" style="margin:0">لما أوردر يتسلّم (الدفع عند الاستلام) أو تأكد إن تحويله وصل، قيمته بتدخل الخزنة دي لوحدها.</p>
  ${vaultSel('vc',st&&st.cod_vault_id,'الدفع عند الاستلام')}${vaultSel('vi',st&&st.instapay_vault_id,'إنستاباي')}${vaultSel('vf',st&&st.vodafone_vault_id,'فودافون كاش')}
  <p class="err" id="ovErr"></p><button class="btn" id="ovSave">حفظ</button></div>`;
 $('#ovSave').onclick=e=>act(e.target,$('#ovErr'),()=>rpc('owner_set_order_vaults',{p:{cod:+$('#vc').value,instapay:+$('#vi').value,vodafone:+$('#vf').value}}),'اتحفظ')}

/* ---------------- new order by hand (owner and staff) ---------------- */
async function openNewOrder(){
 sheet('أوردر جديد','<div class="empty">جاري التحميل…</div>');try{await loadColors()}catch(e){}
 const {data:prods,error}=await sb.from('products').select('id,name,name_ar,price,colors,sizes,out_of_stock,sold_out_sizes,is_preorder,track_stock,active,images,sort').eq('active',true).eq('is_preorder',false).order('name');
 if(error){$('.sheet').insertAdjacentHTML('beforeend',`<p class="err">${esc(opsErr(error))}</p>`);return}
 if(!O.products.length)O.products=prods;
 const out=(p,c,s)=>(p.sold_out_sizes||[]).includes(s)||((p.out_of_stock||{})[c]||[]).includes(s);
 const sh=sheet('أوردر جديد',`<div class="form">
  <div class="two"><label class="f">جه منين<select id="no_src">${['whatsapp','instagram','facebook','phone','store','other'].map(k=>opt(k,SRC_AR[k])).join('')}</select></label>
   <label class="f">الدفع<select id="no_pay">${Object.entries(PAY).map(([k,l])=>opt(k,l)).join('')}</select></label></div>
  <div class="two"><label class="f">اسم العميل<input type="text" id="no_name" dir="auto"></label><label class="f">الموبايل<input type="tel" id="no_phone" dir="ltr" inputmode="tel"></label></div>
  <div class="two"><label class="f">المحافظة<select id="no_gov"><option value="">اختار…</option>${Object.entries(GOV_AR).map(([k,l])=>opt(k,l)).join('')}</select></label><label class="f">المنطقة<input type="text" id="no_city" dir="auto"></label></div>
  <label class="f">العنوان<input type="text" id="no_addr" dir="auto"></label>
  <div class="card"><b>القطع</b><div id="no_lines" class="grid" style="margin-top:8px"></div><button type="button" class="btn ghost small" id="no_add" style="margin-top:8px">+ قطعة تانية</button></div>
  <div class="two"><label class="f">خصم (ج.م، اختياري)<input type="number" id="no_disc" min="0" step="1" class="tnum"></label><label class="f">مصاريف الشحن<input type="number" id="no_fee" min="0" step="1" class="tnum" placeholder="حسب المحافظة"></label></div>
  <label class="f">ملاحظات<input type="text" id="no_notes" dir="auto"></label>
  <div class="card tot" id="no_tot"><div class="small muted">اختار المحافظة والقطع عشان يتحسب الإجمالي</div></div>
  <p class="err" id="no_err"></p><button class="btn" id="no_save">تسجيل الأوردر</button></div>`);
 const lineHTML=`<div class="card nline" style="display:grid;gap:8px;padding:10px"><select data-k="p">${prods.map(p=>opt(p.id,`${p.name_ar||p.name} — ${money(p.price)}`)).join('')}</select>
  <div class="two"><select data-k="c"></select><select data-k="s"></select></div><div class="row"><label class="f" style="flex:1">العدد<input type="number" data-k="q" min="1" max="20" value="1" class="tnum"></label><button type="button" class="btn small ghost" data-k="rm" style="align-self:end">شيل</button></div></div>`;
 const fill=l=>{const p=prods.find(x=>x.id===$('[data-k=p]',l).value);if(!p)return;const cs=p.colors.length?p.colors:[''];const cSel=$('[data-k=c]',l),keepC=cSel.value;
  cSel.innerHTML=cs.map(c=>opt(c,cname(c),keepC)).join('');cSel.hidden=!p.colors.length;const c=cSel.value,sSel=$('[data-k=s]',l),keepS=sSel.value;
  sSel.innerHTML=p.sizes.map(s=>`<option value="${esc(s)}"${out(p,c,s)?' disabled':''}${s===keepS&&!out(p,c,s)?' selected':''}>${esc(s)}${out(p,c,s)?' (خلص)':''}</option>`).join('');
  if(sSel.selectedOptions[0]&&sSel.selectedOptions[0].disabled){const f=[...sSel.options].find(o=>!o.disabled);if(f)sSel.value=f.value}};
 const addLine=()=>{$('#no_lines',sh).insertAdjacentHTML('beforeend',lineHTML);const l=$('#no_lines',sh).lastElementChild;fill(l);
  $('[data-k=p]',l).onchange=()=>{fill(l);quote()};$('[data-k=c]',l).onchange=()=>{fill(l);quote()};$('[data-k=s]',l).onchange=quote;$('[data-k=q]',l).oninput=quote;$('[data-k=rm]',l).onclick=()=>{l.remove();quote()}};
 const items=()=>$$('.nline',sh).map(l=>({id:$('[data-k=p]',l).value,c:$('[data-k=c]',l).value,s:$('[data-k=s]',l).value,q:Math.floor(N($('[data-k=q]',l).value)||0)}));
 let qt=null,last=null;
 const quote=()=>{clearTimeout(qt);qt=setTimeout(async()=>{const tot=$('#no_tot',sh);if(!tot)return;const gov=$('#no_gov',sh).value,its=items();
  if(!gov||!its.length){tot.innerHTML='<div class="small muted">اختار المحافظة والقطع عشان يتحسب الإجمالي</div>';return}
  const {data,error}=await rpc('quote_order',{p_items:its,p_governorate:gov,p_coupon:null});if(!$('#no_tot'))return;
  if(error){tot.innerHTML=`<p class="err">${esc(opsErr(error))}</p>`;last=null;return}last=data;
  const disc=N($('#no_disc',sh).value)||0,fee=N($('#no_fee',sh).value)??data.delivery_fee??0;
  tot.innerHTML=`<div><span>القطع</span><span class="tnum">${money(data.subtotal)}</span></div>${disc?`<div><span>خصم</span><span class="tnum">− ${money(disc)}</span></div>`:''}<div><span>الشحن</span><span class="tnum">${money(fee)}</span></div><div class="g"><span>الإجمالي</span><span class="tnum">${money(data.subtotal-disc+fee)}</span></div>`},250)};
 ['#no_gov','#no_disc','#no_fee'].forEach(k=>{$(k,sh).oninput=quote;$(k,sh).onchange=quote});
 $('#no_add',sh).onclick=addLine;if(prods.length)addLine();else $('#no_lines',sh).innerHTML='<p class="small muted">مفيش موديلات متاحة للبيع.</p>';
 $('#no_save',sh).onclick=async e=>{const err=$('#no_err',sh);err.textContent='';const its=items();
  if(!$('#no_name',sh).value.trim())return err.textContent='اكتب اسم العميل';if($('#no_phone',sh).value.replace(/\D/g,'').length<10)return err.textContent='رقم الموبايل مش مظبوط';
  if(!$('#no_gov',sh).value)return err.textContent='اختار المحافظة';if(!its.length||its.some(i=>!(i.q>=1)))return err.textContent='ضيف القطع وعددها';
  const fee=N($('#no_fee',sh).value);
  const r=await act(e.target,err,()=>rpc('staff_create_order',{p:{source:$('#no_src',sh).value,payment_method:$('#no_pay',sh).value,name:$('#no_name',sh).value,phone:$('#no_phone',sh).value,
   governorate:$('#no_gov',sh).value,city:$('#no_city',sh).value,address:$('#no_addr',sh).value,items:its,discount:N($('#no_disc',sh).value)||0,delivery_fee:fee,notes:$('#no_notes',sh).value}}),d=>'اتسجل الأوردر '+d.order_no);
  if(r){closeSheet();await refresh();if(curRoute()==='orders'||curRoute()==='home')route();openOrder(r.id)}}}

/* ---------------- wire into the main app ---------------- */
/* ---------------- نصوص الموقع: the site's own words, edited by the owner ----------------
   Each block is saved on its own with owner_save_content, which checks it on the server. */
const TX_ERR={bad_whatsapp:'رقم الواتساب لازم يكون 11 رقم ويبدأ بـ 01',bad_email:'الإيميل مش مظبوط',
 bad_instagram:'لينك إنستجرام لازم يبدأ بـ https://www.instagram.com/',bad_tiktok:'لينك تيك توك لازم يبدأ بـ https://www.tiktok.com/',
 bad_facebook:'لينك فيسبوك لازم يبدأ بـ https://www.facebook.com/',too_long:'الكلام أطول من المسموح',offer_too_long:'كل عرض لازم يكون أقل من 120 حرف',too_many_offers:'آخرهم 8 عروض',bad_chart:'جدول المقاسات فيه رقم مش مظبوط'};
const txErr=e=>{const m=String((e&&e.message)||e||'');const k=Object.keys(TX_ERR).find(k=>m.startsWith(k));return k?TX_ERR[k]:opsErr(e)};
const MEAS={Bust:'الصدر',Waist:'الوسط',Hip:'الأرداف',Shoulder:'الكتف',Sleeve:'الكم',Length:'الطول'};
const SIZE_COLS=['XS','S','M','L','XL'];
let TX={};
// Shown above every long text, so the writing rules are always in front of the owner.
const FMT_HINT=`<div class="fmt small"><b>طريقة الكتابة</b>
 <div><code dir="ltr">## </code> في أول السطر = عنوان صغير</div>
 <div>سطر فاضي = فقرة جديدة</div>
 <div><code dir="ltr">- </code> في أول السطر = نقطة في قايمة</div>
 <div>[كلام بين قوسين مربعين] = لسه ناقص، والصفحة بتظهر عليها علامة «قالب» لحد ما تشيله</div>
 <div class="muted">مثال:</div><pre dir="rtl">## الاستبدال
يمكن استبدال القطعة خلال ١٤ يومًا من الاستلام.

- أن تكون بالتيكت
- أن تكون غير مستخدمة</pre></div>`;
const hasBrackets=x=>/\[[^\]\n]{2,}\]/.test(x||'');
async function textsView(){const el=loadingInto('نصوص الموقع');
 const {data,error}=await sb.from('site_content').select('key,value');if(!el.isConnected)return;if(error)return failed(el,error);
 TX={};(data||[]).forEach(r=>TX[r.key]=r.value||{});
 const v=k=>TX[k]||{};
 const two=(k,f,label,rows,max,hint='')=>`<label class="f">${label} بالعربي<${rows?`textarea rows="${rows}"`:'input type="text"'} data-f="${f}_ar" maxlength="${max}" dir="rtl">${rows?esc(v(k)[f+'_ar']||''):''}${rows?'</textarea>':''}</label>
  <label class="f">${label} بالإنجليزي<${rows?`textarea rows="${rows}"`:'input type="text"'} data-f="${f}_en" maxlength="${max}" dir="ltr">${rows?esc(v(k)[f+'_en']||''):''}${rows?'</textarea>':''}</label>${hint}`;
 const page=(k,title,note='')=>sec(k,title,`${note}${FMT_HINT}<label class="f">بالعربي<textarea rows="12" data-f="ar" maxlength="12000" dir="rtl">${esc(v(k).ar||'')}</textarea></label>
  <label class="f">بالإنجليزي<textarea rows="12" data-f="en" maxlength="12000" dir="ltr">${esc(v(k).en||'')}</textarea></label><p class="small warn" data-warn></p>`);
 const sec=(k,title,body)=>`<details class="card tx" data-k="${k}"><summary><b>${title}</b><span class="small muted" data-st></span></summary><form class="form" novalidate style="margin-top:12px">${body}
  <div class="row"><button class="btn">حفظ</button><span class="okmsg"></span></div><p class="err"></p></form></details>`;
 const a=v('announce'),c=v('contact'),sz=v('sizes'),charts=(sz.charts)||{};
 el.innerHTML=`<p class="small muted" style="margin-top:0">اللي هتكتبه هنا بيظهر على الموقع على طول بعد الحفظ، بالعربي للي فاتحة الموقع عربي وبالإنجليزي للي فاتحاه إنجليزي. لو سبت لغة فاضية، الموقع هيعرض اللغة التانية.</p>
 <div style="display:grid;gap:10px">
 ${sec('announce','الشريط اللي فوق الموقع',`<label class="row" style="gap:8px"><input type="checkbox" data-f="on" ${a.on?'checked':''} style="width:auto"> يظهر على الموقع</label>${two('announce','',  'الكلام',0,120)}`.replace(/data-f="_ar"/,'data-f="ar"').replace(/data-f="_en"/,'data-f="en"'))}
 ${sec('offers','شريط العروض المتحرك (تحت الشريط اللي فوق)',`<label class="row" style="gap:8px"><input type="checkbox" data-f="on" ${v('offers').on?'checked':''} style="width:auto"> يظهر على الموقع</label>
  <p class="small muted" style="margin:0">كل عرض في سطر لوحده (لحد 8 عروض). الشريط بيلف بيهم ورا بعض، وبيقف لما حد يحط الماوس عليه.</p>
  <label class="f">العروض بالعربي<textarea rows="4" data-f="ar" maxlength="1200" dir="rtl">${esc(v('offers').ar||'')}</textarea></label>
  <label class="f">العروض بالإنجليزي<textarea rows="4" data-f="en" maxlength="1200" dir="ltr">${esc(v('offers').en||'')}</textarea></label>
  <label class="f" style="max-width:260px">السرعة<select data-f="speed">${[['slow','بطيء'],['normal','عادي'],['fast','سريع']].map(([k,l])=>`<option value="${k}"${(v('offers').speed||'normal')===k?' selected':''}>${l}</option>`).join('')}</select></label>`)}
 ${sec('hero','أول الصفحة الرئيسية (فوق الصورة الكبيرة)',two('hero','title','العنوان',0,120)+two('hero','text','الكلام تحت العنوان',3,400))}
 ${sec('story','جزء «عن Elouve» في الصفحة الرئيسية',two('story','title','العنوان',0,120)+two('story','text','الكلام',4,400))}
 ${page('about','صفحة «عن Elouve»','<p class="small muted" style="margin:0">أول فقرة بتظهر على الموقع بخط كبير في النص، وباقي الكلام تحتها في النص برضه، وفي آخر الصفحة علامة EL.</p>')}
 ${page('exchange','الاستبدال والاسترجاع')}
 ${page('shipping','الشحن والتوصيل','<p class="small muted" style="margin:0">جدول مصاريف الشحن بيتحط لوحده تحت الكلام ده، من صفحة «مصاريف الشحن».</p>')}
 ${page('privacy','سياسة الخصوصية')}
 ${sec('contact','بيانات التواصل والسوشيال',`<label class="f">رقم واتساب<input type="tel" data-f="whatsapp" dir="ltr" inputmode="numeric" maxlength="14" placeholder="010xxxxxxxx" value="${esc(c.whatsapp||'')}"></label>
  <p class="small muted" style="margin:0">لو كتبت الرقم، هيظهر زرار واتساب في كل صفحات الموقع، وفي صفحة «تواصل معنا».</p>
  <label class="f">الإيميل<input type="email" data-f="email" dir="ltr" maxlength="120" placeholder="hello@elouve.shop" value="${esc(c.email||'')}"></label>
  <label class="f">لينك إنستجرام<input type="url" data-f="instagram" dir="ltr" maxlength="200" placeholder="https://www.instagram.com/..." value="${esc(c.instagram||'')}"></label>
  <label class="f">لينك تيك توك<input type="url" data-f="tiktok" dir="ltr" maxlength="200" placeholder="https://www.tiktok.com/@..." value="${esc(c.tiktok||'')}"></label>
  <label class="f">لينك فيسبوك<input type="url" data-f="facebook" dir="ltr" maxlength="200" placeholder="https://www.facebook.com/..." value="${esc(c.facebook||'')}"></label>
  ${two('contact','hours','مواعيد العمل',0,200)}`)}
 ${sec('sizes','جدول المقاسات',`<p class="small muted" style="margin:0">لكل نوع اختار المقاسات اللي بتتقاس واكتب الأرقام بالسنتيمتر. النوع اللي مالوش جدول مش هيظهر فيه زرار «دليل المقاسات». خانة فاضية = هتظهر «–».</p>
  ${Object.entries(CATS).map(([cat,ar])=>{const ch=charts[cat];return `<div class="card sz" data-cat="${cat}" style="padding:12px"><label class="row" style="gap:8px"><input type="checkbox" data-on ${ch?'checked':''} style="width:auto"><b>${ar}</b></label><div data-body${ch?'':' hidden'}>${sizeBody(ch)}</div></div>`}).join('')}
  <label class="row" style="gap:8px"><input type="checkbox" data-f="sample" ${sz.sample?'checked':''} style="width:auto"> الأرقام لسه تجريبية (هيظهر جنب الجدول إنها أمثلة)</label>`)}
 ${sec('footer','السطر الصغير في آخر الصفحة',two('footer','note','السطر',0,200,'<p class="small muted" style="margin:0">سيبه فاضي لو مش عايز حاجة تظهر.</p>'))}
 </div>`;
 // fill the single-line inputs (values set as properties, never as markup)
 $$('details.tx',el).forEach(d=>{const k=d.dataset.k,val=v(k);$$('input[type=text][data-f]',d).forEach(i=>i.value=val[i.dataset.f]||'')});
 $$('details.tx',el).forEach(bindText)}
function sizeBody(ch){const cols=ch?ch.cols:[];
 return `<div class="row" style="gap:6px 14px;margin:8px 0;flex-wrap:wrap">${Object.entries(MEAS).map(([m,ar])=>`<label class="row" style="gap:6px"><input type="checkbox" data-m="${m}" ${cols.includes(m)?'checked':''} style="width:auto">${ar}</label>`).join('')}</div>
  <div style="overflow-x:auto"><table class="sztab"><thead><tr><th></th>${SIZE_COLS.map(s=>`<th>${s}</th>`).join('')}</tr></thead><tbody>${Object.keys(MEAS).map(m=>{const i=cols.indexOf(m),row=i>=0?ch.rows[i]:[];
   return `<tr data-row="${m}"${i>=0?'':' hidden'}><th>${MEAS[m]}</th>${SIZE_COLS.map((s,j)=>`<td><input type="number" step="0.5" min="0" max="400" inputmode="decimal" class="tnum" value="${row[j]??''}" aria-label="${MEAS[m]} ${s}"></td>`).join('')}</tr>`}).join('')}</tbody></table></div>
  <label class="f" style="max-width:320px">الطول بيتقاس من<select data-from><option value="shoulder"${ch&&ch.from==='waist'?'':' selected'}>أعلى الكتف لآخر القطعة</option><option value="waist"${ch&&ch.from==='waist'?' selected':''}>الحزام لآخر القطعة</option></select></label>`}
function readSection(d){const k=d.dataset.k,o={};
 if(k==='sizes'){o.sample=$('[data-f=sample]',d).checked;o.charts={};
  for(const box of $$('.sz',d)){if(!$('[data-on]',box).checked)continue;const cols=$$('[data-m]',box).filter(x=>x.checked).map(x=>x.dataset.m);
   if(!cols.length)throw new Error(`اختار مقاس واحد على الأقل لـ ${CATS[box.dataset.cat]}، أو شيل علامة النوع`);
   const rows=cols.map(m=>$$(`tr[data-row="${m}"] input`,box).map(i=>{const n=N(i.value);if(n==null)return null;if(!(n>=0&&n<=400))throw new Error(`رقم مش مظبوط في ${CATS[box.dataset.cat]} · ${MEAS[m]}`);return n}));
   o.charts[box.dataset.cat]={cols,rows,from:$('[data-from]',box).value}}
  return o}
 $$('[data-f]',d).forEach(i=>{o[i.dataset.f]=i.type==='checkbox'?i.checked:i.value.trim()});
 if(k==='contact'){o.whatsapp=o.whatsapp.replace(/[٠-٩]/g,x=>'٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/\D/g,'');
  if(o.whatsapp&&!/^01\d{9}$/.test(o.whatsapp))throw new Error(TX_ERR.bad_whatsapp);
  for(const s of ['instagram','tiktok','facebook'])if(o[s]&&!/^https:\/\//.test(o[s]))o[s]='https://'+o[s].replace(/^\/+/,'')}
 return o}
function bindText(d){const k=d.dataset.k,f=$('form',d),ok=$('.okmsg',d),err=$('.err',d),st=$('[data-st]',d);
 const status=()=>{const val=TX[k]||{};let s='';
  if(['about','exchange','shipping','privacy'].includes(k))s=hasBrackets(val.ar)||hasBrackets(val.en)?'فيها أقواس [ ] لسه ناقصة':'';
  if(k==='announce'||k==='offers')s=val.on?'ظاهر':'مخفي';if(k==='sizes')s=val.sample?'أرقام تجريبية':'';
  if(k==='contact')s=val.whatsapp?'واتساب ظاهر':'من غير واتساب';st.textContent=s?' · '+s:''};status();
 const warn=$('[data-warn]',d),check=()=>{if(warn)warn.textContent=$$('textarea',d).some(t=>hasBrackets(t.value))?'لسه فيه كلام بين [ ]: الصفحة هتفضل عليها علامة «قالب» لحد ما تشيله.':''};
 check();f.oninput=()=>{ok.textContent='';check()};
 $$('.sz',d).forEach(box=>{$('[data-on]',box).onchange=e=>{$('[data-body]',box).hidden=!e.target.checked};
  $$('[data-m]',box).forEach(x=>x.onchange=()=>{$(`tr[data-row="${x.dataset.m}"]`,box).hidden=!x.checked})});
 f.onsubmit=async e=>{e.preventDefault();err.textContent='';ok.textContent='';const btn=$('button.btn',f);
  let val;try{val=readSection(d)}catch(x){err.textContent=x.message;return}
  btn.disabled=true;
  try{const {data,error}=await rpc('owner_save_content',{p_key:k,p_value:val});if(error)throw error;TX[k]=data;status();
   if(k==='contact'){$('[data-f=whatsapp]',d).value=data.whatsapp||'';['instagram','tiktok','facebook'].forEach(s=>$(`[data-f=${s}]`,d).value=data[s]||'')}
   ok.textContent='اتحفظ. هيظهر على الموقع خلال ثواني.'}
  catch(x){err.textContent=txErr(x)}finally{btn.disabled=false}}}

/* ---------------- مشتركين واتساب: numbers left in "First to know" on the site ----------------
   The owner writes the offer once (Arabic and English); tapping a number opens WhatsApp with it already
   typed, in the language that person chose on the site. Numbers already opened for this message are
   ticked, on this device only, so it's easy to carry on where you stopped. */
const SUB_MSG='elouve-wa-msg',SUB_SENT='elouve-wa-sent';
const lsJ=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(_){return d}};
const lsW=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(_){}};
async function subscribersView(){const el=loadingInto('مشتركين واتساب');
 const {data,error}=await sb.from('wa_subscribers').select('id,phone,lang,created_at').order('created_at',{ascending:false}).limit(5000);
 if(!el.isConnected)return;if(error)return failed(el,error);
 const rows=data||[],msg=lsJ(SUB_MSG,{ar:'',en:''});
 el.innerHTML=`<p class="small muted" style="margin-top:0">الناس اللي كتبت رقمها في «First to know» في آخر الموقع عشان يوصلها الجديد على واتساب. لو حد رد بـ «إيقاف»، امسح رقمه من هنا.</p>
 <div class="card"><div class="row" style="justify-content:space-between;align-items:baseline"><b>العدد</b><b class="tnum" style="font-size:1.4rem">${rows.length}</b></div>
  <div class="row small muted" style="gap:14px;margin-top:4px"><span>عربي: <span class="tnum">${rows.filter(r=>r.lang==='ar').length}</span></span><span>إنجليزي: <span class="tnum">${rows.filter(r=>r.lang!=='ar').length}</span></span></div>
  ${rows.length?`<div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap"><button class="btn small" id="subCopy">نسخ كل الأرقام</button><button class="btn small ghost" id="subCsv">تنزيل ملف (Excel)</button></div><span class="okmsg" id="subOk"></span>`:''}</div>
 ${rows.length?`<div class="card" style="margin-top:12px"><h2 style="margin-top:0">رسالة جاهزة</h2>
  <p class="small muted" style="margin-top:0">اكتب الرسالة مرة واحدة. لما تدوس على أي رقم تحت، واتساب هيفتح والرسالة مكتوبة، وإنت تدوس إرسال. كل واحد بتوصله الرسالة باللغة اللي اختارها على الموقع، ولو سبت لغة فاضية هتتبعت التانية.</p>
  <div class="form"><label class="f">بالعربي<textarea id="smAr" rows="4" dir="rtl" maxlength="1500" placeholder="مثلًا: وصلت تشكيلة الشتاء من Elouve 🤍 خصم ١٥٪ لحد الجمعة: elouve.shop">${esc(msg.ar||'')}</textarea></label>
  <label class="f">بالإنجليزي<textarea id="smEn" rows="4" dir="ltr" maxlength="1500" placeholder="e.g. The winter collection is here 🤍 15% off until Friday: elouve.shop">${esc(msg.en||'')}</textarea></label></div>
  <div class="row small" style="justify-content:space-between;margin-top:10px;gap:8px"><span id="smProg" class="muted"></span><button class="linkbtn" id="smReset">ابدأ من الأول</button></div></div>`:''}
 ${rows.length?`<div class="list" style="margin-top:12px">${rows.map(r=>`<div class="item" data-id="${r.id}"><div><a class="tnum ltr" data-wa href="#" target="_blank" rel="noopener">${esc(r.phone)}</a> <span class="small okmsg" data-done hidden>✓ اتفتحت</span><div class="small muted">${fmtDate(r.created_at)} · ${r.lang==='ar'?'عربي':'إنجليزي'}</div></div>
  <button class="linkbtn small" data-del>مسح</button></div>`).join('')}</div>`:'<div class="empty">لسه مفيش حد اشترك</div>'}`;
 const byId=Object.fromEntries(rows.map(r=>[r.id,r]));
 const cur=()=>({ar:($('#smAr')||{}).value||'',en:($('#smEn')||{}).value||''});
 const key=m=>m.ar.trim()+'\u0000'+m.en.trim();
 const textFor=(r,m)=>{const a=m.ar.trim(),e=m.en.trim();return r.lang==='ar'?(a||e):(e||a)};
 // fills each number's link with its message and ticks the ones already opened for this message
 const paint=()=>{const m=cur(),sent=lsJ(SUB_SENT,{k:'',ids:[]}),done=sent.k===key(m)?sent.ids:[];
  $$('.item',el).forEach(it=>{const r=byId[it.dataset.id],tx=textFor(r,m);
   $('[data-wa]',it).href='https://wa.me/20'+r.phone.slice(1)+(tx?'?text='+encodeURIComponent(tx):'');
   $('[data-done]',it).hidden=!(tx&&done.includes(r.id))});
  const p=$('#smProg');if(p)p.textContent=key(m).length>1?`اتفتح ${done.length} من ${rows.length}`:'من غير رسالة: الرقم هيفتح محادثة فاضية'};
 let t=0;$$('#smAr,#smEn',el).forEach(x=>x.oninput=()=>{clearTimeout(t);t=setTimeout(()=>{lsW(SUB_MSG,cur());paint()},250)});
 $$('[data-wa]',el).forEach(a=>a.addEventListener('click',()=>{const m=cur();if(!key(m).trim())return;lsW(SUB_MSG,m);
  const id=+a.closest('.item').dataset.id,s=lsJ(SUB_SENT,{k:'',ids:[]}),ids=s.k===key(m)?s.ids:[];if(!ids.includes(id))ids.push(id);lsW(SUB_SENT,{k:key(m),ids});setTimeout(paint,50)}));
 if($('#smReset'))$('#smReset').onclick=()=>{lsW(SUB_SENT,{k:'',ids:[]});paint()};
 paint();
 const list=rows.map(r=>r.phone).join('\n');
 const ok=$('#subOk');
 if($('#subCopy'))$('#subCopy').onclick=async()=>{try{await navigator.clipboard.writeText(list);ok.textContent='اتنسخ '+rows.length+' رقم'}catch(_){ok.textContent='النسخ مش متاح على الجهاز ده، استخدم تنزيل الملف'}};
 if($('#subCsv'))$('#subCsv').onclick=()=>{const csv='﻿'+'phone,language,joined\n'+rows.map(r=>`="${r.phone}",${r.lang},${r.created_at.slice(0,10)}`).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='elouve-whatsapp-'+todayISO()+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)};
 $$('[data-del]',el).forEach(b=>b.onclick=async()=>{const it=b.closest('.item'),id=+it.dataset.id;
  if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='متأكد؟ دوس تاني';setTimeout(()=>{if(b.isConnected){b.dataset.sure='';b.textContent='مسح'}},4000);return}
  b.disabled=true;const {error}=await rpc('owner_remove_subscriber',{p_id:id});if(error){b.disabled=false;return toast(opsErr(error))}
  toast('الرقم اتمسح');subscribersView()})}

Object.assign(VIEWS,{home:ownerHome,stock:stockView,making:makingView,money:moneyView,more:moreView,payment:paymentView,texts:textsView,subscribers:subscribersView,pricing:pricingView,shipping:shippingView,codes:codesView,ordervaults:orderVaultsView,colors:colorsView});
