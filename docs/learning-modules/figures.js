function art(slug,large=false){
 const tones=['#e0e9ff','#ddf3ec','#ffebd4','#ede6ff','#deefff','#fce4e8'], inks=['#2d54e9','#09745a','#ae501c','#7751c7','#146da7','#ae3e63'];
 let i=items.findIndex(x=>x.slug===slug), a=large?'#c5f6ff':inks[i%6],t=large?'#ffcd76':'#ff9e59',p=large?'#ffffff':'#172e5c',w=large?'#173981':tones[i%6];
 let line=(d,c=p,k=2,f='none',s='')=>`<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${k}" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="${s}"/>`,circle=(x,y,r,c=a,f='none',k=2)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${c}" stroke-width="${k}"/>`,dot=(x,y,r=5,c=t)=>circle(x,y,r,c,c,0),repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join(''),wheel=(x,y,r,b)=>circle(x,y,r,a)+circle(x,y,r-5,a,'none',1)+repeat(8,j=>line(`M${x} ${y} l${(r-5)*Math.cos(j*Math.PI/4)} ${(r-5)*Math.sin(j*Math.PI/4)}`,a,1))+dot(x,y,3,a)+dot(x+r*Math.sin(b),y-r*Math.cos(b),6,t);
 let v='';
 switch(slug){
 case'beginnings':v=line('M100 121V20h77v101ZM117 43h44M117 60h31M117 78h12',a,2,w)+circle(199,73,36,p,w)+line('M188 61a12 12 0 1 1 18 10q-8 4-8 10',a,5)+dot(198,92);break;
 case'alibi':v=line('M56 18v96h208M56 58H264',p,1.8)+line('M56 100 252 17V114H56Z',a,2,a+'22')+line('M56 40H252',p,2,'none','5 6')+dot(252,17)+dot(56,100);break;
 case'witness':v=repeat(3,j=>wheel(78+j*82,68,31,-j*Math.PI/5))+line('M50 115H270',a,1.2,'none','2 7');break;
 case'boundaries':v=line('M47 103h225M97 91V57h48V91ZM145 91V39h65V91',p,2)+[108,134,157,198].map(x=>circle(x,97,5,p)).join('')+line('M55 71h39l-10-8m10 8-10 8',a,4)+line('M84 26H226V119H84Z',a,2,'none','6 5')+dot(146,70);break;
 case'challenge':v=line('M65 20h126v59h-69l-31 25V79H65Z',a,2,w)+line('M160 65h91v47h-18v15l-24-15h-49Z',p,2,w)+line('M189 88l9 9 21-22',a,4)+[100,127,154].map(x=>dot(x,48)).join('');break;
 case'translate':v=line('M62 65h189M78 14v106',p,1.4)+line('M78 65Q121-35 164 65T250 65',a,3)+line('M121 15V114M207 15V114',a,1.4,'none','3 5')+dot(121,15)+dot(207,115);break;
 case'probe':v=line('M70 50V26H115l5-9 12 18 12-18 12 18 6-9h80v79H70V72M55 50H85M62 72H78M110 26v43h38M197 26v43h-10',a,2.4)+circle(166,69,21,p,w)+line('M155 78l17-18',p,3)+dot(173,59,4);break;
 case'heat':v=repeat(3,j=>`<g transform="translate(${74+j*61} 0)">`+line('M0 24V112H48V24',p,2)+line('M5 107V'+[61,35,48][j]+'h38V107Z','none',0,[t,a,'#70b3d3'][j])+line('M24 13v63',p,3)+dot(24,78,5,p)+'</g>');break;
 case'optics':v=line('M32 68H292',p,1,'none','4 4')+line('M161 8Q128 68 161 128Q194 68 161 8Z',a,2,a+'22')+line('M57 68V25h104L257 108L57 25M257 108V68',p,2)+dot(213,68)+dot(109,68);break;
 case'supports':v=line('M40 77H280M71 80l-16 24h32ZM239 80l-16 24h32Z',p,3)+line('M177 73V33H220V73Z',a,2,a+'33')+line('M198 16v43l-8-8m8 8 8-8',a,3)+dot(183,77,5);break;
 case'interference':v=repeat(5,j=>circle(85,68,14+j*15,a,'none',1.5)+circle(235,68,14+j*15,p,'none',1.5))+dot(85,68)+dot(235,68);break;
 case'gaspaths':v=line('M66 14v100H265M90 95H232V27H90Z',p,2)+line('M90 96V27h142',a,4)+line('M90 96H232V27',a,2,'none','4 6')+dot(90,95)+dot(232,27);break;
 case'eclipse':v=circle(160,68,47,a,a+'16')+circle(160,68,37,a,a+'33')+`<ellipse cx="160" cy="68" rx="125" ry="25" fill="none" stroke="${p}" stroke-width="1.5" transform="rotate(-17 160 68)"/>`+dot(175,89,13,p)+dot(260,24,4);break;
 case'spectra':v=repeat(3,j=>line(`M60 ${[24,58,108][j]}h93`,p,2))+line('M82 24v84l-8-8m8 8 8-8M124 58v50l-8-8m8 8 8-8',a,2)+[172,190,199,222,247].map((x,i)=>line(`M${x} 23v86`,[a,'#09aeac','#8ccd40',t,'#fa7f70'][i],5)).join('');break;
 case'archive':v=line('M44 114H276',p)+line('M49 18V114Q100-49 151 114Q187-5 223 114Q243 40 263 114',a,2.5)+dot(49,18)+dot(100,33)+dot(187,54)+dot(243,77);break;
 case'customs':v=line('M85 22h91v94H85zM98 41h57M98 57h35M98 73h20',p,2)+circle(192,75,39,a,w,3)+circle(192,75,33,a)+line('M173 76l12 12 25-28',a,5);break;
 case'tutor':v=line('M65 34h126M65 55h86M65 78h45M65 101h67',p,2)+line('M141 94l9-24 67-55 16 19-69 56Z',a,2,a+'25')+dot(141,94);break;
 case'paperpath':v=line('M60 18h83v100H60ZM76 38h51M76 58h31M76 78h21M194 20h62v96h-62ZM214 105h22',p,2)+line('M115 73H215l-13-13m13 13-13 13',a,4)+dot(115,73);break;
 default:v=circle(157,67,48,a)+line('M85 85l70-46 93 47',p,3)+dot(155,39);
 }
 return `<svg viewBox="0 0 320 136" aria-hidden="true" focusable="false" style="color:${a}"><g opacity=".19">${repeat(24,j=>dot(22+(j%8)*39,18+Math.floor(j/8)*49,1.2,p))}</g>${v}</svg>`
}
