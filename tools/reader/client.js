(() => {
  const links = Array.from(document.querySelectorAll('[data-ref]'));
  const byID = id => document.getElementById(id);
  const input = byID('query');
  const missing = byID('missing');
  const status = byID('status');
  const summary = status.textContent;
  const entries = links.map(link => {
    const article = byID(link.dataset.ref);
    return {link,article,search:article.textContent.replace(/\s+/g,' ').toLowerCase()};
  });
  function draw(navigated=false) {
    const typed=input.value.trim().toLowerCase();
    const matches=entries.filter(entry => entry.search.includes(typed));
    const id=location.hash.slice(1);
    const target=matches.find(entry => entry.article.id===id);
    const chosen=target??matches[0];
    byID('noMatches').hidden=!!matches.length;
    missing.hidden=!!typed || !!target || !/^d\d{3}$/.test(id);
    status.textContent=typed?matches.length+' of '+entries.length+' accepted records match':summary;
    entries.forEach(entry=>{
      entry.link.hidden=!matches.includes(entry);
      entry.link.setAttribute('aria-current',entry===chosen?'true':'false');
      entry.article.hidden=entry!==chosen || !missing.hidden;
    });
    if(navigated && missing.hidden && chosen) {
      chosen.article.focus({preventScroll:true});
      chosen.article.scrollIntoView({block:'start',behavior:'instant'});
    } else if(!missing.hidden) {
      missing.scrollIntoView({block:'start'});
    }
  }
  window.addEventListener('hashchange',()=>{
    if(!/^#d\d{3}$/.test(location.hash)) return;
    if(!entries.some(e=>e.article.id===location.hash.slice(1) && !e.link.hidden)) input.value='';
    draw(true);
  });
  input.addEventListener('input',()=>draw());
  byID('clear').addEventListener('click',()=>{input.value='';draw();input.focus()});
  draw(/^#d\d{3}$/.test(location.hash));
})();
