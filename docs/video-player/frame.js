(function(){
  document.head.insertAdjacentHTML('beforeend','<style>*{transition:none!important;animation:none!important}#bar{display:none!important}html,body{margin:0;overflow:hidden}#frame{position:fixed!important;left:0;top:0;width:1920px!important;height:1080px!important;display:block!important}#box{width:1920px!important;height:1080px!important;border-radius:0!important;box-shadow:none!important}#stage{transform:none!important}</style>');
  stage.classList.remove('idle'); startBtn.classList.add('hide'); resetMotions();
  const s=new URLSearchParams(location.search).get('s')||'start'; const [kind,n]=s.split(':'); const i=+n;
  const shot=document.getElementById('shot');
  function upto(k){ for(let j=0;j<=k;j++){ if(CUES[j].r) reveal(CUES[j].r); if(CUES[j].img) shot.src=CUES[j].img; } }
  if(kind==='start'){ showSlide(CUES[0].slide); setCap(''); }
  else if(kind==='entry'){ upto(i-1); showSlide(CUES[i].slide); setCap(CUES[i-1].cap); }
  else if(kind==='cue'){ upto(i); showSlide(CUES[i].slide); setCap(CUES[i].cap); }
  else if(kind==='end'){ upto(CUES.length-1); showSlide(CUES[CUES.length-1].slide); setCap(''); }
})();