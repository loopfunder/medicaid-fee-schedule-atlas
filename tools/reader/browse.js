(() => {
 const el=id=>document.getElementById(id);
 const {rows,columns}=JSON.parse(el('source-data').textContent);
 const query=el('source-query'), group=el('source-group');
 let page=0;
 const size=8;
 function draw(){
   const hits=filterRows(rows,query.value,group.value);
   const start=page*size,end=Math.min(hits.length,start+size);
   el('source-count').textContent=hits.length?(start+1)+'–'+end+' of '+hits.length:'No matches';
   el('prev-page').disabled=page===0;
   el('next-page').disabled=end>=hits.length;
   el('source-body').replaceChildren(...hits.slice(start,end).map(({cells})=>{
     const tr=document.createElement('tr');
     cells.forEach((value,i)=>{
       const cell=document.createElement(i?'td':'th');
       if(!i)cell.scope='row';
       cell.dataset.label=columns[i];
       cell.textContent=value;
       tr.appendChild(cell);
     });
     return tr;
   }));
 }
 function reset(){page=0;draw()}
 query.addEventListener('input',reset);
 group.addEventListener('change',reset);
 el('prev-page').addEventListener('click',()=>{page--;draw()});
 el('next-page').addEventListener('click',()=>{page++;draw()});
 el('source-reset').addEventListener('click',()=>{query.value=group.value='';reset();query.focus()});
 if(location.hash==='#lookup')el('lookup').open=true;
 draw();
})();
