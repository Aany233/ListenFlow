const paths={
home:'M3 10 12 3l9 7v10H15v-7H9v7H3Z',
lib:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
stats:'M3 20v-8h4v8zM10 20V4h4v16zM17 20V9h4v11z',
folder:'M2 6a2 2 0 0 1 2-2h6l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z',
gear:'M10 2h4l.6 2.3 2.2 1.3L19 5l2 3.4-1.6 1.8v3.6l1.6 1.8-2 3.4-2.2-.6-2.2 1.3L14 22h-4l-.6-2.3-2.2-1.3L5 19l-2-3.4 1.6-1.8v-3.6L3 8.4 5 5l2.2.6 2.2-1.3z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
back:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',plus:'M12 4v16M4 12h16',close:'M5 5l14 14M5 19 19 5',
play:'M7 4v16l13-8z',pause:'M6 5h4v14H6zM14 5h4v14h-4z',
arrow:'M4 12h16m-6-6 6 6-6 6',check:'m3 12 6 6L21 6',
expand:'M3 9V3h6M15 3h6v6M3 15v6h6m6 0h6v-6',
sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
wave:'M3 10v4M7.5 6v12M12 3v18M16.5 7v10M21 10v4',
repeat:'m16 2 4 4-4 4M4 11v-1q0-4 4-4h12M8 22l-4-4 4-4M20 13v1q0 4-4 4H4',
rew:'M12 4a9 9 0 1 1-8 5M12 1 8 4l4 3',
bookmark:'M5 3h14v18l-7-5-7 5z',edit:'m4 16-1 5 5-1L21 7l-4-4zM14 6l4 4',
trash:'M3 6h18M9 3h6M5 6l1 15h12l1-15M10 10v7m4-7v7',
clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
head:'M3 16v-4a9 9 0 1 1 18 0v4M3 14h4v7H5a2 2 0 0 1-2-2zM21 14h-4v7h2a2 2 0 0 0 2-2z',
spark:'M10 3q0 9-8 10 8 0 8 9 1-9 8-9-8-1-8-10M19 2v6M16 5h6',
more:'M4 12h.2m7.7 0h.2m7.7 0h.2'
}
function icon(name,size=20){
 let rev=name==='fwd';if(rev)name='rew'
 return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="'+(name==='more'?3:1.65)+'" fill="'+(['play','pause'].includes(name)?'currentColor':'none')+'" stroke-linejoin="round" stroke-linecap="round"><path '+(rev?'transform="translate(24 0) scale(-1 1)"':'')+' d="'+paths[name]+'"/>'+(name==='rew'?'<text x="12" y="16.6" font-size="10" text-anchor="middle" stroke="none" fill="currentColor">3</text>':'')+'</svg>'
}