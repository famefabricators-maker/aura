#!/bin/bash
# Tryb telewizora na prawdziwym macOS: Aura z kodu, przykładowy utwór, zrzuty całego ekranu (czy zakrywa pasek menu i Dock).
mkdir -p "$OUT"; sw_vers
lim() { perl -e 'alarm shift; exec @ARGV' "$@"; } # macOS nie ma "timeout"
lim 10 osascript -e 'tell application "Finder" to activate' -e 'tell application "Finder" to make new Finder window' || true
SONG='["Światła miasta gasną w tyle","Zostaje tylko szyn cichy śpiew","Tak, tak","Jeszcze jedna stacja, jeszcze chwila","I nad torami wstaje dzień","Niebo robi się różowe","A my jedziemy dalej w głąb nocy","Hej","Nikt nie pyta, dokąd","Zegar stoi, czas ucieka","Żółte okna, źdźbła i mgła"]'
run() { # nazwa, notch
  local n=$1 port=$2; local tv="lim 12 node .github/mac-cdp.js $port stage/index.html" isl="lim 12 node .github/mac-cdp.js $port island/index.html"
  echo "=== $n"; env $3 npx electron . --remote-debugging-port=$port > "$OUT/$n-wyjscie.txt" 2>&1 & 
  sleep 12; lim 8 screencapture -x "$OUT/$n-0-przed.png"
  $isl "window.wyspa.invoke('settings-set', { lyrics: true, stageLyrics: true }).then(() => 1)"; sleep 1
  $isl "(window.wyspa.send('stage-toggle'), 1)"; sleep 0.6; lim 8 screencapture -x "$OUT/$n-1-start.png"; sleep 2.5
  $tv "(setMedia({has:true,title:'Nocny pociąg',artist:'Zespół Przykładowy',pos:0,end:200,playing:true,upd:Date.now()}), setLyrics($SONG.map((text,i)=>({t:0.5+i*2.4,text}))), 1)"
  for i in 2 3 4 5 6 7; do sleep 1.6; lim 8 screencapture -x "$OUT/$n-$i-napisy.png"; done
  $tv "(async()=>{let c=0,t=Date.now();await new Promise(r=>{const f=()=>{c++;Date.now()-t<2000?requestAnimationFrame(f):r()};f()});return {klatki:Math.round(c/2),okno:[innerWidth,innerHeight],ekran:[screen.width,screen.height],gl:!!gl&&!gl.isContextLost(),kin:document.body.className,kroje:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family).join()}})()" | tee "$OUT/$n-stan.txt"
  $tv "(setPanels(true), 1)"; sleep 3; lim 8 screencapture -x "$OUT/$n-8-panele.png"
  $tv "({panele:document.body.className,r:JSON.stringify(document.querySelector('#panR').getBoundingClientRect())})" | tee -a "$OUT/$n-stan.txt"
  $isl "(window.wyspa.send('stage-toggle'), 1)"; sleep 2.5; lim 8 screencapture -x "$OUT/$n-9-po.png"
  curl -s -m 5 "http://127.0.0.1:$port/json" | grep '"url"' | tee -a "$OUT/$n-stan.txt"
  pkill -f "remote-debugging-port=$port" || true; sleep 3
}
# pierwszy start świeżo pobranego Electrona trwa na tych maszynach kilkanaście sekund
npx electron . --remote-debugging-port=9340 > /dev/null 2>&1 & sleep 22; pkill -f 'remote-debugging-port=9340'; sleep 3
run bez 9341 A=1
run notch 9342 WYSPA_FAKE_NOTCH=1
cat "$HOME/Library/Application Support/"*ura*/aura-bledy.log > "$OUT/bledy.txt" 2>/dev/null || echo brak > "$OUT/bledy.txt"; cat "$OUT/bledy.txt"
