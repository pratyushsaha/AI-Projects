const $=i=>document.getElementById(i);
// loans: % of struggling borrowers found in the riskiest x% (report, cumulative gains chart), of 80.7 per 1,000
const G=[0,32.3,51.3,63.6,73.7,80.8,86.7,91.5,95.3,98.3,100],BAD=81,C=G.map(g=>Math.round(g*.807)),rs=n=>(n<0?'−':'')+'₹'+Math.abs(n).toLocaleString('en-IN');
const profit=(k,L)=>10*(1000-BAD-k*100+C[k])-L*(BAD-C[k]);
function cut(){const k=$('cut').value/10,L=+$('lgd').value,c=C[k],W=560,H=300,l=60,b=30,x=v=>l+v/100*(W-l-14),y=v=>H-b-v/100*(H-b-14),P=[...C.keys()].map(i=>profit(i,L)),best=Math.max(...P),pf=P[k];
 const t=(X,Y,s,a='')=>`<text x="${X}" y="${Y}" font-size="16" fill="#55635e" ${a}>${s}</text>`;
 $('gain').setAttribute('viewBox',`0 0 ${W} ${H}`);
 $('gain').innerHTML=`<rect x="${l}" y="14" width="${x(k*10)-l}" height="${H-b-14}" fill="#e4f0ec"/>`+[0,50,100].map(v=>`<path d="M${l} ${y(v)}H${W-14}" stroke="#dce3e0"/>`+t(l-8,y(v)+5,v+'%','text-anchor="end"')).join('')
 +`<path d="M${x(0)} ${y(0)}L${x(100)} ${y(100)}" stroke="#7d8c87" stroke-width="2" stroke-dasharray="6 6"/><path d="M${G.map((g,i)=>x(i*10)+' '+y(g)).join('L')}" fill="none" stroke="#0b5a4a" stroke-width="4"/>`
 +t(x(60),y(38),'Picking at random')+t(x(43),y(66),'Our model','style="fill:#0b5a4a;font-weight:600"')
 +`<path d="M${x(k*10)} 14V${H-b}" stroke="#16231f" stroke-width="2"/><circle cx="${x(k*10)}" cy="${y(G[k])}" r="8" fill="#0b5a4a"/><circle cx="${x(k*10)}" cy="${y(k*10)}" r="6" fill="#7d8c87"/>`+t(l,H-6,'Refuse no one')+t(W-14,H-6,'Refuse everyone','text-anchor="end"');
 $('ref').textContent=k?`Refuse the riskiest ${k*10}%.`:'Refuse no one.';
 $('lift').textContent=k==0?'Every bad loan gets through.':k==10?'You catch every bad loan, and have no customers.':`You catch ${Math.round(G[k])}% of the people who would struggle. Picking at random would catch ${k*10}%, so the model is ${(G[k]/k/10).toFixed(1)} times as good.`;
 const ag=1000-BAD-k*100+c,ab=BAD-c;
 $('ag').textContent=ag;$('agm').textContent='earns '+rs(ag*10);$('ab').textContent=ab;$('abm').textContent=ab?'loses '+rs(ab*L):'loses ₹0';$('rg').textContent=k*100-c;$('rb').textContent=c;
 $('lv').textContent='₹'+L;$('pf').textContent=rs(pf);
 $('ps').textContent=pf==best?'profit. That’s the most you can make at this cost. Now change the cost.':`profit. A better cut-off would make ${rs(best-pf)} more.`;}
$('cut').oninput=$('lgd').oninput=cut;cut();
