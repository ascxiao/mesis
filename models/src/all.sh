#!/bin/bash
# rebuild every garment: simulate, finish, export GLB + preview renders
cd "$(dirname "$0")"
for n in tee tee_v tee_oversized tee_oversized_v longsleeve longsleeve_v crewneck hoodie tank polo windbreaker bomber varsity coach denim_jacket; do ../../.venv/Scripts/python make.py $n 2>&1 | grep -E "^[a-z]|stage 6|SILH|penetr|most|mesh|rror"; ./b.sh $n export render:w:d8d8d4:plain:front,q,back:700 ; ./b.sh $n render:g:ffffff:grid:front:700; done
../../.venv/Scripts/python cap.py; ./b.sh cap export render:w:d8d8d4:plain:front,q,qb:700; ./b.sh cap render:g:ffffff:grid:front:700
../../.venv/Scripts/python socks.py; ./b.sh socks export render:w:d8d8d4:plain:front,q,back:700
../../.venv/Scripts/python lanyard.py; for n in lanyard lanyard_double lanyard_detach; do ./b.sh $n export render:w:d8d8d4:plain:front,q:700; done
