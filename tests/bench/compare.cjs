// Compare separately captured builds. Never treat different camera poses as a pixel match.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const [base, candidate] = process.argv.slice(2);
for (const name of [base, candidate]) assert(name && /^[\w-]+$/.test(name), 'Use two run names from artifacts/');
function read(name) {
  const load = (file) => JSON.parse(fs.readFileSync('artifacts/' + name + '/' + file + '.json'));
  return { manifest: load('manifest'), runs: load('summary'), edits: load('edits') };
}
const old = read(base),
  current = read(candidate);
const poses = Object.keys(old.manifest.scenes);
assert.deepEqual(poses, Object.keys(current.manifest.scenes));
const aligned = {};
for (const key of poses) {
  const a = old.manifest.scenes[key],
    b = current.manifest.scenes[key];
  for (const prop of ['code', 'viewport', 'buffer', 'fov', 'near', 'nightNow', 'sunset', 'ultra', 'dpr'])
    assert.deepEqual(a[prop], b[prop], key + ' changed ' + prop);
  aligned[key] =
    ['eye', 'target'].every((field) => a[field].every((n, i) => Math.abs(n - b[field][i]) < 1e-5)) &&
    Math.abs(a.elapsed - b.elapsed) < 1e-5;
}
const fmt = (n) => n.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}
const results = {};
for (const key of Object.keys(current.runs)) {
  const ref = old.runs[key],
    test = current.runs[key];
  assert(ref?.length && test.length);
  for (const run of [...ref, ...test]) {
    for (const field of ['code', 'viewport', 'buffer', 'fov', 'nightNow', 'sunset', 'ultra'])
      assert.deepEqual(run.initial[field], ref[0].initial[field], key + ' differs in ' + field);
  }
  const row = {};
  for (const [field, pct] of [
    ['frameMs', 'p50'],
    ['frameMs', 'p95'],
    ['frameMs', 'p99'],
    ['mainCalls', 'p50'],
    ['mainTriangles', 'p50'],
    ['mainGpuMs', 'p95'],
    ['mirrorGpuMs', 'p95'],
    ['bloomGpuMs', 'p95'],
    ['finishGpuMs', 'p95'],
  ]) {
    row[field + '_' + pct] = [ref, test].map((runs) => median(runs.map((r) => r.metrics[field]?.[pct])));
  }
  results[key] = row;
}
const full =
  old.manifest.duration === current.manifest.duration &&
  old.manifest.warm === current.manifest.warm &&
  old.manifest.runs === current.manifest.runs &&
  current.manifest.runs >= 3 &&
  ['chrome', 'cpu', 'host', 'display'].every((k) => old.manifest[k] === current.manifest[k]);
const folder = 'artifacts/' + candidate;
fs.writeFileSync(folder + '/comparison.json', JSON.stringify({ full, aligned, results }, null, 2));
const cell = (pair) => '<td>' + pair.map((n) => (n == null ? '—' : fmt(n))).join(' → ') + '</td>';
const rows = Object.entries(results)
  .map(([key, row]) => {
    const [before, after] = row.frameMs_p95;
    const warning = full && after > 1.1 * before;
    return '<tr><th>' + key + (warning ? ' ⚠' : '') + '</th>' + Object.values(row).map(cell).join('') + '</tr>';
  })
  .join('');
