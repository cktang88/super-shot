const $ = selector => document.querySelector(selector)
const $$ = selector => [...document.querySelectorAll(selector)]
const symbols = {
  play:'<path fill="currentColor" stroke="none" d="M4 1.5 22.5 12 4 22.5Z"/>',
  go:'<path d="m4 5 6 7-6 7m9-14 6 7-6 7" stroke-width="3"/>',
  gear:'<path d="M9.5 2h5l.7 2.6 2 .95 2.6-.7 2.4 4.3-2 2v2l2 2-2.4 4.3-2.6-.7-2 .95-.7 2.5h-5l-.7-2.5-2-.95-2.6.7-2.4-4.3 2-2v-2l-2-2 2.4-4.3 2.6.7 2-.95Z"/><circle cx="12" cy="12" r="3.4"/>',
  pad:'<path d="M7 5h10c3 0 3.8 2 4.5 5.5l.85 5C23 20 20 21 17.5 18L15 15.5H9L6.5 18C4 21 1 20 1.65 15.5l.85-5C3.2 7 4 5 7 5Z"/><path d="M5 10.5h5M7.5 8v5M15 11h.3m2.5-2h.3" stroke-width="2.2"/>',
  layers:'<path d="m1.5 7 10.5-5 10.5 5-10.5 5zm1 5 9.5 4.5 9.5-4.5m-19 5 9.5 4.5 9.5-4.5"/>',
  sound:'<path d="m3 9 4 0 5-5v16l-5-5H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  off:'<path d="m3 9 4 0 5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6"/>',
  expand:'<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
  exit:'<path d="M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5"/>',
  back:'<path d="m10 5-7 7 7 7M4 12h17"/>',
}
const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+symbols[name]+'</svg>'
for (const el of $$('[data-icon]')) el.innerHTML = icon(el.dataset.icon)
for (let i=0;i<52;i++) {
  const spark = document.createElement('i')
  const rand = Math.random
  spark.style.cssText = 'left:'+rand()*100+'%;top:'+rand()*113+'%;animation-duration:'+(4+rand()*7)+'s;animation-delay:'+(-rand()*9)+'s;width:'+(1+rand()**3*6)+'px'
  $('#embers').append(spark)
}
