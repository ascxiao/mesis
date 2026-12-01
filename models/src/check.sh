#!/bin/bash
cd "$(dirname "$0")/../.."; .venv/Scripts/python -m http.server 8778 --bind 127.0.0.1 >/dev/null 2>&1 & P=$!; sleep 2
E="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"; R="$(cygpath -m "$PWD")/models/renders"
shot(){ "$E" --headless=new --use-angle=d3d11 --user-data-dir="$(cygpath -m "$TEMP")/edgeshot" --hide-scrollbars --disk-cache-size=1 --window-size=900,1000 --virtual-time-budget=20000 --screenshot="$R/v_$1.png" "http://127.0.0.1:8778/models/viewer.html?v=$RANDOM&$2" >/dev/null 2>&1; }
shot 0 "g=tee&c=ffffff&demo=1&a=0"; shot 1 "g=tee_oversized&c=d9c7a8&demo=1&a=20"; shot 2 "g=longsleeve&c=1c2b4a&demo=1&a=-15"; shot 3 "g=crewneck&c=7c1f2b&demo=1&a=12"
shot 4 "g=hoodie&c=23402f&demo=1&a=-22"; shot 5 "g=tank&c=f2f0ea&demo=1&a=10"; shot 6 "g=cap&c=20242c&demo=1&a=25"; shot 7 "g=tee&c=23262b&a=180"; kill $P
.venv/Scripts/python -c "
from PIL import Image
o=Image.new('RGB',(1920,1066))
for i in range(8): o.paste(Image.open(f'models/renders/v_{i}.png').convert('RGB').resize((480,533)),((i%4)*480,(i//4)*533))
o.save('models/renders/viewer_check.png')"; rm -f models/renders/v_*.png
