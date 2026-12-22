/* Podgląd monitora na telefonie: niewidoczne okno zamienia obraz ekranu na klatki JPEG. Istnieje tylko, gdy zatwierdzony
   telefon ogląda. Klatka powstaje dopiero, gdy telefon odebrał poprzednie (want), więc słabsze Wi-Fi = mniej klatek, a nie opóźnienie. */
const W = window.wyspa, cv = document.createElement('canvas'), cx = cv.getContext('2d', { alpha: false }), v = document.createElement('video');
let want = 0, fresh = false, busy = false, reg = [0, 0, 1, 1]; // reg: oglądany kawałek ekranu (x, y, szerokość, wysokość jako ułamki)
v.muted = true; document.body.append(v);
async function pump() {
  if (busy || !fresh || want < 1 || !v.videoWidth) return;
  busy = true; fresh = false; want--;
  // powiększony obraz = wysyłamy sam ten kawałek: ostro, a lżej niż cały ekran
  const r = reg, sw = r[2] * v.videoWidth, sh = r[3] * v.videoHeight, k = Math.min(1, Math.sqrt(1.15e6 / (sw * sh)));
  const w = Math.max(16, Math.round(sw * k)), h = Math.max(16, Math.round(sh * k));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cx.imageSmoothingQuality = 'high'; }
  cx.drawImage(v, r[0] * v.videoWidth, r[1] * v.videoHeight, sw, sh, 0, 0, w, h);
  const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.66));
  if (b) { // 8 bajtów nagłówka: który kawałek ekranu to jest
    const out = new Uint8Array(8 + b.size), d = new DataView(out.buffer); r.forEach((n, i) => d.setUint16(i * 2, Math.round(n * 65535)));
    out.set(new Uint8Array(await b.arrayBuffer()), 8); W.send('view-frame', out);
  }
  busy = false; pump();
}
W.on('view', m => { if (m.want != null) want = m.want; if (m.reg && m.reg.join() !== reg.join()) { reg = m.reg; fresh = true; } if (m.force) fresh = true; pump(); });
(async () => {
  try {
    const s = await navigator.mediaDevices.getDisplayMedia({ video: { width: { max: 2560 }, resizeMode: 'crop-and-scale', frameRate: { ideal: 24, max: 24 } }, audio: false });
    s.getVideoTracks()[0].addEventListener('ended', () => W.send('view-failed', 'ended'));
    v.srcObject = s; await v.play();
    const f = () => { fresh = true; pump(); v.requestVideoFrameCallback(f); }; v.requestVideoFrameCallback(f);
    fresh = true; W.send('view-ready');
  } catch (e) { W.send('view-failed', e.name); }
})();
