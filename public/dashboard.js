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
  const { entrance, bays } = await response.json();
  const original = bays.map(bay => bay.occupied);
  const distance = bay => Math.hypot(bay.center[0] - entrance[0], bay.center[1] - entrance[1]);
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
    button.onclick = () => { selected = bay; render(); byId('toggle').focus({preventScroll:true}); if(window.matchMedia('(max-width:850px)').matches)byId('toggle').scrollIntoView({block:'nearest'}); };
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
    byId('toggle').disabled = false;
    byId('toggle').textContent = selected.occupied ? 'Simulate departure' : 'Simulate arrival';
  }
  byId('toggle').onclick = () => { selected.occupied = !selected.occupied; render(); };
  byId('available-only').onclick = e => {
    const button=e.currentTarget;
    button.setAttribute('aria-pressed',String(button.getAttribute('aria-pressed')!=='true'));
    render();
  };
  byId('closest').onclick = () => {
    selected=nearest() || selected;
    byId('search').value='';render();byId('toggle').focus();
  };
  byId('reset').onclick = () => { bays.forEach((bay,i) => bay.occupied = original[i]); selected = nearest() || bays[0]; byId('available-only').setAttribute('aria-pressed','false'); byId('search').value = ''; render(); };
  byId('search').oninput = render;
  render();
}
start().catch(() => document.getElementById('status').textContent = 'Could not load the parking snapshot. Reload to retry.');
