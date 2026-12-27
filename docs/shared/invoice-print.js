/* ==========================================================================
   قالب الفاتورة المشترك — جاما · فارما لصحة أفضل · فارما كيور
   v1 · 2026-12-27
   الهيدر · بيانات العميل · جدول الأصناف · الإجماليات · التوقيعات · الفوتر
   نفس الترتيب ونفس الأصناف في التلات برامج. الفرق: اللوجو + اللون (--pfx في
   style.css) + بيانات الشركة من الإعدادات.
   أي تعديل في شكل الفاتورة يتعمل هنا مرة واحدة.
   ========================================================================== */
(function(){
  function invHtmlShared(s,v,opt){
    opt=opt||{};
    const c=s.cfg||{};
    const cu=(typeof cust==='function'?cust(s,v.customer_id):null)||{name:'',area:''};
    const logo=opt.logo?'<img class=lw src="'+opt.logo+'" alt="">':'';
    const fillTo=Math.max(5,v.lines.length);
    const rows=v.lines.map((l,i)=>'<tr'+(i%2?' class=alt':'')+'><td>'+(i+1)+'</td><td class=nm>'+esc(l.name)+'</td><td>'+esc(fexp(l.expiry)||'—')+'</td><td>'+esc(l.batch||'—')+'</td><td>'+num(l.qty)+'</td><td>'+num(l.price)+'</td><td>'+num(l.base)+'%</td><td>'+(l.cash===''||l.cash==null?'':num(l.cash)+'%')+'</td><td>'+(l.bonus===''||l.bonus==null?'':num(l.bonus)+'%')+'</td><td>'+num(lineAfter(l))+'</td><td><b>'+num(lineVal(l))+'</b></td></tr>').join('');
    let fill='';for(let i=v.lines.length;i<fillTo;i++)fill+='<tr class="fill'+(i%2?' alt':'')+'"><td>&nbsp;</td>'+'<td></td>'.repeat(10)+'</tr>';
    const dc=(+((v.dc||{}).v)>0);
    return '<div class="pinvw'+(opt.deskOnly?' deskonly':'')+'"><div class="pinv'+(v.lines.length<=20?' one':'')+'">'
      +'<table class=ph><tr><td class=a>'+logo+'<b>'+esc(c.company_ar)+'</b><small>'+esc(c.company_en)+'</small>'+((c.address||c.phone)?'<small>'+[esc(c.address),c.phone?'ت: <bdi dir=ltr>'+esc(c.phone)+'</bdi>':''].filter(Boolean).join(' · ')+'</small>':'')+'</td><td class=b>فاتورة</td><td class=c>'+(c.cr?'<b>س.ت: <bdi dir=ltr>'+esc(c.cr)+'</bdi></b>':'')+(c.tax?'<b>ب.ض: <bdi dir=ltr>'+esc(c.tax)+'</bdi></b>':'')+'</td></tr></table>'
      +'<table class=pi><tr><th>اسم العميل</th><td><b>'+esc(cu.name)+'</b></td><th>التاريخ</th><td>'+fdate(v.date)+'</td></tr><tr><th>المنطقة</th><td>'+esc(locTxt(cu))+'</td><th>رقم الفاتورة</th><td>'+esc(v.no||'')+'</td></tr></table>'
      +'<table class=pt><colgroup><col style="width:4%"><col style="width:23%"><col style="width:10%"><col style="width:9%"><col style="width:6%"><col style="width:8%"><col style="width:9%"><col style="width:6%"><col style="width:6%"><col style="width:11%"><col style="width:8%"></colgroup><thead><tr><th>م</th><th>الصنف</th><th>الصلاحية</th><th>التشغيلة</th><th>الكمية</th><th>السعر</th><th>الخصم الأساسي</th><th>نقدي</th><th>بونص</th><th>السعر بعد الخصم</th><th>القيمة</th></tr></thead><tbody>'+rows+fill+'</tbody></table>'
      +'<table class=ptot>'+(dc?'<tr><td class=l>الإجمالي قبل خصم العميل</td><td class=w></td><td class=n>'+num(invTotal(v.lines))+'</td></tr><tr><td class=l>خصم العميل ('+esc(dcTxt(v.dc))+')</td><td class=w></td><td class=n>-'+num(discAmt(v.dc,invTotal(v.lines)))+'</td></tr>':'')+'<tr><td class=l>الإجمالي</td><td class=w>'+esc(tafqeet(v.total))+'</td><td class=n>'+num(v.total)+'</td></tr></table>'
      +(v.note?'<p class=pnote>ملاحظة: '+esc(v.note)+'</p>':'')
      +'<table class=ps><tr><th>اسم المندوب</th><th>اسم مستلم البضاعة</th><th>ختم المكان</th></tr><tr><td></td><td></td><td></td></tr></table>'
      +'<div class=pfoot><span>'+esc(c.company_ar||'')+(c.phone?' · ت: <bdi dir=ltr>'+esc(c.phone)+'</bdi>':'')+(c.address?' · '+esc(c.address):'')+'</span><span class=fno>فاتورة رقم '+esc(v.no||'')+' · '+fdate(v.date)+'</span></div>'
      +'</div></div>'
      +(opt.after||'');
  }
  window.invHtmlShared=invHtmlShared;
})();
