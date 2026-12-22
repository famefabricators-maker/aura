/* Podgląd monitora na telefonie: niewidoczne okno zamienia obraz ekranu na klatki JPEG. Istnieje tylko, gdy zatwierdzony
   telefon ogląda. Klatka powstaje dopiero, gdy telefon odebrał poprzednie (want), więc słabsze Wi-Fi = mniej klatek, a nie opóźnienie. */
const W = window.wyspa, cv = document.createElement('canvas'), cx = cv.getContext('2d', { alpha: false }), v = document.createElement('video');
let want = 0, fresh = false, busy = false, width = 1440;
v.muted = true; document.body.append(v);
async function pump() {
  if (busy || !fresh || want < 1 || !v.videoWidth) return;
  busy = true; fresh = false; want--;
  const w = Math.min(width, v.videoWidth), h = Math.round(w * v.videoHeight / v.videoWidth);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cx.imageSmoothingQuality = 'high'; }
  cx.drawImage(v, 0, 0, w, h);
  const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', width > 1440 ? 0.6 : 0.66));
  if (b) W.send('view-frame', new Uint8Array(await b.arrayBuffer()));
  busy = false; pump();
}
W.on('view', m => { if (m.want != null) want = m.want; if (m.width && m.width !== width) { width = m.width; fresh = true; } if (m.force) fresh = true; pump(); });
(async () => {
  try {
    const s = await navigator.mediaDevices.getDisplayMedia({ video: { width: { max: 2560 }, resizeMode: 'crop-and-scale', frameRate: { ideal: 24, max: 24 } }, audio: false });
    s.getVideoTracks()[0].addEventListener('ended', () => W.send('view-failed', 'ended'));
    v.srcObject = s; await v.play();
    const f = () => { fresh = true; pump(); v.requestVideoFrameCallback(f); }; v.requestVideoFrameCallback(f);
    fresh = true; W.send('view-ready');
  } catch (e) { W.send('view-failed', e.name); }
})();
