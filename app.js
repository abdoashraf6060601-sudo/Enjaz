
// Google Maps JavaScript API — primary map provider for Enjaz.
let __enjazGoogleMapsPromise=null;
function enjazLoadGoogleMaps(){
 if(window.google?.maps?.Map)return Promise.resolve(window.google.maps);
 if(__enjazGoogleMapsPromise)return __enjazGoogleMapsPromise;
 const key=String(window.ENJAZ_GOOGLE_MAPS_KEY||'').trim();
 if(!key)return Promise.reject(new Error('مفتاح Google Maps غير مضبوط في config.js'));
 __enjazGoogleMapsPromise=new Promise((resolve,reject)=>{
  const callback='__enjazGoogleMapsReady';
  window[callback]=()=>{delete window[callback];resolve(window.google.maps)};
  const script=document.createElement('script');
  script.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(key)+'&callback='+callback+'&language=ar&region=EG&v=weekly&libraries=places,geometry';
  script.async=true;script.defer=true;
  script.onerror=()=>{delete window[callback];__enjazGoogleMapsPromise=null;reject(new Error('تعذر تحميل Google Maps. راجع صلاحية المفتاح وإعدادات Google Cloud.'))};
  document.head.appendChild(script);
 });
 return __enjazGoogleMapsPromise;
}
function enjazGoogleLatLng(point){return {lat:Number(typeof point.lat==='function'?point.lat():point.lat),lng:Number(typeof point.lng==='function'?point.lng():point.lng)}}
function enjazGoogleGeocode(query){return new Promise((resolve,reject)=>{if(!window.google?.maps?.Geocoder)return reject(new Error('خدمة البحث في Google Maps غير جاهزة.'));new google.maps.Geocoder().geocode({address:query,componentRestrictions:{country:'EG'}},(results,status)=>{if(status==='OK'&&results?.[0])resolve(results[0]);else reject(new Error(status==='ZERO_RESULTS'?'لم نعثر على المكان. جرّب اسم منطقة أو شارع أوضح.':'تعذر البحث في Google Maps: '+status))})})}
function enjazGoogleReverseGeocode(point){return new Promise(resolve=>{if(!window.google?.maps?.Geocoder)return resolve('');new google.maps.Geocoder().geocode({location:point},(results,status)=>resolve(status==='OK'&&results?.[0]?.formatted_address?results[0].formatted_address:''))})}


// Lazy-load map engines only when a map is actually opened.
const ENJAZ_MAP_ASSETS={
 maplibreCss:'https://unpkg.com/maplibre-gl@5.6.2/dist/maplibre-gl.css',
 maplibreJs:'https://unpkg.com/maplibre-gl@5.6.2/dist/maplibre-gl.js',
 drawCss:'https://unpkg.com/@mapbox/mapbox-gl-draw@1.5.0/dist/mapbox-gl-draw.css',
 drawJs:'https://unpkg.com/@mapbox/mapbox-gl-draw@1.5.0/dist/mapbox-gl-draw.js',
 leafletCss:'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
 leafletJs:'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
 leafletDrawCss:'https://unpkg.com/leaflet-draw@1.0.4/dist/leaflet.draw.css',
 leafletDrawJs:'https://unpkg.com/leaflet-draw@1.0.4/dist/leaflet.draw.js'
};
const __enjazAssetPromises=new Map();
function enjazLoadCss(key){
 const url=ENJAZ_MAP_ASSETS[key];
 if(!url)return Promise.reject(new Error('Unknown map stylesheet: '+key));
 if(document.querySelector('link[data-enjaz-asset="'+key+'"]'))return Promise.resolve();
 if(__enjazAssetPromises.has(key))return __enjazAssetPromises.get(key);
 const promise=new Promise((resolve,reject)=>{const link=document.createElement('link');link.rel='stylesheet';link.href=url;link.dataset.enjazAsset=key;link.onload=resolve;link.onerror=()=>reject(new Error('Failed to load '+key));document.head.appendChild(link)});
 __enjazAssetPromises.set(key,promise);return promise;
}
function enjazLoadJs(key){
 const url=ENJAZ_MAP_ASSETS[key];
 if(!url)return Promise.reject(new Error('Unknown map script: '+key));
 if((key==='maplibreJs'&&window.maplibregl)||(key==='drawJs'&&window.MapboxDraw)||(key==='leafletJs'&&window.L)||(key==='leafletDrawJs'&&window.L?.Control?.Draw))return Promise.resolve();
 if(__enjazAssetPromises.has(key))return __enjazAssetPromises.get(key);
 const promise=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=url;script.async=true;script.onload=resolve;script.onerror=()=>reject(new Error('Failed to load '+key));document.head.appendChild(script)});
 __enjazAssetPromises.set(key,promise);return promise;
}
async function enjazLoadMapLibre(withDraw=false){
 await Promise.all([enjazLoadCss('maplibreCss'),enjazLoadJs('maplibreJs')]);
 if(withDraw)await Promise.all([enjazLoadCss('drawCss'),enjazLoadJs('drawJs')]);
}
async function enjazLoadLeaflet(withDraw=false){
 await Promise.all([enjazLoadCss('leafletCss'),enjazLoadJs('leafletJs')]);
 if(withDraw)await Promise.all([enjazLoadCss('leafletDrawCss'),enjazLoadJs('leafletDrawJs')]);
}

const CATS=["الكل","مطاعم","سوبر ماركت","كافيهات","مخابز","حلويات","أكل بيتي","جزارة","مكسرات وتسالي"];
const HOME_CATEGORY_TILES=[{value:"مطاعم",label:"مطاعم",image:"assets/home-categories/restaurants.webp"},{value:"كافيهات",label:"كافيهات",image:"assets/home-categories/cafes.webp"},{value:"مخبوزات",label:"مخبوزات",image:"assets/home-categories/bakery.webp"},{value:"حلويات",label:"حلويات",image:"assets/home-categories/desserts.webp"},{value:"أكل بيتي",label:"أكل بيتي",image:"assets/home-categories/home-food.webp"},{value:"جزارة",label:"جزارة",image:"assets/home-categories/butchery.webp"},{value:"مكسرات وتسالي",label:"مكسرات وتسالي",image:"assets/home-categories/nuts.webp"},{value:"سوبر ماركت",label:"سوبر ماركت",image:"assets/home-categories/supermarket.webp"}];
let homeCategories=[];
let homeCategoriesLoaded=false;
const SECTION_PATH_SEP=' › ';
function splitShopSection(value){const raw=String(value||'غير مصنف');const i=raw.indexOf(SECTION_PATH_SEP);return i<0?{parent:raw,child:''}:{parent:raw.slice(0,i),child:raw.slice(i+SECTION_PATH_SEP.length)}}
function shopSectionPath(parent,child=''){return child?`${parent}${SECTION_PATH_SEP}${child}`:parent}
function menuCategoryOptions(selected='غير مصنف',shopId=null){
 const rows=shopId?shopCategories.filter(x=>x.shop_id===shopId).sort((a,b)=>a.sort_order-b.sort_order):[];
 const parents=rows.filter(x=>!x.parent_id&&x.name!=='غير مصنف');
 const values=['غير مصنف',...parents.map(x=>x.name),...rows.filter(x=>x.parent_id).map(x=>x.name),selected].filter(Boolean);
 const unique=[...new Set(values)];
 const rendered=new Set();
 const option=(value,label=value)=>`<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`;
 let html=option('غير مصنف');
 parents.forEach(parent=>{
  const children=rows.filter(x=>x.parent_id===parent.id);
  if(children.length){html+=`<optgroup label="${esc(parent.name)}">${option(parent.name,'منتجات عامة داخل '+parent.name)}${children.map(child=>option(child.name,'↳ '+(splitShopSection(child.name).child||child.name))).join('')}</optgroup>`}
  else html+=option(parent.name);
  rendered.add(parent.name);children.forEach(x=>rendered.add(x.name));
 });
 unique.filter(x=>!rendered.has(x)&&x!=='غير مصنف').forEach(x=>html+=option(x,x));
 return html;
}
const SHOP_SECTION_TEMPLATES={
 'مطاعم':{'وجبات':['وجبات فردية','وجبات عائلية','وجبات أطفال'],'سندوتشات':['سندوتشات فراخ','سندوتشات لحوم','سندوتشات جبن'],'مشويات':['كباب وكفتة','مشويات مشكلة'],'فراخ':['فراخ مشوية','فراخ مقلية'],'بيتزا':['بيتزا شرقي','بيتزا إيطالي'],'برجر':['برجر لحم','برجر فراخ'],'أطباق جانبية':['بطاطس','أرز ومكرونة'],'سلطات ومقبلات':['سلطات','مقبلات'],'مشروبات':['مشروبات ساخنة','مشروبات باردة'],'حلويات':['حلويات']},
 'سوبر ماركت':{'بقالة ومواد غذائية':['أرز ومكرونة','زيوت وسمن','سكر ودقيق'],'ألبان وأجبان':['ألبان','جبن','زبادي'],'مخبوزات':['عيش','فينو وتوست'],'مشروبات وعصائر':['عصائر','مشروبات غازية','مياه'],'سناكس وشيبسي':['شيبسي','سناكس'],'بسكويت وحلويات':['بسكويت','شوكولاتة وحلوى'],'مجمدات':['خضار مجمد','منتجات مجمدة'],'لحوم ودواجن':['لحوم','دواجن'],'خضار وفاكهة':['خضار','فاكهة'],'منظفات':['منظفات منزلية','غسيل أطباق'],'ورقيات':['مناديل','ورقيات'],'عناية شخصية':['عناية بالبشرة','عناية بالشعر'],'مستلزمات أطفال':['حفاضات','أغذية أطفال']},
 'صيدليات':{'أدوية بوصفة طبية':['أدوية مزمنة','أدوية أخرى'],'أدوية بدون وصفة':['مسكنات','البرد والسعال'],'فيتامينات ومكملات':['فيتامينات','مكملات'],'العناية بالبشرة':['مرطبات','واقي شمس','غسول'],'العناية بالشعر':['شامبو','زيوت وعلاجات'],'العناية بالفم والأسنان':['معجون وفرشاة','غسول فم'],'مستلزمات طبية':['أجهزة قياس','مستلزمات إسعاف'],'الأم والطفل':['أمومة','طفل']},
 'حلويات':{'حلويات شرقية':['كنافة','بسبوسة','بقلاوة'],'حلويات غربية':['تشيز كيك','تارت','دونتس'],'تورت وجاتوه':['تورت','جاتوه'],'كيك':['كيك يومي','كب كيك'],'مخبوزات':['كرواسون','باتيه'],'شوكولاتة':['شوكولاتة سادة','شوكولاتة محشية'],'آيس كريم':['آيس كريم']},
 'كافيهات':{'قهوة ومشروبات ساخنة':['قهوة','إسبريسو','نسكافيه'],'شاي':['شاي','أعشاب'],'مشروبات باردة':['آيس كوفي','موهيتو'],'عصائر':['عصائر فريش','كوكتيل'],'حلويات':['حلويات'],'ساندوتشات':['ساندوتشات'],'فطار':['وجبات فطار']},
 'مخابز':{'عيش بلدي':['عيش بلدي'],'فينو':['فينو'],'شامي وسوري':['عيش شامي','عيش سوري'],'توست وسياحي':['توست','عيش سياحي'],'فطائر ومناقيش':['فطائر','مناقيش'],'كرواسون ومعجنات':['كرواسون','معجنات'],'باتيه':['باتيه'],'قرص وكعك':['قرص','كعك'],'بقسامط وقرشلة':['بقسامط','قرشلة'],'مخبوزات شرقية وغربية':['مخبوزات شرقية','مخبوزات غربية']},
 'أخرى':{'منتجات متنوعة':['منتجات متنوعة'],'عروض':['عروض'],'خدمات':['خدمات']}
};
async function ensureShopSections(shopId,isCurrent=null){if(shopId)await ensureShopProducts(shopId);

 const key=String(shopId||'');
 if(!key||!db)return[];
 const [sr,pr,shopResult]=await Promise.all([
  db.from('w_shop_categories').select('*').eq('shop_id',key).order('sort_order'),
  db.from('w_products').select('category').eq('shop_id',key),
  db.from('w_shops').select('category').eq('id',key).maybeSingle()
 ]);
 if(sr.error)return[];
 let rows=sr.data||[];
 const shopType=String(shopResult.data?.category||'').trim();
 const hasCustomSections=rows.some(x=>String(x.name||'')!=='غير مصنف');
 const template=SHOP_SECTION_TEMPLATES[shopType]||{};
 const desiredParents=new Set(['غير مصنف']),desiredChildren=[];
 Object.entries(template).forEach(([parent,children])=>{
  if(!hasCustomSections||rows.some(x=>!x.parent_id&&String(x.name)===parent)){
   desiredParents.add(parent);
   (children||[]).forEach(child=>desiredChildren.push({parent,child}));
  }
 });
 (pr.data||[]).forEach(product=>{
  const parts=splitShopSection(product.category||'غير مصنف');
  desiredParents.add(parts.parent||'غير مصنف');
  if(parts.child)desiredChildren.push({parent:parts.parent,child:parts.child});
 });
 const knownParents=new Set(rows.filter(x=>!x.parent_id).map(x=>String(x.name||'').toLocaleLowerCase('ar')));
 const missingParents=[...desiredParents].filter(name=>!knownParents.has(name.toLocaleLowerCase('ar')));
 if(missingParents.length){
  const {error}=await db.from('w_shop_categories').insert(missingParents.map((name,i)=>({shop_id:key,name,parent_id:null,sort_order:rows.length+i})));
  if(error)console.warn('Could not add default main sections:',error.message);
  else{const r=await db.from('w_shop_categories').select('*').eq('shop_id',key).order('sort_order');if(!r.error)rows=r.data||[];}
 }
 const parentIds=new Map(rows.filter(x=>!x.parent_id).map(x=>[String(x.name||'').toLocaleLowerCase('ar'),String(x.id)]));
 const existingChildren=new Set(rows.filter(x=>x.parent_id).map(x=>`${String(x.parent_id)}::${String(splitShopSection(x.name).child||x.name).toLocaleLowerCase('ar')}`));
 const missingChildren=[];
 for(const item of desiredChildren){
  const parentId=parentIds.get(String(item.parent).toLocaleLowerCase('ar'));
  if(!parentId)continue;
  const childKey=`${parentId}::${String(item.child).toLocaleLowerCase('ar')}`;
  if(existingChildren.has(childKey))continue;
  existingChildren.add(childKey);
  missingChildren.push({shop_id:key,name:shopSectionPath(item.parent,item.child),parent_id:parentId,sort_order:rows.length+missingChildren.length});
 }
 if(missingChildren.length){
  const {error}=await db.from('w_shop_categories').insert(missingChildren);
  if(error)console.warn('Could not add default child sections:',error.message);
  else{const r=await db.from('w_shop_categories').select('*').eq('shop_id',key).order('sort_order');if(!r.error)rows=r.data||[];}
 }
 // Replace only this shop's cached rows; string-normalized IDs avoid stale duplicates.
 if(!isCurrent||isCurrent())shopCategories=shopCategories.filter(x=>String(x.shop_id)!==key).concat(rows);
 return rows;
}
function renderSectionManager(containerId,shopId,merchantOnly=false,rowsOverride=null){
 const host=$(containerId);if(!host)return;
 const rows=shopCategories.filter(x=>String(x.shop_id)===String(shopId)).sort((a,b)=>a.sort_order-b.sort_order),productRows=rowsOverride||((window._allProducts||products).filter(p=>p.shop_id===shopId));
 const parents=rows.filter(r=>!r.parent_id&&r.name!=='غير مصنف');
 const rowHtml=(r,i,lastIndex)=>{const count=productRows.filter(p=>splitShopSection(p.category||'غير مصنف').parent===r.name).length;return `<div class="admin-row section-manager-row"><div class="meta"><b>${esc(r.name)}</b><small>${count} صنف · قسم</small></div><input type="text" maxlength="80" value="${esc(r.name)}" data-section-rename="${esc(r.id)}" aria-label="تعديل اسم ${esc(r.name)}"><button type="button" class="secondary" data-section-action="rename" data-section-id="${esc(r.id)}" data-shop-id="${esc(shopId)}">حفظ الاسم</button><label class="section-image-edit">صورة القسم<input type="file" accept="image/jpeg,image/png,image/webp" data-section-image-file="${esc(r.id)}"></label><button type="button" class="secondary" data-section-image-save="${esc(r.id)}" data-shop-id="${esc(shopId)}">رفع / تغيير الصورة</button><button type="button" class="danger" data-section-image-delete="${esc(r.id)}" data-shop-id="${esc(shopId)}" ${r.image_url?"":"disabled"}>حذف الصورة</button><button type="button" class="secondary" data-section-action="up" data-section-id="${esc(r.id)}" data-shop-id="${esc(shopId)}" ${i===0?'disabled':''}>↑</button><button type="button" class="secondary" data-section-action="down" data-section-id="${esc(r.id)}" data-shop-id="${esc(shopId)}" ${i===lastIndex?'disabled':''}>↓</button><button type="button" class="danger" data-section-action="delete" data-section-id="${esc(r.id)}" data-shop-id="${esc(shopId)}">حذف</button></div>`};
 const unclassified=rows.find(r=>r.name==='غير مصنف');
 const parentOptions=parents.map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('');
 host.innerHTML=`<div class="section-add-tools"><div class="two section-add-row"><input type="text" maxlength="80" data-section-new placeholder="اسم القسم الرئيسي الجديد"><button type="button" class="primary" data-section-action="add" data-shop-id="${esc(shopId)}">＋ إضافة قسم رئيسي</button></div><div class="section-add-child-row"><label>إضافة قسم فرعي داخل قسم رئيسي محدد<select data-section-parent><option value="">اختار القسم الرئيسي</option>${parentOptions}</select></label><div class="two"><input type="text" maxlength="80" data-section-child-new placeholder="اسم القسم الفرعي"><button type="button" class="secondary" data-section-action="add-child" data-shop-id="${esc(shopId)}">＋ إضافة قسم فرعي</button></div><p class="hint">القسم الفرعي هيتربط بالقسم الرئيسي اللي تختاره هنا فقط.</p></div></div>${parents.map((r,i)=>{const children=rows.filter(x=>String(x.parent_id)===String(r.id));return `${rowHtml(r,i,parents.length-1)}<div class="section-manager-child-list"><b>الأقسام الداخلية التابعة لـ ${esc(r.name)}:</b> ${children.length?children.map(x=>`<span class="section-manager-child-chip">${esc(splitShopSection(x.name).child||x.name)}</span>`).join(''):'<span class="hint">لا توجد أقسام داخلية</span>'}</div>`}).join('')}${unclassified?`<p class="hint">الأصناف غير المصنفة: ${productRows.filter(p=>(p.category||'غير مصنف')==='غير مصنف').length}</p>`:''}<p class="hint">الأقسام هنا خاصة بهذا المحل فقط، ولا تظهر في المخابز أو الصيدليات أو أي محل آخر.</p>`;
 host.dataset.shopId=shopId;host.dataset.merchantOnly=merchantOnly?'1':'0';
 host.querySelectorAll('[data-section-image-delete]').forEach(btn=>btn.onclick=async()=>{const id=btn.dataset.sectionImageDelete;if(!confirm('حذف صورة هذا القسم؟ سيظل القسم موجودًا بدون صورة.'))return;try{const {error}=await db.from('w_shop_categories').update({image_url:null}).eq('id',id).eq('shop_id',shopId);if(error)throw error;const row=shopCategories.find(x=>String(x.id)===String(id));if(row)row.image_url=null;toast('تم حذف صورة القسم.');if(String(window.currentShopId)===String(shopId))openShop(shopId);else renderSectionManager(containerId,shopId,merchantOnly,rowsOverride)}catch(e){toast('تعذر حذف الصورة: '+(e.message||''))}});
 host.querySelectorAll('[data-section-image-save]').forEach(btn=>btn.onclick=async()=>{const id=btn.dataset.sectionImageSave,file=host.querySelector(`[data-section-image-file="${CSS.escape(id)}"]`)?.files?.[0];if(!file)return toast('اختار صورة للقسم الأول.');if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>5*1024*1024)return toast('الصورة لازم تكون JPG أو PNG أو WebP وبحد أقصى 5 ميجابايت.');try{const image_url=await uploadImage(file,`shop-categories/${shopId}`);const {error}=await db.from('w_shop_categories').update({image_url}).eq('id',id).eq('shop_id',shopId);if(error)throw error;const row=shopCategories.find(x=>x.id===id);if(row)row.image_url=image_url;toast('تم حفظ صورة القسم.');if(window.currentShopId===shopId)openShop(shopId)}catch(e){toast('تعذر رفع صورة القسم: '+(e.message||''))}});
}

function renderBulkMoveControls(containerId,shopId){const host=$(containerId);
if(!host)return;
const rows=shopCategories.filter(x=>String(x.shop_id)===String(shopId)).sort((a,b)=>a.sort_order-b.sort_order);
host.innerHTML=`<div class="two"><select id="${containerId}Target">${menuCategoryOptions('غير مصنف',shopId)}</select><button type="button" class="secondary" data-bulk-move="${containerId}" data-shop-id="${esc(shopId)}">نقل الأصناف المحددة</button></div><p class="hint">حدد صنفًا واحدًا أو أكثر من القائمة ثم اختر القسم الرئيسي أو الفرعي المطلوب.</p>`}
async function moveSelectedProducts(containerId,shopId,merchantOnly=false){const listId=merchantOnly?'merchantProducts':'adminProducts';
const selected=[...document.querySelectorAll(`#${listId} [data-select-product]:checked`)];
if(!selected.length)return toast('حدد صنفًا واحدًا على الأقل.');
if(selected.some(x=>x.dataset.shopId!==shopId))return toast('حدد أصنافًا من نفس المتجر فقط.');
const category=$(containerId+'Target')?.value;
if(!category)return toast('اختار القسم المستهدف.');
const ids=selected.map(x=>x.value);
const {error}=await db.from('w_products').update({category}).eq('shop_id',shopId).in('id',ids);
if(error)return toast('تعذر نقل الأصناف: '+error.message);
toast(`تم نقل ${ids.length} صنف إلى «${category}».`);
if(merchantOnly)await loadMerchantPanel();
else await loadAdmin()}
async function manageShopSection(action,shopId,sectionId,merchantOnly=false){
 if(!shopId)return;const host=$(merchantOnly?'merchantMenuSections':'adminMenuSections');
 const {data:section}=sectionId?await db.from('w_shop_categories').select('*').eq('id',sectionId).eq('shop_id',shopId).maybeSingle():{data:null};
 const all=shopCategories.filter(x=>String(x.shop_id)===String(shopId)).sort((a,b)=>a.sort_order-b.sort_order);
 if((action==='up'||action==='down')&&section){
  const siblings=all.filter(r=>section.parent_id?r.parent_id===section.parent_id:(!r.parent_id&&r.name!=='غير مصنف')),idx=siblings.findIndex(r=>r.id===sectionId),other=siblings[idx+(action==='up'?-1:1)];if(!other)return;
  const {error:first}=await db.from('w_shop_categories').update({sort_order:other.sort_order}).eq('id',sectionId).eq('shop_id',shopId);if(first)return toast('تعذر تغيير ترتيب القسم: '+first.message);
  const {error:second}=await db.from('w_shop_categories').update({sort_order:section.sort_order}).eq('id',other.id).eq('shop_id',shopId);if(second)return toast('تعذر استكمال ترتيب الأقسام: '+second.message);
 }else if(action==='add'||action==='add-child'){
  const isChild=action==='add-child',parentId=host?.querySelector('[data-section-parent]')?.value||'';
  const raw=isChild?host?.querySelector('[data-section-child-new]')?.value:host?.querySelector('[data-section-new]')?.value,clean=String(raw||'').trim().replaceAll(SECTION_PATH_SEP,' ').slice(0,80);
  if(!clean)return toast(isChild?'اكتب اسم القسم الفرعي.':'اكتب اسم القسم الرئيسي.');
  let parent=null;
  if(isChild){
   if(!parentId)return toast('اختار القسم الرئيسي اللي هتضيف جواه القسم الفرعي.');
   const {data:parentRow,error:parentError}=await db.from('w_shop_categories').select('id,name,parent_id,shop_id').eq('id',parentId).eq('shop_id',shopId).is('parent_id',null).maybeSingle();
   if(parentError)return toast('تعذر التحقق من القسم الرئيسي: '+parentError.message);
   if(!parentRow)return toast('القسم الرئيسي المحدد غير صحيح أو لا يتبع هذا المحل.');
   parent=parentRow;
  }
  const name=isChild?shopSectionPath(parent.name,clean):clean;
  const duplicateQuery=db.from('w_shop_categories').select('id').eq('shop_id',shopId).eq('name',name).limit(1);
  const {data:duplicates,error:duplicateError}=await duplicateQuery;
  if(duplicateError)return toast('تعذر التحقق من تكرار القسم: '+duplicateError.message);
  if((duplicates||[]).length)return toast('القسم موجود بالفعل داخل هذا المحل.');
  const max=Math.max(-1,...all.map(x=>Number(x.sort_order)||0));
  const payload={shop_id:shopId,name,parent_id:isChild?parent.id:null,sort_order:max+1};
  const {data:inserted,error}=await db.from('w_shop_categories').insert(payload).select('id,name,parent_id,shop_id').single();
  if(error)return toast('تعذر إضافة القسم: '+error.message);
  if(isChild&&(String(inserted?.parent_id)!==String(parent.id)||String(inserted?.shop_id)!==String(shopId)))return toast('تم الحفظ لكن تعذر تأكيد ارتباط القسم الرئيسي؛ راجع بيانات القسم قبل استخدامه.');
 }else if(action==='rename'&&section){
  if(section.name==='غير مصنف')return toast('قسم «غير مصنف» ثابت ولا يمكن تغيير اسمه.');
  const oldLabel=section.parent_id?(splitShopSection(section.name).child||section.name):section.name,raw=host?.querySelector(`[data-section-rename="${CSS.escape(sectionId)}"]`)?.value||'',clean=raw.trim().replaceAll(SECTION_PATH_SEP,' ').slice(0,80);if(!clean)return toast('اسم القسم مطلوب.');if(clean===oldLabel)return toast('الاسم لم يتغير.');
  if(all.some(r=>r.id!==sectionId&&r.parent_id===section.parent_id&&((splitShopSection(r.name).child||r.name).toLowerCase()===clean.toLowerCase())))return toast('يوجد قسم آخر بنفس الاسم داخل نفس المستوى.');
  const oldName=section.name,newName=section.parent_id?shopSectionPath(all.find(x=>x.id===section.parent_id)?.name||'',clean):clean;
  if(section.parent_id){const {error}=await db.from('w_products').update({category:newName}).eq('shop_id',shopId).eq('category',oldName);if(error)return toast('تعذر تحديث المنتجات: '+error.message);const {error:up}=await db.from('w_shop_categories').update({name:newName}).eq('id',sectionId).eq('shop_id',shopId);if(up)return toast('تعذر تعديل القسم: '+up.message)}
  else{
   const children=all.filter(r=>r.parent_id===section.id),changes=[{from:oldName,to:newName},...children.map(r=>({from:r.name,to:shopSectionPath(newName,splitShopSection(r.name).child||r.name)}))];
   for(const change of changes){const {error}=await db.from('w_products').update({category:change.to}).eq('shop_id',shopId).eq('category',change.from);if(error)return toast('تعذر تحديث المنتجات: '+error.message)}
   const {error:up}=await db.from('w_shop_categories').update({name:newName}).eq('id',sectionId).eq('shop_id',shopId);if(up)return toast('تعذر تعديل القسم الرئيسي: '+up.message);
   for(const child of children){const next=shopSectionPath(newName,splitShopSection(child.name).child||child.name);const {error}=await db.from('w_shop_categories').update({name:next}).eq('id',child.id).eq('shop_id',shopId);if(error)return toast('تعذر تحديث قسم فرعي: '+error.message)}
  }
 }else if(action==='delete'&&section){
  if(section.name==='غير مصنف')return toast('لا يمكن حذف قسم غير مصنف.');const isParent=!section.parent_id,parent=section.parent_id?all.find(r=>r.id===section.parent_id):null,children=isParent?all.filter(r=>r.parent_id===section.id):[];
  if(!confirm(isParent?`حذف القسم الرئيسي «${section.name}» وكل أقسامه الفرعية ونقل منتجاتهم إلى «غير مصنف»؟`:`حذف القسم الفرعي «${splitShopSection(section.name).child||section.name}» ونقل منتجاته إلى «${parent?.name||'غير مصنف'}»؟`))return;
  const targetNames=isParent?[section.name,...children.map(x=>x.name)]:[section.name],destination=isParent?'غير مصنف':(parent?.name||'غير مصنف');
  for(const name of targetNames){const {error}=await db.from('w_products').update({category:destination}).eq('shop_id',shopId).eq('category',name);if(error)return toast('تعذر نقل الأصناف: '+error.message)}
  if(isParent){const {error}=await db.from('w_shop_categories').delete().eq('id',section.id).eq('shop_id',shopId);if(error)return toast('تعذر حذف القسم: '+error.message)}
  else {const {error}=await db.from('w_shop_categories').delete().eq('id',section.id).eq('shop_id',shopId);if(error)return toast('تعذر حذف القسم الفرعي: '+error.message)}
 }
 const scopedSections=await db.from('w_shop_categories').select('*').eq('shop_id',shopId).order('sort_order');if(!scopedSections.error)shopCategories=shopCategories.filter(x=>x.shop_id!==shopId).concat(scopedSections.data||[]);
 await refresh();if(merchantOnly)await loadMerchantPanel();else await loadAdmin();toast(action==='add-child'?'تم إضافة القسم الفرعي.':action==='add'?'تم إضافة القسم الرئيسي.':action==='rename'?'تم تعديل القسم ونقل أصنافه.':action==='delete'?'تم حذف القسم ونقل أصنافه.':'تم تغيير ترتيب القسم.');
}
function customPointMapLink(point,address,label){let lat=null,lng=null;try{const c=point?.coordinates||point?.geometry?.coordinates;if(Array.isArray(c)&&c.length>=2){lng=Number(c[0]);lat=Number(c[1])}}catch(_){}const url=Number.isFinite(lat)&&Number.isFinite(lng)?`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`:address?`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`:'';return url?`<a class="secondary full custom-task-map-link" href="${esc(url)}" target="_blank" rel="noopener">🗺️ ${label}</a>`:''}
let customPlacePickupPoint=null,customDeliveryPoint=null;let customServiceType='custom_place';
let customPickerMap=null,customPickerTarget='pickup',customPickerCallback=null,customPickerPoint=null,customCourierManualPoint=null;
function setCustomServiceType(type){customServiceType=['custom_place','parcel','errand'].includes(type)?type:'custom_place';if($('customRequestType'))$('customRequestType').value=customServiceType;const parcel=customServiceType==='parcel',errand=customServiceType==='errand',shop=customServiceType==='custom_place';const titles={custom_place:'اطلب من أي مكان',parcel:'توصيل طرد',errand:'مشوار'};if($('customServiceTitle'))$('customServiceTitle').textContent=titles[customServiceType];if($('customServiceIntro'))$('customServiceIntro').textContent=shop?'اكتب اسم المطعم أو المحل، وحدد الأصناف والكميات، واختار موقع الاستلام والتسليم من الخريطة.':parcel?'حدد عنوان استلام الطرد ومكان تسليمه، واختار حجم الطرد واكتب محتوياته. الإدارة هتراجع الرسوم قبل التأكيد.':'حدد نقطة بداية المشوار ونهايته، واكتب المطلوب من المندوب وأي تعليمات خاصة.';if($('customPlaceNameLabel'))$('customPlaceNameLabel').hidden=!shop;if($('customPlaceName'))$('customPlaceName').placeholder='اسم المطعم أو المحل';if($('customPickupAddressLabel'))$('customPickupAddressLabel').querySelector('input').placeholder=shop?'عنوان المطعم أو المحل':'عنوان نقطة '+(parcel?'استلام الطرد':'بداية المشوار');if($('customDeliveryAddressLabel'))$('customDeliveryAddressLabel').querySelector('input').placeholder=parcel?'عنوان تسليم الطرد':errand?'عنوان نهاية المشوار':'عنوان توصيل الطلب';if($('customPickupAddressLabel'))$('customPickupAddressLabel').firstChild.textContent=shop?'عنوان المطعم / المحل':parcel?'عنوان استلام الطرد':'عنوان بداية المشوار';if($('customDeliveryAddressLabel'))$('customDeliveryAddressLabel').firstChild.textContent=errand?'نهاية المشوار':parcel?'عنوان تسليم الطرد':'عنوان التسليم';if($('parcelSizeWrap'))$('parcelSizeWrap').hidden=!parcel;if($('customRequestStops')?.closest('label'))$('customRequestStops').closest('label').hidden=!errand;if($('customExtraStationsWrap'))$('customExtraStationsWrap').hidden=!shop;if($('customDetailsLabel'))$('customDetailsLabel').querySelector('textarea').placeholder=parcel?'اكتب محتويات الطرد، وهل فيه حاجة قابلة للكسر أو تعليمات خاصة':errand?'اكتب تفاصيل المشوار والمطلوب من المندوب خطوة بخطوة':'اكتب الأصناف والكميات والماركات أو المواصفات المطلوبة';if($('guestServiceDetails'))$('guestServiceDetails').hidden=!user?.is_anonymous;document.querySelectorAll('[data-custom-service]').forEach(b=>b.classList.toggle('active',b.dataset.customService===customServiceType));if($('customRequestType'))$('customRequestType').value=customServiceType}
function openEnjazLocationPicker(target,callback){customPickerTarget=target;customPickerCallback=callback||null;customPickerPoint=target==='pickup'?customPlacePickupPoint:target==='delivery'?customDeliveryPoint:target==='checkout'?selectedPoint:customCourierManualPoint;const modal=$('enjazLocationPicker');if(!modal)return;modal.hidden=false;$('enjazLocationPickerTitle').textContent=target==='pickup'?'حدد موقع الاستلام':target==='delivery'?'حدد موقع التسليم':target==='checkout'?'حدد موقع التوصيل':'حدد موقع المندوب';$('enjazLocationSearch').value='';const start=customPickerPoint||{lat:30.9706,lng:31.1669};(async()=>{try{await enjazLoadGoogleMaps();if(!customPickerMap){customPickerMap=new google.maps.Map($('enjazLocationMap'),{center:start,zoom:15,mapTypeId:'roadmap',mapTypeControl:true,streetViewControl:true,fullscreenControl:true,gestureHandling:'greedy'});customPickerMap.addListener('center_changed',()=>{const c=enjazGoogleLatLng(customPickerMap.getCenter());customPickerPoint=c;$('enjazLocationPickerHint').textContent=`الموقع المحدد: ${c.lat.toFixed(5)}, ${c.lng.toFixed(5)} — حرّك الخريطة لضبط الدبوس.`});customPickerMap.addListener('click',e=>{if(e?.latLng)customPickerMap.panTo(e.latLng)})}else{google.maps.event.trigger(customPickerMap,'resize');customPickerMap.setCenter(start);customPickerMap.setZoom(16)}setTimeout(()=>google.maps.event.trigger(customPickerMap,'resize'),180);customPickerPoint={lat:start.lat,lng:start.lng};$('enjazLocationPickerHint').textContent='حرّك الخريطة أو اضغط على المكان المطلوب لتحديد الموقع.'}catch(e){console.error('Google Maps picker failed:',e);toast(e.message||'تعذر تحميل Google Maps.')}})()}
function closeEnjazLocationPicker(){if($('enjazLocationPicker'))$('enjazLocationPicker').hidden=true}
function openCheckoutLocationPicker(options={}){const callback=(point,address)=>{selectedPoint={lat:Number(point.lat),lng:Number(point.lng)};updateSelectedZone();saveEnjazSessionState();if(address&&$('address'))$('address').value=address;if($('checkoutMapStatus'))$('checkoutMapStatus').textContent=`تم تأكيد الموقع: ${selectedPoint.lat.toFixed(6)}, ${selectedPoint.lng.toFixed(6)}.`;toast('تم تأكيد موقع التوصيل.');};openEnjazLocationPicker('checkout',callback);if(options.gps)setTimeout(()=>useEnjazPickerGps(),250);if(options.query){$('enjazLocationSearch').value=options.query;setTimeout(()=>searchEnjazPickerLocation(),250)}}
async function searchEnjazPickerLocation(){const q=$('enjazLocationSearch')?.value.trim();if(!q)return;const b=$('enjazLocationSearchButton');if(b)b.disabled=true;try{await enjazLoadGoogleMaps();const result=await enjazGoogleGeocode(q);const point=enjazGoogleLatLng(result.geometry.location);customPickerPoint=point;customPickerMap?.setCenter(point);customPickerMap?.setZoom(17);$('enjazLocationPickerHint').textContent=result.formatted_address||'تم العثور على المكان، راجع الخريطة قبل التأكيد.'}catch(e){toast(e.message||'تعذر البحث عن المكان.')}finally{if(b)b.disabled=false}}
function useEnjazPickerGps(){if(!navigator.geolocation)return toast('المتصفح لا يدعم تحديد الموقع.');const b=$('enjazLocationUseGps');if(b)b.disabled=true;navigator.geolocation.getCurrentPosition(pos=>{customPickerPoint={lat:pos.coords.latitude,lng:pos.coords.longitude};if(customPickerMap?.setCenter){customPickerMap.setCenter(customPickerPoint);customPickerMap.setZoom(17)}else customPickerMap?.setView?.([customPickerPoint.lat,customPickerPoint.lng],17);$('enjazLocationPickerHint').textContent='تم تحديد موقعك الحالي. حرّك الخريطة لو محتاج تضبطه.';if(b)b.disabled=false},()=>{if(b)b.disabled=false;toast('تعذر تحديد موقعك. اسمح بإذن الموقع وحاول تاني.')},{enableHighAccuracy:true,timeout:15000,maximumAge:10000})}
async function reverseEnjazPickerAddress(point){try{await enjazLoadGoogleMaps();return await enjazGoogleReverseGeocode(point)}catch(_){return ''}}
async function confirmEnjazPickerLocation(){if(customPickerMap?.getCenter){customPickerPoint=enjazGoogleLatLng(customPickerMap.getCenter())}if(!customPickerPoint)return toast('حدد المكان على الخريطة الأول.');const point={lat:Number(customPickerPoint.lat),lng:Number(customPickerPoint.lng)};const address=await reverseEnjazPickerAddress(point);if(customPickerTarget==='pickup'){customPlacePickupPoint=point;if(address&&$('customPlaceAddress'))$('customPlaceAddress').value=address.slice(0,300);$('customPlacePickupLocationStatus').textContent='تم تحديد موقع الاستلام على الخريطة.'}else if(customPickerTarget==='delivery'){customDeliveryPoint=point;if(address&&$('customDeliveryAddress'))$('customDeliveryAddress').value=address.slice(0,300);$('customDeliveryLocationStatus').textContent='تم تحديد موقع التسليم على الخريطة.'}else if(customPickerCallback){customPickerCallback(point,address)}else if(user&&profile?.role==='courier'){const location={type:'Point',coordinates:[point.lng,point.lat]};const {error}=await db.from('w_courier_presence').upsert({user_id:user.id,location,last_seen_at:new Date().toISOString(),updated_at:new Date().toISOString()},{onConflict:'user_id'});if(error)return toast('تعذر حفظ موقع المندوب: '+error.message);customCourierManualPoint=point;toast('تم حفظ موقعك على الخريطة.')}closeEnjazLocationPicker()}
// The picker HTML is appended after app.js in index.html, so bind these controls by delegation.
if(!window.__enjazPickerControlsBound){window.__enjazPickerControlsBound=true;document.addEventListener('click',event=>{const el=event.target?.closest?.('#enjazLocationPickerClose,#enjazLocationConfirm,#enjazLocationUseGps,#enjazLocationSearchButton');if(!el)return;event.preventDefault();event.stopPropagation();if(el.id==='enjazLocationPickerClose')closeEnjazLocationPicker();else if(el.id==='enjazLocationConfirm')confirmEnjazPickerLocation();else if(el.id==='enjazLocationUseGps')useEnjazPickerGps();else if(el.id==='enjazLocationSearchButton')searchEnjazPickerLocation()},true);document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('enjazLocationPicker')?.hidden)closeEnjazLocationPicker()})}


let active="الكل",shops=[],products=[],productVariants=[],shopCategories=[],productOptionGroups=[],productOptions=[],shopOffers=[],cart=[],zones=[],zoneRoutePrices=[],favoriteProductIds=new Set(),drawnGeo=null,paymentSettings=null,customerMap,adminMap,customerMarker,customerZonesLayer,adminZonesLayer,drawnLayer,googlePlacesWidget=null,customerMapEngine="",adminMapEngine="",customerMapMarkerElement=null;
const $=id=>document.getElementById(id);
const ready=!!(window.supabase&&window.ENJAZ_SUPABASE_URL&&window.ENJAZ_SUPABASE_KEY);
const db=ready?window.supabase.createClient(window.ENJAZ_SUPABASE_URL,window.ENJAZ_SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'pkce'},global:{fetch:(url,o={})=>(o.method||'GET')!=='GET'||o.signal||!AbortSignal.timeout?fetch(url,o):fetch(url,{...o,signal:AbortSignal.timeout(15000)})}}):null;
let user=null,profile=null,deliveryFee=0,selectedPoint=null,selectedZoneId=null,merchantShop=null,customizingProduct=null,themeMode=localStorage.getItem('enjaz_theme')||'system',savedCustomerAddresses=[],pendingCustomRequestOrderId=null;
let homeCategoryChannel=null;
let notificationChannel=null,notificationPoll=null,notificationRows=[],orderUpdatesChannel=null,courierTrackChannel=null,loyaltySettings={points_per_egp:0,point_value_egp:0.01,min_redeem_points:100,earn_mode:'subtotal_amount',fixed_order_points:0,configured:false,balanceLoaded:false},loyaltyBalance=0,walletBalance=0,availableOffers=[],couponPreview=null,editingCouponId=null;
// Session continuity: preserve the active page for an in-place background/foreground return
// and for an explicit refresh, but start at Home on a fresh app launch.
window.enjazAuthReady=false;
const enjazNavigationEntry=performance.getEntriesByType?.('navigation')?.[0];
const enjazIsExplicitReload=enjazNavigationEntry?.type==='reload';
window.enjazAllowSessionResume=enjazIsExplicitReload||!/[?&]notification_/.test(location.search);
if(!enjazIsExplicitReload){try{sessionStorage.removeItem('enjaz_page_history_v1')}catch(_){}}
window.enjazPageHistory=(()=>{try{const v=JSON.parse(sessionStorage.getItem('enjaz_page_history_v1')||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string'&&$(x)).slice(-30):[]}catch(_){return []}})();
function enjazRememberPageTransition(previous,next,options={}){if(options.restore||options.fromBack||!previous||!next||previous===next)return;try{const stack=window.enjazPageHistory||(window.enjazPageHistory=[]);stack.push(previous);if(stack.length>30)stack.splice(0,stack.length-30);sessionStorage.setItem('enjaz_page_history_v1',JSON.stringify(stack))}catch(e){console.warn('Page history save skipped',e)}}
function enjazSwipeBack(){if(history.state?.depth>0){history.back();return true}const stack=window.enjazPageHistory||[];let previous=null;while(stack.length&&!previous){const candidate=stack.pop();if(candidate!==document.querySelector('.page.active')?.id&&$(candidate))previous=candidate}try{sessionStorage.setItem('enjaz_page_history_v1',JSON.stringify(stack))}catch(_){}if(previous){if(previous==='shopPage'&&window.currentShopId&&typeof openShop==='function')openShop(window.currentShopId);else showPage(previous,{fromBack:true});return true}const current=document.querySelector('.page.active')?.id;if(current==='shopPage'){showPage(window.shopReturnPage||'homePage',{fromBack:true});return true}if(current&&current!=='homePage'){showPage('homePage',{fromBack:true});return true}return false}

function cartStorageKey(){return `enjaz_cart_v54:${user?.id||'guest'}`}
function persistCart(){try{const safe=cart.filter(x=>x&&x.id&&Number.isInteger(Number(x.qty))&&Number(x.qty)>0&&Number.isFinite(Number(x.price))&&Number(x.price)>=0).map(x=>({id:String(x.id),name:String(x.name||''),price:Number(x.price),qty:Math.min(50,Number(x.qty)),shop_id:String(x.shop_id||''),shop_name:String(x.shop_name||''),customer_note:String(x.customer_note||'').slice(0,300),variant_id:x.variant_id||null,variant_name:x.variant_name||null,base_price:Number(x.base_price??x.price),selected_options:Array.isArray(x.selected_options)?x.selected_options:[],cart_key:x.cart_key||`${x.id}:${x.variant_id||'base'}`,is_marketplace:!!x.is_marketplace,marketplace_product_id:x.marketplace_product_id||null,marketplace_category:x.marketplace_category||null,marketplace_section_name:x.marketplace_section_name||null,marketplace_shop_id:x.marketplace_shop_id||null,marketplace_shop_name:x.marketplace_shop_name||null,marketplace_size_name:x.marketplace_size_name||null,marketplace_price_unset:!!x.marketplace_price_unset}));
localStorage.setItem(cartStorageKey(),JSON.stringify({version:1,updated_at:Date.now(),items:safe}))}catch(e){console.warn('Persistent cart save skipped',e)}}
function restorePersistentCart(){try{const key=cartStorageKey(),raw=localStorage.getItem(key);
if(raw){const v=JSON.parse(raw);
if(v?.version===1&&Array.isArray(v.items))cart=v.items.filter(x=>x&&x.id&&Number.isInteger(Number(x.qty))&&Number(x.qty)>0&&Number.isFinite(Number(x.price))&&Number(x.price)>=0).map(x=>({...x,qty:Math.min(50,Number(x.qty)),price:Number(x.price),base_price:Number(x.base_price??x.price),selected_options:Array.isArray(x.selected_options)?x.selected_options:[],cart_key:x.cart_key||`${x.id}:${x.variant_id||'base'}`}));
}else if(user){const guest=localStorage.getItem('enjaz_cart_v54:guest');
if(guest){const v=JSON.parse(guest);
if(v?.version===1&&Array.isArray(v.items)){cart=v.items;
localStorage.setItem(key,JSON.stringify(v));
localStorage.removeItem('enjaz_cart_v54:guest')}}else persistCart()}else persistCart()}catch(e){console.warn('Persistent cart restore skipped',e)}}
function isEnjazRestorablePage(page){return typeof page==='string'&&page!=='accountPasswordPage'&&$(page)}
function saveEnjazSessionState(scrollOverride){if(!window.enjazAuthReady)return;try{const activePage=document.querySelector('.page.active')?.id||'homePage';const page=isEnjazRestorablePage(activePage)?activePage:'homePage';
const savedScroll=Number.isFinite(Number(scrollOverride))?Math.max(0,Number(scrollOverride)):Math.max(0,window.scrollY||0);
const checkoutFields=['savedAddressSelect','saveAddressLabel','checkoutZoneSelect','checkoutScheduleType','checkoutScheduleDate','checkoutScheduleSlot','checkoutOffer','checkoutCouponCode','redeemPoints','payment'];const checkout={};checkoutFields.forEach(id=>{const el=$(id);if(el)checkout[id]=el.value});checkout.redeemLoyalty=!!$('redeemLoyalty')?.checked;
const state={version:5,userId:user?.id||null,page,scrollY:savedScroll,shopId:window.currentShopId||null,shopReturnPage:window.shopReturnPage||'homePage',menuCategory:window.currentMenuCategory||'__all__',activeCategory:active,adminTab:document.querySelector('[data-tab].active')?.dataset.tab||'shopsTab',address:$('address')?.value||'',transferReference:$('transferReference')?.value||'',point:selectedPoint?{lat:Number(selectedPoint.lat),lng:Number(selectedPoint.lng)}:null,zoneId:selectedZoneId||null,checkout,updatedAt:Date.now()};
// Page state is intentionally tab/session-scoped. Persistent localStorage caused a fully
// closed app to reopen on an old screen instead of Home.
sessionStorage.setItem('enjaz_v45_state',JSON.stringify(state));
localStorage.setItem('enjaz_last_state',JSON.stringify(state));
persistCart()}catch(e){console.warn('Session state save skipped',e)}}
function restoreEnjazSessionState(){try{
 if(!window.enjazAllowSessionResume){sessionStorage.removeItem('enjaz_v45_state');sessionStorage.removeItem('enjaz_v45_last_non_home');window.enjazRestorePage='homePage';window.enjazRestoreScroll=0;window.enjazRestoreMenuCategory='';return}
 let primary=sessionStorage.getItem('enjaz_v45_state')||sessionStorage.getItem('enjaz_v44_state');
 if(!primary){const saved=localStorage.getItem('enjaz_last_state');if(saved&&Date.now()-Number(JSON.parse(saved).updatedAt||0)<24*60*60*1000)primary=saved}if(!primary){window.enjazRestorePage='homePage';return}
 const v=JSON.parse(primary);if(!v||!isEnjazRestorablePage(v.page)||(v.updatedAt&&Date.now()-Number(v.updatedAt)>30*24*60*60*1000)){window.enjazRestorePage='homePage';return}
 if($('address'))$('address').value=String(v.address||'');if($('transferReference'))$('transferReference').value=String(v.transferReference||'');
 if(v.point&&Number.isFinite(Number(v.point.lat))&&Number.isFinite(Number(v.point.lng)))selectedPoint={lat:Number(v.point.lat),lng:Number(v.point.lng)};if(v.zoneId)selectedZoneId=String(v.zoneId);if(v.checkout&&typeof v.checkout==='object')window.enjazPendingCheckoutState=v.checkout;
 if(typeof v.activeCategory==='string')active=v.activeCategory;if(v.shopId)window.currentShopId=v.shopId;if(v.shopReturnPage)window.shopReturnPage=v.shopReturnPage;
 window.enjazRestoreMenuCategory=String(v.menuCategory||'');window.enjazRestoreUserId=v.userId||null;
 const hashPage=decodeURIComponent(String(location.hash||'').replace(/^#/,''));
 window.enjazRestorePage=isEnjazRestorablePage(v.page)?(v.page==='menuCategoryPage'?'shopPage':v.page):(isEnjazRestorablePage(hashPage)?hashPage:'homePage');
 window.enjazRestoreScroll=Number.isFinite(Number(v.scrollY))?Math.max(0,Number(v.scrollY)):0;
 window.enjazRestoreAdminTab=typeof v.adminTab==='string'&&$(v.adminTab)?v.adminTab:'shopsTab'
 }catch(e){console.warn('Session state restore skipped',e);window.enjazRestorePage='homePage'}}
async function restoreEnjazCheckoutFields(){const v=window.enjazPendingCheckoutState;if(!v||!$('checkoutPage'))return;try{['savedAddressSelect','saveAddressLabel','checkoutZoneSelect','checkoutScheduleType','checkoutScheduleDate','checkoutOffer','checkoutCouponCode','redeemPoints','payment'].forEach(id=>{const el=$(id);if(el&&v[id]!=null)el.value=String(v[id])});if($('redeemLoyalty'))$('redeemLoyalty').checked=!!v.redeemLoyalty;if($('redeemPoints'))$('redeemPoints').disabled=!v.redeemLoyalty;if(v.zoneId&&zones.some(z=>String(z.id)===String(v.zoneId))){selectedZoneId=String(v.zoneId);if($('checkoutZoneSelect'))$('checkoutZoneSelect').value=selectedZoneId;if(selectedPoint)updateSelectedZone();else selectCheckoutZone(selectedZoneId)}if($('payment'))$('payment').dispatchEvent(new Event('change',{bubbles:true}));if($('checkoutScheduleType')){$('checkoutScheduleType').value=v.checkoutScheduleType==='scheduled'?'scheduled':'immediate';updateCheckoutScheduleUI()}if(v.checkoutScheduleDate&&$('checkoutScheduleDate'))$('checkoutScheduleDate').value=String(v.checkoutScheduleDate);if($('checkoutScheduleType')?.value==='scheduled'&&$('checkoutScheduleDate')?.value){await loadAvailableScheduleSlots();if(v.checkoutScheduleSlot&&$('checkoutScheduleSlot')?.querySelector(`option[value="${CSS.escape(String(v.checkoutScheduleSlot))}"]`))$('checkoutScheduleSlot').value=String(v.checkoutScheduleSlot)}if(v.checkoutCouponCode&&$('couponStatus'))$('couponStatus').textContent='تم استرجاع كود الخصم. اضغط «تطبيق الكوبون» للتحقق من صلاحيته مرة أخرى.';renderCart()}catch(e){console.warn('Checkout restore skipped',e)}finally{window.enjazPendingCheckoutState=null}}
const STATUS={pending:'جديد',accepted:'تم قبول الطلب',preparing:'قيد التجهيز',ready_for_pickup:'جاهز للاستلام من المطعم',picked_up:'استلم المندوب الطلب من المطعم',out_for_delivery:'الطلب في الطريق للعميل',delivered:'تم التسليم',cancelled:'ملغي'};
function toast(s){const el=$('toast');
if(!el)return;
clearTimeout(toast._t);
el.textContent=String(s??'');
el.style.display='block';
el.classList.add('toast-visible');
el.setAttribute('role','alert');
el.setAttribute('aria-live','assertive');
toast._t=setTimeout(()=>{el.style.display='none';
el.classList.remove('toast-visible')},6500)}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function money(n){return `${Number(n||0).toFixed(2)} ج.م`}
function normalizeEgyptPhone(v){let x=String(v||'').replace(/[\s()-]/g,'');
if(x.startsWith('+20'))x=x.slice(3);
else if(x.startsWith('0020'))x=x.slice(4);
else if(x.startsWith('20')&&x.length===12)x=x.slice(2);
if(x.startsWith('0'))x=x.slice(1);
return /^1[0125][0-9]{8}$/.test(x)?'+20'+x:null}
function applyTheme(){const dark=themeMode==='dark'||(themeMode==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);
document.documentElement.dataset.theme=dark?'dark':'light';
const b=$('themeToggle');
if(b){b.innerHTML=dark?'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.1A8.5 8.5 0 0 1 8.9 3.8 8.7 8.7 0 1 0 20.2 15.1Z"/></svg>';b.setAttribute('aria-label',dark?'تفعيل الوضع الفاتح':'تفعيل الوضع الليلي');}
localStorage.setItem('enjaz_theme',themeMode)}
function cycleTheme(){themeMode=themeMode==='system'?'light':themeMode==='light'?'dark':'system';
applyTheme();
toast('تم تحديث المظهر')}
function enjazSyncHistory(previous,id,options){try{const url=location.pathname+location.search+'#'+encodeURIComponent(id),depth=history.state?.depth||0,state={enjaz:id,shopId:window.currentShopId||null,depth};
 if(window.enjazPopping)return;
 if(options.restore){if(!depth&&id!=='homePage'){history.replaceState({enjaz:'homePage',depth:0},'',location.pathname+location.search+'#homePage');history.pushState({...state,depth:1},'',url)}else history.replaceState(state,'',url);return}
 if(previous&&previous!==id)history.pushState({...state,depth:depth+1},'',url);else history.replaceState(state,'',url)}catch(_){}}
window.addEventListener('popstate',e=>{if(!user)return;const id=e.state?.enjaz||'homePage';if(!$(id))return;window.enjazPopping=true;try{if(id==='shopPage'&&(e.state?.shopId||window.currentShopId))openShop(e.state?.shopId||window.currentShopId);else showPage(id,{fromBack:true})}finally{window.enjazPopping=false}});
function showPage(id,options={}){const previousPage=document.querySelector('.page.active')?.id||'';enjazRememberPageTransition(previousPage,id,options);if(id!=='ordersPage')stopCourierTracking();
if(id==='walletTopupPage')loadMyTopups();
if(id==='customPlacePage'){setCustomServiceType(window.pendingEnjazServiceType||'custom_place');window.pendingEnjazServiceType=null;loadMyCustomPlaces();}
if(id==='savedAddressesPage')loadSavedCustomerAddresses();
if(id==='checkoutPage'&&user){loadSavedCustomerAddresses();
loadOrderScheduleSettings()};
const incoming=$(id);document.querySelectorAll('.page').forEach(page=>{const active=page===incoming||page.id===id;page.hidden=!active;page.classList.toggle('active',active);page.style.display=active?'':'none'});
document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===id));
$('appHeader').hidden=id!=='homePage';
if($('adminPanel'))$('adminPanel').hidden=profile?.role!=='admin'||id!=='homePage';
if(id==='checkoutPage'){renderCheckoutZoneOptions();}enjazSyncHistory(previousPage,id,options);window.scrollTo({top:0,left:0,behavior:'auto'});document.documentElement.scrollTop=0;document.body.scrollTop=0;
if(!options.restore)saveEnjazSessionState(0)}
async function uploadImage(file,folder){if(!file)return null;
if(!file.type.startsWith('image/'))throw new Error('الملف المختار ليس صورة. اختار JPG أو PNG أو WebP.');
if(file.size>5*1024*1024)throw new Error('حجم الصورة أكبر من 5 ميجابايت. اختار صورة أصغر.');
if(!db)throw new Error('الاتصال بقاعدة البيانات غير جاهز.');
const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
const path=`${folder}/${crypto.randomUUID()}.${ext}`;
const {data,error}=await db.storage.from('enjaz-media').upload(path,file,{upsert:false,contentType:file.type,cacheControl:'31536000'});
if(error){console.error('Supabase Storage upload failed:',error);
if(error.message?.toLowerCase().includes('bucket'))throw new Error('مخزن الصور enjaz-media غير موجود. شغّل ملف FIX_STORAGE_POLICIES.sql المرفق.');
if(error.message?.toLowerCase().includes('row-level security')||error.statusCode==='403')throw new Error('صلاحية رفع الصور مرفوضة. شغّل ملف FIX_STORAGE_POLICIES.sql بحساب مدير المشروع.');
throw new Error('فشل رفع الصورة: '+error.message)}const url=db.storage.from('enjaz-media').getPublicUrl(data.path).data.publicUrl;
if(!url)throw new Error('تم رفع الصورة لكن تعذر إنشاء رابط عرضها.');
return url}
async function uploadProductImage(file){if(!file)return null;if(!/^image\/(jpeg|png|webp)$/.test(file.type))throw new Error('صورة المنتج لازم تكون JPG أو PNG أو WebP.');try{if(typeof createImageBitmap==='function'){const bitmap=await createImageBitmap(file);const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)throw new Error('تعذر تجهيز الصورة.');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.82));if(blob&&blob.size>0&&blob.size<file.size){const optimized=new File([blob],(file.name.replace(/\.[^.]+$/,'')||'product')+'.webp',{type:'image/webp',lastModified:Date.now()});return await uploadImage(optimized,'products')}}}catch(e){console.warn('Product image optimization skipped:',e)}return uploadImage(file,'products')}
async function uploadPrivateImage(file,folder){if(!file)return null;
if(!/^image\/(jpeg|png|webp)$/.test(file.type))throw new Error('إثبات التحويل لازم يكون JPG أو PNG أو WebP.');
if(file.size>5*1024*1024)throw new Error('حجم إثبات التحويل أكبر من 5 ميجابايت.');
if(!db||!user)throw new Error('سجّل الدخول قبل رفع إثبات التحويل.');
const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
const path=`${folder}/${crypto.randomUUID()}.${ext}`;
const {data,error}=await db.storage.from('enjaz-private').upload(path,file,{upsert:false,contentType:file.type,cacheControl:'3600'});
if(error)throw new Error('فشل رفع إثبات التحويل إلى المخزن الخاص: '+error.message);
return data.path}
async function signedPrivateImage(path){if(!path)return '';
if(/^https?:\/\//i.test(path))return path;
const {data,error}=await db.storage.from('enjaz-private').createSignedUrl(path,600);
if(error){console.warn('Private proof preview unavailable:',error.message);
return ''}return data?.signedUrl||''}
function setBusy(id,busy){const el=$(id);
if(el){el.disabled=busy;
el.dataset.busy=busy?'1':'0'}}
function showVerify(message){const box=$('verifyBox');
if(!box)return;
box.hidden=false;
$('verifyMessage').textContent=message||'أرسلنا لك رابط تأكيد البريد. افتح الرسالة واضغط الرابط للعودة إلى إنجاز.'}
function hideVerify(){const box=$('verifyBox');
if(box)box.hidden=true}
function renderCats(){const host=$('categories');if(!host)return;host.dataset.design=homeServiceSettings?.category_card_style||'classic';if(!homeCategoriesLoaded){host.innerHTML='';host.hidden=true;renderRoleCategoryTiles();return}host.hidden=false;const rows=homeCategories.filter(c=>c.is_active!==false).sort((a,b)=>a.sort_order-b.sort_order);host.innerHTML=rows.map(c=>`<button type="button" class="home-category-card ${c.category_value===active?'active':''}" data-cat="${esc(c.category_value)}">${c.image_url?`<img src="${esc(c.image_url)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">`:''}<b>${esc(c.name)}</b></button>`).join('');
document.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{active=b.dataset.cat;if(active==='الكل'){showPage('homePage');renderCats();renderShops()}else{showPage('categoryPage');renderCats();renderCategory()}});renderRoleCategoryTiles()}
function renderRoleCategoryTiles(){const rows=homeCategoriesLoaded?homeCategories.filter(c=>c.is_active!==false).sort((a,b)=>a.sort_order-b.sort_order):[];const html=rows.map(c=>`<button type="button" class="home-category-card" data-role-category="${esc(c.category_value)}">${c.image_url?`<img src="${esc(c.image_url)}" alt="" loading="eager" decoding="async" onerror="this.remove()">`:''}<b>${esc(c.name)}</b></button>`).join('');['merchantRoleCategories','courierRoleCategories'].forEach(id=>{const host=$(id);if(host){host.dataset.design=homeServiceSettings?.category_card_style||'classic';host.innerHTML=html}});document.querySelectorAll('[data-role-category]').forEach(b=>b.onclick=()=>{const category=b.dataset.roleCategory;localStorage.setItem(`enjaz_view_mode_${user?.id||''}`,'customer');localStorage.setItem(`enjaz_pending_category_${user?.id||''}`,category);history.replaceState(history.state,'',location.pathname+location.search);location.reload()})}
async function loadHomeCategories(){if(!db){homeCategories=[];homeCategoriesLoaded=true;renderCats();renderRoleCategoryTiles();return}try{const {data,error}=await db.from('w_home_categories').select('*').eq('is_active',true).order('sort_order').order('name');if(error)throw error;homeCategories=Array.isArray(data)?data:[];homeCategoriesLoaded=true;renderCats();renderRoleCategoryTiles()}catch(error){console.warn('Home categories unavailable:',error?.message||error);homeCategories=[];homeCategoriesLoaded=true;renderCats();renderRoleCategoryTiles()}}
function subscribeHomeCategoryUpdates(){if(!db||!user)return;if(homeCategoryChannel)db.removeChannel(homeCategoryChannel);homeCategoryChannel=db.channel(`enjaz-home-categories-${user.id}`).on('postgres_changes',{event:'*',schema:'public',table:'w_home_categories'},()=>loadHomeCategories()).subscribe()}
async function loadAdminHomeCategories(){if(!db||profile?.role!=='admin')return;const host=$('adminHomeCategories');if(!host)return;const {data,error}=await db.from('w_home_categories').select('*').order('sort_order').order('name');if(error){host.innerHTML=`<p class="hint">تعذر تحميل الأقسام: ${esc(error.message)}</p>`;return}const rows=data||[];homeCategories=rows.filter(x=>x.is_active);homeCategoriesLoaded=true;renderCats();const shopCat=$('newShopCat')?.value||'';const categoryChoices=[...new Set([...homeCategories.map(x=>x.category_value),...shops.map(x=>x.category).filter(Boolean),'صيدليات','أخرى'])];if($('newShopCat'))$('newShopCat').innerHTML=categoryChoices.map(v=>`<option value="${esc(v)}" ${v===shopCat?'selected':''}>${esc(v)}</option>`).join('');host.innerHTML=`<div class="panel"><h3>إضافة قسم رئيسي</h3><label>اسم القسم<input id="homeCategoryNewName" maxlength="80" placeholder="مثلاً: صيدليات"></label><label>صورة القسم<input id="homeCategoryNewImage" type="file" accept="image/jpeg,image/png,image/webp"></label><button type="button" class="primary full" id="homeCategoryAdd">إضافة القسم</button><p class="hint">القسم يظهر للعملاء بعد الحفظ. لازم اسم القسم يطابق تصنيف المحلات في بيانات المحل عشان تظهر محلاته داخله.</p></div>${rows.map((c,i)=>`<article class="admin-row home-category-admin-row" data-home-category-row="${esc(c.id)}"><img src="${esc(c.image_url)}" alt="" loading="lazy"><div class="meta"><b>${esc(c.name)}</b><small>${c.is_active?'ظاهر للعملاء':'مخفي عن العملاء'}</small></div><label>الاسم<input type="text" maxlength="80" data-home-category-name="${esc(c.id)}" value="${esc(c.name)}"></label><label>تغيير الصورة<input type="file" accept="image/jpeg,image/png,image/webp" data-home-category-image="${esc(c.id)}"></label><button type="button" class="secondary" data-home-category-save="${esc(c.id)}">حفظ التعديل</button><small class="hint" data-home-category-save-status="${esc(c.id)}" aria-live="polite"></small><button type="button" class="secondary" data-home-category-toggle="${esc(c.id)}" data-active="${!c.is_active}">${c.is_active?'إخفاء':'إظهار'}</button><button type="button" class="secondary" data-home-category-order="up" data-id="${esc(c.id)}" ${i===0?'disabled':''}>↑</button><button type="button" class="secondary" data-home-category-order="down" data-id="${esc(c.id)}" ${i===rows.length-1?'disabled':''}>↓</button><button type="button" class="danger" data-home-category-delete="${esc(c.id)}">حذف</button></article>`).join('')||'<p class="hint">لا توجد أقسام.</p>'}`;
$('homeCategoryAdd')?.addEventListener('click',async()=>{const name=$('homeCategoryNewName')?.value.trim()||'',file=$('homeCategoryNewImage')?.files?.[0];if(!name)return toast('اكتب اسم القسم.');if(!file)return toast('اختار صورة للقسم.');if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>5*1024*1024)return toast('الصورة لازم تكون JPG أو PNG أو WebP وبحد أقصى 5 ميجابايت.');try{const image_url=await uploadImage(file,'home-categories');const max=Math.max(-1,...rows.map(x=>Number(x.sort_order)||0));const {error:insertError}=await db.from('w_home_categories').insert({name,category_value:name,image_url,sort_order:max+1,is_active:true});if(insertError)throw insertError;toast('تمت إضافة القسم الرئيسي.');await loadAdminHomeCategories()}catch(e){toast('تعذر إضافة القسم: '+(e.message||''))}});
host.querySelectorAll('[data-home-category-save]').forEach(btn=>btn.onclick=async()=>{const id=btn.dataset.homeCategorySave,row=rows.find(x=>x.id===id),name=host.querySelector(`[data-home-category-name="${CSS.escape(id)}"]`)?.value.trim(),file=host.querySelector(`[data-home-category-image="${CSS.escape(id)}"]`)?.files?.[0],originalText=btn.textContent;if(!row)return toast('القسم غير موجود. حدّث الصفحة وحاول مرة أخرى.');if(!name)return toast('اسم القسم مطلوب.');if(profile?.role!=='admin'||!user)return toast('انتهت جلسة الإدارة. سجّل الدخول مرة أخرى.');btn.disabled=true;btn.textContent='جارٍ الحفظ...';const status=host.querySelector(`[data-home-category-save-status="${CSS.escape(id)}"]`);if(status)status.textContent='جارٍ حفظ التعديل...';try{let image_url=row.image_url;if(file){if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>5*1024*1024)throw new Error('الصورة لازم تكون JPG أو PNG أو WebP وبحد أقصى 5 ميجابايت.');image_url=await uploadImage(file,'home-categories')}const changes={name,category_value:name,image_url,updated_at:new Date().toISOString()};const {data:saved,error:updateError}=await db.from('w_home_categories').update(changes).eq('id',id).select('id').maybeSingle();if(updateError)throw updateError;if(!saved?.id)throw new Error('لم يتم تحديث القسم في قاعدة البيانات. تأكد من صلاحيات حساب الإدارة ثم حدّث الصفحة.');if(row.category_value!==name){const {error:shopsError}=await db.from('w_shops').update({category:name}).eq('category',row.category_value);if(shopsError)throw new Error('تم حفظ اسم القسم، لكن تعذر تحديث تصنيف المحلات المرتبطة: '+shopsError.message)}toast('تم حفظ تعديل القسم والصورة بنجاح.');if(status)status.textContent='تم الحفظ بنجاح.';await loadAdminHomeCategories();await refresh()}catch(e){const message=e?.message||String(e)||'خطأ غير معروف';if(status)status.textContent='فشل الحفظ: '+message;toast('تعذر حفظ التعديل: '+message)}finally{btn.disabled=false;btn.textContent=originalText}});
host.querySelectorAll('[data-home-category-toggle]').forEach(btn=>btn.onclick=async()=>{const {error:toggleError}=await db.from('w_home_categories').update({is_active:btn.dataset.active==='true',updated_at:new Date().toISOString()}).eq('id',btn.dataset.homeCategoryToggle);if(toggleError)return toast('تعذر تغيير ظهور القسم: '+toggleError.message);toast('تم تحديث ظهور القسم.');await loadAdminHomeCategories()});
host.querySelectorAll('[data-home-category-delete]').forEach(btn=>btn.onclick=async()=>{const row=rows.find(x=>x.id===btn.dataset.homeCategoryDelete);if(!row||!confirm(`حذف قسم «${row.name}» من الصفحة الرئيسية؟ المحلات والمنتجات لن تُحذف.`))return;const {error:deleteError}=await db.from('w_home_categories').delete().eq('id',row.id);if(deleteError)return toast('تعذر حذف القسم: '+deleteError.message);toast('تم حذف القسم من الصفحة الرئيسية.');await loadAdminHomeCategories()});
host.querySelectorAll('[data-home-category-order]').forEach(btn=>btn.onclick=async()=>{const index=rows.findIndex(x=>x.id===btn.dataset.id),other=rows[index+(btn.dataset.homeCategoryOrder==='up'?-1:1)];if(index<0||!other)return;const a=rows[index],{error:e1}=await db.from('w_home_categories').update({sort_order:other.sort_order}).eq('id',a.id);if(e1)return toast('تعذر تغيير الترتيب: '+e1.message);const {error:e2}=await db.from('w_home_categories').update({sort_order:a.sort_order}).eq('id',other.id);if(e2)return toast('تعذر استكمال الترتيب: '+e2.message);await loadAdminHomeCategories()})
}

function openCustomerShopOrderPreview(){
 if(profile?.role!=='admin')return toast('المعاينة متاحة للإدارة فقط.');
 document.getElementById('enjazCustomerShopOrderPreview')?.remove();
 const rows=[...shops].filter(x=>x.is_active!==false).sort((a,b)=>{const av=Number(a.display_order),bv=Number(b.display_order),ah=a.display_order!==null&&a.display_order!==undefined&&a.display_order!==''&&Number.isFinite(av),bh=b.display_order!==null&&b.display_order!==undefined&&b.display_order!==''&&Number.isFinite(bv);if(ah&&bh)return av-bv;if(ah)return -1;if(bh)return 1;return String(a.name||'').localeCompare(String(b.name||''),'ar')});
 const modal=document.createElement('div');modal.id='enjazCustomerShopOrderPreview';modal.className='enjaz-product-editor-backdrop';
 modal.innerHTML=`<section class="enjaz-product-editor enjaz-sort-preview enjaz-shop-sort-preview" role="dialog" aria-modal="true"><header><div><small>معاينة كما يراها العميل</small><h3>ترتيب كروت المطاعم والمحلات</h3></div><button type="button" class="secondary" data-shop-order-close>×</button></header><p class="hint">اسحب كارت المطعم أو المحل وضعه في المكان الجديد. هذا الترتيب سيُستخدم في قائمة المحلات للعميل بدل الترتيب التلقائي حسب المسافة.</p><div class="enjaz-shop-sort-list">${rows.map(x=>`<div class="enjaz-shop-sort-item" draggable="true" data-sort-shop="${esc(x.id)}"><span class="product-drag-handle" aria-hidden="true">⠿</span>${shopCard(x)}</div>`).join('')||'<p class="hint">لا توجد محلات نشطة حاليًا.</p>'}</div><footer><button type="button" class="secondary" data-shop-order-close>إلغاء</button><button type="button" class="primary" data-shop-order-save ${rows.length?'':'disabled'}>حفظ ترتيب المحلات</button></footer></section>`;
 document.body.appendChild(modal);modal.querySelectorAll('[data-shop-order-close]').forEach(b=>b.onclick=()=>modal.remove());modal.onclick=e=>{if(e.target===modal)modal.remove()};
 const host=modal.querySelector('.enjaz-shop-sort-list');let dragged=null;
 host?.querySelectorAll('[data-sort-shop]').forEach(row=>{
  row.addEventListener('dragstart',e=>{dragged=row;row.classList.add('is-dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',row.dataset.sortShop)});
  row.addEventListener('dragend',()=>{row.classList.remove('is-dragging');host.querySelectorAll('.is-drop-target').forEach(x=>x.classList.remove('is-drop-target'));dragged=null});
  row.addEventListener('dragover',e=>{if(!dragged||dragged===row)return;e.preventDefault();row.classList.add('is-drop-target')});
  row.addEventListener('dragleave',()=>row.classList.remove('is-drop-target'));
  row.addEventListener('drop',e=>{e.preventDefault();row.classList.remove('is-drop-target');if(!dragged||dragged===row)return;const list=[...host.querySelectorAll('[data-sort-shop]')],from=list.indexOf(dragged),to=list.indexOf(row);if(from<0||to<0)return;list.splice(from,1);list.splice(to,0,dragged);const fragment=document.createDocumentFragment();list.forEach(x=>fragment.appendChild(x));host.appendChild(fragment)});
 });
 modal.querySelector('[data-shop-order-save]')?.addEventListener('click',async e=>{const button=e.currentTarget,ordered=[...host.querySelectorAll('[data-sort-shop]')].map(el=>el.dataset.sortShop);if(!ordered.length)return toast('لا توجد محلات لحفظ ترتيبها.');button.disabled=true;button.textContent='جارٍ الحفظ…';try{for(let i=0;i<ordered.length;i++){const {error}=await db.from('w_shops').update({display_order:i}).eq('id',ordered[i]);if(error)throw error;const item=shops.find(x=>String(x.id)===String(ordered[i]));if(item)item.display_order=i}toast('تم حفظ ترتيب كروت المحلات وسيظهر للعملاء بنفس الترتيب.');modal.remove();renderShops()}catch(error){button.disabled=false;button.textContent='حفظ ترتيب المحلات';toast('تعذر حفظ الترتيب. تأكد من تشغيل ملف SQL المرفق ثم حاول مجددًا: '+(error.message||''));}});
}

function enjazApplyCatalog(s,z,c){
 shops=s.data||[];
const activeIds=new Set(shops.map(x=>x.id));
products=products.filter(x=>activeIds.has(x.shop_id));
shopCategories=c.error?[]:(c.data||[]);
zones=z.data||[];
}
function enjazHydrateCatalog(){if(shops.length)return true;try{const v=JSON.parse(localStorage.getItem('enjaz_catalog_v2')||'null');if(!v||!v[0]?.length)return false;enjazApplyCatalog(...v.map(data=>({data})));renderCats();renderShops();renderZones();return true}catch(_){return false}}
// Products are fetched per shop (or per id) only when something needs them.
const enjazShopProducts=new Map();
async function enjazSelectIn(table,column,values,extra){const rows=[];for(let i=0;i<values.length;i+=100){let q=db.from(table).select('*').in(column,values.slice(i,i+100));if(extra)q=extra(q);const {data,error}=await q;if(error)throw error;rows.push(...(data||[]))}return rows}
async function enjazFetchProducts(column,values){
 const list=await enjazSelectIn('w_products',column,values,q=>q.eq('is_available',true).order('created_at',{ascending:false}));
 const ids=list.map(x=>x.id);
 const [variants,groups]=await Promise.all([enjazSelectIn('w_product_variants','product_id',ids,q=>q.eq('is_available',true).order('sort_order')),enjazSelectIn('w_product_option_groups','product_id',ids,q=>q.order('sort_order'))]);
 const options=await enjazSelectIn('w_product_options','group_id',groups.map(x=>x.id),q=>q.eq('is_available',true).order('sort_order'));
 return {list,variants,groups,options}}
function enjazMergeProducts(data,isStale){
 const gone=new Set(products.filter(isStale).map(x=>x.id));data.list.forEach(x=>gone.add(x.id));
 const goneGroups=new Set(productOptionGroups.filter(g=>gone.has(g.product_id)).map(g=>g.id));
 productVariants=productVariants.filter(v=>!gone.has(v.product_id)).concat(data.variants);
 productOptions=productOptions.filter(o=>!goneGroups.has(o.group_id)).concat(data.options);
 productOptionGroups=productOptionGroups.filter(g=>!gone.has(g.product_id)).concat(data.groups);
 data.list.forEach(x=>{x.variants=data.variants.filter(v=>v.product_id===x.id);x.optionGroups=data.groups.filter(g=>g.product_id===x.id).map(g=>({...g,options:data.options.filter(o=>o.group_id===g.id)}))});
 products=products.filter(x=>!gone.has(x.id)).concat(data.list)}
function enjazRerenderShopMenu(id){if(String(window.currentShopId)!==id||document.querySelector('.page.active')?.id!=='shopPage'||window.shopFavoritesActive||window.currentMenuCategory!=='__all__'||$('shopMenuSearch')?.value)return;renderAllShopProductsGrouped($('menuCategoryProducts'),products.filter(p=>String(p.shop_id)===id))}
function enjazLoadShopProducts(id){
 return enjazFetchProducts('shop_id',[id]).then(data=>{enjazMergeProducts(data,p=>String(p.shop_id)===id);try{localStorage.setItem('enjaz_shop_v1:'+id,JSON.stringify(data))}catch(_){}})}
function ensureShopProducts(shopId){const id=String(shopId);
 if(enjazShopProducts.has(id))return enjazShopProducts.get(id);
 let cached=null;try{cached=JSON.parse(localStorage.getItem('enjaz_shop_v1:'+id)||'null')}catch(_){}
 const fresh=enjazLoadShopProducts(id);let result;
 if(cached?.list){enjazMergeProducts(cached,p=>String(p.shop_id)===id);result=Promise.resolve();fresh.then(()=>enjazRerenderShopMenu(id)).catch(e=>{enjazShopProducts.delete(id);console.warn('Shop products refresh failed:',e)})}
 else result=fresh.catch(e=>{enjazShopProducts.delete(id);toast('تعذر تحميل منتجات المحل. تأكد من النت وحاول تاني.');console.warn(e)});
 enjazShopProducts.set(id,result);return result}
function enjazReloadShopProducts(){return Promise.all([...enjazShopProducts.keys()].map(id=>{const job=enjazLoadShopProducts(id).then(()=>enjazRerenderShopMenu(id)).catch(e=>console.warn('Shop products reload skipped:',e));enjazShopProducts.set(id,job);return job}))}
async function ensureProductsByIds(ids){const missing=[...ids].filter(id=>!products.some(p=>p.id===id));if(!missing.length)return;try{const data=await enjazFetchProducts('id',missing);const active=new Set(shops.map(x=>x.id));data.list=data.list.filter(p=>active.has(p.shop_id));enjazMergeProducts(data,()=>false)}catch(e){console.warn('Products load skipped:',e)}}
let enjazRefreshPromise=null,enjazRefreshAgain=false;
function refresh(){if(enjazRefreshPromise){enjazRefreshAgain=true;return enjazRefreshPromise}
 enjazRefreshPromise=(async()=>{try{do{enjazRefreshAgain=false;await refreshNow()}while(enjazRefreshAgain)}finally{enjazRefreshPromise=null}})();return enjazRefreshPromise}
async function refreshNow(){if(!db){$('shops').innerHTML='<p class="muted">إعداد قاعدة البيانات غير مكتمل. راجع دليل التشغيل.</p>';
return}
 const [s,z,c]=await Promise.all([db.from('w_shops').select('*').eq('is_active',true).order('name'),db.from('w_zones').select('*').eq('is_active',true),db.from('w_shop_categories').select('*').order('sort_order')]);
 const err=s.error||z.error;
if(err){$('shops').innerHTML=`<p class="muted">تعذر تحميل البيانات: ${esc(err.message)}</p>`;
return}
 try{localStorage.removeItem('enjaz_catalog_v1');localStorage.setItem('enjaz_catalog_v2',JSON.stringify([s,z,c].map(r=>r.error?[]:r.data||[])))}catch(_){}
enjazApplyCatalog(s,z,c);
// Paint the home/category UI as soon as its core data is ready. Route prices are checkout-only, so fetch them without blocking the first screen.
renderCats();
renderShops();
renderZones();
loadPublicShopOffers();
await enjazReloadShopProducts();
if(selectedPoint)updateSelectedZone();else if(selectedZoneId)selectCheckoutZone(selectedZoneId);
db.from('w_zone_route_prices').select('id,origin_zone_id,destination_zone_id,price,is_enabled').eq('is_enabled',true).then(routeResult=>{if(!routeResult.error)zoneRoutePrices=routeResult.data||[]}).catch(error=>console.warn('Route prices load skipped:',error));
}
function shopCard(x){const state=shopOpenStateCache.get(String(x.id));const statusText=state?(state.error?'تعذر تحديد الحالة':state.isOpen?'مفتوح الآن':'مغلق حاليًا'):'جار التحقق…';const statusStyle=state?.error?'background:#eee;color:#555':state?.isOpen?'background:#e5f6eb;color:#18733a':'background:#fde8e8;color:#b42318';return `<article class="shop shop-horizontal-card" data-shop-card="${esc(x.id)}" data-open-shop="${esc(x.id)}" data-shop-open="${!state||state.error?'unknown':state.isOpen?'true':'false'}" role="button" tabindex="0" aria-label="${esc(x.name)} — ${statusText}" aria-disabled="${state&&!state.error&&!state.isOpen?'true':'false'}"><div class="shop-horizontal-photo">${x.image_url?`<img src="${esc(x.image_url)}" alt="${esc(x.name)}" loading="lazy" referrerpolicy="no-referrer">`:`<span class="emoji">${x.category==='مطاعم'?'🍔':x.category==='صيدليات'?'💊':x.category==='حلويات'?'🍰':x.category==='كافيهات'?'☕':'🛍️'}</span>`}</div><div class="shop-horizontal-content"><div class="shop-horizontal-title-row"><b class="shop-card-title">${esc(x.name)}</b><small class="shop-status-pill" data-shop-status="${esc(x.id)}" style="${statusStyle}">${statusText}</small></div><div class="shop-horizontal-details">${shopOfferBadge(x.id)}<small>${esc(x.category||'محل')}</small>${x.description?`<small class="shop-card-description">${esc(x.description)}</small>`:''}${x.address?`<small>${esc(x.address)}</small>`:''}${Number.isFinite(x._enjazDistanceKm)?`<small class="shop-distance">يبعد عنك ${x._enjazDistanceKm<1?Math.round(x._enjazDistanceKm*1000)+' متر':x._enjazDistanceKm.toFixed(1)+' كم'}</small>`:''}</div></div></article>`}
function shopOfferBadgeText(shopId){const now=Date.now(),list=shopOffers.filter(o=>String(o.shop_id)===String(shopId)&&Number(o.discount_value)>0&&(o.product_id||o.category_name||o.applies_to_all)&&(!o.ends_at||new Date(o.ends_at).getTime()>now));if(!list.length)return '';const all=list.find(o=>o.applies_to_all&&!o.product_id&&!o.category_name),o=all||list[0],value=Number(o.discount_value)+(o.discount_type==='percent'?'٪':' ج');return all?'خصم '+value+' على كل المنيو':'خصم '+value+' على أصناف'}
function shopOfferBadge(shopId){const text=shopOfferBadgeText(shopId);return text?`<span class="shop-offer-badge">${esc(text)}</span>`:''}
function enjazPaintOfferBadges(){document.querySelectorAll('[data-shop-card]').forEach(card=>{card.querySelector('.shop-offer-badge')?.remove();card.querySelector('.shop-horizontal-details')?.insertAdjacentHTML('afterbegin',shopOfferBadge(card.dataset.shopCard))})}
function refreshShopCardStatuses(root,rows){if(!root||!rows?.length)return;Promise.all(rows.map(async shop=>({id:String(shop.id),state:await getShopOpenState(shop.id)}))).then(results=>{if(!root.isConnected)return;for(const {id,state} of results){const el=[...root.querySelectorAll('[data-shop-status]')].find(node=>node.dataset.shopStatus===id);if(!el)continue;el.textContent=state.error?'تعذر تحديد الحالة':state.isOpen?'مفتوح الآن':'مغلق حاليًا';el.style.background=state.error?'#eee':state.isOpen?'#e5f6eb':'#fde8e8';el.style.color=state.error?'#555':state.isOpen?'#18733a':'#b42318';const overlay=[...root.querySelectorAll('[data-shop-closed-overlay]')].find(node=>node.dataset.shopClosedOverlay===id);const card=[...root.querySelectorAll('[data-shop-card]')].find(node=>node.dataset.shopCard===id);if(card){card.setAttribute('aria-disabled',state.error?'false':state.isOpen?'false':'true');card.dataset.shopOpen=state.error?'unknown':state.isOpen?'true':'false'}}}).catch(error=>console.warn('Shop card status refresh failed:',error))}
function bindShopButtons(root){root.querySelectorAll('[data-open-shop]').forEach(card=>{const open=async e=>{if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return;if(e.type==='keydown')e.preventDefault();const id=String(card.dataset.openShop||'').trim();if(!id||card.dataset.opening==='1')return;const shop=shops.find(x=>String(x.id)===id);if(!shop){toast('المحل غير متاح حاليًا. حدّث الصفحة وحاول مرة أخرى.');return}card.dataset.opening='1';try{const state=await getShopOpenState(id);if(!state||state.error){toast('تعذر التأكد من حالة المحل. حاول مرة أخرى.');return}if(!state.isOpen){toast('المحل مغلق حاليًا ومش متاح لعرض المنتجات.');return}await openShop(id)}catch(error){console.error('Open shop failed:',error);toast('تعذر فتح منتجات المحل. حاول مرة أخرى.')}finally{card.dataset.opening='0'}};card.onclick=open;card.onkeydown=open});root.querySelectorAll('[data-share-shop]').forEach(b=>b.onclick=()=>shareShopLink(shops.find(x=>String(x.id)===String(b.dataset.shareShop))))}
function normalizeHomeSearch(value){return String(value||'').normalize('NFKC').toLocaleLowerCase('ar').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/[\sـ]+/g,' ').trim()}
function homeSearchMatches(values,terms){const haystack=normalizeHomeSearch(values.map(v=>String(v||'')).join(' '));return terms.every(term=>haystack.includes(term))}
function enjazPointFromShop(shop){const loc=shop?.location,coords=loc?.coordinates||shop?.coordinates||shop?.geojson?.coordinates;let lat=shop?.lat??shop?.latitude??loc?.lat??loc?.latitude,lng=shop?.lng??shop?.longitude??loc?.lng??loc?.longitude;if(Array.isArray(coords)&&coords.length>=2){lng=coords[0];lat=coords[1]}if(loc?.type==='Point'&&Array.isArray(loc.coordinates)){lng=loc.coordinates[0];lat=loc.coordinates[1]}lat=Number(lat);lng=Number(lng);return Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180?{lat,lng}:null}
function enjazDistanceKm(a,b){const rad=v=>v*Math.PI/180,R=6371,dLat=rad(b.lat-a.lat),dLng=rad(b.lng-a.lng),q=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLng/2)**2;return 2*R*Math.asin(Math.sqrt(q))}
async function enjazResolveShopPoint(shop){const direct=enjazPointFromShop(shop);if(direct)return direct;const address=String(shop?.address||'').trim();if(!address)return null;const cache=window.__enjazShopGeoCache||(window.__enjazShopGeoCache={});const key=String(shop.id)+'|'+address;if(cache[key])return cache[key];try{await enjazLoadGoogleMaps();const result=await enjazGoogleGeocode(address+', المحلة الكبرى، مصر');const point=enjazGoogleLatLng(result.geometry.location);cache[key]=point;return point}catch(e){console.warn('Shop location could not be resolved:',shop?.name,e?.message||e);return null}}
async function renderNearbyShops(){const request=window.__enjazNearbyRequest=(Number(window.__enjazNearbyRequest)||0)+1;const host=$('shops');if(!host)return;const raw=String($('address')?.value||'').trim(),point=selectedPoint&&Number.isFinite(Number(selectedPoint.lat))&&Number.isFinite(Number(selectedPoint.lng))?{lat:Number(selectedPoint.lat),lng:Number(selectedPoint.lng)}:null;if(!point&&!raw){host.hidden=false;host.innerHTML='<p class="muted">أضف عنوان التوصيل أو حدّد موقعك أولًا علشان نعرض لك أقرب المحلات.</p>';return}host.hidden=false;host.innerHTML='<p class="muted">بنحدد أقرب المحلات حسب عنوانك...</p>';let customerPoint=point;if(!customerPoint&&raw){try{const cache=window.__enjazCustomerGeoCache||(window.__enjazCustomerGeoCache={});const zoneName=zones.find(z=>String(z.id)===String(selectedZoneId))?.name||'';const cacheKey=raw+'|'+zoneName;if(cache[cacheKey])customerPoint=cache[cacheKey];else{await enjazLoadGoogleMaps();const query=[raw,zoneName,'مصر'].filter(Boolean).join('، ');const result=await enjazGoogleGeocode(query);customerPoint=enjazGoogleLatLng(result.geometry.location);cache[cacheKey]=customerPoint}}catch(e){if(request===window.__enjazNearbyRequest)host.innerHTML='<p class="muted">اكتب عنوانًا أوضح أو حدّد موقعك على الخريطة علشان نقدر نحسب المسافة بدقة.</p>';return}}if(request!==window.__enjazNearbyRequest||!customerPoint)return;const candidates=shops.filter(x=>x.is_active!==false&&(active==='الكل'||x.category===active));const located=await Promise.all(candidates.map(async shop=>{const p=await enjazResolveShopPoint(shop);return p?{...shop,_enjazDistanceKm:enjazDistanceKm(customerPoint,p)}:null}));if(request!==window.__enjazNearbyRequest)return;const rows=located.filter(Boolean).sort((a,b)=>{const av=Number(a.display_order),bv=Number(b.display_order),ah=a.display_order!==null&&a.display_order!==undefined&&a.display_order!==''&&Number.isFinite(av),bh=b.display_order!==null&&b.display_order!==undefined&&b.display_order!==''&&Number.isFinite(bv);if(ah&&bh)return av-bv;if(ah)return -1;if(bh)return 1;return a._enjazDistanceKm-b._enjazDistanceKm});host.innerHTML=rows.map(shopCard).join('')||'<p class="muted">لم نتمكن من تحديد مواقع المحلات حاليًا. راجع عناوين المحلات وإحداثياتها من لوحة الإدارة.</p>';bindShopButtons(host);refreshShopCardStatuses(host,rows)}
function renderShops(){const raw=$('search')?.value||'',q=normalizeHomeSearch(raw),terms=q.split(' ').filter(Boolean);const rows=shops.filter(x=>terms.length?homeSearchMatches([x.name],terms):(active==='الكل'||x.category===active)).sort((a,b)=>{const av=Number(a.display_order),bv=Number(b.display_order);const ah=a.display_order!==null&&a.display_order!==undefined&&a.display_order!==''&&Number.isFinite(av),bh=b.display_order!==null&&b.display_order!==undefined&&b.display_order!==''&&Number.isFinite(bv);if(ah&&bh)return av-bv;if(ah)return -1;if(bh)return 1;return String(a.name||'').localeCompare(String(b.name||''),'ar')});const searchResults=$('homeShopSearchResults'),shopList=$('shops');if(searchResults){searchResults.hidden=!terms.length;searchResults.innerHTML=terms.length?(rows.map(shopCard).join('')||'<p class="muted">لا توجد محلات مطابقة للبحث.</p>'):'';if(terms.length){bindShopButtons(searchResults);refreshShopCardStatuses(searchResults,rows)}}if(shopList){if(terms.length){shopList.hidden=true;shopList.innerHTML=''}else renderNearbyShops()}const resultBox=$('productSearchResults');if(resultBox){enjazSearchProducts(raw)}}

let categoryCatalogProducts=[];
let categoryProductShopLinks=[];
let categoryProductSelections={};
let categoryProductSizeSelections={};
let marketplaceCart=[];
let favoriteMarketplaceProductIds=new Set();
function marketplaceCartStorageKey(){return `enjaz_marketplace_cart_v1:${user?.id||'guest'}`}
function marketplaceEffectivePrice(item){const size=(Array.isArray(item.sizes)?item.sizes:[]).find(v=>v.name===item.sizeName);const value=size?Number(size.price):item.price==null?null:Number(item.price);return Number.isFinite(value)&&value>=0?value:null}
function marketplaceUnifiedLine(item){const price=marketplaceEffectivePrice(item),id=String(item.id);return {id:`marketplace:${id}`,name:item.name,price:price??0,qty:1,shop_id:'',shop_name:item.suggestedShopName||'منتجات الأقسام',variant_id:null,variant_name:item.sizeName||null,base_price:price??0,selected_options:[],cart_key:`marketplace:${id}`,is_marketplace:true,marketplace_product_id:id,marketplace_category:item.category||null,marketplace_section_name:item.sectionName||'منتجات أخرى',marketplace_shop_id:item.suggestedShopId||null,marketplace_shop_name:item.suggestedShopName||null,marketplace_size_name:item.sizeName||null,marketplace_availability_policy:item.availabilityPolicy||null,marketplace_price_unset:price===null,customer_note:''}}
function syncMarketplaceLineToCart(item){const line=marketplaceUnifiedLine(item),index=cart.findIndex(x=>x.is_marketplace&&x.marketplace_product_id===String(item.id));if(index>=0){line.qty=cart[index].qty;line.customer_note=cart[index].customer_note||'';cart[index]=line}else cart.push(line);persistCart()}
function restoreMarketplaceCart(){try{const raw=localStorage.getItem(marketplaceCartStorageKey());const parsed=raw?JSON.parse(raw):[];marketplaceCart=Array.isArray(parsed)?parsed.filter(x=>x&&x.id&&x.name).map(x=>({...x,price:x.price==null?null:Number(x.price),sizes:Array.isArray(x.sizes)?x.sizes:[]})):[];marketplaceCart.forEach(item=>{if(!cart.some(x=>x.is_marketplace&&x.marketplace_product_id===String(item.id)))cart.push(marketplaceUnifiedLine(item))});persistCart()}catch(e){marketplaceCart=[]}}
function persistMarketplaceCart(){try{localStorage.setItem(marketplaceCartStorageKey(),JSON.stringify(marketplaceCart));persistCart()}catch(e){console.warn('Marketplace cart persistence skipped:',e)}}
let categorySuggestedShops=[];
let categorySuggestedShopsEnabled=true;
let selectedCategorySuggestedShopId=null;
let selectedCategoryAvailabilityPolicy=null;
let categoryProductAttachmentUrl=null;
let marketplaceShopRequestSettings={};
let currentShopSuggestedPlaces=[];
let currentShopSuggestedEnabled=true;
let currentShopSuggestedSelection=null;
let currentShopSuggestedPolicy=null;
async function loadCustomerShopSuggestedPlaces(shopId){
  const host=$('shopSuggestedShopBox');if(!host)return;
  host.hidden=true;host.innerHTML='';currentShopSuggestedPlaces=[];currentShopSuggestedSelection=null;currentShopSuggestedPolicy=null;window.currentShopSuggestedSelection=null;
  const [{data:places,error},{data:setting,error:settingError}]=await Promise.all([
    db.from('w_marketplace_suggested_places').select('id,name,sort_order,is_active').eq('owner_shop_id',shopId).eq('is_active',true).order('sort_order').order('name'),
    db.from('w_marketplace_suggested_shop_settings').select('is_enabled').eq('shop_id',shopId).maybeSingle()
  ]);
  if(error||settingError){console.warn('Shop suggested places:',error?.message||settingError?.message);return}
  if(String(window.currentShopId)!==String(shopId))return;
  currentShopSuggestedPlaces=places||[];currentShopSuggestedEnabled=setting?.is_enabled!==false;
  renderCustomerShopSuggestedPlaces();
}
function renderCustomerShopSuggestedPlaces(){
  const host=$('shopSuggestedShopBox');if(!host)return;
  if(!currentShopSuggestedEnabled||!currentShopSuggestedPlaces.length){host.hidden=true;host.innerHTML='';return}
  host.hidden=false;
  const selected=currentShopSuggestedPlaces.find(x=>x.id===currentShopSuggestedSelection);
  host.innerHTML=`<button type="button" class="market-suggested-trigger" id="shopSuggestedToggle" aria-expanded="false"><span class="market-suggested-trigger-icon">🏪</span><span><b>ترشيح محل</b><small>${selected?esc(selected.name):'اختار محلًا من الترشيحات'}</small></span><span class="market-suggested-chevron">⌄</span></button><div class="market-suggested-panel" id="shopSuggestedPanel" hidden><p class="hint">اختار المحل اللي تفضله، وتقدر تغيّره في أي وقت.</p><div class="market-suggested-shop-list">${currentShopSuggestedPlaces.map(x=>`<button type="button" class="market-suggested-shop ${x.id===currentShopSuggestedSelection?'active':''}" data-shop-suggested-choice="${esc(x.id)}"><span class="market-suggested-shop-icon">🏬</span><b>${esc(x.name)}</b>${x.id===currentShopSuggestedSelection?'<small>تم الاختيار</small>':''}</button>`).join('')}<button type="button" class="market-suggested-clear" data-shop-suggested-choice="">بدون تحديد محل</button></div></div>`;
  const toggle=$('shopSuggestedToggle'),panel=$('shopSuggestedPanel');if(toggle&&panel)toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden))};
  host.querySelectorAll('[data-shop-suggested-choice]').forEach(btn=>btn.onclick=async()=>{
    const id=btn.dataset.shopSuggestedChoice||null,chosen=currentShopSuggestedPlaces.find(x=>x.id===id);let policy='not_required';
    if(chosen&&homeServiceSettings.product_availability_notice_enabled){policy=await chooseProductAvailabilityPolicy();if(!policy)return}
    currentShopSuggestedSelection=id;currentShopSuggestedPolicy=chosen?policy:null;window.currentShopSuggestedSelection=chosen?{ownerShopId:String(window.currentShopId),id:chosen.id,name:chosen.name,policy}:null;
    cart=cart.map(line=>{if(String(line.shop_id)!==String(window.currentShopId))return line;const next={...line};if(chosen){next.suggested_shop_id=chosen.id;next.suggested_shop_name=chosen.name;next.availability_policy=policy}else{delete next.suggested_shop_id;delete next.suggested_shop_name;delete next.availability_policy}return next});persistCart();renderCart();
    renderCustomerShopSuggestedPlaces();const p=$('shopSuggestedPanel'),t=$('shopSuggestedToggle');if(p)p.hidden=true;if(t)t.setAttribute('aria-expanded','false');
    if(chosen)toast('تم اختيار المحل المرشح.');else toast('تم إلغاء اختيار المحل المرشح.');
  });
}
async function loadShopSuggestedAdmin(shopId){
  const host=document.querySelector(`[data-shop-suggested-list="${CSS.escape(shopId)}"]`),status=document.querySelector(`[data-shop-suggested-status="${CSS.escape(shopId)}"]`),enabled=document.querySelector(`[data-shop-suggested-enabled="${CSS.escape(shopId)}"]`);
  if(!host)return;host.innerHTML='<p class="hint">جاري تحميل الترشيحات...</p>';
  const [{data:rows,error},{data:setting,error:settingError}]=await Promise.all([
    db.from('w_marketplace_suggested_places').select('id,name,is_active,sort_order').eq('owner_shop_id',shopId).order('sort_order').order('name'),
    db.from('w_marketplace_suggested_shop_settings').select('is_enabled').eq('shop_id',shopId).maybeSingle()
  ]);
  if(error||settingError){host.innerHTML=`<p class="hint">تعذر تحميل الترشيحات: ${esc(error?.message||settingError?.message)}</p>`;return}
  if(enabled)enabled.checked=setting?.is_enabled!==false;
  host.innerHTML=(rows||[]).map(x=>`<div class="admin-row"><div class="meta"><b>${esc(x.name)}</b><small>${x.is_active?'ظاهر للعملاء':'مخفي عن العملاء'}</small></div><button type="button" class="secondary" data-shop-suggested-toggle="${esc(x.id)}" data-active="${!x.is_active}">${x.is_active?'إخفاء':'إظهار'}</button><button type="button" class="danger" data-shop-suggested-delete="${esc(x.id)}">حذف</button></div>`).join('')||'<p class="hint">لم تضف محلات مرشحة لهذا المحل بعد.</p>';
  if(status)status.textContent=`${setting?.is_enabled===false?'الترشيح مخفي':'الترشيح ظاهر'} · ${(rows||[]).filter(x=>x.is_active).length} محل ظاهر.`;
  host.querySelectorAll('[data-shop-suggested-toggle]').forEach(b=>b.onclick=async()=>{const {error:e}=await db.from('w_marketplace_suggested_places').update({is_active:b.dataset.active==='true'}).eq('id',b.dataset.shopSuggestedToggle);if(e)return toast('تعذر تحديث الترشيح: '+e.message);await loadShopSuggestedAdmin(shopId)});
  host.querySelectorAll('[data-shop-suggested-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('حذف المحل من ترشيحات هذا المحل؟'))return;const {error:e}=await db.from('w_marketplace_suggested_places').delete().eq('id',b.dataset.shopSuggestedDelete);if(e)return toast('تعذر حذف الترشيح: '+e.message);await loadShopSuggestedAdmin(shopId)});
}
async function saveShopSuggestedPlace(shopId){
  if(profile?.role!=='admin')return toast('غير مصرح.');const input=document.querySelector(`[data-shop-suggested-name="${CSS.escape(shopId)}"]`),name=input?.value.trim();if(!name)return toast('اكتب اسم المحل المرشح.');
  const {data:shop}=await db.from('w_shops').select('category').eq('id',shopId).maybeSingle();
  const {data:rows}=await db.from('w_marketplace_suggested_places').select('id').eq('owner_shop_id',shopId);
  const {error}=await db.from('w_marketplace_suggested_places').insert({owner_shop_id:shopId,category:shop?.category||'أخرى',name,created_by:user?.id||null,sort_order:(rows||[]).length});
  if(error)return toast('تعذر حفظ المحل المرشح: '+error.message);if(input)input.value='';toast('تمت إضافة المحل المرشح.');await loadShopSuggestedAdmin(shopId);
}
async function saveShopSuggestedVisibility(shopId,enabled){
  const {error}=await db.from('w_marketplace_suggested_shop_settings').upsert({shop_id:shopId,is_enabled:enabled,updated_by:user?.id||null,updated_at:new Date().toISOString()},{onConflict:'shop_id'});
  if(error){toast('تعذر حفظ إعداد الظهور: '+error.message);return false}toast(enabled?'تم إظهار ترشيح المحل.':'تم إخفاء ترشيح المحل.');if(String(window.currentShopId)===String(shopId)){currentShopSuggestedEnabled=enabled;renderCustomerShopSuggestedPlaces()}return true;
}
function parseMarketplaceSizes(raw){const lines=String(raw||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);const out=[];for(const line of lines){const m=line.match(/^(.+?)\s*(?:=|:|[-–—])\s*(\d+(?:\.\d{1,2})?)\s*$/);if(!m)return {error:`راجع السطر: ${line}. اكتب الحجم = السعر.`};const name=m[1].trim(),price=Number(m[2]);if(!name||!Number.isFinite(price)||price<0)return {error:`بيانات الحجم غير صحيحة: ${line}`};if(out.some(x=>x.name.toLowerCase()===name.toLowerCase()))return {error:`الحجم ${name} مكرر.`};out.push({name,price})}return {sizes:out}}
function marketplaceSizesText(sizes){return (Array.isArray(sizes)?sizes:[]).map(x=>`${x.name} = ${x.price}`).join('\n')}
function marketplaceProductPriceLabel(x){const sizes=Array.isArray(x.sizes)?x.sizes:[];return sizes.length?`الأحجام: ${sizes.map(v=>`${v.name} ${money(v.price)}`).join('، ')}`:x.price!=null?money(x.price):'بدون سعر'}
function categoryShopNamesFor(productId){return []}
function syncCategoryProductSelections(){
  const lines=marketplaceCart.map(item=>{
    const chosen=(Array.isArray(item.sizes)?item.sizes:[]).find(v=>v.name===item.sizeName);
    const shown=chosen?` (${chosen.name} — ${money(chosen.price)})`:item.price!=null?` (${money(item.price)})`:' (السعر يحدد بعد الشراء)';
    const source=item.suggestedShopName?` — المحل المرشح: ${item.suggestedShopName}`:'';
    return `${item.name}${shown} — ${item.category||'قسم آخر'}${item.sectionName?` / ${item.sectionName}`:''}${source}`;
  });
  const host=$('categorySelectedProductsSummary');
  if(host)host.innerHTML=lines.length?`<b>منتجات الأقسام داخل سلة المشتريات (${lines.length}):</b><ul>${lines.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><button type="button" class="secondary" id="clearMarketplaceCart">إزالة منتجات الأقسام من السلة</button>`:'<b>لا توجد منتجات أقسام في سلة المشتريات.</b>';
  $('clearMarketplaceCart')?.addEventListener('click',()=>{if(!confirm('إزالة كل منتجات الأقسام من سلة المشتريات؟'))return;marketplaceCart=[];cart=cart.filter(x=>!x.is_marketplace);categoryProductSelections={};persistMarketplaceCart();invalidateCouponPreview();renderCart();syncCategoryProductSelections();document.querySelectorAll('[data-market-product]').forEach(b=>{b.textContent='＋';b.closest('[data-market-card]')?.classList.remove('selected')})});
  renderCategorySuggestedShops();
}
function ensureMarketplaceCatalogStyles(){if(document.getElementById('enjaz-marketplace-catalog-styles'))return;const style=document.createElement('style');style.id='enjaz-marketplace-catalog-styles';style.textContent=`#categoryCatalogProducts .category-catalog-product,#favoritesProducts .category-catalog-product{display:block;min-width:0;margin:0 0 9px;padding:10px;border:1px solid var(--line,#e7e0d9);border-radius:14px;background:var(--card,var(--panel,#fff));box-shadow:0 2px 8px #302a250d}#categoryCatalogProducts .category-catalog-main,#favoritesProducts .category-catalog-main{display:flex;align-items:center;gap:9px;min-width:0;direction:rtl}#categoryCatalogProducts .category-catalog-main>span{display:flex;flex:0 0 64px;width:64px;height:64px;align-items:center;justify-content:center}#categoryCatalogProducts .category-catalog-main img,#favoritesProducts .category-catalog-main>img{display:block;flex:0 0 64px;width:64px;height:64px;object-fit:cover;border-radius:10px;background:var(--soft,#f5f1ed)}#categoryCatalogProducts .category-catalog-main>div,#favoritesProducts .category-catalog-main>div{flex:1 1 90px;min-width:0;text-align:right}#categoryCatalogProducts .category-catalog-main b,#favoritesProducts .category-catalog-main b{display:block;font-size:14px;line-height:1.5;overflow-wrap:anywhere}#categoryCatalogProducts .category-catalog-main small,#favoritesProducts .category-catalog-main small{display:block;margin-top:3px;color:var(--muted,#777);font-size:12px}#categoryCatalogProducts .category-catalog-main button[data-market-product],#favoritesProducts .category-catalog-main button[data-market-fav-add]{flex:0 0 auto;min-height:37px;padding:7px 11px;white-space:nowrap;font-size:12px}#categoryCatalogProducts .category-catalog-main button[data-market-favorite],#favoritesProducts .category-catalog-main button[data-market-favorite]{flex:0 0 38px;width:38px;height:38px;min-width:38px;padding:0;border:1px solid #efc5c5;border-radius:11px;background:#fff7f7;color:#c43e4d;font-size:21px;line-height:1}#categoryCatalogProducts .market-size-choice{display:block;margin-top:6px}#categoryCatalogProducts .market-size-choice select{width:100%;max-width:220px;margin-top:3px}#categoryCatalogProducts .market-client-section h4{display:flex;align-items:center;gap:8px}#categoryCatalogProducts .market-client-section h4 img{width:30px;height:30px;object-fit:cover;border-radius:8px}html[data-theme='dark'] #categoryCatalogProducts .category-catalog-product,html[data-theme='dark'] #favoritesProducts .category-catalog-product{background:var(--card,#302a25);border-color:var(--line,#55483f)}html[data-theme='dark'] #categoryCatalogProducts .category-catalog-main button[data-market-favorite],html[data-theme='dark'] #favoritesProducts .category-catalog-main button[data-market-favorite]{background:#432d31;border-color:#70434a;color:#ff9aa5}@media(max-width:420px){#categoryCatalogProducts .category-catalog-product,#favoritesProducts .category-catalog-product{padding:8px}#categoryCatalogProducts .category-catalog-main,#favoritesProducts .category-catalog-main{gap:7px}#categoryCatalogProducts .category-catalog-main>span,#categoryCatalogProducts .category-catalog-main img,#favoritesProducts .category-catalog-main>img{flex-basis:54px;width:54px;height:54px}#categoryCatalogProducts .category-catalog-main button[data-market-product],#favoritesProducts .category-catalog-main button[data-market-fav-add]{padding:7px 8px;font-size:11px}}
/* ENJAZ 110.9 — compact product tiles inside customer categories */
#categoryCatalogProducts .market-client-section .category-catalog-products{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;align-items:stretch!important}
#categoryCatalogProducts .category-catalog-product{margin:0!important;padding:8px!important;min-width:0!important;border-radius:12px!important}
#categoryCatalogProducts .category-catalog-main{display:grid!important;grid-template-columns:48px minmax(0,1fr)!important;grid-template-rows:auto auto!important;gap:6px!important;align-items:center!important}
#categoryCatalogProducts .category-product-image-wrap{grid-column:1!important;grid-row:1!important;width:48px!important;height:48px!important;min-width:48px!important;min-height:48px!important;border-radius:9px!important}
#categoryCatalogProducts .category-product-info{grid-column:2!important;grid-row:1!important;min-width:0!important}
#categoryCatalogProducts .category-product-info b{font-size:12px!important;line-height:1.35!important;display:-webkit-box!important;-webkit-line-clamp:2!important;-webkit-box-orient:vertical!important;overflow:hidden!important}
#categoryCatalogProducts .category-product-price{font-size:11px!important;margin-top:2px!important}
#categoryCatalogProducts .category-product-add{grid-column:1!important;grid-row:2!important;width:100%!important;min-width:0!important;min-height:34px!important;height:34px!important;font-size:19px!important}
#categoryCatalogProducts .category-product-favorite{grid-column:2!important;grid-row:2!important;width:34px!important;height:34px!important;min-width:34px!important;min-height:34px!important;justify-self:end!important;font-size:19px!important}
#categoryCatalogProducts .category-catalog-main:not(:has(.category-product-image-wrap)){grid-template-columns:minmax(0,1fr) 34px!important}
#categoryCatalogProducts .category-catalog-main:not(:has(.category-product-image-wrap)) .category-product-info{grid-column:1!important;grid-row:1!important}
#categoryCatalogProducts .category-catalog-main:not(:has(.category-product-image-wrap)) .category-product-add{grid-column:1!important;grid-row:2!important}
#categoryCatalogProducts .category-catalog-main:not(:has(.category-product-image-wrap)) .category-product-favorite{grid-column:2!important;grid-row:2!important}
#categoryCatalogProducts .market-size-choice select{font-size:10px!important;min-height:30px!important}
@media(max-width:340px){#categoryCatalogProducts .market-client-section .category-catalog-products{grid-template-columns:1fr!important}}
`;style.textContent+=`
/* Enjaz marketplace product cards: compact, stable layout on mobile and desktop */
#categoryCatalogProducts .category-catalog-product,#favoritesProducts .category-catalog-product{position:relative!important;display:block!important;width:100%;height:auto!important;min-height:0!important;max-height:none!important;box-sizing:border-box!important;margin:0 0 10px!important;padding:10px!important;overflow:visible!important}
#categoryCatalogProducts .category-catalog-main,#favoritesProducts .category-catalog-main{display:grid!important;grid-template-columns:72px minmax(0,1fr) auto 40px!important;grid-template-rows:minmax(72px,auto)!important;align-items:center!important;gap:9px!important;direction:rtl!important;min-height:0!important;height:auto!important}
#categoryCatalogProducts .category-product-image-wrap,#favoritesProducts .category-product-image-wrap{grid-column:1!important;grid-row:1!important;display:flex!important;align-items:center!important;justify-content:center!important;width:72px!important;height:72px!important;min-width:72px!important;min-height:72px!important;box-sizing:border-box!important;overflow:hidden!important;border-radius:12px!important;background:#39312b!important;border:1px solid #5b4b40!important}
#categoryCatalogProducts .category-product-image-wrap.no-image:after,#favoritesProducts .category-product-image-wrap.no-image:after{content:'🛍️';font-size:27px;opacity:.8}
#categoryCatalogProducts .category-product-image-wrap img,#favoritesProducts .category-product-image-wrap img{display:block!important;width:100%!important;height:100%!important;max-width:100%!important;max-height:100%!important;object-fit:cover!important;border-radius:11px!important;background:#39312b!important}
#categoryCatalogProducts .category-product-info,#favoritesProducts .category-product-info{grid-column:2!important;grid-row:1!important;min-width:0!important;width:auto!important;max-width:100%!important;text-align:right!important;align-self:center!important}
#categoryCatalogProducts .category-product-info b,#favoritesProducts .category-product-info b{display:block!important;margin:0!important;font-size:15px!important;line-height:1.45!important;overflow-wrap:anywhere!important}
#categoryCatalogProducts .category-product-price,#favoritesProducts .category-product-price{display:block!important;margin-top:5px!important;font-size:14px!important;font-weight:800!important;line-height:1.4!important}
#categoryCatalogProducts .category-product-add,#favoritesProducts .category-product-add{grid-column:3!important;grid-row:1!important;align-self:center!important;justify-self:center!important;width:auto!important;min-width:42px!important;min-height:40px!important;height:auto!important;padding:8px 10px!important;border:0!important;border-radius:12px!important;background:var(--ej-orange,#f36b2b)!important;color:#fff!important;font-size:12px!important;font-weight:800!important;white-space:nowrap!important;box-shadow:0 3px 8px #f36b2b30!important}
#categoryCatalogProducts .category-product-favorite,#favoritesProducts .category-product-favorite{grid-column:4!important;grid-row:1!important;align-self:center!important;justify-self:center!important;display:flex!important;align-items:center!important;justify-content:center!important;width:38px!important;height:38px!important;min-width:38px!important;min-height:38px!important;padding:0!important;border:1px solid #725d50!important;border-radius:11px!important;background:#3a302a!important;color:#fff!important;font-size:23px!important;line-height:1!important}
#categoryCatalogProducts .category-catalog-main:not(:has(.category-product-image-wrap)),#favoritesProducts .category-catalog-main:not(:has(.category-product-image-wrap)){grid-template-columns:minmax(0,1fr) auto 40px!important}
#categoryCatalogProducts .category-product-add,#favoritesProducts .category-product-add{width:40px!important;min-width:40px!important;height:40px!important;min-height:40px!important;padding:0!important;font-size:25px!important;line-height:1!important}
#categoryCatalogProducts .category-product-image-wrap.no-image:after,#favoritesProducts .category-product-image-wrap.no-image:after{content:none!important}
#categoryCatalogProducts .category-catalog-product.selected{border-color:var(--ej-orange,#f36b2b)!important;background:color-mix(in srgb,var(--ej-orange,#f36b2b) 7%,var(--card,#302a25))!important}
#categoryCatalogProducts .market-size-choice{display:block!important;margin-top:5px!important}#categoryCatalogProducts .market-size-choice select{display:block!important;width:100%!important;max-width:190px!important;min-height:34px!important;margin-top:3px!important;font-size:12px!important}
@media(max-width:420px){#categoryCatalogProducts .category-catalog-main,#favoritesProducts .category-catalog-main{grid-template-columns:58px minmax(0,1fr) auto 36px!important;gap:7px!important;grid-template-rows:minmax(58px,auto)!important}#categoryCatalogProducts .category-product-image-wrap,#favoritesProducts .category-product-image-wrap{width:58px!important;height:58px!important;min-width:58px!important;min-height:58px!important}#categoryCatalogProducts .category-product-info b,#favoritesProducts .category-product-info b{font-size:14px!important}#categoryCatalogProducts .category-product-add,#favoritesProducts .category-product-add{min-height:36px!important;padding:7px 8px!important;font-size:11px!important}#categoryCatalogProducts .category-product-favorite,#favoritesProducts .category-product-favorite{width:34px!important;height:34px!important;min-width:34px!important;min-height:34px!important;font-size:21px!important}}

/* Fix no-image product grid and remove the oversized light section wrapper */
#categoryCatalogProducts .market-client-section{background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important;margin:14px 0 18px!important}
#categoryCatalogProducts .market-client-section>h4{display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:8px!important;margin:0 0 8px!important;padding:0 4px!important;color:var(--text,#fff)!important;text-align:right!important;line-height:1.5!important}
#categoryCatalogProducts .market-client-section .category-catalog-products{display:block!important;margin:0!important;padding:0!important}
#categoryCatalogProducts .category-catalog-main:not(:has(.category-product-image-wrap)),#favoritesProducts .category-catalog-main:not(:has(.category-product-image-wrap)){grid-template-columns:minmax(0,1fr) 40px 40px!important;grid-template-rows:minmax(58px,auto)!important}
#categoryCatalogProducts .category-catalog-main:not(:has(.category-product-image-wrap)) .category-product-info,#favoritesProducts .category-catalog-main:not(:has(.category-product-image-wrap)) .category-product-info{grid-column:1!important;grid-row:1!important;justify-self:stretch!important;width:100%!important;text-align:right!important}
#categoryCatalogProducts .category-catalog-main:not(:has(.category-product-image-wrap)) .category-product-add,#favoritesProducts .category-catalog-main:not(:has(.category-product-image-wrap)) .category-product-add{grid-column:2!important;grid-row:1!important}
#categoryCatalogProducts .category-catalog-main:not(:has(.category-product-image-wrap)) .category-product-favorite,#favoritesProducts .category-catalog-main:not(:has(.category-product-image-wrap)) .category-product-favorite{grid-column:3!important;grid-row:1!important}
@media(max-width:420px){#categoryCatalogProducts .category-catalog-main:not(:has(.category-product-image-wrap)),#favoritesProducts .category-catalog-main:not(:has(.category-product-image-wrap)){grid-template-columns:minmax(0,1fr) 36px 36px!important;gap:7px!important}}
`;document.head.appendChild(style)}
function renderCategorySuggestedShops(){const wrap=$('marketSuggestedShopBox');if(!wrap)return;if(!categorySuggestedShopsEnabled||!categorySuggestedShops.length){wrap.hidden=true;wrap.innerHTML='';selectedCategorySuggestedShopId=null;return}wrap.hidden=false;const selected=categorySuggestedShops.find(sh=>sh.id===selectedCategorySuggestedShopId);wrap.innerHTML=`<button type="button" class="market-suggested-trigger" id="marketSuggestedToggle" aria-expanded="false"><span class="market-suggested-trigger-icon">🏪</span><span><b>ترشيح محل</b><small>${selected?esc(selected.name):'اختياري — اختار محلًا من الترشيحات'}</small></span><span class="market-suggested-chevron">⌄</span></button><div class="market-suggested-panel" id="marketSuggestedPanel" hidden><p class="hint">اختار المحل اللي تفضله، وتقدر تغيّره في أي وقت.</p><div class="market-suggested-shop-list">${categorySuggestedShops.map(sh=>`<button type="button" class="market-suggested-shop ${sh.id===selectedCategorySuggestedShopId?'active':''}" data-suggested-shop="${esc(sh.id)}" aria-pressed="${sh.id===selectedCategorySuggestedShopId}"><span class="market-suggested-shop-icon">🏬</span><b>${esc(sh.name)}</b>${sh.id===selectedCategorySuggestedShopId?'<small>تم الاختيار</small>':''}</button>`).join('')}<button type="button" class="market-suggested-clear" data-suggested-shop="">بدون تحديد محل</button></div></div>`;const toggle=$('marketSuggestedToggle'),panel=$('marketSuggestedPanel');if(toggle&&panel)toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden))};wrap.querySelectorAll('[data-suggested-shop]').forEach(btn=>btn.onclick=async()=>{const nextShopId=btn.dataset.suggestedShop||null,chosenShop=categorySuggestedShops.find(sh=>sh.id===nextShopId);let policy='not_required';if(chosenShop&&homeServiceSettings.product_availability_notice_enabled){policy=await chooseProductAvailabilityPolicy();if(!policy)return}selectedCategorySuggestedShopId=nextShopId;selectedCategoryAvailabilityPolicy=chosenShop?policy:null;marketplaceCart=marketplaceCart.map(item=>item.category===active?{...item,suggestedShopId:chosenShop?.id||null,suggestedShopName:chosenShop?.name||null,availabilityPolicy:chosenShop?policy:null}:item);marketplaceCart.filter(item=>item.category===active).forEach(syncMarketplaceLineToCart);persistMarketplaceCart();renderCategorySuggestedShops();const panel=$('marketSuggestedPanel'),trigger=$('marketSuggestedToggle');if(panel)panel.hidden=true;if(trigger)trigger.setAttribute('aria-expanded','false');syncCategoryProductSelections()})}
async function loadCategoryCatalogProducts(){ensureMarketplaceCatalogStyles();const host=$('categoryCatalogProducts');if(!host||!active||active==='الكل')return;host.innerHTML='<p class="hint">جاري تحميل منتجات القسم...</p>';const [{data,error},{data:sections},{data:suggestedRows,error:suggestedError},{data:suggestedSetting,error:suggestedSettingError}]=await Promise.all([db.from('w_marketplace_products').select('id,name,category,price,image_url,section_id,sizes,sort_order').eq('category',active).eq('is_active',true).order('sort_order',{ascending:true}).order('name'),db.from('w_marketplace_sections').select('id,name,image_url,sort_order').eq('activity_category',active).eq('is_active',true).order('sort_order').order('name'),db.from('w_marketplace_suggested_places').select('id,name').eq('category',active).eq('is_active',true).order('sort_order').order('name'),db.from('w_marketplace_suggested_category_settings').select('is_enabled').eq('category',active).maybeSingle()]);if(error){host.innerHTML='<p class="hint">تعذر تحميل المنتجات حاليًا. تقدر تكتب المنتج يدويًا.</p>';return}if(suggestedError)console.warn('Marketplace suggested places:',suggestedError.message);if(suggestedSettingError)console.warn('Marketplace suggested category setting:',suggestedSettingError.message);categoryCatalogProducts=data||[];restoreMarketplaceCart();await loadFavoriteIds();categoryProductSelections={};categoryProductSizeSelections={};categoryCatalogProducts.forEach(x=>{const saved=marketplaceCart.find(item=>item.id===x.id);if(saved){categoryProductSelections[x.id]=[];if(saved.sizeName)categoryProductSizeSelections[x.id]=saved.sizeName}});categoryProductShopLinks=[];categorySuggestedShops=suggestedRows||[];categorySuggestedShopsEnabled=suggestedSetting?.is_enabled!==false;const existingSuggestedLine=marketplaceCart.find(item=>item.category===active&&item.suggestedShopId&&categorySuggestedShops.some(sh=>sh.id===item.suggestedShopId));selectedCategorySuggestedShopId=existingSuggestedLine?.suggestedShopId||null;selectedCategoryAvailabilityPolicy=existingSuggestedLine?.availabilityPolicy||null;renderCategorySuggestedShops();const requestFooter=$('categoryRequestFooter');if(requestFooter)requestFooter.hidden=false;if(!categoryCatalogProducts.length){host.innerHTML='<p class="hint">لا توجد منتجات مضافة لهذا القسم حتى الآن. يمكنك كتابة ما تحتاجه وإرفاق صورة.</p>';syncCategoryProductSelections();return}const tabs=$('marketCategoryTabs');if(tabs){const names=[...new Set((sections||[]).filter(sec=>categoryCatalogProducts.some(x=>x.section_id===sec.id)).map(sec=>sec.name))];tabs.innerHTML=[`<button type="button" class="market-category-tab active" data-market-section-filter="all">الكل</button>`,...names.map(name=>`<button type="button" class="market-category-tab" data-market-section-filter="${esc(name)}">${esc(name)}</button>`)].join('');tabs.querySelectorAll('[data-market-section-filter]').forEach(btn=>btn.onclick=()=>{tabs.querySelectorAll('.market-category-tab').forEach(x=>x.classList.toggle('active',x===btn));host.querySelectorAll('.market-client-section').forEach(sec=>sec.hidden=btn.dataset.marketSectionFilter!=='all'&&sec.dataset.marketSectionName!==btn.dataset.marketSectionFilter)})}const card=x=>{const sizes=Array.isArray(x.sizes)?x.sizes:[],selected=!!marketplaceCart.find(item=>item.id===x.id),fav=favoriteMarketplaceProductIds.has(x.id);return `<article class="category-catalog-product ${selected?'selected':''}" data-market-card="${esc(x.id)}"><div class="category-catalog-main">${x.image_url?`<span class="category-product-image-wrap has-image"><img src="${esc(x.image_url)}" alt="${esc(x.name)}" width="72" height="72" loading="lazy" decoding="async" fetchpriority="low" referrerpolicy="no-referrer"></span>`:''}<div class="category-product-info"><b>${esc(x.name)}</b>${sizes.length?`<label class="market-size-choice"><small>اختار الحجم</small><select data-market-size="${esc(x.id)}">${sizes.map(v=>`<option value="${esc(v.name)}" ${marketplaceCart.find(item=>item.id===x.id)?.sizeName===v.name?'selected':''}>${esc(v.name)} — ${money(v.price)}</option>`).join('')}</select></label>`:x.price!=null?`<small class="category-product-price">${money(x.price)}</small>`:'<small class="category-product-price hint">السعر يحدد من المحل</small>'}</div><button type="button" class="secondary category-product-add" data-market-product="${esc(x.id)}">${selected?'✓':'＋'}</button><button type="button" class="secondary category-product-favorite" data-market-favorite="${esc(x.id)}" aria-label="${fav?'إزالة من المفضلة':'إضافة للمفضلة'}">${fav?'♥':'♡'}</button></div></article>`};let html='';(sections||[]).forEach(sec=>{const items=categoryCatalogProducts.filter(x=>x.section_id===sec.id);if(!items.length)return;html+=`<section class="market-client-section" data-market-section-name="${esc(sec.name)}"><h4>${sec.image_url?`<img src="${esc(sec.image_url)}" alt="" loading="lazy">`:''}${esc(sec.name)}</h4><div class="category-catalog-products">${items.map(card).join('')}</div></section>`});const legacy=categoryCatalogProducts.filter(x=>!x.section_id);if(legacy.length)html+=`<section class="market-client-section" data-market-section-name="منتجات أخرى"><h4>منتجات أخرى</h4><div class="category-catalog-products">${legacy.map(card).join('')}</div></section>`;host.innerHTML=html||'<p class="hint">لا توجد منتجات متاحة في الأقسام الفرعية بعد.</p>';host.querySelectorAll('.category-catalog-main img').forEach(img=>img.addEventListener('error',()=>{const wrap=img.closest('.category-product-image-wrap');img.remove();wrap?.classList.remove('has-image');wrap?.classList.add('no-image')},{once:true}));host.querySelectorAll('[data-market-size]').forEach(sel=>sel.onchange=()=>{const id=sel.dataset.marketSize;categoryProductSizeSelections[id]=sel.value;const item=marketplaceCart.find(x=>x.id===id);if(item){item.sizeName=sel.value;syncMarketplaceLineToCart(item);persistMarketplaceCart();invalidateCouponPreview();renderCart()}syncCategoryProductSelections()});host.querySelectorAll('[data-market-product]').forEach(b=>b.onclick=()=>{const id=b.dataset.marketProduct,card=b.closest('[data-market-card]'),product=categoryCatalogProducts.find(x=>x.id===id),existing=marketplaceCart.find(item=>item.id===id);if(existing){marketplaceCart=marketplaceCart.filter(item=>item.id!==id);cart=cart.filter(line=>!(line.is_marketplace&&line.marketplace_product_id===id));delete categoryProductSelections[id];b.textContent='＋ اختار';card.classList.remove('selected');persistCart()}else{if(!product)return;const sizes=Array.isArray(product.sizes)?product.sizes:[],firstSize=sizes.find(v=>v.name===categoryProductSizeSelections[id])||sizes[0]||null,section=sections?.find(sec=>sec.id===product.section_id),sourceShop=categorySuggestedShops.find(sh=>sh.id===selectedCategorySuggestedShopId);const newItem={id:product.id,name:product.name,category:product.category,section_id:product.section_id||null,sectionName:section?.name||'منتجات أخرى',price:product.price==null?null:Number(product.price),sizes,sizeName:firstSize?.name||null,suggestedShopId:sourceShop?.id||null,suggestedShopName:sourceShop?.name||null,availabilityPolicy:sourceShop?(selectedCategoryAvailabilityPolicy||null):null,image_url:product.image_url||null};marketplaceCart.push(newItem);syncMarketplaceLineToCart(newItem);categoryProductSelections[id]=[];if(firstSize)categoryProductSizeSelections[id]=firstSize.name;b.textContent='✓ في السلة';card.classList.add('selected');if(product.price==null&&!firstSize)toast('المنتج ده ملوش سعر محدد حاليًا. المندوب هيجيبه من المحل، وبعد ما يعرف سعره هيبلغك بيه.')}persistMarketplaceCart();syncCategoryProductSelections();invalidateCouponPreview();renderCart()});host.querySelectorAll('[data-market-favorite]').forEach(b=>b.onclick=()=>toggleFavoriteMarketplaceProduct(b.dataset.marketFavorite));syncCategoryProductSelections()}
function populateMarketplaceCategoryOptions(){const values=[...new Set([...(homeCategories||[]).map(x=>x.category_value),...HOME_CATEGORY_TILES.map(x=>x.value),...shops.map(x=>x.category).filter(Boolean)])].filter(x=>x&&x!=='الكل');const options=values.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');const select=$('marketProductCategory');if(select){const current=select.value;select.innerHTML=options;select.value=values.includes(current)?current:(values[0]||'')}const suggestedSelect=$('marketSuggestedCategory');if(suggestedSelect){const current=suggestedSelect.value;suggestedSelect.innerHTML=options;suggestedSelect.value=values.includes(current)?current:(values[0]||'')}const menuSelect=$('marketMenuImagesCategory');if(menuSelect){const current=menuSelect.value;menuSelect.innerHTML=options;menuSelect.value=values.includes(current)?current:(values[0]||'')}const activitySelect=$('marketSectionActivity');if(activitySelect){const current=activitySelect.value;activitySelect.innerHTML=options;activitySelect.value=values.includes(current)?current:(values[0]||'')}}
let marketplaceSections=[],editingMarketplaceSectionId=null;
async function loadMarketplaceSections(){const {data,error}=await db.from('w_marketplace_sections').select('id,activity_category,name,image_url,is_active,sort_order').order('activity_category').order('sort_order').order('name');if(error){if($('marketSectionStatus'))$('marketSectionStatus').textContent='تعذر تحميل الأقسام الفرعية: '+error.message;return}marketplaceSections=data||[];refreshMarketplaceSectionSelects();renderMarketplaceSectionAdmin()}
function refreshMarketplaceSectionSelects(target='all'){const productActivity=$('marketProductCategory')?.value||'',menuActivity=$('marketMenuImagesCategory')?.value||productActivity,productSections=marketplaceSections.filter(x=>x.activity_category===productActivity&&x.is_active),menuSections=marketplaceSections.filter(x=>x.activity_category===menuActivity&&x.is_active);const fill=(select,rows)=>{if(!select)return;const old=select.value;select.innerHTML='<option value="">بدون قسم فرعي</option>'+rows.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');select.value=rows.some(x=>x.id===old)?old:''};if(target==='all'||target==='product')fill($('marketProductSection'),productSections);if(target==='all'||target==='menu')fill($('marketMenuSection'),menuSections)}
function renderMarketplaceSectionAdmin(){const host=$('marketSectionAdminList');if(!host)return;host.innerHTML=marketplaceSections.map(x=>`<article class="admin-row"><div class="meta"><b>${esc(x.name)}</b><small>${esc(x.activity_category)} · ${x.is_active?'ظاهر':'مخفي'}</small></div>${x.image_url?`<img src="${esc(x.image_url)}" alt="" style="width:52px;height:52px;object-fit:cover;border-radius:10px">`:''}<button type="button" class="secondary" data-section-edit="${esc(x.id)}">تعديل</button><button type="button" class="secondary" data-section-toggle="${esc(x.id)}" data-active="${!x.is_active}">${x.is_active?'إخفاء':'إظهار'}</button><button type="button" class="danger" data-section-delete="${esc(x.id)}">حذف</button></article>`).join('')||'<p class="hint">لم تتم إضافة أقسام فرعية بعد.</p>';host.querySelectorAll('[data-section-edit]').forEach(b=>b.onclick=async()=>{const x=marketplaceSections.find(y=>y.id===b.dataset.sectionEdit);if(!x)return;const name=$('marketSectionName'),activity=$('marketSectionActivity'),status=$('marketSectionStatus');if(name)name.value=x.name;if(activity)activity.value=x.activity_category;editingMarketplaceSectionId=x.id;if(status)status.textContent='تعديل القسم: يمكنك تغيير الاسم أو النشاط أو اختيار صورة جديدة ثم حفظ التعديل.';const save=$('marketSectionSave');if(save)save.textContent='حفظ تعديل القسم';refreshMarketplaceSectionSelects()});host.querySelectorAll('[data-section-toggle]').forEach(b=>b.onclick=async()=>{const {error}=await db.from('w_marketplace_sections').update({is_active:b.dataset.active==='true',updated_at:new Date().toISOString()}).eq('id',b.dataset.sectionToggle);if(error)return toast(error.message);await loadMarketplaceSections()});host.querySelectorAll('[data-section-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('حذف القسم الفرعي؟ المنتجات المرتبطة ستظل موجودة بدون قسم فرعي.'))return;const {error}=await db.from('w_marketplace_sections').delete().eq('id',b.dataset.sectionDelete);if(error)return toast(error.message);await loadMarketplaceSections();await loadAdminMarketplaceProducts()})}
async function addMarketplaceSection(){if(profile?.role!=='admin')return toast('غير مصرح.');const activity=$('marketSectionActivity')?.value,name=$('marketSectionName')?.value.trim(),file=$('marketSectionImage')?.files?.[0];if(!activity||!name)return toast('اختار نوع النشاط واكتب اسم القسم.');try{const payload={activity_category:activity,name,updated_at:new Date().toISOString()};if(file)payload.image_url=await uploadImage(file,'marketplace-sections');let result;if(editingMarketplaceSectionId)result=await db.from('w_marketplace_sections').update(payload).eq('id',editingMarketplaceSectionId);else result=await db.from('w_marketplace_sections').insert({...payload,is_active:true,created_by:user?.id||null});if(result.error)throw result.error;editingMarketplaceSectionId=null;$('marketSectionName').value='';$('marketSectionImage').value='';$('marketSectionSave').textContent='إضافة القسم الفرعي';$('marketSectionStatus').textContent='تم حفظ القسم الفرعي.';await loadMarketplaceSections();if($('marketProductCategory'))$('marketProductCategory').value=activity;if($('marketMenuImagesCategory'))$('marketMenuImagesCategory').value=activity;refreshMarketplaceSectionSelects('all');toast('تم حفظ القسم.')}catch(e){toast('تعذر حفظ القسم: '+(e.message||e))}}
function addMarketplaceProduct(){if(profile?.role!=='admin'||!user)return toast('غير مصرح بإضافة المنتجات.');const name=$('marketProductName')?.value.trim(),category=$('marketProductCategory')?.value,section_id=$('marketProductSection')?.value||null,priceRaw=$('marketProductPrice')?.value,price=priceRaw===''?null:Number(priceRaw),file=$('marketProductImage')?.files?.[0],parsedSizes=parseMarketplaceSizes($('marketProductSizes')?.value||'');if(parsedSizes.error)return toast(parsedSizes.error);if(!name)return toast('اكتب اسم المنتج.');if(!category)return toast('اختار النشاط.');if(section_id&&!marketplaceSections.some(x=>x.id===section_id&&x.activity_category===category))return toast('القسم الفرعي لا يتبع نوع النشاط المختار.');if(price!==null&&(!Number.isFinite(price)||price<0))return toast('اكتب سعرًا صحيحًا أو اتركه فارغًا.');(async()=>{const status=$('marketProductStatus');if(status)status.textContent='جارٍ إضافة المنتج...';let image_url=null;try{if(file)image_url=await uploadImage(file,'marketplace-products');const {data,error}=await db.from('w_marketplace_products').insert({name,category,section_id,price:parsedSizes.sizes.length?null:price,sizes:parsedSizes.sizes,image_url,is_active:true,sort_order:Date.now(),created_by:user.id}).select('id').single();if(error)throw error;$('marketProductName').value=$('marketProductPrice').value='';if($('marketProductSizes'))$('marketProductSizes').value='';$('marketProductImage').value='';if(status)status.textContent='تمت إضافة المنتج.';await loadAdminMarketplaceProducts();toast('تمت إضافة المنتج.')}catch(e){if(status)status.textContent='تعذر إضافة المنتج: '+(e.message||e);toast('تعذر إضافة المنتج: '+(e.message||e))}})()}
async function loadMarketplaceShopRequestSettings(){const host=$('marketShopRequestSettings');if(!host)return;const {data,error}=await db.from('w_marketplace_shop_settings').select('shop_id,show_request_panel');if(error){host.innerHTML='<p class="hint">تعذر تحميل إعدادات ظهور مربع الطلب. تأكد من تشغيل ملف SQL المرفق مرة واحدة في Supabase.</p>';return}marketplaceShopRequestSettings=Object.fromEntries((data||[]).map(x=>[x.shop_id,x.show_request_panel]));host.innerHTML=shops.map(sh=>{const enabled=marketplaceShopRequestSettings[sh.id]!==false;return `<label class="market-shop-request-setting"><span><b>${esc(sh.name)}</b><small>${esc(sh.category||'')}</small></span><span class="market-shop-switch"><input type="checkbox" data-market-shop-request-toggle="${esc(sh.id)}" ${enabled?'checked':''}><i>${enabled?'مفعل':'مخفي'}</i></span></label>`}).join('')||'<p class="hint">لا توجد محلات.</p>';host.querySelectorAll('[data-market-shop-request-toggle]').forEach(input=>input.onchange=async()=>{const shopId=input.dataset.marketShopRequestToggle,show_request_panel=input.checked;input.disabled=true;const {error:saveError}=await db.from('w_marketplace_shop_settings').upsert({shop_id:shopId,show_request_panel,updated_at:new Date().toISOString()},{onConflict:'shop_id'});input.disabled=false;if(saveError){input.checked=!show_request_panel;return toast('تعذر حفظ الإعداد: '+saveError.message)}marketplaceShopRequestSettings[shopId]=show_request_panel;const label=input.closest('.market-shop-switch')?.querySelector('i');if(label)label.textContent=show_request_panel?'مفعل':'مخفي';toast('تم حفظ ظهور مربع الطلب للمحل.');if(window.currentShopId===shopId){const panel=document.querySelector('#shopPage .custom-product-request-panel');if(panel)panel.hidden=!show_request_panel}})}
let marketplaceSuggestedShopRows=[];
async function loadMarketplaceCategorySuggestedShops(){const category=$('marketSuggestedCategory')?.value||'',host=$('marketSuggestedPlacesList'),status=$('marketSuggestedShopStatus');if(!category||!host)return;host.innerHTML='<p class="hint">جاري تحميل الترشيحات...</p>';const [{data,error},{data:setting,error:settingError}]=await Promise.all([db.from('w_marketplace_suggested_places').select('id,name,sort_order,is_active').eq('category',category).order('sort_order').order('name'),db.from('w_marketplace_suggested_category_settings').select('is_enabled').eq('category',category).maybeSingle()]);if(error){host.innerHTML='<p class="hint">تعذر تحميل المحلات المقترحة: '+esc(error.message)+'</p>';return}if(settingError){host.innerHTML='<p class="hint">تعذر تحميل إعداد ظهور المحلات لهذا القسم: '+esc(settingError.message)+'</p>';return}marketplaceSuggestedShopRows=data||[];const categoryEnabled=setting?.is_enabled!==false,enabledInput=$('marketSuggestedCategoryEnabled');if(enabledInput)enabledInput.checked=categoryEnabled;host.innerHTML=marketplaceSuggestedShopRows.map(x=>`<div class="admin-row"><div class="meta"><b>${esc(x.name)}</b><small>${x.is_active?'ظاهر للعملاء':'مخفي عن العملاء'}</small></div><button type="button" class="secondary" data-suggested-place-toggle="${esc(x.id)}" data-active="${!x.is_active}">${x.is_active?'إخفاء':'إظهار'}</button><button type="button" class="danger" data-suggested-place-delete="${esc(x.id)}">حذف</button></div>`).join('')||'<p class="hint">لم تضف محلات ترشيح لهذا القسم بعد.</p>';if(status)status.textContent=`${categoryEnabled?'مربع المحلات المرشحة مفعّل':'مربع المحلات المرشحة متوقف'} · ${marketplaceSuggestedShopRows.filter(x=>x.is_active).length} محل ظاهر في هذا القسم.`;host.querySelectorAll('[data-suggested-place-toggle]').forEach(b=>b.onclick=async()=>{const {error:updateError}=await db.from('w_marketplace_suggested_places').update({is_active:b.dataset.active==='true'}).eq('id',b.dataset.suggestedPlaceToggle);if(updateError)return toast('تعذر تحديث المحل: '+updateError.message);await loadMarketplaceCategorySuggestedShops()});host.querySelectorAll('[data-suggested-place-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('حذف اسم المحل من الترشيحات؟'))return;const {error:deleteError}=await db.from('w_marketplace_suggested_places').delete().eq('id',b.dataset.suggestedPlaceDelete);if(deleteError)return toast('تعذر حذف المحل: '+deleteError.message);await loadMarketplaceCategorySuggestedShops()})}
async function saveMarketplaceSuggestedCategoryVisibility(){if(profile?.role!=='admin')return toast('غير مصرح.');const category=$('marketSuggestedCategory')?.value||'',input=$('marketSuggestedCategoryEnabled');if(!category||!input)return toast('اختار القسم أولًا.');const is_enabled=input.checked;input.disabled=true;const {error}=await db.from('w_marketplace_suggested_category_settings').upsert({category,is_enabled,updated_by:user?.id||null,updated_at:new Date().toISOString()},{onConflict:'category'});input.disabled=false;if(error){input.checked=!is_enabled;return toast('تعذر حفظ إعداد القسم: '+error.message)}if(active===category){categorySuggestedShopsEnabled=is_enabled;if(!is_enabled)selectedCategorySuggestedShopId=null;renderCategorySuggestedShops()}toast(is_enabled?'تم إظهار المحلات المرشحة في هذا القسم.':'تم إخفاء مربع المحلات المرشحة في هذا القسم.');await loadMarketplaceCategorySuggestedShops()}
async function saveMarketplaceCategorySuggestedShops(){if(profile?.role!=='admin')return toast('غير مصرح.');const category=$('marketSuggestedCategory')?.value||'',input=$('marketSuggestedShopName'),name=input?.value.trim(),status=$('marketSuggestedShopStatus');if(!category)return toast('اختار نوع النشاط.');if(!name)return toast('اكتب اسم المحل اللي عايز ترشحه.');if(status)status.textContent='جاري حفظ اسم المحل...';const {error}=await db.from('w_marketplace_suggested_places').insert({category,name,created_by:user?.id||null,sort_order:marketplaceSuggestedShopRows.length});if(error){if(status)status.textContent=error.code==='23505'?'اسم المحل موجود بالفعل في ترشيحات القسم.':'تعذر حفظ المحل: '+error.message;return}if(input)input.value='';toast('تم إضافة المحل إلى الترشيحات.');await loadMarketplaceCategorySuggestedShops()}

async function loadAdminMarketplaceProducts(){
if(profile?.role!=='admin'||!$('marketProductAdminList'))return;
populateMarketplaceCategoryOptions();
if($('marketMenuShop'))$('marketMenuShop').innerHTML='<option value="">قائمة عامة بدون ربط بمحل</option>'+shops.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
if($('marketSuggestedCategory')&&!$('marketSuggestedCategory').value)$('marketSuggestedCategory').value=$('marketProductCategory')?.value||'';
await loadMarketplaceCategorySuggestedShops();await loadMarketplaceShopRequestSettings();await loadMarketplaceSections();
const {data,error}=await db.from('w_marketplace_products').select('id,name,category,section_id,price,image_url,is_active,sizes,sort_order').order('sort_order',{ascending:true}).order('created_at',{ascending:true});
const host=$('marketProductAdminList');if(error){host.innerHTML=`<p class="hint">تعذر تحميل المنتجات: ${esc(error.message)}</p>`;return}
const rows=data||[],activities=[...new Set(rows.map(x=>x.category).filter(Boolean))];
const renderRows=()=>{const activity=$('marketAdminActivityFilter')?.value||'',sectionId=$('marketAdminSectionFilter')?.value||'',query=String($('marketAdminProductSearch')?.value||'').trim().toLocaleLowerCase('ar');const filtered=rows.filter(x=>(!activity||x.category===activity)&&(!sectionId||(sectionId==='__none__'?!x.section_id:x.section_id===sectionId))&&(!query||x.name.toLocaleLowerCase('ar').includes(query)));const list=$('marketAdminFilteredProducts');if(!list)return;list.innerHTML=filtered.map(x=>{const sec=marketplaceSections.find(z=>z.id===x.section_id);return `<article class="admin-row market-sortable-product" draggable="true" data-market-admin-row="${esc(x.id)}"><button type="button" class="market-drag-handle" aria-label="اسحب لترتيب المنتج" title="اسحب لتغيير الترتيب">⠿</button><label class="checkline"><input type="checkbox" data-market-bulk-select="${esc(x.id)}"> تحديد</label><div class="meta"><b>${esc(x.name)}</b><small>${esc(x.category)}${sec?' · '+esc(sec.name):' · بدون قسم فرعي'} · ${esc(marketplaceProductPriceLabel(x))} · ${x.is_active?'ظاهر':'مخفي'}</small></div>${x.image_url?`<img src="${esc(x.image_url)}" alt="" style="width:58px;height:58px;object-fit:cover;border-radius:10px">`:''}<button type="button" class="secondary" data-market-edit="${esc(x.id)}">تعديل</button><label class="secondary" style="display:inline-block;padding:8px;border-radius:8px;cursor:pointer">تغيير الصورة<input type="file" accept="image/jpeg,image/png,image/webp" data-market-image="${esc(x.id)}" hidden></label><button type="button" class="secondary" data-market-toggle="${esc(x.id)}" data-active="${!x.is_active}">${x.is_active?'إخفاء':'إظهار'}</button><button type="button" class="danger" data-market-delete="${esc(x.id)}">حذف</button></article>`}).join('')||'<p class="hint">لا توجد منتجات في القسم أو البحث المختار.</p>';bindAdminRows();bindMarketplaceProductSorting(filtered,list);};
function bindMarketplaceProductSorting(filtered,list){let dragged=null;list.querySelectorAll('[data-market-admin-row]').forEach(row=>{row.addEventListener('dragstart',e=>{dragged=row;row.classList.add('is-dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',row.dataset.marketAdminRow)});row.addEventListener('dragend',()=>{row.classList.remove('is-dragging');list.querySelectorAll('.is-drop-target').forEach(x=>x.classList.remove('is-drop-target'));dragged=null});row.addEventListener('dragover',e=>{if(!dragged||dragged===row)return;e.preventDefault();const rect=row.getBoundingClientRect();const after=e.clientY>rect.top+rect.height/2;list.insertBefore(dragged,after?row.nextSibling:row);row.classList.add('is-drop-target')});row.addEventListener('dragleave',()=>row.classList.remove('is-drop-target'));row.addEventListener('drop',e=>{e.preventDefault();row.classList.remove('is-drop-target')})});if(!list.dataset.sortSaveBound){list.dataset.sortSaveBound='1';const save=document.createElement('button');save.type='button';save.className='primary market-save-order';save.textContent='حفظ ترتيب المنتجات';save.onclick=async()=>{if(profile?.role!=='admin')return toast('غير مصرح.');if(!activityInput.value||!sectionInput.value||searchInput.value.trim())return toast('اختار النشاط والقسم الفرعي (أو بدون قسم فرعي)، وامسح البحث قبل حفظ الترتيب حتى لا يتداخل ترتيب المنتجات.');const ordered=[...list.querySelectorAll('[data-market-admin-row]')].map((el,i)=>({id:el.dataset.marketAdminRow,sort_order:i+1}));if(!ordered.length)return toast('لا توجد منتجات لحفظ ترتيبها.');save.disabled=true;save.textContent='جارٍ حفظ الترتيب...';try{for(const item of ordered){const {error}=await db.from('w_marketplace_products').update({sort_order:item.sort_order}).eq('id',item.id);if(error)throw error}toast('تم حفظ ترتيب المنتجات وسيظهر للعملاء بنفس الترتيب.');await loadAdminMarketplaceProducts()}catch(e){toast('تعذر حفظ الترتيب: '+(e.message||e));save.disabled=false;save.textContent='حفظ ترتيب المنتجات'}};list.parentElement.insertBefore(save,list.nextSibling)}}
function bindAdminRows(){host.querySelectorAll('[data-market-edit]').forEach(b=>b.onclick=async()=>{const x=data.find(z=>z.id===b.dataset.marketEdit);if(!x)return;const name=prompt('اسم المنتج:',x.name);if(name===null)return;if(!name.trim())return toast('اسم المنتج مطلوب.');const priceRaw=prompt('السعر (اتركه فارغًا بدون سعر):',x.price??'');if(priceRaw===null)return;const price=priceRaw.trim()===''?null:Number(priceRaw);if(price!==null&&(!Number.isFinite(price)||price<0))return toast('السعر غير صحيح.');const sizesRaw=prompt('أحجام المنتج (كل سطر: الحجم = السعر). اتركه فارغًا لإزالة الأحجام:',marketplaceSizesText(x.sizes));if(sizesRaw===null)return;const parsedSizes=parseMarketplaceSizes(sizesRaw);if(parsedSizes.error)return toast(parsedSizes.error);const category=prompt('نوع النشاط:',x.category);if(category===null)return;const sectionOptions=marketplaceSections.filter(z=>z.activity_category===category&&z.is_active);const sectionLabel=sectionOptions.map(z=>z.id+' = '+z.name).join('\n');const sectionValue=prompt('معرف القسم الفرعي (اتركه فارغًا بدون قسم):\n'+sectionLabel,x.section_id||'');if(sectionValue===null)return;if(sectionValue&&!sectionOptions.some(z=>z.id===sectionValue))return toast('القسم الفرعي غير تابع لنوع النشاط.');const {error}=await db.from('w_marketplace_products').update({name:name.trim(),price:parsedSizes.sizes.length?null:price,sizes:parsedSizes.sizes,category,section_id:sectionValue||null}).eq('id',x.id);if(error)return toast(error.message);await loadAdminMarketplaceProducts()});
  host.querySelectorAll('[data-market-image]').forEach(input=>input.onchange=async()=>{const file=input.files?.[0];if(!file)return;try{const image_url=await uploadImage(file,'marketplace-products');const {error}=await db.from('w_marketplace_products').update({image_url}).eq('id',input.dataset.marketImage);if(error)throw error;toast('تم تحديث صورة المنتج.');await loadAdminMarketplaceProducts()}catch(e){toast('تعذر تحديث الصورة: '+(e.message||e))}});host.querySelectorAll('[data-market-toggle]').forEach(b=>b.onclick=async()=>{const {error}=await db.from('w_marketplace_products').update({is_active:b.dataset.active==='true'}).eq('id',b.dataset.marketToggle);if(error)return toast(error.message);loadAdminMarketplaceProducts()});host.querySelectorAll('[data-market-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('حذف المنتج؟'))return;const {error}=await db.from('w_marketplace_products').delete().eq('id',b.dataset.marketDelete);if(error)return toast(error.message);loadAdminMarketplaceProducts()})}
host.innerHTML=`<div class="market-admin-product-filters" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:8px 0 12px"><label>المطعم / النشاط<select id="marketAdminActivityFilter"><option value="">كل المطاعم والأنشطة</option>${activities.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('')}</select></label><label>القسم الفرعي<select id="marketAdminSectionFilter"><option value="">كل أقسام النشاط</option></select></label><label>بحث داخل القسم<input id="marketAdminProductSearch" type="search" placeholder="اكتب اسم المنتج"></label></div><div id="marketAdminFilteredProducts"></div>`;
const activityInput=$('marketAdminActivityFilter'),sectionInput=$('marketAdminSectionFilter'),searchInput=$('marketAdminProductSearch');
const updateSectionOptions=()=>{const activity=activityInput.value,sections=marketplaceSections.filter(x=>x.is_active&&(!activity||x.activity_category===activity));sectionInput.innerHTML='<option value="">كل أقسام النشاط</option>'+sections.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');};
activityInput.onchange=()=>{updateSectionOptions();renderRows()};sectionInput.onchange=renderRows;searchInput.oninput=renderRows;updateSectionOptions();renderRows();
}

async function applyMarketplaceBulkProductImage(){if(profile?.role!=='admin')return toast('غير مصرح.');const ids=[...document.querySelectorAll('[data-market-bulk-select]:checked')].map(x=>x.dataset.marketBulkSelect),file=$('marketBulkProductImage')?.files?.[0],status=$('marketBulkProductImageStatus');if(!ids.length)return toast('حدد منتجًا واحدًا على الأقل من القائمة.');if(!file)return toast('اختار الصورة التي تريد تطبيقها.');if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>5*1024*1024)return toast('الصورة لازم تكون JPG أو PNG أو WebP وبحد أقصى 5 ميجابايت.');try{if(status)status.textContent=`جاري رفع الصورة وتطبيقها على ${ids.length} منتج...`;const image_url=await uploadImage(file,'marketplace-products');const {error}=await db.from('w_marketplace_products').update({image_url}).in('id',ids);if(error)throw error;if(status)status.textContent=`تم تطبيق الصورة على ${ids.length} منتج.`;$('marketBulkProductImage').value='';toast(`تم تحديث صورة ${ids.length} منتج.`);await loadAdminMarketplaceProducts()}catch(e){if(status)status.textContent='تعذر تطبيق الصورة: '+(e.message||e);toast('تعذر تطبيق الصورة: '+(e.message||e))}}
async function applyMarketplaceBulkSizes(){if(profile?.role!=='admin')return toast('غير مصرح.');const ids=[...document.querySelectorAll('[data-market-bulk-select]:checked')].map(x=>x.dataset.marketBulkSelect),parsed=parseMarketplaceSizes($('marketBulkProductSizes')?.value||''),status=$('marketBulkProductSizesStatus');if(!ids.length)return toast('حدد المنتجات التي تريد تطبيق الأحجام عليها.');if(parsed.error)return toast(parsed.error);if(!parsed.sizes.length)return toast('اكتب حجمًا واحدًا على الأقل مع سعره.');try{if(status)status.textContent=`جاري تطبيق الأحجام على ${ids.length} منتج...`;const {error}=await db.from('w_marketplace_products').update({sizes:parsed.sizes,price:null}).in('id',ids);if(error)throw error;if(status)status.textContent=`تم تطبيق ${parsed.sizes.length} حجم على ${ids.length} منتج.`;toast(`تم تحديث أحجام ${ids.length} منتج.`);await loadAdminMarketplaceProducts()}catch(e){if(status)status.textContent='تعذر تطبيق الأحجام: '+(e.message||e);toast('تعذر تطبيق الأحجام: '+(e.message||e))}}
let marketMenuDraft=[];
async function marketplaceEdgeErrorMessage(error,fallback='تعذر إنشاء الصورة'){try{const context=error?.context;if(context&&typeof context.clone==='function'){const payload=await context.clone().json().catch(()=>null);if(payload?.error)return String(payload.error);if(payload?.message)return String(payload.message)}}catch(_){}return error?.message||fallback}
async function scanMarketplaceMenu(){const shopId=$('marketMenuShop')?.value||'',files=[...($('marketMenuImages')?.files||[])];if(!files.length)return toast('اختار صور القائمة الأول.');if(files.length>10)return toast('ارفع حتى 10 صفحات في المرة الواحدة.');const wantAiImages=window.confirm('بعد قراءة أسماء المنتجات والأسعار، هل تريد إنشاء صور توضيحية لكل منتج بالذكاء الاصطناعي؟\n\nاختيار «موافق» سيبدأ إنشاء الصور ويمكنك مراجعتها قبل الحفظ.\nاختيار «إلغاء» سيضيف المنتجات بدون صور.');if(shopId)await ensureShopSections(shopId);setBusy('marketMenuScan',true);$('marketMenuStatus').textContent='جاري قراءة القائمة...';marketMenuDraft=[];const detectedCatalogSections=new Set();try{for(let i=0;i<files.length;i++){const prepared=await prepareMenuImage(files[i]),imageBase64=await fileToBase64(prepared.file);const {data,error}=await db.functions.invoke('parse-menu',{body:{imageBase64,mimeType:'image/jpeg',shopId:shopId||null,activityCategory:$('marketMenuImagesCategory')?.value||$('marketProductCategory')?.value||''}});if(error)throw new Error(error.message||'تعذرت قراءة القائمة');if(!Array.isArray(data?.items))throw new Error(data?.error||'خدمة قراءة القائمة لم تُرجع منتجات.');(Array.isArray(data.categories)?data.categories:[]).forEach(name=>{const clean=String(name||'').trim().slice(0,80);if(clean&&clean!=='غير مصنف')detectedCatalogSections.add(clean)});marketMenuDraft.push(...data.items.map(x=>({name:String(x.name||''),price:x.price==null?'':String(x.price),needsReview:!String(x.name||'').trim()||!(Number(x.price)>0),generatedImage:null,useGeneratedImage:false,category:String(x.category||''),sectionId:null}))) }const activity=$('marketMenuImagesCategory')?.value||$('marketProductCategory')?.value||'';marketMenuDraft.map(x=>String(x.category||'').trim()).filter(Boolean).forEach(x=>detectedCatalogSections.add(x));if(activity&&detectedCatalogSections.size){const current=marketplaceSections.filter(x=>x.activity_category===activity),known=new Set(current.map(x=>String(x.name||'').toLocaleLowerCase('ar'))),missing=[...detectedCatalogSections].filter(name=>!known.has(name.toLocaleLowerCase('ar')));if(missing.length){const maxOrder=Math.max(-1,...current.map(x=>Number(x.sort_order)||0));const {error:sectionError}=await db.from('w_marketplace_sections').insert(missing.map((name,i)=>({activity_category:activity,name,is_active:true,sort_order:maxOrder+i+1,created_by:user?.id||null})));if(sectionError)throw new Error('تمت قراءة الأقسام لكن تعذر إنشاؤها: '+sectionError.message);await loadMarketplaceSections()}const rows=marketplaceSections.filter(x=>x.activity_category===activity&&x.is_active);marketMenuDraft.forEach(item=>{const match=rows.find(x=>x.name.toLocaleLowerCase('ar')===String(item.category||'').trim().toLocaleLowerCase('ar'));item.sectionId=match?.id||$('marketMenuSection')?.value||null})}renderMarketplaceMenuDraft();$('marketMenuStatus').textContent=`تم استخراج ${marketMenuDraft.length} صنف. راجع الأسماء والأسعار قبل الحفظ.`;if(wantAiImages){for(let i=0;i<marketMenuDraft.length;i++){const item=marketMenuDraft[i];if(!item.name.trim())continue;$('marketMenuStatus').textContent=`جاري إنشاء الصور التوضيحية... (${i+1} من ${marketMenuDraft.length})`;try{const {data,error}=await db.functions.invoke('generate-product-image',{body:{name:item.name,category:$('marketMenuImagesCategory')?.value||$('marketProductCategory')?.value||''}});if(error)throw new Error(await marketplaceEdgeErrorMessage(error));if(!data?.imageBase64)throw new Error(data?.error||'لم يتم استلام الصورة');item.generatedImage=data.imageBase64;item.generatedMimeType=data.mimeType||'image/png';item.useGeneratedImage=true}catch(imageError){item.imageError=imageError.message||'فشل إنشاء الصورة'}renderMarketplaceMenuDraft()}const success=marketMenuDraft.filter(x=>x.generatedImage).length;$('marketMenuStatus').textContent=`تم استخراج ${marketMenuDraft.length} صنف، وإنشاء ${success} صورة توضيحية. راجع الصور وحدد الصور التي تريد حفظها.`}}catch(e){$('marketMenuStatus').textContent='تعذر قراءة القائمة: '+(e.message||e)+' — تأكد من إعداد خدمة قراءة المنيو في Supabase.';toast('تعذر قراءة القائمة.')}finally{setBusy('marketMenuScan',false)}}
function renderMarketplaceMenuDraft(){const host=$('marketMenuRows');if(!host)return;const activity=$('marketMenuImagesCategory')?.value||$('marketProductCategory')?.value||'',sectionOptions=marketplaceSections.filter(x=>x.activity_category===activity&&x.is_active);host.innerHTML=marketMenuDraft.map((x,i)=>`<div class="menu-row" style="display:grid;grid-template-columns:1fr 110px minmax(120px,1fr) auto;gap:8px;align-items:center"><input data-market-menu-name="${i}" value="${esc(x.name)}" placeholder="اسم المنتج"><input data-market-menu-price="${i}" type="number" min="0" step="0.01" value="${esc(x.price)}" placeholder="السعر"><select data-market-menu-section="${i}"><option value="">بدون قسم فرعي</option>${sectionOptions.map(sec=>`<option value="${esc(sec.id)}" ${x.sectionId===sec.id?'selected':''}>${esc(sec.name)}</option>`).join('')}</select><button type="button" class="danger" data-market-menu-remove="${i}">حذف</button>${x.generatedImage?`<div style="grid-column:1/-1;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><img src="data:${esc(x.generatedMimeType||'image/png')};base64,${x.generatedImage}" alt="صورة توضيحية ${esc(x.name)}" style="width:92px;height:92px;object-fit:cover;border-radius:10px"><label class="checkline"><input type="checkbox" data-market-menu-use-image="${i}" ${x.useGeneratedImage?'checked':''}> استخدام الصورة عند الحفظ</label></div>`:x.imageError?`<small class="hint" style="grid-column:1/-1">تعذر إنشاء الصورة: ${esc(x.imageError)}</small>`:''}</div>`).join('')||'<p class="hint">لم تتم قراءة منتجات بعد.</p>';host.querySelectorAll('[data-market-menu-name]').forEach(el=>el.oninput=()=>marketMenuDraft[Number(el.dataset.marketMenuName)].name=el.value);host.querySelectorAll('[data-market-menu-price]').forEach(el=>el.oninput=()=>marketMenuDraft[Number(el.dataset.marketMenuPrice)].price=el.value);host.querySelectorAll('[data-market-menu-section]').forEach(el=>el.onchange=()=>marketMenuDraft[Number(el.dataset.marketMenuSection)].sectionId=el.value||null);host.querySelectorAll('[data-market-menu-use-image]').forEach(el=>el.onchange=()=>marketMenuDraft[Number(el.dataset.marketMenuUseImage)].useGeneratedImage=el.checked);host.querySelectorAll('[data-market-menu-remove]').forEach(el=>el.onclick=()=>{marketMenuDraft.splice(Number(el.dataset.marketMenuRemove),1);renderMarketplaceMenuDraft()})}
async function uploadGeneratedMarketplaceImage(base64,mime,index){const binary=atob(base64),bytes=new Uint8Array(binary.length);for(let j=0;j<binary.length;j++)bytes[j]=binary.charCodeAt(j);let file=new File([bytes],`ai-product-${Date.now()}-${index}.png`,{type:mime||'image/png'});try{if(typeof createImageBitmap==='function'){const bitmap=await createImageBitmap(file),scale=Math.min(1,1000/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext('2d');if(ctx){ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.82));if(blob&&blob.size){file=new File([blob],`ai-product-${Date.now()}-${index}.webp`,{type:'image/webp'})}}bitmap.close?.()}}catch(e){console.warn('AI image optimization skipped:',e)}return uploadImage(file,'marketplace-products')}
async function saveMarketplaceMenuDraft(){const category=$('marketMenuImagesCategory')?.value||$('marketProductCategory')?.value;if(!category)return toast('اختار القسم المستهدف للمنتجات.');const rows=marketMenuDraft.map(x=>({name:String(x.name||'').trim(),price:Number(x.price),section_id:x.sectionId||$('marketMenuSection')?.value||null}));if(!rows.length||rows.some(x=>!x.name||!Number.isFinite(x.price)||x.price<=0))return toast('راجع أسماء المنتجات وأسعارها قبل الحفظ.');const {data:inserted,error}=await db.from('w_marketplace_products').insert(rows.map((x,i)=>({...x,category,is_active:true,sort_order:Date.now()+i,created_by:user?.id||null}))).select('id');if(error)return toast('تعذر حفظ المنتجات: '+error.message);let imagesSaved=0,imagesFailed=0;for(let i=0;i<inserted.length;i++){const draft=marketMenuDraft[i];if(!draft?.generatedImage||!draft.useGeneratedImage)continue;try{const image_url=await uploadGeneratedMarketplaceImage(draft.generatedImage,draft.generatedMimeType,i);const {error:updateError}=await db.from('w_marketplace_products').update({image_url}).eq('id',inserted[i].id);if(updateError)throw updateError;imagesSaved++}catch(e){console.warn('Generated product image upload failed:',e);imagesFailed++}}marketMenuDraft=[];renderMarketplaceMenuDraft();$('marketMenuStatus').textContent=`تم حفظ المنتجات${imagesSaved?` وحفظ ${imagesSaved} صورة` :''}${imagesFailed?`، وتعذر حفظ ${imagesFailed} صورة` :''}.`;await loadAdminMarketplaceProducts();toast(`تم استيراد ${inserted.length} منتج${imagesSaved?` مع ${imagesSaved} صورة`:''}.`)}
function renderCategory(){const q=($('categorySearch')?.value||'').trim().toLowerCase();const rows=shops.filter(x=>(active==='الكل'||x.category===active)&&(!q||[x.name,x.description,x.address].some(v=>String(v||'').toLowerCase().includes(q))));$('categoryTitle').textContent=active;$('categoryShops').hidden=false;$('categorySearch').closest('.search').hidden=false;$('categoryShops').innerHTML=rows.map(shopCard).join('')||'<p class="muted">لا توجد محلات مطابقة حاليًا.</p>';bindShopButtons($('categoryShops'));refreshShopCardStatuses($('categoryShops'),rows)}
function menuProductCard(p){const fav=favoriteProductIds.has(p.id),vs=(p.variants||[]).filter(v=>v.is_available!==false),allGroups=p.optionGroups||[],groups=allGroups.filter(g=>(g.options||[]).some(o=>o.is_available!==false)),requiredUnavailable=allGroups.some(g=>Math.max(Number(g.min_select)||0,g.is_required?1:0)>0&&!(g.options||[]).some(o=>o.is_available!==false)),prices=[...vs.map(v=>Number(v.price)),...(vs.length?[]:[Number(p.price)])];
const from=Math.min(...prices.filter(Number.isFinite));
const hasChoices=vs.length>0||groups.length>0;
const deal=discountedProductPrice(p,from);
return `<article class="product">${p.image_url?`<img src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy" referrerpolicy="no-referrer">`:''}<b>${esc(p.name)}</b><small>${esc(p.description||'')}</small><p class="price">${hasChoices?'يبدأ من ':''}${deal.offer?`<del>${money(deal.original)}</del> <b>${money(deal.price)}</b> <small>عرض</small>`:money(Number.isFinite(from)?from:p.price)}</p>${groups.length?`<small class="hint">متاح ${groups.length} مجموعة إضافات</small>`:''}<div class="product-actions"><button data-add-product="${esc(p.id)}" ${requiredUnavailable?'disabled':''}>${requiredUnavailable?'غير متاح مؤقتًا':hasChoices?'اختيار الحجم والإضافات':'أضف للسلة'}</button><button type="button" class="secondary favorite-toggle" data-fav-product="${esc(p.id)}" aria-label="${fav?'إزالة من':'إضافة إلى'} المفضلة">${fav?'♥':'♡'}</button></div></article>`}
const shopOpenStateCache=new Map();
function cairoClockParts(date=new Date()){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',weekday:'short',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date),v=Object.fromEntries(parts.map(x=>[x.type,x.value])),days={Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6};return {day:days[v.weekday],date:`${v.year}-${v.month}-${v.day}`,minute:Number(v.hour)*60+Number(v.minute),iso:date.toISOString()}}
async function getShopOpenState(shopId,force=false){const key=String(shopId),cached=shopOpenStateCache.get(key);if(!force&&cached&&Date.now()-cached.checkedAt<20000)return cached;const pending=(window.enjazOpenStatePending||=new Map());if(!force&&pending.has(key))return pending.get(key);const request=(async()=>{try{const {data,error}=await db.rpc('w_get_shop_open_state',{p_shop_id:key});if(error)throw error;const result={isOpen:data===true,configured:true,checkedAt:Date.now()};shopOpenStateCache.set(key,result);return result}catch(error){console.warn('Shop opening hours check failed:',error);return {isOpen:false,configured:true,checkedAt:Date.now(),error:true}}})();pending.set(key,request);request.finally(()=>pending.delete(key));return request}
async function requireShopOpen(shopId){const state=await getShopOpenState(shopId,true);if(!state.isOpen){const shop=shops.find(x=>String(x.id)===String(shopId));toast(state.error?'تعذر التحقق من مواعيد المحل. حاول مرة أخرى.':`المحل ${shop?.name||''} مغلق حاليًا، لا يمكن إضافة منتجات أو إرسال طلب منه.`);return false}return true}
function bindMenuAddButtons(root){root.querySelectorAll('.shop-menu-product-image').forEach(img=>img.addEventListener('error',()=>img.remove(),{once:true}));
root.querySelectorAll('[data-add-product]').forEach(b=>b.onclick=async()=>{const p=products.find(x=>x.id===b.dataset.addProduct);if(!p||!await requireShopOpen(p.shop_id))return;openProductCustomize(b.dataset.addProduct)});
root.querySelectorAll('[data-fav-product]').forEach(b=>b.onclick=()=>toggleFavoriteProduct(b.dataset.favProduct))}
async function openProductCustomize(id){const p=products.find(x=>x.id===id);
if(!p)return toast('المنتج لم يعد متاحًا.');
if(!await requireShopOpen(p.shop_id))return;
if((p.optionGroups||[]).some(g=>Math.max(Number(g.min_select)||0,g.is_required?1:0)>0&&!(g.options||[]).some(o=>o.is_available!==false)))return toast('المنتج غير متاح مؤقتًا لأن إحدى مجموعات الاختيارات المطلوبة ليس بها اختيارات متاحة.');
const variants=(p.variants||[]).filter(v=>v.is_available!==false),groups=(p.optionGroups||[]).filter(g=>(g.options||[]).some(o=>o.is_available!==false)||Math.max(Number(g.min_select)||0,g.is_required?1:0)>0);
if(!variants.length&&!groups.length)return addCart(id,null,[]);
customizingProduct=p;
$('productCustomizeTitle').textContent=p.name;
$('productCustomizeBody').innerHTML=`${variants.length?`<section class="product-customize-group"><h4>اختار الحجم</h4><select id="customProductVariant"><option value="">اختار الحجم</option>${variants.map(v=>`<option value="${esc(v.id)}">${esc(v.name)} — ${money(v.price)}</option>`).join('')}</select></section>`:''}${groups.map(g=>{const opts=(g.options||[]).filter(o=>o.is_available!==false),min=Math.max(Number(g.min_select)||0,g.is_required?1:0),max=Math.max(0,Number(g.max_select)||0);
return `<section class="product-customize-group" data-custom-group="${esc(g.id)}" data-min="${min}" data-max="${max}"><h4>${esc(g.name)} ${min>0?'(مطلوب)':'(اختياري)'}</h4><p class="hint">${min===max?`اختار ${min}`:`اختار من ${min} إلى ${max}`}</p>${opts.map(o=>`<label class="product-customize-option"><span><b>${esc(o.name)}</b><small>${Number(o.extra_price)>0?' + '+money(o.extra_price):' بدون زيادة'}</small></span><input type="checkbox" data-custom-option="${esc(o.id)}" data-group-id="${esc(g.id)}" ${max===0?'disabled':''}></label>`).join('')||'<p class="hint">لا توجد اختيارات متاحة في المجموعة.</p>'}</section>`}).join('')}`;
$('productCustomizeModal').hidden=false;
updateProductCustomizePrice()}
function updateProductCustomizePrice(){if(!customizingProduct)return;
const p=customizingProduct;
const variants=(p.variants||[]).filter(v=>v.is_available!==false),variantId=$('customProductVariant')?.value||null;
const variant=variants.find(v=>v.id===variantId);
if(variants.length&&!variant){$('productCustomizePrice').textContent='اختار الحجم لمعرفة السعر النهائي.';
const pendingBtn=$('confirmProductCustomize');
if(pendingBtn)pendingBtn.textContent='اختار الحجم أولًا';
return}const base=Number(variant?.price??p.price);
const selected=[...document.querySelectorAll('#productCustomizeBody [data-custom-option]:checked')];
const extras=selected.reduce((sum,input)=>{const opt=(p.optionGroups||[]).flatMap(g=>g.options||[]).find(o=>o.id===input.dataset.customOption);
return sum+Number(opt?.extra_price||0)},0);
const deal=discountedProductPrice(p,base+extras);$('productCustomizePrice').textContent=deal.offer?'سعر القطعة: '+money(deal.price)+' بدل '+money(deal.original)+' — خصم العرض': 'سعر القطعة: '+money(base+extras);
const btn=$('confirmProductCustomize');
if(btn)btn.textContent='إضافة للسلة — '+money(deal.price)}
function closeProductCustomize(){if($('productCustomizeModal'))$('productCustomizeModal').hidden=true;
customizingProduct=null}
function confirmProductCustomize(){const p=customizingProduct;
if(!p)return;
const variants=(p.variants||[]).filter(v=>v.is_available!==false),variantId=$('customProductVariant')?.value||null;
if(variants.length&&!variantId)return toast('اختار حجم المنتج الأول.');
const selected=[...document.querySelectorAll('#productCustomizeBody [data-custom-option]:checked')];
for(const group of p.optionGroups||[]){const count=selected.filter(x=>x.dataset.groupId===group.id).length,min=Math.max(Number(group.min_select)||0,group.is_required?1:0),max=Math.max(0,Number(group.max_select)||0);
if(count<min||count>max)return toast(`راجع اختيارات مجموعة «${group.name}».`)}const snapshots=selected.map(input=>{const group=(p.optionGroups||[]).find(g=>g.id===input.dataset.groupId),option=(group?.options||[]).find(o=>o.id===input.dataset.customOption);
return option?{group_id:group.id,group_name:group.name,option_id:option.id,option_name:option.name,extra_price:Number(option.extra_price||0)}:null}).filter(Boolean);
addCart(p.id,variantId,snapshots);
closeProductCustomize()}
async function loadFavoriteIds(){favoriteProductIds=new Set();favoriteMarketplaceProductIds=new Set();
if(!user||!db)return;
const {data,error}=await db.from('w_favorites').select('product_id,marketplace_product_id').eq('user_id',user.id);
if(error){console.warn('Favorites could not load:',error.message);return}favoriteProductIds=new Set((data||[]).map(x=>x.product_id).filter(Boolean));favoriteMarketplaceProductIds=new Set((data||[]).map(x=>x.marketplace_product_id).filter(Boolean))}
async function toggleFavoriteProduct(productId){if(!user)return toast('سجّل الدخول لاستخدام المفضلة.');
const exists=favoriteProductIds.has(productId);
let q=db.from('w_favorites');
const result=exists?await q.delete().eq('user_id',user.id).eq('product_id',productId):await q.insert({user_id:user.id,product_id:productId});
if(result.error)return toast('تعذر تحديث المفضلة: '+result.error.message);
if(exists)favoriteProductIds.delete(productId);
else favoriteProductIds.add(productId);
document.querySelectorAll(`[data-fav-product=\"${CSS.escape(productId)}\"]`).forEach(b=>{b.textContent=exists?'♡':'♥';
b.setAttribute('aria-label',exists?'إضافة إلى المفضلة':'إزالة من المفضلة')});
if($('favoritesProducts')&&!$('favoritesPage').hidden)renderFavorites();const shopFav=$('menuCategoryTiles')?.querySelector('[data-menu-favorites]');if(shopFav){const count=products.filter(p=>p.shop_id===window.currentShopId&&favoriteProductIds.has(p.id)).length;shopFav.textContent=`♥ المفضلة (${count})`}if(window.shopFavoritesActive&&document.getElementById('shopPage')&&!document.getElementById('shopPage').hidden)openMenuFavorites();
toast(exists?'تمت الإزالة من المفضلة':'اتضاف للمفضلة')}
async function toggleFavoriteMarketplaceProduct(productId){if(!user)return toast('سجّل الدخول لاستخدام المفضلة.');const exists=favoriteMarketplaceProductIds.has(productId);const query=db.from('w_favorites');const result=exists?await query.delete().eq('user_id',user.id).eq('marketplace_product_id',productId):await query.insert({user_id:user.id,marketplace_product_id:productId});if(result.error)return toast('تعذر تحديث مفضلة المنتج: '+result.error.message);if(exists)favoriteMarketplaceProductIds.delete(productId);else favoriteMarketplaceProductIds.add(productId);document.querySelectorAll(`[data-market-favorite="${CSS.escape(productId)}"]`).forEach(b=>{b.textContent=exists?'♡':'♥';b.setAttribute('aria-label',exists?'إضافة للمفضلة':'إزالة من المفضلة')});if($('favoritesProducts')&&!$('favoritesPage').hidden)await renderFavorites();toast(exists?'تمت إزالة المنتج من المفضلة':'اتضاف المنتج للمفضلة')}
async function renderFavorites(){await ensureProductsByIds(favoriteProductIds);const rows=products.filter(p=>favoriteProductIds.has(p.id));
const {data:marketRows,error:marketError}=favoriteMarketplaceProductIds.size?await db.from('w_marketplace_products').select('id,name,category,section_id,price,image_url,sizes').in('id',[...favoriteMarketplaceProductIds]):{data:[],error:null};if(marketError)console.warn('Marketplace favorites unavailable:',marketError.message);const marketCards=(marketRows||[]).map(x=>`<article class="category-catalog-product"><div class="category-catalog-main">${x.image_url?`<span class="category-product-image-wrap has-image"><img src="${esc(x.image_url)}" alt="${esc(x.name)}" width="72" height="72" loading="lazy" referrerpolicy="no-referrer"></span>`:''}<div class="category-product-info"><b>${esc(x.name)}</b><small class="category-product-price">${esc(x.category)} · ${esc(marketplaceProductPriceLabel(x))}</small></div><button type="button" class="secondary category-product-favorite" data-market-favorite="${esc(x.id)}">♥</button><button type="button" class="secondary category-product-add" data-market-fav-add="${esc(x.id)}" aria-label="إضافة للسلة">＋</button></div></article>`).join('');$('favoritesProducts').innerHTML=`${rows.map(menuProductCard).join('')}${marketCards?`<h3>منتجات الأقسام</h3>${marketCards}`:''}`||'<p class="hint">لسه مفيش منتجات في المفضلة.</p>';bindMenuAddButtons($('favoritesProducts'));$('favoritesProducts').querySelectorAll('[data-market-favorite]').forEach(b=>b.onclick=()=>toggleFavoriteMarketplaceProduct(b.dataset.marketFavorite));$('favoritesProducts').querySelectorAll('[data-market-fav-add]').forEach(b=>b.onclick=async()=>{const id=b.dataset.marketFavAdd,{data,error}=await db.from('w_marketplace_products').select('id,name,category,section_id,price,image_url,sizes').eq('id',id).maybeSingle();if(error||!data)return toast('المنتج غير متاح حاليًا.');restoreMarketplaceCart();if(!marketplaceCart.some(x=>x.id===id)){const item={...data,sectionName:marketplaceSections.find(z=>z.id===data.section_id)?.name||'منتجات أخرى',sizeName:Array.isArray(data.sizes)&&data.sizes[0]?.name||null,sizes:Array.isArray(data.sizes)?data.sizes:[]};marketplaceCart.push(item);syncMarketplaceLineToCart(item);persistMarketplaceCart()}toast('تمت إضافة المنتج إلى سلة المشتريات العادية.');renderCart()})}
async function openFavorites(){if(!user)return toast('سجّل الدخول أولًا.');
await refresh();
await loadFavoriteIds();
renderFavorites();
showPage('favoritesPage')}
async function reorderPreviousOrder(orderId){if(!user)return toast('سجّل الدخول أولًا.');
const {data,error}=await db.from('w_order_items').select('product_id,product_name,quantity,variant_id,variant_name,selected_options').eq('order_id',orderId);
if(error)return toast('تعذر قراءة الطلب السابق: '+error.message);
const ids=[...new Set((data||[]).map(x=>x.product_id).filter(Boolean))];
if(!ids.length)return toast('الطلب السابق لا يحتوي منتجات متاحة لإعادة الطلب.');
const {data:available,error:productsError}=await db.from('w_products').select('id,name,price,shop_id,is_available,track_inventory,stock_quantity').in('id',ids).eq('is_available',true);
if(productsError)return toast('تعذر التحقق من المنتجات: '+productsError.message);
await ensureProductsByIds(ids);
const byId=new Map((available||[]).filter(p=>!p.track_inventory||Number(p.stock_quantity)>0).map(p=>[p.id,p]));
let added=0,missing=[];
for(const item of data||[]){const product=byId.get(item.product_id);
if(!product){missing.push(item.product_name);
continue}const variant=item.variant_id?productVariants.find(v=>v.id===item.variant_id&&v.product_id===product.id):null;
if(item.variant_id&&!variant){missing.push(item.product_name);
continue}const savedOptions=Array.isArray(item.selected_options)?item.selected_options:[];
const availableOptions=savedOptions.filter(saved=>(productOptionGroups.find(g=>g.id===saved.group_id)?.product_id===product.id)&&(productOptions.find(o=>o.id===saved.option_id&&o.is_available!==false)));
if(availableOptions.length!==savedOptions.length){missing.push(item.product_name);
continue}const normalizedOptions=availableOptions.map(saved=>({group_id:saved.group_id,group_name:saved.group_name,option_id:saved.option_id,option_name:saved.option_name,extra_price:Number(saved.extra_price||0)}));
const key=`${product.id}:${variant?.id||'base'}:${normalizedOptions.map(o=>o.option_id).sort().join(',')||'none'}`,line=cart.find(x=>(x.cart_key||`${x.id}:${x.variant_id||'base'}`)===key);
const qty=Math.max(1,Math.min(50,Number(item.quantity)||1));
if(line)line.qty=Math.min(50,line.qty+qty);
else{const base=Number(variant?.price??product.price),extra=normalizedOptions.reduce((sum,o)=>sum+o.extra_price,0),deal=discountedProductPrice(product,base+extra);
cart.push({id:product.id,name:product.name,price:deal.price,base_price:base+extra,shop_offer_id:deal.offer?.id||null,shop_offer_discount:deal.offer?Math.max(0,base+extra-deal.price):0,selected_options:normalizedOptions,variant_id:variant?.id||null,variant_name:variant?.name||null,cart_key:key,qty,shop_id:product.shop_id,shop_name:shops.find(x=>x.id===product.shop_id)?.name||'محل',customer_note:''})}added++}renderCart();
if(added){showPage('cartPage');
toast(`تمت إضافة ${added} صنف من الطلب السابق${missing.length?'، وبعض الأصناف لم تعد متاحة':''}.`)}else toast('كل منتجات الطلب السابق غير متاحة حاليًا.')}
function ensureShopMenuPresentationStyles(){if(document.getElementById('enjaz-shop-menu-presentation'))return;const style=document.createElement('style');style.id='enjaz-shop-menu-presentation';style.textContent=`.menu-all-group{display:grid;grid-template-columns:minmax(0,1fr);gap:9px;margin:0 0 16px}.menu-all-group-title{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:4px 0;padding:9px 11px;border-radius:11px;background:var(--soft,#fff3eb);color:var(--text,#34251e);font-size:15px}.menu-all-group-title small{font-size:11px;color:var(--muted,#766)}.menu-all-group-products{display:grid;grid-template-columns:minmax(0,1fr);gap:9px}`+`#menuCategoryProducts{display:grid;grid-template-columns:minmax(0,1fr);gap:9px}#menuCategoryProducts .shop-menu-product{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto;align-items:center;gap:7px 11px;direction:rtl;padding:10px;margin:0;border:1px solid var(--line,#eadfd8);border-radius:15px;background:var(--card,#fff);min-width:0;box-shadow:0 2px 8px #302a2510}#menuCategoryProducts .shop-menu-product.has-image{grid-template-columns:76px minmax(0,1fr)}#menuCategoryProducts .shop-menu-product-image{grid-column:1;grid-row:1;width:76px;height:76px;object-fit:cover;border-radius:11px;background:#f5eee8}#menuCategoryProducts .shop-menu-product-info{grid-column:1/-1;grid-row:1;min-width:0;text-align:right}#menuCategoryProducts .shop-menu-product.has-image .shop-menu-product-info{grid-column:2;grid-row:1;min-width:0;text-align:right}#menuCategoryProducts .shop-menu-product-info b{display:block;font-size:15px;line-height:1.5;overflow-wrap:anywhere}#menuCategoryProducts .shop-menu-product-info small{display:block;color:var(--muted,#766);font-size:12px;margin-top:3px;overflow-wrap:anywhere}#menuCategoryProducts .shop-menu-product-info .price{margin:6px 0 0;color:var(--ej-orange-deep,#a9471d);font-weight:800;font-size:15px}#menuCategoryProducts .shop-menu-product-actions{grid-column:1/-1;grid-row:2;display:flex;align-items:center;justify-content:flex-start;gap:8px;min-width:0}#menuCategoryProducts .shop-menu-product-actions [data-add-product]{padding:8px 14px;white-space:nowrap;font-size:13px}#menuCategoryProducts .shop-menu-product-actions .favorite-toggle{min-width:40px;padding:6px;font-size:19px}#menuCategoryTiles .menu-favorites-chip{font-weight:800;border:1px solid #e9a27d;background:#fff2e9;color:#9d431c}#menuCategoryTiles .menu-favorites-chip.active{background:#f36b2b;color:#fff;border-color:#f36b2b}html[data-theme='dark'] #menuCategoryProducts .shop-menu-product{background:#302a25;border-color:#5a4d43}@media(max-width:420px){#menuCategoryProducts .shop-menu-product.has-image{grid-template-columns:68px minmax(0,1fr)}#menuCategoryProducts .shop-menu-product{gap:7px 9px;padding:9px}#menuCategoryProducts .shop-menu-product-image{width:68px;height:68px}#menuCategoryProducts .shop-menu-product-info b{font-size:14px}#menuCategoryProducts .shop-menu-product-actions [data-add-product]{padding:8px 13px;font-size:12px}}`;style.textContent+=`#menuCategoryProducts .shop-menu-product{grid-template-columns:88px minmax(0,1fr)!important;min-height:112px!important;padding:12px!important;border-radius:16px!important;box-shadow:0 4px 14px #38271b0d!important}#menuCategoryProducts .shop-menu-product-image{width:88px!important;height:88px!important;border-radius:13px!important}#menuCategoryProducts .shop-menu-product-info{grid-column:2!important;grid-row:1!important}#menuCategoryProducts .shop-menu-product-info b{font-weight:800!important;display:-webkit-box!important;-webkit-line-clamp:2!important;-webkit-box-orient:vertical!important;overflow:hidden!important}#menuCategoryProducts .shop-menu-product-actions{grid-column:1/-1!important;grid-row:2!important}#menuCategoryProducts .shop-menu-product-actions [data-add-product]{border-radius:11px!important;font-weight:800!important;min-width:92px!important}@media(max-width:420px){#menuCategoryProducts .shop-menu-product{grid-template-columns:70px minmax(0,1fr)!important;min-height:100px!important;padding:9px!important}#menuCategoryProducts .shop-menu-product-image{width:70px!important;height:70px!important}}`;document.head.appendChild(style)}
function shopMenuProductCard(p){const fav=favoriteProductIds.has(p.id),vs=(p.variants||[]).filter(v=>v.is_available!==false),groups=(p.optionGroups||[]).filter(g=>(g.options||[]).some(o=>o.is_available!==false)),requiredUnavailable=(p.optionGroups||[]).some(g=>Math.max(Number(g.min_select)||0,g.is_required?1:0)>0&&!(g.options||[]).some(o=>o.is_available!==false)),prices=[...vs.map(v=>Number(v.price)),...(vs.length?[]:[Number(p.price)])],from=Math.min(...prices.filter(Number.isFinite)),hasChoices=vs.length>0||groups.length>0,deal=discountedProductPrice(p,from);return `<article class="shop-menu-product ${p.image_url?'has-image':''}">${p.image_url?`<img class="shop-menu-product-image" src="${esc(p.image_url)}" alt="${esc(p.name)}" width="76" height="76" loading="lazy" decoding="async" fetchpriority="low" referrerpolicy="no-referrer">`:''}<div class="shop-menu-product-info"><b>${esc(p.name)}</b>${p.description?`<small>${esc(p.description)}</small>`:''}<p class="price">${hasChoices?'يبدأ من ':''}${deal.offer?`<del>${money(deal.original)}</del> <b>${money(deal.price)}</b> <small>عرض</small>`:money(Number.isFinite(from)?from:p.price)}</p></div><div class="shop-menu-product-actions"><button type="button" class="product-add-button" data-add-product="${esc(p.id)}" ${requiredUnavailable?'disabled':''}>${requiredUnavailable?'غير متاح':hasChoices?'اختار':'＋ أضف'}</button><button type="button" class="secondary favorite-toggle" data-fav-product="${esc(p.id)}" aria-label="${fav?'إزالة من':'إضافة إلى'} المفضلة">${fav?'♥':'♡'}</button></div></article>`}
function openMenuFavorites(){if($('shopMenuSearch'))$('shopMenuSearch').value='';window.shopFavoritesActive=true;const list=products.filter(p=>p.shop_id===window.currentShopId&&favoriteProductIds.has(p.id));if($('menuCategoryTitle'))$('menuCategoryTitle').textContent='♥ المفضلة';const root=$('menuCategoryProducts');if(root){root.innerHTML=list.map(shopMenuProductCard).join('')||'<p class="muted">لسه مفيش منتجات مفضلة في المحل ده. اضغط ♡ على أي منتج عشان تضيفه هنا.</p>';bindMenuAddButtons(root)}document.querySelectorAll('[data-menu-category-open]').forEach(b=>{b.classList.remove('active');b.setAttribute('aria-selected','false')});const fav=$('menuCategoryTiles')?.querySelector('[data-menu-favorites]');if(fav){fav.classList.add('active');fav.setAttribute('aria-selected','true')}showPage('shopPage')}
function normalizeMenuSearch(value){return String(value||'').normalize('NFKC').toLocaleLowerCase('ar').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[\sـ]+/g,' ').trim()}
function renderShopMenuSearch(){const input=$('shopMenuSearch'),root=$('menuCategoryProducts');if(!root)return;const query=normalizeMenuSearch(input?.value);if(!query){if(window.shopFavoritesActive){const list=products.filter(p=>p.shop_id===window.currentShopId&&favoriteProductIds.has(p.id));if($('menuCategoryTitle'))$('menuCategoryTitle').textContent='♥ المفضلة';root.innerHTML=list.map(shopMenuProductCard).join('')||'<p class="muted">لسه مفيش منتجات مفضلة في المحل ده. اضغط ♡ على أي منتج عشان تضيفه هنا.</p>';bindMenuAddButtons(root);return}if(window.currentMenuCategory==='__all__'){const list=products.filter(p=>String(p.shop_id)===String(window.currentShopId));if($('menuCategoryTitle'))$('menuCategoryTitle').textContent='كل المنتجات';renderAllShopProductsGrouped(root,list);return}const active=window.currentMenuCategory||'غير مصنف';const list=products.filter(p=>String(p.shop_id)===String(window.currentShopId)&&(String(p.category||'غير مصنف')===String(active)||(!String(active).includes(SECTION_PATH_SEP)&&splitShopSection(p.category||'غير مصنف').parent===active)));if($('menuCategoryTitle'))$('menuCategoryTitle').textContent=active.replace(SECTION_PATH_SEP,' / ');root.innerHTML=list.map(shopMenuProductCard).join('')||'<p class="muted">لا توجد أصناف في هذا القسم حاليًا.</p>';bindMenuAddButtons(root);return}const list=products.filter(p=>String(p.shop_id)===String(window.currentShopId)&&[p.name,p.description,p.category].some(v=>normalizeMenuSearch(v).includes(query)));if($('menuCategoryTitle'))$('menuCategoryTitle').textContent=`نتائج البحث (${list.length})`;root.innerHTML=list.map(p=>`<div class="menu-search-result"><small class="menu-search-category">${esc(String(p.category||'غير مصنف').replace(SECTION_PATH_SEP,' / '))}</small>${shopMenuProductCard(p)}</div>`).join('')||'<p class="muted">لا توجد أصناف مطابقة للبحث.</p>';bindMenuAddButtons(root)}
function renderAllShopProductsGrouped(root,list){if(!root)return;const groups=new Map();list.forEach(p=>{const label=String(p.category||'غير مصنف').trim()||'غير مصنف';if(!groups.has(label))groups.set(label,[]);groups.get(label).push(p)});const shopId=String(window.currentShopId||''),categoryOrder=shopCategories.filter(c=>String(c.shop_id)===shopId).slice().sort((a,b)=>(Number(a.sort_order)||0)-(Number(b.sort_order)||0)),rank=new Map(categoryOrder.map((c,i)=>[String(c.name),i]));const ordered=[...groups.entries()].map((entry,index)=>({entry,index,rank:rank.has(entry[0])?rank.get(entry[0]):Number.MAX_SAFE_INTEGER})).sort((a,b)=>a.rank-b.rank||a.index-b.index).map(x=>x.entry);root.innerHTML=ordered.map(([label,items])=>`<section class="menu-all-group"><h4 class="menu-all-group-title">${esc(label.replace(SECTION_PATH_SEP,' / '))}<small>${items.length} صنف</small></h4><div class="menu-all-group-products">${items.map(shopMenuProductCard).join('')}</div></section>`).join('')||'<p class="muted">لا توجد منتجات مضافة لهذا المحل حتى الآن.</p>';bindMenuAddButtons(root)}
function scrollMenuChipIntoView(rail,chip){if(!rail||!chip)return;requestAnimationFrame(()=>{const railRect=rail.getBoundingClientRect(),chipRect=chip.getBoundingClientRect();if(chipRect.left<railRect.left||chipRect.right>railRect.right){const offset=chipRect.left-railRect.left-(rail.clientWidth-chipRect.width)/2;rail.scrollBy({left:offset,behavior:'smooth'})}})}
function openMenuAllProducts(){const input=$('shopMenuSearch');if(input)input.value='';window.shopFavoritesActive=false;window.currentMenuCategory='__all__';const list=products.filter(p=>String(p.shop_id)===String(window.currentShopId));if($('menuCategoryTitle'))$('menuCategoryTitle').textContent='كل المنتجات';renderAllShopProductsGrouped($('menuCategoryProducts'),list);const sub=$('menuSubcategoryTiles');if(sub){resetShopSubcategoryStrip(window.currentShopId||'')}document.querySelectorAll('[data-menu-category-open],[data-menu-subcategory-open]').forEach(b=>{b.classList.remove('active');b.setAttribute('aria-selected','false')});const all=$('menuCategoryTiles')?.querySelector('[data-menu-all]');if(all){all.classList.add('active');all.setAttribute('aria-selected','true');scrollMenuChipIntoView($('menuCategoryTiles'),all)}showPage('shopPage')}
function openMenuCategory(category){const input=$('shopMenuSearch');if(input)input.value='';window.shopFavoritesActive=false;window.currentMenuCategory=category;const list=products.filter(p=>String(p.shop_id)===String(window.currentShopId)&&(String(p.category||'غير مصنف')===String(category)||(!String(category).includes(SECTION_PATH_SEP)&&splitShopSection(p.category||'غير مصنف').parent===category)));if($('menuCategoryTitle'))$('menuCategoryTitle').textContent=category.replace(SECTION_PATH_SEP,' / ');$('menuCategoryProducts').innerHTML=list.map(shopMenuProductCard).join('')||'<p class="muted">لا توجد أصناف في هذا القسم حاليًا.</p>';bindMenuAddButtons($('menuCategoryProducts'));
 const scopedShopCategories=shopCategories.filter(c=>String(c.shop_id)===String(window.currentShopId));const selectedRow=scopedShopCategories.find(c=>c.name===category),parentRow=selectedRow?.parent_id?scopedShopCategories.find(c=>c.id===selectedRow.parent_id):selectedRow;const parentName=parentRow?.name||splitShopSection(category).parent;
 document.querySelectorAll('[data-menu-subcategory-open]').forEach(b=>{const selected=b.dataset.menuSubcategoryOpen===category;b.classList.toggle('active',selected);b.setAttribute('aria-selected',selected?'true':'false')});document.querySelectorAll('[data-menu-category-open]').forEach(b=>{const selected=b.dataset.menuCategoryOpen===parentName;b.classList.toggle('active',selected);b.setAttribute('aria-selected',selected?'true':'false')});const fav=$('menuCategoryTiles')?.querySelector('[data-menu-favorites]');if(fav){fav.classList.remove('active');fav.setAttribute('aria-selected','false')}const activeParent=$('menuCategoryTiles')?.querySelector('[data-menu-category-open].active');const activeChild=$('menuSubcategoryTiles')?.querySelector('[data-menu-subcategory-open].active');scrollMenuChipIntoView($('menuCategoryTiles'),activeParent);scrollMenuChipIntoView($('menuSubcategoryTiles'),activeChild);if(!$('shopPage')?.classList.contains('active'))showPage('shopPage')}
function enforceShopCategoryRail(rail,shopId,isSubcategory=false){if(!rail)return;rail.dataset.shopId=String(shopId||'');rail.classList.toggle('subcategory-strip',!!isSubcategory);rail.style.setProperty('display','flex','important');rail.style.setProperty('flex-direction','row','important');rail.style.setProperty('flex-wrap','nowrap','important');rail.style.setProperty('align-items',isSubcategory?'center':'stretch','important');rail.style.setProperty('justify-content','flex-start','important');rail.style.setProperty('gap',isSubcategory?'8px':'9px','important');rail.style.setProperty('width','100%','important');rail.style.setProperty('max-width','100%','important');rail.style.setProperty('min-width','0','important');rail.style.setProperty('overflow-x','auto','important');rail.style.setProperty('overflow-y','hidden','important');rail.style.setProperty('white-space','nowrap','important');rail.style.setProperty('direction','rtl','important');rail.style.setProperty('-webkit-overflow-scrolling','touch','important');rail.style.setProperty('overscroll-behavior-x','contain','important');rail.style.setProperty('touch-action','pan-x','important');rail.querySelectorAll(':scope > .menu-category-chip').forEach(chip=>{chip.style.setProperty('display','inline-flex','important');chip.style.setProperty('flex','0 0 auto','important');chip.style.setProperty('flex-direction',isSubcategory?'row':'column','important');chip.style.setProperty('align-items','center','important');chip.style.setProperty('justify-content','center','important');chip.style.setProperty('gap',isSubcategory?'7px':'5px','important');chip.style.setProperty('width','max-content','important');chip.style.setProperty('min-width',isSubcategory?'max-content':'0','important');chip.style.setProperty('max-width','78vw','important');chip.style.setProperty('min-height',isSubcategory?'40px':'0','important');chip.style.setProperty('padding',isSubcategory?'8px 15px':'','important');chip.style.setProperty('border-radius',isSubcategory?'999px':'','important');chip.style.setProperty('white-space','nowrap','important');chip.style.setProperty('box-shadow','none','important')})}
function resetShopSubcategoryStrip(shopId=''){
 const sub=$('menuSubcategoryTiles');
 if(!sub)return;
 sub.replaceChildren();
 sub.dataset.shopId=String(shopId||'');
 sub.hidden=true;
 sub.setAttribute('aria-hidden','true');
 sub.scrollLeft=0;
 sub.style.setProperty('display','none','important');
}
function openMenuMainCategory(parentId){
 const shopId=String(window.currentShopId||''),sub=$('menuSubcategoryTiles');
 if(!shopId||!sub)return;
 // Parent identity is its database ID, never its display name. This prevents
 // children from being associated with a different parent when labels repeat
 // or when the menu is refreshed while another shop is opening.
 resetShopSubcategoryStrip(shopId);
 const scoped=shopCategories.filter(c=>String(c.shop_id)===shopId);
 const parent=scoped.find(c=>!c.parent_id&&String(c.id)===String(parentId));
 const exactParentId=parent?String(parent.id):'';
 const children=exactParentId?scoped.filter(c=>c.parent_id!=null&&String(c.parent_id)===exactParentId):[];
 if(children.length){
  sub.innerHTML=children.sort((a,b)=>(Number(a.sort_order)||0)-(Number(b.sort_order)||0)).map(child=>{
   const childName=splitShopSection(child.name).child||child.name;
   const count=products.filter(p=>String(p.shop_id)===shopId&&String(p.category||'')===String(child.name)).length;
   return `<button type="button" role="tab" aria-selected="false" class="menu-category-chip menu-subcategory-chip" data-menu-subcategory-open="${esc(child.name)}" data-menu-subcategory-id="${esc(child.id)}" data-menu-parent-id="${esc(exactParentId)}"><b>${esc(childName)}</b><small>${count} صنف</small></button>`;
  }).join('');
  sub.hidden=false;
  sub.setAttribute('aria-hidden','false');
  sub.style.removeProperty('display');
  enforceShopCategoryRail(sub,shopId,true);
  sub.scrollLeft=0;
  sub.querySelectorAll('[data-menu-subcategory-open]').forEach(b=>b.onclick=()=>{
   if(String(window.currentShopId)!==shopId||String(sub.dataset.shopId)!==shopId||String(b.dataset.menuParentId)!==exactParentId)return;
   const currentParent=shopCategories.find(c=>String(c.id)===String(b.dataset.menuParentId)&&String(c.shop_id)===shopId&&!c.parent_id);
   const currentChild=shopCategories.find(c=>String(c.id)===String(b.dataset.menuSubcategoryId)&&String(c.shop_id)===shopId&&String(c.parent_id)===exactParentId);
   if(currentParent&&currentChild)openMenuCategory(currentChild.name);
  });
 }
 if(parent)openMenuCategory(parent.name);
 document.querySelectorAll('#menuCategoryTiles [data-menu-category-open]').forEach(b=>{
  const active=String(b.dataset.menuCategoryId)===exactParentId;
  b.classList.toggle('active',active);
  b.setAttribute('aria-selected',active?'true':'false');
  if(active)scrollMenuChipIntoView($('menuCategoryTiles'),b);
 });
}
function restoreShopMenuSelection(category){if(!category||category==='__all__')return;const value=String(category),row=shopCategories.find(c=>String(c.shop_id)===String(window.currentShopId)&&String(c.name)===value),parentId=row?.parent_id||row?.id;if(parentId)openMenuMainCategory(parentId);if(row?.parent_id)openMenuCategory(value)}

function customRequestStatusLabel(status){return ({pending:'بانتظار رد المحل',quoted:'تم إرسال السعر — في انتظار موافقتك',unavailable:'المنتج غير متوفر حاليًا',declined:'رفضت العرض',ordered:'تم إنشاء طلب التوصيل'})[status]||status||'—'}
async function loadCustomerCustomProductRequests(shopId){const host=$('customerCustomProductRequests');if(!host)return;if(!user){host.innerHTML='<p class="hint">سجّل الدخول عشان تتابع طلبات المنتجات اللي أرسلتها للمحل.</p>';return}host.innerHTML='<p class="hint">جاري تحميل طلباتك…</p>';const {data,error}=await db.from('w_custom_product_requests').select('id,product_name,details,quantity,image_url,status,quoted_unit_price,merchant_note,created_at,quoted_at,order_id').eq('shop_id',shopId).eq('customer_id',user.id).order('created_at',{ascending:false}).limit(20);if(error){host.innerHTML=`<p class="hint">تعذر تحميل الطلبات: ${esc(error.message)}. تأكد من تشغيل تحديث قاعدة البيانات.</p>`;return}host.innerHTML=(data||[]).map(r=>`<article class="custom-request-card"><b>${esc(r.product_name)}</b><p>${esc(r.details||'بدون تفاصيل')} · الكمية: ${Number(r.quantity||1)}</p>${r.image_url?`<a href="${esc(r.image_url)}" target="_blank" rel="noopener noreferrer"><img src="${esc(r.image_url)}" alt="صورة المنتج المطلوب" loading="lazy"></a>`:''}<span class="custom-request-status">${esc(customRequestStatusLabel(r.status))}</span>${r.status==='quoted'?`<p><b>سعر القطعة: ${money(r.quoted_unit_price)}</b><br><b>إجمالي المنتجات: ${money(Number(r.quoted_unit_price)*Number(r.quantity))}</b></p>${r.merchant_note?`<p class="hint">رد المحل: ${esc(r.merchant_note)}</p>`:''}<div class="request-actions"><button class="primary" type="button" data-custom-request-order="${esc(r.id)}">موافق — اطلبه</button><button class="secondary" type="button" data-custom-request-decline="${esc(r.id)}">مش موافق</button></div>`:r.status==='ordered'?`<p class="hint">رقم الطلب: ${r.order_id?orderCode(r.order_id):'تم التسجيل'}</p>`:r.merchant_note?`<p class="hint">${esc(r.merchant_note)}</p>`:''}<small class="hint">${new Date(r.created_at).toLocaleString('ar-EG')}</small></article>`).join('')||'<p class="hint">لسه ما بعتش طلبات منتجات للمحل ده.</p>';host.querySelectorAll('[data-custom-request-order]').forEach(b=>b.onclick=()=>openCustomRequestOrder(b.dataset.customRequestOrder));host.querySelectorAll('[data-custom-request-decline]').forEach(b=>b.onclick=()=>declineCustomProductRequest(b.dataset.customRequestDecline))}
async function submitCustomerCustomProductRequest(){if(!db)return toast('إعداد قاعدة البيانات غير مكتمل.');if(!user)return toast('سجّل الدخول الأول عشان تبعت طلب منتج.');const shopId=window.currentShopId,name=$('customerCustomProductName')?.value.trim()||'',details=$('customerCustomProductDetails')?.value.trim()||'',quantity=Number($('customerCustomProductQty')?.value||1),file=$('customerCustomProductImage')?.files?.[0];if(!shopId)return toast('افتح صفحة المحل الأول.');if(name.length<2||name.length>140)return toast('اكتب اسم المنتج بشكل صحيح.');if(!Number.isInteger(quantity)||quantity<1||quantity>50)return toast('الكمية لازم تكون من 1 إلى 50.');if(details.length>700)return toast('التفاصيل طويلة أكثر من اللازم.');if(file&&(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>5*1024*1024))return toast('الصورة لازم تكون JPG أو PNG أو WebP وبحد أقصى 5 ميجابايت.');const btn=$('customerCustomProductSubmit'),status=$('customerCustomProductStatus');if(btn)btn.disabled=true;if(status)status.textContent='جارٍ إرسال الطلب…';try{let image_url=null;if(file)image_url=await uploadImage(file,`custom-product-requests/${user.id}`);const {data,error}=await db.rpc('w_customer_create_custom_product_request',{p_shop_id:shopId,p_product_name:name,p_details:details||null,p_quantity:quantity,p_image_url:image_url});if(error)throw error;if($('customerCustomProductName'))$('customerCustomProductName').value='';if($('customerCustomProductDetails'))$('customerCustomProductDetails').value='';if($('customerCustomProductQty'))$('customerCustomProductQty').value='1';if($('customerCustomProductImage'))$('customerCustomProductImage').value='';if(status)status.textContent='وصل طلبك للمحل. هتلاقي رد صاحب المحل هنا أول ما يحدد السعر والتوفر.';toast('تم إرسال طلب المنتج للمحل بنجاح.');await loadCustomerCustomProductRequests(shopId)}catch(e){if(status)status.textContent='تعذر إرسال الطلب: '+(e.message||'خطأ غير معروف');toast('تعذر إرسال طلب المنتج: '+(e.message||''))}finally{if(btn)btn.disabled=false}}
async function declineCustomProductRequest(id){if(!confirm('متأكد إنك مش موافق على عرض السعر؟'))return;const {error}=await db.rpc('w_customer_decline_custom_product_request',{p_request_id:id});if(error)return toast('تعذر رفض العرض: '+error.message);toast('تم رفض عرض السعر.');await loadCustomerCustomProductRequests(window.currentShopId)}
function openCustomRequestOrder(id){const host=$('customRequestOrderModal');if(!host)return;const zone=$('customRequestDeliveryZone');if(zone)zone.innerHTML='<option value="">اختار البلد / القرية</option>'+zones.map(z=>`<option value="${esc(z.id)}">${esc(z.name)} — توصيل ${money(z.delivery_fee)}</option>`).join('');if(zone&&selectedZoneId)zone.value=selectedZoneId;if($('customRequestDeliveryAddress')&&$('address')?.value)$('customRequestDeliveryAddress').value=$('address').value;const reqHost=$('customerCustomProductRequests'),card=[...(reqHost?.querySelectorAll('[data-custom-request-order]')||[])].find(b=>b.dataset.customRequestOrder===id)?.closest('.custom-request-card');if(card&&$('customRequestOrderSummary'))$('customRequestOrderSummary').textContent=card.querySelector('b')?.textContent+' — '+(card.querySelector('p b')?.textContent||'السعر حسب عرض المحل');pendingCustomRequestOrderId=id;updateCustomRequestOrderTotal();host.hidden=false}
function updateCustomRequestOrderTotal(){const zone=zones.find(z=>z.id===$('customRequestDeliveryZone')?.value),el=$('customRequestOrderTotal');if(el)el.textContent=zone?`رسوم التوصيل: ${money(zone.delivery_fee)} — هتُضاف على قيمة المنتج.`:'اختار القرية عشان نوضح رسوم التوصيل.'}
async function confirmCustomRequestOrder(){if(!pendingCustomRequestOrderId||!user)return toast('سجّل الدخول الأول.');const address=$('customRequestDeliveryAddress')?.value.trim()||'',zoneId=$('customRequestDeliveryZone')?.value||'';if(address.length<5)return toast('اكتب عنوان توصيل واضح.');if(!zoneId)return toast('اختار البلد أو القرية.');const btn=$('customRequestOrderConfirm');if(btn)btn.disabled=true;try{const {data,error}=await db.rpc('w_customer_order_custom_product_request',{p_request_id:pendingCustomRequestOrderId,p_address:address,p_zone_id:zoneId});if(error)throw error;$('customRequestOrderModal').hidden=true;pendingCustomRequestOrderId=null;toast(`تم إنشاء طلبك بنجاح. رقم الطلب ${orderCode(data)}`);await loadCustomerCustomProductRequests(window.currentShopId);await loadMyOrders()}catch(e){toast('تعذر إنشاء الطلب: '+(e.message||''))}finally{if(btn)btn.disabled=false}}
async function openShop(id){const openRequest=window.enjazOpenShopRequest=(Number(window.enjazOpenShopRequest)||0)+1;window.currentShopId=id;window.currentMenuCategory='__all__';window.shopFavoritesActive=false;resetShopSubcategoryStrip(id);window.shopReturnPage=document.getElementById('categoryPage').hidden?'homePage':'categoryPage';const shop=shops.find(x=>String(x.id)===String(id));if(!shop){console.warn('Shop not found for product view:',id);toast('المحل غير متاح حاليًا. حدّث الصفحة وحاول مرة أخرى.');return}window.currentShopId=String(id);const fromPage=document.querySelector('.page.active')?.id,openingState=await getShopOpenState(id);if(openRequest!==window.enjazOpenShopRequest||document.querySelector('.page.active')?.id!==fromPage)return;if(profile?.role!=='admin'&&(!openingState||openingState.error||!openingState.isOpen)){toast(openingState?.error?'تعذر التأكد من حالة المحل. حاول مرة أخرى.':'المحل مغلق حاليًا ومش متاح لعرض المنتجات.');return}$('catalogTitle').innerHTML=`${esc(shop.name)}<small class="shop-details">جاري التحميل…</small>`;$('menuCategoryTiles').innerHTML='';$('menuPopular')?.remove();if($('products'))$('products').innerHTML='';showPage('shopPage');
 const shopSettingPromise=marketplaceShopRequestSettings[id]===undefined?db.from('w_marketplace_shop_settings').select('show_request_panel').eq('shop_id',id).maybeSingle().then(setting=>{if(!setting.error&&setting.data)marketplaceShopRequestSettings[id]=setting.data.show_request_panel}):Promise.resolve();
 if($('shopMenuSearch'))$('shopMenuSearch').value='';$('catalogTitle').innerHTML=`${shop.cover_image_url?`<img class="shop-cover-image" src="${esc(shop.cover_image_url)}" alt="غلاف ${esc(shop.name)}" loading="lazy">`:''}${esc(shop.name)}<small class="shop-details">${esc(shop.description||'')}${shop.address?' · '+esc(shop.address):''}${shop.phone?' · '+esc(shop.phone):''} · <b class="${openingState.isOpen?'shop-open-status':'shop-closed-status'}">${openingState.isOpen?'مفتوح الآن':'مغلق حاليًا'}</b></small>`;
 const shopOffersBox=$('shopOffersInShop');if(shopOffersBox){const relevant=shopOffers.filter(o=>o.shop_id===id);shopOffersBox.hidden=!relevant.length;shopOffersBox.innerHTML=relevant.map(o=>`<article class="offer-card shop-inline-offer">${o.image_url?`<img src="${esc(o.image_url)}" alt="" loading="lazy">`:''}<div class="offer-card-copy"><b>${esc(o.title||'عرض من المطعم')}</b><strong>${esc(offerDiscountText(o))}</strong>${o.description?`<p>${esc(o.description)}</p>`:''}</div></article>`).join('')}
 await Promise.all([ensureShopProducts(id),shopSettingPromise,loadCustomerShopSuggestedPlaces(id),ensureShopSections(id,()=>openRequest===window.enjazOpenShopRequest&&String(window.currentShopId)===String(id))]);if(openRequest!==window.enjazOpenShopRequest||String(window.currentShopId)!==String(id)||document.querySelector('.page.active')?.id!=='shopPage')return;const requestPanel=document.querySelector('#shopPage .custom-product-request-panel');if(requestPanel)requestPanel.hidden=marketplaceShopRequestSettings[id]===false;ensureShopMenuPresentationStyles();window.shopFavoritesActive=false;const list=products.filter(p=>String(p.shop_id)===String(id)),saved=shopCategories.filter(c=>String(c.shop_id)===String(id)).sort((a,b)=>a.sort_order-b.sort_order),parents=saved.filter(c=>!c.parent_id&&(c.name!=='غير مصنف'||list.some(p=>(p.category||'غير مصنف')==='غير مصنف')));
 $('menuCategoryTiles').innerHTML=`<button type="button" role="tab" aria-selected="true" class="menu-category-chip active" data-menu-all>الكل <small>${list.length} صنف</small></button>`+parents.map(parent=>{const count=list.filter(p=>splitShopSection(p.category||'غير مصنف').parent===parent.name).length;return `<button type="button" role="tab" aria-selected="false" class="menu-category-chip" data-menu-category-open="${esc(parent.name)}" data-menu-category-id="${esc(parent.id)}">${parent.image_url?`<img class="menu-category-image" src="${esc(parent.image_url)}" alt="" loading="lazy">`:''}<b>${esc(parent.name)}</b><small>${count} صنف</small></button>`}).join('');
 enforceShopCategoryRail($('menuCategoryTiles'),id);resetShopSubcategoryStrip(id);document.querySelectorAll('#menuCategoryTiles [data-menu-category-open]').forEach(b=>b.onclick=()=>{if(String(window.currentShopId)!==String(id)||String($('menuCategoryTiles')?.dataset.shopId)!==String(id))return;openMenuMainCategory(b.dataset.menuCategoryId)});$('menuCategoryTiles')?.querySelector('[data-menu-all]')?.addEventListener('click',openMenuAllProducts);openMenuAllProducts();loadCustomerCustomProductRequests(id);enjazLoadPopular(id)}
function addCart(id,variantId=null,selectedOptions=[]){const p=products.find(x=>x.id===id);
if(!p)return;const openState=shopOpenStateCache.get(String(p.shop_id));if(openState&&openState.isOpen===false){toast('المحل مغلق حاليًا، لا يمكن إضافة منتجات منه.');return}
const v=variantId?(productVariants.find(x=>x.id===variantId&&x.product_id===id)||(p.variants||[]).find(x=>x.id===variantId)):null;
if(variantId&&!v)return toast('الحجم لم يعد متاحًا.');
const normalized=(selectedOptions||[]).map(o=>({group_id:o.group_id,group_name:o.group_name,option_id:o.option_id,option_name:o.option_name,extra_price:Number(o.extra_price||0)})).sort((a,b)=>String(a.option_id).localeCompare(String(b.option_id)));
const extra=normalized.reduce((sum,o)=>sum+o.extra_price,0),base=Number(v?.price??p.price),deal=discountedProductPrice(p,base+extra),key=`${id}:${v?.id||'base'}:${normalized.map(o=>o.option_id).join(',')||'none'}`,line=cart.find(x=>(x.cart_key||`${x.id}:${x.variant_id||'base'}`)===key);
if(line)line.qty++;
else cart.push({id:p.id,name:p.name,price:deal.price,base_price:base+extra,shop_offer_id:deal.offer?.id||null,shop_offer_discount:deal.offer?Math.max(0,base+extra-deal.price):0,selected_options:normalized,variant_id:v?.id||null,variant_name:v?.name||null,cart_key:key,qty:1,shop_id:p.shop_id,shop_name:shops.find(s=>s.id===p.shop_id)?.name||'محل',customer_note:''});
const addedLine=cart.find(x=>(x.cart_key||`${x.id}:${x.variant_id||'base'}`)===key),suggestion=window.currentShopSuggestedSelection;if(addedLine&&suggestion&&String(suggestion.ownerShopId)===String(p.shop_id)){addedLine.suggested_shop_id=suggestion.id;addedLine.suggested_shop_name=suggestion.name;addedLine.availability_policy=suggestion.policy||null}
renderCart();
toast('اتضاف للسلة')}
function cartCouponSignature(){return JSON.stringify(cart.map(x=>({is_marketplace:!!x.is_marketplace,id:String(x.is_marketplace?(x.marketplace_product_id||x.id):x.id),variant_id:x.variant_id||null,marketplace_size_name:x.marketplace_size_name||null,option_ids:(x.selected_options||[]).map(o=>o.option_id).sort(),qty:Number(x.qty)})).sort((a,b)=>(a.is_marketplace+'|'+a.id+'|'+(a.variant_id||'')+'|'+(a.marketplace_size_name||'')).localeCompare(b.is_marketplace+'|'+b.id+'|'+(b.variant_id||'')+'|'+(b.marketplace_size_name||''))))}
function invalidateCouponPreview(){couponPreview=null;
if($('couponStatus'))$('couponStatus').textContent='تغيّرت السلة؛ أعد تطبيق الكوبون لمراجعة الخصم.'}
function cartNoteChoices(line){if(line.is_marketplace)return [];const category=shops.find(s=>String(s.id)===String(line.shop_id))?.category||'';if(category==='صيدليات'||category==='سوبر ماركت')return [];const product=products.find(p=>String(p.id)===String(line.id));if(category==='كافيهات'||/مشروب|عصير|عصاير|قهوه|قهوة|شاي|بيبسي|كولا|سموذي|ميلك/.test(`${line.name||''} ${product?.category||''}`))return ['ساقع','سخن'];if(category==='حلويات'||category==='مخابز'||category==='أخرى')return [];return ['حار','من غير شطة']}
function cartNoteChips(line){const choices=cartNoteChoices(line);if(!choices.length)return '';const parts=String(line.customer_note||'').split('، '),key=esc(line.cart_key||`${line.id}:${line.variant_id||'base'}`);return `<div class="note-chips">${choices.map(c=>`<button type="button" class="note-chip${parts.includes(c)?' on':''}" data-note-chip="${key}" data-value="${c}" aria-pressed="${parts.includes(c)}">${c}</button>`).join('')}</div>`}
function toggleCartNote(button){const line=cart.find(x=>(x.cart_key||`${x.id}:${x.variant_id||'base'}`)===button.dataset.noteChip);if(!line)return;const value=button.dataset.value,group=cartNoteChoices(line),parts=String(line.customer_note||'').split('، ').filter(Boolean),active=parts.includes(value),rest=parts.filter(p=>!group.includes(p));line.customer_note=(active?rest:[value,...rest]).join('، ').slice(0,300);persistCart();renderCart()}
function renderCart(){if(couponPreview&&couponPreview.signature!==cartCouponSignature())invalidateCouponPreview();
const hasMarketplaceItems=cart.some(x=>x.is_marketplace),subtotal=cart.reduce((a,x)=>a+x.price*x.qty,0),shopCount=new Set(cart.map(x=>x.shop_id).filter(Boolean)).size,zone=selectedPoint?zones.find(z=>pointInPolygon(selectedPoint,z.geojson)):zones.find(z=>z.id===selectedZoneId);deliveryFee=zoneDeliveryEstimate(zone,selectedPoint);const extraTripFee=Number(zone?.extra_trip_fee||0),extraTrips=Math.max(0,shopCount-1),multiFee=extraTrips*extraTripFee,totalDelivery=deliveryFee+multiFee,preDiscountTotal=subtotal+totalDelivery,offer=availableOffers.find(o=>o.campaign_id===$('checkoutOffer')?.value),campaignDiscount=offer?(offer.discount_type==='percentage'?Math.min(subtotal,subtotal*Number(offer.discount_value)/100):offer.discount_type==='fixed'?Math.min(subtotal,Number(offer.discount_value)):offer.discount_type==='free_delivery'?deliveryFee+multiFee:0):0,couponDiscount=couponPreview&&couponPreview.signature===cartCouponSignature()?(couponPreview.discount_type==='free_delivery'?Math.min(totalDelivery,Number(couponPreview.max_delivery_covered||couponPreview.discount_value||0)):Number(couponPreview.discount_amount||0)):0,pointEligibleTotal=Math.max(0,preDiscountTotal-campaignDiscount-couponDiscount),requestedPoints=$('redeemLoyalty')?.checked?Math.max(0,Math.floor(Number($('redeemPoints')?.value)||0)):0,usablePoints=Math.min(requestedPoints,loyaltyBalance,loyaltySettings.point_value_egp>0?Math.floor(pointEligibleTotal/loyaltySettings.point_value_egp):0),loyaltyDiscount=Math.round(usablePoints*loyaltySettings.point_value_egp*100)/100,total=Math.max(0,pointEligibleTotal-loyaltyDiscount);
if($('cartCount'))$('cartCount').textContent=cart.reduce((n,x)=>n+x.qty,0);
enjazUpdateCartBar();
const pendingMarketplaceCount=cart.filter(x=>x.is_marketplace&&x.marketplace_price_unset).length;const totals=`<p><span>المنتجات</span><b>${money(subtotal)}</b></p>${pendingMarketplaceCount?`<p class="hint">${pendingMarketplaceCount} منتج سعره هيتحدد بعد ما المندوب يعرفه من المحل.</p>`:''}<p><span>رسوم التوصيل الأساسية</span><b>${money(deliveryFee)}</b></p>${shopCount>1?`<p><span>عدد المحلات</span><b>${shopCount}</b></p>`:''}${extraTrips?`<p><span>مشاوير إضافية (${extraTrips} × ${money(extraTripFee)})</span><b>${money(multiFee)}</b></p>`:''}${loyaltyDiscount?`<p><span>خصم نقاط الولاء (${usablePoints} نقطة)</span><b>−${money(loyaltyDiscount)}</b></p>`:''}${campaignDiscount?`<p><span>خصم العرض</span><b>−${money(campaignDiscount)}</b></p>`:''}${couponDiscount?`<p><span>كوبون ${esc(couponPreview.code)}${couponPreview.discount_type==='free_delivery'?' — توصيل مجاني حتى '+money(couponPreview.max_delivery_covered||couponPreview.discount_value):''}</span><b>−${money(couponDiscount)}</b></p>`:''}${couponPreview?.discount_type==='free_delivery'&&totalDelivery>couponDiscount?`<p><span>المتبقي من رسوم التوصيل</span><b>${money(totalDelivery-couponDiscount)}</b></p>`:''}<p class="total-final"><span>الإجمالي النهائي</span><b>${money(total)}</b></p>`;
if($('checkoutTotals'))$('checkoutTotals').innerHTML=totals;
if($('placeOrderTotal'))$('placeOrderTotal').textContent=cart.length?money(total):'';
enjazSyncCheckoutUI();
$('cartPage')?.classList.toggle('cart-is-empty',!cart.length);
$('cart').innerHTML=cart.length?cart.map(x=>`<div class="cartline"><span><b>${esc(x.name)}</b>${x.variant_name?`<small class="variant-label">الحجم: ${esc(x.variant_name)}</small>`:''}${(x.selected_options||[]).length?`<small class="variant-label">الإضافات: ${x.selected_options.map(o=>esc(o.option_name)+(Number(o.extra_price)>0?' + '+money(o.extra_price):'')).join('، ')}</small>`:''}<small>${esc(x.shop_name||'')}</small> × ${x.qty}<br><small>${x.is_marketplace&&x.marketplace_price_unset?'السعر يحدد بعد معرفة سعره':money(x.price*x.qty)}</small>${x.is_marketplace?`<small class="variant-label">${esc(x.marketplace_category||'منتجات الأقسام')}${x.marketplace_section_name?' / '+esc(x.marketplace_section_name):''}</small>`:''}${cartNoteChips(x)}<label class="cart-item-note">ملاحظات الصنف (اختياري)<textarea data-cart-note="${esc(x.cart_key||`${x.id}:${x.variant_id||'base'}`)}" maxlength="300" rows="2" placeholder="مثال: بدون بصل، الصوص منفصل...">${esc(x.customer_note||'')}</textarea></label></span><span><button data-qty="${esc(x.cart_key||`${x.id}:${x.variant_id||'base'}`)}" data-delta="-1">−</button> <button data-qty="${esc(x.cart_key||`${x.id}:${x.variant_id||'base'}`)}" data-delta="1">+</button></span></div>`).join('')+`<button id="clearCart" class="secondary">إفراغ السلة</button>`:'<p class="muted">السلة فارغة.</p>';
document.querySelectorAll('[data-qty]').forEach(b=>b.onclick=()=>qty(b.dataset.qty,Number(b.dataset.delta)));
document.querySelectorAll('[data-note-chip]').forEach(b=>b.onclick=()=>toggleCartNote(b));
document.querySelectorAll('[data-cart-note]').forEach(t=>t.oninput=()=>{const line=cart.find(x=>(x.cart_key||`${x.id}:${x.variant_id||'base'}`)===t.dataset.cartNote);
if(line){line.customer_note=t.value.slice(0,300);
persistCart()}});
if($('clearCart'))$('clearCart').onclick=()=>{cart=[];marketplaceCart=[];persistMarketplaceCart();
invalidateCouponPreview();
renderCart()};
saveEnjazSessionState();
if($('checkoutScheduleType')?.value==='scheduled'&&$('checkoutScheduleDate')?.value)loadAvailableScheduleSlots()}
function qty(id,d){const x=cart.find(a=>(a.cart_key||`${a.id}:${a.variant_id||'base'}`)===id);
if(x){x.qty+=d;
if(x.qty<=0){cart=cart.filter(a=>(a.cart_key||`${a.id}:${a.variant_id||'base'}`)!==id);if(x.is_marketplace){marketplaceCart=marketplaceCart.filter(a=>String(a.id)!==String(x.marketplace_product_id));persistMarketplaceCart()}}else if(x.is_marketplace){const saved=marketplaceCart.find(a=>String(a.id)===String(x.marketplace_product_id));if(saved)saved.qty=x.qty;persistMarketplaceCart()}
invalidateCouponPreview()}renderCart()}
async function getUser(){if(!db)return null;
const {data,error}=await db.auth.getUser();
if(error)console.warn(error);
return data?.user||null}
function notificationSoundIsEnabled(){return localStorage.getItem('enjaz_notification_sound')!=='0'}
async function playNotificationSound(){if(!notificationSoundIsEnabled())return;
const AudioCtx=window.AudioContext||window.webkitAudioContext;
if(!AudioCtx)return;
try{const ctx=window._enjazAudioContext||(window._enjazAudioContext=new AudioCtx());
if(ctx.state==='suspended')await ctx.resume();
const now=ctx.currentTime;
[880,660].forEach((frequency,index)=>{const osc=ctx.createOscillator(),gain=ctx.createGain(),start=now+index*0.13;
osc.type='sine';
osc.frequency.setValueAtTime(frequency,start);
gain.gain.setValueAtTime(0.0001,start);
gain.gain.exponentialRampToValueAtTime(0.12,start+0.015);
gain.gain.exponentialRampToValueAtTime(0.0001,start+0.11);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(start);
osc.stop(start+0.12)})}catch(e){console.warn('Notification sound unavailable:',e?.message||e)}}
function toggleNotificationSound(){const enabled=!notificationSoundIsEnabled();
localStorage.setItem('enjaz_notification_sound',enabled?'1':'0');
renderNotificationSoundButton();
if(enabled)playNotificationSound();
toast(enabled?'تم تشغيل صوت الإشعارات.':'تم كتم صوت الإشعارات.')}
function renderNotificationSoundButton(){const b=$('enjazToggleNotificationSound');
if(b){const on=notificationSoundIsEnabled();
b.textContent=on?'🔊 الصوت يعمل':'🔇 الصوت مكتوم';
b.setAttribute('aria-pressed',String(on))}}
function ensureNotificationUI(){
 if(!$('favoriteStyles')){const fs=document.createElement('style');
fs.id='favoriteStyles';
fs.textContent='.product-actions{display:grid;grid-template-columns:1fr 46px;gap:7px;margin-top:8px}.product-actions button{margin:0}.favorite-toggle{font-size:20px;padding:7px;color:#c44747}.product-actions button:first-child{width:100%}';
document.head.appendChild(fs)}if(!$('notificationStyles')){const st=document.createElement('style');
st.id='notificationStyles';
st.textContent=`.enjaz-notify-wrap{position:relative;display:inline-flex;align-items:center;gap:8px;margin-inline-start:auto}.enjaz-bell{position:relative;background:#fff;color:#202a35;border:1px solid #e9e4dc;border-radius:13px;padding:9px 12px;font-size:18px;line-height:1}.enjaz-bell-count{position:absolute;top:-7px;right:-7px;min-width:19px;height:19px;padding:1px 5px;border-radius:20px;background:#e33b35;color:#fff;font-size:11px;font-weight:800;display:grid;place-items:center}.enjaz-notify-pop{position:fixed;z-index:3000;top:76px;left:12px;right:12px;max-width:520px;margin-inline:auto;background:var(--panel,#fff);color:var(--text,#202a35);border:1px solid var(--line,#e9e4dc);border-radius:17px;box-shadow:0 16px 50px #202a3530;padding:13px;max-height:min(70vh,600px);overflow:auto}.enjaz-notify-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.enjaz-notify-head h3{margin:0}.enjaz-notify-item{padding:11px 8px;border-top:1px solid var(--line,#e6ebee);cursor:pointer}.enjaz-notify-item.unread{background:var(--soft,#fffefa);border-radius:10px}.enjaz-notify-item b{display:block;font-size:13px}.enjaz-notify-item p{margin:4px 0;font-size:12px;line-height:1.6}.enjaz-notify-item small{color:var(--muted,#77818b)}.enjaz-notify-empty{padding:20px;text-align:center;color:var(--muted,#77818b);font-size:13px}@media(min-width:700px){.enjaz-notify-pop{left:20px;right:auto;width:420px}}`;
document.head.appendChild(st)}
 const targets=[$('appHeader')?.querySelector('.top'),$('merchantPanel')];
 targets.forEach((target,i)=>{if(!target||target.querySelector('.enjaz-notify-wrap'))return;
const wrap=document.createElement('div');
wrap.className='enjaz-notify-wrap';
wrap.innerHTML=`<button type="button" class="enjaz-bell" aria-label="الإشعارات" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></svg><span class="enjaz-bell-count" hidden>0</span></button>`;
wrap.querySelector('button').addEventListener('click',toggleNotificationPanel);
if(i===0){const theme=$('themeToggle');
target.insertBefore(wrap,theme||null)}else{const tools=target.querySelector('.admin-tools');
target.insertBefore(wrap,tools||target.children[1]||null)}});
 if(!$('enjazNotificationPanel')){const panel=document.createElement('section');
panel.id='enjazNotificationPanel';
panel.className='enjaz-notify-pop';
panel.hidden=true;
panel.innerHTML='<div class="enjaz-notify-head"><h3>الإشعارات</h3><div class="actions"><button type="button" class="secondary" id="enjazToggleNotificationSound" aria-pressed="true">🔊 الصوت يعمل</button><button type="button" class="secondary" id="enjazMarkAll">قراءة الكل</button><button type="button" class="secondary" id="enjazCloseNotifications">✕</button></div></div><div id="enjazNotificationList"></div>';
document.body.appendChild(panel);
$('enjazToggleNotificationSound').addEventListener('click',toggleNotificationSound);
$('enjazMarkAll').addEventListener('click',markAllNotificationsRead);
$('enjazCloseNotifications').addEventListener('click',()=>{panel.hidden=true;
document.querySelectorAll('.enjaz-bell').forEach(b=>b.setAttribute('aria-expanded','false'))});
renderNotificationSoundButton()}
}
function toggleNotificationPanel(){const panel=$('enjazNotificationPanel');
if(!panel)return;
panel.hidden=!panel.hidden;
document.querySelectorAll('.enjaz-bell').forEach(b=>b.setAttribute('aria-expanded',String(!panel.hidden)));
if(!panel.hidden)loadNotifications()}
function renderNotifications(){const list=$('enjazNotificationList');
if(!list)return;
const unread=notificationRows.filter(n=>!n.is_read).length;
document.querySelectorAll('.enjaz-bell-count').forEach(b=>{b.textContent=unread>99?'99+':String(unread);
b.hidden=unread===0});
list.innerHTML=notificationRows.length?notificationRows.map(n=>`<article class="enjaz-notify-item ${n.is_read?'':'unread'}" data-notification-id="${esc(n.id)}">${n.data?.image_url?`<img class="notify-campaign-image" src="${esc(n.data.image_url)}" alt="" loading="lazy">`:''}<b>${esc(n.title||'إشعار من إنجاز')}</b><p>${esc(n.body||'')}</p>${n.data?.action_url?`<button type="button" class="secondary" data-notification-action="${esc(n.id)}">${esc(n.data.action_label||'عرض التفاصيل')}</button>`:''}<small>${esc(new Date(n.created_at).toLocaleString('ar-EG'))}</small></article>`).join(''):'<div class="enjaz-notify-empty">لا توجد إشعارات حتى الآن.</div>';
list.querySelectorAll('[data-notification-id]').forEach(el=>el.addEventListener('click',()=>{const n=notificationRows.find(x=>String(x.id)===String(el.dataset.notificationId));if(n)openNotificationContent(n)}));
list.querySelectorAll('[data-notification-action]').forEach(b=>b.addEventListener('click',ev=>{ev.stopPropagation();const n=notificationRows.find(x=>String(x.id)===String(b.dataset.notificationAction));if(n)openNotificationContent(n)}))}
function openNotificationDetail(n){const old=$('enjazNotificationDetail');if(old)old.remove();const detail=document.createElement('section');detail.id='enjazNotificationDetail';detail.className='enjaz-notify-pop';detail.style.zIndex='3100';detail.innerHTML=`<div class="enjaz-notify-head"><h3>${esc(n.title||'إشعار من إنجاز')}</h3><button type="button" class="secondary">إغلاق</button></div><p>${esc(n.body||'')}</p><small>${n.created_at?esc(new Date(n.created_at).toLocaleString('ar-EG')):''}</small>`;document.body.appendChild(detail);detail.querySelector('button').onclick=()=>detail.remove()}
async function openAdminOrderFromNotification(id){showPage('homePage');if($('adminPanel'))$('adminPanel').hidden=false;const tab=document.querySelector('[data-tab="shopsTab"]');if(tab)tab.click();const filter=$('orderFilter');if(filter)filter.value='all';await loadAdmin();if(filter)filter.value='all';renderAdminOrders();const card=document.querySelector(`[data-admin-order-card="${CSS.escape(String(id))}"]`);if(card){card.scrollIntoView({behavior:'smooth',block:'center'});card.classList.add('notification-focus');setTimeout(()=>card.classList.remove('notification-focus'),4000)}else toast('تم فتح طلبات الإدارة، لكن الطلب غير ظاهر ضمن آخر 100 طلب.')}
function openNotificationAppHome(){if(profile?.role==='merchant'){if($('merchantPanel'))$('merchantPanel').hidden=false;return}if(profile?.role==='courier'){if($('courierPanel'))$('courierPanel').hidden=false;return}showPage('homePage');if(profile?.role==='admin'&&$('adminPanel'))$('adminPanel').hidden=false}
async function openNotificationOrder(id,n){const role=profile?.role;if(role==='admin'){await openAdminOrderFromNotification(id);return}if(role==='merchant'){await loadMerchantPanel();const card=document.querySelector(`[data-merchant-order-card="${CSS.escape(String(id))}"]`);if(card){card.scrollIntoView({behavior:'smooth',block:'center'});card.classList.add('notification-focus')}else toast('تم فتح لوحة المحل. الطلب غير ظاهر ضمن الطلبات الحالية.');return}if(role==='courier'){await loadCourierDashboard();const card=document.querySelector(`[data-courier-order-card="${CSS.escape(String(id))}"]`);if(card){card.scrollIntoView({behavior:'smooth',block:'center'});card.classList.add('notification-focus')}else toast('تم فتح لوحة المندوب. الطلب غير ظاهر ضمن المهام الحالية.');return}showPage('ordersPage');await loadMyOrders();const card=document.querySelector(`[data-order-card="${CSS.escape(String(id))}"]`);if(card){card.scrollIntoView({behavior:'smooth',block:'center'});card.classList.add('notification-focus');setTimeout(()=>card.classList.remove('notification-focus'),3500)}else if(n)toast('تم فتح طلباتي، لكن الطلب غير ظاهر ضمن الطلبات الحالية.')}
async function openNotificationContent(n){if(!n)return;const panel=$('enjazNotificationPanel');if(panel)panel.hidden=true;await markNotificationRead(n.id);const d=n.data&&typeof n.data==='object'?n.data:{};const orderId=n.order_id||d.order_id;if(orderId){await openNotificationOrder(orderId,n);return}const target=String(d.action_url||d.deep_link||d.url||'').trim();if(target){try{const u=new URL(target,appBaseUrl());if(u.protocol==='https:'||u.protocol==='http:'){window.location.assign(u.href);return}}catch(e){console.warn('Invalid notification target',e)}}const page=String(d.page||'');if(page&&isEnjazRestorablePage(page)){showPage(page);return}const shopId=d.shop_id||n.shop_id;if(shopId&&shops.some(s=>String(s.id)===String(shopId))){openShop(String(shopId));return}openNotificationAppHome()}
async function handleEnjazNotificationDeepLink(){if(!user)return;const p=new URLSearchParams(location.search),orderId=p.get('notification_order_id'),notificationId=p.get('notification_id'),title=p.get('notification_title'),body=p.get('notification_body');if(!orderId&&!notificationId&&!title&&!body)return;['notification_order_id','notification_id','notification_title','notification_body'].forEach(k=>p.delete(k));history.replaceState({},'',location.pathname+(p.toString()?'?'+p.toString():'')+location.hash);if(orderId){await openNotificationOrder(orderId);return}if(notificationId){await loadNotifications();const n=notificationRows.find(x=>String(x.id)===String(notificationId));if(n){await openNotificationContent(n);return}}openNotificationAppHome()}
async function loadNotifications(){if(!db||!user)return;
const {data,error}=await db.from('w_notifications').select('id,title,body,notification_type,order_id,data,is_read,created_at').eq('recipient_id',user.id).order('created_at',{ascending:false}).limit(50);
if(error){console.error('Notifications load:',error);
const list=$('enjazNotificationList');
if(list)list.innerHTML='<div class="enjaz-notify-empty">تعذر تحميل الإشعارات. راجع صلاحيات جدول w_notifications.</div>';
return}notificationRows=data||[];
renderNotifications()}
async function markNotificationRead(id){if(!db||!id)return;
const {error}=await db.rpc('w_mark_notification_read',{p_notification_id:id});
if(error){console.error('Mark notification read:',error);
return toast('تعذر تحديث الإشعار: '+error.message)}notificationRows=notificationRows.map(n=>n.id===id?{...n,is_read:true}:n);
renderNotifications()}
async function markAllNotificationsRead(){if(!db||!user)return;
const {error}=await db.rpc('w_mark_all_notifications_read');
if(error){console.error('Mark all notifications:',error);
return toast('تعذر تحديث الإشعارات: '+error.message)}notificationRows=notificationRows.map(n=>({...n,is_read:true}));
renderNotifications()}

function base64UrlToBytes(value){const pad='='.repeat((4-value.length%4)%4),base64=(value+pad).replace(/-/g,'+').replace(/_/g,'/'),raw=atob(base64);
return Uint8Array.from(raw,c=>c.charCodeAt(0))}
async function updatePushPrompt(){const el=$('pushOptInPrompt');
if(!el||!user||!window.ENJAZ_VAPID_PUBLIC_KEY||!('Notification'in window)||!('PushManager'in window)||!('serviceWorker'in navigator)){if(el)el.hidden=true;
return}if(Notification.permission==='denied'){el.hidden=true;
return}if(Notification.permission==='granted'){try{const reg=await navigator.serviceWorker.ready;
el.hidden=!!(await reg.pushManager.getSubscription())}catch{el.hidden=false}}else el.hidden=false}
async function enablePushNotifications(){if(!user||!db)return toast('سجّل الدخول أولًا.');
if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window))return toast('هذا المتصفح لا يدعم إشعارات الهاتف.');
if(!window.ENJAZ_VAPID_PUBLIC_KEY)return toast('إشعارات الهاتف تحتاج إعداد المفتاح العام أولًا على إعدادات إنجاز.');
const isStandalone=window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true;
if(/iPhone|iPad|iPod/.test(navigator.userAgent)&&!isStandalone)return toast('على iPhone: أضف إنجاز إلى الشاشة الرئيسية وافتحه منها أولًا، ثم فعّل الإشعارات.');
try{const permission=await Notification.requestPermission();
if(permission!=='granted')return toast('لم يتم السماح بالإشعارات. يمكنك تفعيلها من إعدادات الهاتف.');
const registration=await navigator.serviceWorker.ready;
let subscription=await registration.pushManager.getSubscription();
if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:base64UrlToBytes(window.ENJAZ_VAPID_PUBLIC_KEY)});
const data=subscription.toJSON(),keys=data.keys||{};
const {error}=await db.rpc('w_save_push_subscription',{p_endpoint:data.endpoint,p_p256dh:keys.p256dh,p_auth_key:keys.auth,p_user_agent:navigator.userAgent,p_device_name:(navigator.userAgentData?.platform||navigator.platform||'هذا الجهاز')});
if(error)throw error;
if($('pushOptInPrompt'))$('pushOptInPrompt').hidden=true;
toast('تم تفعيل إشعارات إنجاز على هذا الجهاز.')}catch(e){console.error('Push setup failed',e);
toast('تعذر تفعيل الإشعارات: '+(e.message||'راجع إعدادات الإشعارات'))}}

function startNotificationUpdates(){if(!db||!user)return;
stopNotificationUpdates();
startOrderUpdates();
ensureNotificationUI();
loadNotifications();
notificationChannel=db.channel('enjaz-notifications-'+user.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'w_notifications',filter:'recipient_id=eq.'+user.id},payload=>{if(payload.new){notificationRows=[payload.new,...notificationRows.filter(n=>n.id!==payload.new.id)].slice(0,50);
renderNotifications();
playNotificationSound();
if($('enjazNotificationPanel')?.hidden)toast('🔔 '+(payload.new.title||'لديك إشعار جديد'));
if(['staff_new_order','order_cancelled'].includes(payload.new.notification_type))window.enjazReloadStaff?.();if(['new_shop_order','order_cancelled'].includes(payload.new.notification_type)&&profile?.role==='merchant'&&!$('merchantPanel')?.hidden)loadMerchantPanel();if(payload.new.notification_type==='order_cancelled'&&profile?.role==='courier')loadCourierDashboard()}}).subscribe(status=>{if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')console.warn('Notification realtime status:',status)});
notificationPoll=setInterval(loadNotifications,45000)}
function startOrderUpdates(){if(!db||!user)return;
stopOrderUpdates();
const role=profile?.role,customerView=(role==='merchant'||role==='courier')&&localStorage.getItem(`enjaz_view_mode_${user.id}`)==='customer',effectiveRole=customerView?'customer':role,filter=effectiveRole==='courier'?'assigned_courier_id=eq.'+user.id:effectiveRole==='customer'?'customer_id=eq.'+user.id:null;
let channel=db.channel('enjaz-order-updates-'+user.id);
const config={event:'UPDATE',schema:'public',table:'w_orders'};
if(filter)config.filter=filter;
orderUpdatesChannel=channel.on('postgres_changes',config,payload=>{if(!payload.new||payload.new.status===payload.old?.status)return;
if(profile?.role==='admin')loadAdmin();else if(!customerView&&profile?.role==='courier')loadCourierDashboard();else if(!customerView&&profile?.role==='merchant')loadMerchantPanel();else loadMyOrders();
}).subscribe(status=>{if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')console.warn('Order realtime status:',status)});
}
function stopOrderUpdates(){if(orderUpdatesChannel&&db){db.removeChannel(orderUpdatesChannel);orderUpdatesChannel=null}}
function stopNotificationUpdates(){stopOrderUpdates();if(notificationPoll){clearInterval(notificationPoll);
notificationPoll=null}if(notificationChannel&&db){db.removeChannel(notificationChannel);
notificationChannel=null}notificationRows=[];
const panel=$('enjazNotificationPanel');
if(panel)panel.hidden=true;
renderNotifications()}
let homeServiceSettings={is_section_enabled:true,custom_place_enabled:true,parcel_enabled:true,errand_enabled:true,hero_enabled:true,product_card_style:'classic',category_card_style:'classic',product_availability_notice_enabled:true};
function applyHomeServiceSettings(){const section=$('homeCustomServicesSection'),hero=document.querySelector('#homePage .hero');if(section)section.hidden=!homeServiceSettings.is_section_enabled;if(hero)hero.hidden=!homeServiceSettings.hero_enabled;const pairs=[['homeServiceCustomPlaceTile','custom_place_enabled'],['homeServiceParcelTile','parcel_enabled'],['homeServiceErrandTile','errand_enabled']];pairs.forEach(([id,key])=>{const el=$(id);if(el)el.hidden=!homeServiceSettings[key]});if(section&&homeServiceSettings.is_section_enabled&&!pairs.some(([id,key])=>homeServiceSettings[key]))section.hidden=true;document.body.dataset.productStyle=homeServiceSettings.product_card_style||'classic';const categories=$('categories');if(categories)categories.dataset.design=homeServiceSettings.category_card_style||'classic'}
async function loadHomeServiceSettings(){if(!db)return;const {data,error}=await db.from('w_home_service_settings').select('is_section_enabled,custom_place_enabled,parcel_enabled,errand_enabled,hero_enabled,product_card_style,category_card_style,product_availability_notice_enabled').eq('id','main').maybeSingle();if(error){console.warn('Home service settings unavailable:',error.message);applyHomeServiceSettings();return}if(data)homeServiceSettings={...homeServiceSettings,...data};applyHomeServiceSettings();if(profile?.role==='admin')fillHomeServiceSettingsForm()}
function fillHomeServiceSettingsForm(){const map=[['homeServicesSectionEnabled','is_section_enabled'],['homeServiceCustomPlaceEnabled','custom_place_enabled'],['homeServiceParcelEnabled','parcel_enabled'],['homeServiceErrandEnabled','errand_enabled'],['homeHeroEnabled','hero_enabled']];map.forEach(([id,key])=>{if($(id))$(id).checked=!!homeServiceSettings[key]});if($('homeProductCardStyle'))$('homeProductCardStyle').value=homeServiceSettings.product_card_style||'classic';if($('homeCategoryCardStyle'))$('homeCategoryCardStyle').value=homeServiceSettings.category_card_style||'classic';if($('homeProductAvailabilityNoticeEnabled'))$('homeProductAvailabilityNoticeEnabled').checked=homeServiceSettings.product_availability_notice_enabled!==false;if($('homeServiceSettingsStatus'))$('homeServiceSettingsStatus').textContent='الإعدادات الحالية محمّلة.'}
async function saveHomeServiceSettings(){if(profile?.role!=='admin'||!user)return toast('غير مصرح بحفظ إعدادات الخدمات.');const row={id:'main',hero_enabled:$('homeHeroEnabled').checked,is_section_enabled:$('homeServicesSectionEnabled').checked,custom_place_enabled:$('homeServiceCustomPlaceEnabled').checked,parcel_enabled:$('homeServiceParcelEnabled').checked,errand_enabled:$('homeServiceErrandEnabled').checked,product_card_style:$('homeProductCardStyle')?.value||'classic',category_card_style:$('homeCategoryCardStyle')?.value||'classic',product_availability_notice_enabled:$('homeProductAvailabilityNoticeEnabled')?.checked!==false,updated_by:user.id,updated_at:new Date().toISOString()};const status=$('homeServiceSettingsStatus');if(status)status.textContent='جارٍ الحفظ...';const {error}=await db.from('w_home_service_settings').upsert(row,{onConflict:'id'});if(error){if(status)status.textContent='تعذر الحفظ: '+error.message;return toast('تعذر حفظ الإعدادات: '+error.message)}homeServiceSettings={...homeServiceSettings,...row};applyHomeServiceSettings();if(status)status.textContent='تم حفظ الإعدادات بنجاح.';toast('تم حفظ إعدادات الرئيسية والمنتجات.')}


async function recordEnjazSiteVisit(){
 if(!db||!user)return;
 try{
  let visitorKey=localStorage.getItem('enjaz_visitor_key_v1');
  if(!visitorKey){visitorKey=window.crypto?.randomUUID?window.crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)});localStorage.setItem('enjaz_visitor_key_v1',visitorKey)}
  const sessionKey='enjaz_visit_recorded_'+new Date().toISOString().slice(0,10);
  if(sessionStorage.getItem(sessionKey))return;
  sessionStorage.setItem(sessionKey,'1');
  const {error}=await db.from('w_site_visits').insert({visitor_key:visitorKey,user_id:user.id});
  if(error){sessionStorage.removeItem(sessionKey);console.warn('Site visit tracking unavailable:',error.message);return}
 }catch(e){console.warn('Site visit tracking skipped:',e?.message||e)}
}
async function loadAdminUserStats(){
 if(!db||profile?.role!=='admin')return;
 const host=$('adminUserStats'),status=$('userStatsStatus'),updated=$('userStatsUpdated');
 if(status)status.textContent='جارٍ تحميل الإحصائيات...';
 const {data,error}=await db.rpc('w_admin_user_visit_stats');
 if(error){if(status)status.textContent='تعذر تحميل الإحصائيات: '+error.message;if(host)host.innerHTML='<p class="hint">تعذر تحميل الأرقام الإحصائية.</p>';await loadAdminRegisteredUsers();return}
 const row=Array.isArray(data)?data[0]:data;
 if(!row){if(status)status.textContent='لا توجد بيانات إحصائية متاحة.';await loadAdminRegisteredUsers();return}
 if(host)host.innerHTML=`<div class="stat"><b>${Number(row.unique_visitors||0).toLocaleString('ar-EG')}</b><small>زوار فريدون</small></div><div class="stat"><b>${Number(row.total_visits||0).toLocaleString('ar-EG')}</b><small>مرات الدخول المسجلة</small></div><div class="stat"><b>${Number(row.registered_accounts||0).toLocaleString('ar-EG')}</b><small>حسابات مسجلة</small></div><div class="stat"><b>${Number(row.named_registered_accounts||0).toLocaleString('ar-EG')}</b><small>حسابات مسجلة باسم</small></div><div class="stat"><b>${Number(row.anonymous_accounts||0).toLocaleString('ar-EG')}</b><small>حسابات ضيوف</small></div>`;
 if(status)status.textContent='تم تحميل الإحصائيات بنجاح.';
 if(updated)updated.textContent='آخر تحديث: '+new Date().toLocaleTimeString('ar-EG');
 await loadAdminRegisteredUsers();
}
let adminRegisteredUsers=[];
async function loadAdminRegisteredUsers(){
 if(!db||profile?.role!=='admin')return;
 const host=$('adminRegisteredUsers');if(!host)return;
 host.innerHTML='<p class="hint">جارٍ تحميل أسماء وأرقام الحسابات...</p>';
 const {data,error}=await db.from('w_profiles').select('id,full_name,phone,role,created_at').order('created_at',{ascending:false}).limit(500);
 if(error){host.innerHTML=`<p class="hint">تعذر تحميل بيانات المسجلين: ${esc(error.message)}</p>`;return}
 adminRegisteredUsers=data||[];
 renderAdminRegisteredUsers();
}
function renderAdminRegisteredUsers(){
 const host=$('adminRegisteredUsers');if(!host)return;
 const q=String($('adminRegisteredUsersSearch')?.value||'').trim().toLocaleLowerCase('ar');
 const labels={customer:'عميل',merchant:'تاجر',courier:'مندوب نشط',courier_disabled:'مندوب موقوف',admin:'إدارة'};
 const rows=adminRegisteredUsers.filter(x=>!q||[x.full_name,x.phone,labels[x.role]||x.role].some(v=>String(v||'').toLocaleLowerCase('ar').includes(q)));
 host.innerHTML=`<p class="hint">عدد الحسابات المحمّلة: ${adminRegisteredUsers.length} · نتائج البحث: ${rows.length}</p>`+(rows.slice(0,150).map(x=>`<article class="admin-row registered-user-row"><div class="meta"><b>${esc(x.full_name||'اسم غير مسجل')}</b><small>${esc(labels[x.role]||x.role||'حساب مسجل')} · ${x.created_at?new Date(x.created_at).toLocaleDateString('ar-EG'):'تاريخ التسجيل غير متاح'}</small></div><a class="secondary registered-user-phone" href="tel:${esc(String(x.phone||'').replace(/[^+\d]/g,''))}">${esc(x.phone||'رقم الهاتف غير مسجل')}</a></article>`).join('')||'<p class="hint">لا توجد حسابات مطابقة للبحث.</p>')+(rows.length>150?'<p class="hint">يتم عرض أول 150 نتيجة. اكتب الاسم أو الرقم لتضييق البحث.</p>':'');
}
let enjazAuthUiPromise=null;
let enjazAuthRenderedKey=null;
function enjazAuthKey(u){return u?`${u.id}|${!!u.is_anonymous}`:'signed-out'}
async function authUI(){if(enjazAuthUiPromise)return enjazAuthUiPromise;enjazAuthUiPromise=authUIInternal();try{const result=await enjazAuthUiPromise;enjazAuthRenderedKey=enjazAuthKey(user);return result}finally{enjazAuthUiPromise=null}}
async function authUIInternal(){if(!db)return;
const previousUserId=user?.id||null;
user=(await db.auth.getSession()).data?.session?.user||null;
if(previousUserId!==(user?.id||null)){couponPreview=null;loyaltyBalance=0;loyaltySettings.balanceLoaded=false;
if($('checkoutCouponCode'))$('checkoutCouponCode').value='';
if($('couponStatus'))$('couponStatus').textContent=''}restorePersistentCart();restoreMarketplaceCart();
renderCart();
profile=null;
let enjazEarlyHomeCategoriesPromise=Promise.resolve();
if(user){hideVerify();
const r=await db.from('w_profiles').select('id,full_name,phone,role,account_enabled').eq('id',user.id).maybeSingle();
if(r.error)console.error(r.error);
profile=r.data||null;
try{const k=`enjaz_profile_${user.id}`;if(profile)localStorage.setItem(k,JSON.stringify(profile));else if(r.error)profile=JSON.parse(localStorage.getItem(k)||'null')}catch(_){}
if(profile?.role==='merchant'&&profile.account_enabled===false){await db.auth.signOut();user=null;profile=null;toast('تم إيقاف حساب التاجر من الإدارة. تواصل مع الإدارة لإعادة تفعيله.');}
// Start the real categories request immediately; do not wait for account widgets.
enjazEarlyHomeCategoriesPromise=loadHomeCategories();
// These independent account tasks must not hold up the home screen.
Promise.allSettled([recordEnjazSiteVisit(),submitPendingMerchantMetadata(),loadPaymentSettings(),loadOrderScheduleSettings()]).then(results=>results.forEach((result)=>{if(result.status==='rejected')console.warn('Background account task skipped:',result.reason)}));
if($('myTopups'))loadMyTopups();
if($('myCustomPlaces'))loadMyCustomPlaces()}
 const signed=!!user,isAnonymous=!!user?.is_anonymous,roleModeKey=`enjaz_view_mode_${user?.id||''}`,roleViewMode=(profile?.role==='merchant'||profile?.role==='courier')?(localStorage.getItem(roleModeKey)||'dashboard'):'dashboard',isCustomerView=roleViewMode==='customer',isMerchant=profile?.role==='merchant'&&!isCustomerView,isCourier=profile?.role==='courier'&&!isCustomerView;
ensureAccountMenuFeatures(isCustomerView);
// Clear any legacy/static category placeholders before the database response arrives.
renderCats();
// Fetch the storefront's core data immediately instead of waiting for profile widgets.
let enjazEarlyHomeDataPromise=Promise.resolve();
if(signed&&!isMerchant&&!isCourier){const cached=enjazHydrateCatalog();const fresh=refresh();if(cached)fresh.catch(e=>console.warn('Catalog refresh failed:',e));else enjazEarlyHomeDataPromise=fresh}
if($('guestCheckoutDetails'))$('guestCheckoutDetails').hidden=!isAnonymous;if($('guestServiceDetails'))$('guestServiceDetails').hidden=!isAnonymous;
if(isAnonymous){if($('guestCustomerName'))$('guestCustomerName').value=profile?.full_name||'';if($('guestCustomerPhone'))$('guestCustomerPhone').value=profile?.phone||'';const walletOption=$('payment')?.querySelector('option[value="wallet"]');if(walletOption)walletOption.disabled=true;if($('payment')?.value==='wallet')$('payment').value='cash';['checkoutOffer','checkoutCouponCode','applyCheckoutCoupon','clearCheckoutCoupon','redeemLoyalty','redeemPoints'].forEach(id=>{const el=$(id);if(el){el.disabled=true;if(el.type==='checkbox')el.checked=false}});if($('checkoutOffer')?.parentElement)$('checkoutOffer').parentElement.hidden=true;if($('checkoutOffersVisual'))$('checkoutOffersVisual').hidden=true;if($('checkoutCouponCode')?.closest('.coupon-checkout'))$('checkoutCouponCode').closest('.coupon-checkout').hidden=true;if($('redeemLoyalty')?.closest('.loyalty-box'))$('redeemLoyalty').closest('.loyalty-box').hidden=true;if($('walletInfo'))$('walletInfo').textContent='المحفظة ونقاط الولاء متاحة بعد إنشاء حساب دائم.'}else{const walletOption=$('payment')?.querySelector('option[value="wallet"]');if(walletOption)walletOption.disabled=false;['checkoutOffer','checkoutCouponCode','applyCheckoutCoupon','clearCheckoutCoupon','redeemLoyalty','redeemPoints'].forEach(id=>{const el=$(id);if(el)el.disabled=false});if($('checkoutOffer')?.parentElement)$('checkoutOffer').parentElement.hidden=false;if($('checkoutOffersVisual'))$('checkoutOffersVisual').hidden=false;if($('checkoutCouponCode')?.closest('.coupon-checkout'))$('checkoutCouponCode').closest('.coupon-checkout').hidden=false;if($('redeemLoyalty')?.closest('.loyalty-box'))$('redeemLoyalty').closest('.loyalty-box').hidden=false}
if(signed){startNotificationUpdates();
updatePushPrompt()}else{if($('pushOptInPrompt'))$('pushOptInPrompt').hidden=true;
stopNotificationUpdates();
if(courierHeartbeat){clearInterval(courierHeartbeat);
courierHeartbeat=null}}$('authGate').hidden=signed;
$('appHeader').hidden=!signed||isMerchant;
$('appMain').hidden=!signed;
if(signed)loadHomeServiceSettings().catch(e=>console.warn('Home settings load skipped:',e));
$('bottomNav').hidden=!signed||isMerchant||isCourier;
$('appFooter').hidden=!signed||isMerchant;
$('adminPanel').hidden=profile?.role!=='admin';
$('merchantPanel').hidden=!isMerchant;
$('courierPanel').hidden=!isCourier;
const roleSwitch=$('accountRoleSwitch');if(roleSwitch){roleSwitch.hidden=!(isCustomerView&&(profile?.role==='merchant'||profile?.role==='courier'));roleSwitch.textContent=profile?.role==='courier'?'العودة إلى وضع المندوب':'العودة إلى وضع التاجر'}
if(isMerchant||isCourier){
 const rolePanel=$(isCourier?'courierPanel':'merchantPanel');
 if(rolePanel&&!rolePanel.querySelector('[data-enjaz-role-switch-generated]')){
  const switchButton=document.createElement('button');
  switchButton.type='button';switchButton.className='secondary full';switchButton.dataset.enjazRoleSwitchGenerated='1';
  switchButton.textContent='التبديل إلى وضع العميل';
  switchButton.addEventListener('click',()=>{if(!user)return;localStorage.setItem(`enjaz_view_mode_${user.id}`,'customer');history.replaceState(history.state,'',location.pathname+location.search);location.reload()});
  rolePanel.insertBefore(switchButton,rolePanel.firstChild);
 }
}

document.querySelectorAll('[data-switch-account-mode]').forEach(b=>{if(b.id!=='accountRoleSwitch')b.textContent=profile?.role==='courier'?'التبديل إلى وضع العميل':'التبديل إلى وضع العميل'});
 if(isMerchant||isCourier)document.querySelectorAll('#appMain > .page').forEach(el=>el.hidden=true);
else document.querySelectorAll('#appMain > .page').forEach(el=>el.hidden=el.id!=='homePage');
// Restore ordinary pages as soon as the session/profile is known, before slower
// account widgets and remote lists finish loading. Shop/menu pages wait for refresh().
if(signed&&!isMerchant&&!isCourier&&window.enjazRestorePage&&$(window.enjazRestorePage)&&!['shopPage','menuCategoryPage'].includes(window.enjazRestorePage)){
 const earlyPage=window.enjazRestorePage;
 showPage(earlyPage,{restore:true});
 const earlyY=Math.max(0,Number(window.enjazRestoreScroll)||0);
 requestAnimationFrame(()=>requestAnimationFrame(()=>window.scrollTo({top:earlyY,behavior:'instant'})));
}
 if(user){$('authState').textContent=isAnonymous?'أنت داخل كضيف — تقدر تتصفح وتطلب بدون إنشاء حساب.':`أهلًا ${profile?.full_name||user.email||'بك'} — ${profile?.role==='admin'?'مدير النظام':isMerchant?'تاجر':isCourier?'مندوب':'عميل مسجل'}`;
$('accountName').value=profile?.full_name||'';
if($('accountPhone'))$('accountPhone').value=profile?.phone||'';
$('accountEmail').value=user.email||'';
$('accountWelcome').textContent=profile?.full_name||user.email||'حسابك في إنجاز';if($('accountPhoneSummary'))$('accountPhoneSummary').textContent=profile?.phone?`رقم التواصل: ${profile.phone}`:'إدارة بياناتك وطلباتك من مكان واحد';
const enjazWidgets=Promise.allSettled([loadMarketingPreference(),loadSavedCustomerAddresses(),loadCourierApplication(),(profile?.role!=='merchant'&&profile?.role!=='courier')?loadMerchantApplication():null,loadSupportChat(),loadLoyaltyInfo(),loadWalletInfo(),loadAvailableOffers()]);
await enjazEarlyHomeCategoriesPromise;
subscribeHomeCategoryUpdates();
if(isMerchant){await loadMerchantPanel()}else if(isCourier){await loadCourierDashboard()}else{await enjazEarlyHomeDataPromise;
const enjazResumePage=window.enjazRestorePage;
if(signed&&!isMerchant&&!isCourier&&window.enjazRestorePage&&$(window.enjazRestorePage)&&(!window.enjazRestoreUserId||window.enjazRestoreUserId===user.id)&&['homePage',window.enjazRestorePage].includes(document.querySelector('.page.active')?.id||'homePage')){const restorePage=window.enjazRestorePage;
const restoreShop=window.currentShopId;
const restoreMenuCategory=window.enjazRestoreMenuCategory;
window.enjazRestoringViewport=true;
if((restorePage==='shopPage'||restorePage==='menuCategoryPage')&&restoreShop)enjazSyncHistory('','shopPage',{restore:true});
if((restorePage==='shopPage'||restorePage==='menuCategoryPage')&&restoreShop){await openShop(restoreShop);
if(restoreMenuCategory&&restoreMenuCategory!=='__all__')restoreShopMenuSelection(restoreMenuCategory)}else showPage(restorePage,{restore:true});
if(restorePage==='categoryPage')renderCategory();
if(restorePage==='checkoutPage'){await enjazWidgets;await restoreEnjazCheckoutFields()}
if(profile?.role==='admin'&&window.enjazRestoreAdminTab){const tabButton=document.querySelector(`[data-tab="${window.enjazRestoreAdminTab}"]`);
if(tabButton)tabButton.click()}const restoreY=window.enjazRestoreScroll||0;
requestAnimationFrame(()=>requestAnimationFrame(()=>{window.scrollTo({top:restoreY,behavior:'instant'});
saveEnjazSessionState(restoreY);
window.enjazRestoringViewport=false}));
window.enjazRestorePage=null;
window.enjazRestoreScroll=0;
window.enjazRestoreMenuCategory='';
window.enjazRestoreAdminTab=null}window.enjazAuthReady=true;window.dispatchEvent(new Event('enjaz:view-ready'));
await enjazWidgets;
const deepParams=new URLSearchParams(location.search),deepShopId=deepParams.get('shop_id'),deepShopSlug=deepParams.get('shop'),deepShop=deepShopSlug?shops.find(x=>x.slug===deepShopSlug):shops.find(x=>x.id===deepShopId);
if(deepShop){const deepProduct=deepParams.get('product');await openShop(deepShop.id);
if(deepProduct)await enjazFocusProduct(deepProduct);
deepParams.delete('product');
deepParams.delete('shop');
deepParams.delete('shop_id');
history.replaceState({},'',location.pathname+(deepParams.toString()?'?'+deepParams.toString():'')+location.hash)}await loadFavoriteIds();
await loadMyOrders();
if(isCustomerView&&(!enjazResumePage||enjazResumePage==='homePage')){const pendingCategory=localStorage.getItem(`enjaz_pending_category_${user.id}`);if(pendingCategory){localStorage.removeItem(`enjaz_pending_category_${user.id}`);active=pendingCategory;renderCategory();showPage('categoryPage')}}
if(profile?.role==='admin'){await loadAdmin();
await loadCampaigns()}}}else{if(homeCategoryChannel&&db){db.removeChannel(homeCategoryChannel);homeCategoryChannel=null}merchantShop=null;
try{localStorage.removeItem('enjaz_last_state');sessionStorage.removeItem('enjaz_v45_state')}catch(_){}
setAuthMode('login');
$('orders').innerHTML='<p class="muted">سجّل الدخول لعرض طلباتك.</p>';
if($('adminPanel'))$('adminPanel').hidden=true;
if($('merchantPanel'))$('merchantPanel').hidden=true}window.enjazAuthReady=true;window.dispatchEvent(new Event('enjaz:auth-ready'));if(signed)await handleEnjazNotificationDeepLink()}
const appBaseUrl=()=>{try{return typeof window.ENJAZ_BUILD_APP_URL==='function'?window.ENJAZ_BUILD_APP_URL(''):(window.ENJAZ_APP_BASE_URL||new URL('./',window.location.href).href)}catch{return new URL('./',window.location.href).href}};
function normalizeShopSlug(value){const slug=String(value||'').normalize('NFKD').toLowerCase().trim().replace(/[^a-z0-9\s-]/g,'').replace(/[\s_]+/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'');
return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)&&slug.length<=80?slug:null}
function generatedShopSlug(name){return normalizeShopSlug(name)||('shop-'+crypto.randomUUID().replace(/-/g,'').slice(0,8))}
function buildShopShareUrl(shop){const u=new URL(window.ENJAZ_STABLE_LINK_BASE||`${window.ENJAZ_SUPABASE_URL}/functions/v1/resolve-link`);
if(shop?.slug)u.searchParams.set('shop',shop.slug);
else if(shop?.id)u.searchParams.set('shop_id',shop.id);
return u.href}
window.ENJAZ_BUILD_SHOP_URL=buildShopShareUrl;
async function shareShopLink(shop){if(!shop)return;
if(window.ENJAZ_ENSURE_QR_REDIRECT&&!await window.ENJAZ_ENSURE_QR_REDIRECT())return;
const url=buildShopShareUrl(shop);
try{if(navigator.share)await navigator.share({title:shop.name||'متجر إنجاز',text:'افتح المتجر مباشرة على إنجاز',url});
else{await navigator.clipboard.writeText(url);
toast('تم نسخ رابط المتجر.')}}catch(e){if(e?.name!=='AbortError'){try{await navigator.clipboard.writeText(url);
toast('تم نسخ رابط المتجر.')}catch{toast('انسخ الرابط يدويًا: '+url)}}}}
const authReturnUrl=()=>{const u=new URL(appBaseUrl()),params=new URLSearchParams(location.search);
for(const key of ['shop','shop_id']){const value=params.get(key);
if(value)u.searchParams.set(key,value)}return u.href};
function authErrorMessage(error){const code=error?.code||error?.name||'';
const msg=error?.message||'حدث خطأ غير متوقع.';
if(code==='email_not_confirmed'||/email not confirmed/i.test(msg))return 'البريد لم يتم تأكيده بعد. استخدم زر إعادة إرسال رسالة التأكيد الظاهر أسفل بيانات الحساب.';
if(code==='invalid_credentials'||/invalid login credentials/i.test(msg))return 'البريد أو كلمة المرور غير صحيحة. تأكد أنك تستخدم كلمة مرور الحساب الذي أنشأته في مشروع إنجاز.';
if(/user already registered/i.test(msg))return 'الحساب موجود بالفعل. استخدم زر دخول بدل إنشاء حساب جديد.';
return msg}
let currentAuthMode='login';
function setAuthMode(mode){const signupMode=mode==='signup';
currentAuthMode=signupMode?'signup':'login';
$('authTitle').textContent=signupMode?'اعمل حسابك':'أهلاً بيك تاني';
$('authIntro').textContent=signupMode?'خطوة واحدة وتبدأ تطلب.':'سجّل دخولك واطلب لحد باب البيت.';
$('loginView').hidden=signupMode;
$('signupView').hidden=!signupMode;
$('showSignup').classList.toggle('primary',signupMode);
$('showSignup').classList.toggle('secondary',!signupMode);
$('showLogin').classList.toggle('primary',!signupMode);
$('showLogin').classList.toggle('secondary',signupMode);
if(signupMode)$('password').autocomplete='new-password';
hideVerify()}
async function submitMerchantApplication(){
 if(!db)return toast('إعداد قاعدة البيانات غير مكتمل.');
 const owner_name=$('merchantApplyOwner').value.trim(),phone=normalizeEgyptPhone($('merchantApplyPhone').value),shop_name=$('merchantApplyShopName').value.trim(),shop_category=$('merchantApplyCategory').value,shop_address=$('merchantApplyAddress').value.trim(),service_area=$('merchantApplyArea').value.trim(),commercial_record=$('merchantApplyCR').value.trim(),tax_card=$('merchantApplyTax').value.trim(),shop_image=$('merchantApplyImage').value.trim(),notes=$('merchantApplyNotes').value.trim(),email=$('merchantApplyEmail').value.trim().toLowerCase(),password=$('merchantApplyPassword').value;
 if(!owner_name||!phone||!shop_name||!shop_address||!service_area)return toast('اكتب اسم صاحب المحل ورقم الموبايل واسم المحل والعنوان ومنطقة الخدمة.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<8)return toast('اكتب بريدًا إلكترونيًا صحيحًا وكلمة مرور 8 أحرف على الأقل.');
 const merchant_registration={owner_name,phone,shop_name,shop_category,shop_address,service_area,commercial_record,tax_card,shop_image,notes};
setBusy('submitMerchantApplication',true);
 try{const {data,error}=await db.auth.signUp({email,password,options:{emailRedirectTo:authReturnUrl(),data:{full_name:owner_name,phone,account_type:'merchant_applicant',merchant_registration}}});
if(error)throw error;
  if(data.session){user=data.user;
const {error:appError}=await db.rpc('w_submit_merchant_application',{p_owner_name:owner_name,p_phone:phone,p_shop_name:shop_name,p_shop_category:shop_category,p_shop_address:shop_address,p_service_area:service_area,p_commercial_record:commercial_record||null,p_tax_card:tax_card||null,p_shop_image:shop_image||null,p_notes:notes||null});
if(appError)throw appError;
await db.auth.updateUser({data:{merchant_registration:null}});
toast('تم إنشاء حساب التاجر وإرسال طلب المحل للمراجعة.');
await authUI();
showPage('accountPage');
  }else{showVerify('تم إنشاء حساب التاجر. افتح رسالة التأكيد المرسلة إلى '+email+'. بعد تأكيد البريد وتسجيل الدخول سيتم إرسال طلب المحل للمراجعة.');
toast('راجع بريد التاجر لتأكيد الحساب.');
}
 }catch(e){toast('تعذر إنشاء حساب التاجر: '+authErrorMessage(e))}finally{setBusy('submitMerchantApplication',false)}
}
async function submitPendingMerchantMetadata(){if(!db||!user)return;
const payload=user.user_metadata?.merchant_registration;
if(!payload||typeof payload!=='object')return;
const {error}=await db.rpc('w_submit_merchant_application',{p_owner_name:payload.owner_name||payload.full_name||'',p_phone:payload.phone||null,p_shop_name:payload.shop_name||'',p_shop_category:payload.shop_category||'أخرى',p_shop_address:payload.shop_address||'',p_service_area:payload.service_area||'',p_commercial_record:payload.commercial_record||null,p_tax_card:payload.tax_card||null,p_shop_image:payload.shop_image||null,p_notes:payload.notes||null});
if(error){console.error('Merchant application submit:',error);
if($('merchantApplicationStatus'))$('merchantApplicationStatus').textContent='تم تأكيد البريد، لكن تعذر إرسال الطلب: '+error.message;
return}await db.auth.updateUser({data:{merchant_registration:null}});
user=await getUser()}
async function loadMerchantApplication(){if(!db||!user||!$('merchantApplicationStatus'))return;
const {data,error}=await db.from('w_merchant_applications').select('status,rejection_reason,shop_name,created_at').eq('user_id',user.id).maybeSingle();
if(error){$('merchantApplicationStatus').textContent='تعذر قراءة حالة طلب التاجر حاليًا.';
return}if(!data){$('merchantApplicationStatus').textContent='لم يتم إرسال طلب تسجيل محل بهذا الحساب بعد.';
return}const state=data.status==='approved'?'تمت الموافقة على طلبك.':data.status==='rejected'?'تم رفض الطلب. السبب: '+(data.rejection_reason||'يرجى التواصل مع الإدارة.'):'طلب تسجيل المحل قيد مراجعة الإدارة.';
$('merchantApplicationStatus').textContent=state+' · '+(data.shop_name||'');
}
async function loadMerchantApplications(){if(!db||profile?.role!=='admin'||!$('merchantApplicationsList'))return;
const {data,error}=await db.from('w_merchant_applications').select('*').order('created_at',{ascending:false}).limit(100);
if(error){$('merchantApplicationsList').innerHTML=`<p class="hint">تعذر تحميل الطلبات: ${esc(error.message)}</p>`;
return}const rows=data||[];
$('merchantApplicationsList').innerHTML=rows.map(a=>`<article class="order"><b>${esc(a.shop_name||'محل بدون اسم')} — ${esc(a.owner_name||'')}</b><p>${esc(a.shop_category||'')} · ${esc(a.shop_address||'')}</p><small>${esc(a.phone||'')} · منطقة الخدمة: ${esc(a.service_area||'')}</small>${a.commercial_record?`<p>السجل التجاري: ${esc(a.commercial_record)}</p>`:''}${a.tax_card?`<p>البطاقة الضريبية: ${esc(a.tax_card)}</p>`:''}${a.notes?`<p>${esc(a.notes)}</p>`:''}<p class="hint">${a.status==='pending'?'قيد المراجعة':a.status==='approved'?'مقبول':'مرفوض'} ${a.rejection_reason?'· '+esc(a.rejection_reason):''}</p>${a.status==='pending'?`<div class="two"><button class="primary" data-merchant-review="${esc(a.id)}" data-decision="approve">موافقة وإنشاء المحل</button><button class="danger" data-merchant-review="${esc(a.id)}" data-decision="reject">رفض</button></div>`:''}</article>`).join('')||'<p class="hint">لا توجد طلبات تجار حتى الآن.</p>';
document.querySelectorAll('[data-merchant-review]').forEach(b=>b.onclick=async()=>{const decision=b.dataset.decision,reason=decision==='reject'?prompt('اكتب سبب رفض الطلب:'):null;
if(decision==='reject'&&!reason?.trim())return toast('سبب الرفض مطلوب.');
if(!confirm(decision==='approve'?'تأكيد الموافقة وإنشاء المحل وربطه بالحساب؟':'تأكيد رفض الطلب؟'))return;
const {error}=await db.rpc('w_review_merchant_application',{p_application_id:b.dataset.merchantReview,p_decision:decision,p_rejection_reason:reason});
if(error)return toast('تعذرت مراجعة الطلب: '+error.message);
toast(decision==='approve'?'تمت الموافقة وإنشاء المحل وربط حساب التاجر.':'تم رفض الطلب.');
await loadMerchantApplications();
await loadAdmin()})}
async function guestLogin(){if(!db)return toast('إعداد قاعدة البيانات غير مكتمل.');setBusy('guestLogin',true);try{const {data,error}=await db.auth.signInAnonymously();if(error){const msg=/anonymous.*disabled|disabled.*anonymous|anonymous sign.?in/i.test(error.message||'')?'الدخول كضيف غير مفعّل في إعدادات Supabase Auth. فعّل Anonymous Sign-Ins ثم جرّب مرة تانية.':authErrorMessage(error);return toast(msg)}toast('تم الدخول كضيف. تقدر تكمل طلبك بدون إنشاء حساب.');await authUI()}catch(e){toast(e.message||'تعذر الدخول كضيف.')}finally{setBusy('guestLogin',false)}}

async function signup(){if(!db)return toast('إعداد قاعدة البيانات غير مكتمل.');
const email=$('email').value.trim(),password=$('password').value,full_name=$('fullName').value.trim(),phone=normalizeEgyptPhone($('phone').value);
if(!full_name)return toast('اكتب اسمك بالكامل.');
if(!phone)return toast('اكتب رقم موبايل مصري صحيح مثل 01012345678.');
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return toast('اكتب بريدًا إلكترونيًا صحيحًا.');
if(password.length<8||!/[A-Z]/.test(password)||!/[a-z]/.test(password)||!/[0-9]/.test(password))return toast('كلمة المرور لازم تكون 8 أحرف على الأقل وتحتوي حرفًا كبيرًا وحرفًا صغيرًا ورقمًا.');
hideVerify();
setBusy('signup',true);
try{const {data,error}=await db.auth.signUp({email,password,options:{emailRedirectTo:authReturnUrl(),data:{full_name,phone}}});
if(error){if(/user already registered/i.test(error.message||''))showVerify('هذا البريد مسجل بالفعل. استخدم تسجيل الدخول.');
return toast(authErrorMessage(error));
}if(data.session){await db.from('w_profiles').update({full_name,phone,updated_at:new Date().toISOString()}).eq('id',data.user.id);
toast('تم إنشاء الحساب.');
await authUI()}else{showVerify('تم إنشاء الحساب. أرسلنا رابط تأكيد إلى '+email+'. رقم الهاتف محفوظ في بيانات التسجيل، لكن تأكيد SMS وتسجيل الدخول بالهاتف سيتم تفعيله لاحقًا بعد إعداد مزوّد الرسائل.');
toast('راجع بريدك لتأكيد الحساب.')}}catch(e){toast(authErrorMessage(e))}finally{setBusy('signup',false)}}
async function resendConfirmation(){if(!db)return toast('إعداد قاعدة البيانات غير مكتمل.');
const email=(currentAuthMode==='signup'?$('email'):$('loginEmail')).value.trim();
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return toast('إعادة إرسال التأكيد متاحة بالبريد الإلكتروني فقط حاليًا؛ تأكيد SMS يحتاج مزوّد رسائل مفعّلًا.');
setBusy('resendConfirm',true);
try{const {error}=await db.auth.resend({type:'signup',email,options:{emailRedirectTo:authReturnUrl()}});
toast(error?'تعذر إرسال رسالة التأكيد: '+authErrorMessage(error):'تم إرسال رابط تأكيد جديد. استخدم أحدث رسالة فقط.')}catch(e){toast(authErrorMessage(e))}finally{setBusy('resendConfirm',false)}}
async function forgotPassword(){if(!db)return toast('إعداد قاعدة البيانات غير مكتمل.');
let email=$('loginEmail').value.trim();
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){email=(prompt('اكتب البريد الإلكتروني لحسابك:')||'').trim();
if(!email)return;
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return toast('اكتب بريدًا صحيحًا.')}
setBusy('forgotPassword',true);
try{const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:authReturnUrl()});
toast(error?'تعذر إرسال الرسالة: '+authErrorMessage(error):'لو البريد مسجل هيوصلك رابط. افتحه من نفس الموبايل ونفس المتصفح.')}
catch(e){toast(authErrorMessage(e))}finally{setBusy('forgotPassword',false)}}
function showPasswordRecovery(){if($('passwordRecovery'))return;
const box=document.createElement('div');box.id='passwordRecovery';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
box.style.cssText='position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.6);display:grid;place-items:center;padding:16px';
box.innerHTML='<section class="panel" style="width:min(100%,380px)"><h2>كلمة مرور جديدة</h2><label>كلمة المرور الجديدة<input id="recoveryPassword" type="password" autocomplete="new-password"></label><label>تأكيد كلمة المرور<input id="recoveryConfirm" type="password" autocomplete="new-password"></label><p class="hint">8 أحرف على الأقل + حرف كبير + حرف صغير + رقم.</p><button type="button" class="primary full" id="recoverySave">حفظ</button><button type="button" class="secondary full" id="recoveryCancel">إلغاء</button></section>';
document.body.appendChild(box);
$('recoveryCancel').onclick=()=>box.remove();
$('recoverySave').onclick=async()=>{const a=$('recoveryPassword').value,b=$('recoveryConfirm').value;
if(a.length<8||!/[A-Z]/.test(a)||!/[a-z]/.test(a)||!/[0-9]/.test(a))return toast('كلمة المرور لازم تكون 8 أحرف على الأقل وتحتوي حرفًا كبيرًا وحرفًا صغيرًا ورقمًا.');
if(a!==b)return toast('تأكيد كلمة المرور غير مطابق.');
$('recoverySave').disabled=true;
const {error}=await db.auth.updateUser({password:a});
if(error){$('recoverySave').disabled=false;return toast('تعذر تغيير كلمة المرور: '+authErrorMessage(error))}
box.remove();toast('تم تغيير كلمة المرور')}}
async function login(){if(!db)return toast('إعداد قاعدة البيانات غير مكتمل.');
const identifier=$('loginEmail').value.trim(),password=$('loginPassword').value;
if(!identifier||!password)return toast('اكتب البريد الإلكتروني أو رقم الموبايل وكلمة المرور.');
const phone=normalizeEgyptPhone(identifier);
const isEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);
if(!phone&&!isEmail)return toast('اكتب بريدًا صحيحًا أو رقم موبايل مصري صحيح مثل 01012345678.');
setBusy('login',true);
try{const credentials=phone?{phone,password}:{email:identifier,password};
const {data,error}=await db.auth.signInWithPassword(credentials);
if(error){if(phone&&/(phone|sms|otp|provider|disabled)/i.test(error.message||''))return toast('تسجيل الدخول بالموبايل يحتاج تفعيل Phone Auth ومزوّد SMS في Supabase، وربط الرقم بالحساب بعد التحقق. استخدم بريدك حاليًا.');
if(error.code==='email_not_confirmed'||/email not confirmed/i.test(error.message||''))showVerify('هذا الحساب لم يؤكد بريده بعد. اضغط إعادة إرسال رسالة التأكيد، ثم افتح أحدث رسالة تصلك.');
return toast(authErrorMessage(error));
}hideVerify();
toast('تم تسجيل الدخول');
await authUI()}catch(e){toast(authErrorMessage(e))}finally{setBusy('login',false)}}


async function loadAvailableOffers(){if(!db||!user||user.is_anonymous){availableOffers=[];if($('checkoutOffer'))$('checkoutOffer').innerHTML='<option value="">بدون عرض</option>';if($('checkoutOffersVisual'))$('checkoutOffersVisual').innerHTML='';return}
const {data,error}=await db.rpc('w_get_available_offers');
if(error){console.warn('Offers unavailable:',error.message);
availableOffers=[]}else availableOffers=data||[];
const select=$('checkoutOffer');
if(select){const current=select.value;
select.innerHTML='<option value="">بدون عرض</option>'+availableOffers.map(o=>`<option value="${esc(o.campaign_id)}">${esc(o.title)} — ${o.discount_type==='percentage'?Number(o.discount_value)+'٪':o.discount_type==='fixed'?money(o.discount_value):'توصيل مجاني'}</option>`).join('');
if(availableOffers.some(o=>o.campaign_id===current))select.value=current}const preview=$('checkoutOffersVisual');
if(preview)preview.innerHTML=availableOffers.map(o=>`<article class="offer-preview-card">${o.image_url?`<img src="${esc(o.image_url)}" alt="${esc(o.title)}" loading="lazy">`:''}<div><b>${esc(o.title)}</b><p>${esc(o.message||'')}</p><small>${o.discount_type==='percentage'?`خصم ${Number(o.discount_value)}٪`:o.discount_type==='fixed'?`خصم ${money(o.discount_value)}`:'توصيل مجاني'}</small></div></article>`).join('');
renderCart()}
async function loadWalletInfo(){if(!db||!user||user.is_anonymous){if($('walletInfo'))$('walletInfo').textContent='المحفظة متاحة بعد إنشاء حساب دائم.';return}
const {data,error}=await db.rpc('w_wallet_balance',{p_user_id:user.id});
if(!error)walletBalance=Number(data)||0;
if($('walletInfo'))$('walletInfo').textContent=`رصيد محفظتك: ${money(walletBalance)}. الدفع بالمحفظة متاح إذا كان الرصيد كافيًا.`}
async function adjustWallet(){const p_user_id=$('walletUserId').value.trim(),p_amount=Number($('walletAdjustment').value),p_description=$('walletReason').value.trim();
if(!p_user_id||!Number.isFinite(p_amount)||p_amount===0||p_description.length<3)return toast('اكتب معرّف العميل والمبلغ والسبب.');
const {data,error}=await db.rpc('w_admin_wallet_adjust',{p_user_id,p_amount,p_description});
if(error)return toast('تعذر تعديل المحفظة: '+error.message);
toast('تم تحديث المحفظة. الرصيد الجديد: '+money(data));
$('walletAdjustment').value=$('walletReason').value=''}
function ensureAccountMenuFeatures(isCustomerView){
 const menu=$('accountPage')?.querySelector('.account-menu');
 if(!menu)return;
 let loyaltyButton=menu.querySelector('[data-enjaz-loyalty-account]');
 if(!loyaltyButton){
  loyaltyButton=document.createElement('button');
  loyaltyButton.type='button';loyaltyButton.className='account-action';
  loyaltyButton.dataset.enjazLoyaltyAccount='1';
  loyaltyButton.innerHTML='<span class="account-icon">⭐</span><span class="account-action-copy"><b>نقاط الولاء</b><small>رصيدك ومكافآتك</small></span><span class="account-chevron">‹</span>';
  loyaltyButton.addEventListener('click',()=>showPage('loyaltyAccountPage'));
  const customPlaceButton=menu.querySelector('[data-account-page="customPlacePage"]');
  menu.insertBefore(loyaltyButton,customPlaceButton||menu.querySelector('#logout')||null);
 }
 let loyaltyPage=$('loyaltyAccountPage');
 if(!loyaltyPage){
  loyaltyPage=document.createElement('section');
  loyaltyPage.id='loyaltyAccountPage';loyaltyPage.className='page';loyaltyPage.hidden=true;
  loyaltyPage.innerHTML='<section class="panel"><button class="secondary back-btn" type="button" data-enjaz-loyalty-back>← حسابي</button><h2>⭐ نقاط الولاء</h2><div id="enjazLoyaltyAccountDetails" aria-live="polite"><p class="hint">جارٍ تحميل بيانات نقاط الولاء...</p></div></section>';
  const accountPage=$('accountPage');
  accountPage?.parentNode?.insertBefore(loyaltyPage,accountPage.nextSibling);
  loyaltyPage.querySelector('[data-enjaz-loyalty-back]')?.addEventListener('click',()=>showPage('accountPage'));
 }
 let switchButton=menu.querySelector('[data-enjaz-account-dashboard-switch]');
 const canSwitch=!!(isCustomerView&&user&&['merchant','courier'].includes(profile?.role));
 if(canSwitch&&!switchButton){
  switchButton=document.createElement('button');switchButton.type='button';
  switchButton.className='secondary full';switchButton.dataset.enjazAccountDashboardSwitch='1';
  switchButton.addEventListener('click',()=>{if(!user||!['merchant','courier'].includes(profile?.role))return;localStorage.setItem(`enjaz_view_mode_${user.id}`,'dashboard');history.replaceState(history.state,'',location.pathname+location.search);location.reload()});
  menu.insertBefore(switchButton,menu.querySelector('#logout')||null);
 }
 if(switchButton){switchButton.hidden=!canSwitch;switchButton.textContent=profile?.role==='courier'?'🔄 التبديل إلى وضع المندوب':'🔄 التبديل إلى وضع التاجر'}
}
function renderLoyaltyAccountDetails(){
 const host=$('enjazLoyaltyAccountDetails');if(!host)return;
 if(!$('enjazLoyaltyAccountStyles')){const style=document.createElement('style');style.id='enjazLoyaltyAccountStyles';style.textContent=`
 #loyaltyAccountPage .panel{border-radius:20px}
 #enjazLoyaltyAccountDetails{display:grid;gap:14px;margin-top:16px}
 #enjazLoyaltyAccountDetails .loyalty-hero{position:relative;overflow:hidden;padding:22px 20px;border-radius:20px;background:linear-gradient(135deg,#4b2b18 0%,#8b4a20 58%,#d66b28 100%);color:#fff;box-shadow:0 12px 28px rgba(91,48,22,.18)}
 #enjazLoyaltyAccountDetails .loyalty-hero:after{content:'✦';position:absolute;left:18px;top:5px;font-size:76px;line-height:1;color:rgba(255,255,255,.10)}
 #enjazLoyaltyAccountDetails .loyalty-kicker{font-size:13px;opacity:.88;margin:0 0 8px}
 #enjazLoyaltyAccountDetails .loyalty-points{font-size:34px;font-weight:850;line-height:1.3;margin:0;letter-spacing:-.5px}
 #enjazLoyaltyAccountDetails .loyalty-value{display:inline-flex;gap:6px;align-items:center;margin-top:12px;padding:7px 11px;border-radius:999px;background:rgba(255,255,255,.15);font-size:13px}
 #enjazLoyaltyAccountDetails .loyalty-info-card{padding:16px;border:1px solid var(--line,#e8e2dc);border-radius:17px;background:var(--panel,#fff);box-shadow:0 5px 16px rgba(40,30,20,.045)}
 #enjazLoyaltyAccountDetails .loyalty-info-head{display:flex;align-items:center;gap:10px;margin:0 0 8px;font-size:16px}
 #enjazLoyaltyAccountDetails .loyalty-icon{display:grid;place-items:center;flex:0 0 38px;width:38px;height:38px;border-radius:12px;background:#fff0e5;font-size:19px}
 #enjazLoyaltyAccountDetails .loyalty-info-card p{margin:0;line-height:1.85;color:var(--text,#44372e);font-size:14px}
 #enjazLoyaltyAccountDetails .loyalty-footnote{padding:11px 13px;border-radius:13px;background:var(--soft,#f7f5f2);color:var(--muted,#75695f);font-size:12px;line-height:1.7}
 html[data-theme='dark'] #enjazLoyaltyAccountDetails .loyalty-info-card{background:#292522;border-color:#51463d}
 html[data-theme='dark'] #enjazLoyaltyAccountDetails .loyalty-info-card p{color:#f0e8e1}
 html[data-theme='dark'] #enjazLoyaltyAccountDetails .loyalty-icon{background:#49301f}
 @media(max-width:520px){#enjazLoyaltyAccountDetails .loyalty-hero{padding:19px 17px}#enjazLoyaltyAccountDetails .loyalty-points{font-size:30px}}
 `;document.head.appendChild(style)}
 if(!user||user.is_anonymous){host.innerHTML='<p class="hint">نقاط الولاء متاحة بعد إنشاء حساب دائم وتسجيل الدخول.</p>';return}
 if(!loyaltySettings.configured){host.innerHTML='<p class="hint">تعذر تحميل إعدادات نقاط الولاء حاليًا. حاول تحديث الصفحة لاحقًا.</p>';return}
 if(!loyaltySettings.balanceLoaded){host.innerHTML='<p class="hint">تعذر تحميل رصيد نقاطك حاليًا. حاول تحديث الصفحة.</p>';return}
 const balance=Math.max(0,Number(loyaltyBalance)||0);
 const pointValue=Math.max(0,Number(loyaltySettings.point_value_egp)||0);
 const cashValue=balance*pointValue;
 let earnText='جمع النقاط غير مفعّل حاليًا.';
 if(loyaltySettings.is_enabled!==false&&loyaltySettings.earn_enabled!==false){
  if(loyaltySettings.earn_mode==='fixed_order')earnText=`تحصل على ${Math.max(0,Number(loyaltySettings.fixed_order_points)||0)} نقطة مع كل طلب مؤهل يتم إتمامه.`;
  else if(Number(loyaltySettings.points_per_egp)>0)earnText=`تحصل على ${Number(loyaltySettings.points_per_egp).toLocaleString('ar-EG',{maximumFractionDigits:4})} نقطة مقابل كل جنيه من ${loyaltySettings.earn_mode==='total_amount'?'إجمالي الطلب':'قيمة المنتجات'} في الطلب المؤهل.`;
  else earnText='سيتم احتساب النقاط وفق إعدادات الإدارة عند تفعيل الجمع.';
 }
 const redeemText=loyaltySettings.redeem_enabled===false?'استبدال النقاط غير متاح حاليًا.':`قيمة النقطة الواحدة ${money(pointValue)}، والحد الأدنى للاستبدال ${Math.max(0,Number(loyaltySettings.min_redeem_points)||0)} نقطة.`;
 host.innerHTML=`
  <article class="loyalty-hero">
   <p class="loyalty-kicker">⭐ رصيد مكافآتك في إنجاز</p>
   <h2 class="loyalty-points">${balance.toLocaleString('ar-EG')} نقطة</h2>
   <div class="loyalty-value"><span>القيمة التقريبية لرصيدك</span><strong>${money(cashValue)}</strong></div>
  </article>
  <section class="loyalty-info-card">
   <h3 class="loyalty-info-head"><span class="loyalty-icon">🛍️</span> إزاي تجمع النقاط؟</h3>
   <p>${earnText}</p>
  </section>
  <section class="loyalty-info-card">
   <h3 class="loyalty-info-head"><span class="loyalty-icon">🎁</span> قيمة النقاط واستبدالها</h3>
   <p>${redeemText}</p>
  </section>
  <div class="loyalty-footnote">ℹ️ كل القيم وطريقة جمع النقاط واستبدالها بتتحدد تلقائيًا حسب إعدادات الإدارة.</div>`;
}
async function loadLoyaltyInfo(){if(!db||!user||user.is_anonymous){if($('loyaltyInfo'))$('loyaltyInfo').textContent='نقاط الولاء متاحة بعد إنشاء حساب دائم.';renderLoyaltyAccountDetails();return}
loyaltySettings.balanceLoaded=false;loyaltySettings.configured=false;
const [sr,br]=await Promise.all([db.from('w_loyalty_settings').select('earn_points,earn_amount_unit,point_value_egp,min_redeem_points,is_enabled,earn_enabled,redeem_enabled,earn_mode,fixed_order_points').eq('id',1).maybeSingle(),db.rpc('w_loyalty_balance')]);
if(!sr.error&&sr.data)loyaltySettings={...loyaltySettings,configured:true,points_per_egp:Number(sr.data.earn_amount_unit)>0?Number(sr.data.earn_points)/Number(sr.data.earn_amount_unit):0,point_value_egp:Number(sr.data.point_value_egp),min_redeem_points:Number(sr.data.min_redeem_points),is_enabled:!!sr.data.is_enabled,earn_enabled:!!sr.data.earn_enabled,redeem_enabled:!!sr.data.redeem_enabled,earn_mode:sr.data.earn_mode||'subtotal_amount',fixed_order_points:Number(sr.data.fixed_order_points)||0};
if(!br.error){loyaltyBalance=Number(br.data)||0;loyaltySettings.balanceLoaded=true;}
if($('loyaltyInfo'))$('loyaltyInfo').textContent=`رصيدك الحالي: ${loyaltyBalance} نقطة. الحد الأدنى للاستبدال: ${loyaltySettings.min_redeem_points} نقطة.`;
if($('redeemPoints'))$('redeemPoints').max=String(loyaltyBalance);
renderLoyaltyAccountDetails();
renderCart()}
async function loadLoyaltyAdmin(){if(!db||profile?.role!=='admin')return;
const {data,error}=await db.from('w_loyalty_settings').select('earn_points,earn_amount_unit,point_value_egp,min_redeem_points,earn_mode,fixed_order_points,is_enabled,earn_enabled').eq('id',1).maybeSingle();
if(error){toast('تعذر تحميل إعدادات الولاء: '+error.message);
return}if(data){const unit=Number(data.earn_amount_unit)||1;
$('loyaltyPointsPerEgp').value=Number(data.earn_points)/unit;
$('loyaltyPointValue').value=data.point_value_egp;
$('loyaltyMinRedeem').value=data.min_redeem_points;if($('loyaltyEnabled'))$('loyaltyEnabled').checked=!!data.is_enabled&&!!data.earn_enabled;if($('loyaltyEarnMode'))$('loyaltyEarnMode').value=data.earn_mode||'subtotal_amount';if($('loyaltyFixedOrderPoints'))$('loyaltyFixedOrderPoints').value=Number(data.fixed_order_points)||0;const fixed=(data.earn_mode||'subtotal_amount')==='fixed_order';if($('loyaltyPointsPerEgp'))$('loyaltyPointsPerEgp').disabled=fixed;if($('loyaltyFixedOrderPoints'))$('loyaltyFixedOrderPoints').disabled=!fixed}else toast('إعدادات الولاء غير موجودة في قاعدة البيانات.')}
async function saveLoyaltySettings(){if(!db||profile?.role!=='admin'||!user)return toast('غير مصرح بحفظ إعدادات الولاء.');
const earn_mode=$('loyaltyEarnMode')?.value||'subtotal_amount',fixed_order_points=Math.floor(Number($('loyaltyFixedOrderPoints')?.value)||0),points_per_egp=Number($('loyaltyPointsPerEgp').value),point_value_egp=Number($('loyaltyPointValue').value),min_redeem_points=Math.floor(Number($('loyaltyMinRedeem').value));
if(!['subtotal_amount','total_amount','fixed_order'].includes(earn_mode)||!Number.isInteger(fixed_order_points)||fixed_order_points<0||!Number.isFinite(points_per_egp)||points_per_egp<0||!Number.isFinite(point_value_egp)||point_value_egp<0||!Number.isFinite(min_redeem_points)||min_redeem_points<0)return toast('راجع قيم إعدادات الولاء.')
setBusy('saveLoyaltySettings',true);
try{const {data:current,error:readError}=await db.from('w_loyalty_settings').select('earn_amount_unit').eq('id',1).maybeSingle();
if(readError)throw new Error('تعذر قراءة الإعدادات: '+readError.message);
const earn_amount_unit=Number(current?.earn_amount_unit)>0?Number(current.earn_amount_unit):1;
const enabled=!!$('loyaltyEnabled')?.checked;const payload={id:1,is_enabled:enabled,earn_enabled:enabled,earn_points:points_per_egp*earn_amount_unit,earn_amount_unit,point_value_egp,min_redeem_points,earn_mode,fixed_order_points,updated_at:new Date().toISOString(),updated_by:user.id};
const {data,error}=await db.from('w_loyalty_settings').upsert(payload,{onConflict:'id'}).select('id').single();
if(error)throw new Error(error.message);
if(Number(data?.id)!==1)throw new Error('لم يؤكد الخادم حفظ سجل إعدادات الولاء.');
loyaltySettings={...loyaltySettings,points_per_egp,point_value_egp,min_redeem_points,earn_mode,fixed_order_points,is_enabled:enabled,earn_enabled:enabled};
toast('تم حفظ إعدادات الولاء بنجاح.');
await loadLoyaltyInfo()}catch(e){console.error('Loyalty settings save failed:',e);
toast('تعذر حفظ إعدادات الولاء: '+(e.message||'خطأ غير معروف'))}finally{setBusy('saveLoyaltySettings',false)}}
async function adjustLoyalty(){const p_user_id=$('loyaltyUserId').value.trim(),p_points_delta=Math.trunc(Number($('loyaltyAdjustment').value)),p_reason=$('loyaltyReason').value.trim();
if(!p_user_id||!Number.isInteger(p_points_delta)||p_points_delta===0||p_reason.length<3)return toast('اكتب معرّف العميل وعدد النقاط والسبب.');
const {data,error}=await db.rpc('w_admin_adjust_loyalty',{p_user_id,p_points_delta,p_reason});
if(error)return toast('تعذر تعديل النقاط: '+error.message);
toast('تم تحديث الرصيد. الرصيد الجديد: '+data);
$('loyaltyAdjustment').value=$('loyaltyReason').value=''}

let supportConversationId=null,supportAdminConversationId=null,courierHeartbeat=null,courierTrackMap=null,courierTrackMarker=null,courierTrackTimer=null,courierTrackDestinationMarker=null,courierTrackRouteLine=null;
const courierOrderMapInstances=new Map();
async function loadSupportChat(){if(!db||!user)return;
const {data,error}=await db.from('w_support_conversations').select('id,subject,status').eq('customer_id',user.id).eq('status','open').order('updated_at',{ascending:false}).limit(1).maybeSingle();
if(error){$('supportStatus').textContent='تأكد من تشغيل ترقية V29: '+error.message;
return}supportConversationId=data?.id||null;
if(data)$('supportSubject').value=data.subject||'';
await renderSupportMessages()}
async function renderSupportMessages(){const root=$('supportMessages');
if(!root||!supportConversationId){if(root)root.innerHTML='<p class="hint">ابدأ محادثة بإرسال أول رسالة.</p>';
return}const {data,error}=await db.from('w_support_messages').select('id,sender_role,body,created_at').eq('conversation_id',supportConversationId).order('created_at');
if(error){root.textContent='تعذر تحميل الرسائل: '+error.message;
return}root.innerHTML=(data||[]).map(m=>`<div class="support-message ${m.sender_role==='admin'?'support-admin':'support-customer'}"><b>${m.sender_role==='admin'?'فريق إنجاز':'أنت'}</b><p>${esc(m.body)}</p><small>${new Date(m.created_at).toLocaleString('ar-EG')}</small></div>`).join('')||'<p class="hint">لا توجد رسائل بعد.</p>'}
async function sendSupportMessage(){if(!db||!user)return toast('سجّل الدخول أولًا.');
const body=$('supportMessageInput').value.trim();
if(!body)return toast('اكتب رسالتك أولًا.');
if(!supportConversationId){const {data,error}=await db.from('w_support_conversations').insert({customer_id:user.id,subject:$('supportSubject').value.trim()||'محادثة دعم'}).select('id').single();
if(error)return toast('تعذر فتح المحادثة: '+error.message);
supportConversationId=data.id}const {error}=await db.from('w_support_messages').insert({conversation_id:supportConversationId,sender_id:user.id,sender_role:'customer',body});
if(error)return toast('تعذر إرسال الرسالة: '+error.message);
$('supportMessageInput').value='';
await renderSupportMessages()}
async function loadSupportAdmin(){if(!db||profile?.role!=='admin')return;
const {data,error}=await db.from('w_support_conversations').select('id,customer_id,subject,status,updated_at').order('updated_at',{ascending:false}).limit(100);
if(error){$('supportConversationList').textContent='تعذر تحميل المحادثات: '+error.message;
return}const rows=data||[];const ids=[...new Set(rows.map(c=>c.customer_id).filter(Boolean))];let profiles={};if(ids.length){const pr=await db.from('w_profiles').select('id,full_name,phone,role').in('id',ids);if(!pr.error)profiles=Object.fromEntries((pr.data||[]).map(x=>[x.id,x]));}
$('supportConversationList').innerHTML=rows.map(c=>{const owner=profiles[c.customer_id]||{},kind=owner.role==='merchant'?'تاجر':['courier','courier_disabled'].includes(owner.role)?'مندوب':'عميل';return `<button class="secondary full support-conversation-choice" data-support-open="${esc(c.id)}"><b>${esc(kind)} · ${esc(owner.full_name||'حساب بدون اسم')}</b><small>${esc(c.subject||'محادثة دعم')} · ${esc(owner.phone||'بدون هاتف')} · ${c.status==='open'?'مفتوحة':'مغلقة'}</small></button>`}).join('')||'<p class="hint">لا توجد محادثات.</p>';
document.querySelectorAll('[data-support-open]').forEach(b=>b.onclick=()=>openSupportAdminConversation(b.dataset.supportOpen));
if(supportAdminConversationId)await openSupportAdminConversation(supportAdminConversationId)}
async function openSupportAdminConversation(id){supportAdminConversationId=id;
const {data,error}=await db.from('w_support_messages').select('id,sender_role,body,created_at').eq('conversation_id',id).order('created_at');
if(error){$('supportAdminMessages').textContent=error.message;
return}const convo=await db.from('w_support_conversations').select('customer_id').eq('id',id).maybeSingle();const ownerId=convo.data?.customer_id;let ownerRole='customer';if(ownerId){const pr=await db.from('w_profiles').select('role').eq('id',ownerId).maybeSingle();ownerRole=pr.data?.role||'customer'}const ownerLabel=ownerRole==='merchant'?'التاجر':['courier','courier_disabled'].includes(ownerRole)?'المندوب':'العميل';$('supportAdminMessages').innerHTML=(data||[]).map(m=>`<div class="support-message ${m.sender_role==='admin'?'support-admin':'support-customer'}"><b>${m.sender_role==='admin'?'الإدارة':ownerLabel}</b><p>${esc(m.body)}</p><small>${new Date(m.created_at).toLocaleString('ar-EG')}</small></div>`).join('')||'<p class="hint">لا توجد رسائل.</p>'}
async function sendSupportAdminReply(){if(!supportAdminConversationId)return toast('اختار محادثة أولًا.');
const body=$('supportAdminReply').value.trim();
if(!body)return toast('اكتب الرد.');
const {error}=await db.from('w_support_messages').insert({conversation_id:supportAdminConversationId,sender_id:user.id,sender_role:'admin',body});
if(error)return toast('تعذر إرسال الرد: '+error.message);
$('supportAdminReply').value='';
await openSupportAdminConversation(supportAdminConversationId);
await loadSupportAdmin()}

// Courier application accepts partial submissions and explicitly lists missing fields.
async function loadCourierApplication(){if(!db||!user||!$('courierApplicationStatus'))return;
const {data,error}=await db.from('w_courier_applications').select('*').eq('user_id',user.id).maybeSingle();
if(error){$('courierApplicationStatus').textContent='تعذر تحميل حالة الطلب: '+error.message;
return}if(!data){$('courierApplicationStatus').textContent='لم ترسل طلب تسجيل بعد.';
return}for(const [id,key] of [['courierFullName','full_name'],['courierPhone','phone'],['courierVehicleType','vehicle_type'],['courierVehiclePlate','vehicle_plate'],['courierLicenseUrl','license_image_url'],['courierNotes','notes']])if($(id))$(id).value=data[key]||'';
$('courierMissingFields').textContent=(data.missing_fields||[]).length?'بيانات ناقصة: '+data.missing_fields.join('، '):'البيانات الأساسية مكتملة.';
$('courierApplicationStatus').textContent=data.status==='pending'?'طلبك قيد مراجعة الإدارة.':data.status==='approved'?'تم قبول طلبك كمندوب.':`تم رفض الطلب: ${data.rejection_reason||'راجع الإدارة'}. يمكنك تعديل البيانات وإعادة التقديم.`}
async function submitCourierApplication(){if(!db||!user)return toast('سجّل الدخول أولًا.');
const values={full_name:$('courierFullName').value.trim(),phone:$('courierPhone').value.trim(),vehicle_type:$('courierVehicleType').value.trim(),vehicle_plate:$('courierVehiclePlate').value.trim(),license_image_url:$('courierLicenseUrl').value.trim(),notes:$('courierNotes').value.trim()};
const labels={full_name:'الاسم بالكامل',phone:'رقم الموبايل',vehicle_type:'نوع وسيلة التوصيل',vehicle_plate:'رقم اللوحة',license_image_url:'صورة الرخصة'};
const missing_fields=Object.keys(labels).filter(k=>!values[k]).map(k=>labels[k]);
const {error}=await db.from('w_courier_applications').upsert({user_id:user.id,...values,missing_fields,status:'pending',rejection_reason:null,updated_at:new Date().toISOString()},{onConflict:'user_id'});
if(error)return toast('تعذر إرسال طلب المندوب: '+error.message);
$('courierMissingFields').textContent=missing_fields.length?'بيانات ناقصة: '+missing_fields.join('، '):'البيانات الأساسية مكتملة.';
toast('تم إرسال طلبك للمراجعة حتى مع وجود بيانات ناقصة.');
await loadCourierApplication()}
async function loadCourierApplications(){if(!db||profile?.role!=='admin')return;
const {data,error}=await db.from('w_courier_applications').select('*').order('created_at',{ascending:false}).limit(100);
if(error){$('courierApplicationsList').innerHTML=`<p class="hint">تعذر تحميل الطلبات: ${esc(error.message)} — تأكد من تشغيل V28.</p>`;
return}const rows=data||[];
$('courierApplicationsList').innerHTML=rows.map(a=>`<article class="order"><b>${esc(a.full_name||'اسم غير مكتمل')} — ${a.status==='pending'?'قيد المراجعة':a.status==='approved'?'مقبول':'مرفوض'}</b><p>الهاتف: ${esc(a.phone||'غير موجود')} · وسيلة التوصيل: ${esc(a.vehicle_type||'غير محددة')} · اللوحة: ${esc(a.vehicle_plate||'غير موجودة')}</p><small>الرخصة: ${a.license_image_url?`<a href="${esc(a.license_image_url)}" target="_blank" rel="noopener">عرض</a>`:'غير مرفوعة'}</small><p class="hint">${(a.missing_fields||[]).length?'البيانات الناقصة: '+esc(a.missing_fields.join('، ')):'لا توجد بيانات ناقصة حسب النموذج.'}</p>${a.notes?`<p>${esc(a.notes)}</p>`:''}${a.status==='pending'?`<div class="two"><button class="primary" data-courier-approve="${esc(a.id)}">موافقة</button><button class="danger" data-courier-reject="${esc(a.id)}">رفض</button></div>`:''}${a.status==='approved'?`<button type="button" class="danger" data-courier-remove-approved="${esc(a.user_id)}">إزالة من المندوبين النشطين</button>`:''}${a.rejection_reason?`<small>سبب الرفض: ${esc(a.rejection_reason)}</small>`:''}</article>`).join('')||'<p class="hint">لا توجد طلبات تسجيل حتى الآن.</p>';
document.querySelectorAll('[data-courier-approve]').forEach(b=>b.onclick=()=>reviewCourierApplication(b.dataset.courierApprove,'approved'));
document.querySelectorAll('[data-courier-reject]').forEach(b=>b.onclick=()=>reviewCourierApplication(b.dataset.courierReject,'rejected'));
document.querySelectorAll('[data-courier-remove-approved]').forEach(b=>b.onclick=async()=>{const courierId=b.dataset.courierRemoveApproved;if(!courierId)return toast('حساب المندوب غير معروف.');if(!confirm('إزالة هذا المندوب من قائمة المندوبين النشطين؟ ستظل طلباته وسجلاته المالية محفوظة، ولن يمكن إيقافه إذا كان لديه طلبات جارية.'))return;b.disabled=true;const {error}=await db.rpc('w_admin_set_courier_active',{p_courier_id:courierId,p_active:false});b.disabled=false;if(error)return toast('تعذر إزالة المندوب: '+error.message);toast('تمت إزالة المندوب من النشطين مع الاحتفاظ بسجلاته.');await Promise.all([loadCourierApplications(),loadAdminCourierDirectory()])})}

async function loadAdminCourierDirectory(){if(!db||profile?.role!=='admin'||!$('adminCourierDirectory'))return;
const {data,error}=await db.from('w_profiles').select('id,full_name,phone,role,created_at').in('role',['courier','courier_disabled']).order('full_name').limit(300);
if(error){$('adminCourierDirectory').innerHTML=`<p class="hint">تعذر تحميل قائمة المندوبين: ${esc(error.message)}</p>`;return}
const rows=data||[];
$('adminCourierDirectory').innerHTML=rows.map(c=>`<article class="order"><b>${esc(c.full_name||'مندوب بدون اسم')}</b><p>الهاتف: ${esc(c.phone||'غير مسجل')}</p><p class="hint">الحالة: ${c.role==='courier'?'نشط':'موقوف'}</p><button type="button" class="${c.role==='courier'?'danger':'primary'}" data-courier-toggle="${esc(c.id)}" data-active="${c.role==='courier'?'false':'true'}">${c.role==='courier'?'إزالة المندوب من النشطين':'إعادة تفعيل المندوب'}</button></article>`).join('')||'<p class="hint">لا يوجد مندوبون مسجلون حاليًا.</p>';
document.querySelectorAll('[data-courier-toggle]').forEach(b=>b.onclick=async()=>{const active=b.dataset.active==='true';const msg=active?'إعادة تفعيل هذا المندوب؟':'إيقاف هذا المندوب؟ لن يُسمح له باستقبال طلبات جديدة، وستظل طلباته وسجلاته المالية محفوظة.';if(!confirm(msg))return;b.disabled=true;const {data,error}=await db.rpc('w_admin_set_courier_active',{p_courier_id:b.dataset.courierToggle,p_active:active});b.disabled=false;if(error)return toast('تعذر تحديث المندوب: '+error.message);toast(active?'تمت إعادة تفعيل المندوب.':'تمت إزالة المندوب من النشطين مع الاحتفاظ بسجلاته.');await loadAdminCourierDirectory()})}

async function reviewCourierApplication(id,decision){const reason=decision==='rejected'?prompt('اكتب سبب الرفض ليصل للمندوب:'):null;
if(decision==='rejected'&&!String(reason||'').trim())return toast('لازم تكتب سبب الرفض.');
const {error}=await db.rpc('w_review_courier_application',{p_application_id:id,p_decision:decision,p_rejection_reason:reason||null});
if(error)return toast('تعذرت مراجعة الطلب: '+error.message);
toast(decision==='approved'?'تم قبول المندوب وإرسال إشعار له.':'تم رفض الطلب وإرسال السبب للمندوب.');
await loadCourierApplications()}
async function loadCourierDashboard(){if(!user||profile?.role!=='courier')return;
loadCourierSettlementInfo();
$('courierWelcome').textContent='أهلًا '+(profile.full_name||'بك')+' — طلبات التوصيل المسندة إليك.';
const {data:presence}=await db.from('w_courier_presence').select('is_online').eq('user_id',user.id).maybeSingle();
$('courierToggleOnline').textContent=presence?.is_online?'إيقاف استقبال الطلبات':'تشغيل استقبال الطلبات';
if(presence?.is_online&&!courierHeartbeat)courierHeartbeat=setInterval(()=>{navigator.geolocation?.getCurrentPosition(pos=>db.from('w_courier_presence').update({location:{type:'Point',coordinates:[pos.coords.longitude,pos.coords.latitude]},last_seen_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('user_id',user.id).then(()=>{}),()=>{}, {enableHighAccuracy:true,timeout:10000,maximumAge:30000})},20000);
if(!presence?.is_online&&courierHeartbeat){clearInterval(courierHeartbeat);
courierHeartbeat=null}const {data,error}=await db.from('w_orders').select('id,status,total,delivery_address,location,created_at,customer_id,courier_accepted_at,estimated_preparation_minutes,estimated_preparation_ready_at,w_order_items(product_name,variant_name,quantity,line_total,customer_note,selected_options)').eq('assigned_courier_id',user.id).not('status','eq','cancelled').order('created_at',{ascending:false});
if(error){$('courierOrders').textContent='تعذر تحميل الطلبات: '+error.message;
return}const rows=data||[];const customerIds=[...new Set(rows.map(o=>o.customer_id).filter(Boolean))];let customerById={};if(customerIds.length){const customers=await db.from('w_profiles').select('id,full_name,phone').in('id',customerIds);if(customers.error)console.warn('Courier customer contact lookup unavailable:',customers.error.message);else customerById=Object.fromEntries((customers.data||[]).map(c=>[c.id,c]));}
for(const o of rows){if(o.status==='delivered')continue;try{const {error:seenError}=await db.rpc('w_courier_mark_order_seen',{p_order_id:o.id});if(seenError)console.warn('Courier seen marker skipped:',seenError.message)}catch(e){console.warn('Courier seen marker skipped:',e)}}
for(const entry of courierOrderMapInstances.values()){try{entry.marker?.setMap(null);entry.map=null}catch(_){}}courierOrderMapInstances.clear();
initCourierWorkspace();$('courierOrders').innerHTML=rows.map(o=>{const customer=customerById[o.customer_id]||{},customerPhone=String(customer.phone||'').trim(),customerTel=customerPhone.replace(/[^+\d]/g,'');return `<article class="order" data-courier-order-card="${esc(o.id)}" data-courier-order-status="${esc(o.status)}" data-courier-accepted="${o.courier_accepted_at?'true':'false'}"><b>طلب #${orderCode(o.id)} — ${money(o.total)}</b><p>${esc(o.delivery_address||'')}</p><section class="order-courier-contact"><b>بيانات العميل</b><p>${esc(customer.full_name||'عميل إنجاز')}</p>${customerPhone?`<div class="order-courier-actions"><a class="secondary" href="tel:${esc(customerTel)}">☎ اتصال بالعميل: ${esc(customerPhone)}</a></div>`:'<small class="hint">رقم هاتف العميل غير متاح حاليًا.</small>'}</section>${(()=>{const c=o.location?.type==='Point'&&Array.isArray(o.location.coordinates)&&o.location.coordinates.length===2?{lng:Number(o.location.coordinates[0]),lat:Number(o.location.coordinates[1])}:null;return c&&Number.isFinite(c.lat)&&Number.isFinite(c.lng)&&Math.abs(c.lat)<=90&&Math.abs(c.lng)<=180?`<div class="courier-customer-map-actions"><button type="button" class="secondary" data-courier-show-customer-map="${esc(o.id)}" data-lat="${c.lat}" data-lng="${c.lng}">🗺️ عرض مكان العميل على Google Maps</button><button type="button" class="primary" data-courier-route-customer="${esc(o.id)}" data-lat="${c.lat}" data-lng="${c.lng}">🧭 تحديد المسار من موقعي للعميل</button></div><div id="courierCustomerMap_${esc(o.id)}" class="map" hidden style="height:260px;min-height:260px;margin-top:10px"></div>`:`<p class="hint">موقع العميل على الخريطة غير متوفر لهذا الطلب.</p>`})()}${o.estimated_preparation_minutes!=null?`<p class="hint">تقدير تجهيز الطلب: ${Number(o.estimated_preparation_minutes)} دقيقة تقريبًا</p>`:''}<small>${(o.w_order_items||[]).map(i=>`${esc(i.product_name)}${i.variant_name?` (${esc(i.variant_name)})`:''}${(i.selected_options||[]).length?` [${i.selected_options.map(o=>esc(o.option_name)+(Number(o.extra_price)>0?' + '+money(o.extra_price):'')).join('، ')}]`:''} × ${i.quantity}${i.customer_note?` — ملاحظة: ${esc(i.customer_note)}`:''}`).join('، ')}</small><div class="order-meta">${statusAr(o.status)}</div>${!o.courier_accepted_at&&!['delivered','cancelled'].includes(o.status)?`<button class="primary" data-courier-accept="${esc(o.id)}">قبول مهمة التوصيل</button>`:''}${['pending','accepted','preparing','ready_for_pickup'].includes(o.status)?`<button type="button" class="danger" data-courier-decline="${esc(o.id)}">اعتذار عن الطلب</button>`:''}${o.courier_accepted_at&&o.status==='ready_for_pickup'?`<button class="secondary" data-courier-status="${esc(o.id)}" data-next-status="picked_up">استلمت الطلب من المطعم</button>`:''}${o.courier_accepted_at&&o.status==='picked_up'?`<button class="primary" data-courier-status="${esc(o.id)}" data-next-status="out_for_delivery">الطلب في الطريق للعميل</button>`:''}${o.courier_accepted_at&&o.status==='out_for_delivery'?`<button class="primary" data-courier-status="${esc(o.id)}" data-next-status="delivered">تم التسليم</button>`:''}</article>`}).join('')||'<p class="hint">لا توجد طلبات مسندة إليك حاليًا.</p>';
document.querySelectorAll('[data-courier-show-customer-map]').forEach(b=>b.onclick=()=>showCourierCustomerMap(b.dataset.courierShowCustomerMap,Number(b.dataset.lat),Number(b.dataset.lng),b));
document.querySelectorAll('[data-courier-route-customer]').forEach(b=>b.onclick=()=>openCourierRouteToCustomer(Number(b.dataset.lat),Number(b.dataset.lng),b));
document.querySelectorAll('[data-courier-accept]').forEach(b=>b.onclick=async()=>{b.disabled=true;
const {error}=await db.rpc('w_courier_accept_order',{p_order_id:b.dataset.courierAccept});
if(error){b.disabled=false;
return toast('تعذر قبول الطلب: '+error.message)}toast('تم قبول الطلب');
await loadCourierDashboard()});
document.querySelectorAll('[data-courier-decline]').forEach(b=>b.onclick=async()=>{const reason=prompt('سبب الاعتذار؟ (اختياري)');
if(reason===null)return;
b.disabled=true;
const {error}=await db.rpc('w_courier_decline_order',{p_order_id:b.dataset.courierDecline,p_reason:reason.trim()||null});
if(error){b.disabled=false;return toast(error.message)}
toast('تم الاعتذار وإبلاغ الإدارة');
await loadCourierDashboard()});
document.querySelectorAll('[data-courier-status]').forEach(b=>b.onclick=async()=>{const {error}=await db.rpc('w_courier_update_order_status',{p_order_id:b.dataset.courierStatus,p_status:b.dataset.nextStatus});if(error)return toast(error.message);toast('تم تحديث حالة الطلب');await loadCourierDashboard()});
const customTasks=await db.from('w_custom_place_orders').select('id,user_id,request_type,parcel_size,place_name,place_address,place_location,order_details,delivery_address,delivery_location,items_total,delivery_fee,courier_status,attachment_url').eq('assigned_courier_id',user.id).not('status','in','(completed,rejected)').order('created_at',{ascending:false}).limit(50);if(customTasks.error)console.warn('Custom courier tasks unavailable:',customTasks.error.message);else if(customTasks.data?.length){const customCustomerIds=[...new Set(customTasks.data.map(x=>x.user_id).filter(Boolean))];let customCustomerById={};if(customCustomerIds.length){const customers=await db.from('w_profiles').select('id,full_name,phone').in('id',customCustomerIds);if(customers.error)console.warn('Courier custom-task contact lookup unavailable:',customers.error.message);else customCustomerById=Object.fromEntries((customers.data||[]).map(c=>[c.id,c]));}$('courierOrders').innerHTML+=customTasks.data.map(x=>{const customer=customCustomerById[x.user_id]||{},customerPhone=String(customer.phone||'').trim(),customerTel=customerPhone.replace(/[^+\d]/g,'');return `<article class="order" data-courier-custom-status="${esc(x.courier_status||'assigned')}"><b>${esc(({parcel:'توصيل طرد',errand:'مشوار',custom_place:'اطلب من أي مكان'})[x.request_type]||'مهمة خدمة')} · ${esc(x.place_name||'')}</b><p>الاستلام: ${esc(x.place_address||'غير محدد')}</p>${customPointMapLink(x.place_location,x.place_address,'افتح موقع الاستلام') }<p>التسليم: ${esc(x.delivery_address||'غير محدد')}</p>${customPointMapLink(x.delivery_location,x.delivery_address,'افتح موقع التسليم')}<p>${esc(x.order_details||'')}</p><section class="order-courier-contact"><b>بيانات العميل</b><p>${esc(customer.full_name||'عميل إنجاز')}</p>${customerPhone?`<div class="order-courier-actions"><a class="secondary" href="tel:${esc(customerTel)}">☎ اتصال بالعميل: ${esc(customerPhone)}</a></div>`:'<small class="hint">رقم هاتف العميل غير متاح حاليًا.</small>'}</section>${x.parcel_size?`<small>حجم الطرد: ${{small:'صغير',medium:'متوسط',large:'كبير'}[x.parcel_size]||esc(x.parcel_size)}</small>`:''}${x.attachment_url?`<a href="${esc(x.attachment_url)}" target="_blank" rel="noopener">عرض الصورة</a>`:''}<div class="order-meta">${x.courier_status==='assigned'?'مهمة جديدة':x.courier_status==='accepted'?'تم قبول المهمة':x.courier_status==='picked_up'?'تم استلام المهمة':'مهمة مسندة'} · الإجمالي ${money(Number(x.items_total||0)+Number(x.delivery_fee||0))}</div>${x.courier_status==='assigned'?`<button class="primary" data-custom-courier-status="${esc(x.id)}" data-next="accepted">قبول المهمة</button>`:x.courier_status==='accepted'?`<button class="secondary" data-custom-courier-status="${esc(x.id)}" data-next="picked_up">استلمت المهمة</button>`:x.courier_status==='picked_up'?`<button class="primary" data-custom-courier-status="${esc(x.id)}" data-next="delivered">تم التسليم</button>`:''}</article>`}).join('')}document.querySelectorAll('[data-custom-courier-status]').forEach(b=>b.onclick=async()=>{const {error}=await db.rpc('w_courier_update_custom_place_status',{p_order_id:b.dataset.customCourierStatus,p_status:b.dataset.next});if(error)return toast('تعذر تحديث المهمة: '+error.message);toast('تم تحديث حالة المهمة.');await loadCourierDashboard()});applyCourierOrderFilter('new')}
let courierSupportConversationId=null;
function initCourierWorkspace(){const panel=$('courierPanel');if(!panel||panel.dataset.workspaceReady==='1')return;panel.dataset.workspaceReady='1';const tools=panel.querySelector('.admin-tools');const nav=document.createElement('div');nav.className='courier-workspace-tabs';nav.setAttribute('role','tablist');const tabs=[['orders','الطلبات'],['trips','الرحلات'],['settlement','التسوية'],['earnings','الأرباح'],['leave','الإجازات'],['support','تواصل الإدارة']];const panes={};tabs.forEach(([key,label])=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.courierWorkspaceTab=key;b.onclick=()=>showCourierWorkspaceTab(key);nav.appendChild(b);const pane=document.createElement('section');pane.className='courier-workspace-pane';pane.dataset.courierWorkspacePane=key;panes[key]=pane});tools?.insertAdjacentElement('afterend',nav);const orders=$('courierOrders'),trip=panel.querySelector('#courierTripGroups')?.closest('section'),pay=panel.querySelector('#courierPayBalance')?.closest('section'),leave=panel.querySelector('#v61MyLeaves')?.closest('section'),earn=panel.querySelector('#v61EarningsSummary')?.closest('section'),cash=panel.querySelector('#courierCashBalance')?.closest('section');if(orders){const filter=document.createElement('div');filter.className='courier-order-filters';filter.innerHTML='<button type="button" data-courier-order-filter="new">الطلبات الجديدة</button><button type="button" data-courier-order-filter="active">طلبات جاري توصيلها</button><button type="button" data-courier-order-filter="delivered">طلبات تم تسليمها</button>';panes.orders.appendChild(filter);panes.orders.appendChild(orders)}[[trip,'trips'],[pay,'settlement'],[cash,'settlement'],[earn,'earnings'],[leave,'leave']].forEach(([el,key])=>{if(el)panes[key].appendChild(el)});Object.values(panes).forEach(p=>nav.insertAdjacentElement('afterend',p));const support=document.createElement('section');support.id='courierSupportPanel';support.className='panel';support.innerHTML='<h3>تواصل مع الإدارة</h3><p class="hint">ابعت للإدارة لو عندك مشكلة في طلب أو التسوية أو الحساب، وتابع الرد هنا.</p><label>موضوع الرسالة<input id="courierSupportSubject" maxlength="120" placeholder="مشكلة في طلب أو استفسار"></label><div id="courierSupportMessages" class="support-messages"></div><textarea id="courierSupportInput" rows="3" maxlength="4000" placeholder="اكتب رسالتك للإدارة..."></textarea><button type="button" class="primary full" id="courierSupportSend">إرسال الرسالة</button><button type="button" class="secondary full" id="courierSupportRefresh">تحديث المحادثة</button><p id="courierSupportStatus" class="hint"></p>';panes.support.appendChild(support);$('courierSupportSend').onclick=sendCourierSupportMessage;$('courierSupportRefresh').onclick=loadCourierSupport;panel.querySelectorAll('[data-courier-order-filter]').forEach(b=>b.onclick=()=>applyCourierOrderFilter(b.dataset.courierOrderFilter));showCourierWorkspaceTab('orders')}
function showCourierWorkspaceTab(key){const panel=$('courierPanel');if(!panel)return;panel.querySelectorAll('[data-courier-workspace-pane]').forEach(p=>p.hidden=p.dataset.courierWorkspacePane!==key);panel.querySelectorAll('[data-courier-workspace-tab]').forEach(b=>b.classList.toggle('active',b.dataset.courierWorkspaceTab===key));if(key==='support')loadCourierSupport()}
function applyCourierOrderFilter(key){const host=$('courierOrders');if(!host)return;host.querySelectorAll('[data-courier-order-filter]').forEach(b=>b.classList.toggle('active',b.dataset.courierOrderFilter===key));host.querySelectorAll('[data-courier-order-card]').forEach(card=>{const status=card.dataset.courierOrderStatus,accepted=card.dataset.courierAccepted==='true';const bucket=status==='delivered'?'delivered':accepted?'active':'new';card.hidden=bucket!==key});host.querySelectorAll('[data-courier-custom-status]').forEach(card=>{const status=card.dataset.courierCustomStatus||'assigned',bucket=status==='delivered'?'delivered':status==='assigned'?'new':'active';card.hidden=bucket!==key});}
async function loadCourierSupport(){if(!db||!user)return;const status=$('courierSupportStatus'),host=$('courierSupportMessages');const {data,error}=await db.from('w_support_conversations').select('id,subject,status').eq('customer_id',user.id).eq('status','open').ilike('subject','المندوب -%').order('updated_at',{ascending:false}).limit(1).maybeSingle();if(error){if(status)status.textContent='تعذر تحميل المحادثة: '+error.message;return}courierSupportConversationId=data?.id||null;if(!courierSupportConversationId){if(host)host.innerHTML='<p class="hint">ابدأ المحادثة بإرسال أول رسالة.</p>';return}if($('courierSupportSubject'))$('courierSupportSubject').value=data.subject||'';const {data:rows,error:readError}=await db.from('w_support_messages').select('id,sender_role,body,created_at').eq('conversation_id',courierSupportConversationId).order('created_at');if(readError){if(status)status.textContent=readError.message;return}if(host)host.innerHTML=(rows||[]).map(m=>`<div class="support-message ${m.sender_role==='admin'?'support-admin':'support-customer'}"><b>${m.sender_role==='admin'?'إدارة إنجاز':'أنت'}</b><p>${esc(m.body)}</p><small>${new Date(m.created_at).toLocaleString('ar-EG')}</small></div>`).join('')||'<p class="hint">لا توجد رسائل بعد.</p>'}
async function sendCourierSupportMessage(){if(!user)return toast('سجّل الدخول أولًا.');const body=$('courierSupportInput')?.value.trim();if(!body)return toast('اكتب رسالتك أولًا.');try{if(!courierSupportConversationId){const subject='المندوب - '+($('courierSupportSubject')?.value.trim()||'استفسار مندوب');const {data,error}=await db.from('w_support_conversations').insert({customer_id:user.id,courier_id:user.id,subject}).select('id').single();if(error)throw error;courierSupportConversationId=data.id}const {error}=await db.from('w_support_messages').insert({conversation_id:courierSupportConversationId,sender_id:user.id,sender_role:'customer',body});if(error)throw error;$('courierSupportInput').value='';await loadCourierSupport();toast('تم إرسال رسالتك للإدارة.')}catch(e){toast('تعذر إرسال الرسالة: '+(e.message||''))}}

async function toggleCourierOnline(){if(!user||profile?.role!=='courier')return;
const {data:old}=await db.from('w_courier_presence').select('is_online').eq('user_id',user.id).maybeSingle();
if(old?.is_online){const {error}=await db.from('w_courier_presence').upsert({user_id:user.id,is_online:false,updated_at:new Date().toISOString()},{onConflict:'user_id'});
if(error)return toast(error.message);
if(courierHeartbeat){clearInterval(courierHeartbeat);
courierHeartbeat=null}toast('تم إيقاف استقبال الطلبات');
return loadCourierDashboard()}if(!navigator.geolocation)return toast('تحديد الموقع غير مدعوم على جهازك.');
toast('اسمح بتحديد موقعك لتشغيل استقبال الطلبات.');
navigator.geolocation.getCurrentPosition(async pos=>{const location={type:'Point',coordinates:[pos.coords.longitude,pos.coords.latitude]};
const {error}=await db.from('w_courier_presence').upsert({user_id:user.id,is_online:true,location,last_seen_at:new Date().toISOString(),updated_at:new Date().toISOString()},{onConflict:'user_id'});
if(error)return toast('تعذر تشغيل الحالة: '+error.message);
toast('أصبحت متاحًا لاستقبال الطلبات');
await loadCourierDashboard()},()=>toast('تعذر تحديد الموقع. اسمح بالوصول للموقع ثم حاول مرة أخرى.'),{enableHighAccuracy:true,timeout:15000,maximumAge:30000})}

// Customer marketing consent is opt-in and stored per authenticated account.
async function loadMarketingPreference(){if(!db||!user||!$('marketingOptIn'))return;
const {data,error}=await db.from('w_marketing_preferences').select('marketing_opt_in').eq('user_id',user.id).maybeSingle();
if(error){console.warn('Marketing preference unavailable:',error.message);
$('marketingOptIn').checked=false;
return}$('marketingOptIn').checked=!!data?.marketing_opt_in}
async function saveMarketingPreference(){if(!db||!user)return toast('سجّل الدخول أولًا.');
const marketing_opt_in=!!$('marketingOptIn').checked;
const {error}=await db.from('w_marketing_preferences').upsert({user_id:user.id,marketing_opt_in,updated_at:new Date().toISOString()},{onConflict:'user_id'});
if(error)return toast('تعذر حفظ تفضيل العروض: '+error.message);
toast(marketing_opt_in?'تم تفعيل استقبال العروض التسويقية.':'تم إيقاف استقبال العروض التسويقية.')}
function campaignTargetData(type,raw){const vals=String(raw||'').split(/[،,]/).map(x=>x.trim()).filter(Boolean);
if(type==='all')return {};
if(type==='selected_users')return {user_ids:vals};
if(type==='area')return {zone_ids:vals};
if(type==='category')return {categories:vals};
return {}}
async function saveCampaign(){if(!db||profile?.role!=='admin')return toast('هذه الخاصية متاحة للإدارة فقط.');
const title=$('campaignTitle').value.trim(),message=$('campaignMessage').value.trim(),type=$('campaignTargetType').value,mode=$('campaignMode').value,send=!!$('campaignSendNotification').checked,scheduledRaw=$('campaignScheduledAt').value,discount_type=$('campaignDiscountType').value,discount_value=Number($('campaignDiscountValue').value||0);
 if(title.length<2||!message)return toast('اكتب عنوان العرض وتفاصيله.');
if(!Number.isFinite(discount_value)||discount_value<0||(discount_type==='percentage'&&discount_value>100))return toast('راجع قيمة الخصم؛ النسبة لا تتجاوز 100٪.');
if(type!=='all'&&!String($('campaignTargetValues').value||'').trim())return toast('اكتب بيانات الجمهور المستهدف.');
let scheduled_at=null;
if(mode==='scheduled'){if(!scheduledRaw)return toast('حدد موعد إرسال الحملة.');
scheduled_at=new Date(scheduledRaw).toISOString();
if(new Date(scheduled_at)<=new Date())return toast('موعد الجدولة لازم يكون في المستقبل.')}else if(mode==='now')scheduled_at=new Date().toISOString();
let image_url=$('campaignImage').value.trim()||null;
if($('campaignImageFile')?.files?.[0]){try{image_url=await uploadImage($('campaignImageFile').files[0],'campaigns')}catch(e){return toast(e.message||'تعذر رفع صورة العرض')}}const row={title,message,discount_type,discount_value,image_url,action_label:$('campaignActionLabel').value.trim()||null,action_url:$('campaignActionUrl').value.trim()||null,target_type:type,target_data:campaignTargetData(type,$('campaignTargetValues').value),send_notification:send,status:mode==='draft'?'draft':'scheduled',scheduled_at,created_by:user.id,updated_at:new Date().toISOString()};
setBusy('saveCampaign',true);
const {error}=await db.from('w_marketing_campaigns').insert(row);
setBusy('saveCampaign',false);
if(error)return toast('تعذر حفظ الحملة: '+error.message);
$('campaignTitle').value=$('campaignMessage').value=$('campaignImage').value=$('campaignActionLabel').value=$('campaignActionUrl').value=$('campaignTargetValues').value=$('campaignScheduledAt').value='';
if($('campaignImageFile'))$('campaignImageFile').value='';
$('campaignDiscountType').value='none';
$('campaignDiscountValue').value='0';
toast(mode==='draft'?'تم حفظ الحملة كمسودة.':mode==='now'?'تمت جدولة الإرسال الفوري؛ ينفذها المجدول خلال دقيقة تقريبًا.':'تمت جدولة الحملة.');
await loadCampaigns()}
async function loadCampaigns(){if(!db||profile?.role!=='admin'||!$('campaignList'))return;
const {data,error}=await db.from('w_marketing_campaigns').select('id,title,message,status,target_type,send_notification,scheduled_at,sent_at,created_at,discount_type,discount_value').order('created_at',{ascending:false}).limit(30);
if(error){$('campaignList').innerHTML=`<p class="hint">تعذر تحميل الحملات: ${esc(error.message)} — تأكد من تشغيل ترقية V27.</p>`;
return}const rows=data||[];
if(!rows.length){$('campaignList').innerHTML='<p class="hint">لا توجد حملات حتى الآن.</p>';
return}const ids=rows.map(x=>x.id);
const stats=await db.from('w_marketing_recipients').select('campaign_id,delivery_status,notification_id').in('campaign_id',ids);
const notifIds=(stats.data||[]).map(x=>x.notification_id).filter(Boolean);
let reads={};
if(notifIds.length){const nr=await db.from('w_notifications').select('id,is_read').in('id',notifIds);
(nr.data||[]).forEach(n=>reads[n.id]=!!n.is_read)}$('campaignList').innerHTML=rows.map(c=>{const rr=(stats.data||[]).filter(x=>x.campaign_id===c.id),sent=rr.filter(x=>x.delivery_status==='sent').length,seen=rr.filter(x=>x.notification_id&&reads[x.notification_id]).length;
return `<article class="order"><b>${esc(c.title)}</b><p>${esc(c.message)}</p><small>الخصم: ${c.discount_type==='percentage'?Number(c.discount_value)+'٪':c.discount_type==='fixed'?money(c.discount_value):c.discount_type==='free_delivery'?'توصيل مجاني':'بدون خصم'} · الحالة: ${({draft:'مسودة',scheduled:'مجدولة',sending:'جاري الإرسال',sent:'تم الإرسال',cancelled:'ملغاة'})[c.status]||esc(c.status)} · الجمهور: ${{all:'كل العملاء',selected_users:'عملاء محددون',area:'مناطق',category:'أقسام'}[c.target_type]||esc(c.target_type)}</small><div class="order-meta">${c.send_notification?`مرسل: ${sent} · تمت قراءته: ${seen}`:'عرض بدون إشعار'}${c.scheduled_at&&c.status==='scheduled'?' · الموعد '+new Date(c.scheduled_at).toLocaleString('ar-EG'):''}</div>${c.status==='draft'||c.status==='scheduled'?`<button class="secondary" data-cancel-campaign="${esc(c.id)}">إلغاء الحملة</button>`:''}</article>`}).join('');
document.querySelectorAll('[data-cancel-campaign]').forEach(b=>b.onclick=()=>cancelCampaign(b.dataset.cancelCampaign))}
async function cancelCampaign(id){const {error}=await db.from('w_marketing_campaigns').update({status:'cancelled',updated_at:new Date().toISOString()}).eq('id',id).in('status',['draft','scheduled']);
if(error)return toast('تعذر إلغاء الحملة: '+error.message);
toast('تم إلغاء الحملة');
await loadCampaigns()}

async function saveAccountName(){if(!user)return toast('سجّل الدخول أولًا.');
const full_name=$('accountName').value.trim();
if(!full_name)return toast('اكتب الاسم بالكامل.');
const {error}=await db.from('w_profiles').update({full_name,updated_at:new Date().toISOString()}).eq('id',user.id);
if(error)return toast('تعذر حفظ الاسم: '+error.message);
profile={...profile,full_name};
$('accountWelcome').textContent=full_name;
toast('تم حفظ الاسم') }
async function saveAccountPhone(){if(!user)return toast('سجّل الدخول أولًا.');
const phone=normalizeEgyptPhone($('accountPhone').value);
if(!phone)return toast('اكتب رقم موبايل مصري صحيح.');
const {error}=await db.from('w_profiles').update({phone,updated_at:new Date().toISOString()}).eq('id',user.id);
if(error)return toast('تعذر حفظ الرقم: '+error.message);
profile={...profile,phone};
toast('تم حفظ رقم الهاتف. تأكيد SMS غير مفعّل حاليًا.') }
async function changePassword(){if(!user)return toast('سجّل الدخول أولًا.');
const old=$('currentPassword').value,a=$('newPassword').value,b=$('confirmPassword').value;
if(!old)return toast('اكتب كلمة المرور القديمة.');
if(a.length<8||!/[A-Z]/.test(a)||!/[a-z]/.test(a)||!/[0-9]/.test(a))return toast('كلمة المرور لازم تكون 8 أحرف على الأقل وتحتوي حرفًا كبيرًا وحرفًا صغيرًا ورقمًا.');
if(a!==b)return toast('تأكيد كلمة المرور غير مطابق.');
const {error:verifyError}=await db.auth.signInWithPassword({email:user.email,password:old});
if(verifyError)return toast('كلمة المرور القديمة غير صحيحة.');
const {error}=await db.auth.updateUser({password:a});
if(error)return toast('تعذر تغيير كلمة المرور: '+error.message);
$('currentPassword').value=$('newPassword').value=$('confirmPassword').value='';
toast('تم تحديث كلمة المرور بنجاح')}
function locateMe(){if(!navigator.geolocation)return toast('المتصفح لا يدعم تحديد الموقع.');
toast('جاري تحديد موقعك…');
navigator.geolocation.getCurrentPosition(pos=>{const lat=pos.coords.latitude,lng=pos.coords.longitude;
if(window.google?.maps&&customerMap instanceof google.maps.Map){customerMap.setCenter({lat,lng});
customerMap.setZoom(17);
setGooglePoint({lat,lng})}else if(customerMapEngine==='maplibre'&&customerMap){customerMap.flyTo({center:[lng,lat],zoom:17});
setMapLibrePoint(lng,lat,false)}else if(customerMap&&window.L){const ll=L.latLng(lat,lng);
selectedPoint=ll;
customerMap.setView(ll,16);
if(customerMarker)customerMap.removeLayer(customerMarker);
customerMarker=L.marker(ll,{draggable:true}).addTo(customerMap).bindPopup('موقع التوصيل').openPopup();
customerMarker.on('dragend',e=>{selectedPoint=e.target.getLatLng();
updateSelectedZone()});
updateSelectedZone()}else{selectedPoint={lat,lng};updateSelectedZone()}},err=>toast(err.code===1?'اسمح للتطبيق باستخدام الموقع من إعدادات الهاتف.':'تعذر تحديد الموقع؛ حرّك العلامة على الخريطة يدويًا.'),{enableHighAccuracy:true,timeout:15000,maximumAge:30000})}
async function shareOrderSummary(order){const lines=(order.w_order_items||[]).map(i=>`${i.product_name}${i.variant_name?' ('+i.variant_name+')':''}${(i.selected_options||[]).length?' ['+i.selected_options.map(o=>o.option_name).join('، ')+']':''} × ${i.quantity}`).join('، ');
const message=`طلب من إنجاز #${orderCode(order.id)}\nالحالة: ${statusAr(order.status)}\n${lines}\nالإجمالي: ${money(order.total)}\nرابط تطبيق إنجاز: ${appBaseUrl()}`;
try{if(navigator.share){await navigator.share({title:`طلب إنجاز #${orderCode(order.id)}`,text:message});
}else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(message);
toast('تم نسخ ملخص الطلب للمشاركة.')}else toast('المشاركة غير مدعومة على هذا المتصفح.')}catch(e){if(e?.name!=='AbortError')toast('تعذر مشاركة الطلب.')}}
function orderProgressMarkup(status){
 if(status==='cancelled')return '';
 const labels=['اتقبل','بيتجهز','في الطريق','اتسلّم'];
 const reached={pending:0,accepted:1,preparing:2,ready_for_pickup:2,picked_up:3,out_for_delivery:3,delivered:4}[status]??0;
 return `<div class="order-steps" role="img" aria-label="مراحل الطلب: ${status==='pending'?'بانتظار القبول':labels[reached-1]||''}">${labels.map((label,i)=>`<div class="order-step${i<reached?' is-done':''}"><i></i><span>${label}</span></div>`).join('')}</div>${status==='pending'?'<p class="order-steps-note">الطلب بانتظار قبول المحل</p>':''}`;
}
async function loadMyOrders(){
 const host=$('orders');
 if(!host)return;
 if(!db||!user){host.innerHTML='<p class="muted">سجّل الدخول لعرض طلباتك.</p>';
return}
 host.innerHTML='<p class="muted">جاري تحميل طلباتك…</p>';
 let result=await db.from('w_orders')
  .select('id,status,total,delivery_address,location,created_at,assigned_courier_id,courier_accepted_at,w_order_items(product_id,product_name,variant_name,variant_id,quantity,line_total,customer_note,selected_options)')
  .eq('customer_id',user.id).order('created_at',{ascending:false}).limit(25);
 // لو علاقة تفاصيل المنتجات غير معرفة في قاعدة البيانات، حمّل الطلبات الأساسية أولًا.
 if(result.error){
  console.warn('My orders with items query failed; retrying basic orders:',result.error);
  result=await db.from('w_orders').select('id,status,total,delivery_address,created_at,assigned_courier_id,courier_accepted_at')
   .eq('customer_id',user.id).order('created_at',{ascending:false}).limit(25);
 }
 if(result.error){
  console.error('My orders load failed:',result.error);
  host.innerHTML=`<p class="muted">تعذر تحميل طلباتك حاليًا. ${esc(result.error.message||'حدث خطأ غير معروف')}</p><button type="button" class="secondary" id="retryMyOrders">إعادة المحاولة</button>`;
  $('retryMyOrders')?.addEventListener('click',loadMyOrders);
  return;
 }
 const rows=result.data||[];
 // جلب تفاصيل المنتجات بشكل منفصل عند الحاجة، حتى لا يمنع تعطل العلاقة ظهور الطلبات.
 if(rows.length&&rows.some(o=>!Array.isArray(o.w_order_items))){
  const ids=rows.map(o=>o.id);
  const itemsResult=await db.from('w_order_items').select('order_id,product_id,product_name,variant_name,variant_id,quantity,line_total,customer_note,selected_options').in('order_id',ids);
  if(!itemsResult.error){
   const byOrder={};
   (itemsResult.data||[]).forEach(item=>(byOrder[item.order_id]??=[]).push(item));
   rows.forEach(o=>{if(!Array.isArray(o.w_order_items))o.w_order_items=byOrder[o.id]||[]});
  }else console.warn('Could not load order items separately:',itemsResult.error);
 }
 // التفاصيل الإضافية والتقييمات اختيارية؛ فشلها لا يعطل عرض الطلبات.
 if(rows.length){
  const ids=rows.map(o=>o.id);
  const [extraResult,ratingResult]=await Promise.all([
   db.from('w_orders').select('id,payment_method,payment_status,schedule_type,scheduled_for,estimated_preparation_minutes,estimated_preparation_ready_at').in('id',ids),
   db.from('w_order_ratings').select('order_id,rating,comment').in('order_id',ids).eq('customer_id',user.id)
  ]);
  if(!extraResult.error){const extraById=Object.fromEntries((extraResult.data||[]).map(x=>[x.id,x]));
rows.forEach(o=>Object.assign(o,extraById[o.id]||{}))}
  else console.warn('Optional order details unavailable:',extraResult.error);
  if(!ratingResult.error){const ratingById=Object.fromEntries((ratingResult.data||[]).map(x=>[x.order_id,x]));
rows.forEach(o=>o._rating=ratingById[o.id]||null)}
  else console.warn('Optional order ratings unavailable:',ratingResult.error);
 }
 const cancelledIds=rows.filter(o=>o.status==='cancelled').map(o=>o.id);
 if(cancelledIds.length){const refunds=await db.from('w_wallet_transactions').select('order_id,amount_delta').eq('user_id',user.id).eq('transaction_type','refund').in('order_id',cancelledIds);
  if(!refunds.error)(refunds.data||[]).forEach(t=>{const o=rows.find(x=>x.id===t.order_id);if(o)o._refund=Number(t.amount_delta)})}
 // بيانات المندوب تظهر لصاحب الطلب فقط، وللطلبات النشطة بعد إسناد المندوب.
 const activeCourierIds=[...new Set(rows.filter(o=>o.assigned_courier_id&&!['delivered','cancelled'].includes(o.status)).map(o=>o.assigned_courier_id))];
 if(activeCourierIds.length){
  const courierProfiles=await db.from('w_profiles').select('id,full_name,phone,avatar_url').in('id',activeCourierIds);
  if(!courierProfiles.error){const courierById=Object.fromEntries((courierProfiles.data||[]).map(c=>[c.id,c]));rows.forEach(o=>{if(o.assigned_courier_id)o._courier=courierById[o.assigned_courier_id]||null})}
  else console.warn('Courier contact details are unavailable:',courierProfiles.error);
 }
 host.innerHTML=rows.map(o=>{
  const rating=o._rating||null;
  const items=o.w_order_items||[];
  const orderCoords=o.location?.type==='Point'&&Array.isArray(o.location.coordinates)&&o.location.coordinates.length===2?{lng:Number(o.location.coordinates[0]),lat:Number(o.location.coordinates[1])}:null;
  const closed=['delivered','cancelled'].includes(o.status);
  return `<article class="order order-v2${closed?' is-closed':''}" data-order-card="${esc(o.id)}"><div class="order-v2-head"><b>طلب #${orderCode(o.id)}</b><span class="order-badge status-${esc(o.status)}">${esc(statusAr(o.status))}</span></div><div class="order-v2-total"><span>${new Date(o.created_at).toLocaleDateString('ar-EG',{day:'numeric',month:'long'})}</span><b>${money(o.total)}</b></div>${closed?'<details class="order-more"><summary>التفاصيل</summary>':''}<p class="order-address">${esc(o.delivery_address||'العنوان غير مسجل')}</p><small class="order-items">${items.map(i=>`${esc(i.product_name||'منتج')}${i.variant_name?` (${esc(i.variant_name)})`:''}${(i.selected_options||[]).length?` [${i.selected_options.map(o=>esc(o.option_name)+(Number(o.extra_price)>0?' + '+money(o.extra_price):'')).join('، ')}]`:''} × ${Number(i.quantity||1)}${i.customer_note?` — ملاحظة: ${esc(i.customer_note)}`:''}`).join('، ')||'تفاصيل المنتجات غير متاحة حاليًا'}</small>${o.schedule_type==='scheduled'&&o.scheduled_for?`<p class="hint">موعد التوصيل المجدول: ${new Date(o.scheduled_for).toLocaleString('ar-EG',{timeZone:'Africa/Cairo'})}</p>`:''}${o.estimated_preparation_minutes!=null?`<p class="hint">تقدير تجهيز الطلب: ${Number(o.estimated_preparation_minutes)} دقيقة تقريبًا${o.estimated_preparation_ready_at?` — اكتمال التجهيز المتوقع ${new Date(o.estimated_preparation_ready_at).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit',timeZone:'Africa/Cairo'})}`:''}</p>`:''}${orderProgressMarkup(o.status)}${o.status==='pending'?`<button type="button" class="danger full" data-cancel-my-order="${esc(o.id)}">إلغاء الطلب</button>`:''}${o._refund>0?`<p class="hint">💰 رجع لمحفظتك ${money(o._refund)}</p>`:''}${o.assigned_courier_id&&!['delivered','cancelled'].includes(o.status)?(()=>{const c=o._courier||{},phone=String(c.phone||'').trim(),digits=phone.replace(/\D/g,''),international=digits?(digits.startsWith('00')?digits.slice(2):digits.startsWith('20')?digits:'20'+digits.replace(/^0/,'')):'',wa=international,tel=international?'+'+international:'';return `<section class="order-courier-contact"><div class="order-courier-profile">${c.avatar_url?`<img src="${esc(c.avatar_url)}" alt="صورة المندوب" loading="lazy">`:'<span class="order-courier-avatar-fallback">🛵</span>'}<div><b>${esc(c.full_name||'مندوب إنجاز')}</b><small>مندوب الطلب</small></div></div>${phone?`<div class="order-courier-actions"><a class="secondary" href="tel:${esc(tel)}">☎ اتصال</a><a class="secondary" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener noreferrer">واتساب</a></div>`:'<small class="hint">رقم التواصل غير متاح حاليًا.</small>'}${o.courier_accepted_at&&!['delivered','cancelled'].includes(o.status)?`<button class="primary full order-track-button" data-track-courier="${esc(o.assigned_courier_id)}" data-target-lng="${orderCoords&&Number.isFinite(orderCoords.lng)?orderCoords.lng:''}" data-target-lat="${orderCoords&&Number.isFinite(orderCoords.lat)?orderCoords.lat:''}">📍 تتبع طلبك</button>`:''}</section>`})():''}${['instapay','vodafone_cash','orange_cash','etisalat_cash','we_pay'].includes(o.payment_method)?`<small class="hint">الدفع عبر ${paymentMethodLabel(o.payment_method)} — ${o.payment_status==='paid'?'تم تأكيد الدفع':o.payment_status==='failed'?'مرفوض أو يحتاج إعادة طلب':'بانتظار مراجعة الإدارة'}</small>`:''}${o.status==='delivered'?(rating?`<p class="hint">تقييمك: ${'★'.repeat(Number(rating.rating))}${'☆'.repeat(5-Number(rating.rating))}</p>`:`<button class="secondary" data-rate-order="${esc(o.id)}">قيّم تجربتك (اختياري)</button>`):''}<div class="order-v2-actions"><button class="secondary" data-share-order="${esc(o.id)}">مشاركة الطلب</button><button class="secondary" data-v61-complain="${esc(o.id)}">إرسال شكوى</button></div>${closed?`</details><button class="primary full order-again" data-reorder="${esc(o.id)}">اطلب تاني</button>`:''}</article>`;
 }).join('')||'<p class="muted">لا توجد طلبات حتى الآن.</p>';
 document.querySelectorAll('[data-share-order]').forEach(b=>b.onclick=()=>{const o=rows.find(x=>String(x.id)===b.dataset.shareOrder);
if(o)shareOrderSummary(o)});
 document.querySelectorAll('[data-cancel-my-order]').forEach(b=>b.onclick=()=>cancelMyOrder(b.dataset.cancelMyOrder,b));
 document.querySelectorAll('[data-rate-order]').forEach(b=>b.onclick=()=>rateOrder(b.dataset.rateOrder));
 document.querySelectorAll('[data-track-courier]').forEach(b=>b.onclick=()=>{const lng=b.dataset.targetLng===''?NaN:Number(b.dataset.targetLng),lat=b.dataset.targetLat===''?NaN:Number(b.dataset.targetLat);
startCourierTracking(b.dataset.trackCourier,Number.isFinite(lng)&&Number.isFinite(lat)?{lng,lat}:null)});
 document.querySelectorAll('[data-reorder]').forEach(b=>b.onclick=()=>reorderPreviousOrder(b.dataset.reorder));
}
async function openCourierRouteToCustomer(lat,lng,button){
 if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return toast('موقع العميل غير صالح لتحديد المسار.');
 if(!navigator.geolocation)return toast('تحديد موقعك غير مدعوم على جهازك.');
 if(button)button.disabled=true;
 try{
  const position=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:15000,maximumAge:10000}));
  const origin=`${position.coords.latitude},${position.coords.longitude}`;
  const destination=`${lat},${lng}`;
  const url=`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&travelmode=driving&dir_action=navigate`;
  window.open(url,'_blank','noopener,noreferrer');
 }catch(error){
  const message=error?.code===1?'اسمح للتطبيق باستخدام موقعك لتحديد نقطة البداية.':error?.code===3?'انتهت مهلة تحديد موقعك. شغّل GPS وحاول مرة تانية.':'تعذر تحديد موقعك الحالي. تأكد من تشغيل GPS.';
  toast(message);
 }finally{if(button)button.disabled=false}
}
async function showCourierCustomerMap(orderId,lat,lng,button){
 const host=$('courierCustomerMap_'+orderId);
 if(!host||!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return;
 const opening=host.hidden;
 host.hidden=!opening;
 if(!opening){if(button)button.textContent='🗺️ عرض مكان العميل على Google Maps';return}
 if(button)button.textContent='إخفاء خريطة مكان العميل';
 try{
  await enjazLoadGoogleMaps();
  let entry=courierOrderMapInstances.get(String(orderId));
  if(!entry){
   const point={lat,lng};
   const map=new google.maps.Map(host,{center:point,zoom:16,mapTypeId:'roadmap',mapTypeControl:true,streetViewControl:true,fullscreenControl:true,zoomControl:true,gestureHandling:'greedy'});
   const marker=new google.maps.Marker({map,position:point,title:'مكان العميل المحدد وقت الطلب',label:{text:'العميل',color:'#ffffff',fontWeight:'bold'}});
   marker.addListener('click',()=>{const info=new google.maps.InfoWindow({content:'مكان العميل المحدد وقت الطلب'});info.open({map,anchor:marker})});
   entry={map,marker};courierOrderMapInstances.set(String(orderId),entry);
  }else{entry.map.setCenter({lat,lng});entry.marker.setPosition({lat,lng})}
  setTimeout(()=>{google.maps.event.trigger(entry.map,'resize');entry.map.setCenter({lat,lng})},120);
 }catch(error){host.hidden=true;if(button){button.textContent='🗺️ عرض مكان العميل على Google Maps'}toast(error.message||'تعذر تحميل خريطة Google لمكان العميل.')}
}
function stopCourierTracking(){
 if(courierTrackTimer){clearInterval(courierTrackTimer);courierTrackTimer=null}
 if(courierTrackChannel&&db){db.removeChannel(courierTrackChannel);courierTrackChannel=null}
 if(courierTrackMarker){courierTrackMarker.setMap(null);courierTrackMarker=null}
 if(courierTrackDestinationMarker){courierTrackDestinationMarker.setMap(null);courierTrackDestinationMarker=null}
 if(courierTrackRouteLine){courierTrackRouteLine.setMap(null);courierTrackRouteLine=null}
 if(courierTrackMap){courierTrackMap=null}
 const host=$('courierTrackingMap');if(host)host.replaceChildren();
}
async function startCourierTracking(courierId,destination=null){
 const panel=$('courierTrackingPanel');if(!panel)return;
 panel.hidden=false;stopCourierTracking();
 destination=destination&&Number.isFinite(destination.lat)&&Number.isFinite(destination.lng)&&Math.abs(destination.lat)<=90&&Math.abs(destination.lng)<=180?destination:null;
 let destinationMarker=null,routeLine=null,lastRouteAt=0,lastRouteOrigin=null,routeEtaMinutes=null,updating=false;
 try{
  await enjazLoadGoogleMaps();
  const center=destination||{lat:30.9706,lng:31.1669};
  courierTrackMap=new google.maps.Map($('courierTrackingMap'),{center,zoom:destination?14:13,mapTypeId:'roadmap',mapTypeControl:true,streetViewControl:true,fullscreenControl:true,zoomControl:true,gestureHandling:'greedy'});
  if(destination){
   destinationMarker=new google.maps.Marker({map:courierTrackMap,position:destination,title:'مكان التوصيل الذي حدده العميل',label:{text:'العميل',color:'#ffffff',fontWeight:'bold'}});
   routeLine=new google.maps.Polyline({map:courierTrackMap,path:[],geodesic:true,strokeColor:'#f36b2b',strokeOpacity:.9,strokeWeight:5});
   courierTrackDestinationMarker=destinationMarker;courierTrackRouteLine=routeLine;
  }
  setTimeout(()=>{if(courierTrackMap)google.maps.event.trigger(courierTrackMap,'resize')},180);
 }catch(error){$('courierTrackingStatus').textContent=error.message||'تعذر تحميل Google Maps. راجع إعدادات المفتاح.';return}
 const refreshRoadRoute=async(lng,lat)=>{
  if(!destination)return;
  const now=Date.now(),moved=!lastRouteOrigin||Math.hypot((lng-lastRouteOrigin.lng)*Math.cos(lat*Math.PI/180),lat-lastRouteOrigin.lat)>0.0015;
  if(!moved&&now-lastRouteAt<90000)return;
  lastRouteAt=now;lastRouteOrigin={lng,lat};
  try{
   const base=String(window.ENJAZ_ROUTING_BASE_URL||'https://router.project-osrm.org').replace(/\/$/,'');
   const url=`${base}/route/v1/driving/${lng},${lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);let response;
   try{response=await fetch(url,{headers:{'Accept':'application/json'},cache:'no-store',signal:controller.signal})}finally{clearTimeout(timeout)}
   if(!response.ok)throw new Error('route service unavailable');
   const result=await response.json(),route=result.code==='Ok'?result.routes?.[0]:null;
   if(!route?.geometry?.coordinates?.length)throw new Error('route not found');
   routeEtaMinutes=Math.max(1,Math.round(Number(route.duration||0)/60));
   routeLine?.setPath(route.geometry.coordinates.map(([x,y])=>({lat:y,lng:x})));
   if(!courierTrackMap.__routeFit){const bounds=new google.maps.LatLngBounds();bounds.extend({lat,lng});bounds.extend(destination);courierTrackMap.fitBounds(bounds,65);courierTrackMap.__routeFit=true}
   return true;
  }catch(error){
   console.warn('Road route unavailable:',error);
   routeLine?.setPath([{lat,lng},destination]);routeEtaMinutes=null;return false;
  }
 };
 const update=async(payload)=>{
  if(updating||!courierTrackMap)return;updating=true;
  try{
   let data=payload?.new||null;
   if(!data){const result=await db.from('w_courier_presence').select('location,last_seen_at,is_online').eq('user_id',courierId).maybeSingle();if(result.error){$('courierTrackingStatus').textContent='تعذر تحميل موقع المندوب: '+result.error.message;return}data=result.data}
   const coords=data?.location?.coordinates;
   if(data?.location?.type!=='Point'||!Array.isArray(coords)||coords.length!==2){$('courierTrackingStatus').textContent='المندوب لم يرسل موقعه بعد.';return}
   const lng=Number(coords[0]),lat=Number(coords[1]);if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return;
   const point={lat,lng};
   if(courierTrackMarker)courierTrackMarker.setPosition(point);
   else courierTrackMarker=new google.maps.Marker({map:courierTrackMap,position:point,title:'موقع المندوب المباشر',icon:{path:google.maps.SymbolPath.FORWARD_CLOSED_ARROW,scale:6,fillColor:'#1687e8',fillOpacity:1,strokeColor:'#ffffff',strokeWeight:2}});
   if(!courierTrackMap.__centered){if(destination){const bounds=new google.maps.LatLngBounds();bounds.extend(point);bounds.extend(destination);courierTrackMap.fitBounds(bounds,65)}else{courierTrackMap.setCenter(point);courierTrackMap.setZoom(16)}courierTrackMap.__centered=true}
   await refreshRoadRoute(lng,lat);
   const age=data.last_seen_at?Math.max(0,Math.round((Date.now()-new Date(data.last_seen_at).getTime())/1000)):null;
   const presence=data.is_online&&age!==null&&age<300?`المندوب متصل · آخر تحديث منذ ${age} ثانية`:`آخر موقع معروف منذ ${age===null?'وقت غير معروف':Math.floor(age/60)+' دقيقة'}`;
   $('courierTrackingStatus').textContent=presence+(destination?(routeEtaMinutes?` · الوقت المتوقع للوصول ${routeEtaMinutes} دقيقة تقريبًا`:' · يتم عرض خط تقريبي لحين توفر مسار الطريق'):'');
  }finally{updating=false}
 };
 await update();
 courierTrackChannel=db.channel('enjaz-courier-track-'+courierId).on('postgres_changes',{event:'UPDATE',schema:'public',table:'w_courier_presence',filter:'user_id=eq.'+courierId},payload=>update(payload)).subscribe(status=>{if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')console.warn('Courier tracking realtime status:',status)});
 courierTrackTimer=setInterval(()=>update(),30000);
 panel.scrollIntoView({behavior:'smooth',block:'start'});
}
async function rateOrder(orderId){const raw=prompt('قيّم تجربتك من 1 إلى 5 نجوم');
if(raw===null)return;
const rating=Number(raw);
if(!Number.isInteger(rating)||rating<1||rating>5)return toast('اختار رقمًا من 1 إلى 5.');
const comment=prompt('اكتب تعليقًا اختياريًا (أو اتركه فارغًا)')||'';
const {error}=await db.from('w_order_ratings').insert({order_id:orderId,customer_id:user.id,rating,comment:comment.slice(0,1000)});
if(error)return toast('تعذر حفظ التقييم: '+error.message);
toast('شكرًا لتقييمك');
await loadMyOrders()}
async function loadAdminReports(){if(!db||profile?.role!=='admin')return;
const since=new Date(Date.now()-30*86400000).toISOString();
const {data,error}=await db.from('w_orders').select('id,total,status,payment_status,payment_method,created_at,subtotal,delivery_fee').gte('created_at',since).order('created_at',{ascending:false}).limit(2000);
if(error){$('reportSummary').textContent='تعذر تحميل التقرير: '+error.message;
return}const rows=data||[],delivered=rows.filter(o=>o.status==='delivered'),revenue=delivered.filter(o=>o.payment_method==='cash'||o.payment_status==='paid').reduce((n,o)=>n+Number(o.total||0),0),paidCount=delivered.filter(o=>o.payment_method==='cash'||o.payment_status==='paid').length,avg=paidCount?revenue/paidCount:0;
$('reportSummary').textContent=`عدد الطلبات: ${rows.length} · الطلبات المسلّمة: ${delivered.length} · المبيعات المحصلة: ${money(revenue)} · متوسط الطلب: ${money(avg)}`;
const daily={};
for(const o of delivered){const day=new Date(o.created_at).toLocaleDateString('ar-EG');
daily[day]=(daily[day]||0)+((o.payment_method==='cash'||o.payment_status==='paid')?Number(o.total||0):0)}$('reportDaily').innerHTML=Object.entries(daily).slice(0,14).map(([day,total])=>`<div class="admin-row"><b>${esc(day)}</b><strong>${money(total)}</strong></div>`).join('')||'<p class="hint">لا توجد طلبات مسلّمة في الفترة.</p>';
const {data:stock,error:stockError}=await db.from('w_products').select('id,name,stock_quantity,low_stock_threshold,shop_id').eq('track_inventory',true).order('stock_quantity',{ascending:true}).limit(100);
if(stockError){$('lowStockList').textContent='تعذر قراءة المخزون: '+stockError.message;
return}const low=(stock||[]).filter(x=>Number(x.stock_quantity)<=Number(x.low_stock_threshold??5));
$('lowStockList').innerHTML=low.map(x=>`<div class="admin-row"><b>${esc(x.name)}</b><span>المتبقي: ${Number(x.stock_quantity)} · حد التنبيه: ${Number(x.low_stock_threshold??5)}</span></div>`).join('')||'<p class="hint">لا توجد أصناف منخفضة المخزون.</p>';
const wa=await db.rpc('w_admin_list_whatsapp_alerts');
$('whatsappAlertList').innerHTML=wa.error?`<p class="hint">${esc(wa.error.message)}</p>`:(wa.data||[]).map(x=>`<div class="admin-row"><b>طلب #${orderCode(x.order_id)}</b><span>${x.status==='sent'?'تم الإرسال':x.status==='failed'?'فشل الإرسال':'لم يُرسل تلقائيًا — يحتاج ربط WhatsApp API'}</span><small>${esc(x.error_message||x.provider_message_id||'')}</small></div>`).join('')||'<p class="hint">لا توجد تنبيهات واتساب حتى الآن.</p>'}
async function loadAdminRatings(){if(!db||profile?.role!=='admin')return;
const {data,error}=await db.from('w_order_ratings').select('rating,comment,created_at,order_id,customer_id').order('created_at',{ascending:false}).limit(200);
if(error){$('adminRatings').textContent='تعذر تحميل التقييمات: '+error.message;
return}const rows=data||[],avg=rows.length?rows.reduce((n,x)=>n+Number(x.rating),0)/rows.length:0;
$('ratingSummary').textContent=`عدد التقييمات المعروضة: ${rows.length} · المتوسط: ${rows.length?avg.toFixed(2):'—'} من 5`;
const ids=[...new Set(rows.map(x=>x.customer_id))];
let names={};
if(ids.length){const pr=await db.from('w_profiles').select('id,full_name').in('id',ids);
(pr.data||[]).forEach(x=>names[x.id]=x.full_name)}$('adminRatings').innerHTML=rows.map(x=>`<article class="order"><b>${'★'.repeat(x.rating)}${'☆'.repeat(5-x.rating)} · طلب #${orderCode(x.order_id)}</b><p>${esc(x.comment||'بدون تعليق')}</p><small>${esc(names[x.customer_id]||x.customer_id.slice(0,8))} · ${new Date(x.created_at).toLocaleString('ar-EG')}</small></article>`).join('')||'<p class="hint">لا توجد تقييمات حتى الآن.</p>'}
function statusAr(s){return STATUS[s]||s}
function orderCode(id){let h=216;
const s=String(id||'');
for(let i=0;i<s.length;i++){h=(Math.imul(h^s.charCodeAt(i),16777619))>>>0}return String(1000+(h%9000))}
async function loadSavedCustomerAddresses(){if(!db||!user)return;
const {data,error}=await db.from('w_customer_addresses').select('id,label,recipient_name,phone,address,location,zone_id,is_default,created_at').eq('user_id',user.id).order('is_default',{ascending:false}).order('created_at',{ascending:false});
if(error){console.warn('Saved addresses unavailable:',error.message);
return}savedCustomerAddresses=data||[];
renderSavedCustomerAddresses()}
function renderSavedCustomerAddresses(){const select=$('savedAddressSelect');
if(select){const current=select.value;
select.innerHTML='<option value="">اكتب عنوانًا جديدًا أو اختر عنوانًا محفوظًا</option>'+savedCustomerAddresses.map(a=>`<option value="${esc(a.id)}">${esc(a.label)}${a.is_default?' (الافتراضي)':''} — ${esc(a.address)}</option>`).join('');
if(savedCustomerAddresses.some(a=>a.id===current))select.value=current;
else if(!current){const def=savedCustomerAddresses.find(a=>a.is_default);
if(def){select.value=def.id;
applySavedCustomerAddress(def.id)}}}
 const box=$('savedAddressesList');
if(box)box.innerHTML=savedCustomerAddresses.length?savedCustomerAddresses.map(a=>`<article class="order"><div class="order-meta"><b>${esc(a.label)}</b>${a.is_default?' · العنوان الافتراضي':''}</div><p>${esc(a.address)}</p><small>${esc(a.recipient_name||'')}${a.phone?' · '+esc(a.phone):''}</small><div class="two"><button type="button" class="secondary" data-address-default="${esc(a.id)}" ${a.is_default?'disabled':''}>تعيين افتراضي</button><button type="button" class="danger" data-address-delete="${esc(a.id)}">حذف</button></div></article>`).join(''):'<p class="muted">لم تحفظ أي عناوين حتى الآن. يمكنك حفظ عنوانك من صفحة إتمام الطلب.</p>';
 box?.querySelectorAll('[data-address-default]').forEach(b=>b.onclick=()=>setDefaultCustomerAddress(b.dataset.addressDefault));
box?.querySelectorAll('[data-address-delete]').forEach(b=>b.onclick=()=>deleteCustomerAddress(b.dataset.addressDelete))}
function applySavedCustomerAddress(id){const a=savedCustomerAddresses.find(x=>x.id===id);
if(!a)return;
 $('address').value=a.address||'';
if($('saveAddressLabel'))$('saveAddressLabel').value=a.label||'';
const c=a.location?.coordinates;
if(a.zone_id&&!a.location){selectCheckoutZone(a.zone_id)}
if(a.location?.type==='Point'&&Array.isArray(c)&&c.length===2){const ll={lat:Number(c[1]),lng:Number(c[0])};
if(Number.isFinite(ll.lat)&&Number.isFinite(ll.lng)){selectedPoint=ll;
if(window.google?.maps&&customerMap instanceof google.maps.Map){customerMap.setCenter(ll);
customerMap.setZoom(16);
setGooglePoint(ll)}else if(customerMapEngine==='maplibre'&&customerMap){customerMap.flyTo({center:[ll.lng,ll.lat],zoom:16});
setMapLibrePoint(ll.lng,ll.lat,false)}else if(customerMap&&window.L){const latlng=L.latLng(ll.lat,ll.lng);
customerMap.setView(latlng,16);
if(customerMarker)customerMarker.setLatLng(latlng);
else customerMarker=L.marker(latlng,{draggable:true}).addTo(customerMap);
if(!customerMarker.__enjazDrag){customerMarker.on('dragend',e=>{selectedPoint=e.target.getLatLng();
updateSelectedZone()});
customerMarker.__enjazDrag=true}updateSelectedZone()}else updateSelectedZone()}}toast(a.location?.type==='Point'?'تم اختيار العنوان المحفوظ. راجع الموقع على الخريطة قبل تأكيد الطلب.':'تم اختيار العنوان المحفوظ ومنطقة التوصيل.');renderShops()}
async function saveCurrentCustomerAddress(){if(!user)return toast('سجّل الدخول أولًا.');
const address=$('address').value.trim(),label=$('saveAddressLabel').value.trim()||'عنوان آخر';
if(address.length<5)return toast('اكتب عنوانًا واضحًا أولًا.');
const zone=selectedPoint?zones.find(z=>pointInPolygon(selectedPoint,z.geojson)):zones.find(z=>z.id===selectedZoneId);
if(!zone)return toast('العنوان خارج مناطق التوصيل حاليًا ولا يمكن حفظه كعنوان توصيل.');
const {error}=await db.from('w_customer_addresses').insert({user_id:user.id,label,recipient_name:profile?.full_name||null,phone:profile?.phone||null,address,location:selectedPoint?{type:'Point',coordinates:[selectedPoint.lng,selectedPoint.lat]}:null,zone_id:zone.id,is_default:savedCustomerAddresses.length===0});
if(error)return toast('تعذر حفظ العنوان: '+error.message);
$('saveAddressLabel').value='';
await loadSavedCustomerAddresses();
toast('تم حفظ العنوان في حسابك بنجاح.')}
async function setDefaultCustomerAddress(id){if(!user)return;
const {error:clearError}=await db.from('w_customer_addresses').update({is_default:false}).eq('user_id',user.id).eq('is_default',true);
if(clearError)return toast('تعذر تحديث العنوان الافتراضي: '+clearError.message);
const {error}=await db.from('w_customer_addresses').update({is_default:true}).eq('id',id).eq('user_id',user.id);
if(error)return toast('تعذر تعيين العنوان الافتراضي: '+error.message);
await loadSavedCustomerAddresses();
toast('تم تعيين العنوان الافتراضي.')}
async function deleteCustomerAddress(id){if(!user||!confirm('متأكد إنك عايز تحذف العنوان ده؟'))return;
const {error}=await db.from('w_customer_addresses').delete().eq('id',id).eq('user_id',user.id);
if(error)return toast('تعذر حذف العنوان: '+error.message);
await loadSavedCustomerAddresses();
toast('تم حذف العنوان.')}
async function applyCheckoutCoupon(){if(!user||user.is_anonymous)return toast('الكوبونات متاحة بعد إنشاء حساب دائم.');
if(!cart.length)return toast('السلة فارغة.');
if(user.is_anonymous&&($('checkoutOffer')?.value||$('checkoutCouponCode')?.value.trim()||$('redeemLoyalty')?.checked||$('payment')?.value==='wallet'))return toast('العروض والكوبونات والنقاط والمحفظة متاحة للحسابات المسجلة فقط.');
if($('checkoutOffer')?.value)return toast('لا يمكن جمع كوبون الخصم مع عرض تسويقي آخر.');
const code=$('checkoutCouponCode')?.value.trim().toUpperCase()||'';
if(code.length<3)return toast('اكتب كود الكوبون أولًا.');
setBusy('applyCheckoutCoupon',true);
const {data,error}=await db.rpc('w_preview_coupon',{p_code:code,p_items:cart.map(x=>x.is_marketplace?({marketplace_product_id:x.marketplace_product_id,marketplace_size_name:x.marketplace_size_name||null,quantity:x.qty}):({product_id:x.id,variant_id:x.variant_id||null,quantity:x.qty,customer_note:String(x.customer_note||'').trim().slice(0,300),selected_options:(x.selected_options||[]).map(o=>({option_id:o.option_id}))}))});
setBusy('applyCheckoutCoupon',false);
if(error){couponPreview=null;
if($('couponStatus'))$('couponStatus').textContent=error.message;
renderCart();
return toast('الكوبون غير صالح: '+error.message)}couponPreview={...data,signature:cartCouponSignature()};
if($('couponStatus'))$('couponStatus').textContent=data.discount_type==='free_delivery'?`تم تطبيق ${data.code} — يغطي رسوم التوصيل حتى ${money(data.max_delivery_covered||data.discount_value)}، والعميل يدفع أي فرق أعلى من ذلك.`:`تم تطبيق ${data.code} — خصم ${money(data.discount_amount)} على المنتجات المؤهلة.`;
renderCart();
toast('تم التحقق من الكوبون. الخصم النهائي يُراجع عند تأكيد الطلب.')}
function clearCheckoutCoupon(){couponPreview=null;
if($('checkoutCouponCode'))$('checkoutCouponCode').value='';
if($('couponStatus'))$('couponStatus').textContent='';
renderCart()}
let orderScheduleSettings={is_enabled:false,min_notice_minutes:60,max_days_ahead:14};
function localDateTimeValue(date){const d=new Date(date.getTime()-date.getTimezoneOffset()*60000);
return d.toISOString().slice(0,16)}
async function loadOrderScheduleSettings(){if(!db)return;
const {data,error}=await db.from('w_order_schedule_settings').select('is_enabled,min_notice_minutes,max_days_ahead').eq('id','main').maybeSingle();
if(error){console.warn('Schedule settings unavailable:',error.message);
orderScheduleSettings={is_enabled:false,min_notice_minutes:60,max_days_ahead:14}}else orderScheduleSettings=data||orderScheduleSettings;
const select=$('checkoutScheduleType');
if(select){const scheduledOption=select.querySelector('option[value="scheduled"]');
if(scheduledOption)scheduledOption.disabled=!orderScheduleSettings.is_enabled;
if(!orderScheduleSettings.is_enabled)select.value='immediate';
updateCheckoutScheduleUI()}if(profile?.role==='admin')loadAdminScheduleSettings()}
function updateCheckoutScheduleUI(){const scheduled=$('checkoutScheduleType')?.value==='scheduled',wrap=$('checkoutScheduledForWrap'),dateInput=$('checkoutScheduleDate'),hint=$('checkoutScheduleHint');
if(wrap)wrap.hidden=!scheduled;
if(dateInput){const now=new Date(),min=new Date(now.getTime()+Number(orderScheduleSettings.min_notice_minutes||60)*60000),max=new Date(now.getTime()+Number(orderScheduleSettings.max_days_ahead||14)*86400000);
dateInput.min=localDateTimeValue(min).slice(0,10);
dateInput.max=localDateTimeValue(max).slice(0,10);
if(scheduled&&!dateInput.value)dateInput.value=dateInput.min}if(hint)hint.textContent=!orderScheduleSettings.is_enabled?'جدولة الطلبات غير مفعّلة حاليًا؛ يمكنك إتمام الطلب فورًا.':scheduled?'اختار يوم التوصيل، وسيعرض التطبيق المواعيد المتاحة لجميع المتاجر في السلة.':'التوصيل الفوري هو الاختيار الافتراضي.';
if(scheduled&&dateInput?.value)loadAvailableScheduleSlots()}
async function loadAvailableScheduleSlots(){const select=$('checkoutScheduleSlot'),date=$('checkoutScheduleDate')?.value;
if(!select||!date||!cart.length)return;if(cart.some(x=>x.is_marketplace)){select.innerHTML='<option value="">الجدولة غير متاحة مع منتجات الأقسام حاليًا</option>';return}
select.innerHTML='<option value="">جارٍ تحميل المواعيد...</option>';
const cartSignature=JSON.stringify(cart.map(x=>[x.id,x.variant_id||null,x.qty]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
const {data,error}=await db.rpc('w_get_order_schedule_slots',{p_items:cart.map(x=>x.is_marketplace?({marketplace_product_id:x.marketplace_product_id,marketplace_size_name:x.marketplace_size_name||null,quantity:x.qty}):({product_id:x.id,variant_id:x.variant_id||null,quantity:x.qty,customer_note:String(x.customer_note||'').trim().slice(0,300),selected_options:(x.selected_options||[]).map(o=>({option_id:o.option_id}))})),p_date:date});
if(error){select.innerHTML='<option value="">تعذر تحميل المواعيد</option>';
if($('checkoutScheduleHint'))$('checkoutScheduleHint').textContent=error.message;
return}if($('checkoutScheduleDate')?.value!==date||cartSignature!==JSON.stringify(cart.map(x=>[x.id,x.variant_id||null,x.qty]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))))return;
const rows=data||[];
select.innerHTML='<option value="">اختار موعدًا متاحًا</option>'+rows.map(x=>`<option value="${esc(x.slot)}">${new Date(x.slot).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit',timeZone:'Africa/Cairo'})}</option>`).join('');
if(!rows.length&&$('checkoutScheduleHint'))$('checkoutScheduleHint').textContent='لا توجد مواعيد متاحة لهذا اليوم لجميع المتاجر في السلة. جرّب يومًا آخر.'}
async function loadAdminScheduleSettings(){if(profile?.role!=='admin')return;
const [sr,shops]=await Promise.all([db.from('w_order_schedule_settings').select('*').eq('id','main').maybeSingle(),db.from('w_shops').select('id,name').order('name')]);
if(sr.error){$('scheduleHoursStatus').textContent=sr.error.message;
return}const v=sr.data||orderScheduleSettings;
$('scheduleEnabled').checked=!!v.is_enabled;
$('scheduleMinNotice').value=v.min_notice_minutes??60;
$('scheduleMaxDays').value=v.max_days_ahead??14;
const current=$('scheduleShopSelect').value;
$('scheduleShopSelect').innerHTML=(shops.data||[]).map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
if(current&&[...(shops.data||[])].some(x=>x.id===current))$('scheduleShopSelect').value=current;
await loadSelectedShopHours();
await loadScheduleExceptionsAndClosures()}
async function loadSelectedShopHours(){if(profile?.role!=='admin')return;
const shopId=$('scheduleShopSelect')?.value,day=Number($('scheduleDaySelect')?.value||0);
if(!shopId)return;
const {data,error}=await db.from('w_shop_hour_periods').select('id,opens_at,closes_at,closes_next_day,label').eq('shop_id',shopId).eq('day_of_week',day).order('opens_at');
if(error){$('scheduleHoursStatus').textContent='تعذر تحميل الفترات: '+error.message;
return}const rows=data||[];
$('scheduleWeeklyPeriods').innerHTML=rows.map(x=>`<article class="order"><b>${esc(x.label||'فترة عمل')}</b><p dir="ltr">${String(x.opens_at).slice(0,5)} – ${String(x.closes_at).slice(0,5)}${x.closes_next_day?' (اليوم التالي)':''}</p><button class="danger" data-delete-shop-period="${esc(x.id)}" type="button">حذف الفترة</button></article>`).join('')||'<p class="hint">مفيش فترات مضافة لليوم ده.</p>';
document.querySelectorAll('[data-delete-shop-period]').forEach(b=>b.onclick=async()=>{const {error}=await db.from('w_shop_hour_periods').delete().eq('id',b.dataset.deleteShopPeriod);
if(error)return toast('تعذر حذف الفترة: '+error.message);
await loadSelectedShopHours();
toast('تم حذف الفترة.')});
$('scheduleHoursStatus').textContent=`عدد فترات اليوم: ${rows.length}.`}
async function saveOrderScheduleSettings(){const min=Number($('scheduleMinNotice').value),days=Number($('scheduleMaxDays').value),enable=$('scheduleEnabled').checked;
if(!Number.isInteger(min)||min<15||min>10080||!Number.isInteger(days)||days<1||days>60)return toast('راجع مهلة الحجز وعدد الأيام.');
if(enable){const [shops,periods]=await Promise.all([db.from('w_shops').select('id,name').eq('is_active',true),db.from('w_shop_hour_periods').select('shop_id')]);
const err=shops.error||periods.error;
if(err)return toast('تعذر التحقق من ساعات المتاجر: '+err.message);
const configured=new Set((periods.data||[]).map(x=>x.shop_id)),missing=(shops.data||[]).filter(x=>!configured.has(x.id));
if(missing.length)return toast('لازم تضبط ساعات العمل أولًا للمتاجر: '+missing.map(x=>x.name).join('، '));
}const {error}=await db.from('w_order_schedule_settings').update({is_enabled:enable,min_notice_minutes:min,max_days_ahead:days,updated_at:new Date().toISOString()}).eq('id','main');
if(error)return toast('تعذر حفظ الإعدادات: '+error.message);
toast('تم حفظ إعدادات الجدولة.');
await loadOrderScheduleSettings()}
async function saveSelectedShopHours(){const shopId=$('scheduleShopSelect').value,day=Number($('scheduleDaySelect').value),opens_at=$('scheduleOpensAt').value,closes_at=$('scheduleClosesAt').value,overnight=$('scheduleOvernight').checked,label=$('schedulePeriodLabel').value.trim();
if(!shopId)return toast('اختار متجرًا.');
if(!opens_at||!closes_at||opens_at===closes_at)return toast('حدد وقت فتح وإغلاق صحيحًا.');
if(overnight&&closes_at>opens_at)return toast('لو الفترة بتعدّي منتصف الليل، وقت الإغلاق لازم يكون قبل وقت الفتح.');
if(!overnight&&closes_at<opens_at)return toast('فعّل خيار عبور منتصف الليل أو راجع وقت الإغلاق.');
const {error}=await db.from('w_shop_hour_periods').insert({shop_id:shopId,day_of_week:day,opens_at,closes_at,closes_next_day:overnight,label});
if(error)return toast('تعذر حفظ الفترة: '+error.message);
$('schedulePeriodLabel').value='';
await loadSelectedShopHours();
toast('تمت إضافة فترة العمل.')}
async function loadScheduleExceptionsAndClosures(){if(profile?.role!=='admin')return;
const shopId=$('scheduleShopSelect')?.value;
if(!shopId)return;
const [er,cr]=await Promise.all([db.from('w_shop_schedule_exceptions').select('id,exception_date,is_closed,reason').eq('shop_id',shopId).order('exception_date',{ascending:false}).limit(20),db.from('w_shop_temporary_closures').select('id,starts_at,ends_at,reason,is_active').eq('shop_id',shopId).order('starts_at',{ascending:false}).limit(20)]);
const exceptionRows=er.data||[];
let exceptionPeriodsById={};
if(exceptionRows.length){const ep=await db.from('w_shop_schedule_exception_periods').select('exception_id,opens_at,closes_at,closes_next_day,label').in('exception_id',exceptionRows.map(x=>x.id)).order('opens_at');
if(ep.error)$('scheduleHoursStatus').textContent='تعذر تحميل فترات الاستثناء: '+ep.error.message;
else for(const period of ep.data||[])(exceptionPeriodsById[period.exception_id]??=[]).push(period)}$('scheduleExceptionsList').innerHTML=er.error?`<p class="hint">${esc(er.error.message)}</p>`:exceptionRows.map(x=>{const periods=exceptionPeriodsById[x.id]||[];
const detail=x.is_closed?'إجازة / مغلق طوال اليوم':periods.map(v=>`${String(v.opens_at).slice(0,5)}–${String(v.closes_at).slice(0,5)}${v.closes_next_day?' (اليوم التالي)':''}${v.label?' · '+esc(v.label):''}`).join('، ')||'ساعات خاصة';
return `<article class="order"><b>${esc(x.exception_date)}</b><p>${detail}${x.reason?' · '+esc(x.reason):''}</p><button type="button" class="secondary" data-edit-schedule-exception="${esc(x.id)}">تعديل الاستثناء</button> <button type="button" class="danger" data-delete-schedule-exception="${esc(x.id)}">حذف الاستثناء</button></article>`}).join('')||'<p class="hint">لا توجد استثناءات قادمة أو مسجلة.</p>';
document.querySelectorAll('[data-edit-schedule-exception]').forEach(b=>b.onclick=()=>editScheduleException(b.dataset.editScheduleException));
document.querySelectorAll('[data-delete-schedule-exception]').forEach(b=>b.onclick=async()=>{const {error}=await db.from('w_shop_schedule_exceptions').delete().eq('id',b.dataset.deleteScheduleException);
if(error)return toast(error.message);
await loadScheduleExceptionsAndClosures()});
$('scheduleClosuresList').innerHTML=cr.error?`<p class="hint">${esc(cr.error.message)}</p>`:(cr.data||[]).map(x=>`<article class="order"><b>${x.is_active?'إغلاق نشط':'إغلاق منتهي/ملغي'}</b><p>${new Date(x.starts_at).toLocaleString('ar-EG')} – ${new Date(x.ends_at).toLocaleString('ar-EG')}</p><small>${esc(x.reason||'بدون سبب')}</small>${x.is_active?`<button class="secondary" data-end-schedule-closure="${esc(x.id)}">إلغاء الإغلاق</button>`:''}</article>`).join('')||'<p class="hint">لا توجد إغلاقات مؤقتة.</p>';
document.querySelectorAll('[data-end-schedule-closure]').forEach(b=>b.onclick=async()=>{const {error}=await db.from('w_shop_temporary_closures').update({is_active:false}).eq('id',b.dataset.endScheduleClosure);
if(error)return toast(error.message);
await loadScheduleExceptionsAndClosures();
toast('تم إلغاء الإغلاق المؤقت.')})}
async function editScheduleException(id){const [er,pr]=await Promise.all([db.from('w_shop_schedule_exceptions').select('id,exception_date,is_closed,reason').eq('id',id).maybeSingle(),db.from('w_shop_schedule_exception_periods').select('opens_at,closes_at,closes_next_day,label').eq('exception_id',id).order('opens_at')]);
if(er.error||pr.error)return toast('تعذر تحميل الاستثناء للتعديل: '+(er.error||pr.error).message);
if(!er.data)return toast('الاستثناء لم يعد موجودًا.');
$('scheduleExceptionDate').value=er.data.exception_date;
$('scheduleExceptionClosed').checked=!!er.data.is_closed;
$('scheduleExceptionReason').value=er.data.reason||'';
$('scheduleExceptionPeriods').innerHTML='';
for(const x of pr.data||[])addScheduleExceptionPeriod(String(x.opens_at).slice(0,5),String(x.closes_at).slice(0,5),!!x.closes_next_day,x.label||'');
if(!er.data.is_closed&&!(pr.data||[]).length)addScheduleExceptionPeriod();
$('scheduleExceptionPeriods').hidden=!!er.data.is_closed;
$('addScheduleExceptionPeriod').hidden=!!er.data.is_closed;
$('saveScheduleException').textContent='حفظ التعديلات';
$('scheduleHoursStatus').textContent='تعدّل الآن استثناء '+er.data.exception_date+'؛ احفظ بعد الانتهاء.';
$('scheduleExceptionDate').scrollIntoView({behavior:'smooth',block:'center'});
}
function addScheduleExceptionPeriod(opens='10:00',closes='14:00',overnight=false,label=''){const host=$('scheduleExceptionPeriods');
if(!host)return;
const row=document.createElement('div');
row.className='schedule-exception-period order';
row.innerHTML=`<div class="two"><label>من الساعة<input type="time" data-exception-open value="${esc(opens)}"></label><label>إلى الساعة<input type="time" data-exception-close value="${esc(closes)}"></label></div><label class="checkline"><input type="checkbox" data-exception-overnight ${overnight?'checked':''}> الفترة بتعدّي بعد منتصف الليل</label><label>اسم الفترة (اختياري)<input maxlength="40" data-exception-label value="${esc(label)}" placeholder="صباحية / مسائية"></label><button type="button" class="danger" data-remove-exception-period>حذف الفترة</button>`;
host.appendChild(row);
row.querySelector('[data-remove-exception-period]').onclick=()=>row.remove()}
async function saveScheduleException(){const shop_id=$('scheduleShopSelect').value,exception_date=$('scheduleExceptionDate').value,is_closed=$('scheduleExceptionClosed').checked,reason=$('scheduleExceptionReason').value.trim();
if(!shop_id||!exception_date)return toast('اختار المتجر وتاريخ الاستثناء.');
const periods=[...document.querySelectorAll('#scheduleExceptionPeriods .schedule-exception-period')].map(row=>({opens_at:row.querySelector('[data-exception-open]').value,closes_at:row.querySelector('[data-exception-close]').value,closes_next_day:row.querySelector('[data-exception-overnight]').checked,label:row.querySelector('[data-exception-label]').value.trim()||'ساعات استثنائية'}));
if(!is_closed&&!periods.length)return toast('أضف فترة واحدة على الأقل أو اختر إغلاق اليوم بالكامل.');
for(const x of periods){if(!x.opens_at||!x.closes_at||x.opens_at===x.closes_at)return toast('حدد وقت فتح وإغلاق صحيحًا لكل فترة.');
if(x.closes_next_day&&x.closes_at>x.opens_at)return toast('في الفترة التي تعبر منتصف الليل، يجب أن يكون وقت الإغلاق قبل الفتح.');
if(!x.closes_next_day&&x.closes_at<x.opens_at)return toast('فعّل عبور منتصف الليل أو راجع وقت الإغلاق.')}const {data,error}=await db.from('w_shop_schedule_exceptions').upsert({shop_id,exception_date,is_closed,reason},{onConflict:'shop_id,exception_date'}).select('id').single();
if(error)return toast('تعذر حفظ الاستثناء: '+error.message);
const del=await db.from('w_shop_schedule_exception_periods').delete().eq('exception_id',data.id);
if(del.error)return toast('تم حفظ الاستثناء لكن تعذر تحديث فتراته: '+del.error.message);
if(!is_closed){const ins=await db.from('w_shop_schedule_exception_periods').insert(periods.map(x=>({...x,exception_id:data.id})));
if(ins.error)return toast('تم حفظ الاستثناء لكن تعذر حفظ الفترات: '+ins.error.message)}$('scheduleExceptionPeriods').innerHTML='';
$('scheduleExceptionClosed').checked=false;
$('scheduleExceptionPeriods').hidden=false;
$('addScheduleExceptionPeriod').hidden=false;
addScheduleExceptionPeriod();
$('scheduleExceptionReason').value='';
$('saveScheduleException').textContent='حفظ الاستثناء';
await loadScheduleExceptionsAndClosures();
toast('تم حفظ الاستثناء وفتراته.')}
async function saveScheduleClosure(){const shop_id=$('scheduleShopSelect').value,start=$('scheduleClosureStart').value,end=$('scheduleClosureEnd').value,reason=$('scheduleClosureReason').value.trim();
if(!shop_id||!start||!end)return toast('حدد المتجر وبداية ونهاية الإغلاق.');
const starts_at=new Date(start).toISOString(),ends_at=new Date(end).toISOString();
if(ends_at<=starts_at)return toast('نهاية الإغلاق لازم تكون بعد بدايته.');
const {error}=await db.from('w_shop_temporary_closures').insert({shop_id,starts_at,ends_at,reason,is_active:true});
if(error)return toast('تعذر حفظ الإغلاق: '+error.message);
$('scheduleClosureReason').value='';
await loadScheduleExceptionsAndClosures();
toast('تم حفظ الإغلاق المؤقت.')}
async function placeOrder(){if(user&&!user.is_anonymous&&profile&&profile.role==='customer'&&!String(profile.phone||'').trim()){toast('أضف رقم موبايلك من بيانات الحساب عشان المندوب يقدر يكلمك.');showPage('accountProfilePage');return}
if(!db)return toast('إعداد قاعدة البيانات غير مكتمل.');const shopIds=[...new Set(cart.filter(x=>!x.is_marketplace&&x.shop_id).map(x=>String(x.shop_id)))];for(const shopId of shopIds){if(!await requireShopOpen(shopId))return}const marketplaceLines=cart.filter(x=>x.is_marketplace);let marketplaceAvailabilityPolicy='not_required';
if(!user)return toast('سجّل الدخول الأول.');
if(user.is_anonymous){const guestName=$('guestCustomerName')?.value.trim()||'',guestPhone=normalizeEgyptPhone($('guestCustomerPhone')?.value||'');if(guestName.length<3)return toast('اكتب اسمك بالكامل لإتمام الطلب كضيف.');if(!guestPhone)return toast('اكتب رقم موبايل مصري صحيح للتواصل معاك.');const {data:guestProfile,error:guestProfileError}=await db.from('w_profiles').update({full_name:guestName,phone:guestPhone,updated_at:new Date().toISOString()}).eq('id',user.id).select('id,full_name,phone,role').maybeSingle();if(guestProfileError||!guestProfile)return toast('تعذر حفظ بيانات الضيف: '+(guestProfileError?.message||'تأكد من اتصال قاعدة البيانات.'));profile=guestProfile;}
if(!cart.length)return toast('السلة فارغة.');
if(marketplaceLines.length){if($('checkoutScheduleType')?.value==='scheduled')return toast('الجدولة غير متاحة حاليًا مع منتجات الأقسام؛ اختار الطلب الفوري.');if(marketplaceLines.some(x=>x.marketplace_price_unset)&&$('payment')?.value!=='cash')return toast('فيه منتج سعره غير محدد؛ اختار الدفع كاش لحد ما المندوب يعرف السعر.');if(homeServiceSettings.product_availability_notice_enabled&&marketplaceLines.some(x=>x.marketplace_shop_id)){marketplaceAvailabilityPolicy=marketplaceLines.find(x=>x.marketplace_shop_id)?.marketplace_availability_policy||null;if(!marketplaceAvailabilityPolicy){marketplaceAvailabilityPolicy=await chooseProductAvailabilityPolicy();if(!marketplaceAvailabilityPolicy)return}}}
const address=$('address').value.trim();
if(address.length<5)return toast('اكتب عنوان توصيل واضحًا.');
const zone=selectedPoint?zones.find(z=>pointInPolygon(selectedPoint,z.geojson)):zones.find(z=>z.id===selectedZoneId);
if(!zone)return toast('اختار اسم البلد/القرية أو حدد موقعك على الخريطة.');
if(!navigator.onLine)return toast('اتصل بالإنترنت لإرسال الطلب.');
if($('checkoutCouponCode')?.value.trim()&&!couponPreview)return toast('اضغط تطبيق الكوبون وتأكد من صلاحيته قبل الطلب.');
if(couponPreview&&couponPreview.code.toUpperCase()!==$('checkoutCouponCode')?.value.trim().toUpperCase())return toast('كود الكوبون اتغير؛ أعد تطبيقه قبل الطلب.');
if(couponPreview&&$('checkoutOffer')?.value)return toast('لا يمكن الجمع بين كوبون وعرض تسويقي.');
const selectedSlot=!marketplaceLines.length&&$('checkoutScheduleType')?.value==='scheduled'?$('checkoutScheduleSlot')?.value||'':null;
const scheduledFor=selectedSlot?new Date(selectedSlot):null;
if($('checkoutScheduleType')?.value==='scheduled'&&!selectedSlot)return toast('اختار أحد المواعيد المتاحة أولًا.');
if(scheduledFor&&(!Number.isFinite(scheduledFor.getTime())||scheduledFor.getTime()<=Date.now()))return toast('اختار موعدًا مستقبليًا صحيحًا.');
if(scheduledFor&&!orderScheduleSettings.is_enabled)return toast('جدولة الطلبات غير مفعّلة حاليًا.');
const paymentMethod=$('payment')?.value||'cash';
const transferReference=$('transferReference')?.value.trim()||'';
if(['instapay','vodafone_cash','orange_cash','etisalat_cash','we_pay'].includes(paymentMethod)){const info=paymentAccountFor(paymentMethod);
if(!info?.enabled||!info?.account)return toast('وسيلة الدفع دي غير متاحة حاليًا. اختار وسيلة أخرى.');
if(transferReference.length<3)return toast('حوّل المبلغ أولًا ثم اكتب رقم مرجع التحويل.');
const proof=$('paymentProofFile')?.files?.[0];
if(!proof)return toast('ارفع صورة إثبات التحويل قبل تأكيد الطلب.');
if(!/^image\/(jpeg|png|webp)$/.test(proof.type)||proof.size>5*1024*1024)return toast('صورة الإثبات لازم تكون JPG أو PNG أو WebP وبحد أقصى 5 ميجابايت.')}setBusy('placeOrder',true);
 let paymentProofUrl=null;
if(['instapay','vodafone_cash','orange_cash','etisalat_cash','we_pay'].includes(paymentMethod)){try{paymentProofUrl=await uploadPrivateImage($('paymentProofFile').files[0],`payment-proofs/${user.id}`)}catch(e){setBusy('placeOrder',false);
return toast(e.message||'تعذر رفع إثبات التحويل')}}
 const payload={p_address:address,p_location:selectedPoint?{type:'Point',coordinates:[selectedPoint.lng,selectedPoint.lat]}:{type:'Zone',zone_id:zone.id},p_items:cart.map(x=>x.is_marketplace?({marketplace_product_id:x.marketplace_product_id,marketplace_size_name:x.marketplace_size_name||null,marketplace_category:x.marketplace_category||null,marketplace_section_name:x.marketplace_section_name||null,marketplace_shop_id:x.marketplace_shop_id||null,marketplace_shop_name:x.marketplace_shop_name||null,availability_policy:x.marketplace_availability_policy||marketplaceAvailabilityPolicy,quantity:x.qty,customer_note:String(x.customer_note||'').trim().slice(0,300)}):({product_id:x.id,variant_id:x.variant_id||null,quantity:x.qty,customer_note:String(x.customer_note||'').trim().slice(0,300),selected_options:(x.selected_options||[]).map(o=>({option_id:o.option_id}))})),p_redeem_points:$('redeemLoyalty')?.checked?Math.max(0,Math.floor(Number($('redeemPoints')?.value)||0)):0,p_payment_method:paymentMethod,p_campaign_id:$('checkoutOffer')?.value||null,p_coupon_code:couponPreview?.code||null,p_scheduled_for:scheduledFor?scheduledFor.toISOString():null};
const manualPayment=['instapay','vodafone_cash','orange_cash','etisalat_cash','we_pay'].includes(paymentMethod);
const result=manualPayment?await db.rpc('w_place_order_with_payment_proof',{...payload,p_transfer_reference:transferReference,p_proof_image_path:paymentProofUrl}):await db.rpc('w_place_order',payload);
const {data,error}=result;
setBusy('placeOrder',false);
if(error){if(paymentProofUrl&&error.code)await db.storage.from('enjaz-private').remove([paymentProofUrl]);
return toast('تعذر إنشاء الطلب أو تسجيل إثبات الدفع: '+error.message)}
const chosenAvailability=cart.find(x=>x.suggested_shop_id&&x.suggested_shop_name&&['allow_alternative','contact_first'].includes(x.availability_policy));if(chosenAvailability){const {error:preferenceError}=await db.from('w_order_availability_preferences').upsert({order_id:data,customer_id:user.id,suggested_shop_id:String(chosenAvailability.suggested_shop_id),suggested_shop_name:chosenAvailability.suggested_shop_name,availability_policy:chosenAvailability.availability_policy},{onConflict:'order_id'});if(preferenceError)console.warn('Could not save suggested shop availability preference:',preferenceError.message)}
cart=[];marketplaceCart=[];persistMarketplaceCart();window.currentShopSuggestedSelection=null;
couponPreview=null;
if($('checkoutCouponCode'))$('checkoutCouponCode').value='';
if($('couponStatus'))$('couponStatus').textContent='';
if($('redeemPoints'))$('redeemPoints').value='0';
if($('redeemLoyalty'))$('redeemLoyalty').checked=false;
if($('checkoutOffer'))$('checkoutOffer').value='';
if($('checkoutScheduleType'))$('checkoutScheduleType').value='immediate';
if($('checkoutScheduleDate'))$('checkoutScheduleDate').value='';
if($('checkoutScheduleSlot'))$('checkoutScheduleSlot').innerHTML='<option value="">اختار اليوم لعرض المواعيد المتاحة</option>';
updateCheckoutScheduleUI();
await loadLoyaltyInfo();
await loadWalletInfo();
await loadAvailableOffers();
renderCart();
await loadMyOrders();
if(manualPayment){if($('transferReference'))$('transferReference').value='';
if($('paymentProofFile'))$('paymentProofFile').value='';
toast(`تم استلام الطلب #${orderCode(data)} وإرسال إثبات الدفع للمراجعة اليدوية.`);
return}toast(`تم استلام طلبك بنجاح. رقم الطلب ${orderCode(data)}`)}
function handlePaymentReturn(){const params=new URLSearchParams(location.search);
if(params.get('payment')==='return'){toast('تم الرجوع من بوابة الدفع. بنراجع تأكيد البنك؛ حالة الطلب ستتحدث تلقائيًا.');
params.delete('payment');
params.delete('order_id');
const next=location.pathname+(params.toString()?'?'+params.toString():'')+location.hash;
history.replaceState({},'',next)}}
function pointInRing(point,ring){let inside=false;
for(let i=0,j=ring.length-1;i<ring.length;j=i++){const xi=ring[i][0],yi=ring[i][1],xj=ring[j][0],yj=ring[j][1];
if(((yi>point.lat)!==(yj>point.lat))&&(point.lng<(xj-xi)*(point.lat-yi)/(yj-yi)+xi))inside=!inside}return inside}
function pointInPolygon(point,geo){if(!geo)return false;
const g=geo.type==='Feature'?geo.geometry:geo;
if(!g)return false;
const polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
return polys.some(poly=>Array.isArray(poly)&&poly.length&&pointInRing(point,poly[0])&&!poly.slice(1).some(r=>pointInRing(point,r)))}
function haversineKm(lat1,lng1,lat2,lng2){const r=6371,toRad=x=>x*Math.PI/180,dLat=toRad(lat2-lat1),dLng=toRad(lng2-lng1),a=Math.sin(dLat/2)**2+Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLng/2)**2;
return 2*r*Math.asin(Math.sqrt(Math.min(1,Math.max(0,a))))}
function zoneDeliveryEstimate(zone,point){if(!zone)return 0;const firstShopId=cart[0]?.shop_id,originShop=shops.find(s=>s.id===firstShopId),originZoneId=originShop?.delivery_zone_id||null;if(originZoneId&&String(originZoneId)!==String(zone.id)){const route=zoneRoutePrices.find(r=>String(r.origin_zone_id)===String(originZoneId)&&String(r.destination_zone_id)===String(zone.id));if(route)return Math.max(0,Number(route.price)||0)}const sameArea=!!originZoneId&&String(originZoneId)===String(zone.id);const configured=sameArea?zone.same_area_fee:zone.far_area_fee;return Math.max(0,Number(configured??zone.delivery_fee)||0)}
function renderCheckoutZoneOptions(){const select=$('checkoutZoneSelect');if(!select)return;const current=selectedZoneId;select.innerHTML='<option value="">اختار البلد / القرية</option>'+zones.map(z=>`<option value="${esc(z.id)}">${esc(z.name)}</option>`).join('');if(current&&zones.some(z=>z.id===current))select.value=current;}
function selectCheckoutZone(id){const zone=zones.find(z=>z.id===id);if(!zone){selectedZoneId=null;selectedPoint=null;deliveryFee=0;$('zoneInfo').textContent='اختار البلد / القرية لمعرفة رسوم التوصيل، أو حدد موقعك على الخريطة.';renderCart();renderShops();saveEnjazSessionState();return}selectedZoneId=zone.id;selectedPoint=null;deliveryFee=zoneDeliveryEstimate(zone,null);const extra=Number(zone.extra_trip_fee||0);$('zoneInfo').textContent=`منطقة العميل: ${zone.name} — رسوم التوصيل المحسوبة حسب منطقة المطعم ${money(deliveryFee)} — كل محل إضافي ${money(extra)}. اكتب تفاصيل الشارع والعنوان بالأسفل.`;renderCart();renderShops();saveEnjazSessionState()}
function updateSelectedZone(){const zone=zones.find(z=>pointInPolygon(selectedPoint,z.geojson));selectedZoneId=zone?.id||null;deliveryFee=zone?zoneDeliveryEstimate(zone,selectedPoint):0;const extra=Number(zone?.extra_trip_fee||0);if($('checkoutZoneSelect'))$('checkoutZoneSelect').value=zone?.id||'';$('zoneInfo').textContent=zone?`منطقة العميل: ${zone.name} — رسوم التوصيل المحسوبة حسب منطقة المطعم ${money(deliveryFee)} — كل محل إضافي ${money(extra)}`:'الموقع خارج مناطق التوصيل المفعّلة.';renderCart();renderShops();saveEnjazSessionState()}
// Small, cached village overlay shared by customer, admin and courier maps.
let enjazMapPlacesCache=null,enjazMapPlacesPromise=null,enjazMapPlacesFetchedAt=0;
let enjazVillageEditMode=false;
let enjazVillageAddMode=false,enjazVillagePendingPoint=null;
async function getEnjazMapPlaces(force=false){
 if(!db)return[];
 if(!force&&enjazMapPlacesCache&&Date.now()-enjazMapPlacesFetchedAt<300000)return enjazMapPlacesCache;
 if(enjazMapPlacesPromise)return enjazMapPlacesPromise;
 enjazMapPlacesPromise=(async()=>{try{const {data,error}=await db.from('w_map_places').select('id,name,place_type,governorate,district,lat,lng,is_active').eq('is_active',true).limit(300);if(error)throw error;
 enjazMapPlacesCache=(data||[]).filter(x=>Number.isFinite(Number(x.lat))&&Number.isFinite(Number(x.lng))&&Math.abs(Number(x.lat))<=90&&Math.abs(Number(x.lng))<=180);
 enjazMapPlacesFetchedAt=Date.now();return enjazMapPlacesCache;
 }catch(e){console.warn('تعذر تحميل القرى المخصصة للخريطة:',e);return enjazMapPlacesCache||[]}finally{enjazMapPlacesPromise=null}})();return enjazMapPlacesPromise;
}
function enjazVillageElement(place){const el=document.createElement('div');el.className='enjaz-village-label';el.textContent=place.name;el.title=[place.name,place.district,place.governorate].filter(Boolean).join(' - ');return el}
function enjazVillageStatus(message,isError=false){const el=$('villageMapStatus');if(el){el.textContent=message;el.classList.toggle('error',!!isError)}}
async function saveEnjazVillagePosition(place,lat,lng,marker,engine){
 const oldLat=Number(place.lat),oldLng=Number(place.lng);
 if(profile?.role!=='admin'||!user||!db){enjazVillageStatus('لازم تسجل الدخول بحساب الإدارة لحفظ موقع القرية.',true);return false}
 if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180){enjazVillageStatus('الإحداثيات غير صحيحة؛ تم إرجاع العلامة لمكانها السابق.',true);return false}
 enjazVillageStatus(`جارٍ حفظ موقع ${place.name}...`);
 try{
  const {data,error}=await db.from('w_map_places').update({lat,lng,updated_at:new Date().toISOString()}).eq('id',place.id).select('id,lat,lng').maybeSingle();
  if(error)throw error;
  if(!data)throw new Error('لم يتم تحديث القرية. تأكد من صلاحية حساب الإدارة.');
  place.lat=Number(data.lat);place.lng=Number(data.lng);
  if(!enjazMapPlacesCache)enjazMapPlacesCache=[];
  const cached=enjazMapPlacesCache.find(x=>String(x.id)===String(place.id));if(cached){cached.lat=place.lat;cached.lng=place.lng}
  enjazMapPlacesFetchedAt=Date.now();
  enjazVillageStatus(`تم حفظ موقع ${place.name} بنجاح. سيظهر الموقع الجديد على باقي الخرائط.`);
  return true;
 }catch(error){console.error('تعذر حفظ موقع القرية:',error);if(engine==='maplibre')marker.setLngLat([oldLng,oldLat]);else if(engine==='google')marker.setPosition({lat:oldLat,lng:oldLng});else marker.setLatLng([oldLat,oldLng]);enjazVillageStatus(`فشل حفظ موقع ${place.name}: ${error.message||'خطأ غير معروف'}. رجّعنا العلامة لمكانها السابق.`,true);return false}
}
function setEnjazVillageEditMode(enabled){
 if(profile?.role!=='admin'){toast('تحريك القرى متاح لحساب الإدارة فقط.');return}
 enjazVillageEditMode=!!enabled;
 const button=$('villageEditToggle');if(button){button.textContent=enjazVillageEditMode?'إيقاف تحريك القرى':'📍 تحريك مواقع القرى';button.classList.toggle('primary',enjazVillageEditMode);button.classList.toggle('secondary',!enjazVillageEditMode);button.setAttribute('aria-pressed',String(enjazVillageEditMode))}
 const markers=adminMap?.__enjazPlaceMarkers||[];
 markers.forEach(marker=>{if(adminMapEngine==='maplibre'||adminMapEngine==='google')marker.setDraggable(enjazVillageEditMode);else if(marker.dragging){if(enjazVillageEditMode)marker.dragging.enable();else marker.dragging.disable()}});
 enjazVillageStatus(enjazVillageEditMode?'وضع تعديل القرى شغّال: اسحب علامة القرية للمكان الصحيح وسيتم حفظها بعد الإفلات.':'تحريك القرى متوقف. فعّله عند الحاجة لتعديل المواقع.');
}
function setEnjazVillageAddMode(enabled){
 if(profile?.role!=='admin'){toast('إضافة القرى متاحة لحساب الإدارة فقط.');return}
 enjazVillageAddMode=!!enabled;
 if(enjazVillageAddMode){enjazVillageEditMode=false;setEnjazVillageEditMode(false);if(adminMapEngine==='maplibre'&&adminMap?.__enjazDraw)adminMap.__enjazDraw.changeMode('simple_select');if(adminMapEngine==='google')adminMap.__enjazDrawing=false}
 const button=$('villagePickLocation');if(button){button.classList.toggle('primary',enjazVillageAddMode);button.classList.toggle('secondary',!enjazVillageAddMode);button.textContent=enjazVillageAddMode?'اضغط على الخريطة لاختيار المكان':'📍 تحديد الموقع على الخريطة'}
 enjazVillageStatus(enjazVillageAddMode?'وضع إضافة قرية نشط: اضغط على مكان القرية بالخريطة لتحديد موقعها.':'تم إيقاف تحديد موقع القرية.');
}
function setEnjazVillagePickedPoint(lat,lng){
 if(!enjazVillageAddMode)return;
 if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return;
 enjazVillagePendingPoint={lat:Number(lat),lng:Number(lng)};
 const out=$('villagePickedCoords');if(out)out.textContent=`الموقع المحدد: ${lat.toFixed(6)}, ${lng.toFixed(6)}`;
 const save=$('villageSaveNew');if(save)save.disabled=false;
 setEnjazVillageAddMode(false);
 enjazVillageStatus('تم تحديد الموقع. راجع البيانات واضغط «حفظ القرية الجديدة».');
}
async function refreshEnjazAdminVillageMarkers(){
 if(!adminMap)return;
 (adminMap.__enjazPlaceMarkers||[]).forEach(marker=>{try{if(adminMapEngine==='google')marker.setMap(null);else marker.remove()}catch(_){}});
 adminMap.__enjazPlaceMarkers=await addEnjazPlacesToMap(adminMap,adminMapEngine,{fit:false,editable:profile?.role==='admin'});
 if(enjazVillageEditMode)setEnjazVillageEditMode(true);
}
async function saveEnjazNewVillage(){
 if(profile?.role!=='admin'||!user||!db){toast('سجّل الدخول بحساب الإدارة أولًا.');return}
 const name=$('villageNewName')?.value.trim(),governorate=$('villageNewGovernorate')?.value.trim(),district=$('villageNewDistrict')?.value.trim(),placeType=$('villageNewType')?.value||'village';
 if(!name){toast('اكتب اسم القرية أولًا.');$('villageNewName')?.focus();return}
 if(!enjazVillagePendingPoint){toast('حدد موقع القرية على الخريطة أولًا.');return}
 const save=$('villageSaveNew');if(save)save.disabled=true;
 const status=$('villageAddStatus');if(status)status.textContent='جارٍ حفظ القرية...';
 try{
  const payload={name,place_type:placeType,...(governorate?{governorate}:{}),...(district?{district}:{}),lat:enjazVillagePendingPoint.lat,lng:enjazVillagePendingPoint.lng,is_active:true};
  const {data,error}=await db.from('w_map_places').insert(payload).select('id,name,place_type,governorate,district,lat,lng,is_active').single();
  if(error)throw error;
  enjazMapPlacesCache=null;enjazMapPlacesFetchedAt=0;enjazMapPlacesPromise=null;
  await getEnjazMapPlaces(true);await refreshEnjazAdminVillageMarkers();
  $('villageNewName').value='';$('villageNewGovernorate').value='';$('villageNewDistrict').value='';$('villageNewType').value='village';enjazVillagePendingPoint=null;
  const coords=$('villagePickedCoords');if(coords)coords.textContent='لم يتم تحديد موقع بعد.';
  if(status)status.textContent=`تمت إضافة «${data.name}» بنجاح، وستظهر على خرائط التطبيق.`;
  toast(`تمت إضافة قرية ${data.name} بنجاح.`);
 }catch(error){console.error('تعذر إضافة القرية:',error);if(status)status.textContent=`فشل حفظ القرية: ${error.message||'خطأ غير معروف'}`;toast('تعذر إضافة القرية. راجع صلاحيات قاعدة البيانات وحاول مرة أخرى.');}
 finally{if(save)save.disabled=!enjazVillagePendingPoint}
}

async function addEnjazPlacesToMap(map,engine='maplibre',opts={}){
 const places=await getEnjazMapPlaces();if(!map||!places.length)return[];
 if(engine==='maplibre'){
  const markers=[];for(const place of places){const marker=new maplibregl.Marker({element:enjazVillageElement(place),anchor:'bottom',draggable:!!opts.editable&&enjazVillageEditMode}).setLngLat([Number(place.lng),Number(place.lat)]).setPopup(new maplibregl.Popup({offset:18}).setText([place.name,place.district,place.governorate].filter(Boolean).join(' - '))).addTo(map);marker.__enjazPlace=place;if(opts.editable)marker.on('dragend',()=>{const ll=marker.getLngLat();saveEnjazVillagePosition(place,ll.lat,ll.lng,marker,'maplibre')});markers.push(marker)}
  if(opts.fit&& !opts.selectedPoint){const bounds=new maplibregl.LngLatBounds([31.1669,30.9706],[31.1669,30.9706]);places.forEach(x=>bounds.extend([Number(x.lng),Number(x.lat)]));map.fitBounds(bounds,{padding:42,maxZoom:12.2,duration:0})}return markers;
 }
 if(engine==='google'&&window.google?.maps){const markers=[],info=new google.maps.InfoWindow();places.forEach(place=>{const marker=new google.maps.Marker({map,position:{lat:Number(place.lat),lng:Number(place.lng)},title:[place.name,place.district,place.governorate].filter(Boolean).join(' - '),draggable:!!opts.editable&&enjazVillageEditMode,label:{text:place.name,fontSize:'11px',fontWeight:'700'}});marker.__enjazPlace=place;marker.addListener('click',()=>{info.setContent(`<strong>${esc(place.name)}</strong>${place.district?`<br>${esc(place.district)}`:''}`);info.open({map,anchor:marker})});if(opts.editable)marker.addListener('dragend',()=>{const pt=marker.getPosition();saveEnjazVillagePosition(place,pt.lat(),pt.lng(),marker,'google')});markers.push(marker)});if(opts.fit&&!opts.selectedPoint&&places.length){const bounds=new google.maps.LatLngBounds();bounds.extend({lat:30.9706,lng:31.1669});places.forEach(x=>bounds.extend({lat:Number(x.lat),lng:Number(x.lng)}));map.fitBounds(bounds,42)}return markers}
 if(engine==='leaflet'&&window.L){const group=L.layerGroup().addTo(map),markers=[];places.forEach(place=>{const marker=L.marker([Number(place.lat),Number(place.lng)],{keyboard:true,draggable:!!opts.editable&&enjazVillageEditMode}).bindTooltip(place.name,{permanent:true,direction:'top',offset:[0,-8],opacity:.95}).bindPopup([place.name,place.district,place.governorate].filter(Boolean).join(' - ')).addTo(group);marker.__enjazPlace=place;if(opts.editable)marker.on('dragend',()=>{const ll=marker.getLatLng();saveEnjazVillagePosition(place,ll.lat,ll.lng,marker,'leaflet')});markers.push(marker)});if(opts.fit&&!opts.selectedPoint){const pts=places.map(x=>[Number(x.lat),Number(x.lng)]);pts.push([30.9706,31.1669]);map.fitBounds(pts,{padding:[28,28],maxZoom:12})}return markers}
 return[];
}

async function initMaps(){if(customerMap)return;try{await enjazLoadGoogleMaps();await initGoogleCustomerMap()}catch(error){console.error('Google Maps initialization failed:',error);toast(error.message||'تعذر تحميل Google Maps. راجع إعدادات المفتاح.')}}
async function initGoogleCustomerMap(){await enjazLoadGoogleMaps();customerMapEngine='google';
const host=$('customerMap');if(!host)return;
customerMap=new google.maps.Map(host,{center:{lat:30.9706,lng:31.1669},zoom:13,mapTypeId:'roadmap',mapTypeControl:true,streetViewControl:true,fullscreenControl:true,gestureHandling:'greedy',zoomControl:true});
customerMarker=null;
customerMap.addListener('click',e=>{if(e?.latLng)customerMap.panTo(e.latLng)});
customerMap.addListener('idle',()=>{if(customerMapEngine==='google'){selectedPoint=enjazGoogleLatLng(customerMap.getCenter());updateSelectedZone();renderZones()}});
if(selectedPoint){customerMap.setCenter(selectedPoint);customerMap.setZoom(16);setGooglePoint(selectedPoint)}
renderZones();customerMap.__enjazPlaceMarkers=await addEnjazPlacesToMap(customerMap,'google',{fit:!selectedPoint,selectedPoint:!!selectedPoint});
setTimeout(()=>google.maps.event.trigger(customerMap,'resize'),180)}
function setGooglePoint(latLng){const point=enjazGoogleLatLng(latLng);if(customerMap?.setCenter)customerMap.setCenter(point);selectedPoint=point;updateSelectedZone()}
function initMapLibreCustomerMap(){if(!window.maplibregl||customerMap)return;
const el=$('customerMap');
if(!el)return;
customerMapEngine='maplibre';
ensureArabicMapText();
customerMap=new maplibregl.Map({container:el,style:'https://tiles.openfreemap.org/styles/positron',center:[31.1669,30.9706],zoom:13,attributionControl:true,fadeDuration:0,refreshExpiredTiles:false,maxTileCacheSize:64,maxParallelImageRequests:8});
customerMap.addControl(new maplibregl.NavigationControl({showCompass:true,visualizePitch:false}),'top-left');
customerMap.addControl(new maplibregl.GeolocateControl({positionOptions:{enableHighAccuracy:true},trackUserLocation:false}),'top-left');
customerMap.on('load',()=>{customerMap.addSource('enjaz-delivery-zones',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
customerMap.addLayer({id:'enjaz-zones-fill',type:'fill',source:'enjaz-delivery-zones',paint:{'fill-color':'#f36b25','fill-opacity':0.10}});
customerMap.addLayer({id:'enjaz-zones-line',type:'line',source:'enjaz-delivery-zones',paint:{'line-color':'#f36b25','line-width':2}});
if(selectedPoint)setMapLibrePoint(selectedPoint.lng,selectedPoint.lat,false);
renderZones();addEnjazPlacesToMap(customerMap,'maplibre',{fit:true,selectedPoint:!!selectedPoint}).then(markers=>{customerMap.__enjazPlaceMarkers=markers});});
customerMap.on('click',e=>{if(e?.lngLat)customerMap.easeTo({center:[e.lngLat.lng,e.lngLat.lat],duration:250})});customerMap.on('moveend',()=>{const c=customerMap.getCenter();selectedPoint={lat:c.lat,lng:c.lng};updateSelectedZone()});
customerMap.on('error',e=>console.warn('OpenFreeMap tile/style error:',e?.error||e));
const mapInstance=customerMap;
setTimeout(async()=>{if(customerMap===mapInstance&&!mapInstance.isStyleLoaded()){console.warn('OpenFreeMap style did not load; falling back to Leaflet');
mapInstance.remove();
customerMap=null;
customerMapEngine='';
customerMapMarkerElement=null;
customerMarker=null;
try{await enjazLoadLeaflet(false);initLeafletCustomerMap();toast('تعذر تحميل الخريطة الحديثة؛ تم تشغيل الخريطة الاحتياطية.')}catch(error){console.error('Leaflet fallback failed:',error);toast('تعذر تحميل الخريطة. تحقق من اتصال الإنترنت.')}}},12000);
setTimeout(()=>customerMap?.resize(),250)}
function initLeafletCustomerMap(){if(!window.L||customerMap)return;
customerMap=L.map('customerMap',{zoomControl:true,scrollWheelZoom:true}).setView([30.9706,31.1669],13);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{subdomains:'abcd',minZoom:3,maxZoom:20,maxNativeZoom:19,attribution:'© OpenStreetMap contributors',updateWhenIdle:true,keepBuffer:4,crossOrigin:true}).addTo(customerMap);
customerZonesLayer=L.layerGroup().addTo(customerMap);
customerMap.on('click',e=>{if(e?.latlng)customerMap.panTo(e.latlng)});customerMap.on('moveend',()=>{const c=customerMap.getCenter();selectedPoint={lat:c.lat,lng:c.lng};updateSelectedZone()});
addEnjazPlacesToMap(customerMap,'leaflet',{fit:true,selectedPoint:!!selectedPoint});
if(selectedPoint){const ll=L.latLng(selectedPoint.lat,selectedPoint.lng);
customerMap.setView(ll,16);
setLeafletPoint(ll,false)}setTimeout(()=>customerMap.invalidateSize(),250)}
function setMapLibrePoint(lng,lat,pan=true){selectedPoint={lat:Number(lat),lng:Number(lng)};if(pan&&customerMap)customerMap.easeTo({center:[selectedPoint.lng,selectedPoint.lat],duration:350});updateSelectedZone()}
function setLeafletPoint(latlng,pan){selectedPoint={lat:Number(latlng.lat),lng:Number(latlng.lng)};if(pan&&customerMap)customerMap.panTo(latlng);updateSelectedZone()}
function renderZones(){if(customerMapEngine==='google'&&customerMap){(customerMap.__enjazZonePolygons||[]).forEach(p=>p.setMap(null));customerMap.__enjazZonePolygons=(zones||[]).filter(z=>z.geojson).map(z=>{const g=z.geojson.geometry||z.geojson;if(g.type!=='Polygon'&&g.type!=='MultiPolygon')return null;const polygons=g.type==='Polygon'?[g.coordinates]:g.coordinates;return polygons.map(poly=>new google.maps.Polygon({map:customerMap,paths:poly[0].map(c=>({lat:Number(c[1]),lng:Number(c[0])})),strokeColor:'#f36b25',strokeOpacity:.9,strokeWeight:2,fillColor:'#f36b25',fillOpacity:.10,clickable:false}))}).flat().filter(Boolean)}if(customerMapEngine==='maplibre'&&customerMap?.getSource('enjaz-delivery-zones')){const features=(zones||[]).filter(z=>z.geojson).map(z=>({type:'Feature',properties:{name:z.name||''},geometry:z.geojson.geometry||z.geojson}));
customerMap.getSource('enjaz-delivery-zones').setData({type:'FeatureCollection',features})}if(customerZonesLayer){customerZonesLayer.clearLayers();
zones.forEach(z=>{if(z.geojson)L.geoJSON(z.geojson,{style:{color:'#f36b25',weight:2,fillOpacity:.08}}).addTo(customerZonesLayer)})}if(adminMap)drawAdminZones()}
async function initAdminMap(){if(adminMap||!$('adminMap'))return;
const host=$('adminMap');
try{await enjazLoadGoogleMaps();adminMapEngine='google';adminMap=new google.maps.Map(host,{center:{lat:30.9706,lng:31.1669},zoom:13,mapTypeId:'roadmap',mapTypeControl:true,streetViewControl:true,fullscreenControl:true,gestureHandling:'greedy',zoomControl:true});
adminMap.__enjazZonePolygons=[];adminMap.__enjazDrawing=false;adminMap.__enjazDrawPoints=[];adminMap.__enjazDrawPreview=null;
adminMap.addListener('click',e=>{const pt=enjazGoogleLatLng(e.latLng);if(enjazVillageAddMode){setEnjazVillagePickedPoint(pt.lat,pt.lng);return}if(adminMap.__enjazDrawing){adminMap.__enjazDrawPoints.push(pt);if(adminMap.__enjazDrawPreview)adminMap.__enjazDrawPreview.setPath(adminMap.__enjazDrawPoints);else adminMap.__enjazDrawPreview=new google.maps.Polygon({map:adminMap,paths:adminMap.__enjazDrawPoints,strokeColor:'#e85b20',strokeWeight:2,fillColor:'#f36b2b',fillOpacity:.12,clickable:false});const st=$('zoneDrawStatus');if(st)st.textContent=`تم تحديد ${adminMap.__enjazDrawPoints.length} نقاط. اضغط «إنهاء الرسم» بعد تحديد الحدود.`}});
await addEnjazPlacesToMap(adminMap,'google',{fit:true,editable:profile?.role==='admin'}).then(markers=>{adminMap.__enjazPlaceMarkers=markers;if(enjazVillageEditMode)setEnjazVillageEditMode(true)});drawAdminZones();setTimeout(()=>google.maps.event.trigger(adminMap,'resize'),250);return;
}catch(error){console.error('Google Maps admin initialization failed:',error);adminMap=null;adminMapEngine='';toast(error.message||'تعذر تحميل Google Maps في مناطق التوصيل. راجع إعدادات المفتاح.');return}}


const DEFAULT_PAYMENT_SETTINGS={id:'main',recipient_name:'',instapay_handle:'',instapay_link:'https://ipn.eg/S/aboody_xxv/instapay/4jLJSB',vodafone_cash:'',orange_cash:'',etisalat_cash:'',we_pay:'',instapay_enabled:false,vodafone_cash_enabled:false,orange_cash_enabled:false,etisalat_cash_enabled:false,we_pay_enabled:false};
const PAYMENT_SETTING_FIELDS=['recipient_name','instapay_handle','instapay_link','vodafone_cash','orange_cash','etisalat_cash','we_pay','instapay_enabled','vodafone_cash_enabled','orange_cash_enabled','etisalat_cash_enabled','we_pay_enabled'];
async function loadPaymentSettings(){if(!db||!user)return;
const {data,error}=await db.from('w_payment_settings').select('*').eq('id','main').maybeSingle();
if(error){console.warn('Payment settings unavailable:',error.message);
paymentSettings=null;
}else paymentSettings=data?{...DEFAULT_PAYMENT_SETTINGS,...data,instapay_link:safeInstaPayShareLink(data.instapay_link)||DEFAULT_PAYMENT_SETTINGS.instapay_link}:null;
renderPaymentInstructions();
if(profile?.role==='admin')fillPaymentSettingsForm()}
function safeInstaPayShareLink(value){try{const u=new URL(String(value||'').trim());return u.protocol==='https:'&&u.hostname==='ipn.eg'&&u.pathname.startsWith('/S/')?u.href:''}catch{return ''}}
function paymentAccountFor(method){if(!paymentSettings)return null;
const s=paymentSettings;
return ({instapay:{enabled:s.instapay_enabled,account:s.instapay_handle,label:'عنوان InstaPay',name:s.recipient_name},vodafone_cash:{enabled:s.vodafone_cash_enabled,account:s.vodafone_cash,label:'رقم Vodafone Cash',name:s.recipient_name},orange_cash:{enabled:s.orange_cash_enabled,account:s.orange_cash,label:'رقم Orange Cash',name:s.recipient_name},etisalat_cash:{enabled:s.etisalat_cash_enabled,account:s.etisalat_cash,label:'رقم Etisalat Cash',name:s.recipient_name},we_pay:{enabled:s.we_pay_enabled,account:s.we_pay,label:'رقم WE Pay',name:s.recipient_name}})[method]||null}
function renderPaymentInstructions(){const method=$('payment')?.value;
if(!method)return;
const wrap=$('paymentInstructions');
if(!wrap)return;
const needs=['instapay','vodafone_cash','orange_cash','etisalat_cash','we_pay'].includes(method);
if(!needs){wrap.hidden=true;
return}const info=paymentAccountFor(method);
const enabled=!!(info?.enabled&&info?.account);
wrap.hidden=false;
wrap.innerHTML=enabled?`<div class="payment-instructions payment-compact"><b>حوّل المبلغ إلى البيانات التالية</b><p>${esc(info.label)}: <strong dir="ltr">${esc(info.account)}</strong></p><p>اسم المستلم: <strong>${esc(info.name||'إنجاز')}</strong></p>${method==='instapay'&&safeInstaPayShareLink(paymentSettings?.instapay_link)?`<a class="primary full instapay-open-link" href="${esc(safeInstaPayShareLink(paymentSettings.instapay_link))}" target="_blank" rel="noopener noreferrer">فتح التحويل في InstaPay ↗</a>`:''}<button type="button" class="secondary full" id="copyPaymentAccount">نسخ بيانات التحويل</button><p class="hint">بعد التحويل، ارجع لإنجاز واكتب رقم مرجع العملية ثم اضغط تأكيد الطلب. سيظل الدفع قيد المراجعة حتى تؤكده الإدارة.</p></div>`:`<p class="hint">وسيلة الدفع دي غير مفعّلة حاليًا أو بيانات التحويل لم تُضاف بعد. اختار وسيلة أخرى أو تواصل مع الإدارة.</p>`;
const copy=$('copyPaymentAccount');
if(copy)copy.onclick=async()=>{const txt=`${info.label}: ${info.account}\nاسم المستلم: ${info.name||'إنجاز'}`;
try{if(!navigator.clipboard?.writeText)throw new Error('clipboard unavailable');
await navigator.clipboard.writeText(txt);
toast('تم نسخ بيانات التحويل')}catch(e){toast('تعذر النسخ على هذا الجهاز')}}}
function fillPaymentSettingsForm(){if(!paymentSettings)return;
for(const f of PAYMENT_SETTING_FIELDS){const el=$('paySetting_'+f);
if(el){if(el.type==='checkbox')el.checked=!!paymentSettings[f];
else el.value=paymentSettings[f]||''}}}
async function savePaymentSettings(){if(!db||profile?.role!=='admin')return toast('غير مصرح.');
const row={id:'main'};
for(const f of PAYMENT_SETTING_FIELDS){const el=$('paySetting_'+f);
if(!el)continue;
row[f]=el.type==='checkbox'?el.checked:el.value.trim();if(!row.instapay_link)row.instapay_link=DEFAULT_PAYMENT_SETTINGS.instapay_link}const anyEnabled=PAYMENT_SETTING_FIELDS.some(f=>f.endsWith('_enabled')&&row[f]);
if(row.instapay_link&&!safeInstaPayShareLink(row.instapay_link))return toast('رابط InstaPay غير صحيح. استخدم رابط المشاركة الرسمي الذي يبدأ بـ https://ipn.eg/S/.');
if(anyEnabled&&(!row.recipient_name||row.instapay_enabled&&!row.instapay_handle||row.vodafone_cash_enabled&&!row.vodafone_cash||row.orange_cash_enabled&&!row.orange_cash||row.etisalat_cash_enabled&&!row.etisalat_cash||row.we_pay_enabled&&!row.we_pay))return toast('اكتب اسم المستلم وبيانات كل وسيلة دفع مفعّلة.');
const {error}=await db.from('w_payment_settings').upsert(row,{onConflict:'id'});
if(error)return toast('تعذر حفظ إعدادات الدفع: '+error.message);
paymentSettings={...DEFAULT_PAYMENT_SETTINGS,...row};
renderPaymentInstructions();
toast('تم حفظ بيانات الدفع، وستظهر للعملاء فورًا.')}
function paymentMethodLabel(m){return ({instapay:'InstaPay',vodafone_cash:'Vodafone Cash',orange_cash:'Orange Cash',etisalat_cash:'Etisalat Cash',we_pay:'WE Pay',cash:'كاش',wallet:'محفظة إنجاز'})[m]||m}
async function loadManualPaymentReviews(){if(!db||profile?.role!=='admin'||!$('manualPaymentReviews'))return;
const {data,error}=await db.from('w_payment_submissions').select('id,order_id,user_id,payment_method,transfer_reference,proof_image_url,status,created_at').eq('status','pending').order('created_at',{ascending:true}).limit(100);
const rows=await Promise.all((data||[]).map(async x=>({...x,proof_preview:await signedPrivateImage(x.proof_image_url)})));
$('manualPaymentReviews').innerHTML=error?`<p class="hint">تعذر تحميل طلبات الدفع: ${esc(error.message)}</p>`:rows.map(x=>`<article class="order"><b>طلب #${orderCode(x.order_id)} — ${paymentMethodLabel(x.payment_method)}</b><p>مرجع التحويل: ${esc(x.transfer_reference)}</p>${x.proof_preview?`<a href="${esc(x.proof_preview)}" target="_blank" rel="noopener"><img class="payment-proof-preview" src="${esc(x.proof_preview)}" alt="إثبات التحويل" loading="lazy"></a>`:'<p class="hint">صورة الإثبات غير متاحة أو لم تُرفق.</p>'}<small>${new Date(x.created_at).toLocaleString('ar-EG')}</small><div class="two"><button class="primary" data-review-payment="${esc(x.id)}" data-approve="1">تأكيد الدفع</button><button class="danger" data-review-payment="${esc(x.id)}" data-approve="0">رفض</button></div></article>`).join('')||'<p class="hint">لا توجد تحويلات تنتظر المراجعة.</p>';
document.querySelectorAll('[data-review-payment]').forEach(b=>b.onclick=async()=>{const ok=b.dataset.approve==='1';
if(!confirm(ok?'تأكدت بنفسك من وصول التحويل؟ سيتم اعتماد الدفع.':'رفض التحويل هيلغي الطلب نهائيًا. متأكد؟'))return;
const {error}=await db.rpc('w_admin_review_payment',{p_submission_id:b.dataset.reviewPayment,p_approve:ok,p_note:null});
if(error)return toast('تعذر تحديث الدفع: '+error.message);
toast(ok?'تم تأكيد الدفع.':'تم رفض التحويل.');
await loadManualPaymentReviews();
await loadAdmin()})}

function refreshAdminProductSectionFilter(rows=window._allProducts||[]){const shopId=$('adminProductShopFilter')?.value||'all',shopSelect=$('adminProductShopFilter');if(!shopSelect)return;let select=$('adminProductSectionFilter');if(!select){const label=document.createElement('label');label.className='admin-product-section-filter';label.style.cssText='display:inline-flex;align-items:center;gap:7px;margin:6px 8px;font-weight:700';const caption=document.createElement('span');caption.textContent='قسم المنتجات:';select=document.createElement('select');select.id='adminProductSectionFilter';select.setAttribute('aria-label','فلترة منتجات المطعم حسب القسم');select.style.cssText='min-width:150px;max-width:100%';label.append(caption,select);shopSelect.insertAdjacentElement('afterend',label)}const previous=select.value,scoped=rows.filter(x=>shopId==='all'||x.shop_id===shopId),categories=[...new Set(scoped.map(x=>String(x.category||'غير مصنف').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));select.innerHTML='<option value="all">كل أقسام المطعم</option>'+categories.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');select.value=categories.includes(previous)?previous:'all'}
function normalizeAdminProductSearch(value){return String(value||'').normalize('NFKC').toLocaleLowerCase('ar').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي').trim()}
function applyProductListFilters(listId,searchId,statusId,rows){const q=normalizeAdminProductSearch($(searchId)?.value||'');
const searchTerms=q.split(/\s+/).filter(Boolean);
const status=$(statusId)?.value||'all';
const shopFilter=listId==='adminProducts'?($('adminProductShopFilter')?.value||'all'):'all';const areaFilter=listId==='adminShops'?($('shopAdminAreaFilter')?.value||'all'):'all';const categoryFilter=listId==='merchantProducts'?($('merchantProductSectionFilter')?.value||'all'):(listId==='adminProducts'?($('adminProductSectionFilter')?.value||'all'):'all');
// Apply shop and section scope before the name search so admin search never leaks results from another shop/section.
const filtered=rows.filter(x=>(shopFilter==='all'||x.shop_id===shopFilter)&&(areaFilter==='all'||String(x.admin_area_label||'')===areaFilter)&&(categoryFilter==='all'||String(x.category||'غير مصنف')===categoryFilter)&&(status==='all'||(status==='available'?x.is_available:!x.is_available))&&searchTerms.every(term=>normalizeAdminProductSearch(x.name).includes(term)));
const visibleIds=new Set(filtered.map(x=>String(x.id)));
const host=$(listId);
if(!host)return;
host.querySelectorAll('[data-product-list-item]').forEach(el=>{el.hidden=!visibleIds.has(String(el.dataset.productListItem))});
}
async function loadAdminWhatsAppSettings(){if(!db||profile?.role!=='admin'||!$('adminWhatsAppPhone'))return;const {data,error}=await db.from('w_whatsapp_admin_settings').select('admin_phone').eq('id','main').maybeSingle();if(error){console.warn('WhatsApp admin settings unavailable:',error.message);return}window._adminWhatsAppPhone=data?.admin_phone||'';$('adminWhatsAppPhone').value=window._adminWhatsAppPhone}
async function saveAdminWhatsAppSettings(){if(profile?.role!=='admin')return;const raw=$('adminWhatsAppPhone')?.value.trim()||'',phone=normalizeWhatsAppPhone(raw);if(raw&&!/^\d{10,15}$/.test(phone))return toast('اكتب رقم واتساب صحيحًا مع مفتاح الدولة.');const {error}=await db.from('w_whatsapp_admin_settings').upsert({id:'main',admin_phone:phone||null,updated_by:user.id,updated_at:new Date().toISOString()},{onConflict:'id'});if(error)return toast('تعذر حفظ رقم واتساب الإدارة: '+error.message);window._adminWhatsAppPhone=phone;toast('تم حفظ رقم واتساب الإدارة.')}
async function deleteAllProductsForSelectedShop(){
 if(profile?.role!=='admin')return;
 const shopId=$('adminProductShopFilter')?.value||'all';
 if(shopId==='all')return toast('اختار مطعمًا محددًا من فلتر قائمة المنتجات أولًا.');
 const shop=shops.find(x=>x.id===shopId);if(!shop)return toast('المطعم المحدد غير موجود.');
 const typed=prompt(`تحذير: سيتم حذف كل منتجات «${shop.name}» نهائيًا فقط. لن تتأثر منتجات باقي المطاعم أو بيانات الطلبات القديمة. اكتب اسم المطعم كما هو للتأكيد:`);
 if(typed===null)return;if(typed.trim()!==shop.name.trim())return toast('الاسم غير مطابق؛ لم يتم حذف أي منتج.');
 const btn=$('adminDeleteAllShopProducts');if(btn)btn.disabled=true;
 try{const {data,error}=await db.from('w_products').delete().eq('shop_id',shopId).select('id');
  if(error)throw error;const count=(data||[]).length;toast(`تم حذف ${count} منتج من «${shop.name}».`);await refresh();await loadAdmin();
 }catch(e){toast('تعذر حذف المنتجات: '+(e.message||'حدث خطأ غير معروف.'));}
 finally{if(btn)btn.disabled=false;}
}
async function loadAdmin(){if(!db||!profile||profile.role!=='admin')return;
 const productsRequest=Promise.resolve(db.from('w_products').select('*').order('created_at',{ascending:false}));
 const [sr,or,pr,cr,mr]=await Promise.all([
  db.from('w_shops').select('*').order('created_at',{ascending:false}),
  db.from('w_orders').select('id,status,total,delivery_address,created_at,closed_at,archived_at,archived_by,customer_id,assigned_courier_id,payment_method,payment_status,w_order_items(product_name,variant_name,unit_price,quantity,line_total,customer_note,selected_options)').order('created_at',{ascending:false}).limit(100),
  db.from('w_products').select('id',{count:'exact',head:true}),
  db.from('w_profiles').select('id,full_name,phone').eq('role','courier').order('full_name'),
  db.from('w_profiles').select('id,full_name,phone,account_enabled').eq('role','merchant').order('full_name')
 ]);
 let orderRows=or.data||[];
 if(or.error){const fallback=await db.from('w_orders').select('id,status,total,delivery_address,created_at,closed_at,archived_at,archived_by,customer_id,assigned_courier_id,payment_method,payment_status').order('created_at',{ascending:false}).limit(100);
if(fallback.error){$('adminOrders').innerHTML=`<p class="hint admin-load-error">تعذر تحميل الطلبات: ${esc(fallback.error.message)}</p>`;
orderRows=[]}else orderRows=fallback.data||[]}
 if(sr.error){$('adminShops').innerHTML=`<p class="hint admin-load-error">تعذر تحميل المحلات: ${esc(sr.error.message)}</p>`}
 if(cr.error&&$('courierApplicationsList'))$('courierApplicationsList').innerHTML=`<p class="hint admin-load-error">تعذر تحميل بيانات المندوبين: ${esc(cr.error.message)}</p>`;
 const shopRows=sr.data||[],allOrders=orderRows,pending=allOrders.filter(x=>x.status==='pending').length;try{const saved=JSON.parse(localStorage.getItem('enjaz_admin_shop_card_order_v1')||'[]');if(Array.isArray(saved)&&saved.length){const rank=new Map(saved.map((id,i)=>[String(id),i]));shopRows.sort((a,b)=>(rank.get(String(a.id))??1e9)-(rank.get(String(b.id))??1e9));}}catch{}
 
 if(!sr.error)enjazQuickSetShops(shopRows,mr.data||[]);
 await loadAdminWhatsAppSettings();if($('shopImagesTarget'))$('shopImagesTarget').innerHTML='<option value="">اختار المطعم</option>'+shopRows.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
 $('adminStats').innerHTML=`<div class="stat"><b>${shopRows.filter(x=>x.is_active).length}</b><small>محلات نشطة</small></div><div class="stat"><b>${pr.error?'—':(pr.count||0)}</b><small>منتج</small></div><div class="stat"><b>${pending}</b><small>طلبات جديدة</small></div>`;

 const oldAreaFilter=$('shopAdminAreaFilter')?.value||'all';const adminAreas=[...new Set(shopRows.map(x=>String(x.admin_area_label||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));if($('shopAdminAreaFilter')){$('shopAdminAreaFilter').innerHTML='<option value="all">كل المجموعات</option>'+adminAreas.map(a=>`<option value="${esc(a)}">${esc(a)}</option>`).join('');$('shopAdminAreaFilter').value=adminAreas.includes(oldAreaFilter)?oldAreaFilter:'all'}if($('shopAdminZoneAssign'))$('shopAdminZoneAssign').innerHTML='<option value="">اختار منطقة التوصيل للمطاعم المحددة</option>'+zones.map(z=>`<option value="${esc(z.id)}">${esc(z.name)} · نفس المنطقة ${money(z.same_area_fee??z.delivery_fee)} · منطقة مختلفة ${money(z.far_area_fee??z.delivery_fee)}</option>`).join('')
 $('adminShops').innerHTML=shopRows.map(x=>`<div class="admin-row admin-shop-card" data-admin-shop-item data-shop-area="${esc(x.admin_area_label||'')}"><label class="checkline"><input type="checkbox" data-select-shop value="${esc(x.id)}"> تحديد</label><div class="meta"><b>${esc(x.name)}</b><small>${esc(x.category)} · ${x.is_active?'نشط':'موقوف'} · مجموعة الإدارة: ${esc(x.admin_area_label||'—')} · منطقة الرسوم: ${esc(zones.find(z=>z.id===x.delivery_zone_id)?.name||'غير محددة')}</small></div><div class="admin-shop-inner-tabs" role="group" aria-label="أقسام إدارة المحل"><button type="button" data-shop-inner="details" data-shop-id="${esc(x.id)}">البيانات</button><button type="button" data-shop-inner="products" data-shop-id="${esc(x.id)}">الأقسام والمنتجات</button><button type="button" data-shop-inner="orders" data-shop-id="${esc(x.id)}">الطلبات</button><button type="button" data-shop-inner="offers" data-shop-id="${esc(x.id)}">العروض</button><button type="button" data-shop-inner="customer" data-shop-id="${esc(x.id)}">منظور العميل</button></div><button class="secondary" data-shop-qr="${esc(x.id)}">QR المتجر</button><button class="secondary" type="button" data-shop-suggested-open="${esc(x.id)}">ترشيح محل</button><button class="secondary" data-edit-shop="${esc(x.id)}">تعديل</button><button class="secondary" type="button" data-shop-order="up" data-shop-id="${esc(x.id)}" aria-label="تحريك المحل لأعلى">↑</button><button class="secondary" type="button" data-shop-order="down" data-shop-id="${esc(x.id)}" aria-label="تحريك المحل لأسفل">↓</button><section class="panel" data-shop-suggested-panel="${esc(x.id)}" hidden><b>ترشيح المحلات داخل ${esc(x.name)}</b><label class="checkline"><input type="checkbox" data-shop-suggested-enabled="${esc(x.id)}" checked> إظهار مربع الترشيح للعملاء</label><div class="two"><input type="text" maxlength="120" placeholder="اسم المحل المرشح" data-shop-suggested-name="${esc(x.id)}"><button type="button" class="primary" data-shop-suggested-add="${esc(x.id)}">＋ إضافة</button></div><p class="hint" data-shop-suggested-status="${esc(x.id)}"></p><div data-shop-suggested-list="${esc(x.id)}"></div></section><button class="secondary" data-toggle-shop="${esc(x.id)}" data-active="${!x.is_active}">${x.is_active?'إيقاف':'تفعيل'}</button><button class="danger" data-delete-shop="${esc(x.id)}">حذف المحل</button></div>`).join('')||'<p class="muted">لم تضف محلات بعد.</p>';
 const prevProductShop=$('productShop').value,prevMenuShop=$('menuShop').value,prevAdminProductShop=$('adminProductShopFilter')?.value||'all';
if($('adminProductShopFilter')){$('adminProductShopFilter').innerHTML='<option value="all">كل المطاعم</option>'+shopRows.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');$('adminProductShopFilter').value=shopRows.some(x=>x.id===prevAdminProductShop)?prevAdminProductShop:'all'}
$('productShop').innerHTML='<option value="">اختار محلًا أولًا</option>'+shopRows.filter(x=>x.is_active).map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
$('productShop').disabled=!shopRows.some(x=>x.is_active);
if(prevProductShop&&shopRows.some(x=>x.id===prevProductShop&&x.is_active))$('productShop').value=prevProductShop;
if($('productShop').value){await ensureShopSections($('productShop').value);
renderSectionManager('adminMenuSections',$('productShop').value,false)}
if($('productShop'))$('productShop').onchange=async()=>{const sid=$('productShop').value;if(!sid){if($('adminMenuSections'))$('adminMenuSections').innerHTML='<p class="hint">اختار محلًا لعرض أقسام المنيو وإدارة منتجاته.</p>';if($('newProductCategory'))$('newProductCategory').innerHTML='<option value="غير مصنف">غير مصنف</option>';return}await ensureShopSections(sid);renderSectionManager('adminMenuSections',sid,false);renderBulkMoveControls('adminBulkMove',sid);if($('newProductCategory'))$('newProductCategory').innerHTML=menuCategoryOptions('غير مصنف',sid)};if($('newProductCategory'))$('newProductCategory').innerHTML=menuCategoryOptions('غير مصنف',$('productShop').value);
$('menuShop').innerHTML=shopRows.filter(x=>x.is_active).map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
$('menuShop').disabled=!shopRows.some(x=>x.is_active);
if(prevMenuShop&&shopRows.some(x=>x.id===prevMenuShop&&x.is_active))$('menuShop').value=prevMenuShop;
if($('menuShop').value)await ensureShopSections($('menuShop').value);
$('merchantShop').innerHTML=shopRows.filter(x=>!x.owner_id).map(x=>`<option value="${esc(x.id)}">${esc(x.name)} — بدون تاجر</option>`).join('');
$('merchantShop').disabled=!shopRows.some(x=>!x.owner_id);
 const merchantProfiles=mr.data||[],merchantById=Object.fromEntries(merchantProfiles.map(x=>[x.id,x]));if($('merchantShopDirectory'))$('merchantShopDirectory').innerHTML=shopRows.filter(x=>x.owner_id||!x.is_active).map(x=>{const owner=merchantById[x.owner_id]||{};return `<article class="order merchant-shop-admin-row"><b>${esc(x.name)}</b><p>التاجر: ${esc(owner.full_name||'غير مربوط بحساب تاجر')} · الهاتف: ${esc(owner.phone||'غير مسجل')}</p><p class="hint">حالة المطعم: ${x.is_active?'نشط':'موقوف — محفوظ ويمكن استعادته'}</p><button type="button" class="${x.is_active?'danger':'primary'}" data-toggle-shop="${esc(x.id)}" data-active="${!x.is_active}">${x.is_active?'إيقاف المطعم':'إعادة تفعيل المطعم'}</button></article>`}).join('')||'<p class="hint">لا توجد مطاعم مرتبطة بحسابات تجار أو مطاعم موقوفة.</p>';
 if($('merchantAccountsDirectory'))$('merchantAccountsDirectory').innerHTML=merchantProfiles.map(m=>{const linked=shopRows.filter(x=>x.owner_id===m.id);const enabled=m.account_enabled!==false;return `<article class="order merchant-shop-admin-row"><b>${esc(m.full_name||'تاجر بدون اسم')}</b><p>الهاتف: ${esc(m.phone||'غير مسجل')}</p><p>المطاعم المرتبطة: ${esc(linked.map(x=>x.name).join('، ')||'لا يوجد مطعم مرتبط')}</p><p class="hint">حالة حساب الدخول: ${enabled?'نشط':'موقوف — لا يمكنه تسجيل الدخول'}</p><button type="button" class="${enabled?'danger':'primary'}" data-toggle-merchant-account="${esc(m.id)}" data-enabled="${!enabled}">${enabled?'إيقاف حساب التاجر':'إعادة تفعيل حساب التاجر'}</button></article>`}).join('')||'<p class="hint">لا توجد حسابات تجار.</p>';
 const productRows=await productsRequest;
if(productRows.error){toast('تعذر تحميل المنتجات: '+productRows.error.message);
return}window._allProducts=productRows.data||[];enjazQuickSetProducts(window._allProducts);
const previewShopSelect=$('adminOrderPreviewShopSelect');if(previewShopSelect){const previousPreviewShop=previewShopSelect.value;previewShopSelect.innerHTML='<option value="">اختار محلًا للمعاينة</option>'+shopRows.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');previewShopSelect.value=shopRows.some(x=>String(x.id)===String(previousPreviewShop))?previousPreviewShop:'';}
const sharedImageShop=$('adminSharedImageShop');if(sharedImageShop){const prev=sharedImageShop.value;sharedImageShop.innerHTML='<option value="">اختار محلًا</option>'+shopRows.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');sharedImageShop.value=shopRows.some(x=>String(x.id)===String(prev))?prev:'';sharedImageShop.onchange=()=>{const sid=sharedImageShop.value;if($('productShop'))$('productShop').value=sid;document.querySelectorAll('#adminProducts [data-select-product]').forEach(c=>c.disabled=!!sid&&c.dataset.shopId!==sid)};}
const applySharedImage=async(clear=false)=>{const sid=$('adminSharedImageShop')?.value||'',scope=$('adminSharedImageScope')?.value||'all',status=$('adminSharedProductImageStatus'),file=$('adminSharedProductImageFile')?.files?.[0];if(!sid)return toast('اختار المحل الأول.');let ids=[];if(scope==='selected'){ids=[...document.querySelectorAll('#adminProducts [data-select-product]:checked')].filter(c=>c.dataset.shopId===sid).map(c=>c.value);if(!ids.length)return toast('حدد المنتجات المطلوبة من قائمة المنتجات أولًا.')}else ids=(window._allProducts||[]).filter(x=>String(x.shop_id)===String(sid)).map(x=>x.id);if(!ids.length)return toast('المحل ده مفيهوش منتجات.');if(!clear&&!file)return toast('اختار الصورة الموحدة الأول.');const btn=$(clear?'adminClearSharedProductImage':'adminApplySharedProductImage');btn.disabled=true;if(status)status.textContent=clear?'جارٍ إزالة الصورة من المنتجات…':'جارٍ رفع الصورة وتطبيقها…';try{const image_url=clear?null:await uploadProductImage(file);const {error}=await db.from('w_products').update({image_url}).in('id',ids).eq('shop_id',sid);if(error)throw error;if(status)status.textContent=clear?`تم حذف الصورة من ${ids.length} منتج.`:`تم تطبيق الصورة على ${ids.length} منتج.`;toast(clear?'تم حذف الصورة من المنتجات.':'تم تطبيق الصورة على المنتجات.');if(!clear)$('adminSharedProductImageFile').value='';await refresh();await loadAdmin()}catch(e){if(status)status.textContent='تعذر تنفيذ العملية: '+(e.message||'');toast('تعذر تحديث صور المنتجات: '+(e.message||''))}finally{btn.disabled=false}};
if($('adminApplySharedProductImage'))$('adminApplySharedProductImage').onclick=()=>applySharedImage(false);if($('adminClearSharedProductImage'))$('adminClearSharedProductImage').onclick=()=>applySharedImage(true);
if($('adminOrderPreviewOpen'))$('adminOrderPreviewOpen').onclick=()=>{const sid=$('adminOrderPreviewShopSelect')?.value||'';if(!sid)return toast('اختار محلًا من القائمة الأول.');openCustomerProductOrderPreview(sid,false)};
refreshAdminProductSectionFilter(window._allProducts);
renderSectionManager('adminMenuSections',$('productShop')?.value,false,window._allProducts.filter(x=>x.shop_id===$('productShop')?.value));
renderBulkMoveControls('adminBulkMove',$('productShop')?.value);
$('adminProducts').innerHTML=($('shopsAdvanced')&&!$('shopsAdvanced').open?[]:productRows.data||[]).map(x=>`<div class="admin-row enjaz-sortable-product" draggable="true" data-sort-product="${esc(x.id)}" data-product-list-item="${esc(x.id)}"><span class="product-drag-handle" title="اسحب لترتيب المنتج" aria-hidden="true">⠿</span><label class="checkline"><input type="checkbox" data-select-product value="${esc(x.id)}" data-shop-id="${esc(x.shop_id)}" ${x.shop_id!==$('productShop')?.value?'disabled':''}> تحديد</label><div class="meta"><b>${esc(x.name)}</b><small>${money(x.price)} · ${esc(x.category||'غير مصنف')} · ${x.is_available?'متاح':'موقوف'}</small></div><select data-admin-product-category="${esc(x.id)}" data-shop-id="${esc(x.shop_id)}">${menuCategoryOptions(x.category||'غير مصنف',x.shop_id)}</select><button class="secondary" data-edit-product="${esc(x.id)}">تعديل</button><label class="secondary product-image-upload-label">${x.image_url?'تغيير الصورة':'إضافة صورة'}<input type="file" accept="image/jpeg,image/png,image/webp" data-product-image-file="${esc(x.id)}" hidden></label><button class="secondary" data-save-product-image="${esc(x.id)}" data-shop-id="${esc(x.shop_id)}">حفظ الصورة</button><button class="secondary" data-product-variants="${esc(x.id)}">الأحجام والأسعار</button><button class="secondary" data-product-options="${esc(x.id)}">الإضافات والاختيارات</button><button class="secondary" data-toggle-product="${esc(x.id)}" data-available="${!x.is_available}">${x.is_available?'إخفاء':'إظهار'}</button><button class="danger" data-delete-product="${esc(x.id)}">حذف</button></div>`).join('')||'<p class="muted">لا توجد منتجات بعد.</p>';
 ensureProductOrderPreviewButton($('adminProducts'),$('adminProductShopFilter')?.value||'all',false);
 window._adminOrders=allOrders;
window._couriers=cr.data||[];
await loadOrderArchiveSettings();
renderAdminOrders();
loadAdminCoupons();
loadAdminScheduleSettings();
renderZoneList();
await loadMerchantApplications();
document.querySelectorAll('[data-toggle-shop]').forEach(b=>b.onclick=()=>toggleShop(b.dataset.toggleShop,b.dataset.active==='true'));
document.querySelectorAll('[data-toggle-merchant-account]').forEach(b=>b.onclick=()=>toggleMerchantAccount(b.dataset.toggleMerchantAccount,b.dataset.enabled==='true'));
document.querySelectorAll('[data-toggle-product]').forEach(b=>b.onclick=()=>toggleProduct(b.dataset.toggleProduct,b.dataset.available==='true'));
document.querySelectorAll('[data-shop-suggested-open]').forEach(b=>b.onclick=async()=>{const id=b.dataset.shopSuggestedOpen,panel=document.querySelector(`[data-shop-suggested-panel=\"${CSS.escape(id)}\"]`);if(panel){panel.hidden=!panel.hidden;if(!panel.hidden)await loadShopSuggestedAdmin(id)}});
document.querySelectorAll('[data-shop-suggested-add]').forEach(b=>b.onclick=()=>saveShopSuggestedPlace(b.dataset.shopSuggestedAdd));
document.querySelectorAll('[data-shop-suggested-enabled]').forEach(input=>input.onchange=async()=>{input.disabled=true;const ok=await saveShopSuggestedVisibility(input.dataset.shopSuggestedEnabled,input.checked);input.disabled=false;if(!ok)input.checked=!input.checked});
document.querySelectorAll('[data-edit-shop]').forEach(b=>b.onclick=()=>editShop(b.dataset.editShop));
document.querySelectorAll('[data-admin-shop-preview]').forEach(b=>b.onclick=async()=>{const id=b.dataset.adminShopPreview;window.shopReturnPage='homePage';await openShop(id)});
document.querySelectorAll('[data-shop-inner]').forEach(b=>b.onclick=async()=>{const id=b.dataset.shopId,kind=b.dataset.shopInner;if(kind==='customer'){window.shopReturnPage='homePage';await openShop(id);return}if(kind==='products'){const sel=$('productShop');if(sel)sel.value=id;await ensureShopSections(id);renderSectionManager('adminMenuSections',id,false);renderBulkMoveControls('adminBulkMove',id);if($('newProductCategory'))$('newProductCategory').innerHTML=menuCategoryOptions('غير مصنف',id);$('adminMenuSections')?.scrollIntoView({behavior:'smooth',block:'start'});return}if(kind==='offers'){const sel=$('adminOfferShop');if(sel)sel.value=id;document.querySelector('[data-tab="shopOffersTab"]')?.click();$('adminShopOffers')?.scrollIntoView({behavior:'smooth',block:'start'});return}if(kind==='orders'){document.querySelector('[data-tab="ordersTab"]')?.click();const filter=$('orderFilter');if(filter)filter.value='all';await loadAdmin();renderAdminOrders();$('adminOrders')?.scrollIntoView({behavior:'smooth',block:'start'});return}editShop(id)});
document.querySelectorAll('[data-delete-shop]').forEach(b=>b.onclick=()=>deleteShop(b.dataset.deleteShop));
document.querySelectorAll('[data-shop-order]').forEach(b=>b.onclick=()=>{const host=$('adminShops'),card=b.closest('[data-admin-shop-item]');if(!host||!card)return;const sibling=b.dataset.shopOrder==='up'?card.previousElementSibling:card.nextElementSibling;if(!sibling||!sibling.matches('[data-admin-shop-item]'))return;if(b.dataset.shopOrder==='up')host.insertBefore(card,sibling);else host.insertBefore(sibling,card);try{localStorage.setItem('enjaz_admin_shop_card_order_v1',JSON.stringify([...host.querySelectorAll('[data-admin-shop-item]')].map(x=>x.querySelector('[data-select-shop]')?.value).filter(Boolean)))}catch{} });
document.querySelectorAll('[data-edit-product]').forEach(b=>b.onclick=()=>editProduct(b.dataset.editProduct));
document.querySelectorAll('[data-save-product-image]').forEach(b=>b.onclick=async()=>{const id=b.dataset.saveProductImage,file=document.querySelector(`[data-product-image-file="${CSS.escape(id)}"]`)?.files?.[0];if(!file)return toast('اختار صورة المنتج أولًا.');if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>5*1024*1024)return toast('الصورة لازم تكون JPG أو PNG أو WebP وبحد أقصى 5 ميجابايت.');b.disabled=true;try{const image_url=await uploadProductImage(file);const {error}=await db.from('w_products').update({image_url}).eq('id',id).eq('shop_id',b.dataset.shopId);if(error)throw error;toast('تم تحديث صورة المنتج.');await refresh();await loadAdmin()}catch(e){toast('تعذر حفظ الصورة: '+(e.message||''))}finally{b.disabled=false}});
if($('adminBulkProductImagesSave'))$('adminBulkProductImagesSave').onclick=async()=>{const files=[...($('adminBulkProductImages')?.files||[])],status=$('adminBulkProductImagesStatus');if(!files.length)return toast('اختار صور المنتجات أولًا.');const rows=window._allProducts||[];const norm=v=>String(v||'').toLocaleLowerCase('ar').normalize('NFKC').replace(/\.[^.]+$/,'').replace(/[ _-]+/g,' ').trim();let ok=0,miss=[],bad=[];const btn=$('adminBulkProductImagesSave');btn.disabled=true;if(status)status.textContent='جارٍ رفع الصور وربطها بالمنتجات…';try{for(const file of files){if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>5*1024*1024){bad.push(file.name);continue}const key=norm(file.name),product=rows.find(x=>String(x.id)===key)||rows.find(x=>norm(x.name)===key);if(!product){miss.push(file.name);continue}try{const image_url=await uploadProductImage(file);const {error}=await db.from('w_products').update({image_url}).eq('id',product.id);if(error)throw error;ok++}catch(e){bad.push(file.name+': '+e.message)}}if(status)status.textContent=`تم تحديث ${ok} منتج. ${miss.length?'لم يتم العثور على منتجات لهذه الصور: '+miss.join('، ')+'. ':''}${bad.length?'تعذر رفع: '+bad.join('، '):''}`;toast(`تم ربط صور ${ok} منتج.`);if(ok){$('adminBulkProductImages').value='';await refresh();await loadAdmin()}}finally{btn.disabled=false}};

document.querySelectorAll('[data-delete-product]').forEach(b=>b.onclick=()=>deleteProduct(b.dataset.deleteProduct));
bindProductDragOrdering($('adminProducts'),$('adminProductShopFilter')?.value||'all',false);
document.querySelectorAll('[data-product-variants]').forEach(b=>b.onclick=()=>manageProductVariants(b.dataset.productVariants,false));
document.querySelectorAll('[data-product-options]').forEach(b=>b.onclick=()=>manageProductOptions(b.dataset.productOptions,false));
if($('adminProductSearch'))$('adminProductSearch').oninput=()=>applyProductListFilters('adminProducts','adminProductSearch','adminProductFilter',productRows.data||[]);
if($('adminProductFilter'))$('adminProductFilter').onchange=()=>applyProductListFilters('adminProducts','adminProductSearch','adminProductFilter',productRows.data||[]);
if($('adminProductShopFilter'))$('adminProductShopFilter').onchange=()=>{refreshAdminProductSectionFilter(productRows.data||[]);applyProductListFilters('adminProducts','adminProductSearch','adminProductFilter',productRows.data||[]);if($('adminDeleteAllShopProducts'))$('adminDeleteAllShopProducts').disabled=$('adminProductShopFilter').value==='all'};
if($('adminProductShopFilter'))$('adminProductShopFilter').addEventListener('change',()=>{const sid=$('adminProductShopFilter').value;bindProductDragOrdering($('adminProducts'),sid,false);const preview=$('adminCustomerOrderPreview');if(preview)preview.onclick=()=>openCustomerProductOrderPreview(sid,false)});if($('adminProductSectionFilter'))$('adminProductSectionFilter').onchange=()=>applyProductListFilters('adminProducts','adminProductSearch','adminProductFilter',productRows.data||[]);
if($('adminDeleteAllShopProducts')){$('adminDeleteAllShopProducts').disabled=($('adminProductShopFilter')?.value||'all')==='all';$('adminDeleteAllShopProducts').onclick=deleteAllProductsForSelectedShop;}
if($('shopAdminAreaFilter'))$('shopAdminAreaFilter').onchange=()=>{const area=$('shopAdminAreaFilter').value;document.querySelectorAll('[data-admin-shop-item]').forEach(el=>el.hidden=area!=='all'&&el.dataset.shopArea!==area)};
document.querySelectorAll('[data-admin-product-category]').forEach(sel=>sel.onchange=async()=>{const {error}=await db.from('w_products').update({category:sel.value}).eq('id',sel.dataset.adminProductCategory).eq('shop_id',sel.dataset.shopId);
if(error){toast('تعذر نقل المنتج: '+error.message);
return}toast('تم نقل المنتج للقسم المحدد.');
await loadAdmin()});
$('createMerchant').disabled=!shopRows.some(x=>!x.owner_id);
if($('saveShopAdminArea'))$('saveShopAdminArea').onclick=()=>saveAdminShopArea(false);if($('clearShopAdminArea'))$('clearShopAdminArea').onclick=()=>saveAdminShopArea(true);if($('assignShopDeliveryZone'))$('assignShopDeliveryZone').onclick=assignSelectedShopsToDeliveryZone}
async function assignSelectedShopsToDeliveryZone(){const ids=[...document.querySelectorAll('[data-select-shop]:checked')].map(x=>x.value),zoneId=$('shopAdminZoneAssign')?.value||'';if(!ids.length)return toast('حدد مطعمًا واحدًا على الأقل.');if(!zoneId)return toast('اختار منطقة التوصيل أولًا.');const zone=zones.find(z=>z.id===zoneId);if(!zone)return toast('منطقة التوصيل غير موجودة أو متوقفة.');const {error}=await db.from('w_shops').update({delivery_zone_id:zoneId}).in('id',ids);if(error)return toast('تعذر ربط المطاعم بمنطقة الرسوم: '+error.message);toast(`تم ربط ${ids.length} مطعمًا بمنطقة ${zone.name}. رسوم نفس المنطقة ${money(zone.same_area_fee??zone.delivery_fee)} ورسوم المنطقة المختلفة ${money(zone.far_area_fee??zone.delivery_fee)}.`);await refresh();await loadAdmin()}
async function saveAdminShopArea(clear=false){const ids=[...document.querySelectorAll('[data-select-shop]:checked')].map(x=>x.value);if(!ids.length)return toast('حدد مطعمًا واحدًا على الأقل.');const label=clear?null:($('shopAdminAreaName')?.value.trim()||'');if(!clear&&!label)return toast('اكتب اسم المنطقة أولًا.');const {error}=await db.from('w_shops').update({admin_area_label:label}).in('id',ids);if(error)return toast('تعذر حفظ منطقة المطاعم: '+error.message);toast(clear?'تم إزالة المنطقة عن المطاعم المحددة.':`تم تجميع ${ids.length} مطعمًا تحت منطقة ${label}.`);if($('shopAdminAreaName')&&!clear)$('shopAdminAreaName').value='';await loadAdmin()}
async function createMerchantAccount(){const shopId=$('merchantShop').value,email=$('merchantEmail').value.trim(),password=$('merchantPassword').value,fullName=$('merchantName').value.trim(),phone=$('merchantPhone').value.trim();
if(!shopId||!email||password.length<8||!fullName)return toast('اختار محلًا واكتب اسم التاجر وبريدًا صحيحًا وكلمة مرور 8 أحرف على الأقل.');
setBusy('createMerchant',true);
try{const {data,error}=await db.functions.invoke('create-merchant',{body:{shopId,email,password,fullName,phone}});
if(error)throw new Error(data?.error||error.message);
if(data?.error)throw new Error(data.error);
$('merchantEmail').value=$('merchantPassword').value=$('merchantName').value=$('merchantPhone').value='';
toast(`تم إنشاء حساب التاجر وربطه بمحل ${data.shopName||''}`);
await loadAdmin()}catch(e){toast('تعذر إنشاء حساب التاجر: '+(e.message||'خطأ غير معروف'))}finally{setBusy('createMerchant',false)}}

async function toggleMerchantAccount(userId,enabled){const action=enabled?'إعادة تفعيل':'إيقاف';if(!confirm(`هل تريد ${action} حساب دخول التاجر؟ ${enabled?'سيتمكن من تسجيل الدخول مرة أخرى.':'سيُمنع من تسجيل الدخول إلى حساب التاجر.'}`))return;const button=document.querySelector(`[data-toggle-merchant-account="${CSS.escape(userId)}"]`);if(button)button.disabled=true;try{const {data,error}=await db.functions.invoke('merchant-account-admin',{body:{userId,enabled}});if(error)throw new Error(data?.error||error.message);if(data?.error)throw new Error(data.error);toast(enabled?'تمت إعادة تفعيل حساب التاجر.':'تم إيقاف حساب التاجر ومنعه من تسجيل الدخول.');await loadAdmin()}catch(e){toast('تعذر تحديث حساب التاجر: '+(e.message||'خطأ غير معروف'));if(button)button.disabled=false}}
async function loadMerchantCustomProductRequests(shopId){const host=$('merchantCustomProductRequests');if(!host||!shopId)return;host.innerHTML='<p class="hint">جاري تحميل الطلبات…</p>';const {data,error}=await db.from('w_custom_product_requests').select('*').eq('shop_id',shopId).order('created_at',{ascending:false}).limit(60);if(error){host.innerHTML=`<p class="hint">تعذر تحميل طلبات المنتجات: ${esc(error.message)}. تأكد من تشغيل تحديث قاعدة البيانات.</p>`;return}host.innerHTML=(data||[]).map(r=>`<article class="custom-request-card" data-custom-request-card="${esc(r.id)}"><b>${esc(r.product_name)}</b><p>${esc(r.details||'بدون تفاصيل')} · الكمية: ${Number(r.quantity||1)}</p>${r.image_url?`<a href="${esc(r.image_url)}" target="_blank" rel="noopener noreferrer"><img src="${esc(r.image_url)}" alt="صورة المنتج المطلوب" loading="lazy"></a>`:''}<span class="custom-request-status">${esc(customRequestStatusLabel(r.status))}</span><small class="hint">${new Date(r.created_at).toLocaleString('ar-EG')}</small>${r.status==='pending'?`<div class="custom-request-quote-tools"><label>سعر القطعة بالجنيه<input type="number" min="0.01" step="0.01" data-custom-quote-price="${esc(r.id)}" placeholder="السعر"></label><label>ملاحظة للعميل (اختياري)<input maxlength="300" data-custom-quote-note="${esc(r.id)}" placeholder="تفاصيل التوفر أو المواصفات"></label><button class="primary" type="button" data-custom-quote="${esc(r.id)}">إرسال عرض السعر</button><button class="secondary" type="button" data-custom-unavailable="${esc(r.id)}">غير متوفر</button></div>`:r.status==='quoted'?`<p><b>السعر المعروض: ${money(r.quoted_unit_price)} للقطعة</b></p>${r.merchant_note?`<p class="hint">${esc(r.merchant_note)}</p>`:''}`:r.status==='ordered'?'<p class="hint">العميل وافق وتم تحويل الطلب إلى طلب توصيل.</p>':r.merchant_note?`<p class="hint">${esc(r.merchant_note)}</p>`:''}</article>`).join('')||'<p class="hint">لا توجد طلبات منتجات بالاسم حتى الآن.</p>';host.querySelectorAll('[data-custom-quote]').forEach(b=>b.onclick=()=>merchantRespondCustomProductRequest(b.dataset.customQuote,true));host.querySelectorAll('[data-custom-unavailable]').forEach(b=>b.onclick=()=>merchantRespondCustomProductRequest(b.dataset.customUnavailable,false))}
async function merchantRespondCustomProductRequest(id,available){if(!merchantShop)return toast('المحل غير مربوط بالحساب.');const price=available?Number(document.querySelector(`[data-custom-quote-price="${id}"]`)?.value):null,note=document.querySelector(`[data-custom-quote-note="${id}"]`)?.value.trim()||'';if(available&&(!Number.isFinite(price)||price<=0))return toast('اكتب سعر القطعة بشكل صحيح.');const {error}=await db.rpc('w_merchant_respond_custom_product_request',{p_request_id:id,p_is_available:available,p_unit_price:price,p_merchant_note:note||null});if(error)return toast('تعذر إرسال الرد: '+error.message);toast(available?'تم إرسال عرض السعر للعميل.':'تم تسجيل أن المنتج غير متوفر وإبلاغ العميل.');await loadMerchantCustomProductRequests(merchantShop.id)}
function initMerchantWorkspace(){
 const panel=$('merchantPanel');if(!panel||panel.dataset.workspaceReady==='1')return;panel.dataset.workspaceReady='1';
 const nav=document.createElement('div');nav.className='merchant-workspace-tabs';nav.setAttribute('role','tablist');
 const groups=[['orders','الطلبات','inbox'],['catalog','الأقسام والمنتجات','grid'],['offers','العروض','tag'],['requests','طلبات العملاء','clipboard-list'],['support','تواصل الإدارة','headset']];
 groups.forEach(([key,label])=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.merchantWorkspaceTab=key;b.onclick=()=>showMerchantWorkspaceTab(key);nav.appendChild(b)});
 const title=panel.querySelector('h2');title?.insertAdjacentElement('afterend',nav);
 const support=document.createElement('section');support.id='merchantSupportPanel';support.className='merchant-workspace-content panel';support.hidden=true;
 support.innerHTML='<h3>تواصل مع الإدارة</h3><p class="hint">اكتب استفسارك وسيظهر رد الإدارة هنا. وتقدر تتابع أسباب رفض العروض من قسم العروض.</p><label>موضوع الرسالة<input id="merchantSupportSubject" maxlength="120" placeholder="استفسار بخصوص متجري"></label><div id="merchantSupportMessages" class="support-messages"></div><textarea id="merchantSupportInput" rows="3" maxlength="4000" placeholder="اكتب رسالتك للإدارة..."></textarea><button type="button" class="primary full" id="merchantSupportSend">إرسال الرسالة</button><button type="button" class="secondary full" id="merchantSupportRefresh">تحديث المحادثة</button><p id="merchantSupportStatus" class="hint"></p>';
 const orders=$('merchantOrders'),custom=$('merchantCustomProductRequests'),offers=panel.querySelector('.merchant-offers'),products=$('merchantProducts'),sections=$('merchantMenuSections');
 const orderHeading=orders?.previousElementSibling?.previousElementSibling;
 const requestSection=custom?.closest('.merchant-custom-requests');
 const catalogNodes=[];let n=panel.querySelector('h3');while(n&&n!==offers){if(n!==offers)catalogNodes.push(n);n=n.nextElementSibling}
 const bulk=document.createElement('section');bulk.className='panel merchant-bulk-product-tools';bulk.innerHTML='<b>إدارة عدة منتجات مرة واحدة</b><p class="hint">ارفع صورًا متعددة دفعة واحدة. اسم كل صورة يكون مطابقًا لاسم المنتج أو معرّفه. ويمكنك تحديد منتجات من القائمة وحذفها دفعة واحدة.</p><input id="merchantBulkProductImages" type="file" accept="image/jpeg,image/png,image/webp" multiple><button type="button" class="primary full" id="merchantBulkProductImagesSave">رفع صور المنتجات المحددة بالأسماء</button><p id="merchantBulkProductImagesStatus" class="hint" aria-live="polite"></p><button type="button" class="danger full" id="merchantBulkDeleteProducts">حذف المنتجات المحددة</button>';
 if(products)products.insertAdjacentElement('beforebegin',bulk);
 if(requestSection)requestSection.insertAdjacentElement('afterend',support);
 const groupsMap={orders:[orderHeading,orders?.previousElementSibling,orders],catalog:[...catalogNodes,offers?.nextElementSibling,sections?.parentElement,products?.previousElementSibling,products?.previousElementSibling?.previousElementSibling,products?.previousElementSibling?.previousElementSibling?.previousElementSibling,products?.previousElementSibling?.previousElementSibling?.previousElementSibling?.previousElementSibling,bulk,products].filter(Boolean),offers:[offers],requests:[requestSection],support:[support]};
 // Hide the merchant's long page by default; each tab reveals only its own existing controls.
 panel.dataset.workspaceMap='ready';window._merchantWorkspaceGroups=groupsMap;showMerchantWorkspaceTab('orders');
 $('merchantSupportSend').onclick=sendMerchantSupportMessage;$('merchantSupportRefresh').onclick=loadMerchantSupport;
 $('merchantBulkProductImagesSave').onclick=merchantBulkUploadImages;$('merchantBulkDeleteProducts').onclick=merchantBulkDeleteProducts;
}
function showMerchantWorkspaceTab(key){const panel=$('merchantPanel');if(!panel)return;const map=window._merchantWorkspaceGroups||{};Object.values(map).flat().filter(Boolean).forEach(el=>el.hidden=true);(map[key]||[]).filter(Boolean).forEach(el=>el.hidden=false);panel.querySelectorAll('[data-merchant-workspace-tab]').forEach(b=>b.classList.toggle('active',b.dataset.merchantWorkspaceTab===key));if(key==='support')loadMerchantSupport();}
let merchantSupportConversationId=null;
async function loadMerchantSupport(){if(!db||!user)return;const status=$('merchantSupportStatus'),host=$('merchantSupportMessages');const {data,error}=await db.from('w_support_conversations').select('id,subject,status').eq('customer_id',user.id).eq('status','open').ilike('subject','التاجر -%').order('updated_at',{ascending:false}).limit(1).maybeSingle();if(error){if(status)status.textContent='تعذر تحميل المحادثة: '+error.message;return}merchantSupportConversationId=data?.id||null;if(data&&$('merchantSupportSubject'))$('merchantSupportSubject').value=data.subject||'';if(!merchantSupportConversationId){if(host)host.innerHTML='<p class="hint">ابدأ المحادثة بإرسال أول رسالة.</p>';return}const {data:rows,error:readError}=await db.from('w_support_messages').select('id,sender_role,body,created_at').eq('conversation_id',merchantSupportConversationId).order('created_at');if(readError){if(status)status.textContent=readError.message;return}if(host)host.innerHTML=(rows||[]).map(m=>`<div class="support-message ${m.sender_role==='admin'?'support-admin':'support-customer'}"><b>${m.sender_role==='admin'?'إدارة إنجاز':'أنت'}</b><p>${esc(m.body)}</p><small>${new Date(m.created_at).toLocaleString('ar-EG')}</small></div>`).join('')||'<p class="hint">لا توجد رسائل بعد.</p>';}
async function sendMerchantSupportMessage(){if(!user)return toast('سجّل الدخول أولًا.');const body=$('merchantSupportInput')?.value.trim();if(!body)return toast('اكتب رسالتك أولًا.');try{if(!merchantSupportConversationId){const subject='التاجر - '+(merchantShop?.name||$('merchantSupportSubject')?.value.trim()||'استفسار تاجر');const {data,error}=await db.from('w_support_conversations').insert({customer_id:user.id,shop_id:merchantShop?.id||null,subject}).select('id').single();if(error)throw error;merchantSupportConversationId=data.id}const {error}=await db.from('w_support_messages').insert({conversation_id:merchantSupportConversationId,sender_id:user.id,sender_role:'customer',body});if(error)throw error;$('merchantSupportInput').value='';await loadMerchantSupport();toast('تم إرسال رسالتك للإدارة.')}catch(e){toast('تعذر إرسال الرسالة: '+(e.message||''))}}
async function merchantBulkUploadImages(){if(!merchantShop)return toast('المحل غير مربوط بالحساب.');const files=[...($('merchantBulkProductImages')?.files||[])];if(!files.length)return toast('اختار صور المنتجات أولًا.');const {data,error}=await db.from('w_products').select('id,name').eq('shop_id',merchantShop.id);if(error)return toast('تعذر تحميل المنتجات: '+error.message);const norm=v=>String(v||'').toLocaleLowerCase('ar').normalize('NFKC').replace(/\.[^.]+$/,'').replace(/[ _-]+/g,' ').trim();let ok=0,miss=[],bad=[];const btn=$('merchantBulkProductImagesSave');btn.disabled=true;$('merchantBulkProductImagesStatus').textContent='جارٍ رفع الصور وربطها…';try{for(const file of files){if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>5*1024*1024){bad.push(file.name);continue}const key=norm(file.name),product=(data||[]).find(x=>String(x.id)===key)||(data||[]).find(x=>norm(x.name)===key);if(!product){miss.push(file.name);continue}try{const image_url=await uploadProductImage(file);const {error:saveError}=await db.from('w_products').update({image_url}).eq('id',product.id).eq('shop_id',merchantShop.id);if(saveError)throw saveError;ok++}catch(e){bad.push(file.name+': '+e.message)}}$('merchantBulkProductImagesStatus').textContent=`تم تحديث ${ok} منتج. ${miss.length?'لم يطابق: '+miss.join('، ')+'. ':''}${bad.length?'تعذر رفع: '+bad.join('، '):''}`;if(ok){$('merchantBulkProductImages').value='';await loadMerchantPanel()}}finally{btn.disabled=false}}
async function merchantBulkDeleteProducts(){if(!merchantShop)return;const ids=[...document.querySelectorAll('#merchantProducts [data-select-product]:checked')].map(x=>x.value);if(!ids.length)return toast('حدد المنتجات المطلوب حذفها أولًا.');if(!confirm(`تأكيد حذف ${ids.length} منتج؟ لا يمكن التراجع عن الحذف.`))return;const {data,error}=await db.from('w_products').delete().eq('shop_id',merchantShop.id).in('id',ids).select('id');if(error)return toast('تعذر حذف المنتجات: '+error.message);toast(`تم حذف ${(data||[]).length} منتج.`);await loadMerchantPanel()}
async function loadMerchantPanel(){if(!user||profile?.role!=='merchant')return;
const {data:shop,error}=await db.from('w_shops').select('*').eq('owner_id',user.id).maybeSingle();
if(error){$('merchantShopTitle').textContent='تعذر تحميل بيانات المحل: '+error.message;
return}merchantShop=shop;
initMerchantWorkspace();
if(shop&&$('merchantShopSlug'))$('merchantShopSlug').value=shop.slug||'';
if(!shop){$('merchantShopTitle').textContent='حساب التاجر غير مربوط بمحل. تواصل مع إدارة إنجاز.';
$('merchantProducts').innerHTML='';
$('merchantOrders').innerHTML='';
return}$('merchantShopTitle').textContent=`${shop.name} · ${shop.category||'محل'} — إدارة منتجات وطلبات هذا المحل فقط`;
await ensureShopSections(shop.id);
await loadMerchantOffers();
await loadMerchantCustomProductRequests(shop.id);
 const [pr,or,sec]=await Promise.all([db.from('w_products').select('*').eq('shop_id',shop.id).order('created_at',{ascending:false}),db.from('w_orders').select('id,status,total,delivery_address,created_at,schedule_type,scheduled_for,estimated_preparation_minutes,estimated_preparation_ready_at,w_order_items(product_name,variant_name,quantity,line_total,customer_note,selected_options)').order('created_at',{ascending:false}).limit(80),db.from('w_shop_categories').select('*').eq('shop_id',shop.id).order('sort_order')]);
 if(pr.error){$('merchantProducts').textContent='تعذر تحميل المنتجات: '+pr.error.message;
return}const rows=pr.data||[];
if(!sec.error){shopCategories=shopCategories.filter(x=>x.shop_id!==shop.id).concat(sec.data||[])}renderSectionManager('merchantMenuSections',shop.id,true,rows);
renderBulkMoveControls('merchantBulkMove',shop.id);
$('merchantProductCategory').innerHTML=menuCategoryOptions('غير مصنف',shop.id);
// قسم مستقل لتصفية قائمة منتجات التاجر قبل التعديل، دون التأثير على قائمة الإضافة أو بيانات المنتجات.
let sectionFilter=$('merchantProductSectionFilter');
if(!sectionFilter){const wrap=document.createElement('div');wrap.className='merchant-product-section-filter';wrap.style.cssText='margin:10px 0;display:flex;gap:8px;align-items:center;flex-wrap:wrap';const label=document.createElement('label');label.textContent='عرض منتجات القسم:';label.style.fontWeight='700';sectionFilter=document.createElement('select');sectionFilter.id='merchantProductSectionFilter';sectionFilter.setAttribute('aria-label','تصفية المنتجات حسب القسم');sectionFilter.style.cssText='min-width:180px;max-width:100%;flex:1';wrap.append(label,sectionFilter);$('merchantProducts').parentNode.insertBefore(wrap,$('merchantProducts'));}
const sectionNames=[...new Set([...shopCategories.filter(x=>x.shop_id===shop.id).map(x=>x.name),...rows.map(x=>String(x.category||'غير مصنف'))])].filter(Boolean).sort((a,b)=>a.localeCompare(b,'ar'));
const previousSection=sectionFilter.value||'all';sectionFilter.innerHTML='<option value="all">كل الأقسام</option>'+sectionNames.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('');sectionFilter.value=sectionNames.includes(previousSection)?previousSection:'all';
$('merchantProducts').innerHTML=rows.map(x=>`<div class="admin-row enjaz-sortable-product" draggable="true" data-sort-product="${esc(x.id)}" data-product-list-item="${esc(x.id)}"><span class="product-drag-handle" title="اسحب لترتيب المنتج" aria-hidden="true">⠿</span><label class="checkline"><input type="checkbox" data-select-product value="${esc(x.id)}" data-shop-id="${esc(shop.id)}"> تحديد</label><div class="meta"><b>${esc(x.name)}</b><small>${esc(x.category||'غير مصنف')} · ${money(x.price)} · ${x.track_inventory?`المخزون: ${Number(x.stock_quantity||0)} · تنبيه عند ${Number(x.low_stock_threshold??5)}`:'مخزون غير محدود'} · التجهيز: ${Number(x.preparation_minutes||0)>0?`${Number(x.preparation_minutes)} دقيقة`:'غير محدد'} · ${x.is_available?'متاح للعملاء':'مخفي'}</small></div><select data-m-category="${esc(x.id)}">${menuCategoryOptions(x.category||'غير مصنف',shop.id)}</select><button class="secondary" data-m-edit="${esc(x.id)}">تعديل</button><button class="secondary" data-m-variants="${esc(x.id)}">الأحجام والأسعار</button><button class="secondary" data-m-options="${esc(x.id)}">الإضافات والاختيارات</button><button class="secondary" data-m-toggle="${esc(x.id)}" data-next="${!x.is_available}">${x.is_available?'إخفاء':'إظهار'}</button><button class="danger" data-m-delete="${esc(x.id)}">حذف</button></div>`).join('')||'<p class="muted">لم تضف منتجات بعد.</p>';
 ensureProductOrderPreviewButton($('merchantProducts'),shop.id,true);
 if(or.error){$('merchantOrders').textContent='تعذر تحميل الطلبات: '+or.error.message}else{const orders=or.data||[];
$('merchantOrders').innerHTML=orders.map(o=>{const items=(o.w_order_items||[]);
return `<article class="order" data-merchant-order-card="${esc(o.id)}"><b>طلب #${orderCode(o.id)} — ${money(o.total)}</b><p>${esc(o.delivery_address)}</p><small>${items.map(i=>`${esc(i.product_name)}${i.variant_name?` (${esc(i.variant_name)})`:''}${(i.selected_options||[]).length?` [${i.selected_options.map(o=>esc(o.option_name)+(Number(o.extra_price)>0?' + '+money(o.extra_price):'')).join('، ')}]`:''} × ${i.quantity}${i.customer_note?` — ملاحظة: ${esc(i.customer_note)}`:''}`).join('، ')}</small>${o.schedule_type==='scheduled'&&o.scheduled_for?`<p class="hint">موعد الطلب المجدول: ${new Date(o.scheduled_for).toLocaleString('ar-EG',{timeZone:'Africa/Cairo'})}</p>`:''}${o.estimated_preparation_minutes!=null?`<p class="hint">تقدير تجهيز كل المتاجر: ${Number(o.estimated_preparation_minutes)} دقيقة تقريبًا</p>`:`<p class="hint">مدة التجهيز غير محددة لبعض المنتجات</p>`}<div class="order-meta">${new Date(o.created_at).toLocaleString('ar-EG')} · ${statusAr(o.status)}</div>${o.status==='cancelled'?'<small class="hint">هذا الطلب ملغي.</small>':['pending','accepted'].includes(o.status)?`<div class="two">${o.status==='pending'?`<button type="button" class="primary" data-m-accept="${esc(o.id)}">قبول الطلب</button>`:''}<button type="button" class="danger" data-m-reject="${esc(o.id)}">رفض الطلب</button></div>`:''}</article>`}).join('')||'<p class="muted">لا توجد طلبات لهذا المحل حتى الآن.</p>'}
 if($('merchantProductSearch'))$('merchantProductSearch').oninput=()=>applyProductListFilters('merchantProducts','merchantProductSearch','merchantProductFilter',rows);
bindProductDragOrdering($('merchantProducts'),shop.id,true);
if($('merchantProductFilter'))$('merchantProductFilter').onchange=()=>applyProductListFilters('merchantProducts','merchantProductSearch','merchantProductFilter',rows);
if($('merchantProductSectionFilter'))$('merchantProductSectionFilter').onchange=()=>applyProductListFilters('merchantProducts','merchantProductSearch','merchantProductFilter',rows);
applyProductListFilters('merchantProducts','merchantProductSearch','merchantProductFilter',rows);
document.querySelectorAll('[data-m-category]').forEach(b=>b.onchange=()=>merchantMoveProduct(b.dataset.mCategory,b.value));
document.querySelectorAll('[data-m-edit]').forEach(b=>b.onclick=()=>merchantEditProduct(b.dataset.mEdit));
document.querySelectorAll('[data-m-toggle]').forEach(b=>b.onclick=()=>merchantToggleProduct(b.dataset.mToggle,b.dataset.next==='true'));
document.querySelectorAll('[data-m-delete]').forEach(b=>b.onclick=()=>merchantDeleteProduct(b.dataset.mDelete));
document.querySelectorAll('[data-m-variants]').forEach(b=>b.onclick=()=>manageProductVariants(b.dataset.mVariants,true));
document.querySelectorAll('[data-m-options]').forEach(b=>b.onclick=()=>manageProductOptions(b.dataset.mOptions,true));
document.querySelectorAll('[data-m-accept]').forEach(b=>b.onclick=()=>{b.disabled=true;merchantSetOrderStatus(b.dataset.mAccept,'accepted').finally(()=>b.disabled=false)});
document.querySelectorAll('[data-m-reject]').forEach(b=>b.onclick=()=>merchantRejectOrder(b.dataset.mReject,b));
if($('merchantScanMenu'))$('merchantScanMenu').onclick=scanMerchantMenu;if($('merchantSaveMenu'))$('merchantSaveMenu').onclick=saveMerchantMenuDraft;
}
let merchantMenuDraft=[];
function renderMerchantMenuDraft(){const host=$('merchantMenuRows');if(!host)return;host.innerHTML=merchantMenuDraft.map((r,i)=>`<article class="menu-row ${menuRowNeedsReview(r)?'menu-row-review':''}" data-merchant-menu-row="${i}"><label>اسم المنتج<input data-mm-name="${i}" value="${esc(r.name)}"></label><label>الوصف<textarea data-mm-description="${i}" rows="2" maxlength="500">${esc(r.description||'')}</textarea></label><label>السعر الأساسي<input data-mm-price="${i}" type="number" min="0.01" step="0.01" value="${esc(r.price)}"></label><label>القسم<select data-mm-category="${i}">${menuCategoryOptions(r.category||'غير مصنف',merchantShop?.id)}</select></label><div class="menu-size-review"><b>الأحجام والأسعار</b>${(r.sizes||[]).map((v,j)=>`<div class="menu-size-review-row"><input data-mm-size-name="${i}" data-size-index="${j}" value="${esc(v.name)}" placeholder="اسم الحجم"><input data-mm-size-price="${i}" data-size-index="${j}" type="number" min="0.01" step="0.01" value="${esc(v.price)}" placeholder="السعر"><button type="button" class="danger" data-mm-size-remove="${i}" data-size-index="${j}">حذف</button></div>`).join('')}<button type="button" class="secondary" data-mm-size-add="${i}">＋ إضافة حجم</button></div><small class="hint">${menuRowNeedsReview(r)?'يحتاج مراجعة':'جاهز للحفظ'}</small><button type="button" class="danger" data-mm-remove="${i}">حذف المنتج من القائمة</button></article>`).join('')||'<p class="hint">لم يتم استخراج منتجات.</p>';host.querySelectorAll('[data-mm-name]').forEach(x=>x.oninput=()=>merchantMenuDraft[+x.dataset.mmName].name=x.value);host.querySelectorAll('[data-mm-description]').forEach(x=>x.oninput=()=>merchantMenuDraft[+x.dataset.mmDescription].description=x.value);host.querySelectorAll('[data-mm-price]').forEach(x=>x.oninput=()=>merchantMenuDraft[+x.dataset.mmPrice].price=x.value);host.querySelectorAll('[data-mm-category]').forEach(x=>x.onchange=()=>merchantMenuDraft[+x.dataset.mmCategory].category=x.value);host.querySelectorAll('[data-mm-size-name]').forEach(x=>x.oninput=()=>merchantMenuDraft[+x.dataset.mmSizeName].sizes[+x.dataset.sizeIndex].name=x.value);host.querySelectorAll('[data-mm-size-price]').forEach(x=>x.oninput=()=>merchantMenuDraft[+x.dataset.mmSizePrice].sizes[+x.dataset.sizeIndex].price=x.value);host.querySelectorAll('[data-mm-size-add]').forEach(x=>x.onclick=()=>{merchantMenuDraft[+x.dataset.mmSizeAdd].sizes.push({name:'',price:''});renderMerchantMenuDraft()});host.querySelectorAll('[data-mm-size-remove]').forEach(x=>x.onclick=()=>{merchantMenuDraft[+x.dataset.mmSizeRemove].sizes.splice(+x.dataset.sizeIndex,1);renderMerchantMenuDraft()});host.querySelectorAll('[data-mm-remove]').forEach(x=>x.onclick=()=>{merchantMenuDraft.splice(+x.dataset.mmRemove,1);renderMerchantMenuDraft()});$('merchantMenuReview').hidden=false}
async function scanMerchantMenu(){if(profile?.role!=='merchant'||!merchantShop||String(merchantShop.owner_id)!==String(user?.id))return toast('قراءة المنيو متاحة لصاحب المحل المرتبط بالحساب فقط.');const files=[...($('merchantMenuImages')?.files||[])];if(!files.length)return toast('اختار صور المنيو الأول.');if(files.length>10)return toast('ارفع حتى 10 صور في المرة الواحدة.');const button=$('merchantScanMenu');button.disabled=true;merchantMenuDraft=[];$('merchantMenuReadStatus').textContent='جاري قراءة منيو محلك…';try{for(let i=0;i<files.length;i++){const prepared=await prepareMenuImage(files[i]),imageBase64=await fileToBase64(prepared.file);const {data,error}=await db.functions.invoke('parse-menu',{body:{imageBase64,mimeType:'image/jpeg',shopId:merchantShop.id,activityCategory:merchantShop.category||''}});if(error)throw new Error(error.message||'تعذرت قراءة المنيو');if(!Array.isArray(data?.items))throw new Error(data?.error||'لم يتم استخراج المنتجات.');merchantMenuDraft.push(...data.items.map(x=>{const sizes=(Array.isArray(x.sizes)?x.sizes:[]).map(v=>({name:String(v.name||''),price:v.price==null?'':String(v.price)}));const price=x.price??sizes[0]?.price??'';return {name:String(x.name||''),description:String(x.description||''),price:price==null?'':String(price),sizes,category:String(x.category||'غير مصنف'),needsReview:!!x.needsReview||!String(x.name||'').trim()||(!(Number(price)>0)&&!sizes.length)}}))}$('merchantMenuReadStatus').textContent=`تم استخراج ${merchantMenuDraft.length} منتج. راجع الأسماء والأوصاف والأحجام والأسعار قبل الحفظ.`;renderMerchantMenuDraft()}catch(e){$('merchantMenuReadStatus').textContent='تعذرت قراءة المنيو: '+(e.message||'خطأ غير معروف');toast('تعذر قراءة منيو المحل.')}finally{button.disabled=false}}
async function saveMerchantMenuDraft(){if(profile?.role!=='merchant'||!merchantShop||String(merchantShop.owner_id)!==String(user?.id))return toast('غير مصرح بحفظ منيو محل آخر.');if(!merchantMenuDraft.length)return toast('اقرأ صور المنيو أولًا.');const rows=merchantMenuDraft.map(x=>{const rawSizes=(x.sizes||[]).map(v=>({name:String(v.name||'').trim(),price:Number(v.price)}));const sizes=rawSizes.filter(v=>v.name);return {...x,sizes,rawSizes,price:sizes.length?sizes[0].price:Number(x.price)}});if(rows.some(x=>!x.name.trim()||!Number.isFinite(x.price)||x.price<=0||x.rawSizes.some(v=>!v.name||!Number.isFinite(v.price)||v.price<=0)))return toast('راجع اسم كل منتج وسعره، وتأكد من صحة أسعار الأحجام.');if(rows.some(menuRowNeedsReview))return toast('راجع المنتجات التي عليها تنبيه قبل الحفظ.');const button=$('merchantSaveMenu');button.disabled=true;let saved=0,variantsSaved=0,errors=[];try{for(const row of rows){const {sizes,...rest}=row;const {data,error}=await db.from('w_products').insert({shop_id:merchantShop.id,name:row.name.trim(),description:String(row.description||'').trim(),price:row.price,category:row.category||'غير مصنف',is_available:true}).select('id').single();if(error){errors.push(`${row.name}: ${error.message}`);continue}saved++;if(sizes.length){const {error:variantError}=await db.from('w_product_variants').insert(sizes.map((v,i)=>({product_id:data.id,name:v.name,price:v.price,is_available:true,sort_order:i})));if(variantError)errors.push(`${row.name} — الأحجام: ${variantError.message}`);else variantsSaved+=sizes.length}}}finally{button.disabled=false}if(errors.length){$('merchantMenuReadStatus').textContent=`تم حفظ ${saved} منتج و${variantsSaved} حجم. توجد أخطاء: ${errors.join(' | ')}`;toast('تم حفظ جزء من المنيو؛ راجع تفاصيل الأخطاء.')}else{merchantMenuDraft=[];$('merchantMenuReview').hidden=true;$('merchantMenuImages').value='';$('merchantMenuReadStatus').textContent=`تم حفظ ${saved} منتج و${variantsSaved} حجم بنجاح.`;toast('تم حفظ منيو محلك.')}await loadMerchantPanel()}

async function saveMerchantShopSlug(){if(!merchantShop||profile?.role!=='merchant')return toast('المحل غير مربوط بالحساب.');
const slug=normalizeShopSlug($('merchantShopSlug').value);
if(!slug)return toast('الرابط لازم يكون حروف إنجليزية صغيرة وأرقام وشرطات فقط.');
const {error}=await db.from('w_shops').update({slug}).eq('id',merchantShop.id).eq('owner_id',user.id);
if(error)return toast(error.message.includes('w_shops_slug_lower_uidx')?'الرابط مستخدم بالفعل. اختار رابطًا مختلفًا.':'تعذر حفظ الرابط: '+error.message);
merchantShop.slug=slug;
toast('تم حفظ رابط متجرك: '+buildShopShareUrl(merchantShop));
}
async function merchantAddProduct(){if(!merchantShop)return toast('المحل غير مربوط بالحساب.');
const name=$('merchantProductName').value.trim(),raw=$('merchantProductPrice').value,price=Number(raw),preparation_minutes=Math.floor(Number($('merchantProductPrepMinutes')?.value||0)),category=$('merchantProductCategory')?.value||'غير مصنف',track_inventory=$('merchantProductTrackStock').checked,stock_quantity=Math.floor(Number($('merchantProductStock').value||0)),low_stock_threshold=Math.floor(Number($('merchantProductLowStockThreshold')?.value||5));
if(!name||raw===''||!Number.isFinite(price)||price<=0||!Number.isInteger(preparation_minutes)||preparation_minutes<0||preparation_minutes>240||!Number.isInteger(stock_quantity)||stock_quantity<0||!Number.isInteger(low_stock_threshold)||low_stock_threshold<0)return toast('اكتب اسم المنتج وسعرًا وكمية صحيحة.');
try{const image_url=await uploadProductImage($('merchantProductImage').files[0]);
const {error}=await db.from('w_products').insert({shop_id:merchantShop.id,name,price,category,preparation_minutes,description:$('merchantProductDesc').value.trim(),image_url,is_available:!track_inventory||stock_quantity>0,track_inventory,stock_quantity,low_stock_threshold});
if(error)throw error;
$('merchantProductName').value=$('merchantProductPrice').value=$('merchantProductDesc').value='';
if($('merchantProductPrepMinutes'))$('merchantProductPrepMinutes').value='0';
$('merchantProductImage').value='';
$('merchantProductTrackStock').checked=false;
$('merchantProductStock').value='0';
if($('merchantProductLowStockThreshold'))$('merchantProductLowStockThreshold').value='5';
toast('تمت إضافة المنتج');
await loadMerchantPanel()}catch(e){toast('تعذر إضافة المنتج: '+(e.message||''))}}
async function merchantMoveProduct(id,category){const {error}=await db.from('w_products').update({category}).eq('id',id).eq('shop_id',merchantShop.id);
toast(error?'تعذر نقل الصنف: '+error.message:'تم نقل الصنف للقسم الجديد');
if(!error)await loadMerchantPanel()}
async function merchantEditProduct(id){return openProductEditor(id,true)}
async function merchantToggleProduct(id,available){const {error}=await db.from('w_products').update({is_available:available}).eq('id',id).eq('shop_id',merchantShop.id);
toast(error?error.message:'تم تحديث حالة المنتج');
if(!error)await loadMerchantPanel()}
async function merchantDeleteProduct(id){if(!confirm('حذف المنتج نهائيًا؟'))return;
const {error}=await db.from('w_products').delete().eq('id',id).eq('shop_id',merchantShop.id);
toast(error?error.message:'تم حذف المنتج');
if(!error)await loadMerchantPanel()}
async function merchantRejectOrder(id,button){const reason=prompt('سبب رفض الطلب؟ (مثلاً: الصنف خلصان)');
if(reason===null)return;
if(!reason.trim())return toast('اكتب سبب الرفض.');
button.disabled=true;
const {data,error}=await db.rpc('w_merchant_cancel_order',{p_order_id:id,p_reason:reason.trim()});
button.disabled=false;
if(error)return toast(error.message);
toast(data==='cancelled'?'تم إلغاء الطلب وإبلاغ الإدارة.':'طلب الرفض وصل للإدارة وهي هتقرر.');
await loadMerchantPanel()}
async function cancelMyOrder(id,button){if(!confirm('تأكيد إلغاء الطلب؟ لو دفعت من المحفظة أو بتحويل مؤكد، المبلغ هيرجع لمحفظتك.'))return;
button.disabled=true;
const {error}=await db.rpc('w_cancel_my_order',{p_order_id:id});
button.disabled=false;
if(error)return toast(error.message);
toast('تم إلغاء الطلب');
await loadMyOrders();
loadWalletInfo()}
async function merchantSetOrderStatus(id,status){const {error}=await db.rpc('w_merchant_update_order_status',{p_order_id:id,p_status:status});
toast(error?error.message:'تم تحديث حالة الطلب');
if(!error)await loadMerchantPanel()}
async function loadOrderArchiveSettings(){
 if(!db||profile?.role!=='admin')return;
 const {data,error}=await db.rpc('w_admin_get_order_archive_settings');
 if(error){console.warn('Order archive settings:',error.message);return}
 const row=Array.isArray(data)?data[0]:data;
 window._orderArchiveDays=Number(row?.retention_days||30);
 if($('orderArchiveDays'))$('orderArchiveDays').value=window._orderArchiveDays;
}
async function saveOrderArchiveSettings(){
 const days=Number($('orderArchiveDays')?.value);
 if(!Number.isInteger(days)||days<1||days>3650)return toast('حدد مدة من يوم إلى 3650 يومًا.');
 const {error}=await db.rpc('w_admin_set_order_archive_days',{p_days:days});
 if(error)return toast('تعذر حفظ مدة الأرشفة: '+error.message);
 window._orderArchiveDays=days;toast('تم حفظ مدة اعتبار الطلب قديمًا.');renderAdminOrders();
}
function orderArchiveEligible(o){
 const days=Number(window._orderArchiveDays||30),closedAt=o.closed_at||o.created_at;
 const settled=o.status==='cancelled'||['paid','confirmed','completed','settled'].includes(String(o.payment_status||'').toLowerCase());
 return !o.archived_at&&['delivered','cancelled'].includes(o.status)&&settled&&closedAt&&Date.now()-new Date(closedAt).getTime()>=days*86400000;
}
async function archiveAdminOrders(ids){
 const unique=[...new Set((ids||[]).filter(Boolean))];if(!unique.length)return toast('حدد طلبًا واحدًا على الأقل.');
 if(!confirm(`تأكيد أرشفة ${unique.length} طلب؟ ستظل بيانات الطلب والحسابات محفوظة ويمكن استرجاعه.`))return;
 const {data,error}=await db.rpc('w_admin_archive_orders',{p_order_ids:unique});
 if(error)return toast('تعذر أرشفة الطلبات: '+error.message);
 toast(`تمت أرشفة ${Number(data)||unique.length} طلب.`);await loadAdmin();
}
async function archiveSelectedAdminOrders(){const ids=[...document.querySelectorAll('[data-order-select]:checked')].map(x=>x.value);return archiveAdminOrders(ids)}
async function restoreAdminOrder(id){
 if(!confirm('استرجاع الطلب إلى قائمة الطلبات الحالية؟'))return;
 const {data,error}=await db.rpc('w_admin_restore_orders',{p_order_ids:[id]});
 if(error)return toast('تعذر استرجاع الطلب: '+error.message);
 toast(`تم استرجاع ${Number(data)||1} طلب.`);await loadAdmin();
}
async function deleteArchivedAdminOrder(id){
 const order=(window._adminOrders||[]).find(x=>String(x.id)===String(id));
 if(!order?.archived_at)return toast('الحذف متاح للطلبات المؤرشفة فقط.');
 if(!['delivered','cancelled'].includes(order.status))return toast('لا يمكن حذف طلب غير مكتمل أو غير ملغى.');
 if(!confirm(`حذف الطلب #${orderCode(order.id)} نهائيًا؟ لا يمكن التراجع عن الحذف.`))return;
 const {data,error}=await db.rpc('w_admin_delete_archived_order',{p_order_id:order.id});
 if(error)return toast('تعذر حذف الطلب: '+error.message);
 if(data!==true)return toast('لم يتم حذف الطلب؛ راجع حالة الطلب.');
 toast('تم حذف الطلب نهائيًا مع الاحتفاظ بالسجلات المالية المرتبطة.');await loadAdmin();
}
function renderAdminOrders(){loadManualPaymentReviews();
const filter=$('orderFilter')?.value||'all';
const all=window._adminOrders||[];
const rows=all.filter(x=>filter==='archived'?!!x.archived_at:!x.archived_at&&(filter==='all'||x.status===filter));
const oldCount=all.filter(orderArchiveEligible).length;
if($('orderArchiveHint'))$('orderArchiveHint').textContent=`المدة الحالية: ${window._orderArchiveDays||30} يومًا · طلبات مستوفية لشروط الأرشفة: ${oldCount} · الطلبات المؤرشفة: ${all.filter(x=>x.archived_at).length}`;
$('adminOrders').innerHTML=rows.map(o=>{const archived=!!o.archived_at,eligible=orderArchiveEligible(o);return `<article class="order" data-admin-order-card="${esc(o.id)}"><b>طلب #${orderCode(o.id)} — ${money(o.total)}</b><p>${esc(o.delivery_address)}</p><small>${(o.w_order_items||[]).map(i=>`${esc(i.product_name)}${i.variant_name?` (${esc(i.variant_name)})`:''}${(i.selected_options||[]).length?` [${i.selected_options.map(o=>esc(o.option_name)+(Number(o.extra_price)>0?' + '+money(o.extra_price):'')).join('، ')}]`:''} × ${i.quantity} (${money(i.line_total)})${i.customer_note?` — ملاحظة العميل: ${esc(i.customer_note)}`:''}`).join('، ')}</small>${o.schedule_type==='scheduled'&&o.scheduled_for?`<p class="hint">موعد مجدول: ${new Date(o.scheduled_for).toLocaleString('ar-EG',{timeZone:'Africa/Cairo'})}</p>`:''}${o.estimated_preparation_minutes!=null?`<p class="hint">تقدير تجهيز كل المتاجر: ${Number(o.estimated_preparation_minutes)} دقيقة تقريبًا${o.estimated_preparation_ready_at?` — الاكتمال المتوقع ${new Date(o.estimated_preparation_ready_at).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit',timeZone:'Africa/Cairo'})}`:''}</p>`:`<p class="hint">مدة التجهيز غير محددة لبعض المنتجات</p>`}${!archived&&eligible?`<label class="checkline"><input type="checkbox" data-order-select value="${esc(o.id)}"> تحديد للأرشفة الجماعية</label>`:''}<div class="order-meta">${new Date(o.created_at).toLocaleString('ar-EG')} · ${statusAr(o.status)} · الدفع: ${paymentMethodLabel(o.payment_method)}${['instapay','vodafone_cash','orange_cash','etisalat_cash','we_pay'].includes(o.payment_method)?' — '+(o.payment_status==='paid'?'تم التأكيد':o.payment_status==='failed'?'مرفوض':'بانتظار المراجعة'):''}${archived?' · مؤرشف':''}</div>${archived?`<button type="button" class="secondary" data-order-restore="${esc(o.id)}">استرجاع الطلب</button><button type="button" class="danger" data-order-delete-archived="${esc(o.id)}">حذف نهائي</button>`:`<button type="button" class="secondary" data-order-history="${esc(o.id)}">سجل حركة الطلب</button><button type="button" class="secondary" data-admin-whatsapp="${esc(o.id)}">فتح واتساب الإدارة برسالة الطلب</button><div class="order-history" id="orderHistory_${esc(o.id)}" hidden></div>${eligible?`<button type="button" class="danger" data-order-archive="${esc(o.id)}">أرشفة الطلب</button>`:''}<select data-order-status="${esc(o.id)}"${o.status==='cancelled'?' disabled':''}>${Object.entries(STATUS).map(([v,t])=>`<option value="${v}" ${o.status===v?'selected':''}>${t}</option>`).join('')}</select><div class="two"><select data-assign-courier="${esc(o.id)}"><option value="">${o.assigned_courier_id?'تغيير المندوب':'اختيار مندوب'}</option>${(window._couriers||[]).map(c=>`<option value="${esc(c.id)}" ${o.assigned_courier_id===c.id?'selected':''}>${esc(c.full_name||c.phone||c.id.slice(0,8))}</option>`).join('')}</select><button class="secondary" data-assign-manual="${esc(o.id)}">تعيين وإرسال واتساب</button><button class="secondary" data-assign-nearest="${esc(o.id)}">أقرب مندوب وإرسال واتساب</button>${o.assigned_courier_id?`<button type="button" class="secondary" data-courier-whatsapp="${esc(o.id)}" data-courier-id="${esc(o.assigned_courier_id)}">إعادة إرسال تفاصيل الطلب واتساب</button>`:''}</div>`}</article>`}).join('')||'<p class="muted">لا توجد طلبات في هذا التصنيف.</p>';
document.querySelectorAll('[data-order-history]').forEach(b=>b.onclick=async()=>{const box=$('orderHistory_'+b.dataset.orderHistory);if(!box)return;box.hidden=!box.hidden;if(box.dataset.loaded==='1')return;const {data,error}=await db.from('w_order_status_events').select('new_status,actor_role,created_at').eq('order_id',b.dataset.orderHistory).order('created_at',{ascending:true});box.innerHTML=error?`<p class="hint">تعذر تحميل السجل: ${esc(error.message)}</p>`:(data||[]).map(e=>`<p><b>${esc(statusAr(e.new_status))}</b> · ${esc(e.actor_role||'النظام')} · ${new Date(e.created_at).toLocaleString('ar-EG')}</p>`).join('')||'<p class="hint">لا توجد أحداث مسجلة.</p>';box.dataset.loaded='1'});
document.querySelectorAll('[data-admin-whatsapp]').forEach(b=>b.onclick=()=>{const popup=window.open('about:blank','_blank');openAdminWhatsAppForOrder(b.dataset.adminWhatsapp,popup)});
document.querySelectorAll('[data-order-status]').forEach(s=>s.onchange=()=>setStatus(s.dataset.orderStatus,s.value));
document.querySelectorAll('[data-assign-manual]').forEach(b=>b.onclick=()=>assignCourierManual(b.dataset.assignManual));
document.querySelectorAll('[data-assign-nearest]').forEach(b=>b.onclick=()=>assignCourierNearest(b.dataset.assignNearest));
document.querySelectorAll('[data-courier-whatsapp]').forEach(b=>b.onclick=()=>{const popup=window.open('about:blank','_blank');openCourierWhatsAppForOrder(b.dataset.courierWhatsapp,b.dataset.courierId,popup)});
document.querySelectorAll('[data-order-archive]').forEach(b=>b.onclick=()=>archiveAdminOrders([b.dataset.orderArchive]));
if($('archiveSelectedOrders'))$('archiveSelectedOrders').onclick=archiveSelectedAdminOrders;
document.querySelectorAll('[data-order-restore]').forEach(b=>b.onclick=()=>restoreAdminOrder(b.dataset.orderRestore));
document.querySelectorAll('[data-order-delete-archived]').forEach(b=>b.onclick=()=>deleteArchivedAdminOrder(b.dataset.orderDeleteArchived));
}

async function toggleProduct(id,available){const {error}=await db.from('w_products').update({is_available:available}).eq('id',id);
toast(error?error.message:'تم تحديث المنتج');
if(!error){await refresh();
await loadAdmin()}}
async function toggleShop(id,active){const {error}=await db.from('w_shops').update({is_active:active}).eq('id',id);
toast(error?error.message:'تم تحديث حالة المحل');
if(!error){await refresh();
await loadAdmin()}}
async function setStatus(id,status){if(!Object.prototype.hasOwnProperty.call(STATUS,status))return;
const order=(window._adminOrders||[]).find(o=>o.id===id);
if(!order)return toast('الطلب غير موجود في القائمة؛ حدّث الطلبات وحاول مرة أخرى.');
const previous=order.status;
if(previous===status)return;
if(!confirm(`تأكيد تغيير حالة الطلب من «${statusAr(previous)}» إلى «${statusAr(status)}»؟${status==='cancelled'?'\nالإلغاء نهائي، والمبلغ المدفوع من المحفظة أو بتحويل مؤكد هيرجع لمحفظة العميل.':''}`)){const control=document.querySelector(`[data-order-status=\"${CSS.escape(id)}\"]`);
if(control)control.value=previous;
return}const control=document.querySelector(`[data-order-status=\"${CSS.escape(id)}\"]`);
if(control)control.disabled=true;
const {error}=await db.from('w_orders').update({status}).eq('id',id);
if(control)control.disabled=false;
if(error){if(control)control.value=previous;
toast('تعذر تحديث حالة الطلب: '+error.message);
return}toast('تم تحديث حالة الطلب إلى: '+statusAr(status));
await Promise.all([loadAdmin(),loadMyOrders()])}
const directoryAreas={
 'المحلة الكبرى، الغربية، مصر':{radius:4200},
 'محلة الزياد، الغربية، مصر':{radius:2200},
 'مجول، سمنود، الغربية، مصر':{radius:2200},
 'سمنود، الغربية، مصر':{radius:3500}
};
let directoryCandidates=[];
function directoryCategory(tags={}){
 const amenity=String(tags.amenity||'').toLowerCase(),shop=String(tags.shop||'').toLowerCase();
 if(['restaurant','fast_food','food_court'].includes(amenity))return 'مطاعم';
 if(amenity==='cafe'||amenity==='ice_cream')return 'كافيهات';
 if(amenity==='pharmacy'||shop==='chemist')return 'صيدليات';
 if(['supermarket','convenience','grocery','greengrocer'].includes(shop))return 'سوبر ماركت';
 if(['bakery','confectionery','pastry'].includes(shop))return 'حلويات';
 return null;
}
function directoryMatchesType(category,type){return type==='all'||(type==='food'&&['مطاعم','كافيهات'].includes(category))||(type==='grocery'&&category==='سوبر ماركت')||(type==='sweets'&&category==='حلويات')||(type==='pharmacy'&&category==='صيدليات')}
function directoryAddress(tags,area){return [tags['addr:housenumber'],tags['addr:street'],tags['addr:suburb'],tags['addr:city']].filter(Boolean).join('، ')||area.replace(/، مصر$/,'')}
async function directoryFetch(url,options={}){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
 try{return await fetch(url,{...options,signal:controller.signal,headers:{'Accept':'application/json',...(options.headers||{})}})}finally{clearTimeout(timer)}
}
async function searchDirectoryShops(){
 if(profile?.role!=='admin')return toast('الميزة متاحة للإدارة فقط.');
 const area=$('directoryArea')?.value||Object.keys(directoryAreas)[0],type=$('directoryType')?.value||'all',host=$('directoryResults'),status=$('directoryStatus'),button=$('directorySearch');
 if(!host||!status||!button)return;
 button.disabled=true;host.innerHTML='';status.textContent='جاري تحديد المنطقة والبحث عن المحلات…';directoryCandidates=[];
 try{
  const geoUrl='https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=eg&accept-language=ar&q='+encodeURIComponent(area);
  const geoResponse=await directoryFetch(geoUrl);
  if(!geoResponse.ok)throw new Error('تعذر الوصول لخدمة تحديد المنطقة. حاول مرة أخرى بعد قليل.');
  const geoRows=await geoResponse.json(),geo=geoRows?.[0];
  if(!geo)throw new Error('لم نعثر على موقع واضح للمنطقة. جرّب اختيار منطقة أخرى.');
  const lat=Number(geo.lat),lon=Number(geo.lon),radius=directoryAreas[area]?.radius||3000;
  const selector=type==='food'?'["amenity"~"restaurant|fast_food|food_court|cafe|ice_cream"]':type==='grocery'?'["shop"~"supermarket|convenience|grocery|greengrocer"]':type==='sweets'?'["shop"~"bakery|confectionery|pastry"]':type==='pharmacy'?'["amenity"="pharmacy"]':'["shop"~"supermarket|convenience|grocery|greengrocer|bakery|confectionery|pastry|chemist"]';
  const amenitySelector=type==='all'||type==='food'?'["amenity"~"restaurant|fast_food|food_court|cafe|ice_cream"]':type==='pharmacy'?'["amenity"="pharmacy"]':'';
  const blocks=[`node(around:${radius},${lat},${lon})${selector};`,`way(around:${radius},${lat},${lon})${selector};`,`relation(around:${radius},${lat},${lon})${selector};`];
  if(amenitySelector)blocks.push(`node(around:${radius},${lat},${lon})${amenitySelector};`,`way(around:${radius},${lat},${lon})${amenitySelector};`,`relation(around:${radius},${lat},${lon})${amenitySelector};`);
  const query=`[out:json][timeout:25];(${blocks.join('')});out center tags;`;
  const endpoints=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
  let overpassResponse=null,lastError=null;
  for(const endpoint of endpoints){try{overpassResponse=await directoryFetch(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:'data='+encodeURIComponent(query)});if(overpassResponse.ok)break;lastError=new Error('خدمة بيانات الخريطة مشغولة.')}catch(e){lastError=e}}
  if(!overpassResponse?.ok)throw lastError||new Error('تعذر تحميل بيانات المحلات من الخريطة.');
  const payload=await overpassResponse.json(),seen=new Set();
  directoryCandidates=(payload.elements||[]).map(el=>{
   const tags=el.tags||{},name=String(tags.name||tags['name:ar']||'').trim(),category=directoryCategory(tags);
   const point=el.type==='node'?{lat:el.lat,lon:el.lon}:el.center||{};
   if(!name||!category||!directoryMatchesType(category,type)||!Number.isFinite(Number(point.lat))||!Number.isFinite(Number(point.lon)))return null;
   const address=directoryAddress(tags,area),key=(name+'|'+address).toLocaleLowerCase('ar');if(seen.has(key))return null;seen.add(key);
   return {name,category,address,phone:tags.phone||tags['contact:phone']||'',website:tags.website||tags['contact:website']||'',lat:Number(point.lat),lon:Number(point.lon),osm_type:el.type,osm_id:el.id};
  }).filter(Boolean).sort((a,b)=>a.category.localeCompare(b.category,'ar')||a.name.localeCompare(b.name,'ar'));
  renderDirectoryResults();
  status.textContent=directoryCandidates.length?`لقينا ${directoryCandidates.length} مكانًا في ${area.replace(/، مصر$/,'')} — راجع البيانات قبل الإضافة. بيانات الخريطة قد تكون ناقصة أو قديمة.`:'ملقيناش أماكن مسجلة من النوع ده في نطاق البحث. جرّب نوعًا آخر أو منطقة قريبة.';
 }catch(error){status.textContent=error.name==='AbortError'?'البحث استغرق وقتًا أطول من اللازم. حاول مرة أخرى.':(error.message||'تعذر البحث حاليًا.');host.innerHTML=''}
 finally{button.disabled=false}
}
function renderDirectoryResults(){
 const host=$('directoryResults');if(!host)return;
 host.innerHTML=directoryCandidates.map((x,i)=>`<article class="directory-result"><div class="directory-result-main"><b>${esc(x.name)} <span class="directory-result-tag">${esc(x.category)}</span></b><small>${esc(x.address)}${x.phone?' · '+esc(x.phone):''}</small></div><button type="button" class="secondary" data-directory-add="${i}">＋ إضافة للمحلات</button></article>`).join('')||'<p class="hint">لا توجد نتائج.</p>';
 host.querySelectorAll('[data-directory-add]').forEach(button=>button.onclick=()=>addDiscoveredShop(Number(button.dataset.directoryAdd),button));
}
async function addDiscoveredShop(index,button){
 const candidate=directoryCandidates[index];if(!candidate||!db)return;
 if(profile?.role!=='admin')return toast('غير مصرح بإضافة المحلات.');
 button.disabled=true;
 try{
  const {data:matches,error:lookupError}=await db.from('w_shops').select('id,name,address,slug').ilike('name',candidate.name).limit(20);
  if(lookupError)throw lookupError;
  const normalizeAddress=v=>String(v||'').replace(/[،,\s]+/g,' ').trim().toLocaleLowerCase('ar');
  if((matches||[]).some(x=>normalizeAddress(x.address)===normalizeAddress(candidate.address))){button.textContent='موجود بالفعل';button.disabled=true;return}
  let slug=generatedShopSlug(candidate.name),slugExists=(matches||[]).some(x=>x.slug===slug);
  if(slugExists)slug=slug+'-'+String(candidate.osm_id).slice(-6);
  const description='بيانات أولية مستوردة من OpenStreetMap. راجع بيانات المحل وتواصل مع صاحبه قبل تفعيله.';
  const {data:created,error}=await db.from('w_shops').insert({name:candidate.name,slug,category:candidate.category,description,phone:candidate.phone||null,address:candidate.address||null,image_url:null,is_active:false}).select('id').single();
  if(error)throw error;
  if(created?.id){const {error:sectionError}=await db.from('w_shop_categories').insert({shop_id:created.id,name:'غير مصنف',sort_order:0});if(sectionError)console.warn('Default category was not created:',sectionError.message)}
  button.textContent='تمت الإضافة — بانتظار المراجعة';button.disabled=true;
  toast('تمت إضافة المحل موقوفًا. راجع بياناته ثم فعّله من قائمة المحلات.');
  await loadAdmin();
 }catch(error){button.disabled=false;toast('تعذرت إضافة المحل: '+(error.message||'خطأ غير معروف'))}
}
async function saveShopImages(){const shopId=$('shopImagesTarget')?.value;if(!shopId)return toast('اختار المطعم الأول.');const logoFile=$('editShopLogoFile')?.files?.[0],coverFile=$('editShopCoverFile')?.files?.[0];if(!logoFile&&!coverFile)return toast('اختار صورة الغلاف أو اللوجو للتغيير.');try{const update={};if(logoFile)update.image_url=await uploadImage(logoFile,'shops');if(coverFile)update.cover_image_url=await uploadImage(coverFile,'shop-covers');const {error}=await db.from('w_shops').update(update).eq('id',shopId);if(error)throw error;toast('تم تحديث صور المطعم.');if($('editShopLogoFile'))$('editShopLogoFile').value='';if($('editShopCoverFile'))$('editShopCoverFile').value='';await refresh();await loadAdmin();if(window.currentShopId===shopId)openShop(shopId)}catch(e){toast('تعذر تحديث الصور: '+(e.message||''))}}
async function addShop(){const name=$('newShopName').value.trim();
if(!name)return toast('اكتب اسم المحل.');
const slug=$('newShopSlug').value.trim()?normalizeShopSlug($('newShopSlug').value):generatedShopSlug(name);
if(!slug)return toast('الرابط المخصص لازم يكون حروف إنجليزية صغيرة وأرقام وشرطات فقط.');
try{const image_url=await uploadImage($('newShopImageFile').files[0],'shops');const cover_image_url=await uploadImage($('newShopCoverFile')?.files?.[0],'shop-covers');
const {data:createdShop,error}=await db.from('w_shops').insert({name,slug,category:$('newShopCat').value,description:$('newShopDesc').value.trim(),phone:$('newShopPhone').value.trim()||null,address:$('newShopAddress').value.trim()||null,image_url,cover_image_url,is_active:true}).select('id').single();
if(error)return toast(error.message.includes('w_shops_slug_lower_uidx')?'الرابط مستخدم بالفعل. اختار رابطًا مختلفًا.':error.message);
if(createdShop?.id)await ensureShopSections(createdShop.id);
$('newShopName').value=$('newShopSlug').value=$('newShopDesc').value=$('newShopPhone').value=$('newShopAddress').value='';
$('newShopImageFile').value='';if($('newShopCoverFile'))$('newShopCoverFile').value='';if($('shopImagesTarget'))$('shopImagesTarget').innerHTML='<option value="">اختار المطعم</option>'+shops.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
toast('تمت إضافة المحل برابطه المخصص');
await refresh();
await loadAdmin()}catch(e){toast(e.message||'تعذر رفع الصورة')}}
function closeProductEditor(){document.getElementById('productEditorModal')?.remove()}
function openProductManagementModal(title,body){closeProductEditor();
const modal=document.createElement('div');
modal.id='productEditorModal';
modal.className='product-editor-backdrop';
modal.innerHTML=`<section class="product-editor" role="dialog" aria-modal="true" aria-labelledby="productEditorTitle"><header><h3 id="productEditorTitle">${esc(title)}</h3><button type="button" class="secondary" data-editor-close aria-label="إغلاق">×</button></header><div class="product-editor-body">${body}</div></section>`;
document.body.appendChild(modal);
modal.addEventListener('click',e=>{if(e.target===modal||e.target.closest('[data-editor-close]'))closeProductEditor()});
return modal}
function productEditorFooter(label='حفظ'){return `<div class="product-editor-actions"><button type="button" class="secondary" data-editor-close>إغلاق</button><button type="button" class="primary" data-editor-save>${label}</button></div>`}
async function manageProductVariants(productId,merchantOnly=false){
 const q=await db.from('w_products').select('id,name,shop_id').eq('id',productId).maybeSingle();
const p=q.data;
if(q.error||!p)return toast('المنتج غير موجود.');
if(merchantOnly&&p.shop_id!==merchantShop?.id)return toast('غير مصرح بإدارة أحجام منتج خارج متجرك.');
 const {data,error}=await db.from('w_product_variants').select('*').eq('product_id',productId).order('sort_order');
if(error)return toast('تعذر تحميل الأحجام: '+error.message);
let rows=data||[];
 const render=()=>{const modal=openProductManagementModal(`أحجام وأسعار: ${p.name}`,`<p class="hint">أضف كل حجم بسعره المستقل. السعر هنا هو سعر الحجم النهائي.</p><section class="variant-quick-set"><b>إضافة أحجام السندوتشات بسرعة</b><p class="hint">اكتب سعر الصغير والوسط والكبير، وسيتم إنشاء الثلاثة مرة واحدة. تقدر تستخدمها لأي منتج.</p><div class="variant-quick-prices"><label>صغير<input id="variantSmallPrice" type="number" min="0.01" step="0.01" placeholder="سعر الصغير"></label><label>وسط<input id="variantMediumPrice" type="number" min="0.01" step="0.01" placeholder="سعر الوسط"></label><label>كبير<input id="variantLargePrice" type="number" min="0.01" step="0.01" placeholder="سعر الكبير"></label></div><button type="button" class="primary full" id="variantAddSet">＋ إضافة صغير ووسط وكبير دفعة واحدة</button></section><div class="variant-editor-form"><label>اسم الحجم<input id="variantName" maxlength="80" placeholder="اسم حجم آخر"></label><label>السعر بالجنيه<input id="variantPrice" type="number" min="0.01" step="0.01" placeholder="السعر"></label><button type="button" class="primary" id="variantAdd">＋ إضافة حجم واحد</button></div><div class="variant-editor-list">${rows.map(v=>`<article class="variant-editor-row" data-variant-row="${esc(v.id)}"><div class="variant-editor-fields"><label>الحجم<input data-v-name value="${esc(v.name)}" maxlength="80"></label><label>السعر بالجنيه<input data-v-price type="number" min="0.01" step="0.01" value="${esc(v.price)}"></label></div><label class="checkline"><input data-v-active type="checkbox" ${v.is_available?'checked':''}> متاح للعملاء</label><div class="two"><button type="button" class="secondary" data-v-save="${esc(v.id)}">حفظ التعديل</button><button type="button" class="danger" data-v-delete="${esc(v.id)}">حذف الحجم</button></div></article>`).join('')||'<p class="hint">لا توجد أحجام مضافة حتى الآن.</p>'}</div>${productEditorFooter()}`);
 modal.querySelector('#variantAddSet').onclick=async()=>{const preset=[['صغير',modal.querySelector('#variantSmallPrice').value],['وسط',modal.querySelector('#variantMediumPrice').value],['كبير',modal.querySelector('#variantLargePrice').value]];if(preset.some(([,raw])=>raw===''||!Number.isFinite(Number(raw))||Number(raw)<=0))return toast('اكتب سعرًا صحيحًا للأحجام الثلاثة.');const existing=new Set(rows.map(v=>v.name.trim().toLowerCase()));const duplicates=preset.filter(([name])=>existing.has(name.toLowerCase())).map(([name])=>name);if(duplicates.length)return toast(`الأحجام موجودة بالفعل: ${duplicates.join('، ')}. عدّل أسعارها من القائمة بدل تكرارها.`);const payload=preset.map(([name,raw],i)=>({product_id:productId,name,price:Number(raw),is_available:true,sort_order:rows.length+i}));const button=modal.querySelector('#variantAddSet');button.disabled=true;const {error}=await db.from('w_product_variants').insert(payload);button.disabled=false;if(error)return toast('تعذر إضافة الأحجام: '+error.message);const r=await db.from('w_product_variants').select('*').eq('product_id',productId).order('sort_order');if(r.error)return toast('تمت الإضافة لكن تعذر تحديث القائمة: '+r.error.message);rows=r.data||[];render();toast('تمت إضافة أحجام صغير ووسط وكبير بنجاح.');};
 modal.querySelector('#variantAdd').onclick=async()=>{const name=modal.querySelector('#variantName').value.trim(),raw=modal.querySelector('#variantPrice').value,price=Number(raw);
if(!name||raw===''||!Number.isFinite(price)||price<=0)return toast('اكتب اسم الحجم وسعرًا صحيحًا أكبر من صفر.');
if(rows.some(v=>v.name.trim().toLowerCase()===name.toLowerCase()))return toast('اسم الحجم موجود بالفعل لهذا المنتج.');
const {error}=await db.from('w_product_variants').insert({product_id:productId,name,price,is_available:true,sort_order:rows.length});
if(error)return toast('تعذر إضافة الحجم: '+error.message);
const r=await db.from('w_product_variants').select('*').eq('product_id',productId).order('sort_order');
if(r.error)return toast('تمت الإضافة لكن تعذر تحديث القائمة: '+r.error.message);
rows=r.data||[];
render();
toast('تمت إضافة الحجم والسعر.');
};
 modal.querySelectorAll('[data-v-save]').forEach(btn=>btn.onclick=async()=>{const row=btn.closest('[data-variant-row]'),name=row.querySelector('[data-v-name]').value.trim(),raw=row.querySelector('[data-v-price]').value,price=Number(raw),is_available=row.querySelector('[data-v-active]').checked;
if(!name||raw===''||!Number.isFinite(price)||price<=0)return toast('راجع اسم الحجم والسعر.');
if(rows.some(v=>v.id!==btn.dataset.vSave&&v.name.trim().toLowerCase()===name.toLowerCase()))return toast('يوجد حجم آخر بنفس الاسم.');
btn.disabled=true;
const {error}=await db.from('w_product_variants').update({name,price,is_available}).eq('id',btn.dataset.vSave).eq('product_id',productId);
btn.disabled=false;
if(error)return toast('تعذر حفظ التعديل: '+error.message);
const r=await db.from('w_product_variants').select('*').eq('product_id',productId).order('sort_order');
if(!r.error)rows=r.data||[];
render();
toast('تم حفظ تعديل الحجم.');
});
 modal.querySelectorAll('[data-v-delete]').forEach(btn=>btn.onclick=async()=>{const v=rows.find(x=>x.id===btn.dataset.vDelete);
if(!v)return;
if(!confirm(`حذف حجم «${v.name}»؟`))return;
btn.disabled=true;
const {error}=await db.from('w_product_variants').delete().eq('id',v.id).eq('product_id',productId);
if(error){btn.disabled=false;
return toast('تعذر حذف الحجم: '+error.message)}rows=rows.filter(x=>x.id!==v.id);
render();
toast('تم حذف الحجم.');
});
 };
 render();
}
async function manageProductOptions(productId,merchantOnly=false){
 const q=await db.from('w_products').select('id,name,shop_id').eq('id',productId).maybeSingle();
const p=q.data;
if(q.error||!p)return toast('المنتج غير موجود.');
if(merchantOnly&&p.shop_id!==merchantShop?.id)return toast('غير مسموح بتعديل إضافات منتج خارج متجرك.');
 const load=async()=>{const [g,o]=await Promise.all([db.from('w_product_option_groups').select('*').eq('product_id',productId).order('sort_order'),db.from('w_product_options').select('*').order('sort_order')]);
if(g.error||o.error)throw new Error(g.error?.message||o.error?.message);
return {groups:g.data||[],options:(o.data||[])};
};
let state;
try{state=await load()}catch(e){return toast('تعذر تحميل الإضافات: '+e.message)}
 const render=()=>{const {groups,options}=state;
const modal=openProductManagementModal(`إضافات واختيارات: ${p.name}`,`<p class="hint">أنشئ مجموعة مثل «الإضافات» أو «الحجم الإضافي»، وحدد هل الاختيار إلزامي وعدد الاختيارات المسموح بها.</p><div class="option-group-create"><label>اسم المجموعة<input id="optionGroupName" maxlength="100" placeholder="مثال: إضافات الساندوتش"></label><div class="two"><label>الحد الأدنى<input id="optionGroupMin" type="number" min="0" step="1" value="0"></label><label>الحد الأقصى<input id="optionGroupMax" type="number" min="1" step="1" value="1"></label></div><label class="checkline"><input id="optionGroupRequired" type="checkbox"> المجموعة إلزامية</label><button type="button" class="primary" id="optionGroupAdd">＋ إضافة مجموعة</button></div><div class="option-groups-list">${groups.map(g=>`<article class="option-group-card" data-group-card="${esc(g.id)}"><div class="option-group-head"><b>${esc(g.name)}</b><span class="hint">${g.is_required?'إلزامية':'اختيارية'} · من ${g.min_select} إلى ${g.max_select}</span></div><div class="two"><label>اسم المجموعة<input data-g-name value="${esc(g.name)}" maxlength="100"></label><label>الحد الأدنى<input data-g-min type="number" min="0" value="${esc(g.min_select)}"></label><label>الحد الأقصى<input data-g-max type="number" min="1" value="${esc(g.max_select)}"></label><label class="checkline"><input data-g-required type="checkbox" ${g.is_required?'checked':''}> إلزامية</label></div><div class="two"><button type="button" class="secondary" data-g-save="${esc(g.id)}">حفظ المجموعة</button><button type="button" class="danger" data-g-delete="${esc(g.id)}">حذف المجموعة</button></div><div class="option-items">${options.filter(o=>o.group_id===g.id).map(o=>`<div class="option-item" data-option-row="${esc(o.id)}"><label>الاختيار<input data-o-name value="${esc(o.name)}" maxlength="100"></label><label>السعر الإضافي<input data-o-price type="number" min="0" step="0.01" value="${esc(o.extra_price)}"></label><label class="checkline"><input data-o-active type="checkbox" ${o.is_available?'checked':''}> متاح</label><div class="two"><button type="button" class="secondary" data-o-save="${esc(o.id)}">حفظ</button><button type="button" class="danger" data-o-delete="${esc(o.id)}">حذف</button></div></div>`).join('')||'<p class="hint">لا توجد اختيارات في المجموعة.</p>'}</div><div class="option-add-row"><label>اختيار جديد<input data-new-option-name maxlength="100" placeholder="مثال: جبنة إضافية"></label><label>السعر الإضافي<input data-new-option-price type="number" min="0" step="0.01" value="0"></label><button type="button" class="primary" data-o-add="${esc(g.id)}">إضافة اختيار</button></div></article>`).join('')||'<p class="hint">لا توجد مجموعات إضافات لهذا المنتج.</p>'}</div>${productEditorFooter()}`);
 modal.querySelector('#optionGroupAdd').onclick=async()=>{const name=modal.querySelector('#optionGroupName').value.trim(),min=Number(modal.querySelector('#optionGroupMin').value),max=Number(modal.querySelector('#optionGroupMax').value),is_required=modal.querySelector('#optionGroupRequired').checked;
if(!name||!Number.isInteger(min)||min<0||!Number.isInteger(max)||max<1||max<min||max>20)return toast('راجع اسم المجموعة وحدود الاختيارات (0 إلى 20).');
if(is_required&&min<1)return toast('المجموعة الإلزامية لازم يكون الحد الأدنى فيها 1 على الأقل.');
if(groups.some(g=>g.name.trim().toLowerCase()===name.toLowerCase()))return toast('اسم المجموعة موجود بالفعل.');
const {error}=await db.from('w_product_option_groups').insert({product_id:productId,name,is_required,min_select:min,max_select:max,sort_order:groups.length});
if(error)return toast('تعذر إضافة المجموعة: '+error.message);
state=await load();
render();
toast('تمت إضافة مجموعة الإضافات.');
};
 modal.querySelectorAll('[data-g-save]').forEach(btn=>btn.onclick=async()=>{const card=btn.closest('[data-group-card]'),name=card.querySelector('[data-g-name]').value.trim(),min=Number(card.querySelector('[data-g-min]').value),max=Number(card.querySelector('[data-g-max]').value),is_required=card.querySelector('[data-g-required]').checked;
if(!name||!Number.isInteger(min)||min<0||!Number.isInteger(max)||max<1||max<min||max>20||(is_required&&min<1))return toast('راجع اسم المجموعة وحدودها.');
const {error}=await db.from('w_product_option_groups').update({name,min_select:min,max_select:max,is_required}).eq('id',btn.dataset.gSave).eq('product_id',productId);
if(error)return toast('تعذر تعديل المجموعة: '+error.message);
state=await load();
render();
toast('تم حفظ المجموعة.');
});
 modal.querySelectorAll('[data-g-delete]').forEach(btn=>btn.onclick=async()=>{const g=groups.find(x=>x.id===btn.dataset.gDelete);
if(!g||!confirm(`حذف مجموعة «${g.name}» وكل اختياراتها؟`))return;
const {error}=await db.from('w_product_option_groups').delete().eq('id',g.id).eq('product_id',productId);
if(error)return toast('تعذر حذف المجموعة: '+error.message);
state=await load();
render();
toast('تم حذف المجموعة.');
});
 modal.querySelectorAll('[data-o-add]').forEach(btn=>btn.onclick=async()=>{const card=btn.closest('[data-group-card]'),name=card.querySelector('[data-new-option-name]').value.trim(),raw=card.querySelector('[data-new-option-price]').value,extra_price=Number(raw);
if(!name||raw===''||!Number.isFinite(extra_price)||extra_price<0)return toast('اكتب اسم الاختيار وسعرًا إضافيًا صحيحًا (يمكن أن يكون صفرًا).');
const list=options.filter(o=>o.group_id===btn.dataset.oAdd);
if(list.some(o=>o.name.trim().toLowerCase()===name.toLowerCase()))return toast('الاختيار موجود بالفعل في المجموعة.');
const {error}=await db.from('w_product_options').insert({group_id:btn.dataset.oAdd,name,extra_price,is_available:true,sort_order:list.length});
if(error)return toast('تعذر إضافة الاختيار: '+error.message);
state=await load();
render();
toast('تمت إضافة الاختيار.');
});
 modal.querySelectorAll('[data-o-save]').forEach(btn=>btn.onclick=async()=>{const row=btn.closest('[data-option-row]'),name=row.querySelector('[data-o-name]').value.trim(),raw=row.querySelector('[data-o-price]').value,extra_price=Number(raw),is_available=row.querySelector('[data-o-active]').checked;
if(!name||raw===''||!Number.isFinite(extra_price)||extra_price<0)return toast('راجع اسم الاختيار والسعر الإضافي.');
const {error}=await db.from('w_product_options').update({name,extra_price,is_available}).eq('id',btn.dataset.oSave);
if(error)return toast('تعذر حفظ الاختيار: '+error.message);
state=await load();
render();
toast('تم حفظ الاختيار.');
});
 modal.querySelectorAll('[data-o-delete]').forEach(btn=>btn.onclick=async()=>{if(!confirm('حذف الاختيار ده؟'))return;
const {error}=await db.from('w_product_options').delete().eq('id',btn.dataset.oDelete);
if(error)return toast('تعذر حذف الاختيار: '+error.message);
state=await load();
render();
toast('تم حذف الاختيار.');
});
 };
render();
}
async function addProduct(){const name=$('newProductName').value.trim(),raw=$('newProductPrice').value,price=Number(raw),preparation_minutes=Math.floor(Number($('newProductPrepMinutes')?.value||0)),shop_id=$('productShop').value,category=$('newProductCategory')?.value||'غير مصنف',track_inventory=$('newProductTrackStock').checked,stock_quantity=Math.floor(Number($('newProductStock').value||0)),low_stock_threshold=Math.floor(Number($('newProductLowStockThreshold')?.value||5));
if(!name||!raw||!shop_id||!Number.isFinite(price)||price<=0||!Number.isInteger(preparation_minutes)||preparation_minutes<0||preparation_minutes>240||!Number.isInteger(stock_quantity)||stock_quantity<0||!Number.isInteger(low_stock_threshold)||low_stock_threshold<0)return toast('اكتب اسم المنتج وسعرًا وكمية صحيحة.');
try{const image_url=await uploadProductImage($('newProductImageFile').files[0]);
const {error}=await db.from('w_products').insert({shop_id,name,price,category,preparation_minutes,description:$('newProductDesc').value.trim(),image_url,is_available:!track_inventory||stock_quantity>0,track_inventory,stock_quantity,low_stock_threshold});
if(error)return toast(error.message);
$('newProductName').value=$('newProductPrice').value=$('newProductDesc').value='';
if($('newProductPrepMinutes'))$('newProductPrepMinutes').value='0';
$('newProductImageFile').value='';
$('newProductTrackStock').checked=false;
$('newProductStock').value='0';
if($('newProductLowStockThreshold'))$('newProductLowStockThreshold').value='5';
toast('تمت إضافة المنتج');
await refresh();
await loadAdmin()}catch(e){toast(e.message||'تعذر رفع الصورة')}}

async function editShop(id){return enjazQuickOpen(id)}
async function editShopByPrompts(id){const s=shops.find(x=>String(x.id)===String(id));if(!s)return;const name=prompt('اسم المحل',s.name);if(name===null)return;if(!name.trim())return toast('اسم المحل مطلوب.');const description=prompt('وصف المحل',s.description||'');if(description===null)return;const address=prompt('عنوان المحل',s.address||'');if(address===null)return;const phone=prompt('رقم تليفون المحل',s.phone||'');if(phone===null)return;const rawSlug=prompt('الرابط المخصص بالإنجليزية (بدون مسافات)',s.slug||'');if(rawSlug===null)return;const slug=normalizeShopSlug(rawSlug);if(!slug)return toast('الرابط لازم يكون حروف إنجليزية صغيرة وأرقام وشرطات فقط.');const {error}=await db.from('w_shops').update({name:name.trim(),description:description.trim(),address:address.trim()||null,phone:phone.trim()||null,slug}).eq('id',id);toast(error?error.message:'تم تعديل بيانات المحل والعنوان ورقم التليفون');if(!error){await refresh();await loadAdmin()}}
async function deleteShop(id){const shop=shops.find(x=>String(x.id)===String(id));if(!shop)return;if(!confirm(`حذف محل «${shop.name}» نهائيًا؟ سيتم حذف المنتجات والأحجام والإضافات والأقسام والعروض والكوبونات المرتبطة بالمحل حسب علاقات قاعدة البيانات. ستظل تفاصيل الأصناف المحفوظة داخل الطلبات السابقة كسجل للطلب. لا يمكن التراجع عن الحذف.`))return;const {error}=await db.from('w_shops').delete().eq('id',id);toast(error?('تعذر حذف المحل: '+error.message):'تم حذف المحل نهائيًا.');if(!error){await refresh();await loadAdmin()}}
async function editProduct(id){return openProductEditor(id,false)}
function openProductEditor(id,merchantOnly=false){
 const shopId=merchantOnly?merchantShop?.id:null;
 db.from('w_products').select('*').eq('id',id).maybeSingle().then(({data,error})=>{
  if(error||!data)return toast(error?.message||'المنتج غير موجود.');
  if(merchantOnly&&String(data.shop_id)!==String(shopId))return toast('المنتج لا يتبع محلك.');
  document.getElementById('enjazProductEditor')?.remove();
  const cats=shopCategories.filter(x=>String(x.shop_id)===String(data.shop_id));
  const options=[...new Set(['غير مصنف',...cats.map(x=>x.name),data.category||'غير مصنف'])];
  const modal=document.createElement('div');modal.id='enjazProductEditor';modal.className='enjaz-product-editor-backdrop';
  modal.innerHTML=`<section class="enjaz-product-editor" role="dialog" aria-modal="true" aria-labelledby="enjazProductEditorTitle"><header><div><small>إدارة المنتج</small><h3 id="enjazProductEditorTitle">تعديل المنتج</h3></div><button type="button" class="secondary" data-editor-close aria-label="إغلاق">×</button></header><div class="enjaz-editor-preview"><img data-editor-preview src="${esc(data.image_url||'')}" alt="معاينة المنتج" ${data.image_url?'':'hidden'}><div><b data-editor-preview-name>${esc(data.name)}</b><strong data-editor-preview-price>${money(data.price)}</strong></div></div><label>اسم المنتج<input data-editor-name maxlength="120" value="${esc(data.name)}"></label><div class="two"><label>السعر الأساسي<input data-editor-price type="number" min="0.01" step="0.01" value="${esc(data.price)}"></label><label>القسم<select data-editor-category>${options.map(x=>`<option value="${esc(x)}" ${x===data.category?'selected':''}>${esc(x)}</option>`).join('')}</select></label></div><label>وصف المنتج<textarea data-editor-description rows="3" maxlength="500">${esc(data.description||'')}</textarea></label><label>صورة المنتج<input data-editor-image type="file" accept="image/jpeg,image/png,image/webp"></label><div class="two"><label>مدة التجهيز بالدقائق<input data-editor-prep type="number" min="0" max="240" step="1" value="${Number(data.preparation_minutes||0)}"></label><label class="enjaz-editor-check"><input data-editor-track type="checkbox" ${data.track_inventory?'checked':''}> متابعة المخزون</label></div><div class="two" data-editor-stock-fields ${data.track_inventory?'':'hidden'}><label>الكمية<input data-editor-stock type="number" min="0" step="1" value="${Number(data.stock_quantity||0)}"></label><label>حد التنبيه<input data-editor-threshold type="number" min="0" step="1" value="${Number(data.low_stock_threshold??5)}"></label></div><p class="hint">تقدر تدير الأحجام والأسعار والإضافات من أزرار المنتج بعد الحفظ، بنفس الخيارات التي تظهر للعميل.</p><footer><button type="button" class="secondary" data-editor-close>إلغاء</button><button type="button" class="primary" data-editor-save>حفظ التعديلات</button></footer></section>`;
  document.body.appendChild(modal);
  const q=sel=>modal.querySelector(sel),name=q('[data-editor-name]'),price=q('[data-editor-price]'),previewName=q('[data-editor-preview-name]'),previewPrice=q('[data-editor-preview-price]'),image=q('[data-editor-image]');
  name.oninput=()=>previewName.textContent=name.value||'اسم المنتج';price.oninput=()=>previewPrice.textContent=money(Number(price.value)||0);
  q('[data-editor-track]').onchange=e=>q('[data-editor-stock-fields]').hidden=!e.target.checked;
  image.onchange=()=>{const f=image.files?.[0];if(!f)return;if(!/^image\/(jpeg|png|webp)$/.test(f.type)||f.size>5*1024*1024){image.value='';return toast('الصورة لازم تكون JPG أو PNG أو WebP وبحد أقصى 5 ميجابايت.')}const img=q('[data-editor-preview]');img.src=URL.createObjectURL(f);img.hidden=false};
  modal.querySelectorAll('[data-editor-close]').forEach(b=>b.onclick=()=>modal.remove());modal.onclick=e=>{if(e.target===modal)modal.remove()};
  q('[data-editor-save]').onclick=async()=>{const n=name.value.trim(),v=Number(price.value),prep=Number(q('[data-editor-prep]').value),track=q('[data-editor-track]').checked,stock=Number(q('[data-editor-stock]').value),threshold=Number(q('[data-editor-threshold]').value);if(!n||!Number.isFinite(v)||v<=0||!Number.isInteger(prep)||prep<0||prep>240||(track&&(!Number.isInteger(stock)||stock<0||!Number.isInteger(threshold)||threshold<0)))return toast('راجع الاسم والسعر وبيانات التجهيز والمخزون.');const btn=q('[data-editor-save]');btn.disabled=true;btn.textContent='جارٍ الحفظ...';try{let image_url=data.image_url||null;if(image.files?.[0])image_url=await uploadProductImage(image.files[0]);const patch={name:n,price:v,category:q('[data-editor-category]').value,description:q('[data-editor-description]').value.trim(),preparation_minutes:prep,track_inventory:track,stock_quantity:track?stock:0,low_stock_threshold:threshold,is_available:!track||stock>0,image_url};let query=db.from('w_products').update(patch).eq('id',id);if(merchantOnly)query=query.eq('shop_id',shopId);const {error:saveError}=await query;if(saveError)throw saveError;modal.remove();toast('تم حفظ بيانات المنتج.');if(merchantOnly)await loadMerchantPanel();else{await refresh();await loadAdmin()}}catch(e){btn.disabled=false;btn.textContent='حفظ التعديلات';toast('تعذر حفظ المنتج: '+(e.message||''))}};
 });
}
function ensureProductOrderPreviewButton(host,shopId,merchantOnly=false){if(!host)return;const id=merchantOnly?'merchantCustomerOrderPreview':'adminCustomerOrderPreview';let btn=document.getElementById(id);if(!btn){btn=document.createElement('button');btn.type='button';btn.id=id;btn.className='secondary enjaz-order-preview-button';btn.textContent='معاينة ترتيب المنتجات كما يراه العميل';host.insertAdjacentElement('beforebegin',btn)}btn.onclick=()=>openCustomerProductOrderPreview(shopId,merchantOnly)}
async function openCustomerProductOrderPreview(shopId,merchantOnly=false){
 if(!shopId||shopId==='all')return toast('اختار محلًا محددًا لمعاينة ترتيبه.');
 await ensureShopSections(shopId);
 document.getElementById('enjazCustomerOrderPreview')?.remove();
 const sourceRows=merchantOnly?(window._merchantProducts||products):(window._allProducts||products),rows=sourceRows.filter(x=>String(x.shop_id)===String(shopId));
 const sections=shopCategories.filter(x=>String(x.shop_id)===String(shopId)).sort((a,b)=>Number(a.sort_order)-Number(b.sort_order));
 const modal=document.createElement('div');modal.id='enjazCustomerOrderPreview';modal.className='enjaz-product-editor-backdrop';
 const sectionRows=sections.filter(x=>x.name!=='غير مصنف');
 modal.innerHTML=`<section class="enjaz-product-editor enjaz-sort-preview" role="dialog" aria-modal="true"><header><div><small>معاينة للعميل</small><h3>ترتيب الأقسام والمنتجات</h3></div><button type="button" class="secondary" data-preview-close>×</button></header>
 <p class="hint">عدّل اسم أي قسم أو اسحبه لتغيير مكانه. الأقسام الداخلية تظل تابعة للقسم الرئيسي، ويظهر الترتيب المحفوظ للعميل.</p>
 <h4>الأقسام</h4><div class="enjaz-sort-preview-sections">${sectionRows.map(x=>`<div class="enjaz-sort-preview-section" draggable="true" data-sort-section="${esc(x.id)}" data-parent-section="${esc(x.parent_id||'')}"><span class="product-drag-handle">⠿</span><span class="enjaz-sort-section-name">${esc(x.parent_id?'↳ '+(splitShopSection(x.name).child||x.name):x.name)}</span><button type="button" class="secondary" data-edit-preview-section="${esc(x.id)}">تعديل الاسم</button></div>`).join('')||'<p class="hint">لا توجد أقسام قابلة للترتيب.</p>'}</div>
 <h4>المنتجات</h4><p class="hint">اسحب المنتجات لتغيير ترتيب ظهورها.</p><div class="enjaz-sort-preview-list">${rows.map(x=>`<div class="enjaz-sort-preview-item" draggable="true" data-sort-product="${esc(x.id)}">${shopMenuProductCard(x)}<span class="product-drag-handle">⠿</span></div>`).join('')||'<p class="hint">لا توجد منتجات في هذا المحل.</p>'}</div><footer><button type="button" class="primary" data-preview-close>تم</button></footer></section>`;
 document.body.appendChild(modal);modal.querySelectorAll('[data-preview-close]').forEach(b=>b.onclick=()=>modal.remove());modal.onclick=e=>{if(e.target===modal)modal.remove()};
 bindProductDragOrdering(modal.querySelector('.enjaz-sort-preview-list'),shopId,merchantOnly);
 bindSectionDragOrdering(modal.querySelector('.enjaz-sort-preview-sections'),shopId,merchantOnly);
 modal.querySelectorAll('[data-edit-preview-section]').forEach(btn=>btn.onclick=()=>renamePreviewSection(btn.dataset.editPreviewSection,shopId,merchantOnly));
}
async function renamePreviewSection(sectionId,shopId,merchantOnly){
 const section=shopCategories.find(x=>String(x.id)===String(sectionId)&&String(x.shop_id)===String(shopId));if(!section)return;
 if(section.name==='غير مصنف')return toast('قسم غير مصنف ثابت ولا يمكن تغيير اسمه.');
 const oldLabel=section.parent_id?(splitShopSection(section.name).child||section.name):section.name;
 const clean=prompt('اكتب الاسم الجديد للقسم',oldLabel);if(clean===null)return;const nextLabel=clean.trim().replaceAll(SECTION_PATH_SEP,' ').slice(0,80);if(!nextLabel)return toast('اسم القسم مطلوب.');if(nextLabel===oldLabel)return;
 const all=shopCategories.filter(x=>String(x.shop_id)===String(shopId));if(all.some(x=>String(x.id)!==String(sectionId)&&String(x.parent_id||'')===String(section.parent_id||'')&&(section.parent_id?(splitShopSection(x.name).child||x.name):x.name).toLowerCase()===nextLabel.toLowerCase()))return toast('يوجد قسم آخر بنفس الاسم داخل المستوى نفسه.');
 const oldName=section.name,newName=section.parent_id?shopSectionPath(splitShopSection(oldName).parent,nextLabel):nextLabel;
 if(section.parent_id){const {error}=await db.from('w_products').update({category:newName}).eq('shop_id',shopId).eq('category',oldName);if(error)return toast('تعذر تحديث المنتجات: '+error.message);const {error:up}=await db.from('w_shop_categories').update({name:newName}).eq('id',sectionId).eq('shop_id',shopId);if(up)return toast('تعذر تعديل القسم: '+up.message)}
 else{const children=all.filter(x=>String(x.parent_id)===String(sectionId));for(const change of [{from:oldName,to:newName},...children.map(x=>({from:x.name,to:shopSectionPath(newName,splitShopSection(x.name).child||x.name)}))]){const {error}=await db.from('w_products').update({category:change.to}).eq('shop_id',shopId).eq('category',change.from);if(error)return toast('تعذر تحديث المنتجات: '+error.message)}const {error:up}=await db.from('w_shop_categories').update({name:newName}).eq('id',sectionId).eq('shop_id',shopId);if(up)return toast('تعذر تعديل القسم: '+up.message);for(const child of children){const next=shopSectionPath(newName,splitShopSection(child.name).child||child.name);const {error}=await db.from('w_shop_categories').update({name:next}).eq('id',child.id).eq('shop_id',shopId);if(error)return toast('تعذر تحديث القسم الداخلي: '+error.message)}}
 const {data,error}=await db.from('w_shop_categories').select('*').eq('shop_id',shopId).order('sort_order');if(error)return toast('تم تعديل الاسم لكن تعذر تحديث المعاينة: '+error.message);shopCategories=shopCategories.filter(x=>String(x.shop_id)!==String(shopId)).concat(data||[]);toast('تم تعديل اسم القسم وتحديث المنتجات المرتبطة.');openCustomerProductOrderPreview(shopId,merchantOnly);
}
function bindSectionDragOrdering(host,shopId,merchantOnly=false){if(!host)return;let dragged=null;host.querySelectorAll('[data-sort-section]').forEach(row=>{row.addEventListener('dragstart',e=>{dragged=row;row.classList.add('is-dragging');e.dataTransfer.effectAllowed='move'});row.addEventListener('dragend',()=>{row.classList.remove('is-dragging');host.querySelectorAll('.is-drop-target').forEach(x=>x.classList.remove('is-drop-target'));dragged=null});row.addEventListener('dragover',e=>{if(!dragged||dragged===row||dragged.dataset.parentSection!==row.dataset.parentSection)return;e.preventDefault();row.classList.add('is-drop-target')});row.addEventListener('dragleave',()=>row.classList.remove('is-drop-target'));row.addEventListener('drop',async e=>{e.preventDefault();row.classList.remove('is-drop-target');if(!dragged||dragged===row||dragged.dataset.parentSection!==row.dataset.parentSection)return;const siblings=[...host.querySelectorAll('[data-sort-section]')].filter(x=>x.dataset.parentSection===dragged.dataset.parentSection),from=siblings.indexOf(dragged),to=siblings.indexOf(row);if(from<0||to<0)return;siblings.splice(from,1);siblings.splice(to,0,dragged);let anchor=row;for(const item of siblings){host.insertBefore(item,anchor);anchor=item.nextSibling}const firstSibling=siblings[0];const fragment=document.createDocumentFragment();siblings.forEach(x=>fragment.appendChild(x));host.insertBefore(fragment,firstSibling||host.firstChild);const cached=shopCategories.filter(x=>String(x.shop_id)===String(shopId)&&String(x.parent_id||'')===dragged.dataset.parentSection),ordered=siblings.map(x=>cached.find(v=>String(v.id)===x.dataset.sortSection)).filter(Boolean);try{for(let i=0;i<ordered.length;i++){const {error}=await db.from('w_shop_categories').update({sort_order:i}).eq('id',ordered[i].id).eq('shop_id',shopId);if(error)throw error;ordered[i].sort_order=i}toast('تم حفظ ترتيب الأقسام وسيظهر للعميل بنفس الترتيب.');}catch(err){toast('تعذر حفظ ترتيب الأقسام: '+(err.message||''));openCustomerProductOrderPreview(shopId,merchantOnly)}})})}
function bindProductDragOrdering(host,shopId,merchantOnly=false){
 if(!host||!shopId||shopId==='all')return;
 let dragged=null;
 host.querySelectorAll('[data-sort-product]').forEach(row=>{
  row.addEventListener('dragstart',e=>{dragged=row;row.classList.add('is-dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',row.dataset.sortProduct)});
  row.addEventListener('dragend',()=>{row.classList.remove('is-dragging');host.querySelectorAll('.is-drop-target').forEach(x=>x.classList.remove('is-drop-target'));dragged=null});
  row.addEventListener('dragover',e=>{if(!dragged||dragged===row)return;e.preventDefault();row.classList.add('is-drop-target')});
  row.addEventListener('dragleave',()=>row.classList.remove('is-drop-target'));
  row.addEventListener('drop',async e=>{
   e.preventDefault();row.classList.remove('is-drop-target');if(!dragged||dragged===row)return;
   const rows=[...host.querySelectorAll('[data-sort-product]')].filter(x=>!x.hidden),from=rows.indexOf(dragged),to=rows.indexOf(row);if(from<0||to<0)return;
   rows.splice(from,1);rows.splice(to,0,dragged);const fragment=document.createDocumentFragment();rows.forEach(x=>fragment.appendChild(x));host.appendChild(fragment);
   const ids=rows.map(x=>x.dataset.sortProduct),source=(window._allProducts||products).filter(x=>String(x.shop_id)===String(shopId));
   const ordered=ids.map(id=>source.find(x=>String(x.id)===String(id))).filter(Boolean),extras=source.filter(x=>!ids.includes(String(x.id))),full=[...ordered,...extras],now=Date.now();
   try{
    for(let i=0;i<full.length;i++){const created_at=new Date(now+(full.length-i)*1000).toISOString();const {error}=await db.from('w_products').update({created_at}).eq('id',full[i].id).eq('shop_id',shopId);if(error)throw error;full[i].created_at=created_at}
    products=[...products.filter(x=>String(x.shop_id)!==String(shopId)),...full];if(window._allProducts)window._allProducts=[...window._allProducts.filter(x=>String(x.shop_id)!==String(shopId)),...full];toast('تم حفظ ترتيب المنتجات وسيظهر للعميل بنفس الترتيب.');
   }catch(err){toast('تعذر حفظ الترتيب في قاعدة البيانات: '+(err.message||''));if(merchantOnly)await loadMerchantPanel();else await loadAdmin()}
  });
 });
}
async function deleteProduct(id){if(!confirm('حذف المنتج نهائيًا؟'))return;
const {error}=await db.from('w_products').delete().eq('id',id);
toast(error?error.message:'تم حذف المنتج');
if(!error){await refresh();
await loadAdmin()}}
async function openAdminWhatsAppForOrder(orderId,preopened=null){const popup=preopened||window.open('about:blank','_blank');try{const phone=normalizeWhatsAppPhone(window._adminWhatsAppPhone||$('adminWhatsAppPhone')?.value);if(!phone)throw new Error('احفظ رقم واتساب الإدارة أولًا من إعدادات واتساب.');const {data:o,error}=await db.from('w_orders').select('id,status,total,delivery_address,payment_method,customer_id,w_order_items(product_name,variant_name,quantity,line_total,customer_note)').eq('id',orderId).single();if(error||!o)throw new Error(error?.message||'تعذر تحميل تفاصيل الطلب.');const items=(o.w_order_items||[]).map(i=>`• ${i.product_name||'منتج'} × ${i.quantity} — ${money(i.line_total)}`);const customerResult=o.customer_id?await db.from('w_profiles').select('full_name,phone').eq('id',o.customer_id).maybeSingle():{data:null};const customer=customerResult.data||{};const message=['طلب جديد على إنجاز',`العميل: ${customer.full_name||'غير مسجل'}`,`هاتف العميل: ${customer.phone||'غير مسجل'}`, `رقم الطلب: #${orderCode(o.id)}`,`العنوان: ${o.delivery_address||'غير مسجل'}`,'المنتجات:',...(items.length?items:['لا توجد تفاصيل منتجات']),`الإجمالي: ${money(o.total)}`,`الدفع: ${paymentMethodLabel(o.payment_method)}`,`الحالة: ${statusAr(o.status)}`].join('\n');const url=`https://wa.me/${phone}?text=${encodeURIComponent(message)}`;if(popup&&!popup.closed)popup.location.href=url;else window.open(url,'_blank','noopener');return true}catch(e){if(popup&&!popup.closed)popup.close();toast(e.message||'تعذر فتح واتساب الإدارة.');return false}}
function normalizeWhatsAppPhone(phone){const digits=String(phone||'').replace(/\D/g,'');if(!digits)return '';if(digits.startsWith('00'))return digits.slice(2);if(digits.startsWith('20'))return digits;if(digits.startsWith('0'))return '20'+digits.slice(1);return digits}
async function openCourierWhatsAppForOrder(orderId,courierId,preopened=null){const popup=preopened||window.open('about:blank','_blank');try{const courier=(window._couriers||[]).find(c=>c.id===courierId);const phone=normalizeWhatsAppPhone(courier?.phone);if(!phone)throw new Error('رقم واتساب المندوب غير مسجل. افتح إدارة المندوبين وأضف رقمًا صحيحًا.');const {data:o,error}=await db.from('w_orders').select('id,status,total,delivery_address,payment_method,schedule_type,scheduled_for,customer_id,w_order_items(product_name,variant_name,quantity,line_total,customer_note,selected_options)').eq('id',orderId).single();if(error||!o)throw new Error(error?.message||'تعذر تحميل تفاصيل الطلب.');const customerResult=o.customer_id?await db.from('w_profiles').select('full_name,phone').eq('id',o.customer_id).maybeSingle():{data:null};const customer=customerResult.data||{};const lines=(o.w_order_items||[]).map(i=>`• ${i.product_name||'منتج'}${i.variant_name?' ('+i.variant_name+')':''} × ${i.quantity}${i.customer_note?' — '+i.customer_note:''} — ${money(i.line_total)}`);const message=['طلب توصيل جديد من إنجاز',`رقم الطلب: #${orderCode(o.id)}`,`العنوان: ${o.delivery_address||'غير مسجل'}`,`العميل: ${customer.full_name||'غير مسجل'}`,`هاتف العميل: ${customer.phone||'غير مسجل'}`,'تفاصيل الطلب:',...(lines.length?lines:['تفاصيل المنتجات غير متاحة']),`الإجمالي: ${money(o.total)}`,`الدفع: ${paymentMethodLabel(o.payment_method)}`,o.schedule_type==='scheduled'&&o.scheduled_for?`الموعد: ${new Date(o.scheduled_for).toLocaleString('ar-EG',{timeZone:'Africa/Cairo'})}`:'',`الحالة: ${statusAr(o.status)}`,'يرجى تأكيد استلام المهمة.'].filter(Boolean).join('\n');const url=`https://wa.me/${phone}?text=${encodeURIComponent(message)}`;if(popup&&!popup.closed)popup.location.href=url;else window.open(url,'_blank','noopener');return true}catch(e){if(popup&&!popup.closed)popup.close();toast(e.message||'تعذر فتح واتساب للمندوب.');return false}}
async function assignCourierManual(orderId){const courierId=document.querySelector(`[data-assign-courier="${CSS.escape(orderId)}"]`)?.value;if(!courierId)return toast('اختار مندوبًا أولًا.');const popup=window.open('about:blank','_blank');const {error}=await db.rpc('w_assign_courier',{p_order_id:orderId,p_courier_id:courierId});if(error){if(popup&&!popup.closed)popup.close();return toast('تعذر تعيين المندوب: '+error.message)}toast('تم تعيين المندوب. جهّزنا رسالة واتساب؛ اضغط إرسال داخل واتساب لإبلاغه.');await openCourierWhatsAppForOrder(orderId,courierId,popup);await loadAdmin()}
async function assignCourierNearest(orderId){const popup=window.open('about:blank','_blank');const {data,error}=await db.rpc('w_assign_nearest_courier',{p_order_id:orderId});if(error){if(popup&&!popup.closed)popup.close();return toast('تعذر تعيين أقرب مندوب: '+error.message)}toast('تم تعيين أقرب مندوب متصل. جهّزنا رسالة واتساب؛ اضغط إرسال داخل واتساب لإبلاغه.');await openCourierWhatsAppForOrder(orderId,data,popup);await loadAdmin()}
async function saveZone(){const name=$('zoneName').value.trim(),raw=$('zoneFee').value,fee=Number(raw),sameRaw=$('zoneSameAreaFee')?.value,farRaw=$('zoneFarAreaFee')?.value,sameFee=sameRaw===''||sameRaw==null?fee:Number(sameRaw),farFee=farRaw===''||farRaw==null?fee:Number(farRaw),extraRaw=$('zoneExtraTripFee').value,extraFee=Number(extraRaw||0);
if(!drawnGeo||!name||raw===''||fee<0||sameFee<0||farFee<0||extraFee<0||![fee,sameFee,farFee,extraFee].every(Number.isFinite))return toast('ارسم المنطقة واكتب رسوم التوصيل بشكل صحيح.');
const {error}=await db.from('w_zones').insert({name,delivery_fee:fee,same_area_fee:sameFee,far_area_fee:farFee,extra_trip_fee:extraFee,pricing_mode:'zone',distance_origin_lat:null,distance_origin_lng:null,distance_base_fee:0,distance_per_km_fee:0,distance_free_km:0,geojson:{type:'Feature',properties:{},geometry:drawnGeo},is_active:true});
if(error)return toast(error.message);
drawnGeo=null;
if(adminMapEngine==='maplibre')adminMap?.__enjazDraw?.deleteAll();else if(adminMapEngine==='google'){adminMap.__enjazDrawPoints=[];adminMap.__enjazDrawing=false;adminMap.__enjazDrawPreview?.setMap(null);adminMap.__enjazDrawPreview=null}else drawnLayer?.clearLayers();
['zoneName','zoneFee','zoneSameAreaFee','zoneFarAreaFee','zoneExtraTripFee','zoneOriginLat','zoneOriginLng','zoneDistanceBase','zonePerKm','zoneFreeKm'].forEach(id=>{if($(id))$(id).value=''});
if($('zonePricingMode'))$('zonePricingMode').value='zone';
toast('تم حفظ منطقة التوصيل برسوم ثابتة');
await refresh();
renderZoneList()}
async function renderZoneRoutePricing(){const host=$('zoneRoutePricingList');if(!host)return;const routes=zoneRoutePrices;host.innerHTML=routes.map(r=>{const from=zones.find(z=>String(z.id)===String(r.origin_zone_id)),to=zones.find(z=>String(z.id)===String(r.destination_zone_id));return `<article class="admin-row"><div class="meta"><b>${esc(from?.name||'منطقة محذوفة')} ← ${esc(to?.name||'منطقة محذوفة')}</b><small>${money(r.price)}</small></div><button type="button" class="secondary" data-route-edit="${esc(r.id)}">تعديل</button><button type="button" class="danger" data-route-delete="${esc(r.id)}">حذف</button></article>`}).join('')||'<p class="hint">لا توجد أسعار انتقال محددة؛ سيُستخدم السعر الافتراضي للمنطقة.</p>';const fromSel=$('zoneRouteFrom'),toSel=$('zoneRouteTo');if(fromSel&&toSel){const opts='<option value="">اختر المنطقة</option>'+zones.map(z=>`<option value="${esc(z.id)}">${esc(z.name)}</option>`).join('');fromSel.innerHTML=opts;toSel.innerHTML=opts}host.querySelectorAll('[data-route-edit]').forEach(b=>b.onclick=()=>{const r=routes.find(x=>x.id===b.dataset.routeEdit);if(!r)return;$('zoneRouteFrom').value=r.origin_zone_id;$('zoneRouteTo').value=r.destination_zone_id;$('zoneRoutePrice').value=r.price;$('zoneRouteSave').dataset.editId=r.id;$('zoneRouteSave').textContent='حفظ تعديل السعر'});host.querySelectorAll('[data-route-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('حذف سعر الانتقال المحدد؟'))return;const {error}=await db.from('w_zone_route_prices').delete().eq('id',b.dataset.routeDelete);if(error)return toast('تعذر حذف السعر: '+error.message);await refresh();await renderZoneRoutePricing()})}
async function saveZoneRoutePrice(){const origin_zone_id=$('zoneRouteFrom')?.value,destination_zone_id=$('zoneRouteTo')?.value,price=Number($('zoneRoutePrice')?.value),editId=$('zoneRouteSave')?.dataset.editId||null;if(!origin_zone_id||!destination_zone_id||origin_zone_id===destination_zone_id||$('zoneRoutePrice').value===''||!Number.isFinite(price)||price<0)return toast('اختار منطقتين مختلفتين واكتب سعرًا صحيحًا.');const row={origin_zone_id,destination_zone_id,price,is_enabled:true,updated_by:user?.id||null,updated_at:new Date().toISOString()};const q=editId?db.from('w_zone_route_prices').update(row).eq('id',editId):db.from('w_zone_route_prices').upsert(row,{onConflict:'origin_zone_id,destination_zone_id'});const {error}=await q;if(error)return toast('تعذر حفظ سعر الانتقال: '+error.message);$('zoneRouteSave').dataset.editId='';$('zoneRouteSave').textContent='حفظ سعر الانتقال';$('zoneRoutePrice').value='';toast('تم حفظ سعر الانتقال بين المنطقتين.');await refresh();await renderZoneRoutePricing()}
function renderZoneList(){$('zoneList').innerHTML=zones.map(z=>`<div class="admin-row"><div class="meta"><b>${esc(z.name)}</b><small>نفس المنطقة ${money(z.same_area_fee??z.delivery_fee)} · منطقة مختلفة ${money(z.far_area_fee??z.delivery_fee)} · الرسوم الافتراضية ${money(z.delivery_fee)}</small><div class="zone-fee-edit"><input type="number" min="0" step="0.5" value="${Number(z.extra_trip_fee||0)}" data-zone-extra="${esc(z.id)}" aria-label="رسوم المشوار الإضافي"><button class="secondary" data-save-zone-extra="${esc(z.id)}">حفظ رسوم المحل الإضافي</button><button class="secondary" data-edit-zone-pricing="${esc(z.id)}">تعديل رسوم المنطقتين</button></div></div><button class="secondary" data-disable-zone="${esc(z.id)}">إيقاف</button></div>`).join('')||'<p class="muted">لم تتم إضافة مناطق بعد.</p>';
document.querySelectorAll('[data-disable-zone]').forEach(b=>b.onclick=()=>disableZone(b.dataset.disableZone));
document.querySelectorAll('[data-save-zone-extra]').forEach(b=>b.onclick=()=>saveZoneExtraFee(b.dataset.saveZoneExtra));
document.querySelectorAll('[data-edit-zone-pricing]').forEach(b=>b.onclick=()=>editZonePricing(b.dataset.editZonePricing))}
async function editZonePricing(id){const z=zones.find(x=>x.id===id);if(!z)return;const sameRaw=prompt('رسوم التوصيل إذا كان المطعم والعميل في نفس المنطقة بالجنيه',z.same_area_fee??z.delivery_fee);if(sameRaw===null)return;const farRaw=prompt('رسوم التوصيل إذا كان المطعم والعميل في منطقتين مختلفتين بالجنيه',z.far_area_fee??z.delivery_fee);if(farRaw===null)return;const defaultRaw=prompt('الرسوم الافتراضية للمنطقة بالجنيه',z.delivery_fee||0);if(defaultRaw===null)return;const same_area_fee=Number(sameRaw),far_area_fee=Number(farRaw),delivery_fee=Number(defaultRaw);if(![same_area_fee,far_area_fee,delivery_fee].every(v=>Number.isFinite(v)&&v>=0))return toast('اكتب رسومًا صحيحة غير سالبة.');const {error}=await db.from('w_zones').update({pricing_mode:'zone',delivery_fee,same_area_fee,far_area_fee,distance_origin_lat:null,distance_origin_lng:null,distance_base_fee:0,distance_per_km_fee:0,distance_free_km:0}).eq('id',id);if(error)return toast(error.message);toast('تم تحديث رسوم نفس المنطقة والمنطقة المختلفة.');await refresh();renderZoneList()}
async function saveZoneExtraFee(id){const input=document.querySelector(`[data-zone-extra="${CSS.escape(id)}"]`),fee=Number(input?.value);
if(!input||input.value===''||!Number.isFinite(fee)||fee<0)return toast('اكتب رسومًا صحيحة للمشوار الإضافي.');
const {error}=await db.from('w_zones').update({extra_trip_fee:fee}).eq('id',id);
if(error)return toast('تعذر حفظ الرسوم: '+error.message);
toast('تم تحديث رسوم المشوار الإضافي');
await refresh();
renderZoneList()}
async function disableZone(id){const {error}=await db.from('w_zones').update({is_active:false}).eq('id',id);
toast(error?error.message:'تم إيقاف المنطقة');
if(!error){await refresh();
await loadAdmin()}}
function drawAdminZones(){if(adminMapEngine==='google'&&adminMap){(adminMap.__enjazZonePolygons||[]).forEach(p=>p.setMap(null));adminMap.__enjazZonePolygons=[];(zones||[]).forEach(z=>{if(!z.geojson)return;const g=z.geojson.geometry||z.geojson;if(g.type!=='Polygon'&&g.type!=='MultiPolygon')return;const polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;polys.forEach(poly=>{const paths=(poly||[]).map(ring=>ring.map(c=>({lat:Number(c[1]),lng:Number(c[0])})));if(paths[0]?.length)adminMap.__enjazZonePolygons.push(new google.maps.Polygon({map:adminMap,paths,strokeColor:'#f36b25',strokeOpacity:.9,strokeWeight:2,fillColor:'#f36b25',fillOpacity:.10,clickable:false}))})});return}if(adminMapEngine==='maplibre'&&adminMap?.getSource('enjaz-admin-zones')){const features=(zones||[]).filter(z=>z.geojson).map(z=>({type:'Feature',properties:{name:z.name||''},geometry:z.geojson.geometry||z.geojson}));adminMap.getSource('enjaz-admin-zones').setData({type:'FeatureCollection',features});return}if(!adminZonesLayer||!window.L)return;adminZonesLayer.clearLayers();zones.forEach(z=>{if(z.geojson)L.geoJSON(z.geojson,{style:{color:'#f36b25',weight:2,fillOpacity:.08}}).addTo(adminZonesLayer)})}

function arabicDigits(s){return String(s||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d))}
function parseMenuText(text){const rows=[];
for(const raw of String(text||'').split(/\r?\n/)){let line=arabicDigits(raw).replace(/[،؛]/g,' ').replace(/\s+/g,' ').trim();
if(line.length<3)continue;
let m=line.match(/(?:جنيه|ج\.?م|egp)?\s*(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:جنيه|ج\.?م|egp)?\s*$/i),name='';
if(m)name=line.slice(0,m.index).trim();
else{m=line.match(/^(?:جنيه|ج\.?م|egp)?\s*(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:جنيه|ج\.?م|egp)?\s+/i);
if(m)name=line.slice(m[0].length).trim()}if(!m)continue;
const price=Number(m[1].replace(',','.'));
name=name.replace(/[|:：\-–—.]+$/,'').trim();
if(!name||!Number.isFinite(price)||price<=0)continue;
if(!rows.some(x=>x.name===name&&x.price===price))rows.push({name,price})}return rows}
let menuDraft=[];
let menuSelectedIndexes=new Set();
let menuReviewFilter='all';
function menuRowNeedsReview(row){const rawSizes=Array.isArray(row.sizes)?row.sizes:[],sizes=rawSizes.filter(v=>String(v.name||'').trim());const validSizes=rawSizes.length>0&&rawSizes.every(v=>String(v.name||'').trim()&&String(v.price??'')!==''&&Number.isFinite(Number(v.price))&&Number(v.price)>0);const validPrice=Number(row.price)>0||validSizes;return !!row.needsReview||!String(row.name||'').trim()||!validPrice||rawSizes.length>0&&!validSizes}
function markPossibleMenuDuplicates(){const seen=new Map();for(let i=0;i<menuDraft.length;i++){const row=menuDraft[i],key=`${String(row.name||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/\s+/g,' ').trim().toLocaleLowerCase('ar')}|${Number(row.price)||0}`;if(!row.name||!(Number(row.price)>0))continue;if(seen.has(key)){const first=seen.get(key);row.duplicateHint=true;menuDraft[first].duplicateHint=true;row.needsReview=true;menuDraft[first].needsReview=true}else seen.set(key,i)}}
function menuRowIsClassified(row){return String(row.category||'غير مصنف').trim()!=='غير مصنف'}
function updateMenuReviewStats(){
 const total=menuDraft.length,classified=menuDraft.filter(menuRowIsClassified).length,review=menuDraft.filter(menuRowNeedsReview).length,unclassified=total-classified;
 const values={menuStatTotal:total,menuStatClassified:classified,menuStatUnclassified:unclassified,menuStatReview:review};
 Object.entries(values).forEach(([id,value])=>{const el=$(id);if(el)el.textContent=value});
 const count=$('menuSelectedCount');if(count)count.textContent=`المحدد: ${menuSelectedIndexes.size}`;
 const visible=[...document.querySelectorAll('#menuRows [data-menu-select]')];
 const all=$('menuSelectVisible');if(all){const selected=visible.filter(x=>x.checked).length;all.checked=visible.length>0&&selected===visible.length;all.indeterminate=selected>0&&selected<visible.length}
}
function suggestMenuCategory(name,shopId){const text=normalizeMenuSearch(name);const rules=[['مشروبات',['مياه','بيبسي','كولا','عصير','مانجو','قهوة','نسكافيه','شاي','مشروب','ice coffee','coffee','juice','cola','water']],['حلويات',['كيك','تورت','جاتوه','دونات','دونت','وافل','بان كيك','كريب حلو','ايس كريم','آيس كريم','مهلبية','رز بلبن','حلو','chocolate','cake','waffle','dessert']],['بيتزا',['بيتزا','pizza']],['سندوتشات',['سندوتش','ساندوتش','شاورما','برجر','برغر','كريب','hot dog','هوت دوج','wrap','راب']],['وجبات',['وجبة','وجبات','فراخ','دجاج','مشوي','كباب','كفتة','مكرونة','ارز','أرز','فتة','chicken','meal','pasta','rice']],['إضافات',['اضافة','إضافة','صوص','كاتشب','مايونيز','جبنة اضافية','extra','sauce']]];for(const [category,words] of rules)if(words.some(w=>text.includes(normalizeMenuSearch(w)))){const available=shopCategories.filter(c=>c.shop_id===shopId).map(c=>c.name);if(available.includes(category))return category}return null}
function applyMenuCategorySuggestion(index){const row=menuDraft[index],suggestion=suggestMenuCategory(row?.name,$('menuShop')?.value);if(!row||!suggestion)return toast('مفيش اقتراح واضح للقسم؛ اختاره يدويًا.');row.category=suggestion;renderMenuRows();toast(`تم اختيار اقتراح «${suggestion}» — راجعه قبل الحفظ.`)}
function renderMenuRows(){const root=$('menuRows');if(!root)return;
 const shopId=$('menuShop')?.value;
 const bulkCategory=$('menuBulkCategory');if(bulkCategory)bulkCategory.innerHTML=menuCategoryOptions('غير مصنف',shopId);
 const filtered=menuDraft.map((row,index)=>({row,index})).filter(({row})=>menuReviewFilter==='all'||(menuReviewFilter==='unclassified'&&!menuRowIsClassified(row))||(menuReviewFilter==='classified'&&menuRowIsClassified(row))||(menuReviewFilter==='review'&&menuRowNeedsReview(row)));
 root.innerHTML=filtered.map(({row:r,index:i})=>{const needsReview=menuRowNeedsReview(r),classified=menuRowIsClassified(r),sizes=Array.isArray(r.sizes)?r.sizes:[];return `<div class="menu-row ${needsReview?'menu-row-review':''}" data-menu-index="${i}"><label class="menu-select-cell"><input type="checkbox" data-menu-select="${i}" ${menuSelectedIndexes.has(i)?'checked':''} aria-label="تحديد ${esc(r.name||'الصنف '+(i+1))}"></label><div class="menu-item-main"><input data-menu-name="${i}" value="${esc(r.name)}" placeholder="اسم المنتج" aria-label="اسم المنتج"><small class="menu-confidence">${r.duplicateHint?'⚠️ تكرار محتمل — راجع الصنف':needsReview?'⚠️ يحتاج مراجعة':`دقة تقديرية: ${Math.round((r.confidence||0)*100)}٪`}</small></div><input data-menu-price="${i}" type="number" min="0.01" step="0.01" value="${esc(r.price)}" placeholder="السعر الأساسي / أول حجم" aria-label="السعر"><select data-menu-category="${i}" aria-label="قسم الصنف">${menuCategoryOptions(r.category||'غير مصنف',shopId)}</select><label class="menu-description-field">الوصف<textarea data-menu-description="${i}" rows="2" maxlength="500" placeholder="وصف المنتج (إن وجد)">${esc(r.description||'')}</textarea></label><section class="menu-size-review"><b>الأحجام وأسعار كل حجم</b>${sizes.map((v,j)=>`<div class="menu-size-review-row"><input data-menu-size-name="${i}" data-size-index="${j}" value="${esc(v.name||'')}" maxlength="80" placeholder="اسم الحجم"><input data-menu-size-price="${i}" data-size-index="${j}" type="number" min="0.01" step="0.01" value="${esc(v.price??'')}" placeholder="السعر"><button type="button" class="danger" data-menu-size-remove="${i}" data-size-index="${j}">حذف</button></div>`).join('')}<button type="button" class="secondary" data-menu-size-add="${i}">＋ إضافة حجم وسعر</button></section>${!menuRowIsClassified(r)&&suggestMenuCategory(r.name,shopId)?`<button class="secondary menu-suggest-category" type="button" data-menu-suggest="${i}">اقتراح: ${esc(suggestMenuCategory(r.name,shopId))}</button>`:''}<span class="menu-row-status ${classified?'is-classified':'is-unclassified'}">${classified?'مصنف':'غير مصنف'}</span><div class="menu-row-actions">${needsReview?`<button class="secondary" type="button" data-menu-reviewed="${i}">تمت المراجعة</button>`:''}<button class="danger" type="button" data-menu-remove="${i}" aria-label="حذف الصنف">حذف الصنف</button></div></div>`}).join('')||'<p class="hint menu-empty">لا توجد أصناف في الفلتر ده.</p>';
 root.querySelectorAll('[data-menu-select]').forEach(x=>x.onchange=()=>{const i=Number(x.dataset.menuSelect);if(x.checked)menuSelectedIndexes.add(i);else menuSelectedIndexes.delete(i);updateMenuReviewStats()});
 root.querySelectorAll('[data-menu-name]').forEach(x=>x.oninput=()=>{menuDraft[Number(x.dataset.menuName)].name=x.value;updateMenuReviewStats()});
 root.querySelectorAll('[data-menu-price]').forEach(x=>x.oninput=()=>{menuDraft[Number(x.dataset.menuPrice)].price=x.value;updateMenuReviewStats()});
 root.querySelectorAll('[data-menu-description]').forEach(x=>x.oninput=()=>{menuDraft[Number(x.dataset.menuDescription)].description=x.value});
 root.querySelectorAll('[data-menu-size-name]').forEach(x=>x.oninput=()=>{const r=menuDraft[Number(x.dataset.menuSizeName)],j=Number(x.dataset.sizeIndex);r.sizes[j].name=x.value});
 root.querySelectorAll('[data-menu-size-price]').forEach(x=>x.oninput=()=>{const r=menuDraft[Number(x.dataset.menuSizePrice)],j=Number(x.dataset.sizeIndex);r.sizes[j].price=x.value});
 root.querySelectorAll('[data-menu-size-add]').forEach(x=>x.onclick=()=>{const r=menuDraft[Number(x.dataset.menuSizeAdd)];r.sizes=Array.isArray(r.sizes)?r.sizes:[];r.sizes.push({name:'',price:''});renderMenuRows()});
 root.querySelectorAll('[data-menu-size-remove]').forEach(x=>x.onclick=()=>{const r=menuDraft[Number(x.dataset.menuSizeRemove)];r.sizes.splice(Number(x.dataset.sizeIndex),1);renderMenuRows()});
 root.querySelectorAll('[data-menu-category]').forEach(x=>x.onchange=()=>{menuDraft[Number(x.dataset.menuCategory)].category=x.value;renderMenuRows()});
 root.querySelectorAll('[data-menu-suggest]').forEach(x=>x.onclick=()=>applyMenuCategorySuggestion(Number(x.dataset.menuSuggest)));
 root.querySelectorAll('[data-menu-reviewed]').forEach(x=>x.onclick=()=>{const row=menuDraft[Number(x.dataset.menuReviewed)];if(menuRowNeedsReview({...row,needsReview:false}))return toast('اكتب اسم المنتج وسعره أو راجع كل الأحجام وأسعارها الأول.');row.needsReview=false;renderMenuRows()});
 root.querySelectorAll('[data-menu-remove]').forEach(x=>x.onclick=()=>{const removed=Number(x.dataset.menuRemove);menuDraft.splice(removed,1);menuSelectedIndexes=new Set([...menuSelectedIndexes].filter(i=>i!==removed).map(i=>i>removed?i-1:i));renderMenuRows()});
 updateMenuReviewStats();$('menuReview').hidden=false}

function applyMenuBulkCategory(){const category=$('menuBulkCategory')?.value;if(!category)return toast('اختار القسم المطلوب.');const indexes=[...menuSelectedIndexes].filter(i=>i>=0&&i<menuDraft.length);if(!indexes.length)return toast('حدد صنفًا واحدًا على الأقل من القائمة.');indexes.forEach(i=>menuDraft[i].category=category);menuSelectedIndexes.clear();renderMenuRows();toast(`تم تصنيف ${indexes.length} صنف في «${category}».`)}
function selectVisibleMenuRows(checked){document.querySelectorAll('#menuRows [data-menu-select]').forEach(x=>{x.checked=checked;const i=Number(x.dataset.menuSelect);if(checked)menuSelectedIndexes.add(i);else menuSelectedIndexes.delete(i)});updateMenuReviewStats()}
function setMenuReviewFilter(value){menuReviewFilter=value||'all';renderMenuRows()}
async function prepareMenuImage(file){
 const bitmap=await createImageBitmap(file);
const maxSide=4200,scale=Math.min(1,maxSide/Math.max(bitmap.width,bitmap.height));
const canvas=document.createElement('canvas');
canvas.width=Math.max(1,Math.round(bitmap.width*scale));
canvas.height=Math.max(1,Math.round(bitmap.height*scale));
const ctx=canvas.getContext('2d',{alpha:false});
ctx.fillStyle='#fff';
ctx.fillRect(0,0,canvas.width,canvas.height);
ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
bitmap.close?.();
 let quality=.92,blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
while(blob&&blob.size>4.5*1024*1024&&quality>.68){quality-=.07;
blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality))}if(!blob)throw new Error('تعذر تجهيز الصورة. جرّب حفظها بصيغة JPG.');
if(blob.size>4.8*1024*1024)throw new Error('الصورة طويلة أو عالية الدقة جدًا. قلّل دقتها قليلًا ثم أعد المحاولة.');
return {file:new File([blob],(file.name||'menu').replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'}),width:canvas.width,height:canvas.height}
}
async function fileToBase64(file){return new Promise((resolve,reject)=>{const reader=new FileReader();
reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');
reader.onerror=()=>reject(new Error('تعذرت قراءة ملف الصورة'));
reader.readAsDataURL(file)})}
async function scanMenuImages(){const shopId=$('menuShop')?.value;
if(!shopId)return toast('اختار المطعم أولًا عشان أقرأ أقسام منيوه.');
await ensureShopSections(shopId);
const allowedCategories=shopCategories.filter(c=>c.shop_id===shopId).map(c=>c.name);
const files=[...($('menuImages').files||[])];
if(!files.length)return toast('اختار صورة واحدة على الأقل للمنيو.');
if(files.length>10)return toast('ارفع لحد 10 صفحات في المرة الواحدة.');
if(files.some(f=>!/^image\/(jpeg|png|webp|heic|heif)$/.test(f.type)))return toast('استخدم صور JPG أو PNG أو WebP أو HEIC.');
if(files.some(f=>f.size>20*1024*1024))return toast('حجم كل صفحة لازم يكون أقل من 20 ميجابايت.');
setBusy('scanMenu',true);
$('ocrStatus').textContent='جاري تجهيز صور المنيو الكاملة بدون قص…';
menuDraft=[];menuSelectedIndexes.clear();menuReviewFilter='all';const detectedMenuCategories=new Set();if($('menuReviewFilter'))$('menuReviewFilter').value='all';
try{for(let i=0;i<files.length;i++){ $('ocrStatus').textContent=`جاري تجهيز وقراءة الصفحة ${i+1} من ${files.length}…`;
const prepared=await prepareMenuImage(files[i]);
const imageBase64=await fileToBase64(prepared.file);
const {data,error}=await db.functions.invoke('parse-menu',{body:{imageBase64,mimeType:'image/jpeg',shopId}});
if(error){let detail=error.message||'تعذر الاتصال بخدمة قراءة المنيو';
try{const ctx=error.context;
if(ctx&&typeof ctx.json==='function'){const payload=await ctx.json();
if(payload?.error)detail=payload.error}}catch{}throw new Error(detail)}if(!data||!Array.isArray(data.items))throw new Error(data?.error||'الخدمة لم تُرجع أصنافًا. تأكد من نشر parse-menu على Supabase.');
(Array.isArray(data.categories)?data.categories:[]).forEach(name=>{const clean=String(name||'').trim().slice(0,80);if(clean&&clean!=='غير مصنف')detectedMenuCategories.add(clean)});menuDraft.push(...data.items.map(x=>{const sizes=Array.isArray(x.sizes)?x.sizes.map(v=>({name:String(v.name||''),price:v.price===null||v.price===undefined?'':String(v.price)})).filter(v=>v.name):[];const basePrice=x.price??(sizes[0]?.price??'');return {name:String(x.name||''),description:String(x.description||''),price:basePrice===null||basePrice===undefined?'':String(basePrice),sizes,category:String(x.category||'غير مصنف'),confidence:Number(x.confidence)||0,needsReview:!!x.needsReview||!x.name||(!(Number(basePrice)>0)&&!sizes.length)}}))}const detectedFromItems=menuDraft.map(x=>String(x.category||'').trim()).filter(x=>x&&x!=='غير مصنف');detectedFromItems.forEach(x=>detectedMenuCategories.add(x));if(detectedMenuCategories.size){const currentRows=shopCategories.filter(x=>x.shop_id===shopId),known=new Set(currentRows.map(x=>String(x.name||'').toLocaleLowerCase('ar'))),missing=[...detectedMenuCategories].filter(name=>!known.has(name.toLocaleLowerCase('ar')));if(missing.length){const maxOrder=Math.max(-1,...currentRows.map(x=>Number(x.sort_order)||0));const {error:categoryInsertError}=await db.from('w_shop_categories').insert(missing.map((name,i)=>({shop_id:shopId,name,parent_id:null,sort_order:maxOrder+i+1})));if(categoryInsertError)throw new Error('تمت قراءة الأقسام لكن تعذر إنشاؤها: '+categoryInsertError.message);await ensureShopSections(shopId)}}if(!menuDraft.length){menuDraft=[{name:'',price:'',confidence:0,needsReview:true}];
$('ocrStatus').textContent='لم يتم العثور على أصناف واضحة. أضفها أو صححها يدويًا.'}else{markPossibleMenuDuplicates();const duplicateCount=menuDraft.filter(x=>x.duplicateHint).length;$('ocrStatus').textContent=`تم استخراج ${menuDraft.length} صنف من ${files.length} صفحة.${duplicateCount?` يوجد ${duplicateCount} صنفًا في تكرارات محتملة؛ راجعها قبل الحفظ.`:''} راجع كل اسم وسعر قبل الحفظ.`}renderMenuRows()}catch(e){console.error('Gemini menu scan error:',e);
$('ocrStatus').textContent='فشل تحليل المنيو: '+(e.message||'خطأ غير معروف')+' — راجع إعداد parse-menu ومفتاح Gemini في Supabase.';
toast('مشكلة في قراءة المنيو: '+(e.message||''))}finally{setBusy('scanMenu',false)}}
function addMenuDraftRow(){menuDraft.push({name:'',description:'',price:'',sizes:[],category:'غير مصنف'});
renderMenuRows()}
async function saveMenuDraft(){const shop_id=$('menuShop').value;if(!shop_id)return toast('اختار المطعم أولًا.');await ensureShopSections(shop_id);const allowedCategories=new Set(shopCategories.filter(c=>c.shop_id===shop_id).map(c=>c.name));const rows=menuDraft.map(x=>{const rawSizes=(Array.isArray(x.sizes)?x.sizes:[]).map(v=>({name:String(v.name||'').trim(),price:Number(v.price)}));const sizes=rawSizes.filter(v=>v.name);const validSizes=rawSizes.every(v=>v.name&&Number.isFinite(v.price)&&v.price>0);return {shop_id,name:String(x.name||'').trim(),description:String(x.description||'').trim(),price:sizes.length?Number(sizes[0].price):Number(x.price),category:allowedCategories.has(x.category)?x.category:'غير مصنف',is_available:true,sizes,validSizes}});if(!rows.length||rows.some(x=>!x.name||!Number.isFinite(x.price)||x.price<=0||!x.validSizes))return toast('راجع أسماء المنتجات وأسعارها، وتأكد أن كل حجم له اسم وسعر صحيح.');if(menuDraft.some(menuRowNeedsReview))return toast('في منتجات لسه محتاجة مراجعة. راجعها واضغط «تمت المراجعة» قبل الحفظ.');setBusy('saveMenuItems',true);let saved=0,variantsSaved=0,failed=[];try{for(const row of rows){const {sizes,validSizes,...productPayload}=row;const {data,error}=await db.from('w_products').insert(productPayload).select('id').single();if(error){failed.push(`${row.name}: ${error.message}`);continue}saved++;if(sizes.length){const payload=sizes.map((v,i)=>({product_id:data.id,name:v.name,price:v.price,is_available:true,sort_order:i}));const variantResult=await db.from('w_product_variants').insert(payload);if(variantResult.error)failed.push(`${row.name} (الأحجام): ${variantResult.error.message}`);else variantsSaved+=payload.length}}}finally{setBusy('saveMenuItems',false)}if(failed.length){$('ocrStatus').textContent=`تم حفظ ${saved} منتج و${variantsSaved} حجم. تعذر حفظ بعض البيانات: ${failed.join(' | ')}`;toast('تم حفظ جزء من المنيو؛ راجع رسالة الحالة لإكمال العناصر المتبقية.');await refresh();await loadAdmin();return}menuDraft=[];menuSelectedIndexes.clear();$('menuRows').innerHTML='';$('menuReview').hidden=true;$('menuImages').value='';$('ocrStatus').textContent=`تم حفظ ${saved} منتج و${variantsSaved} حجم بنجاح.`;toast(`تمت إضافة ${saved} منتج${variantsSaved?` مع ${variantsSaved} حجم`:''}.`);await refresh();await loadAdmin()}

function syncMenuShopOptions(){const select=$('menuShop');
if(select)select.innerHTML=shops.filter(s=>s.is_active!==false).map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}


// Customer requests from a place not listed in the marketplace.
function captureCustomPlaceGps(kind){if(!navigator.geolocation)return toast('المتصفح لا يدعم تحديد الموقع.');
const button=$(kind==='pickup'?'customPlacePickupGps':'customDeliveryGps'),status=$(kind==='pickup'?'customPlacePickupLocationStatus':'customDeliveryLocationStatus');
if(button)button.disabled=true;
if(status)status.textContent='جارٍ تحديد موقعك…';
navigator.geolocation.getCurrentPosition(pos=>{const point={lat:pos.coords.latitude,lng:pos.coords.longitude};
if(kind==='pickup')customPlacePickupPoint=point;
else customDeliveryPoint=point;
if(status)status.textContent=`تم تسجيل الموقع بدقة تقريبية ${Math.round(pos.coords.accuracy)} متر.`;
if(button)button.disabled=false},err=>{if(status)status.textContent='تعذر تحديد الموقع. اسمح بإذن الموقع أو اكتب العنوان يدويًا.';
if(button)button.disabled=false;
toast(err.code===1?'اسمح للتطبيق باستخدام موقعك من إعدادات الهاتف.':'تعذر تحديد الموقع حاليًا.')},{enableHighAccuracy:true,timeout:12000,maximumAge:30000})}
function chooseProductAvailabilityPolicy(){return new Promise(resolve=>{document.getElementById('productAvailabilityPolicyModal')?.remove();const modal=document.createElement('div');modal.id='productAvailabilityPolicyModal';modal.className='product-availability-policy-overlay';modal.innerHTML=`<section class="product-availability-policy-dialog" role="dialog" aria-modal="true" aria-labelledby="productAvailabilityPolicyTitle"><div class="product-availability-policy-heading"><span class="product-availability-policy-icon">ⓘ</span><div><h3 id="productAvailabilityPolicyTitle">المنتج غير متوفر؟</h3><p>تحب المندوب يتصرف إزاي لو منتج مش موجود في المحل المرشّح؟</p></div></div><div class="product-availability-policy-options"><label class="product-availability-policy-option"><input type="radio" name="productAvailabilityPolicy" value="allow_alternative"><span class="product-availability-policy-copy"><b>يجيبه من محل بديل مباشرة</b><small>المندوب يشتري المنتج من محل تاني.</small></span></label><label class="product-availability-policy-option"><input type="radio" name="productAvailabilityPolicy" value="contact_first"><span class="product-availability-policy-copy"><b>يسألني الأول</b><small>يتواصل معايا وينتظر موافقتي قبل شراء البديل.</small></span></label></div><p id="productAvailabilityPolicyError" class="product-availability-policy-error" role="alert"></p><div class="product-availability-policy-actions"><button type="button" id="productAvailabilityPolicyCancel" class="secondary">رجوع</button><button type="button" id="productAvailabilityPolicyConfirm" class="primary">تأكيد</button></div></section>`;document.body.appendChild(modal);modal.querySelector('#productAvailabilityPolicyCancel').onclick=()=>{modal.remove();resolve(null)};modal.querySelector('#productAvailabilityPolicyConfirm').onclick=()=>{const selected=modal.querySelector('input[name="productAvailabilityPolicy"]:checked');if(!selected){modal.querySelector('#productAvailabilityPolicyError').textContent='اختار طريقة التعامل مع المنتج غير المتوفر.';return}modal.remove();resolve(selected.value)};});}
async function beginCategoryProductRequest(){
  restoreMarketplaceCart();
  if(marketplaceCart.length){showPage('cartPage');renderCart();return}
  const typedDetails=$('categoryRequestedProducts')?.value.trim()||'',sourceShop=categorySuggestedShops.find(sh=>sh.id===selectedCategorySuggestedShopId);
  const selectedSummary=marketplaceCart.map(item=>{const chosen=(Array.isArray(item.sizes)?item.sizes:[]).find(v=>v.name===item.sizeName);const shown=chosen?` (${chosen.name} — ${money(chosen.price)})`:item.price!=null?` (${money(item.price)})`:' (السعر غير محدد — يتم إبلاغ العميل بعد معرفة السعر)';const source=item.suggestedShopName?` — المحل المرشح: ${item.suggestedShopName}`:'';return `${item.name}${shown} — القسم: ${item.category||'غير محدد'}${item.sectionName?` / ${item.sectionName}`:''}${source}`}).join('\n');
  const details=[selectedSummary,typedDetails].filter(Boolean).join('\n'),preferred=$('categoryPreferredPlace')?.value.trim()||sourceShop?.name||'',file=$('categoryProductImage')?.files?.[0];
  if(details.length<3)return toast('اختار منتجًا أو اكتب اللي محتاجه الأول.');
  const hasProductsFromThisCategory=marketplaceCart.some(item=>item.category===active);
  const availabilityPolicy=homeServiceSettings.product_availability_notice_enabled&&!!sourceShop&&hasProductsFromThisCategory?(marketplaceCart.find(item=>item.category===active&&item.suggestedShopId)?.availabilityPolicy||await chooseProductAvailabilityPolicy()):'not_required';if(!availabilityPolicy)return;
  if(file){if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>5*1024*1024)return toast('الصورة لازم تكون JPG أو PNG أو WebP وبحد أقصى 5 ميجابايت.');try{categoryProductAttachmentUrl=await uploadImage(file,`custom-product-requests/${user?.id||'guest'}`)}catch(e){return toast('تعذر رفع صورة المنتج: '+(e.message||''))}}
  window.productAvailabilityPolicy=availabilityPolicy;window.productOnlyRequest=true;$('customPlaceName').value='طلب منتجات من الأقسام';$('customPlaceAddress').value=preferred;$('customPlaceDetails').value=`المنتجات المطلوبة من سلة الأقسام:\n${details}\nسياسة المنتج غير المتوفر: ${availabilityPolicy==='allow_alternative'?'يجيب المنتج من محل تاني.':availabilityPolicy==='contact_first'?'يسأل العميل الأول قبل ما يجيبه من محل تاني.':'لم يتم اختيار محل مرشح لهذا الطلب أو أن التنبيه متوقف من الإدارة.'}\nالمحل المفضل الحالي: ${preferred||'لم يحدد'}\nتم الاحتفاظ باختيارات المنتجات عبر الأقسام المختلفة.`;window.pendingEnjazServiceType='custom_place';showPage('customPlacePage')
}
async function submitCustomPlaceOrder(){if(window.productOnlyRequest&&window.productAvailabilityPolicy!=='not_required'&&!['allow_alternative','contact_first'].includes(window.productAvailabilityPolicy))return toast('لازم تختار طريقة التعامل مع المنتج غير المتوفر قبل إرسال الطلب.');if(!user)return toast('سجّل الدخول أولًا.');
let guestName='',guestPhone='';if(user.is_anonymous){guestName=$('guestServiceName')?.value.trim()||'';guestPhone=normalizeEgyptPhone($('guestServicePhone')?.value||'');if(guestName.length<3||!guestPhone)return toast('اكتب اسمك ورقم موبايل مصري صحيح لإرسال طلب الخدمة.');const {error:profileError}=await db.from('w_profiles').update({full_name:guestName,phone:guestPhone,updated_at:new Date().toISOString()}).eq('id',user.id);if(profileError)return toast('تعذر حفظ بيانات الضيف: '+profileError.message)}
const type=customServiceType,place_name=type==='custom_place'?$('customPlaceName').value.trim():type==='parcel'?'طرد':'مشوار',place_address=$('customPlaceAddress').value.trim(),details=$('customPlaceDetails').value.trim(),manualStops=$('customRequestStops')?.value.trim()||'',extraStops=[...document.querySelectorAll('[data-custom-station]')].map(x=>x.value.trim()).filter(Boolean),stops=[...extraStops,...(manualStops?[manualStops]:[])],delivery_address=$('customDeliveryAddress').value.trim();const order_details=[details,stops.length?`محطات / تعليمات إضافية: ${stops.map((x,i)=>`${i+2}) ${x}`).join(' — ')}`:''].filter(Boolean).join('\n');
if((type==='custom_place'&&place_name.length<2)||details.length<5||((type!=='custom_place'||(!customPlacePickupPoint&&!window.productOnlyRequest))&&place_address.length<3)||(!customDeliveryPoint&&delivery_address.length<5))return toast('اكتب عنوان الاستلام والتسليم أو اختارهما من الخريطة، واكتب تفاصيل الخدمة بشكل واضح.');
let attachment_url=categoryProductAttachmentUrl||null;const attachment=$('customRequestAttachment')?.files?.[0];if(!attachment_url&&attachment){try{attachment_url=await uploadImage(attachment,'service-requests')}catch(e){return toast(e.message||'تعذر رفع الصورة')}}
const payload={user_id:user.id,request_type:type,parcel_size:type==='parcel'?(document.querySelector('input[name=parcelSize]:checked')?.value||'small'):null,attachment_url,place_name,place_address,place_location:customPlacePickupPoint?{type:'Point',coordinates:[customPlacePickupPoint.lng,customPlacePickupPoint.lat]}:null,order_details,delivery_address,delivery_location:customDeliveryPoint?{type:'Point',coordinates:[customDeliveryPoint.lng,customDeliveryPoint.lat]}:null,status:'pending'};
const {error}=await db.from('w_custom_place_orders').insert(payload);
if(error)return toast('تعذر إرسال الطلب: '+error.message);
['customPlaceName','customPlaceAddress','customPlaceDetails','customRequestStops','customDeliveryAddress'].forEach(id=>{if($(id))$(id).value=''});if($('customExtraStations'))$('customExtraStations').innerHTML='';if($('customRequestAttachment'))$('customRequestAttachment').value='';
customPlacePickupPoint=customDeliveryPoint=null;if(window.productOnlyRequest){marketplaceCart=[];persistMarketplaceCart();categoryProductSelections={};syncCategoryProductSelections()}window.productOnlyRequest=false;window.productAvailabilityPolicy=null;categoryProductAttachmentUrl=null;
if($('customPlacePickupLocationStatus'))$('customPlacePickupLocationStatus').textContent='موقع الاستلام اختياري؛ يمكنك تسجيله من GPS إذا كنت في المكان.';
if($('customDeliveryLocationStatus'))$('customDeliveryLocationStatus').textContent='موقع التسليم اختياري؛ يمكنك تسجيله من GPS.';
toast(type==='parcel'?'تم إرسال طلب الطرد للإدارة لتحديد الرسوم.':type==='errand'?'تم إرسال طلب المشوار للإدارة للمراجعة.':'تم إرسال طلبك للإدارة لتحديد السعر ورسوم التوصيل.');
await loadMyCustomPlaces()}
async function loadMyCustomPlaces(){if(!user||!$('myCustomPlaces'))return;
const {data,error}=await db.from('w_custom_place_orders').select('id,request_type,parcel_size,attachment_url,place_name,order_details,status,items_total,delivery_fee,admin_note,courier_status,created_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(30);
$('myCustomPlaces').innerHTML=error?`<p class="hint">تعذر تحميل الطلبات: ${esc(error.message)}</p>`:(data||[]).map(x=>`<article class="order"><b>${esc(({parcel:'توصيل طرد',errand:'مشوار',custom_place:'اطلب من أي مكان'})[x.request_type]||'طلب خدمة')} · ${esc(x.place_name)}</b>${x.parcel_size?`<p>حجم الطرد: ${{small:'صغير',medium:'متوسط',large:'كبير'}[x.parcel_size]||esc(x.parcel_size)}</p>`:''}<p>${esc(x.order_details)}</p>${x.attachment_url?`<a href="${esc(x.attachment_url)}" target="_blank" rel="noopener">عرض الصورة المرفقة</a>`:''}<small>الحالة: ${({pending:'قيد مراجعة الإدارة',quoted:'تم تحديد السعر',accepted:'تم قبول العرض',rejected:'مرفوض',completed:'مكتمل'})[x.status]||esc(x.status)}${x.courier_status&&x.courier_status!=='unassigned'?' · المندوب: '+esc(({assigned:'تم إسناد المهمة',accepted:'قبل المهمة',picked_up:'استلم المهمة',delivered:'تم التسليم',cancelled:'ملغاة'})[x.courier_status]||x.courier_status):''}</small>${x.items_total!=null?`<p>قيمة الطلب: ${money(x.items_total)} · التوصيل: ${money(x.delivery_fee)} · الإجمالي: ${money(Number(x.items_total)+Number(x.delivery_fee||0))}</p>`:''}${x.admin_note?`<p class="hint">ملاحظة الإدارة: ${esc(x.admin_note)}</p>`:''}${x.status==='quoted'?`<button class="primary" data-accept-custom="${esc(x.id)}">قبول السعر</button><button class="secondary" data-reject-custom="${esc(x.id)}">رفض العرض</button>`:''}</article>`).join('')||'<p class="hint">لا توجد طلبات سابقة.</p>';
document.querySelectorAll('[data-accept-custom]').forEach(b=>b.onclick=()=>respondCustomQuote(b.dataset.acceptCustom,'accepted'));
document.querySelectorAll('[data-reject-custom]').forEach(b=>b.onclick=()=>respondCustomQuote(b.dataset.rejectCustom,'rejected'))}
async function respondCustomQuote(id,status){const {error}=await db.rpc('w_customer_respond_custom_place_order',{p_order_id:id,p_accept:status==='accepted'});
if(error)return toast('تعذر تحديث الرد: '+error.message);
toast(status==='accepted'?'تم قبول عرض السعر.':'تم رفض عرض السعر.');
await loadMyCustomPlaces()}
async function loadAdminCoupons(){if(profile?.role!=='admin'||!$('adminCouponList'))return;
const [r,shopsResult]=await Promise.all([db.from('w_coupons').select('id,code,discount_type,discount_value,max_discount,min_order_amount,usage_limit,per_customer_limit,used_count,is_active,starts_at,ends_at,shop_id').order('created_at',{ascending:false}).limit(100),db.from('w_shops').select('id,name').order('name')]);
if(r.error){$('adminCouponList').innerHTML=`<p class="hint">تعذر تحميل الكوبونات: ${esc(r.error.message)}</p>`;
return}if($('couponShopScope'))$('couponShopScope').innerHTML='<option value="">كل المتاجر</option>'+(shopsResult.data||[]).map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
$('adminCouponList').innerHTML=(r.data||[]).map(c=>`<article class="order"><b dir="ltr">${esc(c.code)}</b><p>${c.discount_type==='free_delivery'?`توصيل مجاني حتى ${money(c.discount_value)}`:c.discount_type==='percentage'?`خصم ${Number(c.discount_value)}٪`:`خصم ${money(c.discount_value)}`} · الحد الأدنى ${money(c.min_order_amount)} · المستخدم ${Number(c.used_count||0)}${c.usage_limit?` من ${c.usage_limit}`:' بلا حد إجمالي'}</p><small>${c.shop_id?'كوبون لمتجر محدد':'كل المتاجر'} · ${c.per_customer_limit?`حد العميل ${c.per_customer_limit}`:'دون حد فردي'} · ${c.is_active?'مفعّل':'موقوف'}${c.ends_at?' · ينتهي '+new Date(c.ends_at).toLocaleString('ar-EG'):''}</small><button class="secondary" data-coupon-edit="${esc(c.id)}">تعديل</button><button class="secondary" data-coupon-toggle="${esc(c.id)}" data-next="${!c.is_active}">${c.is_active?'إيقاف الكوبون':'تفعيل الكوبون'}</button></article>`).join('')||'<p class="hint">لا توجد كوبونات حتى الآن.</p>';
document.querySelectorAll('[data-coupon-edit]').forEach(b=>b.onclick=()=>editAdminCoupon(b.dataset.couponEdit));
document.querySelectorAll('[data-coupon-toggle]').forEach(b=>b.onclick=async()=>{const {error}=await db.from('w_coupons').update({is_active:b.dataset.next==='true'}).eq('id',b.dataset.couponToggle);
if(error)return toast('تعذر تحديث الكوبون: '+error.message);
toast('تم تحديث حالة الكوبون.');
await loadAdminCoupons()})}
function syncAdminCouponTypeUI(){const type=$('couponNewType')?.value,lab=$('couponNewValue')?.closest('label'),max=$('couponNewMax')?.closest('label');if(lab){const span=lab.querySelector('span');if(span)span.textContent=type==='free_delivery'?'الحد الأقصى للتوصيل الذي يغطيه الكوبون (جنيه)': 'قيمة الخصم';else lab.childNodes[0].textContent=type==='free_delivery'?'الحد الأقصى للتوصيل الذي يغطيه الكوبون (جنيه)':'قيمة الخصم'}if(max){max.hidden=type==='free_delivery';$('couponNewMax').value=type==='free_delivery'?'':$('couponNewMax').value}}
async function editAdminCoupon(id){const {data,error}=await db.from('w_coupons').select('*').eq('id',id).single();
if(error)return toast('تعذر تحميل الكوبون: '+error.message);
await loadAdminCoupons();
$('couponNewCode').value=data.code;
$('couponNewType').value=data.discount_type;
$('couponNewValue').value=data.discount_value;
syncAdminCouponTypeUI();
$('couponNewMax').value=data.max_discount??'';
$('couponNewMin').value=data.min_order_amount??0;
$('couponNewLimit').value=data.usage_limit??'';
$('couponNewPerCustomer').value=data.per_customer_limit??'';
$('couponNewStarts').value=data.starts_at?new Date(data.starts_at).toLocaleString('sv-SE').replace(' ','T').slice(0,16):'';
$('couponNewEnds').value=data.ends_at?new Date(data.ends_at).toLocaleString('sv-SE').replace(' ','T').slice(0,16):'';
$('couponShopScope').value=data.shop_id||'';
editingCouponId=id;
$('createAdminCoupon').textContent='حفظ تعديل الكوبون';
$('cancelCouponEdit').hidden=false;
$('couponNewCode').scrollIntoView({behavior:'smooth',block:'center'})}
function cancelCouponEdit(){editingCouponId=null;
['couponNewCode','couponNewValue','couponNewMax','couponNewLimit','couponNewPerCustomer','couponNewStarts','couponNewEnds'].forEach(id=>$(id).value='');
$('couponNewMin').value='0';
$('couponNewType').value='percentage';
syncAdminCouponTypeUI();
$('couponShopScope').value='';
$('createAdminCoupon').textContent='إنشاء الكوبون';
$('cancelCouponEdit').hidden=true}
async function createAdminCoupon(){if(profile?.role!=='admin')return;
const code=$('couponNewCode').value.trim().toUpperCase(),discount_type=$('couponNewType').value,discount_value=Number($('couponNewValue').value),max_discount=$('couponNewMax').value===''?null:Number($('couponNewMax').value),min_order_amount=Number($('couponNewMin').value||0),usage_limit=$('couponNewLimit').value===''?null:Number($('couponNewLimit').value),per_customer_limit=$('couponNewPerCustomer').value===''?null:Number($('couponNewPerCustomer').value),starts_at=$('couponNewStarts').value?new Date($('couponNewStarts').value).toISOString():null,ends_at=$('couponNewEnds').value?new Date($('couponNewEnds').value).toISOString():null,shop_id=$('couponShopScope').value||null;
if(!/^[A-Z0-9_-]{3,40}$/.test(code)||!Number.isFinite(discount_value)||discount_value<=0||(discount_type==='percentage'&&discount_value>100)||!Number.isFinite(min_order_amount)||min_order_amount<0||(max_discount!==null&&(!Number.isFinite(max_discount)||max_discount<0))||(usage_limit!==null&&(!Number.isInteger(usage_limit)||usage_limit<1))||(per_customer_limit!==null&&(!Number.isInteger(per_customer_limit)||per_customer_limit<1))||(starts_at&&ends_at&&new Date(ends_at)<=new Date(starts_at)))return toast('راجع كود الكوبون وقيمة الخصم والحدود والتواريخ.');
setBusy('createAdminCoupon',true);
const payload={code,discount_type,discount_value,max_discount:discount_type==='free_delivery'?null:max_discount,min_order_amount,usage_limit,per_customer_limit,starts_at,ends_at,shop_id};
const result=editingCouponId?await db.from('w_coupons').update(payload).eq('id',editingCouponId):await db.from('w_coupons').insert({...payload,created_by:user.id,is_active:true});
setBusy('createAdminCoupon',false);
if(result.error)return toast((editingCouponId?'تعذر تعديل':'تعذر إنشاء')+' الكوبون: '+result.error.message);
const wasEditing=!!editingCouponId;
cancelCouponEdit();
toast(wasEditing?'تم تعديل الكوبون بنجاح.':'تم إنشاء الكوبون بنجاح.');
await loadAdminCoupons()}
async function openCourierWhatsAppForCustomPlace(orderId,courierId,preopened=null){const popup=preopened||window.open('about:blank','_blank');try{const courier=(window._couriers||[]).find(c=>c.id===courierId),phone=normalizeWhatsAppPhone(courier?.phone);if(!phone)throw new Error('رقم واتساب المندوب غير مسجل.');const {data:o,error}=await db.from('w_custom_place_orders').select('*').eq('id',orderId).single();if(error||!o)throw new Error(error?.message||'تعذر تحميل تفاصيل المهمة.');const customerResult=o.user_id?await db.from('w_profiles').select('full_name,phone').eq('id',o.user_id).maybeSingle():{data:null};const customer=customerResult.data||{};const typeLabel=({parcel:'توصيل طرد',errand:'مشوار',custom_place:'اطلب من أي مكان',buy_for_me:'اشتريلي حاجة'})[o.request_type]||'طلب خدمة';const message=[`مهمة جديدة من إنجاز — ${typeLabel}`,`رقم المهمة: #${orderCode(o.id)}`,`العميل: ${customer.full_name||'غير مسجل'}`,`هاتف العميل: ${customer.phone||'غير مسجل'}`,`مكان الاستلام: ${o.place_name||'غير محدد'}`,`عنوان الاستلام: ${o.place_address||'غير محدد'}`,`تفاصيل المهمة: ${o.order_details||'—'}`,o.parcel_size?`حجم الطرد: ${o.parcel_size}`:'',`عنوان التسليم: ${o.delivery_address||'غير محدد'}`,`قيمة المنتجات: ${o.items_total==null?'—':money(o.items_total)}`,`رسوم التوصيل: ${o.delivery_fee==null?'—':money(o.delivery_fee)}`,`الإجمالي: ${money(Number(o.items_total||0)+Number(o.delivery_fee||0))}`].filter(Boolean).join('\n');const url=`https://wa.me/${phone}?text=${encodeURIComponent(message)}`;if(popup&&!popup.closed)popup.location.href=url;else window.open(url,'_blank','noopener');return true}catch(e){if(popup&&!popup.closed)popup.close();toast(e.message||'تعذر فتح واتساب للمندوب.');return false}}
async function loadAdminCustomPlaces(){if(profile?.role!=='admin')return;
const {data,error}=await db.from('w_custom_place_orders').select('*').order('created_at',{ascending:false}).limit(100);
if(error){$('adminCustomPlaces').innerHTML=`<p class="hint">تعذر تحميل الطلبات: ${esc(error.message)}</p>`;
return}$('adminCustomPlaces').innerHTML=(data||[]).map(x=>`<article class="order"><b>${esc(({parcel:'توصيل طرد',errand:'مشوار',custom_place:'اطلب من أي مكان',buy_for_me:'اشتريلي حاجة'})[x.request_type]||'طلب خدمة')} — ${esc(x.place_name||'')}</b><p>${esc(x.order_details||'')}</p>${x.attachment_url?`<a href="${esc(x.attachment_url)}" target="_blank" rel="noopener">عرض الصورة المرفقة</a>`:''}<small>العميل: ${esc(x.user_id)} · ${new Date(x.created_at).toLocaleString('ar-EG')} · الحالة: ${esc(x.status)}</small>${x.status==='pending'?`<div class="two"><label>قيمة المنتجات<input type="number" min="0" step="0.01" data-custom-total="${esc(x.id)}"></label><label>رسوم التوصيل<input type="number" min="0" step="0.01" data-custom-fee="${esc(x.id)}"></label></div><label>ملاحظة للعميل<input data-custom-note="${esc(x.id)}" maxlength="300"></label><button class="primary" data-quote-custom="${esc(x.id)}">إرسال عرض السعر</button><button class="danger" data-decline-custom="${esc(x.id)}">رفض الطلب</button>`:`<p>قيمة المنتجات: ${x.items_total==null?'—':money(x.items_total)} · التوصيل: ${x.delivery_fee==null?'—':money(x.delivery_fee)}</p>${x.status==='accepted'?`<label>إسناد للمندوب<select data-custom-courier="${esc(x.id)}"><option value="">اختار المندوب</option>${(window._couriers||[]).map(c=>`<option value="${esc(c.id)}" ${x.assigned_courier_id===c.id?'selected':''}>${esc(c.full_name||c.phone||'مندوب')}</option>`).join('')}</select></label><button type="button" class="secondary" data-custom-assign="${esc(x.id)}">تعيين وإرسال واتساب</button>${x.assigned_courier_id?`<button type="button" class="secondary" data-custom-whatsapp="${esc(x.id)}" data-courier-id="${esc(x.assigned_courier_id)}">إعادة إرسال تفاصيل المهمة واتساب</button>`:''}<button class="primary" data-complete-custom="${esc(x.id)}">تأكيد إكمال الطلب بعد التسليم</button>`:''}`}</article>`).join('')||'<p class="hint">لا توجد طلبات.</p>';
document.querySelectorAll('[data-custom-assign]').forEach(b=>b.onclick=async()=>{const id=b.dataset.customAssign,courierId=document.querySelector(`[data-custom-courier=\"${CSS.escape(id)}\"]`)?.value;if(!courierId)return toast('اختار المندوب الأول.');const popup=window.open('about:blank','_blank');const {error}=await db.rpc('w_admin_assign_custom_place_courier',{p_order_id:id,p_courier_id:courierId});if(error){if(popup&&!popup.closed)popup.close();return toast('تعذر إسناد المهمة: '+error.message)}toast('تم إسناد المهمة. اضغط إرسال داخل واتساب لإبلاغ المندوب.');await openCourierWhatsAppForCustomPlace(id,courierId,popup);await loadAdminCustomPlaces()});
document.querySelectorAll('[data-custom-whatsapp]').forEach(b=>b.onclick=()=>{const popup=window.open('about:blank','_blank');openCourierWhatsAppForCustomPlace(b.dataset.customWhatsapp,b.dataset.courierId,popup)});
document.querySelectorAll('[data-quote-custom]').forEach(b=>b.onclick=async()=>{const id=b.dataset.quoteCustom,total=Number(document.querySelector(`[data-custom-total="${CSS.escape(id)}"]`)?.value),fee=Number(document.querySelector(`[data-custom-fee="${CSS.escape(id)}"]`)?.value),note=document.querySelector(`[data-custom-note="${CSS.escape(id)}"]`)?.value.trim()||null;
if(!Number.isFinite(total)||total<0||!Number.isFinite(fee)||fee<0)return toast('اكتب قيمة المنتجات ورسوم التوصيل بشكل صحيح.');
const {error}=await db.rpc('w_admin_quote_custom_place_order',{p_order_id:id,p_items_total:total,p_delivery_fee:fee,p_note:note});
if(error)return toast('تعذر إرسال عرض السعر: '+error.message);
toast('تم إرسال عرض السعر للعميل.');
await loadAdminCustomPlaces()});
document.querySelectorAll('[data-decline-custom]').forEach(b=>b.onclick=async()=>{const reason=prompt('سبب الرفض');
if(!reason?.trim())return;
const {error}=await db.rpc('w_admin_reject_custom_place_order',{p_order_id:b.dataset.declineCustom,p_note:reason});
if(error)return toast(error.message);
await loadAdminCustomPlaces()});
document.querySelectorAll('[data-complete-custom]').forEach(b=>b.onclick=async()=>{if(!confirm('تأكدت إن الطلب اتنفذ واتسلّم للعميل؟'))return;
const {error}=await db.rpc('w_admin_complete_custom_place_order',{p_order_id:b.dataset.completeCustom,p_note:null});
if(error)return toast('تعذر إكمال الطلب: '+error.message);
toast('تم إكمال الطلب وإرسال إشعار للعميل.');
await loadAdminCustomPlaces()})}
// Wallet top-ups: transfer first, then upload proof for manual admin review.
async function submitWalletTopup(){if(!user)return toast('سجّل الدخول أولًا.');
const amount=Number($('topupAmount').value),payment_method=$('topupMethod').value,transfer_reference=$('topupReference').value.trim(),file=$('topupProof').files?.[0];
if(!Number.isFinite(amount)||amount<=0||transfer_reference.length<3||!file)return toast('اكتب مبلغًا صحيحًا ورقم العملية وارفع صورة الإثبات.');
const account=paymentAccountFor(payment_method);
if(!account?.enabled||!account?.account)return toast('طريقة التحويل غير مفعّلة أو بياناتها غير مكتملة. اختار طريقة أخرى أو تواصل مع الإدارة.');
if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>5*1024*1024)return toast('الصورة لازم تكون JPG أو PNG أو WebP وأقل من 5 ميجابايت.');
let proofPath=null;
try{proofPath=await uploadPrivateImage(file,`wallet-topups/${user.id}`);
const {error}=await db.from('w_wallet_topups').insert({user_id:user.id,amount,payment_method,transfer_reference,proof_image_url:proofPath,status:'pending'});
if(error){if(error.code)await db.storage.from('enjaz-private').remove([proofPath]);
throw error}$('topupAmount').value=$('topupReference').value='';
$('topupProof').value='';
toast('تم إرسال طلب الشحن للمراجعة اليدوية.');
await loadMyTopups()}catch(e){toast('تعذر إرسال طلب الشحن: '+(e.message||e))}}
async function loadMyTopups(){if(!user)return;
const [b,r]=await Promise.all([db.rpc('w_wallet_balance',{p_user_id:user.id}),db.from('w_wallet_topups').select('amount,payment_method,status,admin_note,created_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(20)]);
if($('topupBalance'))$('topupBalance').textContent=`رصيد المحفظة الحالي: ${money(b.error?0:b.data)}`;
if($('topupInstructions')){const x=paymentAccountFor($('topupMethod')?.value||'instapay');
$('topupInstructions').innerHTML=x?.enabled&&x?.account?`حوّل إلى: <b dir="ltr">${esc(x.account)}</b> — ${esc(x.name||'إنجاز')} ${$('topupMethod')?.value==='instapay'&&safeInstaPayShareLink(paymentSettings?.instapay_link)?`<a class="primary full instapay-open-link" href="${esc(safeInstaPayShareLink(paymentSettings.instapay_link))}" target="_blank" rel="noopener noreferrer">فتح التحويل في InstaPay ↗</a>`:''} <button type="button" class="secondary" id="copyTopupAccount">نسخ البيانات</button>`:'بيانات التحويل غير مفعّلة حاليًا. راجع الإدارة.';
const c=$('copyTopupAccount');
if(c)c.onclick=()=>navigator.clipboard?.writeText(x.account).then(()=>toast('تم نسخ بيانات التحويل')).catch(()=>toast('تعذر النسخ على هذا المتصفح'))}if($('myTopups'))$('myTopups').innerHTML=r.error?`<p class="hint">${esc(r.error.message)}</p>`:(r.data||[]).map(x=>`<div class="admin-row"><b>${money(x.amount)} · ${paymentMethodLabel(x.payment_method)}</b><span>${x.status==='approved'?'مقبول':x.status==='rejected'?'مرفوض':'قيد المراجعة'}</span><small>${esc(x.admin_note||'')} · ${new Date(x.created_at).toLocaleString('ar-EG')}</small></div>`).join('')||'<p class="hint">لا توجد طلبات شحن.</p>'}
async function loadWalletReviews(){if(profile?.role!=='admin')return;
const [a,b]=await Promise.all([db.from('w_wallet_topups').select('*').eq('status','pending').order('created_at',{ascending:true}),db.from('w_courier_wallet_transfers').select('*').eq('status','pending').order('created_at',{ascending:true})]);
const topupRows=await Promise.all((a.data||[]).map(async x=>({...x,proof_preview:await signedPrivateImage(x.proof_image_url)})));
$('walletTopupReviews').innerHTML=a.error?`<p class="hint">${esc(a.error.message)}</p>`:topupRows.map(x=>`<article class="order"><b>شحن محفظة · ${money(x.amount)}</b><p>${esc(x.payment_method)} · ${esc(x.transfer_reference||'')}</p>${x.proof_preview?`<a href="${esc(x.proof_preview)}" target="_blank" rel="noopener"><img class="payment-proof-preview" src="${esc(x.proof_preview)}" alt="إثبات التحويل"></a>`:'<p class="hint">صورة الإثبات غير متاحة.</p>'}<div class="two"><button class="primary" data-review-topup="${esc(x.id)}" data-approve="true">موافقة</button><button class="danger" data-review-topup="${esc(x.id)}" data-approve="false">رفض</button></div></article>`).join('')||'<p class="hint">لا توجد طلبات شحن معلقة.</p>';
document.querySelectorAll('[data-review-topup]').forEach(b=>b.onclick=async()=>{const note=prompt('ملاحظة الإدارة (اختياري)')||'';
const {error}=await db.rpc('w_admin_review_wallet_topup',{p_topup_id:b.dataset.reviewTopup,p_approve:b.dataset.approve==='true',p_note:note});
if(error)return toast('تعذر مراجعة طلب الشحن: '+error.message);
toast('تم تحديث طلب الشحن.');
await loadWalletReviews()});
$('courierSettlementReviews').innerHTML=b.error?`<p class="hint">${esc(b.error.message)}</p>`:(b.data||[]).map(x=>`<article class="order"><b>تسوية مندوب · ${money(x.amount)}</b><p>مندوب: ${esc(x.courier_id)} · ${esc(x.note||'')}</p><div class="two"><button class="primary" data-review-settlement="${esc(x.id)}" data-approve="true">اعتماد التسوية</button><button class="danger" data-review-settlement="${esc(x.id)}" data-approve="false">رفض</button></div></article>`).join('')||'<p class="hint">لا توجد تسويات معلقة.</p>';
document.querySelectorAll('[data-review-settlement]').forEach(b=>b.onclick=async()=>{const note=prompt('ملاحظة الإدارة (اختياري)')||'';
const {error}=await db.rpc('w_admin_review_courier_transfer',{p_transfer_id:b.dataset.reviewSettlement,p_approve:b.dataset.approve==='true',p_note:note});
if(error)return toast('تعذر مراجعة التسوية: '+error.message);
toast('تم تحديث التسوية.');
await loadWalletReviews()})}
async function submitCourierSettlement(){if(!user||profile?.role!=='courier')return;
const amount=Number($('courierSettlementAmount').value),note=$('courierSettlementNote').value.trim();
if(!Number.isFinite(amount)||amount<=0)return toast('اكتب مبلغًا صحيحًا.');
const {error}=await db.rpc('w_courier_transfer_to_admin',{p_amount:amount,p_note:note});
if(error)return toast('تعذر إرسال التسوية: '+error.message);
$('courierSettlementAmount').value=$('courierSettlementNote').value='';
toast('تم إرسال طلب التسوية للإدارة.');
await loadCourierSettlementInfo()}
async function loadCourierSettlementInfo(){if(!user||profile?.role!=='courier')return;
const [bal,h]=await Promise.all([db.rpc('w_courier_available_balance'),db.from('w_courier_wallet_transfers').select('amount,status,note,admin_note,created_at').eq('courier_id',user.id).order('created_at',{ascending:false}).limit(20)]);
$('courierCashBalance').textContent=bal.error?'تعذر حساب العهدة: '+bal.error.message:`العهدة المتاحة للتسوية: ${money(bal.data)}`;
$('courierSettlementHistory').innerHTML=h.error?`<p class="hint">${esc(h.error.message)}</p>`:(h.data||[]).map(x=>`<div class="admin-row"><b>${money(x.amount)}</b><span>${x.status==='approved'?'معتمدة':x.status==='rejected'?'مرفوضة':'معلقة'}</span><small>${esc(x.note||'')} ${esc(x.admin_note||'')}</small></div>`).join('')||'<p class="hint">لا توجد تسويات سابقة.</p>'}


let homeOfferBannerSettings={image_fit:'cover',position_x:50,position_y:50,zoom:100,image_height:675,border_radius:14,width_percent:100,placement:'after_categories'};
function homeOfferBannerRatio(){const h=Number(homeOfferBannerSettings.image_height);return h===400?'3 / 1':h===900?'4 / 3':h===1200?'1 / 1':'16 / 9'}
function applyHomeOfferBannerPreview(){const s=homeOfferBannerSettings,img=$('homeOfferBannerPreviewImage'),box=$('homeOfferBannerPreview'),ratio=homeOfferBannerRatio();if(img){img.style.objectFit=s.image_fit;img.style.objectPosition=`${s.position_x}% ${s.position_y}%`;img.style.transform=`scale(${s.zoom/100})`;img.style.borderRadius=`${s.border_radius}px`}if(box){box.style.height='auto';box.style.aspectRatio=ratio;box.style.width=`${s.width_percent||100}%`;box.style.marginInline='auto'}const live=$('homeOffersWrap');if(live){live.style.width=`${s.width_percent||100}%`;live.style.marginInline='auto';const categories=$('categories');s.placement='after_categories';if(categories?.parentElement)categories.insertAdjacentElement('afterend',live)}['X','Y','Zoom','Width'].forEach(k=>{const el=$(`homeOfferBanner${k}Value`);if(el)el.textContent=(k==='X'?s.position_x:k==='Y'?s.position_y:k==='Zoom'?s.zoom:s.width_percent)+'%'})}
function fillHomeOfferBannerForm(){const s=homeOfferBannerSettings;s.placement='after_categories';[['Fit',s.image_fit],['X',s.position_x],['Y',s.position_y],['Zoom',s.zoom],['Height',s.image_height],['Radius',s.border_radius],['Width',s.width_percent],['Placement',s.placement]].forEach(([k,v])=>{const el=$(`homeOfferBanner${k}`);if(el)el.value=v});applyHomeOfferBannerPreview()}
async function loadHomeOfferBannerSettings(){if(!db)return;const {data,error}=await db.from('w_home_offer_banner_settings').select('*').eq('id','main').maybeSingle();if(!error&&data)homeOfferBannerSettings={...homeOfferBannerSettings,...data};const storedHeight=Number(homeOfferBannerSettings.image_height);homeOfferBannerSettings.image_height=[400,675,900,1200].includes(storedHeight)?storedHeight:675;fillHomeOfferBannerForm();if($('homeOfferBannerStatus'))$('homeOfferBannerStatus').textContent=error?'تعذر تحميل إعدادات البانر: '+error.message:'الإعدادات جاهزة.'}
async function saveHomeOfferBannerSettings(){if(profile?.role!=='admin'||!user)return toast('غير مصرح بحفظ إعدادات البانر.');const s=homeOfferBannerSettings;const row={id:'main',image_fit:s.image_fit,position_x:s.position_x,position_y:s.position_y,zoom:s.zoom,image_height:s.image_height,border_radius:s.border_radius,width_percent:s.width_percent||100,placement:'after_categories',updated_by:user.id,updated_at:new Date().toISOString()};const status=$('homeOfferBannerStatus');if(status)status.textContent='جارٍ الحفظ...';const {error}=await db.from('w_home_offer_banner_settings').upsert(row,{onConflict:'id'});if(error){if(status)status.textContent='تعذر الحفظ: '+error.message;return toast('تعذر حفظ إعدادات البانر: '+error.message)}if(status)status.textContent='تم حفظ شكل صور بانر العروض للعملاء.';toast('تم حفظ شكل صور بانر العروض.')}
function initHomeOfferBannerEditor(){['Fit','X','Y','Zoom','Height','Radius','Width','Placement'].forEach(k=>{$(`homeOfferBanner${k}`)?.addEventListener('input',()=>{const s=homeOfferBannerSettings;s.image_fit=$('homeOfferBannerFit').value;s.position_x=Number($('homeOfferBannerX').value);s.position_y=Number($('homeOfferBannerY').value);s.zoom=Number($('homeOfferBannerZoom').value);s.image_height=Number($('homeOfferBannerHeight').value);s.border_radius=Number($('homeOfferBannerRadius').value);s.width_percent=Number($('homeOfferBannerWidth').value)||100;s.placement='after_categories';applyHomeOfferBannerPreview()})});$('homeOfferBannerTestImage')?.addEventListener('change',()=>{const f=$('homeOfferBannerTestImage').files?.[0];if(!f)return;const img=$('homeOfferBannerPreviewImage');img.src=URL.createObjectURL(f);img.hidden=false});
// Direct finger/mouse dragging moves the crop itself and keeps the position sliders in sync.
const preview=$('homeOfferBannerPreview');let drag=null;if(preview){preview.addEventListener('pointerdown',e=>{if(e.target?.id!=='homeOfferBannerPreviewImage')return;drag={x:e.clientX,y:e.clientY,px:Number(homeOfferBannerSettings.position_x)||50,py:Number(homeOfferBannerSettings.position_y)||50};preview.setPointerCapture?.(e.pointerId);e.preventDefault()});preview.addEventListener('pointermove',e=>{if(!drag)return;const r=preview.getBoundingClientRect();homeOfferBannerSettings.position_x=Math.max(0,Math.min(100,drag.px-(e.clientX-drag.x)/Math.max(1,r.width)*100));homeOfferBannerSettings.position_y=Math.max(0,Math.min(100,drag.py-(e.clientY-drag.y)/Math.max(1,r.height)*100));$('homeOfferBannerX').value=Math.round(homeOfferBannerSettings.position_x);$('homeOfferBannerY').value=Math.round(homeOfferBannerSettings.position_y);applyHomeOfferBannerPreview()});const stop=()=>{drag=null};preview.addEventListener('pointerup',stop);preview.addEventListener('pointercancel',stop)}
$('saveHomeOfferBannerSettings')?.addEventListener('click',saveHomeOfferBannerSettings)}

// Restaurant offers are separate from coupons and marketing campaigns.
function offerCategoryMatches(product,category){if(!product||!category)return false;const value=String(product.category||'غير مصنف');return value===String(category)||splitShopSection(value).parent===String(category)}
function activeShopOfferForProduct(product){if(!product)return null;const now=Date.now();return shopOffers.filter(o=>String(o.shop_id)===String(product.shop_id)&&o.status==='approved'&&o.is_active!==false&&(!o.starts_at||new Date(o.starts_at).getTime()<=now)&&(!o.ends_at||new Date(o.ends_at).getTime()>now)&&(o.product_id?String(o.product_id)===String(product.id):o.category_name?offerCategoryMatches(product,o.category_name):!!o.applies_to_all)&&Number(o.discount_value)>0).sort((a,b)=>Number(!!b.product_id)-Number(!!a.product_id)||Number(!!b.category_name)-Number(!!a.category_name))[0]||null}
function discountedProductPrice(product,basePrice){const offer=activeShopOfferForProduct(product),base=Number(basePrice);if(!offer||!Number.isFinite(base)||base<0||!Number(offer.discount_value))return {price:base,original:base,offer:null};const discount=offer.discount_type==='percent'?base*Math.min(100,Number(offer.discount_value))/100:Math.min(base,Number(offer.discount_value));return {price:Math.max(0,Math.round((base-discount)*100)/100),original:base,offer}}
function ensureOfferCategoryControl(prefix,rows){const product=$(prefix+'Product');if(!product)return;let wrap=$(prefix+'CategoryWrap'),select=$(prefix+'Category');if(!wrap){wrap=document.createElement('label');wrap.id=prefix+'CategoryWrap';wrap.className='offer-category-target';wrap.style.cssText='display:block;margin-top:9px';wrap.innerHTML='<span style="display:block;margin-bottom:5px">أو العرض على قسم كامل</span><select id="'+prefix+'Category" style="width:100%"><option value="">بدون تحديد قسم</option></select>';product.insertAdjacentElement('afterend',wrap);select=$(prefix+'Category');select.addEventListener('change',()=>{if(select.value)product.value='';});product.addEventListener('change',()=>{if(product.value&&select)select.value='';});}const shopId=prefix==='merchantOffer'?merchantShop?.id:$('adminOfferShop')?.value;const categories=(rows||shopCategories).filter(c=>String(c.shop_id)===String(shopId));select.innerHTML='<option value="">بدون تحديد قسم</option>'+categories.map(c=>`<option value="${esc(c.name)}">${esc(c.name.replace(SECTION_PATH_SEP,' / '))}</option>`).join('');}
function offerStatusAr(x){return x.status==='approved'?'معتمد':x.status==='rejected'?'مرفوض':'بانتظار المراجعة'}
function offerDiscountText(x){return x.discount_value?`خصم ${Number(x.discount_value)}${x.discount_type==='percent'?'٪':' جنيه'}`:'بدون خصم'}
function offerCard(x,admin=false){const shop=shops.find(s=>s.id===x.shop_id),product=x.product_id?products.find(p=>p.id===x.product_id):null;
return `<article class="offer-card">${x.image_url?`<img src="${esc(x.image_url)}" alt="${esc(x.title||'عرض المطعم')}" loading="lazy">`:''}<div class="offer-card-copy"><b>${esc(x.title||'عرض من المطعم')}</b><small>${esc(shop?.name||(x.shop_id?'مطعم':'عرض عام من إنجاز'))}</small>${x.product_id?`<small>العرض على المنتج: ${esc(product?.name||'منتج محدد')}</small>`:x.category_name?`<small>العرض على القسم: ${esc(String(x.category_name).replace(SECTION_PATH_SEP,' / '))}</small>`:''}<strong>${esc(offerDiscountText(x))}</strong>${x.description?`<p>${esc(x.description)}</p>`:''}${admin?`<small>الحالة: ${offerStatusAr(x)} · ${x.is_active?'مفعّل':'موقوف'}</small>${x.rejection_reason?`<small>سبب الرفض: ${esc(x.rejection_reason)}</small>`:''}<div class="offer-actions"><button class="secondary" data-offer-edit="${esc(x.id)}">تعديل</button>${x.status!=='approved'?`<button class="primary" data-offer-approve="${esc(x.id)}">اعتماد</button>`:''}<button class="secondary" data-offer-reject="${esc(x.id)}">رفض</button><button class="secondary" data-offer-toggle="${esc(x.id)}" data-next="${!x.is_active}">${x.is_active?'إيقاف':'تفعيل'}</button><button class="secondary" data-offer-banner="${esc(x.id)}" data-next="${x.show_in_banner===false}">${x.show_in_banner===false?'إظهار في البانر':'إخفاء من البانر'}</button><button class="danger" data-offer-delete="${esc(x.id)}">حذف</button></div>`:x.shop_id?`<button class="primary" data-offer-shop="${esc(x.shop_id)}">شوف المطعم</button>`:''}</div></article>`}
function homeShopOfferCard(x){
const shop=shops.find(s=>s.id===x.shop_id),product=x.product_id?products.find(p=>p.id===x.product_id):null;
const discount=x.discount_value?`خصم ${Number(x.discount_value)}${x.discount_type==='percent'?'٪':' جنيه'}`:'';
const title=x.title||'عرض خاص',showText=!!(x.description||x.title&&!['عرض خاص','خصم خاص'].includes(x.title));
return `<article class="offer-card home-offer-card" ${x.shop_id?`role="button" tabindex="0" data-offer-shop="${esc(x.shop_id)}" data-offer-product="${esc(x.product_id||'')}" data-offer-category="${esc(x.category_name||'')}"`:'role="article"'}><div class="home-offer-image" style="--enjaz-offer-ratio:${homeOfferBannerRatio()};width:100%;aspect-ratio:${homeOfferBannerRatio()};height:auto;border-radius:${Number(homeOfferBannerSettings.border_radius)||14}px;overflow:hidden">${x.image_url?`<img src="${esc(x.image_url)}" alt="${esc(title)}" loading="lazy" style="object-fit:${homeOfferBannerSettings.image_fit||'cover'};object-position:${Number(homeOfferBannerSettings.position_x)||50}% ${Number(homeOfferBannerSettings.position_y)||50}%;width:100%;height:100%;display:block">`:''}</div>${showText||discount?`<div class="offer-card-copy">${showText?`<b>${esc(title)}</b>${x.description?`<p class="home-offer-description">${esc(x.description.trim())}</p>`:''}`:''}${discount?`<strong>${esc(discount)}</strong>`:''}${product?`<small>${esc(product.name||'')}</small>`:''}</div>`:''}</article>`;
}

async function loadPublicShopOffers(){if(!db||!$('homeOffers'))return;
if(!window.__enjazOfferRefreshBound){window.__enjazOfferRefreshBound=true;try{window.__enjazOffersChannel=db.channel('enjaz-public-home-offers').on('postgres_changes',{event:'*',schema:'public',table:'w_shop_offers'},()=>{clearTimeout(window.__enjazOffersReloadTimer);window.__enjazOffersReloadTimer=setTimeout(()=>loadPublicShopOffers(),500) }).subscribe()}catch(e){console.warn('Offers realtime subscription unavailable:',e?.message||e)}if(window.__enjazOffersPoll)clearInterval(window.__enjazOffersPoll);window.__enjazOffersPoll=setInterval(()=>{if(!document.hidden)loadPublicShopOffers()},180000)}
const bannerSettings=await db.from('w_home_offer_banner_settings').select('*').eq('id','main').maybeSingle();if(!bannerSettings.error&&bannerSettings.data)homeOfferBannerSettings={...homeOfferBannerSettings,...bannerSettings.data};homeOfferBannerSettings.image_height=Math.max(90,Math.min(120,Number(homeOfferBannerSettings.image_height)||110));applyHomeOfferBannerPreview();
// Load all approved and active offers. The shop list may still be loading on first paint;
// filtering by the in-memory shop cache here caused valid offers to disappear.
const {data,error}=await db.from('w_shop_offers').select('*').eq('status','approved').eq('is_active',true).order('created_at',{ascending:false}).limit(300);
if(error){console.warn('Shop offers:',error.message);return}
const now=Date.now();
const rows=(data||[]).filter(x=>{
 const start=x.starts_at?new Date(x.starts_at).getTime():null;
 const end=x.ends_at?new Date(x.ends_at).getTime():null;
 if(start!==null&&(!Number.isFinite(start)||start>now))return false;
 if(end!==null&&(!Number.isFinite(end)||end<=now))return false;
 return true;
}).sort((a,b)=>new Date(b.created_at||0).getTime()-new Date(a.created_at||0).getTime());
shopOffers=rows;enjazPaintOfferBadges();
const banners=rows.filter(x=>x.show_in_banner!==false).slice(0,30);if(window.currentShopId&&$('shopPage')?.classList.contains('active'))renderShopMenuSearch();
await ensureProductsByIds(new Set(banners.map(x=>x.product_id).filter(Boolean)));
$('homeOffers').innerHTML=banners.map(homeShopOfferCard).join('');
$('homeOffersWrap').hidden=!banners.length;
$('homeOffers').classList.remove('offers-auto');
const applyOfferImageFrames=()=>{track.querySelectorAll('.home-offer-image').forEach(frame=>{const img=frame.querySelector('img');const apply=()=>{const ratio=img?.naturalWidth&&img?.naturalHeight?`${img.naturalWidth} / ${img.naturalHeight}`:homeOfferBannerRatio();frame.style.setProperty('--enjaz-offer-ratio',ratio);frame.style.setProperty('--enjaz-offer-fit',homeOfferBannerSettings.image_fit||'cover');frame.style.setProperty('aspect-ratio',ratio,'important');frame.style.setProperty('height','auto','important');frame.style.setProperty('min-height','0','important');frame.style.setProperty('max-height','none','important');if(img)img.style.setProperty('object-fit',homeOfferBannerSettings.image_fit||'cover','important')};if(img&&!img.complete)img.addEventListener('load',apply,{once:true});else apply()})};
const track=$('homeOffers');applyOfferImageFrames();
// Wide, edge-to-edge restaurant offer carousel with native horizontal touch scrolling.
if(!document.getElementById('enjazHomeOffersSwipeStyle')){const style=document.createElement('style');style.id='enjazHomeOffersSwipeStyle';style.textContent=`#homeOffersWrap{display:block!important;position:static!important;left:auto!important;transform:none!important;width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important;margin-inline:0!important;overflow:hidden!important}#homeOffers{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;direction:ltr!important;gap:0!important;width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important;overflow-x:auto!important;overflow-y:hidden!important;scroll-snap-type:x mandatory!important;scroll-behavior:smooth;-webkit-overflow-scrolling:touch!important;touch-action:pan-x pan-y pinch-zoom!important;overscroll-behavior-x:contain;scrollbar-width:none;cursor:grab}#homeOffers::-webkit-scrollbar{display:none}#homeOffers>.home-offer-card{direction:rtl;display:block!important;flex:0 0 100%!important;width:100%!important;min-width:100%!important;max-width:100%!important;box-sizing:border-box!important;scroll-snap-align:start!important;overflow:hidden!important;margin:0!important;padding-inline:0!important}#homeOffers .home-offer-image{position:relative;width:100%!important;height:auto!important;aspect-ratio:var(--enjaz-offer-ratio,16/9)!important;min-height:0!important;max-height:none!important;box-sizing:border-box!important;overflow:hidden!important}#homeOffers .home-offer-image img{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;object-fit:cover!important}`;document.head.appendChild(style)}
track.style.width='100%';track.style.maxWidth='100%';track.style.direction='ltr';track.style.overflowX='auto';track.style.touchAction='pan-x pan-y pinch-zoom';
let offerPointerStart=null,offerWasDragged=false,offerDragScrollStart=0;track.onpointerdown=e=>{offerPointerStart={x:e.clientX,y:e.clientY};offerDragScrollStart=track.scrollLeft;offerWasDragged=false;if(e.pointerType==='mouse'&&e.button===0)track.style.cursor='grabbing'};track.onpointermove=e=>{if(!offerPointerStart)return;const dx=e.clientX-offerPointerStart.x;if(Math.abs(dx)>8)offerWasDragged=true;if(e.pointerType==='mouse'&&offerWasDragged&&e.buttons===1){track.setPointerCapture?.(e.pointerId);track.scrollLeft=offerDragScrollStart-dx}};const stopOfferDrag=()=>{track.style.cursor='grab';setTimeout(()=>{offerPointerStart=null;offerWasDragged=false},120)};track.onpointerup=stopOfferDrag;track.onpointercancel=stopOfferDrag;
track.querySelectorAll('[data-offer-shop]').forEach(b=>{const go=async()=>{if(offerWasDragged)return;await openShop(b.dataset.offerShop);const category=b.dataset.offerCategory;if(category){const scoped=shopCategories.filter(c=>String(c.shop_id)===String(b.dataset.offerShop));const row=scoped.find(c=>String(c.name)===String(category));const parent=row?.parent_id?scoped.find(c=>String(c.id)===String(row.parent_id)):row;if(parent)openMenuMainCategory(parent.id);openMenuCategory(category);setTimeout(()=>$('menuCategoryProducts')?.scrollIntoView({behavior:'smooth',block:'start'}),120);return}const pid=b.dataset.offerProduct;if(pid){const p=products.find(v=>v.id===pid);if(p){const q=$('shopMenuSearch');if(q){q.value=p.name;renderShopMenuSearch()}setTimeout(()=>{const root=$('menuCategoryProducts');const card=root?.querySelector(`[data-add-product=\"${CSS.escape(pid)}\"]`)?.closest('.shop-menu-product');card?.scrollIntoView({behavior:'smooth',block:'center'})},120)}}};b.onclick=go;b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}});
// Auto-advance using the actual card positions; manual touch swipes remain enabled.
if(window.homeOffersAutoTimer)clearInterval(window.homeOffersAutoTimer);if(window.homeOffersResumeTimer)clearTimeout(window.homeOffersResumeTimer);if(rows.length>1){let paused=false;const pauseOffers=()=>{paused=true;clearTimeout(window.homeOffersResumeTimer);window.homeOffersResumeTimer=setTimeout(()=>paused=false,6500)};track.addEventListener('pointerdown',pauseOffers,{passive:true});track.addEventListener('touchstart',pauseOffers,{passive:true});track.addEventListener('wheel',pauseOffers,{passive:true});window.homeOffersAutoTimer=setInterval(()=>{if(paused||document.hidden||!$('homePage')?.classList.contains('active'))return;const step=Math.max(1,track.clientWidth);const maxScroll=Math.max(0,track.scrollWidth-track.clientWidth);const atEnd=track.scrollLeft>=maxScroll-8;track.scrollTo({left:atEnd?0:Math.min(maxScroll,track.scrollLeft+step),behavior:'smooth'})},4500)}
}
// Per-offer image cropper: preview, drag, zoom, then bake the crop into the uploaded image.
const offerImageCropState={};
function offerCropState(prefix){return offerImageCropState[prefix]||(offerImageCropState[prefix]={x:50,y:50,zoom:100,image:null,objectUrl:null,ratio:'16:9'})}
function offerFrameRatio(prefix){const raw=$(prefix+'Frame')?.value||offerCropState(prefix).ratio||'16:9',parts=raw.split(':').map(Number);return parts.length===2&&parts.every(Number.isFinite)&&parts[0]>0&&parts[1]>0?parts[0]/parts[1]:16/9}
function drawOfferCropPreview(prefix){const s=offerCropState(prefix),img=$(prefix+'ImagePreviewImg'),preview=$(prefix+'ImagePreview');s.ratio=$(prefix+'Frame')?.value||s.ratio||'16:9';if(preview){preview.style.aspectRatio=String(offerFrameRatio(prefix));preview.style.height='auto';preview.style.minHeight='0'}if(!img||!s.image)return;img.style.objectFit='cover';img.style.objectPosition=`${s.x}% ${s.y}%`;img.style.transform=`scale(${s.zoom/100})`;const z=$(prefix+'ImageZoomValue');if(z)z.textContent=s.zoom+'%';}
function initOfferImageCropper(prefix){const fileInput=$(prefix+'Image'),editor=$(prefix+'ImageEditor'),preview=$(prefix+'ImagePreview');if(!fileInput||fileInput.dataset.cropperBound)return;fileInput.dataset.cropperBound='1';const s=offerCropState(prefix);const update=()=>{s.zoom=Number($(prefix+'ImageZoom')?.value||100);s.x=Number($(prefix+'ImageX')?.value||50);s.y=Number($(prefix+'ImageY')?.value||50);drawOfferCropPreview(prefix)};
fileInput.addEventListener('change',()=>{const f=fileInput.files?.[0];if(!f)return;if(s.objectUrl)URL.revokeObjectURL(s.objectUrl);s.objectUrl=URL.createObjectURL(f);const img=$(prefix+'ImagePreviewImg');img.onload=()=>{s.image=img;editor.hidden=false;update()};img.src=s.objectUrl});
['Zoom','X','Y'].forEach(k=>$(prefix+'Image'+k)?.addEventListener('input',update));$(prefix+'Frame')?.addEventListener('change',()=>{s.ratio=$(prefix+'Frame').value;drawOfferCropPreview(prefix)});
$(prefix+'ImageReset')?.addEventListener('click',()=>{s.x=50;s.y=50;s.zoom=100;$(prefix+'ImageX').value=50;$(prefix+'ImageY').value=50;$(prefix+'ImageZoom').value=100;update()});
let drag=null;preview?.addEventListener('pointerdown',e=>{if(!s.image)return;drag={x:e.clientX,y:e.clientY,px:s.x,py:s.y};preview.setPointerCapture?.(e.pointerId);e.preventDefault()});preview?.addEventListener('pointermove',e=>{if(!drag)return;const r=preview.getBoundingClientRect();s.x=Math.max(0,Math.min(100,drag.px-(e.clientX-drag.x)/Math.max(1,r.width)*100));s.y=Math.max(0,Math.min(100,drag.py-(e.clientY-drag.y)/Math.max(1,r.height)*100));$(prefix+'ImageX').value=Math.round(s.x);$(prefix+'ImageY').value=Math.round(s.y);drawOfferCropPreview(prefix)});const stop=()=>drag=null;preview?.addEventListener('pointerup',stop);preview?.addEventListener('pointercancel',stop);
}
async function getCroppedOfferImage(prefix,file){const s=offerCropState(prefix);if(!file||!s.image)return file;const img=s.image,targetRatio=offerFrameRatio(prefix),sourceRatio=img.naturalWidth/img.naturalHeight;let baseW,baseH;if(sourceRatio>targetRatio){baseH=img.naturalHeight;baseW=baseH*targetRatio}else{baseW=img.naturalWidth;baseH=baseW/targetRatio}const factor=Math.max(1,Math.min(2,Number(s.zoom||100)/100)),cropW=baseW/factor,cropH=baseH/factor,left=(img.naturalWidth-cropW)*s.x/100,top=(img.naturalHeight-cropH)*s.y/100;const canvas=document.createElement('canvas');canvas.width=$(prefix+'Frame')?.value==='1:1'?1000:1200;canvas.height=Math.round(canvas.width/targetRatio);const ctx=canvas.getContext('2d');ctx.drawImage(img,left,top,cropW,cropH,0,0,canvas.width,canvas.height);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9));if(!blob)throw new Error('تعذر تجهيز الصورة');return new File([blob],(file.name||'offer').replace(/\.[^.]+$/,'')+'-banner.jpg',{type:'image/jpeg'})}

function offerPayload(prefix,shopId){const merchant=prefix==='merchantOffer',val=$(merchant?'merchantOfferDiscountValue':prefix+'Value')?.value;
return {shop_id:shopId,title:$(prefix+'Title')?.value.trim()||null,description:$(prefix+'Desc')?.value.trim()||null,discount_type:$(merchant?'merchantOfferDiscountType':prefix+'Type')?.value||'percent',discount_value:val===''||val==null?null:Number(val),product_id:$(prefix+'Product')?.value||null,category_name:$(prefix+'Category')?.value||null,starts_at:$(prefix+'Start')?.value?new Date($(prefix+'Start').value).toISOString():null,ends_at:$(prefix+'End')?.value?new Date($(prefix+'End').value).toISOString():null}}
async function submitMerchantOffer(){if(!merchantShop)return toast('المحل غير مربوط بالحساب.');
try{const payload=offerPayload('merchantOffer',merchantShop.id);
if(payload.discount_value!==null&&(!Number.isFinite(payload.discount_value)||payload.discount_value<=0))return toast('قيمة الخصم لازم تكون أكبر من صفر أو اتركها فارغة.');
if(payload.discount_type==='percent'&&payload.discount_value>100)return toast('نسبة الخصم لا تتجاوز 100%.');
const merchantFile=await getCroppedOfferImage('merchantOffer',$('merchantOfferImage').files?.[0]);payload.image_url=await uploadImage(merchantFile,'offers');payload.show_in_banner=false;
const {error}=await db.from('w_shop_offers').insert(payload);
if(error)throw error;
['merchantOfferTitle','merchantOfferDesc','merchantOfferDiscountValue','merchantOfferStart','merchantOfferEnd'].forEach(id=>$(id).value='');
$('merchantOfferImage').value='';
toast('تم إرسال العرض للإدارة للمراجعة، ولن يظهر للعملاء قبل الموافقة.');
await loadMerchantOffers()}catch(e){toast('تعذر إرسال العرض: '+e.message)}}
async function loadMerchantOffers(){if(!merchantShop)return;
const [r,p,c]=await Promise.all([db.from('w_shop_offers').select('*').eq('shop_id',merchantShop.id).order('created_at',{ascending:false}),db.from('w_products').select('id,name').eq('shop_id',merchantShop.id).order('name'),db.from('w_shop_categories').select('*').eq('shop_id',merchantShop.id).order('sort_order')]);if(!c.error)shopCategories=shopCategories.filter(x=>String(x.shop_id)!==String(merchantShop.id)).concat(c.data||[]);
if(p.data)$('merchantOfferProduct').innerHTML='<option value="">عرض على المطعم كله</option>'+p.data.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');ensureOfferCategoryControl('merchantOffer');
if(r.error){$('merchantOffersList').innerHTML=`<p class="hint">${esc(r.error.message)}</p>`;
return}$('merchantOffersList').innerHTML=(r.data||[]).map(x=>`<article class="admin-row"><div><b>${esc(x.title||'عرض بدون عنوان')}</b><small>${offerStatusAr(x)} · ${offerDiscountText(x)}${x.category_name?' · قسم: '+esc(x.category_name):x.product_id?' · منتج محدد':''}${x.admin_note?' · ملاحظة الإدارة: '+esc(x.admin_note):''}${x.rejection_reason?' · سبب الرفض: '+esc(x.rejection_reason):''}</small></div><button class="secondary" data-m-offer-edit="${esc(x.id)}">تعديل</button><button class="secondary" data-m-offer-toggle="${esc(x.id)}" data-next="${!x.is_active}">${x.is_active?'إيقاف':'تفعيل'}</button><button class="danger" data-m-offer-delete="${esc(x.id)}">حذف</button></article>`).join('')||'<p class="hint">لم ترسل عروضًا بعد.</p>';
document.querySelectorAll('[data-m-offer-edit]').forEach(b=>b.onclick=()=>editMerchantOffer(b.dataset.mOfferEdit,r.data||[]));
document.querySelectorAll('[data-m-offer-toggle]').forEach(b=>b.onclick=async()=>{const {error}=await db.from('w_shop_offers').update({is_active:b.dataset.next==='true'}).eq('id',b.dataset.mOfferToggle).eq('shop_id',merchantShop.id);
if(error)return toast(error.message);
await loadMerchantOffers()});
document.querySelectorAll('[data-m-offer-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('حذف العرض نهائيًا؟'))return;
const {error}=await db.from('w_shop_offers').delete().eq('id',b.dataset.mOfferDelete).eq('shop_id',merchantShop.id);
if(error)return toast(error.message);
await loadMerchantOffers()})}
function editMerchantOffer(id,rows){const x=rows.find(v=>v.id===id);
if(!x)return;
$('merchantOfferTitle').value=x.title||'';
$('merchantOfferDesc').value=x.description||'';
$('merchantOfferDiscountType').value=x.discount_type||'percent';
$('merchantOfferDiscountValue').value=x.discount_value??'';
$('merchantOfferProduct').value=x.product_id||'';$('merchantOfferCategory').value=x.category_name||'';
$('merchantOfferStart').value=x.starts_at?new Date(x.starts_at).toISOString().slice(0,16):'';
$('merchantOfferEnd').value=x.ends_at?new Date(x.ends_at).toISOString().slice(0,16):'';
const btn=$('merchantSubmitOffer');
btn.textContent='حفظ التعديل وإعادة الإرسال للمراجعة';
btn.dataset.editId=id;
toast('عدّل البيانات ثم اضغط حفظ التعديل.');
}
async function saveMerchantOfferEdit(){const id=$('merchantSubmitOffer').dataset.editId;
if(!id)return submitMerchantOffer();
try{const payload=offerPayload('merchantOffer',merchantShop.id);
const merchantFile=await getCroppedOfferImage('merchantOffer',$('merchantOfferImage').files?.[0]);const image=await uploadImage(merchantFile,'offers');
if(image)payload.image_url=image;
const {error}=await db.from('w_shop_offers').update(payload).eq('id',id).eq('shop_id',merchantShop.id);
if(error)throw error;
delete $('merchantSubmitOffer').dataset.editId;
$('merchantSubmitOffer').textContent='إرسال العرض للمراجعة';
toast('تم حفظ التعديل وإعادته للمراجعة.');
await loadMerchantOffers()}catch(e){toast('تعذر تعديل العرض: '+e.message)}}
function syncAdminOfferMode(){const mode=$('adminOfferMode')?.value||'image',text=$('adminOfferTextFields'),discount=$('adminOfferDiscountFields');if(text)text.hidden=mode!=='text';if(discount)discount.hidden=mode!=='discount';const title=$('adminOfferTitle'),desc=$('adminOfferDesc'),value=$('adminOfferValue');if(title)title.required=mode==='text';if(value)value.required=mode==='discount'}
async function loadAdminShopOffers(){if(profile?.role!=='admin')return;syncAdminOfferMode();const modeEl=$('adminOfferMode');if(modeEl&&!modeEl.dataset.bound){modeEl.addEventListener('change',syncAdminOfferMode);modeEl.dataset.bound='1';}
const [r,s]=await Promise.all([db.from('w_shop_offers').select('*').order('created_at',{ascending:false}).limit(200),db.from('w_shops').select('id,name').order('name')]);
if(r.error){$('adminShopOffers').textContent=r.error.message;
return}const rows=r.data||[];
if(s.data){$('adminOfferShop').innerHTML='<option value="">عرض عام بدون مطعم</option>'+(s.data||[]).map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
$('adminOfferProduct').innerHTML='<option value="">عرض عام</option>';
 $('adminOfferShop').onchange=async()=>{const shopId=$('adminOfferShop').value;if(!shopId){$('adminOfferProduct').innerHTML='<option value="">عرض عام — بدون ربط بمنتج</option>';$('adminOfferProduct').value='';const cat=$('adminOfferCategory');if(cat)cat.innerHTML='<option value="">بدون تحديد قسم</option>';return}const p=await db.from('w_products').select('id,name').eq('shop_id',shopId).order('name');
$('adminOfferProduct').innerHTML='<option value="">على المطعم كله</option>'+(p.data||[]).map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');const c=await db.from('w_shop_categories').select('*').eq('shop_id',shopId).order('sort_order');ensureOfferCategoryControl('adminOffer',c.data||[])};
$('adminOfferShop').onchange() }await ensureProductsByIds(new Set(rows.map(x=>x.product_id).filter(Boolean)));$('adminShopOffers').innerHTML=rows.map(x=>offerCard(x,true)).join('')||'<p class="hint">لا توجد عروض حتى الآن.</p>';
document.querySelectorAll('[data-offer-edit]').forEach(b=>b.onclick=()=>editAdminShopOffer(b.dataset.offerEdit,rows));
document.querySelectorAll('[data-offer-approve]').forEach(b=>b.onclick=async()=>{const {error}=await db.from('w_shop_offers').update({status:'approved',is_active:true,reviewed_by:user.id,reviewed_at:new Date().toISOString(),rejection_reason:null}).eq('id',b.dataset.offerApprove);
if(error)return toast(error.message);
toast('تم اعتماد العرض ونشره.');
await loadAdminShopOffers();
await loadPublicShopOffers()});
document.querySelectorAll('[data-offer-reject]').forEach(b=>b.onclick=async()=>{const reason=prompt('سبب رفض العرض:');
if(!reason?.trim())return;
const {error}=await db.from('w_shop_offers').update({status:'rejected',reviewed_by:user.id,reviewed_at:new Date().toISOString(),rejection_reason:reason}).eq('id',b.dataset.offerReject);
if(error)return toast(error.message);
await loadAdminShopOffers()});
document.querySelectorAll('[data-offer-banner]').forEach(b=>b.onclick=async()=>{const {error}=await db.from('w_shop_offers').update({show_in_banner:b.dataset.next==='true'}).eq('id',b.dataset.offerBanner);
if(error)return toast(error.message);
await loadAdminShopOffers();
await loadPublicShopOffers()});
document.querySelectorAll('[data-offer-toggle]').forEach(b=>b.onclick=async()=>{const {error}=await db.from('w_shop_offers').update({is_active:b.dataset.next==='true'}).eq('id',b.dataset.offerToggle);
if(error)return toast(error.message);
await loadAdminShopOffers();
await loadPublicShopOffers()});
document.querySelectorAll('[data-offer-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('حذف العرض نهائيًا؟'))return;
const {error}=await db.from('w_shop_offers').delete().eq('id',b.dataset.offerDelete);
if(error)return toast(error.message);
await loadAdminShopOffers();
await loadPublicShopOffers()})}
async function editAdminShopOffer(id,rows){const x=rows.find(v=>v.id===id);
if(!x)return;
$('adminOfferShop').value=x.shop_id||'';
await $('adminOfferShop').onchange();
$('adminOfferMode').value=x.discount_value?'discount':(x.description?'text':'image');syncAdminOfferMode();
$('adminOfferTitle').value=x.title||'';
$('adminOfferDesc').value=x.description||'';
$('adminOfferType').value=x.discount_type||'percent';
$('adminOfferValue').value=x.discount_value??'';
$('adminOfferStart').value=x.starts_at?new Date(x.starts_at).toISOString().slice(0,16):'';
$('adminOfferEnd').value=x.ends_at?new Date(x.ends_at).toISOString().slice(0,16):'';
setTimeout(()=>{$('adminOfferProduct').value=x.product_id||'';$('adminOfferCategory').value=x.category_name||''},150);
$('adminCreateOffer').dataset.editId=id;
$('adminCreateOffer').textContent='حفظ تعديل العرض';
$('shopOffersTab').scrollIntoView({behavior:'smooth'});
}
async function createAdminShopOffer(){try{const editId=$('adminCreateOffer').dataset.editId,mode=$('adminOfferMode')?.value||'image',rawFile=$('adminOfferImage').files?.[0],file=await getCroppedOfferImage('adminOffer',rawFile);
if(!file&&!editId)return toast('ارفع صورة البانر أولًا.');
if(file&&(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>5*1024*1024))return toast('الصورة لازم تكون JPG أو PNG أو WebP وبحد أقصى 5 ميجابايت.');
const selectedShopId=$('adminOfferShop').value||null;const payload=offerPayload('adminOffer',selectedShopId);if(!selectedShopId){payload.product_id=null;payload.category_name=null;}
if(mode==='image'){payload.title='عرض خاص';payload.description=null;payload.discount_value=null;}
else if(mode==='text'){if(!payload.title)return toast('اكتب عنوان العرض.');payload.discount_value=null;}
else {payload.title='خصم خاص';payload.description=null;if(!Number.isFinite(payload.discount_value)||payload.discount_value<=0)return toast('اكتب قيمة الخصم.');if(payload.discount_type==='percent'&&payload.discount_value>100)return toast('نسبة الخصم لا تتجاوز 100%.');}
Object.assign(payload,{status:'approved',is_active:true,submitted_by:user.id,reviewed_by:user.id,reviewed_at:new Date().toISOString()});
if(file){const image=await uploadImage(file,'offers');if(image)payload.image_url=image;else throw new Error('تعذر رفع صورة البانر.');}
let result;if(editId){result=await db.from('w_shop_offers').update(payload).eq('id',editId);delete $('adminCreateOffer').dataset.editId;$('adminCreateOffer').textContent='نشر البانر مباشرة'}else result=await db.from('w_shop_offers').insert(payload);
if(result.error)throw result.error;$('adminOfferImage').value='';toast(editId?'تم تعديل البانر.':'تم نشر البانر من الإدارة.');await loadAdminShopOffers();await loadPublicShopOffers()}catch(e){toast('تعذر إضافة البانر: '+e.message)}}
$('openFavorites')?.addEventListener('click',openFavorites);
$('enablePushNotifications').onclick=enablePushNotifications;
$('enablePushNotificationsHome').onclick=enablePushNotifications;
$('enablePushNotificationsMerchant').onclick=enablePushNotifications;
$('enablePushNotificationsCourier').onclick=enablePushNotifications;
$('dismissPushPrompt').onclick=()=>{$('pushOptInPrompt').hidden=true};
$('closeCourierTracking').onclick=()=>{$('courierTrackingPanel').hidden=true;
stopCourierTracking()};
$('createMerchant').onclick=createMerchantAccount;
$('merchantRefresh').onclick=async()=>{await loadHomeCategories();await loadMerchantPanel()};
$('saveMerchantShopSlug')?.addEventListener('click',saveMerchantShopSlug);
$('merchantShareShopLink')?.addEventListener('click',()=>shareShopLink(merchantShop));
$('merchantAddProduct').onclick=merchantAddProduct;
$('merchantSubmitOffer').onclick=()=>saveMerchantOfferEdit();
$('adminCreateOffer')?.addEventListener('click',createAdminShopOffer);
$('merchantLogout').onclick=async()=>{await db.auth.signOut();
await authUI()};
$('scanMenu').onclick=scanMenuImages;
$('addMenuRow').onclick=addMenuDraftRow;
$('saveMenuItems').onclick=saveMenuDraft;
if($('menuBulkAssign'))$('menuBulkAssign').onclick=applyMenuBulkCategory;
if($('menuSelectVisible'))$('menuSelectVisible').onchange=e=>selectVisibleMenuRows(e.target.checked);
if($('menuReviewFilter'))$('menuReviewFilter').onchange=e=>setMenuReviewFilter(e.target.value);
if($('search'))$('search').oninput=renderShops;
$('refreshMyOrders').onclick=()=>user?loadMyOrders():toast('سجّل الدخول أولًا.');
$('refreshAdmin').onclick=loadAdmin;
$('refreshOrders').onclick=loadAdmin;
$('orderFilter').onchange=renderAdminOrders;
if($('saveOrderArchiveDays'))$('saveOrderArchiveDays').onclick=saveOrderArchiveSettings;
$('signup').onclick=signup;
$('login').onclick=login;
$('password')?.addEventListener('input',()=>{const v=$('password').value,checks=[v.length>=8,/[A-Z]/.test(v),/[a-z]/.test(v),/[0-9]/.test(v)],el=$('passwordRules');
if(el){[...el.children].forEach((chip,i)=>chip.classList.toggle('ok',checks[i]));
}});
$('guestLogin')?.addEventListener('click',guestLogin);
$('showLogin').onclick=()=>setAuthMode('login');
$('showSignup').onclick=()=>setAuthMode('signup');
$('resendConfirm').onclick=resendConfirmation;
$('logout').onclick=async()=>{await db.auth.signOut();
await authUI()};
let enjazPlacingOrder=false;$('placeOrder').onclick=async()=>{if(enjazPlacingOrder)return;enjazPlacingOrder=true;try{await placeOrder()}finally{enjazPlacingOrder=false}};
$('customerCustomProductSubmit')?.addEventListener('click',submitCustomerCustomProductRequest);
$('customRequestOrderCancel')?.addEventListener('click',()=>{$('customRequestOrderModal').hidden=true;pendingCustomRequestOrderId=null});
$('customRequestOrderConfirm')?.addEventListener('click',confirmCustomRequestOrder);
$('customRequestDeliveryZone')?.addEventListener('change',updateCustomRequestOrderTotal);
$('customRequestOrderModal')?.addEventListener('click',e=>{if(e.target===$('customRequestOrderModal')){$('customRequestOrderModal').hidden=true;pendingCustomRequestOrderId=null}});
$('closeProductCustomize')?.addEventListener('click',closeProductCustomize);
$('productCustomizeModal')?.addEventListener('click',e=>{if(e.target===$('productCustomizeModal'))closeProductCustomize()});
$('productCustomizeBody')?.addEventListener('change',e=>{const input=e.target.closest('[data-custom-option]');
if(input?.checked){const group=input.closest('[data-custom-group]'),max=Number(group?.dataset.max||0),count=group?.querySelectorAll('[data-custom-option]:checked').length||0;
if(max>0&&count>max){input.checked=false;
toast(`يمكن اختيار ${max} فقط من المجموعة.`)}}updateProductCustomizePrice()});
$('confirmProductCustomize')?.addEventListener('click',confirmProductCustomize);
$('checkoutScheduleType')?.addEventListener('change',updateCheckoutScheduleUI);
$('checkoutScheduleDate')?.addEventListener('change',loadAvailableScheduleSlots);
$('saveScheduleSettings')?.addEventListener('click',saveOrderScheduleSettings);
$('scheduleShopSelect')?.addEventListener('change',()=>{loadSelectedShopHours();
loadScheduleExceptionsAndClosures()});
$('scheduleDaySelect')?.addEventListener('change',loadSelectedShopHours);
$('saveShopHours')?.addEventListener('click',saveSelectedShopHours);
$('saveScheduleException')?.addEventListener('click',saveScheduleException);
$('addScheduleExceptionPeriod')?.addEventListener('click',()=>addScheduleExceptionPeriod());
$('scheduleExceptionClosed')?.addEventListener('change',e=>{const host=$('scheduleExceptionPeriods'),add=$('addScheduleExceptionPeriod');
if(host)host.hidden=e.target.checked;
if(add)add.hidden=e.target.checked});
$('saveScheduleClosure')?.addEventListener('click',saveScheduleClosure);
$('applyCheckoutCoupon')?.addEventListener('click',applyCheckoutCoupon);
$('checkoutCouponCode')?.addEventListener('input',()=>{if(couponPreview&&couponPreview.code.toUpperCase()!==$('checkoutCouponCode').value.trim().toUpperCase())invalidateCouponPreview()});
$('clearCheckoutCoupon')?.addEventListener('click',clearCheckoutCoupon);
$('couponNewType')?.addEventListener('change',syncAdminCouponTypeUI);
syncAdminCouponTypeUI();
$('createAdminCoupon')?.addEventListener('click',createAdminCoupon);
$('cancelCouponEdit')?.addEventListener('click',cancelCouponEdit);
$('savedAddressSelect')?.addEventListener('change',e=>{if(e.target.value)applySavedCustomerAddress(e.target.value)});
$('saveCurrentAddress')?.addEventListener('click',saveCurrentCustomerAddress);
$('submitCustomPlace')?.addEventListener('click',submitCustomPlaceOrder);
$('refreshCustomPlaces')?.addEventListener('click',loadMyCustomPlaces);
$('submitWalletTopup')?.addEventListener('click',submitWalletTopup);
$('topupMethod')?.addEventListener('change',loadMyTopups);
$('submitCourierSettlement')?.addEventListener('click',submitCourierSettlement);
$('addShop').onclick=addShop;
if($('directorySearch'))$('directorySearch').onclick=searchDirectoryShops;
$('addProduct').onclick=addProduct;
$('productShop')?.addEventListener('change',async()=>{await ensureShopSections($('productShop').value);
renderSectionManager('adminMenuSections',$('productShop').value,false);
renderBulkMoveControls('adminBulkMove',$('productShop').value);
document.querySelectorAll('#adminProducts [data-select-product]').forEach(x=>x.disabled=x.dataset.shopId!==$('productShop').value);
$('newProductCategory').innerHTML=menuCategoryOptions('غير مصنف',$('productShop').value)});
$('menuShop')?.addEventListener('change',async()=>{await ensureShopSections($('menuShop').value);
if(menuDraft.length){const allowed=new Set(shopCategories.filter(c=>c.shop_id===$('menuShop').value).map(c=>c.name));menuDraft.forEach(row=>{if(!allowed.has(row.category))row.category='غير مصنف'});menuSelectedIndexes.clear();renderMenuRows()}});
$('adminMenuSections')?.addEventListener('click',e=>{const b=e.target.closest('[data-section-action]');
if(b)manageShopSection(b.dataset.sectionAction,b.dataset.shopId,b.dataset.sectionId,false)});
$('merchantMenuSections')?.addEventListener('click',e=>{const b=e.target.closest('[data-section-action]');
if(b)manageShopSection(b.dataset.sectionAction,b.dataset.shopId,b.dataset.sectionId,true)});
$('adminBulkMove')?.addEventListener('click',e=>{const b=e.target.closest('[data-bulk-move]');
if(b)moveSelectedProducts(b.dataset.bulkMove,b.dataset.shopId,false)});
$('merchantBulkMove')?.addEventListener('click',e=>{const b=e.target.closest('[data-bulk-move]');
if(b)moveSelectedProducts(b.dataset.bulkMove,b.dataset.shopId,true)});
$('saveZone').onclick=saveZone;
$('zoneDrawStart')?.addEventListener('click',()=>{if(adminMapEngine==='google'&&adminMap){adminMap.__enjazDrawing=true;adminMap.__enjazDrawPoints=[];adminMap.__enjazDrawPreview?.setMap(null);adminMap.__enjazDrawPreview=null;drawnGeo=null;$('zoneDrawStatus').textContent='وضع الرسم نشط: اضغط على الخريطة لتحديد زوايا المنطقة، ثم اضغط إنهاء الرسم.'}else if(adminMapEngine==='maplibre'&&adminMap?.__enjazDraw){adminMap.__enjazDraw.changeMode('draw_polygon');$('zoneDrawStatus').textContent='وضع الرسم نشط: اضغط على الخريطة لتحديد الزوايا، ثم اضغط على أول نقطة أو انقر مرتين لإنهاء المضلع.';adminMap.getCanvas()?.focus?.()}else if(adminMapEngine==='leaflet'){document.querySelector('.leaflet-draw-draw-polygon')?.click();$('zoneDrawStatus').textContent='وضع الرسم نشط: اضغط على الخريطة لتحديد زوايا المنطقة.'}else toast('الخريطة لم تكتمل. انتظر تحميلها ثم حاول مرة أخرى.')});
$('zoneDrawFinish')?.addEventListener('click',()=>{if(adminMapEngine==='google'&&adminMap){const pts=adminMap.__enjazDrawPoints||[];if(pts.length<3){$('zoneDrawStatus').textContent='حدد 3 نقاط على الأقل لرسم المنطقة.';return}const ring=pts.map(p=>[p.lng,p.lat]);ring.push([ring[0][0],ring[0][1]]);drawnGeo={type:'Polygon',coordinates:[ring]};adminMap.__enjazDrawing=false;adminMap.__enjazDrawPreview?.setOptions({editable:true,draggable:true,clickable:true});if(adminMap.__enjazDrawPreview){const path=adminMap.__enjazDrawPreview.getPath();const sync=()=>{const ring=[];path.forEach(ll=>ring.push([ll.lng(),ll.lat()]));if(ring.length>=3){ring.push([ring[0][0],ring[0][1]]);drawnGeo={type:'Polygon',coordinates:[ring]}}};['set_at','insert_at','remove_at'].forEach(evt=>google.maps.event.addListener(path,evt,sync));sync()}$('zoneDrawStatus').textContent='تم إنهاء الرسم. راجع الحدود ثم احفظ المنطقة.'}else if(adminMapEngine==='maplibre'&&adminMap?.__enjazDraw){const features=adminMap.__enjazDraw.getAll()?.features||[];const polygon=[...features].reverse().find(f=>f.geometry?.type==='Polygon');if(polygon)drawnGeo=polygon.geometry;adminMap.__enjazDraw.changeMode('simple_select');$('zoneDrawStatus').textContent=drawnGeo?'تم إنهاء الرسم. راجع الحدود ثم احفظ المنطقة.':'لسه مفيش حدود مرسومة. ابدأ الرسم وحدد نقاط المنطقة.'}else if(adminMapEngine==='leaflet'){$('zoneDrawStatus').textContent=drawnGeo?'تم إنهاء الرسم. راجع الحدود ثم احفظ المنطقة.':'لسه مفيش حدود مرسومة.'}});
$('zoneDrawCancel')?.addEventListener('click',()=>{drawnGeo=null;if(adminMapEngine==='google'&&adminMap){adminMap.__enjazDrawing=false;adminMap.__enjazDrawPoints=[];adminMap.__enjazDrawPreview?.setMap(null);adminMap.__enjazDrawPreview=null}else if(adminMapEngine==='maplibre')adminMap?.__enjazDraw?.deleteAll();else drawnLayer?.clearLayers();$('zoneDrawStatus').textContent='تم إلغاء الرسم. ابدأ من جديد عند الحاجة.'});
$('villageEditToggle')?.addEventListener('click',()=>setEnjazVillageEditMode(!enjazVillageEditMode));
$('villagePickLocation')?.addEventListener('click',()=>setEnjazVillageAddMode(!enjazVillageAddMode));
$('villageAddToggle')?.addEventListener('click',()=>{const form=$('villageNewName')?.closest('.village-add-form');if(form)form.hidden=!form.hidden;});
$('villageSaveNew')?.addEventListener('click',saveEnjazNewVillage);
$('openCustomerMap')?.addEventListener('click',()=>openCheckoutLocationPicker());
$('useGPS')?.addEventListener('click',()=>openCheckoutLocationPicker({gps:true}));
async function searchCheckoutMapLocation(){const q=$('checkoutMapSearch')?.value.trim();if(!q)return toast('اكتب اسم المنطقة أو الشارع للبحث.');const b=$('checkoutMapSearchButton');if(b)b.disabled=true;try{await enjazLoadGoogleMaps();const result=await enjazGoogleGeocode(q);const point=enjazGoogleLatLng(result.geometry.location);if(customerMap?.setCenter){customerMap.setCenter(point);customerMap.setZoom(17);setGooglePoint(point)}else{selectedPoint=point;updateSelectedZone()}if($('checkoutMapStatus'))$('checkoutMapStatus').textContent=result.formatted_address||'تم العثور على المكان. راجع الدبوس ثم اضغط تأكيد الموقع.';updateSelectedZone()}catch(e){toast(e.message||'تعذر البحث في Google Maps.')}finally{if(b)b.disabled=false}}

$('checkoutMapSearchButton')?.addEventListener('click',()=>openCheckoutLocationPicker({query:$('checkoutMapSearch')?.value.trim()||''}));$('checkoutMapSearch')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();openCheckoutLocationPicker({query:e.currentTarget.value.trim()})}});
$('checkoutMapGps')?.addEventListener('click',()=>openCheckoutLocationPicker({gps:true}));
$('checkoutMapConfirm')?.addEventListener('click',async()=>{if(customerMapEngine==='google'&&customerMap?.getCenter)selectedPoint=enjazGoogleLatLng(customerMap.getCenter());else if(customerMapEngine==='maplibre'&&customerMap?.getCenter){const c=customerMap.getCenter();selectedPoint={lat:c.lat,lng:c.lng}}else if(customerMapEngine==='leaflet'&&customerMap?.getCenter){const c=customerMap.getCenter();selectedPoint={lat:c.lat,lng:c.lng}}if(!selectedPoint||!Number.isFinite(Number(selectedPoint.lat))||!Number.isFinite(Number(selectedPoint.lng)))return toast('حدد موقعك على الخريطة أو استخدم موقعي الحالي أولًا.');updateSelectedZone();saveEnjazSessionState();let address='';try{await enjazLoadGoogleMaps();address=await enjazGoogleReverseGeocode(selectedPoint)}catch(_){}if(address&&$('address')&&!$('address').value.trim())$('address').value=address;if($('checkoutMapStatus'))$('checkoutMapStatus').textContent=`تم تأكيد الموقع: ${selectedPoint.lat.toFixed(6)}, ${selectedPoint.lng.toFixed(6)}. سيتم إرفاق الإحداثيات بالطلب عند التأكيد.`;toast('تم تأكيد موقع التوصيل.');});

$('checkoutZoneSelect')?.addEventListener('change',e=>selectCheckoutZone(e.target.value));
$('saveAccountName').onclick=saveAccountName;
$('saveMarketingPreference').onclick=saveMarketingPreference;
$('saveCampaign').onclick=saveCampaign;
$('submitCourierApplication').onclick=submitCourierApplication;
$('submitMerchantApplication').onclick=submitMerchantApplication;
$('supportSend').onclick=sendSupportMessage;
$('supportRefresh').onclick=loadSupportChat;
$('supportAdminSend').onclick=sendSupportAdminReply;
$('saveLoyaltySettings').onclick=saveLoyaltySettings;$('zoneRouteSave')?.addEventListener('click',saveZoneRoutePrice);$('loyaltyEarnMode')?.addEventListener('change',()=>{const fixed=$('loyaltyEarnMode').value==='fixed_order';if($('loyaltyPointsPerEgp'))$('loyaltyPointsPerEgp').disabled=fixed;if($('loyaltyFixedOrderPoints'))$('loyaltyFixedOrderPoints').disabled=!fixed});
$('adjustLoyalty').onclick=adjustLoyalty;
$('adjustWallet').onclick=adjustWallet;
$('redeemLoyalty').onchange=()=>{$('redeemPoints').disabled=!$('redeemLoyalty').checked;
renderCart()};
$('redeemPoints').oninput=renderCart;
$('checkoutOffer').onchange=()=>{if($('checkoutOffer').value&&couponPreview){couponPreview=null;
if($('checkoutCouponCode'))$('checkoutCouponCode').value='';
if($('couponStatus'))$('couponStatus').textContent='تم إلغاء الكوبون لأن العرض التسويقي تم اختياره.'}renderCart()};
$('courierRefresh').onclick=async()=>{await loadHomeCategories();await loadCourierDashboard()};
$('courierToggleOnline').onclick=toggleCourierOnline;
$('courierLogout').onclick=async()=>{await db.auth.signOut();
await authUI()};
$('saveAccountPhone').onclick=saveAccountPhone;
$('savePassword').onclick=changePassword;
$('themeToggle').onclick=cycleTheme;
$('accountLangAr').onclick=()=>window.ENJAZ_SET_LANG('ar');
$('accountLangEn').onclick=()=>window.ENJAZ_SET_LANG('en');
$('categorySearch').oninput=renderCategory;
$('authLangToggle').onclick=()=>window.ENJAZ_SET_LANG(window.ENJAZ_LANG()==='ar'?'en':'ar');
if($('cartBrowseShops'))$('cartBrowseShops').onclick=()=>document.querySelector('#bottomNav [data-page="homePage"]')?.click();
if($('accountShareQr'))$('accountShareQr').onclick=()=>$('v61OpenAppQr')?.click();
$('cartPage')?.classList.toggle('cart-is-empty',!cart.length);
$('goCheckout').onclick=()=>{if(!cart.length)return toast('السلة فارغة.');
showPage('checkoutPage')};
if($('scheduleExceptionPeriods')&&!$('scheduleExceptionPeriods').children.length)addScheduleExceptionPeriod();
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>showPage(b.dataset.back));
$('backFromShop').onclick=()=>showPage(window.shopReturnPage||'homePage');
document.querySelectorAll('[data-switch-account-mode]').forEach(b=>b.onclick=()=>{if(!user||!['merchant','courier'].includes(profile?.role))return;const key=`enjaz_view_mode_${user.id}`,current=localStorage.getItem(key)||'dashboard';localStorage.setItem(key,current==='customer'?'dashboard':'customer');history.replaceState(history.state,'',location.pathname+location.search);location.reload()});
document.querySelectorAll('[data-account-page]').forEach(b=>b.onclick=()=>showPage(b.dataset.accountPage));
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{if(b.dataset.page==='homePage'){active='الكل';
renderCats();
renderShops()}showPage(b.dataset.page)});
$('payment')?.addEventListener('change',()=>{const needs=['instapay','vodafone_cash','orange_cash','etisalat_cash','we_pay'].includes($('payment').value);
if($('transferReferenceWrap'))$('transferReferenceWrap').hidden=!needs;
if($('paymentProofWrap'))$('paymentProofWrap').hidden=!needs;
renderPaymentInstructions()});
$('refreshUserStats')?.addEventListener('click',loadAdminUserStats);
$('adminRegisteredUsersSearch')?.addEventListener('input',renderAdminRegisteredUsers);
$('savePaymentSettings')?.addEventListener('click',savePaymentSettings);
$('saveAdminWhatsAppPhone')?.addEventListener('click',saveAdminWhatsAppSettings);
$('saveHomeServiceSettings')?.addEventListener('click',saveHomeServiceSettings);
initHomeOfferBannerEditor();initOfferImageCropper('adminOffer');initOfferImageCropper('merchantOffer');
// Admin navigation: group the many management tools into clear, focused categories.
const adminTabGroups={stores:['shopsTab','merchantsTab','zonesTab','scheduleTab'],orders:['ordersTab','couriersTab','courierPayTab'],marketing:['homeCategoriesTab','homeOffersBannerTab','homeServicesTab','campaignsTab','shopOffersTab','couponsTab'],customers:['userStatsTab','supportAdminTab','loyaltyTab','walletTab','customPlacesTab','paymentSettingsTab','ratingsTab','reportsTab'],operations:['v61OpsTab','v61ComplaintsTab','v61GrowthTab','v62DomainTab']};
Object.entries(adminTabGroups).forEach(([group,ids])=>ids.forEach(id=>{const button=document.querySelector(`[data-tab=\"${id}\"]`);if(button)button.dataset.adminGroup=group}));
const adminGroupFilters=$('adminGroupFilters');
adminGroupFilters?.querySelectorAll('[data-admin-group-filter]').forEach(filter=>filter.addEventListener('click',()=>{const selected=filter.dataset.adminGroupFilter;adminGroupFilters.querySelectorAll('[data-admin-group-filter]').forEach(x=>x.classList.toggle('active',x===filter));document.querySelectorAll('#adminPanel .tabs [data-tab]').forEach(button=>{button.hidden=selected!=='all'&&button.dataset.adminGroup!==selected})}));
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tab').forEach(t=>t.hidden=true);
document.querySelectorAll('[data-tab]').forEach(x=>x.classList.remove('active'));
$(b.dataset.tab).hidden=false;
b.classList.add('active');
saveEnjazSessionState();
if(b.dataset.tab==='userStatsTab')loadAdminUserStats();
if(b.dataset.tab==='shopOffersTab')loadAdminShopOffers();
if(b.dataset.tab==='homeCategoriesTab')loadAdminHomeCategories();
if(b.dataset.tab==='homeServicesTab')loadHomeServiceSettings();
if(b.dataset.tab==='homeOffersBannerTab')loadHomeOfferBannerSettings();
if(b.dataset.tab==='zonesTab'){ initAdminMap();renderZoneRoutePricing();
setTimeout(()=>{if(adminMap?.resize)adminMap.resize();
else if(adminMap?.invalidateSize)adminMap.invalidateSize(true)},350)}if(b.dataset.tab==='campaignsTab')loadCampaigns();
if(b.dataset.tab==='couponsTab')loadAdminCoupons();
if(b.dataset.tab==='couriersTab'){loadCourierApplications();loadAdminCourierDirectory();}
if(b.dataset.tab==='merchantsTab')loadMerchantApplications();
if(b.dataset.tab==='supportAdminTab')loadSupportAdmin();
if(b.dataset.tab==='loyaltyTab')loadLoyaltyAdmin();
if(b.dataset.tab==='walletTab'){loadWalletInfo();
loadWalletReviews()}if(b.dataset.tab==='customPlacesTab')loadAdminCustomPlaces();
if(b.dataset.tab==='ratingsTab')loadAdminRatings();
if(b.dataset.tab==='reportsTab')loadAdminReports();
if(b.dataset.tab==='paymentSettingsTab'){loadPaymentSettings().then(fillPaymentSettingsForm)}});
setCustomServiceType('custom_place');
$('customPlacePickupGps')?.addEventListener('click',()=>captureCustomPlaceGps('pickup'));
$('customDeliveryGps')?.addEventListener('click',()=>captureCustomPlaceGps('delivery'));
document.querySelectorAll('[data-custom-service]').forEach(b=>b.addEventListener('click',()=>setCustomServiceType(b.dataset.customService)));
document.querySelectorAll('[data-service-type]').forEach(b=>b.addEventListener('click',()=>{window.pendingEnjazServiceType=b.dataset.serviceType;showPage('customPlacePage')}));
$('customPickupMapButton')?.addEventListener('click',()=>openEnjazLocationPicker('pickup'));$('customDeliveryMapButton')?.addEventListener('click',()=>openEnjazLocationPicker('delivery'));$('addCustomStation')?.addEventListener('click',()=>{const wrap=$('customExtraStations');if(!wrap)return;const count=wrap.querySelectorAll('[data-custom-station]').length;if(count>=4)return toast('تقدر تضيف لحد 4 محطات إضافية.');const n=count+2;const label=document.createElement('label');label.className='custom-extra-station';label.innerHTML=`<span>المحطة ${n}</span><input data-custom-station maxlength=300 placeholder="اكتب عنوان المحطة ${n}"><button type="button" class="secondary" aria-label="حذف المحطة">×</button>`;label.querySelector('button').addEventListener('click',()=>label.remove());wrap.appendChild(label)});
$('enjazLocationPickerClose')?.addEventListener('click',closeEnjazLocationPicker);$('enjazLocationSearchButton')?.addEventListener('click',searchEnjazPickerLocation);$('enjazLocationSearch')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();searchEnjazPickerLocation()}});$('enjazLocationUseGps')?.addEventListener('click',useEnjazPickerGps);$('enjazLocationConfirm')?.addEventListener('click',confirmEnjazPickerLocation);$('courierChooseMapLocation')?.addEventListener('click',()=>openEnjazLocationPicker('courier'));
restoreEnjazSessionState();
renderCats();
renderCart();
const shopMenuSearchInput=$('shopMenuSearch');if(shopMenuSearchInput)shopMenuSearchInput.addEventListener('input',renderShopMenuSearch);
applyTheme();
handlePaymentReturn();
$('address')?.addEventListener('input',()=>{selectedPoint=null;saveEnjazSessionState();clearTimeout(window.__enjazAddressNearbyTimer);window.__enjazAddressNearbyTimer=setTimeout(()=>renderShops(),900)});
$('transferReference')?.addEventListener('input',saveEnjazSessionState);
$('checkoutPage')?.addEventListener('input',e=>{if(e.target.matches('input,textarea,select'))saveEnjazSessionState()});
$('checkoutPage')?.addEventListener('change',e=>{if(e.target.matches('input,textarea,select'))saveEnjazSessionState()});
let enjazScrollSaveTimer=0;
// Persist scroll position in a short debounce instead of serializing state and
// writing to local/session storage on every animation frame while the user scrolls.
window.addEventListener('scroll',()=>{if(window.enjazRestoringViewport)return;
if(enjazScrollSaveTimer)clearTimeout(enjazScrollSaveTimer);
enjazScrollSaveTimer=setTimeout(()=>{enjazScrollSaveTimer=0;if(!window.enjazRestoringViewport)saveEnjazSessionState()},350)},{passive:true});
window.addEventListener('pagehide',()=>{if(enjazScrollSaveTimer){clearTimeout(enjazScrollSaveTimer);enjazScrollSaveTimer=0}saveEnjazSessionState();try{persistCart()}catch(_){}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){saveEnjazSessionState();try{persistCart()}catch(_){}}});
// A page restored from the browser's back-forward cache already has its exact DOM state.
window.addEventListener('pageshow',event=>{if(event.persisted){try{window.scrollTo({top:window.scrollY,behavior:'instant'})}catch(_){}}});
window.addEventListener('beforeunload',saveEnjazSessionState);
// Native-feeling edge swipe back. Ignore horizontal category rails, maps, controls and form fields.
// ENJAZ 108.98.73 — swipe between menu categories while browsing products.
function moveShopMenuCategoryBySwipe(physicalDirection){
 const page=$('shopPage'),root=$('menuCategoryProducts'),search=$('shopMenuSearch');
 if(!page?.classList.contains('active')||!root||window.shopFavoritesActive||String(search?.value||'').trim())return false;
 const parentRail=$('menuCategoryTiles'),subRail=$('menuSubcategoryTiles');
 const visibleButtons=rail=>[...(rail?.querySelectorAll('button[data-menu-category-open],button[data-menu-all],button[data-menu-subcategory-open]')||[])].filter(b=>!b.hidden&&getComputedStyle(b).display!=='none');
 // Resolve the next tab by its actual screen position, not DOM order. This is
 // stable in RTL layouts and avoids the first-swipe direction inversion.
 const choosePhysicalNeighbour=(buttons,current,dir)=>{
  if(!buttons.length)return null;
  const currentRect=current?.getBoundingClientRect();
  if(!currentRect)return null;
  const center=currentRect.left+currentRect.width/2;
  const candidates=buttons.map(b=>({b,r:b.getBoundingClientRect()})).map(x=>({...x,c:x.r.left+x.r.width/2})).filter(x=>dir==='left'?x.c<center-3:x.c>center+3);
  candidates.sort((a,b)=>dir==='left'?b.c-a.c:a.c-b.c);
  return candidates[0]?.b||null;
 };
 const current=String(window.currentMenuCategory||'__all__');
 const childButtons=visibleButtons(subRail).filter(b=>b.hasAttribute('data-menu-subcategory-open'));
 const currentChild=childButtons.find(b=>String(b.dataset.menuSubcategoryOpen)===current);
 if(currentChild){
  const next=choosePhysicalNeighbour(childButtons,currentChild,physicalDirection);
  if(next){openMenuCategory(next.dataset.menuSubcategoryOpen);return true;}
  // At the end of a subcategory rail, move to the nearest parent in the same
  // physical direction. The active parent is resolved from its database ID.
  const activeParent=parentRail?.querySelector('[data-menu-category-open].active');
  const parentButtons=visibleButtons(parentRail).filter(b=>b.hasAttribute('data-menu-category-open'));
  const nextParent=choosePhysicalNeighbour(parentButtons,activeParent,physicalDirection);
  if(nextParent){openMenuMainCategory(nextParent.dataset.menuCategoryId);return true;}
  return false;
 }
 const parentButtons=visibleButtons(parentRail);
 const currentParent=parentButtons.find(b=>b.hasAttribute('data-menu-all')?current==='__all__':String(b.dataset.menuCategoryOpen)===current)
  ||parentRail?.querySelector('[data-menu-category-open].active');
 if(!currentParent)return false;
 // When a parent has subcategories, the first swipe enters the closest child
 // in the physical direction rather than unexpectedly jumping to another parent.
 const children=visibleButtons(subRail).filter(b=>b.hasAttribute('data-menu-subcategory-open'));
 if(current!=='__all__'&&children.length){
  const ordered=[...children].sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left);
  const nextChild=physicalDirection==='left'?ordered.find(b=>b.getBoundingClientRect().left>currentParent.getBoundingClientRect().left):ordered.find(b=>b.getBoundingClientRect().right<currentParent.getBoundingClientRect().right);
  const chosen=nextChild||ordered[0];
  if(chosen){openMenuCategory(chosen.dataset.menuSubcategoryOpen);return true;}
 }
 const next=choosePhysicalNeighbour(parentButtons,currentParent,physicalDirection);
 if(!next)return false;
 if(next.hasAttribute('data-menu-all'))openMenuAllProducts();else openMenuMainCategory(next.dataset.menuCategoryId);
 return true;
}
(()=>{
 const root=$('menuCategoryProducts');if(!root||root.dataset.categorySwipeBound==='true')return;
 root.dataset.categorySwipeBound='true';root.style.setProperty('touch-action','pan-y pinch-zoom','important');
 let start=null;
 root.addEventListener('touchstart',e=>{
  if(e.touches?.length!==1||e.target?.closest('button,a,input,textarea,select,[contenteditable="true"],[data-no-swipe]')){start=null;return;}
  const t=e.touches[0];start={x:t.clientX,y:t.clientY,category:String(window.currentMenuCategory||'__all__'),shop:String(window.currentShopId||'')};
 },{passive:true});
 root.addEventListener('touchend',e=>{
  if(!start||e.changedTouches?.length!==1){start=null;return;}
  const t=e.changedTouches[0],dx=t.clientX-start.x,dy=t.clientY-start.y,initial=start;start=null;
  if(initial.shop!==String(window.currentShopId||'')||initial.category!==String(window.currentMenuCategory||'__all__'))return;
  if(Math.abs(dx)<65||Math.abs(dx)<Math.abs(dy)*1.25)return;
  moveShopMenuCategoryBySwipe(dx<0?'left':'right');
 },{passive:true});
 root.addEventListener('touchcancel',()=>{start=null},{passive:true});
})();

(()=>{let start=null;const blocked=e=>!!e.target?.closest('input,textarea,select,button,a,[contenteditable="true"],.menu-category-strip,.subcategory-strip,.offers-track,.maplibregl-map,.mapboxgl-map,.leaflet-container,[data-no-swipe-back]');window.addEventListener('touchstart',e=>{if(e.touches?.length!==1||blocked(e))return;const t=e.touches[0],edge=28;if(t.clientX<=edge||t.clientX>=window.innerWidth-edge)start={x:t.clientX,y:t.clientY,edge:t.clientX<=edge?'left':'right'};else start=null},{passive:true});window.addEventListener('touchend',e=>{if(!start||e.changedTouches?.length!==1){start=null;return}const t=e.changedTouches[0],dx=t.clientX-start.x,dy=t.clientY-start.y,valid=Math.abs(dy)<55&&Math.abs(dx)>85&&((start.edge==='left'&&dx>85)||(start.edge==='right'&&dx< -85));start=null;if(valid)enjazSwipeBack()},{passive:true});window.addEventListener('touchcancel',()=>{start=null},{passive:true})})();
async function restorePageIfNeeded(){return false}

const splash=document.getElementById('appSplash');
if(splash){const hide=()=>splash.classList.add('is-hidden');window.addEventListener('load',()=>setTimeout(hide,150),{once:true});window.addEventListener('enjaz:view-ready',hide,{once:true});setTimeout(hide,2500)}
if(db){db.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY')setTimeout(showPasswordRecovery,0);if(!['SIGNED_IN','SIGNED_OUT','TOKEN_REFRESHED','INITIAL_SESSION','PASSWORD_RECOVERY'].includes(event))return;if(event!=='PASSWORD_RECOVERY'&&enjazAuthKey(session?.user)===enjazAuthRenderedKey)return;setTimeout(()=>{authUI()},0)});
authUI()}else toast('أضف إعدادات Supabase لتشغيل الحسابات والطلبات.');
function optimizeEnjazImages(root=document){const imgs=root.querySelectorAll?root.querySelectorAll('img'):[];imgs.forEach(img=>{if(img.dataset.enjazImageOptimized)return;img.dataset.enjazImageOptimized='1';img.decoding='async';if(!img.closest('#appSplash,#appHeader')&&!img.hasAttribute('loading'))img.loading='lazy';if(!img.hasAttribute('fetchpriority')&&img.loading==='lazy')img.fetchPriority='low'})}
optimizeEnjazImages();
if('MutationObserver'in window){const imageObserver=new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1){if(node.matches?.('img'))optimizeEnjazImages({querySelectorAll:()=>[node]});optimizeEnjazImages(node)}});imageObserver.observe(document.body,{childList:true,subtree:true})}
// ENJAZ automatic PWA updates: check on startup/return and reload only after
// the new worker controls an already-running page. Saved page/session state is restored.
if('serviceWorker'in navigator){
  let enjazHadController=!!navigator.serviceWorker.controller;
  let enjazUpdateReloadScheduled=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(!enjazHadController){enjazHadController=true;return}
    if(enjazUpdateReloadScheduled)return;
    enjazUpdateReloadScheduled=true;
    try{if(typeof saveEnjazSessionState==='function')saveEnjazSessionState()}catch(e){}
    window.setTimeout(()=>window.location.reload(),250);
  });
  const checkEnjazUpdate=async()=>{
    try{
      const registration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
      if(registration.waiting&&navigator.serviceWorker.controller){
        try{registration.waiting.postMessage({type:'ENJAZ_ACTIVATE_UPDATE'})}catch(e){}
      }
      await registration.update();
    }catch(e){console.warn('ENJAZ update check skipped',e)}
  };
  window.addEventListener('load',checkEnjazUpdate,{once:true});
  window.addEventListener('focus',checkEnjazUpdate);
  window.setInterval(checkEnjazUpdate,30*60*1000);
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='visible')checkEnjazUpdate();
  });
}

// Read-only bridge for the separately loaded V61 feature module.
window.ENJAZ_V61_CONTEXT=()=>({db,user,profile,toast,esc,money});

// Connection status bar with retry.
(()=>{const bar=document.createElement('div');bar.id='enjazOfflineBar';bar.setAttribute('role','status');bar.style.cssText='position:fixed;top:0;left:0;right:0;z-index:99999;display:none;gap:10px;align-items:center;justify-content:center;padding:calc(env(safe-area-inset-top) + 8px) 12px 8px;background:#8a1c12;color:#fff;font-size:14px';const text=document.createElement('span');text.textContent='النت مفصول. بنعرض آخر بيانات محفوظة.';const retry=document.createElement('button');retry.type='button';retry.textContent='حاول تاني';retry.style.cssText='border:0;border-radius:8px;padding:6px 12px;background:#fff;color:#8a1c12;font:inherit';bar.append(text,retry);document.body.appendChild(bar);
const show=v=>{bar.style.display=v?'flex':'none'};const recover=()=>{if(!navigator.onLine)return show(true);show(false);authUI().then(()=>refresh()).catch(e=>console.warn('Reconnect failed:',e))};
retry.onclick=recover;window.addEventListener('offline',()=>show(true));window.addEventListener('online',recover);show(!navigator.onLine)})();

// Courier: keep the screen awake and report location as soon as the app is visible again.
(()=>{let lock=null,busy=false,lastSent=0;
async function keepAwake(){if(busy||!db||!user||profile?.role!=='courier'||document.hidden||$('courierPanel')?.hidden)return;busy=true;
try{const {data}=await db.from('w_courier_presence').select('is_online').eq('user_id',user.id).maybeSingle();
let hint=$('enjazCourierHint');if(!hint){hint=document.createElement('p');hint.id='enjazCourierHint';hint.className='hint';hint.textContent='سيب التطبيق مفتوح والشاشة شغالة طول ما انت بتستقبل طلبات، عشان موقعك يفضل يتحدّث.';$('courierToggleOnline')?.insertAdjacentElement('afterend',hint)}hint.hidden=!data?.is_online;
if(!data?.is_online){await lock?.release();lock=null;return}
if((!lock||lock.released)&&navigator.wakeLock)lock=await navigator.wakeLock.request('screen').catch(()=>null);
if(Date.now()-lastSent>15000){lastSent=Date.now();navigator.geolocation?.getCurrentPosition(pos=>db.from('w_courier_presence').update({location:{type:'Point',coordinates:[pos.coords.longitude,pos.coords.latitude]},last_seen_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('user_id',user.id).then(()=>{}),()=>{},{enableHighAccuracy:true,timeout:10000,maximumAge:30000})}
}catch(e){console.warn('Courier keep-awake skipped:',e)}finally{busy=false}}
document.addEventListener('visibilitychange',keepAwake);window.addEventListener('enjaz:auth-ready',keepAwake);
$('courierToggleOnline')?.addEventListener('click',()=>{setTimeout(keepAwake,2000);setTimeout(keepAwake,17000)});
setInterval(keepAwake,30000)})();

// Show one product inside the open shop (used by offer links).
async function enjazFocusProduct(id){await ensureProductsByIds([id]);const p=products.find(x=>x.id===id),q=$('shopMenuSearch');if(!p||!q||document.querySelector('.page.active')?.id!=='shopPage')return;q.value=p.name;renderShopMenuSearch();setTimeout(()=>$('menuCategoryProducts')?.querySelector(`[data-add-product="${CSS.escape(id)}"]`)?.closest('.shop-menu-product')?.scrollIntoView({behavior:'smooth',block:'center'}),150)}
// Admin campaigns: pick what the notification opens instead of typing a link.
(()=>{const url=$('campaignActionUrl');if(!url||!db)return;
const make=(text,id)=>{const label=document.createElement('label');label.textContent=text;const select=document.createElement('select');select.id=id;label.appendChild(select);return {label,select}};
const shop=make('العرض يفتح إيه؟','campaignTargetShop'),product=make('منتج معيّن (اختياري)','campaignTargetProduct');
const anchor=url.closest('label')||url;anchor.before(shop.label,product.label);product.label.hidden=true;
const option=(value,text)=>{const o=document.createElement('option');o.value=value;o.textContent=text;return o};
let rows=[];
async function fill(){if(profile?.role!=='admin')return;const {data,error}=await db.from('w_shops').select('id,name,slug').eq('is_active',true).order('name');if(error)return console.warn(error.message);rows=data||[];const keep=shop.select.value;shop.select.replaceChildren(option('','لينك مكتوب بإيدي / بدون'),...rows.map(x=>option(x.id,x.name)));shop.select.value=keep}
const link=()=>{const x=rows.find(r=>String(r.id)===shop.select.value);if(!x){url.value='';return}const q=new URLSearchParams(x.slug?{shop:x.slug}:{shop_id:x.id});if(product.select.value)q.set('product',product.select.value);url.value='?'+q.toString()};
shop.select.onchange=async()=>{const id=shop.select.value;product.select.replaceChildren(option('','المطعم كله'));product.label.hidden=!id;link();if(!id)return;const {data}=await db.from('w_products').select('id,name').eq('shop_id',id).eq('is_available',true).order('name');if(shop.select.value===id)product.select.append(...(data||[]).map(x=>option(x.id,x.name)))};
product.select.onchange=link;
window.addEventListener('enjaz:auth-ready',fill);shop.select.addEventListener('focus',()=>{if(!rows.length)fill()});fill()})();

$('forgotPassword')?.addEventListener('click',forgotPassword);

async function deleteMyAccount(){if(!db||!user)return toast('سجّل الدخول أولًا.');
const typed=prompt('حذف الحساب نهائي: هيتمسح اسمك ورقمك وبريدك وعناوينك، ونقاطك هتضيع. اكتب كلمة: حذف');
if(typed===null)return;
if(typed.trim()!=='حذف')return toast('لم يتم الحذف.');
const button=$('deleteAccount');button.disabled=true;
const {error}=await db.rpc('w_delete_my_account');
if(error){button.disabled=false;return toast(error.message)}
try{await db.auth.signOut({scope:'local'})}catch(e){}
try{Object.keys(localStorage).filter(k=>k.startsWith('enjaz')).forEach(k=>localStorage.removeItem(k))}catch(e){}
alert('تم حذف حسابك.');location.replace(location.pathname)}
$('deleteAccount')?.addEventListener('click',deleteMyAccount);

// PWA install affordance: show a clear message when Enjaz is already installed.
(function initEnjazInstallPrompt(){
  if(window.__enjazInstallPromptBound)return;window.__enjazInstallPromptBound=true;
  let deferredPrompt=null;
  const installed=()=>window.matchMedia?.('(display-mode: standalone)').matches||window.navigator.standalone===true;
  const button=document.createElement('button');button.type='button';button.id='enjazInstallAppButton';button.className='enjaz-install-floating';button.textContent='تثبيت إنجاز';button.setAttribute('aria-label','تثبيت تطبيق إنجاز');
  button.onclick=async()=>{if(installed()){toast('تطبيق إنجاز مثبت بالفعل على جهازك.');return}if(!deferredPrompt){toast('لو التطبيق مثبت بالفعل افتحه من الشاشة الرئيسية، ولو مش مثبت استخدم خيار «إضافة إلى الشاشة الرئيسية» من قائمة المتصفح.');return}deferredPrompt.prompt();try{const choice=await deferredPrompt.userChoice;if(choice?.outcome==='accepted')button.hidden=true}catch{}deferredPrompt=null};
  document.body.appendChild(button);
  if(installed())button.textContent='إنجاز مثبت';
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;button.hidden=false;button.textContent='تثبيت إنجاز'});
  window.addEventListener('appinstalled',()=>{deferredPrompt=null;button.textContent='إنجاز مثبت';toast('تطبيق إنجاز مثبت بالفعل على جهازك.');});
})();

document.addEventListener('click',e=>{if(e.target.closest('#openCustomerShopOrderPreview'))openCustomerShopOrderPreview()});

// Home search: products across all shops.
let enjazProductSearchTimer=0,enjazProductSearchLast={q:'',rows:[]};
function enjazRenderProductHits(q,rows){const box=$('productSearchResults');if(!box||($('search')?.value||'').trim()!==q)return;box.hidden=false;
const shopsBox=$('homeShopSearchResults');if(shopsBox&&!shopsBox.querySelector('[data-open-shop]'))shopsBox.hidden=rows.length>0;
box.innerHTML=rows.length?'<h3 class="hit-title">منتجات</h3>'+rows.map(x=>`<button type="button" class="product-hit" data-hit="${esc(x.id)}" data-hit-shop="${esc(x.shop_id)}">${x.image_url?`<img src="${esc(x.image_url)}" alt="" loading="lazy">`:''}<span><b>${esc(x.name)}</b><small>${esc(x.shop_name)}</small></span><strong>${money(x.price)}</strong></button>`).join(''):'<p class="muted">مفيش منتجات بالاسم ده.</p>';
box.querySelectorAll('[data-hit]').forEach(b=>b.onclick=async()=>{await openShop(b.dataset.hitShop);if(document.querySelector('.page.active')?.id==='shopPage')enjazFocusProduct(b.dataset.hit)})}
function enjazSearchProducts(raw){const q=String(raw||'').trim(),box=$('productSearchResults');clearTimeout(enjazProductSearchTimer);if(!box)return;
if(q.length<2||!db){box.innerHTML='';box.hidden=true;return}
if(enjazProductSearchLast.q===q)return enjazRenderProductHits(q,enjazProductSearchLast.rows);
enjazProductSearchTimer=setTimeout(async()=>{const {data,error}=await db.rpc('w_search_products',{p_query:q});if(error)return console.warn('Product search failed:',error.message);enjazProductSearchLast={q,rows:data||[]};enjazRenderProductHits(q,data||[])},300)}

// Most ordered products of the open shop.
async function enjazLoadPopular(shopId){$('menuPopular')?.remove();const {data,error}=await db.rpc('w_shop_popular_products',{p_shop_id:shopId});
if(error||String(window.currentShopId)!==String(shopId))return;
const list=(data||[]).map(r=>products.find(p=>p.id===r.product_id)).filter(Boolean);if(list.length<2)return;$('menuPopular')?.remove();
const box=document.createElement('div');box.id='menuPopular';box.innerHTML='<h3>🔥 الأكثر طلبًا</h3><div class="popular-row">'+list.map(p=>`<button type="button" class="popular-item" data-popular="${esc(p.id)}"><b>${esc(p.name)}</b><span>${money(p.price)}</span></button>`).join('')+'</div>';
$('menuCategoryTitle')?.before(box);
box.querySelectorAll('[data-popular]').forEach(b=>b.onclick=async()=>{const p=products.find(x=>x.id===b.dataset.popular);if(p&&await requireShopOpen(p.shop_id))openProductCustomize(p.id)})}

// Google sign-in: the button appears only when the provider is enabled in Supabase.
(async()=>{const anchor=$('forgotPassword');if(!db||!anchor)return;
try{const r=await fetch(window.ENJAZ_SUPABASE_URL+'/auth/v1/settings',{headers:{apikey:window.ENJAZ_SUPABASE_KEY}});if(!(await r.json())?.external?.google)return}catch{return}
const b=document.createElement('button');b.type='button';b.id='googleLogin';b.className='secondary full';b.textContent='المتابعة بحساب Google';
b.onclick=async()=>{b.disabled=true;const {error}=await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:authReturnUrl()}});if(error){b.disabled=false;toast(authErrorMessage(error))}};
anchor.after(b)})();

// Global pause banner.
let enjazAppStatus={orders_paused:false,message:''};
async function enjazLoadAppStatus(){if(!db)return;const {data,error}=await db.from('w_app_status').select('orders_paused,message').eq('id',1).maybeSingle();if(error||!data)return;enjazAppStatus=data;
let bar=$('enjazPausedBar');if(!data.orders_paused){bar?.remove();return}
if(!bar){bar=document.createElement('div');bar.id='enjazPausedBar';bar.setAttribute('role','status')}
bar.textContent='⏸ '+(data.message||'استقبال الطلبات متوقف مؤقتًا. تقدر تتصفح وتطلب بعدين.');
for(const id of ['homePage','cartPage','checkoutPage']){const page=$(id);if(page){const copy=id==='homePage'?bar:bar.cloneNode(true);if(id!=='homePage'){copy.removeAttribute('id');page.querySelector('.enjaz-paused-copy')?.remove();copy.className='enjaz-paused-copy'}page.prepend(copy)}}
}
enjazLoadAppStatus();document.addEventListener('visibilitychange',()=>{if(!document.hidden)enjazLoadAppStatus()});
new MutationObserver(()=>{if(!enjazAppStatus.orders_paused)document.querySelectorAll('.enjaz-paused-copy').forEach(x=>x.remove())}).observe(document.body,{childList:true,subtree:false});

// Admin: pause switch and staff accounts.
function enjazAdminTools(){const tab=$('ordersTab');if(!tab||profile?.role!=='admin'||$('enjazOpsTools'))return;
const box=document.createElement('section');box.id='enjazOpsTools';box.className='panel';
box.innerHTML='<h3>⏸ وقف استقبال الطلبات</h3><p class="hint" id="pauseState"></p><label>رسالة تظهر للعملاء (اختياري)<input id="pauseMessage" maxlength="200" placeholder="مثال: متوقفين بسبب المطر، راجعين بعد ساعة"></label><button type="button" id="pauseToggle" class="primary full"></button><h3>👤 موظفين متابعة الطلبات</h3><p class="hint">الموظف يشوف الطلبات ويغير حالتها ويعين المندوب بس. لازم يكون عنده حساب عميل الأول.</p><label>إيميل الموظف<input id="staffEmail" type="email" dir="ltr"></label><button type="button" id="staffAdd" class="secondary full">إضافة موظف</button><div id="staffList"></div>';
tab.prepend(box);
const paint=()=>{$('pauseState').textContent=enjazAppStatus.orders_paused?'الطلبات متوقفة دلوقتي.':'الطلبات شغالة.';$('pauseToggle').textContent=enjazAppStatus.orders_paused?'تشغيل استقبال الطلبات':'وقف استقبال الطلبات';$('pauseMessage').value=enjazAppStatus.message||''};
$('pauseToggle').onclick=async()=>{const next=!enjazAppStatus.orders_paused;if(!confirm(next?'وقف استقبال الطلبات لكل العملاء؟':'تشغيل استقبال الطلبات؟'))return;const {error}=await db.from('w_app_status').update({orders_paused:next,message:$('pauseMessage').value.trim()||null,updated_at:new Date().toISOString()}).eq('id',1);if(error)return toast(error.message);await enjazLoadAppStatus();paint();toast('تم')};
const list=async()=>{const {data,error}=await db.rpc('w_admin_list_staff');if(error)return toast(error.message);$('staffList').innerHTML=(data||[]).map(x=>`<div class="admin-row"><div class="meta"><b>${esc(x.full_name||'موظف')}</b><small>${esc(x.email)}</small></div><button type="button" class="danger" data-staff-remove="${esc(x.user_id)}">إلغاء</button></div>`).join('')||'<p class="hint">مفيش موظفين.</p>';$('staffList').querySelectorAll('[data-staff-remove]').forEach(b=>b.onclick=async()=>{if(!confirm('إلغاء صلاحية الموظف؟'))return;const {error}=await db.rpc('w_admin_remove_staff',{p_user_id:b.dataset.staffRemove});if(error)return toast(error.message);list()})};
$('staffAdd').onclick=async()=>{const email=$('staffEmail').value.trim();if(!email)return toast('اكتب إيميل الموظف.');const {error}=await db.rpc('w_admin_add_staff',{p_email:email});if(error)return toast(error.message);$('staffEmail').value='';toast('تمت إضافة الموظف');list()};
enjazLoadAppStatus().then(paint);list()}

// Staff: order follow-up page.
async function enjazLoadStaffBoard(){const host=$('staffOrders');if(!host||!$('staffPage')?.classList.contains('active'))return;
const {data,error}=await db.rpc('w_staff_board');if(error){host.innerHTML=`<p class="hint">${esc(error.message)}</p>`;return}
if(host.contains(document.activeElement)&&document.activeElement.tagName==='SELECT')return;
const couriers=data.couriers||[];
host.innerHTML=(data.orders||[]).map(o=>{const closed=['delivered','cancelled'].includes(o.status),courier=couriers.find(c=>c.id===o.assigned_courier_id);return `<article class="order"><b>طلب #${orderCode(o.id)} — ${esc(statusAr(o.status))}</b><p>${esc(o.delivery_address||'')}</p><p>${esc(o.customer_name||'عميل')} ${o.customer_phone?`· <a href="tel:${esc(o.customer_phone)}" dir="ltr">${esc(o.customer_phone)}</a>`:''}</p><small>${esc(o.items||'')}</small><small class="hint">المندوب: ${esc(courier?.name||'لسه متعينش')}${courier&&!o.courier_accepted&&!closed?' (لسه مقبلش)':''} · ${new Date(o.created_at).toLocaleString('ar-EG')}</small>${closed?'':`<label>الحالة<select data-staff-status="${esc(o.id)}">${['pending','accepted','preparing','ready_for_pickup','picked_up','out_for_delivery','delivered','cancelled'].map(v=>`<option value="${v}" ${o.status===v?'selected':''}>${statusAr(v)}</option>`).join('')}</select></label>${['picked_up','out_for_delivery'].includes(o.status)?'':`<label>المندوب<select data-staff-courier="${esc(o.id)}"><option value="">اختار مندوب</option>${couriers.map(c=>`<option value="${esc(c.id)}" ${c.id===o.assigned_courier_id?'selected':''}>${esc(c.name||'مندوب')}${c.online?' 🟢':''}</option>`).join('')}</select></label>`}`}</article>`}).join('')||'<p class="hint">مفيش طلبات حالية.</p>';
host.querySelectorAll('[data-staff-status]').forEach(el=>el.onchange=async()=>{el.blur();if(el.value!=='pending'&&confirm(`تغيير الحالة إلى «${statusAr(el.value)}»؟`)){const {error}=await db.rpc('w_staff_set_status',{p_order_id:el.dataset.staffStatus,p_status:el.value});if(error)toast(error.message)}enjazLoadStaffBoard()});
host.querySelectorAll('[data-staff-courier]').forEach(el=>el.onchange=async()=>{el.blur();if(el.value){const {error}=await db.rpc('w_staff_assign_courier',{p_order_id:el.dataset.staffCourier,p_courier_id:el.value});toast(error?error.message:'تم تعيين المندوب')}enjazLoadStaffBoard()})}
window.enjazReloadStaff=enjazLoadStaffBoard;
async function enjazSetupStaff(){const button=$('enjazStaffButton');
if(!db||!user||user.is_anonymous||profile?.role!=='customer'){button?.remove();return}
const {data,error}=await db.rpc('w_is_staff');if(error||data!==true){button?.remove();return}
if(!$('staffPage')){const page=document.createElement('section');page.id='staffPage';page.className='page';page.hidden=true;page.innerHTML='<section class="panel"><button class="secondary back-btn" type="button" id="staffBack">← حسابي</button><h2>📋 متابعة الطلبات</h2><button type="button" class="secondary full" id="staffRefresh">تحديث</button><div id="staffOrders"></div></section>';$('accountPage')?.after(page);$('staffBack').onclick=()=>showPage('accountPage');$('staffRefresh').onclick=enjazLoadStaffBoard;new MutationObserver(enjazLoadStaffBoard).observe(page,{attributes:true,attributeFilter:['class']});setInterval(()=>{if(!document.hidden)enjazLoadStaffBoard()},30000)}
const menu=document.querySelector('#accountPage .account-menu');if(menu&&!$('enjazStaffButton')){const b=document.createElement('button');b.type='button';b.id='enjazStaffButton';b.className='account-action';b.innerHTML='<span class="account-icon">📋</span><span class="account-action-copy"><b>متابعة الطلبات</b><small>لوحة الموظف</small></span><span class="account-chevron">‹</span>';b.onclick=()=>showPage('staffPage');menu.prepend(b)}}
window.addEventListener('enjaz:auth-ready',()=>{enjazAdminTools();enjazSetupStaff()});
setTimeout(()=>{enjazAdminTools();enjazSetupStaff()},3000);

// Floating cart bar while browsing a shop.
function enjazUpdateCartBar(){let bar=$('enjazCartBar');const count=cart.reduce((n,x)=>n+x.qty,0);
if(!count){bar?.remove();return}
if(!bar){bar=document.createElement('button');bar.type='button';bar.id='enjazCartBar';bar.onclick=()=>{renderCart();showPage('cartPage')};document.body.appendChild(bar)}
bar.innerHTML=`<span class="cart-bar-count">${count}</span><span>عرض السلة</span><strong>${money(cart.reduce((n,x)=>n+x.price*x.qty,0))}</strong>`}

// Quick shop manager (admin): search, switch on/off, edit a shop and its products in one screen.
const enjazQuick={shops:[],merchants:[],products:null,query:''};
function enjazQuickSetShops(rows,merchants){enjazQuick.shops=rows;enjazQuick.merchants=merchants;enjazQuickRender()}
function enjazQuickSetProducts(rows){enjazQuick.products=rows;enjazQuickRender()}
function enjazQuickNorm(v){return String(v||'').toLocaleLowerCase('ar').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').trim()}
function enjazQuickImage(url){return url?`<img src="${esc(url)}" alt="" loading="lazy">`:'<span aria-hidden="true">🏪</span>'}
function enjazQuickRender(){const host=$('quickShopList');if(!host)return;
 const q=enjazQuickNorm(enjazQuick.query),rows=enjazQuick.shops.filter(x=>!q||enjazQuickNorm(x.name+' '+x.category).includes(q));
 host.innerHTML=rows.map(x=>{const count=enjazQuick.products?enjazQuick.products.filter(p=>p.shop_id===x.id).length:null;
  return `<div class="qs-row"><button type="button" class="qs-open" data-qs-open="${esc(x.id)}"><span class="qs-thumb">${enjazQuickImage(x.logo_image_url||x.image_url)}</span><span class="qs-info"><b>${esc(x.name)}</b><small>${count===null?'…':count+' منتج'} · ${x.owner_id?'مربوط بتاجر':'<em>بدون تاجر</em>'}</small></span></button><button type="button" class="qs-switch${x.is_active?' on':''}" data-qs-toggle="${esc(x.id)}" aria-pressed="${!!x.is_active}">${x.is_active?'شغال':'موقوف'}</button></div>`}).join('')||'<p class="muted">مفيش محلات مطابقة.</p>';
 host.querySelectorAll('[data-qs-open]').forEach(b=>b.onclick=()=>enjazQuickOpen(b.dataset.qsOpen));
 host.querySelectorAll('[data-qs-toggle]').forEach(b=>b.onclick=async()=>{const x=enjazQuick.shops.find(r=>r.id===b.dataset.qsToggle);if(!x)return;b.disabled=true;
  const {error}=await db.from('w_shops').update({is_active:!x.is_active}).eq('id',x.id);
  if(error){b.disabled=false;return toast('تعذر الحفظ: '+error.message)}
  x.is_active=!x.is_active;enjazQuickRender();toast(x.is_active?'المحل اشتغل':'المحل اتوقف');refresh()});
}
function enjazQuickClose(){$('quickShopEditor')?.remove();document.body.classList.remove('qs-lock');enjazQuickRender();refresh()}
function enjazQuickOpen(id){
 const shop=id?enjazQuick.shops.find(x=>String(x.id)===String(id)):null;if(id&&!shop)return;
 $('quickShopEditor')?.remove();document.body.classList.add('qs-lock');
 const box=document.createElement('div');box.id='quickShopEditor';box.className='qs-editor';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
 box.innerHTML=`<div class="qs-sheet"><div class="qs-head"><button type="button" class="secondary" id="qsClose">← رجوع</button><b>${shop?esc(shop.name):'محل جديد'}</b></div>${shop?'<div class="qs-tabs"><button type="button" class="on" data-qs-tab="info">البيانات</button><button type="button" data-qs-tab="products">المنتجات</button><button type="button" data-qs-tab="offers">العروض</button></div>':''}<div id="qsBody"></div></div>`;
 document.body.appendChild(box);$('qsClose').onclick=enjazQuickClose;
 box.querySelectorAll('[data-qs-tab]').forEach(b=>b.onclick=()=>{box.querySelectorAll('[data-qs-tab]').forEach(x=>x.classList.toggle('on',x===b));({info:enjazQuickInfo,products:enjazQuickProducts,offers:enjazQuickOffers})[b.dataset.qsTab](shop)});
 enjazQuickInfo(shop);
}
function enjazQuickInfo(shop){const body=$('qsBody');if(!body)return;
 const v=k=>esc(shop?.[k]||''),taken=new Set(enjazQuick.shops.filter(x=>x.owner_id&&x.id!==shop?.id).map(x=>x.owner_id));
 const categories=[...($('newShopCat')?.options||[])].map(o=>o.value);if(shop?.category&&!categories.includes(shop.category))categories.push(shop.category);
 body.innerHTML=`<label>اسم المحل<input id="qsName" maxlength="120" value="${v('name')}"></label>
 <label>القسم<select id="qsCategory">${categories.map(c=>`<option value="${esc(c)}"${c===shop?.category?' selected':''}>${esc(c)}</option>`).join('')}</select></label>
 <label>رقم التليفون<input id="qsPhone" type="tel" dir="ltr" value="${v('phone')}"></label>
 <label>العنوان<input id="qsAddress" value="${v('address')}"></label>
 <label>وصف قصير<input id="qsDescription" value="${v('description')}"></label>
 <label>صاحب المحل (حساب التاجر)<select id="qsOwner"><option value="">بدون تاجر</option>${enjazQuick.merchants.filter(m=>!taken.has(m.id)).map(m=>`<option value="${esc(m.id)}"${m.id===shop?.owner_id?' selected':''}>${esc(m.full_name||'تاجر')} ${esc(m.phone||'')}</option>`).join('')}</select></label>
 ${shop?`<label>رابط المحل المخصص (إنجليزي بدون مسافات)<input id="qsSlug" dir="ltr" value="${v('slug')}"></label>`:''}
 <label>صورة المحل<input id="qsLogo" type="file" accept="image/jpeg,image/png,image/webp"></label>
 <label>صورة الغلاف<input id="qsCover" type="file" accept="image/jpeg,image/png,image/webp"></label>
 <button type="button" class="primary full" id="qsSave">${shop?'حفظ':'إضافة المحل'}</button>
 ${shop?'<button type="button" class="danger full" id="qsDelete">حذف المحل</button>':'<p class="hint">المحل الجديد بيتضاف موقوف. ضيف منتجاته وبعدين شغّله.</p>'}`;
 $('qsSave').onclick=async()=>{const name=$('qsName').value.trim();if(!name)return toast('اكتب اسم المحل.');
  const button=$('qsSave');button.disabled=true;
  try{const data={name,category:$('qsCategory').value,phone:$('qsPhone').value.trim()||null,address:$('qsAddress').value.trim()||null,description:$('qsDescription').value.trim(),owner_id:$('qsOwner').value||null};
   if(shop){data.slug=normalizeShopSlug($('qsSlug').value);if(!data.slug){button.disabled=false;return toast('الرابط لازم يكون حروف إنجليزية صغيرة وأرقام وشرطات فقط.')}}
   const logo=$('qsLogo').files?.[0],cover=$('qsCover').files?.[0];
   if(logo)data.image_url=data.logo_image_url=await uploadImage(logo,'shops');
   if(cover)data.cover_url=data.cover_image_url=await uploadImage(cover,'shop-covers');
   if(shop){const {error}=await db.from('w_shops').update(data).eq('id',shop.id);if(error)throw error;Object.assign(shop,data);toast('تم الحفظ ✓');document.querySelector('#quickShopEditor .qs-head b').textContent=name}
   else{const {data:created,error}=await db.from('w_shops').insert({...data,slug:generatedShopSlug(name)+'-'+crypto.randomUUID().slice(0,4),is_active:false}).select('*').single();if(error)throw error;
    enjazQuick.shops.unshift(created);await ensureShopSections(created.id);toast('المحل اتضاف ✓');enjazQuickOpen(created.id);document.querySelector('#quickShopEditor [data-qs-tab="products"]')?.click();return}
  }catch(e){toast(String(e.message).includes('w_shops_slug_lower_uidx')?'الرابط مستخدم بالفعل. اختار رابطًا مختلفًا.':'تعذر الحفظ: '+(e.message||e))}
  button.disabled=false};
 if($('qsDelete'))$('qsDelete').onclick=async()=>{if(!confirm(`حذف «${shop.name}» وكل منتجاته نهائيًا؟ لا يمكن التراجع.`))return;
  const {error}=await db.from('w_shops').delete().eq('id',shop.id);if(error)return toast('تعذر حذف المحل: '+error.message);
  enjazQuick.shops.splice(enjazQuick.shops.indexOf(shop),1);toast('تم حذف المحل.');enjazQuickClose()};
}
async function enjazQuickOffers(shop){const body=$('qsBody');if(!body)return;
 body.innerHTML='<p class="muted">جاري تحميل العروض…</p>';
 const [offers,items]=await Promise.all([db.from('w_shop_offers').select('*').eq('shop_id',shop.id).order('created_at',{ascending:false}),db.from('w_products').select('id,name,category').eq('shop_id',shop.id).order('name')]);
 if(!$('quickShopEditor')||!body.isConnected||!document.querySelector('#quickShopEditor [data-qs-tab="offers"].on'))return;
 if(offers.error||items.error){body.innerHTML=`<p class="hint">تعذر التحميل: ${esc((offers.error||items.error).message)}</p>`;return}
 const rows=offers.data||[],list=items.data||[],categories=[...new Set(list.map(p=>p.category).filter(Boolean))];
 const target=o=>o.product_id?'على '+(list.find(p=>p.id===o.product_id)?.name||'منتج'):o.category_name?'على قسم '+String(o.category_name).replace(SECTION_PATH_SEP,' / '):o.applies_to_all?'على كل المنيو':'إعلان من غير خصم';
 const state=o=>o.status!=='approved'?offerStatusAr(o):!o.is_active?'موقوف':o.ends_at&&new Date(o.ends_at)<=new Date()?'انتهى':'شغال';
 body.innerHTML=`<label>الخصم على إيه؟<select id="qsOfferTarget"><option value="all">كل المنيو</option>${categories.map(c=>`<option value="c:${esc(c)}">قسم: ${esc(c)}</option>`).join('')}${list.map(p=>`<option value="p:${esc(p.id)}">منتج: ${esc(p.name)}</option>`).join('')}</select></label>
 <div class="two"><label>نوع الخصم<select id="qsOfferType"><option value="percent">نسبة ٪</option><option value="amount">مبلغ بالجنيه</option></select></label><label>القيمة<input id="qsOfferValue" type="number" min="1" inputmode="decimal" placeholder="مثلا 10"></label></div>
 <label>آخر يوم للعرض (اختياري)<input id="qsOfferEnd" type="date"></label>
 <label class="checkline"><input id="qsOfferBanner" type="checkbox"> يظهر كمان في بانر الرئيسية</label>
 <button type="button" class="primary full" id="qsOfferAdd">تشغيل العرض</button>
 <div class="qs-offers">${rows.map(o=>`<div class="qs-offer"><span><b>${o.discount_value?esc(offerDiscountText(o)):esc(o.title||'عرض')}</b><small>${esc(target(o))} · ${state(o)}${o.ends_at?' · لحد '+esc(new Date(o.ends_at).toLocaleDateString('ar-EG')):''}</small></span><button type="button" class="danger" data-qs-offer-remove="${esc(o.id)}">حذف</button></div>`).join('')||'<p class="muted">مفيش عروض للمحل ده.</p>'}</div>`;
 const reload=()=>{loadPublicShopOffers();enjazQuickOffers(shop)};
 $('qsOfferAdd').onclick=async()=>{const value=Number($('qsOfferValue').value),type=$('qsOfferType').value,choice=$('qsOfferTarget').value,end=$('qsOfferEnd').value;
  if(!(value>0))return toast('اكتب قيمة الخصم.');if(type==='percent'&&value>100)return toast('نسبة الخصم لا تتجاوز 100%.');
  const endsAt=end?new Date(end+'T23:59:59'):null;if(endsAt&&endsAt<=new Date())return toast('تاريخ انتهاء العرض فات.');
  $('qsOfferAdd').disabled=true;
  const {error}=await db.from('w_shop_offers').insert({shop_id:shop.id,title:'خصم خاص',discount_type:type,discount_value:value,product_id:choice.startsWith('p:')?choice.slice(2):null,category_name:choice.startsWith('c:')?choice.slice(2):null,applies_to_all:choice==='all',ends_at:endsAt?endsAt.toISOString():null,status:'approved',is_active:true,show_in_banner:$('qsOfferBanner').checked});
  if(error){$('qsOfferAdd').disabled=false;return toast('تعذر حفظ العرض: '+error.message)}
  toast('العرض اشتغل ✓');reload()};
 body.querySelectorAll('[data-qs-offer-remove]').forEach(b=>b.onclick=async()=>{if(!confirm('حذف العرض ده؟'))return;const {error}=await db.from('w_shop_offers').delete().eq('id',b.dataset.qsOfferRemove);if(error)return toast('تعذر الحذف: '+error.message);toast('العرض اتحذف.');reload()});
}
async function enjazQuickProducts(shop){const body=$('qsBody');if(!body)return;
 body.innerHTML='<p class="muted">جاري تحميل المنتجات…</p>';
 const {data,error}=await db.from('w_products').select('id,shop_id,name,price,category,image_url,is_available').eq('shop_id',shop.id).order('category').order('name');
 if(!$('quickShopEditor')||!body.isConnected||!document.querySelector('#quickShopEditor [data-qs-tab="products"].on'))return;
 if(error){body.innerHTML=`<p class="hint">تعذر تحميل المنتجات: ${esc(error.message)}</p>`;return}
 const items=data||[],categories=[...new Set(items.map(p=>p.category).filter(Boolean))];
 const sync=()=>{if(enjazQuick.products){enjazQuick.products=enjazQuick.products.filter(p=>p.shop_id!==shop.id).concat(items);window._allProducts=enjazQuick.products}};
 body.innerHTML=`<div class="qs-add"><input id="qsNewName" placeholder="اسم منتج جديد"><input id="qsNewPrice" type="number" min="0" inputmode="decimal" placeholder="السعر"><input id="qsNewCategory" list="qsCategories" placeholder="القسم"><button type="button" class="primary" id="qsAdd">إضافة</button></div><datalist id="qsCategories">${categories.map(c=>`<option value="${esc(c)}">`).join('')}</datalist><input id="qsSearch" type="search" placeholder="دوّر على منتج…"><p class="hint">عدّل الاسم أو السعر واخرج من الخانة، بيتحفظ لوحده. اضغط على الصورة لتغييرها.</p><div id="qsProducts"></div>`;
 const draw=()=>{const q=enjazQuickNorm($('qsSearch').value),list=$('qsProducts');
  const rows=items.filter(p=>!q||enjazQuickNorm(p.name+' '+p.category).includes(q));
  list.innerHTML=rows.slice(0,60).map(p=>`<div class="qs-product" data-qs-product="${esc(p.id)}"><label class="qs-thumb" title="تغيير الصورة">${p.image_url?`<img src="${esc(p.image_url)}" alt="" loading="lazy">`:'<span aria-hidden="true">📷</span>'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden data-qs-image></label><input data-qs-name value="${esc(p.name)}" aria-label="اسم المنتج"><input data-qs-price type="number" min="0" inputmode="decimal" value="${Number(p.price)}" aria-label="السعر"><button type="button" class="qs-switch${p.is_available?' on':''}" data-qs-available>${p.is_available?'متاح':'خلصان'}</button><button type="button" class="qs-remove" data-qs-remove aria-label="حذف المنتج">✕</button></div>`).join('')+(rows.length>60?`<p class="hint">ظاهر 60 من ${rows.length}. استخدم البحث للوصول للباقي.</p>`:'')||'<p class="muted">مفيش منتجات.</p>';
  list.querySelectorAll('[data-qs-product]').forEach(row=>{const p=items.find(x=>x.id===row.dataset.qsProduct);
   const save=async changes=>{const {error}=await db.from('w_products').update(changes).eq('id',p.id);if(error){toast('تعذر الحفظ: '+error.message);return false}Object.assign(p,changes);sync();toast('تم الحفظ ✓');return true};
   row.querySelector('[data-qs-name]').onchange=async e=>{const name=e.target.value.trim();if(!name||!await save({name}))e.target.value=p.name};
   row.querySelector('[data-qs-price]').onchange=async e=>{const price=Number(e.target.value);if(e.target.value===''||!(price>=0)||!await save({price}))e.target.value=p.price};
   row.querySelector('[data-qs-available]').onclick=async e=>{e.target.disabled=true;if(await save({is_available:!p.is_available}))draw();else e.target.disabled=false};
   row.querySelector('[data-qs-image]').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{toast('جاري رفع الصورة…');if(await save({image_url:await uploadImage(file,'products')}))draw()}catch(err){toast(err.message||'تعذر رفع الصورة')}};
   row.querySelector('[data-qs-remove]').onclick=async()=>{if(!confirm(`حذف «${p.name}»؟`))return;const {error}=await db.from('w_products').delete().eq('id',p.id);if(error)return toast('تعذر الحذف: '+error.message);items.splice(items.indexOf(p),1);sync();draw()};
  })};
 $('qsSearch').oninput=draw;
 $('qsAdd').onclick=async()=>{const name=$('qsNewName').value.trim(),raw=$('qsNewPrice').value,price=Number(raw);if(!name||raw===''||!(price>=0))return toast('اكتب اسم المنتج والسعر.');
  $('qsAdd').disabled=true;const {data:created,error}=await db.from('w_products').insert({shop_id:shop.id,name,price,category:$('qsNewCategory').value.trim()||'غير مصنف',is_available:true}).select('id,shop_id,name,price,category,image_url,is_available').single();
  $('qsAdd').disabled=false;if(error)return toast('تعذرت الإضافة: '+error.message);
  items.unshift(created);sync();$('qsNewName').value=$('qsNewPrice').value='';$('qsSearch').value='';draw();$('qsNewName').focus();toast('المنتج اتضاف ✓')};
 draw();
}
(()=>{const search=$('quickShopSearch');if(!search)return;
 search.oninput=()=>{enjazQuick.query=search.value;enjazQuickRender()};
 $('quickShopAdd').onclick=()=>enjazQuickOpen(null);
 $('shopsAdvanced')?.addEventListener('toggle',()=>{if($('shopsAdvanced').open&&!$('adminProducts')?.querySelector('[data-product-list-item]'))loadAdmin()});
})();

// One-page checkout: buttons drive the original (hidden) selects, so all order logic stays the same.
function enjazSyncCheckoutUI(){const page=$('checkoutPage');if(!page)return;
 const schedule=$('checkoutScheduleType');page.querySelectorAll('[data-co-value]').forEach(b=>b.classList.toggle('on',b.dataset.coValue===schedule?.value));
 const pay=$('payment');if(pay){const options=[...pay.options],transfers=options.filter(o=>o.value!=='cash'&&o.value!=='wallet'),isTransfer=transfers.some(o=>o.value===pay.value);
  page.querySelectorAll('[data-pay]').forEach(b=>{b.classList.toggle('on',b.dataset.pay===(isTransfer?'transfer':pay.value));b.disabled=b.dataset.pay==='wallet'&&!!options.find(o=>o.value==='wallet')?.disabled});
  const chips=$('transferChips');if(chips){chips.hidden=!isTransfer;chips.innerHTML=transfers.filter(o=>!o.disabled&&!o.hidden).map(o=>`<button type="button" class="${o.value===pay.value?'on':''}" data-transfer="${esc(o.value)}">${esc(o.textContent)}</button>`).join('')}
  if($('transferNote'))$('transferNote').hidden=!isTransfer}
 const saved=$('savedAddressSelect'),row=$('addrChips');if(saved&&row){const ids=[...saved.options].map(o=>o.value).filter(Boolean);row.hidden=!ids.length;
  row.innerHTML=ids.map(id=>{const a=savedCustomerAddresses.find(x=>String(x.id)===id);return `<button type="button" class="${saved.value===id?'on':''}" data-address="${esc(id)}">${esc(a?.label||'عنوان')}</button>`}).join('')+`<button type="button" class="${saved.value?'':'on'}" data-address="">+ عنوان جديد</button>`;
  if($('saveAddressBox'))$('saveAddressBox').hidden=!!saved.value}
 if($('checkoutOfferLabel'))$('checkoutOfferLabel').hidden=($('checkoutOffer')?.options.length||0)<2;
}
function enjazSetSelect(id,value){const select=$(id);if(!select)return;select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));enjazSyncCheckoutUI()}
(()=>{const page=$('checkoutPage');if(!page)return;
 page.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.coValue)return enjazSetSelect(b.parentElement.dataset.coFor,b.dataset.coValue);
  if(b.dataset.transfer)return enjazSetSelect('payment',b.dataset.transfer);
  if(b.dataset.pay){const pay=$('payment');if(b.dataset.pay!=='transfer')return enjazSetSelect('payment',b.dataset.pay);
   if(['cash','wallet'].includes(pay.value))enjazSetSelect('payment',[...pay.options].find(o=>!['cash','wallet'].includes(o.value)&&!o.disabled)?.value||'instapay');return}
  if(b.dataset.address!==undefined){enjazSetSelect('savedAddressSelect',b.dataset.address);
   if(!b.dataset.address){$('address').value='';$('address').dispatchEvent(new Event('input',{bubbles:true}));$('address').focus()}}
 });
 page.addEventListener('change',e=>{if(e.target.matches('select'))setTimeout(enjazSyncCheckoutUI,0)});
 const watch=new MutationObserver(()=>enjazSyncCheckoutUI());
 for(const id of ['savedAddressSelect','payment','checkoutOffer']){const el=$(id);if(el)watch.observe(el,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','hidden']})}
 watch.observe(page,{attributes:true,attributeFilter:['class','hidden']});
 enjazSyncCheckoutUI();
})();
