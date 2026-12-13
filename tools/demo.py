"""Bygg en selvstendig, nettfrakoblet demo fra de to lokale prosjektene."""
from pathlib import Path
import json
import sys
import re

root = Path(__file__).resolve().parents[1]
video = Path(sys.argv[1]).read_text()
stats = (root / 'damer/index.html').read_text()
bridge = (root / 'videoimport.js').read_text()
assert 'rv-video/1' in video and 'rv-video/1' in bridge
# Ingen ekte klient eller konfigurasjon i demoen.
stats = re.sub(r'<script src="[^"]+"[^>]*></script>', '', stats)
stats = stats.replace('</head>', """<script>window.V2_CONFIG={alltidDemo:true,demoData:'full'};</script>
<script>""" + bridge + '</script></head>')
stats = stats.replace("if (q.has('video')) {", """if (demo) {
      db.t.squad_players.push({...db.t.squad_players[0], id:'30000000-0000-0000-0000-000000000011',
         legacy_id:'d-11',jersey:'11',name:'Spiller Elleve',person_id:null});""")
stats = re.sub(r'<link [^>]+>', '', stats)
assert 'autoLogin":' not in stats and 'supabase.min.js' not in stats
# Bruk den vanlige importdialogen slik at forhåndsvisning og kommandovei er de samme.
source = "a.download = name + \".json\";"
assert source in video
video = video.replace(source, source + """
  if(data.format==='rv-video/1'){parent.transfer(JSON.stringify(data));return;}""")
def literal(s):
    return json.dumps(s,ensure_ascii=False).replace('<',r'\u003c')

html = """<!doctype html><html lang="nb"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src blob:; img-src data: blob:; frame-src 'self' about:; connect-src 'none';">
<title>Randaberg · Video og statistikk</title>
<style>
body{margin:0;display:flex;flex-direction:column;height:100dvh;font:14px system-ui;background:#09152c;color:white}
nav{display:flex;align-items:center;padding:8px 14px;gap:8px;flex-wrap:wrap}
button{border:none;border-radius:6px;padding:9px 12px;font:inherit;cursor:pointer;color:white;background:#243654}
button[aria-pressed=true]{background:#f8c247;color:#081c33}
iframe{width:100%;flex:1;border:0;min-height:0;background:white}
[hidden]{display:none}
</style><nav><button id="v">Videoanalyse</button><button id="s">Kampstatistikk</button>
<span id="info" role="status">Lokal demo · Bruk drakt 1–11. Lagre arbeidet før du lukker.</span></nav>
<iframe id="a" title="Videoanalyse"></iframe><iframe id="b" title="Kampstatistikk" hidden></iframe>
<script>
const get=id=>document.getElementById(id), a=get('a'), b=get('b');
function tab(stats){
  a.hidden=stats;b.hidden=!stats;
  get('s').setAttribute('aria-pressed',stats);get('v').setAttribute('aria-pressed',!stats);
  const vid=(stats?a:b).contentDocument.querySelector('video');
  if(stats && a.contentDocument.getElementById('play')?.textContent.includes('Pause'))a.contentDocument.getElementById('play').click();
  else if(vid)vid.pause();
}
get('v').onclick=()=>tab(false);get('s').onclick=()=>tab(true);
async function transfer(json){
  const d=b.contentDocument;
  const wait=async selector=>{
    for(let i=0;i<50;i++){const el=d.querySelector(selector);if(el)return el;await new Promise(r=>setTimeout(r,80));}
    throw Error('Åpne demokampen i Kampstatistikk og prøv på nytt.');
  };
  tab(true);
  try{
    if(!d.querySelector('[data-a=videoimport]'))(await wait('[data-a=open]')).click();
    if(d.querySelector('dialog'))d.querySelector('dialog').close();
    await new Promise(r=>setTimeout(r,80));
    (await wait('[data-a=videoimport]')).click();
    const input=await wait('dialog input[type=file]');
    const transfer=new DataTransfer();
    transfer.items.add(new File([json],'video.json',{type:'application/json'}));
    input.files=transfer.files;input.dispatchEvent(new Event('change'));
    get('info').textContent='Lokal demo · Kontroller hendelsene. Ingen data sendes til klubben.';
  }catch(e){get('info').textContent=e.message;}
}
tab(false);
"""
html += 'a.srcdoc='+literal(video)+';b.srcdoc='+literal(stats)+';</script></html>'
Path(sys.argv[2]).write_text(html)
