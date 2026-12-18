const byId = id => document.getElementById(id);
const menu = byId('menu');
function showMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  byId('nav').classList.toggle('expanded', open);
}
menu.onclick = () => showMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    showMenu(false); menu.focus();
  }
});
document.addEventListener('click', e => { if (!menu.contains(e.target)) showMenu(false); });
for (const view of ['plan','tilt']) {
  byId(view).onclick = () => {
    document.querySelector('.stage').classList.toggle('angled',view==='tilt');
    for(const id of ['plan','tilt']) byId(id).setAttribute('aria-pressed',String(id===view));
  };
}

async function start() {
  const response = await fetch('/snapshot.json');
  if (!response.ok) throw new Error('Snapshot unavailable');
  const { bays } = await response.json();
  const original = bays.map(bay => bay.occupied);
  const distance = bay => Number(bay.label.slice(1));
  const nearest = () => bays.filter(bay => !bay.occupied).sort((a, b) => distance(a) - distance(b))[0];
  let selected = nearest() || bays[0];
  function bayButton(bay, map, closest) {
    const button = document.createElement('button');
    const state = bay.occupied ? 'Occupied' : 'Available';
    button.className = map ? 'bay' : 'result';
    button.dataset.state = bay.occupied ? 'occupied' : 'available';
    button.dataset.nearest = String(bay === closest);
    button.textContent = bay.label;
    button.title = bay.label + ' · ' + state;
    button.setAttribute('aria-label', bay.label + ', ' + state);
    button.setAttribute('aria-pressed', String(selected === bay));
    button.onclick = () => { selected = bay; render(); byId('distance').focus({preventScroll:true}); if(window.matchMedia('(max-width:850px)').matches)byId('approach').scrollIntoView({block:'center'}); };
    return button;
  }
  function render() {
    const closest = nearest();
    const free = bays.filter(bay => !bay.occupied).length;
    const x = (Number(selected.label.slice(1)) - .5) * 200;
    const dest = selected.label[0] === 'A' ? 0 : 100;
    byId('directions').setAttribute('d',selected.occupied ? '' :
      'M0 50 H'+(x-40)+' Q'+x+' 50 '+x+' '+dest);
    byId('gauge').replaceChildren(...bays.map(b => {
      const tick = document.createElement('i');
      tick.className = b.occupied ? 'busy' : '';
      return tick;
    }));
    byId('total').textContent = bays.length;
    for(const row of ['A','B']){
      const list=bays.filter(b=>b.label.startsWith(row));
      const count=list.filter(b=>!b.occupied).length;
      byId('spaces'+row).textContent=count+' of '+list.length+' free';
      byId('fill'+row).style.width=(list.length?100*count/list.length:0)+'%';
    }
    byId('closest').disabled=!closest;
    byId('free').textContent = free;
    byId('busy').textContent = bays.length - free;
    byId('near').textContent = closest?.label || 'Full';
    byId('mode').textContent = bays.some((bay,i) => bay.occupied !== original[i]) ? 'Modified' : 'Snapshot';
    for (const row of ['A','B']) {
      byId('row' + row).replaceChildren(...bays.filter(bay => bay.label.startsWith(row)).map(bay => bayButton(bay, true, closest)));
    }
    const query = byId('search').value.trim().toLowerCase();
    const matches = bays.filter(bay => (byId('available-only').getAttribute('aria-pressed')!=='true' || !bay.occupied) && (bay.label + ' ' + (bay.occupied ? 'occupied' : 'available')).toLowerCase().includes(query));
    for(const button of document.querySelectorAll('.bay')) {
      button.classList.toggle('dim',!matches.some(b=>b.label===button.textContent));
    }
    byId('results').replaceChildren(...matches.map(bay => bayButton(bay, false, closest)));
    if (!matches.length) byId('results').textContent = 'No matching bays.';
    byId('toggle').dataset.busy=String(selected.occupied);
    byId('selection').textContent = selected.label;
    byId('status').textContent = selected.occupied ? 'Occupied' : selected === closest ? 'Available · Nearest to entrance' : 'Available';

    updateTrip();
  }
  const lot=document.querySelector('.demo .lot');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const range=byId('distance');
  const changes=[];
  let moving=false;
  const times=new Map();
  function timer(){
    const since=times.get(selected);
    if(!since){ byId('elapsed').textContent='';return; }
    const sec=Math.floor((Date.now()-since)/1000);
    byId('elapsed').textContent='Parked '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
  }
  setInterval(timer,1000);
  function updateTrip(){
    const metres=Number(range.value);
    const blocked=!selected.occupied && metres>100;
    byId('metres').value=metres+' m';
    byId('range-help').textContent=selected.occupied?'Select an available bay to plan another arrival.':blocked?'Move '+(metres-100)+' m closer to unlock arrival.':'Inside the 100 m arrival zone';
    byId('approach').style.setProperty('--position',100-metres/3+'%');
    byId('approach').dataset.inside=String(metres<=100);
    byId('toggle').disabled=blocked||moving;
    byId('toggle').textContent=selected.occupied?'Simulate departure':blocked?'Outside arrival zone':'Drive to '+selected.label;
    byId('trip-name').textContent='P1  /  '+selected.label;
    byId('trip-turn').textContent=selected.occupied?'Occupied':('Enter • '+(selected.label[0]==='A'?'turn left':'turn right')+' at column '+selected.label.slice(1));
    byId('undo').disabled=!changes.length||moving;
    timer();
  }
  range.oninput=updateTrip;
  byId('undo').onclick=()=>{
    const change=changes.pop();if(!change)return;
    selected=change.bay;
    selected.occupied=change.busy;
    if(change.since)times.set(selected,change.since);else times.delete(selected);
    render();
  };
  async function driveBay(){
    if(moving||(!selected.occupied&&Number(range.value)>100))return;
    moving=true;
    const bay=selected,leaving=bay.occupied;
    const panel=document.querySelector('.demo');
    const preview=document.querySelector('.preview-lot');
    const tile=[...lot.querySelectorAll('.bay')].find(el=>el.textContent===bay.label);
    panel.inert=true;preview.inert=true;
    byId('status').textContent=(leaving?'Departing from ':'Arriving at ')+bay.label+'…';
    const car=document.createElement('div');car.className='trip-car';car.setAttribute('aria-hidden','true');
    const upper=bay.label[0]==='A';
    const width=lot.offsetWidth,mid=lot.offsetHeight/2;
    const x=tile.offsetLeft+tile.offsetWidth/2;
    const y=upper?tile.offsetHeight/2:lot.offsetHeight-tile.offsetHeight/2;
    const bend=Math.min(36,x*.65);
    const turn=upper?-1:1;
    const pose=(a,b,r,offset)=>({transform:'translate('+a+'px,'+b+'px) translate(-50%,-50%) rotate('+r+'deg)',offset});
    try{
      if(!motion.matches && car.animate){
        if(matchMedia('(max-width:930px)').matches)lot.scrollIntoView({block:'center',behavior:'instant'});
        tile.classList.add('moving');
        lot.append(car);
        const frames=[pose(-26,mid,90,0),pose(x-bend,mid,90,.52)];
        for(let i=1;i<=12;i++){
          const a=Math.PI*i/24;
          frames.push(pose(x-bend+Math.sin(a)*bend,mid+turn*bend*(1-Math.cos(a)),90+turn*i*7.5,.52+.23*i/12));
        }
        frames.push(pose(x,y,90+turn*90,1));
        await car.animate(frames,{duration:1550+1250*x/width,direction:leaving?'reverse':'normal',easing:'cubic-bezier(.32,.05,.65,1)',fill:'forwards'}).finished;
      }
      changes.push({bay,busy:leaving,since:times.get(bay)});
      if(changes.length>40)changes.shift();
      bay.occupied=!leaving;
      if(leaving)times.delete(bay);else times.set(bay,Date.now());
    }finally{
      car.remove();tile.classList.remove('moving');panel.inert=false;preview.inert=false;moving=false;
      render();byId('toggle').focus({preventScroll:true});
    }
  }
  byId('toggle').onclick=driveBay;

  byId('available-only').onclick = e => {
    const button=e.currentTarget;
    button.setAttribute('aria-pressed',String(button.getAttribute('aria-pressed')!=='true'));
    render();
  };
  byId('closest').onclick = () => {
    selected=nearest() || selected;
    byId('search').value='';render();byId('distance').focus();
  };
  byId('reset').onclick = () => { times.clear();changes.length=0;range.value='75'; bays.forEach((bay,i) => bay.occupied = original[i]); selected = nearest() || bays[0]; byId('available-only').setAttribute('aria-pressed','false'); byId('search').value = ''; render(); };
  byId('search').oninput = render;
  render();
}
start().catch(() => document.getElementById('status').textContent = 'Could not load the parking snapshot. Reload to retry.');

const tour=document.querySelector('#hyderabad video');
for(const button of document.querySelectorAll('[data-skip],#replay')){
 button.onclick=()=>{
  const time=button.id==='replay'?0:Math.max(0,tour.currentTime+Number(button.dataset.skip));
  tour.currentTime=Math.min(time,tour.duration||46);
  tour.play().catch(()=>{tour.controls=true;});
 };
}
