# rebuild the named garments and make a preview sheet for each: ./preview.sh tee hoodie
cd "$(dirname "$0")"
for n in "$@"; do ../../.venv/Scripts/python make.py $n 2>&1 | grep -E "^[a-z]|stage 6|SILH|penetr|mesh|rror|line "; ./b.sh $n export render:w:${C:-5a6470}:plain:front,q,back,neck:600; ../../.venv/Scripts/python sheet.py $n w front,q,back,neck; cp ../renders/sheet.png ../renders/sheet_$n.png; done
