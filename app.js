'use strict';
const ACT=[
 ['drive','Driving — business','Field work','#237eaa'],['test','Backflow testing','Field work','#168b78'],['wait','Waiting on appointment','Field work','#c68b2e'],['repair','Repairs','Field work','#a56a35'],
 ['forms','Form submissions','Office work','#536fbe'],['syncta','Syncta updates','Office work','#7466b6'],['email','Email','Office work','#9656a2'],['schedule','Scheduling','Office work','#5f839b'],['calls','Phone calls','Office work','#527d91'],['admin','Other business admin','Office work','#687d72'],
 ['personalDrive','Driving — personal','Personal / breaks','#d08283'],['personal','Personal time','Personal / breaks','#c48597'],['break','Lunch / break','Personal / breaks','#869399']
].map(([id,name,group,color])=>({id,name,group,color,work:group!=='Personal / breaks'}));
const ids=ACT.map(x=>x.id), byId=Object.fromEntries(ACT.map(x=>[x.id,x]));
const $=id=>document.getElementById(id), fmtMoney=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n), fmtNum=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
const STORE='kbt-field-log-v1', dayKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const empty=()=>({time:Object.fromEntries(ids.map(id=>[id,0])),jobs:[],mileage:{mode:'direct',vehicle:'',business:null,personal:null,start:null,end:null,odoPersonal:null,route:''}});
let state={version:1,days:{},running:null}, saved=true, storageLocked=false, date=dayKey(), tab='track', editJob=null, toastTimer, installEvent;
const dateValid=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(new Date(x+'T12:00:00').valueOf())&&dayKey(new Date(x+'T12:00:00'))===x;
const positive=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const safeString=(v,max=1000)=>typeof v==='string'?v.slice(0,max):'';
function validate(obj){
 if(!obj||obj.version!==1||!obj.days||typeof obj.days!=='object'||Array.isArray(obj.days))throw Error('Unrecognized backup format.');
 const clean={version:1,days:{},running:null}, refs=new Set;
 for(const [k,d] of Object.entries(obj.days)){
  if(!dateValid(k)||!d||!d.time||!Array.isArray(d.jobs)||!d.mileage)throw Error('Invalid day in backup.');
  let out=empty();
  for(const id of ids){if(!positive(d.time[id]??0))throw Error('Invalid time in backup.');out.time[id]=d.time[id]??0}
  for(const j of d.jobs){
   if(!j||typeof j.id!=='string'||!j.id||typeof j.ref!=='string'||!j.ref||refs.has(j.ref.toLowerCase())||!positive(j.charge)||!positive(j.tests)||!Number.isInteger(j.tests))throw Error('Invalid or duplicate job in backup.');
   refs.add(j.ref.toLowerCase());
   if(j.paid!==null&&(!positive(j.paid)||!dateValid(j.paidDate)||!['Cash','Check','Venmo','Zelle','Credit card','ACH','Other'].includes(j.method)))throw Error('Invalid payment in backup.');
   out.jobs.push({id:safeString(j.id,80),ref:safeString(j.ref,80),charge:j.charge,tests:j.tests,customer:safeString(j.customer,150),address:safeString(j.address,180),city:safeString(j.city,80),state:safeString(j.state,20),submitted:['Yes','No'].includes(j.submitted)?j.submitted:'',due:dateValid(j.due)?j.due:'',paid:j.paid??null,paidDate:j.paid!==null?j.paidDate:'',method:j.paid!==null?j.method:'',txn:safeString(j.txn,120)});
  }
  let m=d.mileage;if(!['direct','odo'].includes(m.mode))throw Error('Invalid mileage method.');
  for(const f of ['business','personal','start','end','odoPersonal'])if(m[f]!==null&&!positive(m[f]))throw Error('Invalid mileage in backup.');
  out.mileage={mode:m.mode,vehicle:safeString(m.vehicle,80),business:m.business,personal:m.personal,start:m.start,end:m.end,odoPersonal:m.odoPersonal,route:safeString(m.route,1000)};
  if(!mileTotals(out.mileage).valid)throw Error('Inconsistent mileage in backup.');
  clean.days[k]=out;
 }
 if(obj.running){if(!ids.includes(obj.running.id)||!positive(obj.running.start)||obj.running.start>Date.now()+60000)throw Error('Invalid active timer.');clean.running={id:obj.running.id,start:obj.running.start}}
 return clean;
}
function day(k=date){return state.days[k]||empty()}
function ensure(k=date){return state.days[k]??(state.days[k]=empty())}
function persist(){
 if(storageLocked){notice('Records need attention. Reload or restore a backup before saving.');return}
 try{localStorage.setItem(STORE,JSON.stringify(state));saved=true;$('saveStatus').textContent='✓ Saved locally'}
 catch(e){saved=false;$('saveStatus').textContent='Not saved';notice('Local saving failed. Download a backup before closing this page.')}
}
function notice(s){$('notice').hidden=!s;$('notice').textContent=s}
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200)}
try{const raw=localStorage.getItem(STORE);if(raw)state=validate(JSON.parse(raw));else persist()}catch(e){saved=false;storageLocked=true;notice('Could not load saved records. Do not overwrite them; use a downloaded backup if available.');$('saveStatus').textContent='Storage issue'}
function splitTime(start,end,apply){let t=start;while(t<end){const dt=new Date(t),next=new Date(dt.getFullYear(),dt.getMonth(),dt.getDate()+1).getTime(),stop=Math.min(end,next);if(stop<=t)break;apply(dayKey(dt),stop-t);t=stop}}
function runningFor(k,now=Date.now()){let ms=0;if(state.running)splitTime(state.running.start,Math.max(now,state.running.start),(d,x)=>{if(d===k)ms+=x});return ms}
function timeFor(k=date){const t={...day(k).time};if(state.running)t[state.running.id]+=runningFor(k);return t}
function stopTimer(){if(storageLocked){toast('Reload or restore a backup before tracking.');return}if(!state.running)return;const r=state.running;splitTime(r.start,Math.max(r.start,Date.now()),(k,ms)=>ensure(k).time[r.id]+=ms);state.running=null;persist();render()}
function startTimer(id){if(storageLocked){toast('Reload or restore a backup before tracking.');return}if(date!==dayKey()){toast('Select Today to start a timer.');return}if(state.running?.id===id)return;if(state.running)stopTimer();state.running={id,start:Date.now()};ensure();persist();render()}
function dur(ms){let mins=Math.floor((ms+1)/60000);return Math.floor(mins/60)+'h '+String(mins%60).padStart(2,'0')+'m'}
function clock(ms){let s=Math.floor(ms/1000);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':')}
const sum=(a)=>a.reduce((x,y)=>x+y,0);
const workTotal=t=>sum(ACT.filter(x=>x.work).map(x=>t[x.id])),personalTotal=t=>sum(ACT.filter(x=>!x.work).map(x=>t[x.id]));
const jobTotals=d=>({tests:sum(d.jobs.map(j=>j.tests)),jobs:d.jobs.length,charge:sum(d.jobs.map(j=>Math.round(j.charge*100)))/100,paid:sum(d.jobs.map(j=>Math.round((j.paid??0)*100)))/100});
function mileTotals(m){
 if(m.mode==='direct'){const b=m.business??0,p=m.personal??0;return {valid:true,complete:m.business!==null||m.personal!==null,business:b,personal:p,total:b+p}}
 if(m.start===null&&m.end===null&&m.odoPersonal===null)return {valid:true,complete:false,business:0,personal:0,total:0};
 if(m.start===null||m.end===null)return {valid:true,complete:false,business:0,personal:m.odoPersonal??0,total:0,message:'Enter both odometer readings.'};
 const total=Math.round((m.end-m.start)*10)/10,p=m.odoPersonal??0;
 return total<0||p>total+1e-8?{valid:false,complete:false,business:0,personal:p,total,message:'End odometer must be ≥ start; personal miles cannot exceed total.'}:{valid:true,complete:true,business:Math.max(0,total-p),personal:p,total};
}
function render(){
 const d=day(),t=timeFor(),work=workTotal(t),person=personalTotal(t),j=jobTotals(d),m=mileTotals(d.mileage);
 $('kWork').textContent=dur(work);$('kTests').textContent=j.tests+' / '+j.jobs;$('kRevenue').textContent=fmtMoney(j.charge);$('kMiles').textContent=m.complete&&m.valid?fmtNum(m.business):'—';
 const r=state.running;$('activeLabel').textContent=r?byId[r.id].name:'Ready to work';$('runningBadge').textContent=r?'Running':'Stopped';$('runningBadge').classList.toggle('live',!!r);$('timer').textContent=clock(r?Math.max(0,Date.now()-r.start):0);$('timerHint').textContent=r?'Timer continues while phone is locked.':'Tap an activity to begin tracking.';$('stop').disabled=storageLocked||!r;
 document.querySelectorAll('.activity').forEach(b=>{const active=r?.id===b.dataset.activity;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));b.querySelector('small').textContent=dur(t[b.dataset.activity]);b.disabled=storageLocked||date!==dayKey()});
 $('reviewWork').textContent=dur(work);$('reviewPersonal').textContent=dur(person);$('reviewTotal').textContent=dur(work+person);
 if(tab==='review'){for(const x of ACT){const row=$('bar-'+x.id);row.querySelector('.bar-val').textContent=dur(t[x.id]);row.querySelector('.bar-fill').style.width=((work+person)>0?t[x.id]/(work+person)*100:0)+'%'}}
 $('exportWarning').hidden=date.startsWith('2027-');$('exportWarning').textContent='This date is outside 2027. The tax workbook is for 2027; use the correct annual workbook.';
}
for(const group of ['Field work','Office work','Personal / breaks']){
 let wrap=document.createElement('div');wrap.className='activity-group';let title=document.createElement('h3');title.className='group-head';title.textContent=group;wrap.append(title);let grid=document.createElement('div');grid.className='activity-grid';
 for(const a of ACT.filter(x=>x.group===group)){let b=document.createElement('button');b.className='activity';b.type='button';b.dataset.activity=a.id;b.style.setProperty('--cat',a.color);let title=document.createElement('span');title.textContent=a.name;let small=document.createElement('small');b.append(title,small);b.onclick=()=>startTimer(a.id);grid.append(b)}wrap.append(grid);$('activityButtons').append(wrap)
}
for(const a of ACT){
 for(const sel of ['fromActivity','toActivity'])$(sel).add(new Option(a.name,a.id));
 let row=document.createElement('div');row.className='bar-row';row.id='bar-'+a.id;let label=document.createElement('span');label.textContent=a.name;let val=document.createElement('strong');val.className='bar-val';let track=document.createElement('div');track.className='bar-track';let fill=document.createElement('div');fill.className='bar-fill';fill.style.background=a.color;track.append(fill);row.append(label,val,track);$('timeBars').append(row)
}
$('toActivity').value='test';
function correctionFields(){let t=$('adjustType').value;$('fromLabel').hidden=t==='add';$('toLabel').hidden=t==='subtract';$('fromLabel').firstChild.textContent=t==='subtract'?'Activity':'From';$('toLabel').firstChild.textContent=t==='add'?'Activity':'To'}
$('adjustType').onchange=correctionFields;correctionFields();
$('correction').onsubmit=e=>{e.preventDefault();if(storageLocked){toast('Reload or restore a backup first.');return}if(state.running){toast('Stop the timer before making a correction.');return}
 const type=$('adjustType').value,from=$('fromActivity').value,to=$('toActivity').value,ms=Math.round(Number($('adjustMinutes').value)*60000),d=ensure();
 if(ms<=0||!Number.isFinite(ms)){toast('Enter a positive number of minutes.');return}
 if(type==='move'&&from===to){toast('Choose two different activities.');return}
 if(type!=='add'&&ms>d.time[from]+1){toast('That activity does not have enough recorded time.');return}
 if(type!=='add')d.time[from]=Math.max(0,d.time[from]-ms);if(type!=='subtract')d.time[to]+=ms;
 persist();$('adjustMinutes').value='';render();toast('Time correction saved.');};
