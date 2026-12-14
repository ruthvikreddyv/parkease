const route = document.querySelector('.journey');
const steps = [...route.querySelectorAll('button')];
const info = document.querySelector('#phase-info');
const mobile = matchMedia('(max-width:700px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const last = steps.length - 1;
let current = 0;
let position = 0;
let destination = 0;
let raf = 0;
let previous = 0;

function drive(time) {
  const dt = previous ? Math.min(60, time - previous) : 16;
  previous = time;
  const delta = destination - position;
  const done = reduced.matches || Math.abs(delta) < 0.003;
  position = done ? destination : position + delta * (1 - Math.exp(-dt / 85));
  route.style.setProperty('--at', (position + .5) * 100 / steps.length + '%');
  raf = done ? 0 : requestAnimationFrame(drive);
  if (done) previous = 0;
}

function select(value) {
  destination = Math.max(0, Math.min(last, value));
  const next = Math.round(destination);
  if (reduced.matches) destination = next;
  if (!raf) raf = requestAnimationFrame(drive);
  if (next === current) return;
  current = next;
  steps.forEach((button, index) => {
    button.classList.toggle('passed', index < next);
    if (index === next) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
  info.querySelector('span').textContent = '0' + (next + 1) + ' / 06';
  info.querySelector('h3').textContent = steps[next].dataset.title;
  info.querySelector('p').textContent = steps[next].dataset.detail;
}

route.addEventListener('pointermove', event => {
  if (event.pointerType === 'touch') return;
  const bounds = route.getBoundingClientRect();
  const fraction = mobile.matches ? (event.clientY - bounds.top) / bounds.height :
    (event.clientX - bounds.left) / bounds.width;
  select(fraction * steps.length - .5);
});
route.addEventListener('pointerleave', () => select(current));
steps.forEach((button, i) => {
  button.addEventListener('click', () => select(i));
  button.addEventListener('focus', () => select(i));
  button.addEventListener('keydown', event => {
    const keys = {ArrowRight:i+1, ArrowLeft:i-1, ArrowDown:i+1, ArrowUp:i-1, Home:0, End:last};
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    const next = Math.min(last, Math.max(0, keys[event.key]));
    select(next);
    steps[next].focus();
  });
});
