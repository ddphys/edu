const icons={
 moon:'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z',sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
 next:'M4 12h16m-6-6 6 6-6 6',back:'M20 12H4m6-6-6 6 6 6',check:'m4 12 5 5L20 6',down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6',
 photo:'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',hint:'M9 18v-2a7 7 0 1 1 6 0v2Zm1 3h4M12 18v-6l2-2m-2 2-2-2',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l4 2',
 close:'m5 5 14 14M5 19 19 5',info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5m0-9v.5',play:'M6 4v16l13-8Z',list:'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',
 print:'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1',reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',award:'M4 4h16v4c0 4-3 8-8 8s-8-4-8-8Zm8 12v4m-4 0h8M9 4v5'
}
export const ico = (name,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${icons[name]}"/></svg>`
export function artFlight(){
 const x=u=>44+405*u,y=u=>236-4*157*u*(1-u)
 return `<svg class="flight" viewBox="0 0 510 288" fill="none" aria-label="Тело движется по параболе. Скорость направлена по касательной к траектории." role="img">
 <g stroke="currentColor" stroke-width=".8" opacity=".18">${Array.from({length:13},(_,i)=>`<path d="M${44+34*i} 29V251"/>`).join('')}${Array.from({length:7},(_,i)=>`<path d="M25 ${32+34*i}H476"/>`).join('')}</g>
 <g stroke="currentColor" stroke-width="1.5"><path opacity=".75" d="M44 252V17m-5 8 5-8 5 8M17 236H490m-8-5 8 5-8 5"/>
 <path d="M44 236Q246.5 -78 449 236" stroke-width="2.3" stroke-dasharray="5 6"/>
 <path d="M44 236Q111 132 178 96.44" stroke-width="2.8"/>
 <path d="M246.5 79V236M178 96V236" opacity=".65" stroke-dasharray="3 6"/>
 <path d="M90 236A46 46 0 0 0 69 197" /><path d="M44 236l54-84m-12 6 12-6-1 13" stroke-width="2"/>
 <path d="M178 96l96-50m-14-2 14 2-7 12" stroke="#ffcd66" stroke-width="2.6"/>
 <path d="M178 96h96V46" stroke-dasharray="4 5" opacity=".7"/></g>
 ${Array.from({length:13},(_,i)=>`<circle cx="${x(i/12)}" cy="${y(i/12)}" r="${i===4?10:i%3===0?5:3.2}" fill="${i===4?'#ffca59':'currentColor'}" />`).join('')}
 <circle cx="178.9" cy="96.4" r="17" stroke="#ffca59" opacity=".7"/>
 <g font-family="Georgia,serif" font-style="italic" font-size="20" fill="currentColor"><text x="21" y="25">y</text><text x="480" y="260">x</text><text x="93" y="222">α</text><text x="68" y="149">v₀</text><text x="256" y="175">H</text><text x="284" y="45" fill="#ffcd66">v</text></g>
 <path d="M45 262H450m-405-6v12m405-12v12" stroke="currentColor" opacity=".65"/><text x="245" y="282" fill="currentColor" font-size="17" font-style="italic" font-family="Georgia">L</text></svg>`
}