$('stop').onclick=stopTimer;
function setDate(k){if(!dateValid(k))return;date=k;$('workDate').value=k;resetJob();loadMiles();renderJobs();render()}
$('workDate').onchange=()=>setDate($('workDate').value);$('today').onclick=()=>setDate(dayKey());function shift(n){const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+n);setDate(dayKey(d))}$('prev').onclick=()=>shift(-1);$('next').onclick=()=>shift(1);
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;document.querySelectorAll('[data-tab]').forEach(x=>{x.classList.toggle('chosen',x===b);x.setAttribute('aria-selected',String(x===b));$(x.dataset.tab).hidden=x!==b});render()});
function resetJob(){editJob=null;$('jobForm').reset();$('jobTests').value=1;$('jobState').value='PA';$('jobTitle').textContent='Add completed job';$('saveJob').textContent='Add job & charge';$('cancelJob').hidden=true}
const fieldMap={jobTests:'tests',jobCharge:'charge',jobCustomer:'customer',jobRef:'ref',jobAddress:'address',jobCity:'city',jobState:'state',jobSubmitted:'submitted',jobDue:'due',jobPaid:'paid',jobPaidDate:'paidDate',jobMethod:'method',jobTxn:'txn'};
function edit(j){editJob=j.id;for(const [id,key] of Object.entries(fieldMap))$(id).value=j[key]??'';$('jobTitle').textContent='Edit completed job';$('saveJob').textContent='Save changes';$('cancelJob').hidden=false;$('jobForm').scrollIntoView({behavior:'auto',block:'start'})}
function uid(){return globalThis.crypto?.randomUUID?.()??('id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2))}
const money=n=>Math.round(Number(n)*100)/100;
$('jobForm').onsubmit=e=>{e.preventDefault();if(storageLocked){toast('Reload or restore a backup first.');return}let d=ensure(),idx=d.jobs.findIndex(j=>j.id===editJob),existing=d.jobs[idx];let j={id:existing?.id??uid()};
 for(const [id,key] of Object.entries(fieldMap))j[key]=$(id).value.trim();
 j.tests=Number(j.tests);j.charge=money(j.charge);j.paid=j.paid===''?null:money(j.paid);
 if(!positive(j.tests)||!Number.isInteger(j.tests)||!positive(j.charge)){toast('Check tests and charge.');return}
 if(j.paid!==null&&(!positive(j.paid)||!j.method||!j.paidDate)){toast('Enter payment date and method for the amount received.');return}
 if(j.paid===null){j.paidDate='';j.method='';j.txn=''}
 j.ref=j.ref||existing?.ref||('KBT-'+date.replaceAll('-','')+'-'+j.id.slice(0,8).toUpperCase());
 if(Object.values(state.days).some(v=>v.jobs.some(x=>x.id!==j.id&&x.ref.toLowerCase()===j.ref.toLowerCase()))){toast('Job / invoice number already exists. Edit the existing entry.');return}
 if(existing)d.jobs[idx]=j;else d.jobs.push(j);
 persist();resetJob();renderJobs();render();toast(existing?'Job updated.':'Job and charge added.');};
$('cancelJob').onclick=resetJob;
function renderJobs(){
 const jobs=day().jobs,j=jobTotals(day());$('jobSummary').textContent=j.tests+' tests · '+j.jobs+' jobs · '+fmtMoney(j.charge)+' billed · '+fmtMoney(j.paid)+' recorded first payments';
 const list=$('jobList');list.replaceChildren();if(!jobs.length){const el=document.createElement('p');el.className='empty';el.textContent='No jobs for this date yet.';list.append(el);return}
 for(const job of jobs){let card=document.createElement('div');card.className='job';let info=document.createElement('div'),name=document.createElement('strong');name.textContent=job.customer||job.address||job.ref;let desc=document.createElement('p');desc.textContent=job.tests+' test'+(job.tests===1?'':'s')+' · '+job.ref+(job.paid!==null?' · '+fmtMoney(job.paid)+' received':'');info.append(name,desc);let amt=document.createElement('div');amt.className='job-amount';amt.textContent=fmtMoney(job.charge);let actions=document.createElement('div');actions.className='job-actions';for(const [label,fn] of [['Edit',()=>edit(job)],['Delete',()=>{if(confirm('Delete this job and its charge from the app?')){ensure().jobs=ensure().jobs.filter(x=>x.id!==job.id);if(editJob===job.id)resetJob();persist();renderJobs();render()}}]]){let b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;actions.append(b)}card.append(info,amt,actions);list.append(card)}
}
function valNum(id){return $(id).value===''?null:Number($(id).value)}
function mileageForm(){return {mode:document.querySelector('input[name="mileMode"]:checked').value,vehicle:$('vehicle').value.trim(),business:valNum('businessMiles'),personal:valNum('personalMiles'),start:valNum('startOdo'),end:valNum('endOdo'),odoPersonal:valNum('odoPersonal'),route:$('route').value.trim()}}
function loadMiles(){const m=day().mileage;document.querySelector('input[name="mileMode"][value="'+m.mode+'"]').checked=true;for(const [id,key] of Object.entries({vehicle:'vehicle',businessMiles:'business',personalMiles:'personal',startOdo:'start',endOdo:'end',odoPersonal:'odoPersonal',route:'route'}))$(id).value=m[key]??'';milePreview()}
function milePreview(){let m=mileageForm(),v=mileTotals(m);$('directFields').hidden=m.mode!=='direct';$('odoFields').hidden=m.mode!=='odo';$('milePreview').textContent=v.complete&&v.valid?'Business '+fmtNum(v.business)+' mi  ·  Personal '+fmtNum(v.personal)+' mi  ·  Total '+fmtNum(v.total)+' mi':v.message||'Enter mileage to calculate daily totals.'}
$('mileForm').addEventListener('input',milePreview);
$('mileForm').onsubmit=e=>{e.preventDefault();if(storageLocked){toast('Reload or restore a backup first.');return}let m=mileageForm(),v=mileTotals(m);if(!v.valid){toast(v.message);return}if(m.mode==='odo'&&!v.complete&&(m.start!==null||m.end!==null||m.odoPersonal!==null)){toast('Enter both odometer readings or use direct miles.');return}if(m.mode==='direct'){m.start=m.end=m.odoPersonal=null}else{m.business=m.personal=null}ensure().mileage=m;persist();loadMiles();render();toast('Mileage and notes saved.');};
const mins=ms=>Math.round(ms/600)/100;
const mm=n=>Math.round(n*10)/10;
const excelDate=k=>k?k.slice(5,7)+'/'+k.slice(8,10)+'/'+k.slice(0,4):'';
// Prevent formula injection from user-entered text in Excel. Numeric values remain numbers.
const csvCell=v=>{let s=String(v??'');if(typeof v==='string'&&/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
function download(name,content,type){const u=URL.createObjectURL(new Blob([content],{type}));let a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000)}
function csv(name,headers,rows){if(!rows.length){toast('No matching records to export.');return}download(name,'\uFEFF'+[headers,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');toast('CSV downloaded.')}
function exportDates(){if(state.running){toast('Stop the active timer before exporting.');return null}return $('exportScope').value==='all'?Object.keys(state.days).sort():[date].filter(k=>state.days[k])}
const suffix=()=>$('exportScope').value==='all'?'all-dates':date;
const dailyHeaders=['Work date','Vehicle','Start odometer','End odometer','Trip miles (direct entry)','Nonbusiness miles','Driving min','Testing min','Repair min','Submissions min','Email / scheduling min','Admin / other min','Route / business purpose / notes'];
function dailyRow(k){const d=day(k),t=d.time,m=d.mileage,v=mileTotals(m),group1=t.email+t.schedule+t.calls,group2=t.wait+t.syncta+t.admin;
 return [excelDate(k),m.vehicle,m.mode==='odo'&&v.complete?m.start:'',m.mode==='odo'&&v.complete?m.end:'',m.mode==='direct'&&v.complete?mm(v.total):'',v.complete?mm(v.personal):'',mins(t.drive),mins(t.test),mins(t.repair),mins(t.forms),mins(group1),mins(group2),[m.route,t.wait?'Wait: '+mins(t.wait)+' min':'',t.syncta?'Syncta: '+mins(t.syncta)+' min':'',personalTotal(t)?'Personal/break: '+mins(personalTotal(t))+' min':''].filter(Boolean).join(' | ')]}
$('exportDaily').onclick=()=>{let keys=exportDates();if(!keys)return;let relevant=keys.filter(k=>{let d=day(k);return workTotal(d.time)>0||d.jobs.length||mileTotals(d.mileage).business>0});if(relevant.some(k=>!k.startsWith('2027-'))&&!confirm('Some days are outside 2027. Export them anyway for the correct annual workbook?'))return;csv('tax-daily-inputs-'+suffix()+'.csv',dailyHeaders,relevant.map(dailyRow))};
const jobHeaders=['Referral / contact','New customer?','Service date','Name / company','Address','City','State','# tests','Submitted?','Form fee (ref.)','Expenses (ref.)','Total charged','Job / invoice #','Payment due','Received date','Payment method','Amount received','Check / transaction ref.'];
$('exportJobs').onclick=()=>{let keys=exportDates();if(!keys)return;if(keys.some(k=>!k.startsWith('2027-'))&&!confirm('Some dates are outside 2027. Export them anyway for the correct annual workbook?'))return;csv('tax-job-log-'+suffix()+'.csv',jobHeaders,keys.flatMap(k=>day(k).jobs.map(j=>['','',excelDate(k),j.customer,j.address,j.city,j.state,j.tests,j.submitted,'','',j.charge,j.ref,excelDate(j.due),excelDate(j.paidDate),j.method,j.paid??'',j.txn])))};
$('exportDetail').onclick=()=>{let keys=exportDates();if(!keys)return;csv('field-details-'+suffix()+'.csv',['Date',...ACT.map(a=>a.name+' (min)'),'Total business min','Total personal/break min','Tests','Jobs','Billed ($)','First payments recorded ($)','Vehicle','Business miles','Nonbusiness miles','Total miles','Route / notes'],keys.map(k=>{let d=day(k),t=d.time,j=jobTotals(d),m=mileTotals(d.mileage);return [excelDate(k),...ids.map(i=>mins(t[i])),mins(workTotal(t)),mins(personalTotal(t)),j.tests,j.jobs,j.charge,j.paid,d.mileage.vehicle,m.complete?mm(m.business):'',m.complete?mm(m.personal):'',m.complete?mm(m.total):'',d.mileage.route]}))};
$('backup').onclick=()=>{download('backflow-backup-'+dayKey()+'.json',JSON.stringify(state,null,2),'application/json');toast('Backup downloaded. Keep it private.')};
$('restore').onchange=async()=>{const input=$('restore');try{const f=input.files[0];if(!f)return;if(state.running){toast('Stop the timer before restoring.');return}const imported=validate(JSON.parse(await f.text()));if(!confirm('Replace all local records with this backup? Download a current backup first if needed.'))return;state=imported;storageLocked=false;persist();setDate(date);toast('Backup restored.')}catch(e){toast('Restore failed: '+e.message)}finally{input.value=''}};
window.addEventListener('storage',e=>{if(e.key===STORE){storageLocked=true;notice('Records changed in another tab. Reload this tab before continuing to prevent overwriting data.');document.querySelectorAll('button,input,select,textarea').forEach(el=>el.disabled=true)}});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;$('install').hidden=false});
$('install').onclick=async()=>{if(installEvent){await installEvent.prompt();await installEvent.userChoice;installEvent=null;$('install').hidden=true}};
window.addEventListener('appinstalled',()=>{$('install').hidden=true;toast('App installed.')});
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>notice('Offline setup failed. Try reloading while online.'));
setDate(date);setInterval(render,500);
