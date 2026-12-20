(function(root){
 'use strict';
 const ukClock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 const extras=new Set(['Extras','Extra sides','Extra sauces','Drink modifiers']);
 function itemType(product){
  if(!product)return 'Unclassified';
  if(product.id==='SM-LUNCH-EXTRA'||extras.has(product.section))return 'Extra';
  if(product.setMenu||product.section==='Set menus')return 'Deal';
  return product.group==='Food'?'Food':'Drink';
 }
 function cell(value){
  if(value==null)return '';
  if(typeof value==='number')return String(value);
  // CSV quoting alone does not stop spreadsheet formulas in editable menu labels.
  let text=value.replace(/[\u0000-\u001f\u007f]/g,' ').trim();
  if(/^[\s\u200b-\u200f\u202a-\u202e\u2060-\u206f]*[=+@\-＝＋＠－]/u.test(text))text="'"+text;
  return /[",;]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text;
 }
 const gbp=pence=>(pence/100).toFixed(2);
 const flag=value=>typeof value==='boolean'?(value?'yes':'no'):'';
 const lineColumns=['bill_id','saved_date_uk','saved_time_uk','service_date_uk','status','table','line_number',
  'item_code','item','category','menu_section','variant_code','variant','quantity','unit_price_gbp','item_total_gbp',
  'paid_quantity','paid_item_gross_gbp','extra_meat','extra_in_unit_price_gbp','food_discount_eligible','lunch_service_item','saved_at_utc'];
 const billColumns=['bill_quantity','bill_subtotal_gbp','discount_type','discount_rate_pct','bill_discount_gbp',
  'bill_net_gbp','lunch_service_on','service_base_gbp','service_rate_pct','service_gbp','before_cash_discount_gbp',
  'cash_discount_gbp','bill_total_gbp','tip_gbp','paid_including_tip_gbp'];

 // Read the complete validated BillHistory.read() snapshot. Do not recalculate historic
 // prices or prorate a whole-bill discount. Only the first line carries bill amounts.
 function build(entries,menu,range){
  if(!entries.length)return null;
  const bySku=new Map(),sets=new Map();
  for(const product of menu){
   for(const variant of product.variants)bySku.set(variant.sku,product);
   if(product.setMenu)sets.set(product.id,product);
  }
  const rows=[lineColumns.concat(billColumns).join(',')];
  const blanks=Array(billColumns.length).fill('');
  let from='',to='',unknown=0,unclassified=0;
  for(const entry of [...entries].sort((a,b)=>Date.parse(a.savedAt)-Date.parse(b.savedAt))){
   const {bill,totals:t,serviceDate,status,tipPence}=entry;
   const instant=new Date(entry.savedAt);
   const d=Object.fromEntries(ukClock.formatToParts(instant).map(part=>[part.type,part.value]));
   const date=d.year+'-'+d.month+'-'+d.day,time=d.hour+':'+d.minute+':'+d.second;
   if(!from||serviceDate<from)from=serviceDate;
   if(serviceDate>to)to=serviceDate;
   if(!status)unknown++;
   const paid=status==='paid';
   const discount=bill.discount;
   const rate=['percent','food','cash'].includes(discount?.type)?discount.value/100:'';
   const billFields=[t.quantity,gbp(t.subtotal),discount?.type,rate,gbp(t.discount),gbp(t.net),flag(bill.lunchService),
    gbp(t.serviceBase),t.serviceRate,gbp(t.service),gbp(t.beforeCash),gbp(t.cashDiscount),gbp(t.total),tipPence==null?'':gbp(tipPence),
    paid?gbp(t.total+(tipPence??0)):'0.00'];
   let quantity=0,subtotal=0;
   for(const [index,line] of bill.lines.entries()){
    // Extra meat is already in this serving's saved price and option. Old configurable
    // deals used a sequence of choices in their SKU. Neither creates extra sales rows.
    const sku=line.extraMeat?.base?.sku??line.sku;
    const legacy=/^(SM-LUNCH|SM-EARLY)-(?:01|(?:[0-9]+|x)(?:-(?:[0-9]+|x)){6})$/.exec(sku);
    const product=bySku.get(sku)||(legacy&&sets.get(legacy[1]));
    if(!product)unclassified++;
    const amount=line.quantity*line.unitPrice;
    quantity+=line.quantity;
    subtotal+=amount;
    const extra=line.extraMeat;
    const fields=[entry.id,date,time,serviceDate,status||'unknown',entry.tableId,index+1,
     product?.id,line.name,itemType(product),product?.section,sku,line.option,line.quantity,gbp(line.unitPrice),
     gbp(amount),paid?line.quantity:0,paid?gbp(amount):'0.00',extra?.protein,
     Number.isSafeInteger(extra?.price)?gbp(extra.price):'',flag(line.foodDiscountEligible),flag(line.serviceExempt),instant.toISOString()];
    rows.push(fields.concat(index===0?billFields:blanks).map(cell).join(','));
   }
   if(!entry.id.trim()||!quantity||quantity!==t.quantity||subtotal!==t.subtotal)throw Error('Saved bill does not reconcile.');
  }
  // A requested interval can start or end on a day with no sales.
  if(range){from=range.from;to=range.to}
  const filename='thai-boran-bills-'+from+(to===from?'':'-to-'+to)+'.csv';
  return {filename,text:'\uFEFF'+rows.join('\r\n')+'\r\n',unknown,unclassified};
 }
 // Compare UK service dates, not the tablet's time zone or elapsed 24-hour periods.
 function select(entries,period,today,custom={}){
  if(period==='all')return {entries};
  const [year,month,day]=today.split('-').map(Number);
  const date=(offset,n)=>new Date(Date.UTC(year,month-1+offset,n)).toISOString().slice(0,10);
  let from,to=today;
  if(period==='custom'){
   ({from,to}=custom);
   const valid=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
   if(!valid(from)||!valid(to))return {entries:[],error:'Choose a start date and an end date. Both dates are included.'};
   if(from>to)return {entries:[],error:'End date must be on or after the start date.'};
  }
  else if(period==='month')from=date(0,1);
  else if(period==='last'){from=date(-1,1);to=date(0,0)}
  else if(period==='three'||period==='year'){
   // Rolling period ending today. Clamp the previous anniversary at month end.
   const offset=period==='three'?-3:-12;
   const lastDay=Number(date(offset+1,0).slice(-2));
   from=date(offset,Math.min(day,lastDay)+1);
  }else throw Error('Unknown CSV period.');
  return {entries:entries.filter(e=>e.serviceDate>=from&&e.serviceDate<=to),from,to};
 }
 const api={build,select};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BillsCSV=api;
})(typeof window!=='undefined'?window:globalThis);
