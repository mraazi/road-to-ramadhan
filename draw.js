/* Pictures: icons, moons, the dusk sky, open mushafs. */
export const ic=(d,s=24)=>`<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true">${d}</svg>`;
export const CHEV='<svg class="ic ch" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
export const WA=ic('<path d="M4 20l1.3-4A8 8 0 1 1 8.2 18.8z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5"/>',22);
/* lit part of the moon on hijri day d, tilted the way a crescent lies near the equator */
export function litPath(d,r){let p=(d-.4)/29.53;const wan=p>.5;if(wan)p=1-p;const k=Math.cos(2*Math.PI*p),rx=Math.max(.01,Math.abs(k)*r);
  return{d:`M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx} ${r} 0 0 ${k>0?0:1} 0 ${-r}Z`,t:wan?'rotate(-50) scale(-1 1)':'rotate(50)'}}
export function moonDay(d,st){const m=litPath(d,12),o='<svg viewBox="-16 -16 32 32" aria-hidden="true">';
  if(st==='read')return o+`<circle r="12.5" fill="var(--night)"/><path d="${m.d}" transform="${m.t}" fill="var(--lit)"/></svg>`;
  if(st==='off')return o+'<circle r="12" fill="none" stroke="var(--line)" stroke-width="1.6"/><path d="M-5 0H5" stroke="var(--mute)" stroke-width="2" stroke-linecap="round"/></svg>';
  if(st==='open')return o+'<circle r="12" fill="none" stroke="var(--mute)" stroke-width="1.6" stroke-dasharray="2.5 3.5"/></svg>';
  return o+`<circle r="12" fill="var(--soft)"/><path d="${m.d}" transform="${m.t}" fill="var(--line)"/></svg>`}
export function sky(d,glow){const m=litPath(d,56),stars=[[30,24],[86,14],[150,30],[214,18],[232,120],[372,28],[190,150],[60,170],[366,176]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i%3?1.1:1.8}" fill="#FFF6EE" opacity="${i%2?.6:.9}"/>`).join('');
  return`<svg viewBox="0 0 390 300" preserveAspectRatio="xMaxYMax slice" role="img" aria-label="Dusk over a village surau with the moon of day ${d}">
<rect width="390" height="300" fill="#17395C"/><path d="M0 178Q195 150 390 178V300H0Z" fill="#2F5F86"/><path d="M0 208Q195 182 390 208V300H0Z" fill="#8FA3B6"/><path d="M0 232Q195 208 390 232V300H0Z" fill="#E3AFAE"/><path d="M0 254Q195 232 390 254V300H0Z" fill="#F6C6A9"/>${stars}
<defs><clipPath id="mc"><path d="${m.d}"/></clipPath></defs><g transform="translate(306 98)"><circle r="57" fill="#0F2B49"/><g transform="${m.t}" class="lit" id="lit" style="opacity:${glow}"><path d="${m.d}" fill="#FFF1DF"/><g clip-path="url(#mc)" fill="#F4D3BB" opacity="${d>6&&d<24?1:0}"><circle cx="20" cy="-20" r="11"/><circle cx="34" cy="14" r="8"/><circle cx="8" cy="28" r="13"/><circle cx="-14" cy="-6" r="9"/><circle cx="-30" cy="20" r="7"/></g></g></g>
<path d="M0 276Q70 252 150 270T300 264T390 270V300H0Z" fill="#1D4468"/>
<g fill="#0C2138"><path d="M0 288Q110 270 210 284T390 280V300H0Z"/><path d="M236 288v-22h60v22zM228 267l22-14h32l22 14zM246 254l14-11h12l14 11zM262 243l4-9 4 9zM265 235v-6h2v6z"/><path d="M330 284c2-18 1-30-3-42l3-1c5 13 6 26 4 43z"/><path d="M328 242c-8-7-17-6-22 0 8-3 14-2 22 0zM328 242c-4-10-12-13-19-10 8 2 13 5 19 10zM328 242c1-10 8-15 16-13-7 3-11 7-16 13zM328 242c8-6 17-4 21 4-7-4-13-5-21-4zM328 242c-7 2-11 8-10 15 3-6 5-10 10-15z"/><path d="M40 286c1-12 0-20-2-28l2-1c4 9 4 18 3 29z"/><path d="M39 258c-6-5-12-4-16 0 6-2 10-1 16 0zM39 258c0-8 5-11 11-10-5 3-8 6-11 10zM39 258c6-4 12-3 15 3-5-3-9-4-15-3z"/></g>
<g fill="#F6C6A9"><path d="M243 273h7v9h-7zM282 273h7v9h-7zM261 272q5-6 10 0v16h-10z"/></g></svg>`}
export const LR='M23 5C28 1 36 1 42 3V26C36 24 28 24 23 28Z',LL='M21 5C16 1 8 1 2 3V26C8 24 16 24 21 28Z';
/* open mushaf: right leaf fills first */
export const spread=(r,l)=>{const part=(p,f)=>f>=1?`<path class="leaf on" d="${p}"/>`:`<path class="leaf" d="${p}"/>${f>0?`<svg width="44" height="${(3+f*24).toFixed(1)}" viewBox="0 0 44 ${(3+f*24).toFixed(1)}"><path class="leaf on" d="${p}"/></svg>`:''}`;
  return`<svg viewBox="0 0 44 30" aria-hidden="true">${part(LR,r)}${part(LL,l)}</svg>`};
