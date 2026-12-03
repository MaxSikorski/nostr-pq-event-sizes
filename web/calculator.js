const el = id => document.getElementById(id);
const format = value => value.toLocaleString('en-US');
let current;
function render() {
  const limit = el('limit');
  const devices = el('devices');
  try {
    if (!devices.validity.valid) throw new Error('Enter a whole device count between 0 and 1,000.');
    if (!limit.validity.valid) throw new Error('Enter a nonnegative whole-byte limit.');
    current = measure({
      devices: devices.valueAsNumber, root: el('root').value,
      expiry: el('expiry').checked, nextRoot: el('next').checked,
      limit: limit.value === '' ? null : limit.valueAsNumber
    });
    const r = current.report;
    el('slider').value = r.devices;
    el('total').textContent = format(r.messageBytes);
    el('event-size').textContent = format(r.eventBytes) + ' B';
    el('overhead').textContent = r.wrapperBytes + ' B';
    el('tag-count').textContent = r.tags;
    el('fill').style.width = r.limit === null ? '0%' : Math.min(100, 100 * r.messageBytes / r.limit) + '%';
    el('status').textContent = r.limit === null ? 'Message limit unknown.' : r.fits
      ? format(r.remainingBytes) + ' bytes remaining in the size budget.'
      : format(-r.remainingBytes) + ' bytes over the size budget.';
    el('download').disabled = false;
  } catch (error) {
    current = null;
    for (const id of ['total','event-size','overhead','tag-count']) el(id).textContent = '—';
    el('fill').style.width = '0%';
    el('status').textContent = error.message;
    el('download').disabled = true;
  }
}
el('slider').addEventListener('input', () => { el('devices').value = el('slider').value; render(); });
for (const id of ['devices','limit','root','expiry','next']) el(id).addEventListener('input', render);
el('download').addEventListener('click', () => {
  if (!current) return;
  const url = URL.createObjectURL(new Blob([current.message], { type:'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'key-state-' + current.report.devices + '-devices.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
render();