const info = [old, current].map(({ manifest: m }) => m.runs + ' × ' + m.duration / 1000 + ' giây').join(' / ');
const edits = [old, current].map(
  ({ edits: e }) =>
    '<td>' +
    e.cycles +
    '</td>' +
    ['buildMs', 'syncMs', 'editToSubmitMs'].map((k) => '<td>' + fmt(e.metrics[k].p95) + '</td>').join('') +
    '<td>' +
    e.checkpoints.at(-1)[1].geometries +
    '</td><td>' +
    e.checkpoints.at(-1)[1].textures +
    '</td>',
);
const html = `<!doctype html>
<html lang="vi"><head><link rel="icon" href="data:,"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Vịnh Mây · Kiểm tra mặt tiền</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;padding:28px 4vw 64px;max-width:1440px;color:#183851;background:#f7f5ef;font:16px/1.55 system-ui}
header,.legend{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
h1,h2{margin:12px 0;font-weight:650;letter-spacing:-.025em}h1{font-size:clamp(22px,3vw,36px)}h2{font-size:21px;margin-top:28px}
select{color:inherit;background:white;padding:10px 20px;border:1px solid #b7c7cb;font:inherit;border-radius:10px}
figure{margin:12px 0;aspect-ratio:16/9;position:relative;overflow:hidden;border-radius:12px;--cut:50%}
img{width:100%;position:absolute;inset:0}#old{clip-path:inset(0 calc(100% - var(--cut)) 0 0)}
figure:after{content:"";position:absolute;top:0;bottom:0;left:var(--cut);width:2px;background:white;box-shadow:0 0 6px #1b3848}
input{width:100%;accent-color:#247b84;cursor:ew-resize}p,small{color:#4b6271}section{overflow-x:auto}table{font-variant-numeric:tabular-nums;width:100%;border-collapse:collapse;white-space:nowrap;font-size:14px}
th,td{padding:9px 12px;text-align:right;border-bottom:1px solid #d8e0e0}th:first-child{text-align:left}thead{background:#e2ece9}
</style></head><body>
<header><h1>Vịnh Mây · Chi tiết kiến trúc</h1><select aria-label="Chọn góc so sánh" id="pose">${poses.map((k) => '<option>' + k + '</option>').join('')}</select></header>
<figure><img id="new" alt="Sau khi nâng cấp"><img id="old" alt="Trước khi nâng cấp"></figure>
<input aria-label="Kéo để so sánh" type="range" min="0" max="100" value="50">
<div class="legend"><strong>Trước</strong><span id="status"></span><strong>Sau</strong></div>
<h2>Thời gian và chi phí vẽ</h2>
<p>${info}. ${full ? 'Trung vị của các lượt đo. Dấu ⚠ đánh dấu p95 tăng trên 10%.' : 'Điều kiện đo khác nhau. Bảng chỉ để tham khảo.'} Mỗi ô hiển thị trước → sau. Thời gian tính bằng ms.</p>
<section><table><thead><tr><th>Cảnh</th><th>p50</th><th>p95</th><th>p99</th><th>Lượt vẽ chính</th><th>Tam giác chính</th><th>GPU chính p95</th><th>Gương</th><th>Bloom</th><th>Ghép ảnh</th></tr></thead><tbody>${rows}</tbody></table></section>
<p>A · Cửa sổ &nbsp; B · Dãy nhà &nbsp; C · Trên biển &nbsp; D · Toàn vịnh &nbsp; E · Hải âu &nbsp; F · Phố đông</p>
<h2>Thử xây, hoàn tác, làm lại, dỡ nhà và đổi lưới</h2>
<section><table><thead><tr><th>Bản</th><th>Số vòng</th><th>Dựng ô p95</th><th>Đồng bộ p95</th><th>Đến khi gửi lệnh vẽ p95</th><th>Hình học cuối</th><th>Texture cuối</th></tr></thead>
<tbody><tr><th>Trước</th>${edits[0]}</tr><tr><th>Sau</th>${edits[1]}</tr></tbody></table></section>
<p>Thời gian gửi lệnh vẽ chưa bao gồm lúc màn hình hiển thị điểm ảnh. Các lượt đổi lưới dựng lại toàn phố.</p>
<script>
const poses=${JSON.stringify(aligned)}, select=document.querySelector('select');
function pick(){
 const key=select.value;
 document.getElementById('old').src='../${base}/'+key+'.png';
 document.getElementById('new').src=key+'.png';
 document.getElementById('status').textContent=poses[key]?'Cùng góc máy · Kéo thanh trượt để so sánh':'Góc máy tự căn đã thay đổi';
}
select.value='A-v4-45';select.onchange=pick;pick();
document.querySelector('input').oninput=e=>document.querySelector('figure').style.setProperty('--cut',e.target.value+'%');
</script></body></html>`;
fs.writeFileSync(folder + '/report.html', html);
console.log('Report', folder + '/report.html', full ? 'matched runs' : 'different conditions');
console.table(Object.fromEntries(Object.entries(results).map(([k, v]) => [k, v.frameMs_p95])));
