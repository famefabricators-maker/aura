// „Zakończ program” z paska zadań. Najpierw zwykłe zamknięcie okien (program sam pyta o zapisanie pracy); procesy kończymy
// dopiero, gdy od KEEP ms nie ma już żadnego okna, a program dalej siedzi w tle (jak Steam czy Discord przy zegarze).
// Dopóki jakieś okno zostaje (np. pytanie „Zapisać?”), nic nie jest zabijane.
const { execFile } = require('child_process');
const KEEP = 4000, LIMIT = 60000;
const SYSTEM = new Set(['explorer.exe', 'applicationframehost.exe', 'systemsettings.exe', 'shellexperiencehost.exe', 'searchhost.exe', 'startmenuexperiencehost.exe', 'textinputhost.exe', 'dwm.exe', 'csrss.exe', 'winlogon.exe', 'svchost.exe', 'lsass.exe', 'services.exe', 'sihost.exe', 'taskmgr.exe', 'lockapp.exe']);
const OWN = require('path').basename(process.execPath).toLowerCase(); // sama Aura
// nie: części Windows, sterowniki działające jako usługi (NVIDIA) i Aura
const canQuit = (name, exe) => { const n = String(name || '').toLowerCase(); return /^[^\\/:*?"<>|]+\.exe$/.test(n) && n !== OWN && !SYSTEM.has(n) && !/^nv.*container\.exe$/.test(n) && !/^[a-z]:[\\/]windows[\\/]/i.test(exe || ''); };
// kończy procesy tego programu; gdy któryś ma jednak okno (np. na innym pulpicie), tylko prosi je o zamknięcie
const SCRIPT = `$n=$env:AURA_NAME; $p=$env:AURA_PATH; $l=@(Get-Process | Where-Object { $_.Id -ne [int]$env:AURA_PID -and ($_.ProcessName + '.exe') -eq $n -and (-not $p -or -not $_.Path -or $_.Path -eq $p) })
$w=@($l | Where-Object { $_.MainWindowHandle -ne 0 }); if ($w.Count) { $w | ForEach-Object { [void]$_.CloseMainWindow() }; 'okno' } elseif ($l.Count) { $l | Stop-Process -Force -ErrorAction SilentlyContinue; 'koniec' } else { 'brak' }`;
const stopRest = (name, exe) => new Promise(res => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', SCRIPT],
  { windowsHide: true, timeout: 10000, env: { ...process.env, AURA_NAME: name, AURA_PATH: exe || '', AURA_PID: String(process.pid) } }, (e, out) => res(e ? 'błąd' : String(out).trim())));
// o: name (steam.exe), exe (pełna ścieżka albo ''), windows() → uchwyty okien programu teraz, close(h), stop?, step? (testy)
async function quitApp(o) {
  if (!canQuit(o.name, o.exe)) return 'odmowa';
  if (/^steam\.exe$/i.test(o.name) && o.exe && !o.stop) return new Promise(r => execFile(o.exe, ['-shutdown'], { windowsHide: true }, () => r('steam'))); // Steam ma własne wyłączanie
  const step = o.step || 500, stop = o.stop || stopRest;
  for (const h of o.windows()) o.close(h);
  let free = 0;
  for (let t = 0; t < (o.limit || LIMIT); t += step) {
    await new Promise(r => setTimeout(r, step));
    free = o.windows().length ? 0 : free + step;
    if (free >= (o.keep || KEEP)) return stop(o.name, o.exe);
  }
  return 'okno';
}
module.exports = { quitApp, canQuit, stopRest };
