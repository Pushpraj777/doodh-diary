import 'zone.js'
import '@angular/compiler'
import {Component} from '@angular/core'
import {bootstrapApplication} from '@angular/platform-browser'
const key=d=>d.toISOString().slice(0,10)
const shift=(date,n)=>key(new Date(Date.parse(date)+86400000*n))
const amount=(v,r)=>Math.round(v*r/1000)
const sum=(xs,f)=>xs.reduce((a,x)=>a+f(x),0)
class App{
 date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date())
 cash=p=>'₹'+(p/100).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})
 tab=0
 async ngOnInit(){
 try{this.b=await (await fetch('/book')).json();this.load()}catch{this.msg='Cannot read ledger. Restart the server and reload.'}
 }
 load(){
 this.d=structuredClone(this.b.days[this.date]??{rate:0,milk:{},sales:[]})
 this.dirty=false
 }
 go(date){
 if(!date||this.dirty&&!confirm('Discard unsaved changes?'))return
 this.date=date;this.load();this.msg=''
 }
 step(n){this.go(shift(this.date,n*(this.tab?7:1)))}
 edit(){this.dirty=true;this.msg=''}
 num(e,k=100){return Math.round(+e.target.value*k)}
 milk(i,e){this.edit();if(+e.target.value>0)this.d.milk[i]=this.num(e,1000);else delete this.d.milk[i]}
 absent(i){this.edit();if(this.d.milk[i]===0)delete this.d.milk[i];else this.d.milk[i]=0}
 add(input){
 let n=input.value.trim()
 if(!n||this.b.farmers.some(x=>x.toLowerCase()===n.toLowerCase())){this.msg='Enter a unique name. Include a village or ID if needed.';return}
 this.b.farmers.push(n);input.value='';this.edit()
 }
 async save(){
 this.busy=true
 try{
 let r=await fetch('/book',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({...this.b,days:{...this.b.days,[this.date]:this.d}})})
 if(!r.ok)throw Error(r.status===409?'Another window saved changes. Reload before entering again.':'Check the purchase rate and all sales. Changes were not saved.')
 this.b=await r.json();this.load();this.msg='Saved locally'
 }catch(e){this.msg=e.message}finally{this.busy=false}
 }
 get start(){return shift(this.date,-((new Date(this.date).getUTCDay()+6)%7))}
 get days(){return Array.from({length:this.tab?7:1},(_,i)=>{
 let k=this.tab?shift(this.start,i):this.date
 return k===this.date?this.d:this.b.days[k]??{milk:{},sales:[],rate:0}
 })}
 get rows(){return this.b.farmers.map((name,i)=>{
 let a=this.days.map(d=>d.milk[i])
 return {name,a,p:a.filter(v=>v>0).length,no:a.filter(v=>v===0).length,l:sum(a,v=>v||0)/1000,pay:sum(this.days,d=>amount(d.milk[i]||0,d.rate))}
 })}
 get totals(){
 let rows=this.rows,s=this.days.flatMap(d=>d.sales)
 return {l:sum(this.days,d=>sum(Object.values(d.milk),v=>v))/1000,pay:sum(rows,r=>r.pay),sold:sum(s,x=>x.ml)/1000,revenue:sum(s,x=>amount(x.ml,x.price))}
 }
 end(){return shift(this.start,6)}
}
Component({selector:'dairy-app',standalone:true,template:`
<header><b><span>◒</span> Doodh Diary</b><small>BUFFALO MILK &nbsp; / &nbsp; SHOP LEDGER</small></header>
@if(b && d){
<fieldset [disabled]="busy">
<nav><button [class.on]="!tab" (click)="tab=0">Daily register</button><button [class.on]="tab" (click)="tab=1">Weekly summary</button></nav>
<section><h1>{{tab?'Weekly settlement':'Daily register'}}</h1>
<div><button (click)="step(-1)">‹</button> <input aria-label="Select date" type="date" [value]="date" (change)="go($event.target.value);$event.target.value=date"> <button (click)="step(1)">›</button></div></section>
@if(tab){<p>{{start}} — {{end()}} · Monday to Sunday</p>}
@if(totals;as t){
<article><div>Milk received<strong>{{t.l}} L</strong>From farmers</div><div>Farmer payments<strong>{{cash(t.pay)}}</strong>Purchase cost</div><div>Milk sold<strong>{{t.sold}} L</strong>Counter sales</div><div>Sales revenue<strong>{{cash(t.revenue)}}</strong>Sales less purchases {{cash(t.revenue-t.pay)}}</div></article>
@if(t.sold>t.l){<p>Sales exceed receipts for this period. Check opening stock.</p>}
}
<form (submit)="$event.preventDefault();save()" [hidden]="tab">
<main><section><h2>Farmer deliveries</h2><label>Buy rate ₹ / L &nbsp;<input type="number" step=".01" min=".01" max="10000" placeholder="0.00" [required]="totals.l>0" [value]="d.rate/100||''" (input)="edit();d.rate=num($event)"></label></section>
<div class="scroll"><table><tr><th>Farmer</th><th>Litres</th><th>Attendance</th><th>Amount due</th></tr>
@for(n of b.farmers;track $index;let i=$index){
<tr><td>{{n}}</td><td><input [attr.aria-label]="n+' litres'" type="number" min=".001" max="10000" step=".001" placeholder="—" [value]="d.milk[i]/1000||''" (input)="milk(i,$event)"></td>
<td><button type="button" [class.on]="d.milk[i]===0" (click)="absent(i)">{{d.milk[i]===0?'Absent · undo':'Mark absent'}}</button></td><td>{{cash(rows[i].pay)}}</td></tr>
}@empty{<tr><td colspan="4">Add your first farmer below to start recording milk.</td></tr>}
</table></div>
<footer><input #name maxlength="60" placeholder="Farmer name" (keydown.enter)="$event.preventDefault();add(name)"> <button type="button" (click)="add(name)">+ Add farmer</button></footer>
<p>Enter total litres for the day. Blank means unrecorded.</p></main>
<main><section><h2>Counter sales</h2><button type="button" (click)="edit();d.sales.push({ml:0,price:0})">+ Add sale</button></section>
@for(s of d.sales;track s){
<section><label>Litres <input required type="number" step=".001" min=".001" max="10000" [value]="s.ml/1000||''" (input)="edit();s.ml=num($event,1000)"></label>
<label>₹ / L <input required type="number" step=".01" min=".01" max="10000" [value]="s.price/100||''" (input)="edit();s.price=num($event)"></label>
<b>{{cash(s.ml*s.price/1000)}}</b><button type="button" (click)="edit();d.sales.splice($index,1)">Remove</button></section>
}@empty{<p>Record each sale or group litres sold at the same price.</p>}</main>
<aside><b>{{dirty?'Unsaved changes':''}}</b> {{msg}} <button class="on">Save day</button></aside>
</form>
@if(tab){
<main><section><h2>Farmer payments</h2><button (click)="printReport()">Print report</button></section>
<div class="scroll"><table><tr><th>Farmer</th>@for(day of ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];track day){<th>{{day}}</th>}<th>Days in</th><th>Absent</th><th>Litres</th><th>Due</th></tr>
@for(r of rows;track $index){<tr><td>{{r.name}}</td>@for(v of r.a;track $index){<td>{{v===0?'A':v?v/1000:'–'}}</td>}<td>{{r.p}}</td><td>{{r.no}}</td><td>{{r.l}}</td><td>{{cash(r.pay)}}</td></tr>}
</table></div><p>A = absent · – = unrecorded · Each day uses its own purchase rate.</p></main>
@if(dirty){<p>Includes unsaved changes. Return to Daily register to save.</p>}
}
</fieldset>
}@else{<p>{{msg}}</p>}`})(App)
App.prototype.printReport=()=>window.print()
bootstrapApplication(App)
