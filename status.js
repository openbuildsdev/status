const summary = document.querySelector('.summary');
const { at, state } = summary.dataset;
const heading = summary.querySelector('h1');
const original = heading.textContent;

function age() {
  if (at && Date.now() - Date.parse(at) > 30 * 60000) {
    const check = summary.querySelector('p');
    heading.textContent = "No check since " + check.querySelector('time').textContent + ". We don't know more right now.";
    check.hidden = true;
    document.querySelectorAll('.line .Up, .line .Down').forEach(node => {
      node.textContent = 'Unknown';
      node.className = 'Unknown';
      const bars = node.parentElement.nextElementSibling;
      bars.setAttribute('aria-label', bars.getAttribute('aria-label').replace(/, (up|down),/, ', unknown,'));
    });
  }
}

async function read(name) {
  const response = await fetch(name + '?t=' + Date.now(), {
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error(response.statusText);
  return response.json();
}

async function refresh() {
  age();
  try {
    const next = await read('status.json');
    // The operator can post an update while the last measured round stays the same.
    if (Date.parse(next.at) > Date.parse(at || '1970-01-01') ||
        (next.at === at && (state !== next.state || original !== next.text ||
          await read('revision.json') > Number(summary.dataset.revision)))) {
      const url = new URL(location.href);
      url.searchParams.set('t', Date.now());
      location.replace(url);
    }
  } catch {
    // Keep the last known time visible when the host cannot answer.
  }
}
age();
setInterval(refresh, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

const phone = matchMedia('(max-width: 680px)');
const rows = [];
function closeAll(except) {
  for (const row of rows) {
    if (row.bars !== except) row.hide();
  }
}
// A tap on plain text in mobile Safari need not produce a click.
document.addEventListener('pointerup', event => {
  if (!event.target.closest('.bars')) closeAll();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Tab') {
    for (const row of rows) row.resetPointer();
  }
});

for (const bars of document.querySelectorAll('.bars')) {
  const days = bars.children;
  const detail = bars.nextElementSibling;
  const first = () => phone.matches ? 45 : 0;
  let index = 89;
  let shown = false;
  let pointer = false;
  function hide() {
    days[index].classList.remove('selected');
    detail.textContent = '';
    shown = false;
  }
  function select(n, show = true) {
    hide();
    index = Math.max(first(), Math.min(n, 89));
    bars.setAttribute('aria-valuemin', first() + 1);
    bars.setAttribute('aria-valuenow', index + 1);
    bars.setAttribute('aria-valuetext', days[index].title);
    if (show) {
      days[index].classList.add('selected');
      detail.textContent = days[index].title;
      shown = true;
    }
  }
  rows.push({ bars, hide, resetPointer: () => { pointer = false; } });
  select(index, false);
  phone.addEventListener('change', () => select(index, false));
  bars.addEventListener('pointerdown', () => { pointer = true; });
  bars.addEventListener('pointercancel', () => { pointer = false; });
  bars.onfocus = () => {
    if (pointer) {
      pointer = false;
      return;
    }
    closeAll(bars);
    select(index);
  };
  bars.onclick = event => {
    pointer = false;
    const bar = event.target.closest('i');
    if (!bar || !bars.contains(bar)) return;
    const n = Array.prototype.indexOf.call(days, bar);
    if (shown && n === index) {
      hide();
      return;
    }
    closeAll(bars);
    select(n);
    pointer = true;
    bars.focus({ preventScroll: true });
    pointer = false;
  };
  bars.onkeydown = event => {
    const keys = { ArrowLeft: index - 1, ArrowRight: index + 1, ArrowDown: index - 1,
      ArrowUp: index + 1, Home: first(), End: 89 };
    if (Object.hasOwn(keys, event.key)) {
      event.preventDefault();
      select(keys[event.key]);
    }
    if (event.key === 'Escape') hide();
  };
}
