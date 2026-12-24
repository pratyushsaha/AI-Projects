const $=i=>document.getElementById(i);
// ships: 1 - mean test AUC, per 1,000 (report, table 3)
const S=[0,1,2,5,10,20,30,50,75,100],E=[25.8,19.7,22,16.1,11.1,2.5,2.6,.4,.6,.6],OK=10.6,MAX=27;
$('bars').innerHTML=E.map(e=>`<i style="height:${Math.max(e/MAX*100,1.5)}%"></i>`).join('')+`<u style="bottom:${OK/MAX*100}%"><span>Good enough below this line</span></u>`;
$('ticks').innerHTML=S.map(s=>`<span>${s}%</span>`).join('');
function mix(){const i=+$('mix').value,s=S[i],r=Math.round(s/5);
 $('err').textContent=E[i];$('nr').textContent=s*8+' real';$('na').textContent=800-s*8+' AI-made';
 [...$('bars').children].forEach((b,j)=>b.classList.toggle('on',j===i));[...$('ticks').children].forEach((b,j)=>b.classList.toggle('on',j===i));
 $('wall').innerHTML=Array.from({length:20},(_,k)=>`<img alt="" class="${k<r?'':'a'}" src="/ships/photos/${k<r?'real':'ai'}-${k%2?'none':'ship'}-${k>>1}.jpg">`).join('');
 $('say').textContent=s<10?'Not good enough yet. It has mostly seen ChatGPT’s idea of a ship.':s==10?'So close. It just misses the line.':s==20?'This is the turning point. 160 real photos get you close to what 800 can do.':s<100?'More real photos help only a little from here.':'All real. This is the score the others are trying to match.';}
$('mix').oninput=mix;mix();
document.querySelectorAll('.pair button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.pair button').forEach(x=>{x.className=x.dataset.k;x.querySelector('span').textContent=x.dataset.k=='real'?'Real':'Made by ChatGPT'});
 $('verdict').textContent=(b.dataset.k=='real'?'Yes, B is real. ':'That one is ChatGPT’s. B is real. ')+'ChatGPT’s ships tend to be smaller and sharper, while real ones are blurry and fill the photo. A simple detector told the two kinds apart 98% of the time. So are the fakes any use for training?';$('next').hidden=false});
const step=t=>{for(const i of['guess','pairbox'])$(i).hidden=t;for(const i of['train','wallbox'])$(i).hidden=!t};
$('next').onclick=()=>{location.hash='train'};
for(const s of['real','ai'])for(const c of['ship','none'])for(let i=0;i<10;i++)new Image().src=`/ships/photos/${s}-${c}-${i}.jpg`;
const route=()=>step(location.hash=='#train');
addEventListener('hashchange',route);route();
