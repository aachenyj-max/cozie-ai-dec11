window.Air2PumpingRecords = (() => {
  const shortDate = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric'});
  const fullDate = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric'});
  const clock = new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const ounces = value => Number(value).toFixed(1);
  const icon = name => `<img src="./assets/pumping-records/${name}.svg" alt="">`;
  const sum = items => items.reduce((total,item)=>total+item.total,0);
  const modes = [['D','Day'],['W','Week'],['M','Month']];
  let screen, days, selected, range, opener, background;

  function recordsFor(day) {
    if (!day.sample) return day.records;
    const tenths = Math.round(day.value*10);
    return Array.from({length:day.count},(_,index)=>{
      const date = new Date(day.date);
      date.setHours(2+index*5,index===0?30:25,0,0);
      const total = day.sampleAmounts?.[index] ?? (Math.round(tenths*(index+1)/day.count)-Math.round(tenths*index/day.count))/10;
      const left = Math.round(total*5.4)/10;
      return {recordedAt:date.getTime(),total,left,right:total-left,duration:629+index*56,sample:true};
    });
  }

  function rangeDays() {
    const date = days[selected].date;
    if (range === 'D') return [days[selected]];
    if (range === 'M') return days.filter(day=>day.date.getMonth() === date.getMonth() && day.date.getFullYear() === date.getFullYear());
    const first = new Date(date);
    first.setDate(date.getDate()-(date.getDay()+6)%7);
    first.setHours(0,0,0,0);
    const end = new Date(first);
    end.setDate(first.getDate()+7);
    return days.filter(day=>day.date>=first && day.date<end);
  }

  function adjacent(visible, direction) {
    return days.indexOf(direction<0?visible[0]:visible.at(-1))+direction;
  }

  function sideAmounts(row) {
    const sides = row.pumpedSides?.length === 1 ? row.pumpedSides : ['l','r'];
    return sides.map(side=>{
      const key=side==='l'?'left':'right';
      return Number.isFinite(row[key]) ? (side==='l'?'Left: ':'Right: ')+ounces(row[key])+' oz' : '';
    }).filter(Boolean).join(' | ') || 'Milk Output';
  }

  function chart(visible, rows) {
    const top=32, height=156;
    const daily=range==='D';
    let running=0;
    const readings=daily ? [...rows].reverse().map(row=>{
      const date=new Date(row.recordedAt);
      running+=row.total;
      return {position:(date.getHours()+date.getMinutes()/60)/24,value:running,label:clock.format(date),amount:row.total};
    }) : visible.map((day,index)=>({position:(index+.5)/visible.length,value:day.value,label:shortDate.format(day.date),amount:day.value}));
    const pages=daily?2:Math.max(1,visible.length/7);
    const width=321*pages;
    const anchor=daily && readings.at(-1)?.position>=.5 ? .5 : 0;
    const ceiling=Math.max(10,Math.ceil(Math.max(...readings.map(item=>item.value),0)/10)*10);
    const point=item=>[item.position*width,top+height-item.value/ceiling*height];
    const coordinates=readings.map(point);
    if (daily && coordinates.length) coordinates.unshift([0,top+height]);
    const path=coordinates.map(([x,y],index)=>`${index?'L':'M'}${x} ${y}`).join(' ');
    const levels=Array.from({length:5},(_,index)=>({y:top+height*index/4,value:Number((ceiling*(1-index/4)).toFixed(1))}));
    const lines=levels.map(({y})=>`<line x1="0" y1="${y}" x2="${width}" y2="${y}"/>`).join('');
    const ticks=(daily ? Array.from({length:13},(_,index)=>({
      x:width*index/12,label:String(index*2).padStart(2,'0')+':00'
    })) : readings.map((item,index)=>({
      x:point(item)[0],label:visible[index].date.getMonth()+1+'/'+visible[index].date.getDate()
    }))).map(({x,label})=>`<line x1="${x}" y1="${top}" x2="${x}" y2="${top+height}"/><text x="${x}" y="205" text-anchor="${x===0?'start':x===width?'end':'middle'}">${label}</text>`).join('');
    return `<div class="pump-record-chart">
      <svg class="pump-record-y-axis" viewBox="0 0 24 215" preserveAspectRatio="none" aria-hidden="true">
        <text x="0" y="14">OZ</text>${levels.map(({y,value})=>`<text x="0" y="${y+3}">${value}</text>`).join('')}
      </svg>
      <div class="pump-record-chart-window" role="region" aria-label="Milk output by ${daily?'time':'date'}" tabindex="0" data-anchor="${anchor}">
        <svg style="width:${100*pages}%" viewBox="0 0 ${width} 215" preserveAspectRatio="none" role="img" aria-label="Milk output in ounces">
          <g class="pump-record-grid">${lines}${ticks}</g><path class="pump-record-curve" d="${path}"/>
          ${readings.map(item=>{const [x,y]=point(item);return `<circle cx="${x}" cy="${y}" r="2.5" fill="#3e0010" data-value="${ounces(item.value)}" data-amount="${ounces(item.amount)}" data-label="${item.label}"/>`;}).join('')}
        </svg>
      </div>
      <div class="pump-record-readout" hidden aria-hidden="true"><b></b></div>
      <div class="pump-record-marker" hidden>${icon('chart-marker')}
        <div role="status"><span></span><span></span></div>
      </div>
    </div>`;
  }

  function bindChart(showFirstReading) {
    const plot=screen.querySelector('.pump-record-chart');
    const viewport=plot.querySelector('.pump-record-chart-window');
    const svg=viewport.firstElementChild;
    const points=[...svg.querySelectorAll('circle[data-value]')];
    const readout=plot.querySelector('.pump-record-readout');
    const marker=plot.querySelector('.pump-record-marker');
    const [markerDate,markerAmount]=marker.querySelector('[role="status"]').children;
    const visible=()=>{
      const scale=svg.clientWidth/svg.viewBox.baseVal.width;
      const left=viewport.scrollLeft, width=viewport.clientWidth;
      return points.map(point=>({point,x:point.cx.baseVal.value*scale-left}))
        .filter(item=>item.x>=-.5 && item.x<=width+.5);
    };
    let drag, hover=false, suppressClick=false;
    viewport.scrollLeft=Number(viewport.dataset.anchor)*svg.clientWidth;

    function showReadout() {
      if (!marker.hidden) return;
      const candidate=visible().at(-1);
      readout.hidden=!candidate;
      if (!candidate) return;
      readout.style.setProperty('--readout-y',candidate.point.cy.baseVal.value/215*100+'%');
      readout.firstElementChild.textContent=candidate.point.dataset.value+' oz';
    }

    function selectNearest(clientX) {
      const candidates=visible();
      const bounds=viewport.getBoundingClientRect();
      const offset=(clientX-bounds.left)*viewport.clientWidth/bounds.width;
      const closest=candidates.reduce((best,item)=>!best || Math.abs(item.x-offset)<Math.abs(best.x-offset)?item:best,null);
      if (!closest) return;
      const x=(viewport.offsetLeft+closest.x)/plot.clientWidth;
      marker.style.setProperty('--marker-x',x*100+'%');
      marker.classList.toggle('is-before',x>.61);
      markerDate.textContent=closest.point.dataset.label;
      markerAmount.textContent='Milk Output: '+closest.point.dataset.amount+' oz';
      readout.hidden=true;
      marker.hidden=false;
    }

    if (showFirstReading && points.length) {
      const firstReading = points[0];
      const x = firstReading.cx.baseVal.value * svg.clientWidth / svg.viewBox.baseVal.width;
      viewport.scrollLeft = Math.max(0, x - viewport.clientWidth / 4);
      const bounds = viewport.getBoundingClientRect();
      selectNearest(bounds.left + (x - viewport.scrollLeft) * bounds.width / viewport.clientWidth);
    }
    let previousScroll = viewport.scrollLeft;

    plot.addEventListener('pointerenter',event=>{
      if (event.pointerType!=='mouse') return;
      hover=true;
      showReadout();
    });
    plot.addEventListener('pointerleave',()=>{
      hover=false;
      if (!drag?.moving) readout.hidden=true;
    });
    viewport.addEventListener('pointerdown',event=>{
      if (event.button!==0 || !event.isPrimary) return;
      suppressClick=false;
      drag={id:event.pointerId,x:event.clientX,y:event.clientY,offset:viewport.scrollLeft,scale:viewport.getBoundingClientRect().width/viewport.clientWidth,moving:false};
      viewport.setPointerCapture(event.pointerId);
    });
    viewport.addEventListener('pointermove',event=>{
      if (drag?.id!==event.pointerId) return;
      const dx=event.clientX-drag.x;
      if (!drag.moving && (Math.abs(dx)<4 || Math.abs(dx)<=Math.abs(event.clientY-drag.y))) return;
      drag.moving=true;
      suppressClick=true;
      marker.hidden=true;
      viewport.classList.add('is-dragging');
      viewport.scrollLeft=drag.offset-dx/drag.scale;
      showReadout();
    });
    for (const type of ['pointerup','pointercancel','lostpointercapture']) viewport.addEventListener(type,event=>{
      if (drag?.id!==event.pointerId) return;
      drag=undefined;
      viewport.classList.remove('is-dragging');
      hover=event.pointerType==='mouse' && plot.contains(document.elementFromPoint(event.clientX,event.clientY));
      if (!hover) readout.hidden=true;
    });
    viewport.addEventListener('scroll',()=>{
      const scroll = viewport.scrollLeft;
      if (scroll === previousScroll) return;
      previousScroll = scroll;
      marker.hidden=true;
      if (hover || drag?.moving) showReadout();
    });
    viewport.addEventListener('click',event=>{
      if (!suppressClick) selectNearest(event.clientX);
    });
    viewport.addEventListener('keydown',event=>{
      if (event.key==='Escape' && !marker.hidden) {
        marker.hidden=true;
        if (hover) showReadout();
        event.stopPropagation();
      } else if (event.key==='Enter' || event.key===' ') {
        event.preventDefault();
        selectNearest(viewport.getBoundingClientRect().right);
      }
    });
  }

  function render(showFirstReading = false) {
    const visible=rangeDays();
    const rows=visible.flatMap(recordsFor).sort((a,b)=>b.recordedAt-a.recordedAt);
    const total=sum(rows);
    const subtitle=range==='D'?fullDate.format(days[selected].date):shortDate.format(visible[0].date)+' – '+shortDate.format(visible.at(-1).date);
    const late=rows.some(row=>new Date(row.recordedAt).getHours()<5);
    screen.innerHTML=`
      <header class="pump-record-header"><button type="button" data-record-back aria-label="Back">${icon('back')}</button><h1>Breast Pump Record</h1></header>
      <div class="pump-record-scroll">
        <div class="pump-record-period">
          <button type="button" data-record-move="-1" aria-label="Previous period" ${adjacent(visible,-1)<0?'disabled':''}>${icon('previous')}</button>
          <div role="group" aria-label="Record period">${modes.map(([key,label])=>`<button type="button" data-record-range="${key}" aria-label="${label}" aria-pressed="${range===key}">${key}</button>`).join('')}</div>
          <button type="button" data-record-move="1" aria-label="Next period" ${adjacent(visible,1)>=days.length?'disabled':''}>${icon('previous')}</button>
        </div>
        <div class="pump-record-volume"><span>Milk Output</span><time>${subtitle}</time><strong>${ounces(total)} <small>oz</small></strong></div>
        ${chart(visible,rows)}
        ${late?`<div class="pump-record-night">${icon('moon')}<div><b>Late night pumping isn't easy.</b><span>You're doing amazing.</span></div></div>`:''}
        <details class="pump-record-overall"><summary><span>Overall</span><span>Total ${ounces(total)} oz ${icon('expand')}</span></summary><p>${rows.length} ${rows.length===1?'record':'records'}${visible.some(day=>day.sample)?' · Includes sample data':''}</p></details>
        <section class="pump-record-list"><h2>Records${visible.some(day=>day.sample)?'<small>Sample data included</small>':''}</h2>
          ${rows.map(row=>`<article><h3>${fullDate.format(row.recordedAt)} · ${clock.format(row.recordedAt)}</h3>
            <p><span>Duration</span><b>${Number.isFinite(row.duration)?Math.floor(row.duration/60)+'m '+row.duration%60+'s':'—'}</b></p>
            <p><span>${sideAmounts(row)}</span><b>Total ${ounces(row.total)} oz</b></p></article>`).join('') || '<p>No pumping records</p>'}
        </section>
      </div><div class="pump-record-home" aria-hidden="true"></div>`;
    bindChart(showFirstReading);
  }

  function close() {
    screen.remove();
    screen=null;
    for (const element of background) element.inert=false;
    if (opener.isConnected) opener.focus({preventScroll:true});
  }

  function open(source, stamp, trigger, { showFirstReading = false } = {}) {
    if (screen) return;
    days=source;
    selected=days.findIndex(day=>day.date.toDateString()===new Date(stamp).toDateString());
    if (selected<0) return;
    range='D';
    opener=trigger;
    const shell=document.querySelector('#air2-phone-shell');
    background=[...shell.children].filter(node=>!node.inert && !node.matches('.cozie-status-bar'));
    for (const element of background) element.inert=true;
    screen=document.createElement('section');
    screen.className='pump-record-screen';
    screen.setAttribute('aria-label','Breast Pump Record');
    screen.addEventListener('click',event=>{
      const button=event.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-record-back')) return close();
      const {recordRange,recordMove}=button.dataset;
      if (!recordRange && !recordMove) return;
      if (recordRange) range=recordRange;
      else selected=adjacent(rangeDays(),Number(recordMove));
      render();
      const replacement=screen.querySelector(recordRange?`[data-record-range="${recordRange}"]`:`[data-record-move="${recordMove}"]:enabled`);
      (replacement ?? screen.querySelector('[data-record-back]')).focus({preventScroll:true});
    });
    screen.addEventListener('keydown',event=>{if(event.key==='Escape') close();});
    shell.append(screen);
    render(showFirstReading);
    screen.querySelector('[data-record-back]').focus({preventScroll:true});
  }

  return {open};
})();
