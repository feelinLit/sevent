#!/bin/zsh
# Rebuild web/public/models/*.glb from the Blender sources (repo/*.zip).
# Needs: Blender (brew install --cask blender), Node (npx @gltf-transform/cli).
set -e
HERE=${0:A:h}; REPO=${HERE:h:h}; WORK=$HERE/.work; OUT=$REPO/web/public/models
B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
mkdir -p $WORK/src/audi $WORK/src/gls $WORK/src/zoo $WORK/out $WORK/opt $OUT
unzip -o -q "$REPO/Audi A8 2010.zip" -d $WORK/src/audi
unzip -o -q "$REPO/Mercedes AMG GLS.zip" -d $WORK/src/gls
unzip -o -q "$REPO/Zootopia car.zip" -d $WORK/src/zoo

AUDI='{"length":5.14,"rotz":90,"mat":{"^Lakier$":"paint","Szyby|^Szklo$|Szklo mat|Szklo_tri":"glass","lusterka|Mirror":"chrome","Szklo red|^red$|dark_red|wnetrzeRED":"light_red","migacz|orange_red":"light_amber","^swiatlo|Swiatlownetrzebiale":"light_white","chrom|metal srebrny|^Kolo$|^disc|hamulec|Plastik Srebrny|podwozie2|filtr":"chrome","opony|guma":"tyre","Plastik|plastik\\.|tablica|metal czarny|^podwozie$|Lakier-0|blackmat|szklo czarne|kolo2|Tavlica|^Material$":"trim","tapicerka|skora|Drewno|Console|plastik szary":"interior"}}'
GLS='{"length":5.13,"rotz":0,"mat":{"^carosserie$":"paint","^carosserie\\.001$|wire_":"trim","^Mat":"chrome"},"obj":{"_tyre$":"tyre","_rim$":"chrome"}}'
ZOO='{"length":2.6,"rotz":0}'
# --disable-autoexec: never run Python embedded in downloaded .blend files
$B -b --factory-startup --disable-autoexec $WORK/src/audi/Audi.blend --python $HERE/export.py -- $WORK/out/audi.glb 0 Plane none "$AUDI" >/dev/null 2>&1 &
$B -b --factory-startup --disable-autoexec "$WORK/src/gls/Mercedes cycle armature 1.blend" --python $HERE/export.py -- $WORK/out/gls.glb 0 floor gls "$GLS" >/dev/null 2>&1 &
$B -b --factory-startup --disable-autoexec $WORK/src/zoo/unti1tled.blend --python $HERE/export.py -- $WORK/out/zoo.glb 1 "" none "$ZOO" >/dev/null 2>&1 &
wait
for m in audi:0.65:sedan gls:0.45:suv zoo:0.5:cart; do
  n=${m%%:*}; rest=${m#*:}; r=${rest%%:*}; dst=${rest#*:}
  npx -y @gltf-transform/cli@4 optimize $WORK/out/$n.glb $OUT/$dst.glb --compress meshopt --texture-compress webp --texture-size 1024 --palette false --join-named true --flatten true --simplify-ratio $r --simplify-error 0.0005 >/dev/null 2>&1
done
du -h $OUT/*.glb
