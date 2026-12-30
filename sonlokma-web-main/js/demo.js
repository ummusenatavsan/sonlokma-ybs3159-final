if(location.pathname==='/sonlokma-web-main/firsatlar.html'){
  const url='/api/demo/packages';
  async function initDemo(){
    const {packages,selected}=await (await fetch(url)).json();
    const row=document.createElement('div');
    row.style.cssText='display:flex;gap:14px;align-items:center;flex-wrap:wrap;padding:16px;background:#fff0d9;color:#42281a;border-radius:16px;margin-bottom:20px';
    const select=document.createElement('select');
    select.setAttribute('aria-label','Asistana gönderilecek paket');
    for(const p of packages)select.add(new Option(p.name+' · '+p.price+' TL',p.id,false,p.id===selected));
    const button=document.createElement('button');
    button.textContent='Asistana gönder';
    button.style.cssText='border:0;border-radius:20px;background:#753718;color:white;padding:10px 18px;cursor:pointer';
    const status=document.createElement('span');
    status.setAttribute('role','status');
    row.append('Yerel demo · 18.00–20.00',select,button,status);
    document.querySelector('h1').after(row);
    button.onclick=async()=>{
      try{
        const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'web',id:select.value})});
        if(!res.ok)throw Error();
        status.textContent='Kaydedildi. Masaüstü asistanını yeniden açın.';
      }catch{status.textContent='CRM bağlantısını kontrol edin.'}
    };
  }
  initDemo().catch(()=>{});
}
