#!/usr/bin/env bash
# sql/sellers.sql on a throwaway Postgres, with checks as the real roles. bash test/sellers.sql.sh   (never the live database)
set -u
HERE=$(cd "$(dirname "$0")" && pwd); BIN=${PGBIN:-/usr/lib/postgresql/16/bin}; D=$(mktemp -d /tmp/sellers-pg.XXXXXX)
cp "$HERE/sellers.stub.sql" "$HERE/../sql/sellers.sql" "$D/"
if [ "$(id -u)" = 0 ]; then chown -R postgres "$D"; AS="runuser -u postgres --"; else AS=""; fi
cleanup() { $AS "$BIN/pg_ctl" -D "$D/data" -m immediate stop >/dev/null 2>&1; rm -rf "$D"; }; trap cleanup EXIT
cd "$D"
$AS "$BIN/initdb" -D "$D/data" -U postgres >/dev/null || exit 2
$AS "$BIN/pg_ctl" -D "$D/data" -o "-c listen_addresses='' -k $D" -l "$D/log" -w start >/dev/null || { cat "$D/log"; exit 2; }
PSQL="$AS $BIN/psql -h $D -U postgres -d postgres -X -q -v ON_ERROR_STOP=1"
$PSQL -f "$D/sellers.stub.sql" >/dev/null || exit 2
$PSQL -f "$D/sellers.sql" >/dev/null || { echo 'FAIL migration'; exit 1; }
$PSQL -f "$D/sellers.sql" >/dev/null || { echo 'FAIL migration, second run'; exit 1; }

PASS=0; FAIL=0
U() { printf '00000000-0000-0000-0000-%012d' "$1"; }
ADMIN=$(U 1) ANN=$(U 2) BOB=$(U 3) KID=$(U 4) TESTER=$(U 5) NOB=$(U 6) BUYER=$(U 7)
# q WHO SQL: WHO = a user id, anon, or su. Prints the answer, or ERR:<message>.
q() { local pre=""; case $1 in su) ;; anon) pre="set role anon;";; *) pre="set role authenticated; set request.jwt.claim.sub='$1';";; esac
  local out; if out=$(printf '%s\n%s\n' "$pre" "$2" | $PSQL -At 2>&1); then printf '%s' "$out"; else printf 'ERR:%s' "$(printf '%s' "$out" | grep -m1 ERROR)"; fi; }
ok() { PASS=$((PASS+1)); echo "pass  $1"; }; bad() { FAIL=$((FAIL+1)); echo "FAIL  $1  -> $2"; }
is() { if [ "$2" = "$3" ]; then ok "$1"; else bad "$1" "got [$2] want [$3]"; fi; }
has() { case "$2" in *"$3"*) ok "$1";; *) bad "$1" "got [$2] want *$3*";; esac; }
hasnt() { case "$2" in *"$3"*) bad "$1" "has $3: $2";; *) ok "$1";; esac; }
reason() { has "$1" "$2" "\"reason\": \"$3\""; }
yes_() { is "$1" "$2" '{"ok": true}'; }

for x in "$ADMIN admin true 1990-01-01 false" "$ANN ann false 1990-01-01 false" "$BOB bob false 1990-01-01 false" "$KID kid false $(($(date +%Y)-15))-01-01 false" "$TESTER tess false 1990-01-01 true" "$NOB nob false null false" "$BUYER buyer false 1990-01-01 false"; do
  set -- $x; born="'$4'"; [ "$4" = null ] && born=null
  q su "insert into auth.users values('$1','$2@x.test'); insert into public.profiles values('$1','$2','Name $2',$3,false); insert into private.accounts values('$1',$born,$5);" >/dev/null
done
day() { q su "select private.seller_today()+($1)"; }
FUT=$(day 200); PAST=$(day -1); SOON=$(day 10); INSP=$(day -30)
save() { q "$1" "select public.seller_save('$2'::jsonb)"; }
upload() { q "$1" "insert into storage.objects(bucket_id,name) values('papers','$2') returning 'up'"; }
paper() { q "$1" "select public.seller_paper('$2','$3')"; }
send() { q "$1" "select public.seller_send()"; }
spot() { q "$1" "select public.seller_spot(${5:-40.0400},${6:--75.0400},'${4:-Frankford Ave}',now()+interval '$2',now()+interval '$3')"; }
own() { q "$ADMIN" "select public.owner_seller('$1','$2',$3,$4)"; }
ALL='{"name":true,"date":true,"fits":true,"city":true,"insured":true}'
FULL="{\"name\":\"Ann Tacos\",\"kind\":\"truck\",\"food\":\"Mexican\",\"legal_name\":\"Ann Secretlegal\",\"license_no\":\"LIC-SECRET-1\",\"license_until\":\"$FUT\",\"insured_until\":\"$FUT\",\"inspected_on\":\"$INSP\",\"phone\":\"215-555-9999\",\"area\":\"Mayfair\"}"
papers3() { for k in license inspection insurance; do upload "$1" "$1/$k-a.pdf" >/dev/null; paper "$1" $k "$1/$k-a.pdf" >/dev/null; done; }

echo '# the switch and who may'
has "flag starts off, in app_flags" "$(q anon 'select public.app_flags()')" '"sellers": false'
reason "switch off: member cannot save" "$(save $ANN '{"name":"x"}')" off
yes_ "switch off: admin can save" "$(save $ADMIN '{"name":"Owner Cart"}')"
has "member cannot flip the switch" "$(q $ANN "select public.owner_flag('sellers',true)")" 'owner only'
q $ADMIN "select public.owner_flag('sellers',true)" >/dev/null
has "admin turns it on" "$(q anon 'select public.app_flags()')" '"sellers": true'
for f in "seller_mine()" "seller_save('{}')" "seller_paper('license','x')" "seller_send()" "seller_spot(40,-75,null,now(),now())" "seller_spot_end()" "owner_sellers()" "owner_seller(gen_random_uuid(),'approve')"; do
  has "guest cannot call ${f%%(*}" "$(q anon "select public.$f")" 'permission denied'; done
is "guest may call sellers_checked" "$(q anon 'select public.sellers_checked()')" '[]'
reason "signed in without a profile" "$(save $(U 99) '{"name":"x"}')" signin
reason "minor" "$(save $KID '{"name":"x"}')" adult
reason "no birthday" "$(save $NOB '{"name":"x"}')" birthday
reason "test account" "$(save $TESTER '{"name":"x"}')" off
for t in sellers seller_papers seller_spots seller_places; do has "no direct read of private.$t" "$(q $ANN "select * from private.$t")" 'permission denied'; done
has "member cannot call private.seller_trash" "$(q $ANN 'select * from private.seller_trash()')" 'permission denied'

echo '# saving'
is "no upload before anything is saved" "$(upload $ANN $ANN/license-a.pdf | cut -c1-4)" 'ERR:'
yes_ "save a draft, state and place_id ignored" "$(save $ANN '{"name":"Ann Tacos","state":"approved","place_id":"00000000-0000-0000-0000-000000000001","note":"x","checked_on":"2026-01-01","user_id":"00000000-0000-0000-0000-000000000003"}')"
is "still a draft with no place, note or check" "$(q su "select concat_ws(',',state,coalesce(place_id::text,'-'),coalesce(note,'-'),coalesce(checked_on::text,'-')) from private.sellers where user_id='$ANN'")" 'draft,-,-,-'
long() { printf "%${1}s" '' | tr ' ' a; }
for f in name:81 food:61 legal_name:101 license_no:41 phone:41 instagram:31 kitchen_name:101 kitchen_phone:41 allergens:401 area:61; do
  reason "too long: ${f%:*}" "$(save $ANN "{\"${f%:*}\":\"$(long ${f#*:})\"}")" bad; done
has "bad field is named" "$(save $ANN '{"license_until":"2027-02-30"}')" '"field": "license_until"'
reason "a phone number as a name" "$(save $ANN '{"name":"Call 215-555-1234"}')" bad
reason "a link as food" "$(save $ANN '{"food":"www.spam.com"}')" bad
reason "unknown kind" "$(save $ANN '{"kind":"home"}')" bad
reason "inspection in the future" "$(save $ANN "{\"inspected_on\":\"$FUT\"}")" bad
reason "not an object" "$(save $ANN '[1]')" bad
has "send with nothing lists what is missing" "$(send $ANN)" '"license_no"'

echo '# papers'
yes_ "rest of the fields" "$(save $ANN "$FULL")"
has "missing papers" "$(send $ANN)" '"missing": ["license", "inspection", "insurance"]'
is "upload own folder" "$(upload $ANN $ANN/license-a.pdf)" up
has "upload into another's folder" "$(upload $ANN $BOB/license-a.pdf)" 'row-level security'
has "upload a deeper path" "$(upload $ANN $ANN/x/license-a.pdf)" 'row-level security'
has "upload a wrong type of name" "$(upload $ANN $ANN/license-a.exe)" 'row-level security'
has "guest upload" "$(q anon "insert into storage.objects(bucket_id,name) values('papers','$ANN/z.pdf')")" 'row-level security'
reason "paper path in someone else's folder" "$(paper $ANN license $BOB/license-a.pdf)" bad
reason "paper path climbing out" "$(paper $ANN license "$ANN/../$BOB/license-a.pdf")" bad
reason "paper that was never uploaded" "$(paper $ANN license $ANN/license-none.pdf)" bad
reason "paper of the wrong kind in the name" "$(paper $ANN insurance $ANN/license-a.pdf)" bad
reason "unknown paper kind" "$(paper $ANN passport $ANN/license-a.pdf)" bad
papers3 $ANN
is "three papers kept" "$(q su 'select count(*) from private.seller_papers')" 3
upload $ANN $ANN/license-b.pdf >/dev/null; paper $ANN license $ANN/license-b.pdf >/dev/null
is "newer paper replaces the older" "$(q su "select count(*)||' '||max(path) filter (where kind='license') from private.seller_papers")" "3 $ANN/license-b.pdf"
is "stranger sees no papers" "$(q $BOB "select count(*) from storage.objects where bucket_id='papers'")" 0
is "guest sees no papers" "$(q anon "select count(*) from storage.objects where bucket_id='papers'")" 0
is "seller sees own papers" "$(q $ANN "select count(*) from storage.objects where bucket_id='papers'")" 4
is "owner sees them" "$(q $ADMIN "select count(*) from storage.objects where bucket_id='papers'")" 4
q $BOB "delete from storage.objects where bucket_id='papers'" >/dev/null; q $ANN "delete from storage.objects where bucket_id='papers'" >/dev/null
is "stranger and seller cannot delete" "$(q su "select count(*) from storage.objects where bucket_id='papers'")" 4
q $ANN "update storage.objects set name='$BOB/stolen.pdf' where bucket_id='papers'" >/dev/null
is "no moving or overwriting" "$(q su "select count(*) from storage.objects where name like '$ANN/%'")" 4
has "papers opens nothing in another bucket" "$(q $ANN "insert into storage.objects(bucket_id,name) values('shops','$ANN/a.pdf')")" 'row-level security'
for i in $(seq 1 16); do upload $ANN $ANN/extra-$i.pdf >/dev/null; done
is "20 files" "$(q su "select count(*) from storage.objects where name like '$ANN/%'")" 20
has "the 21st is refused" "$(upload $ANN $ANN/extra-21.pdf)" 'row-level security'

echo '# sending and approving'
yes_ "send" "$(send $ANN)"
reason "send twice" "$(send $ANN)" locked
reason "save while sent" "$(save $ANN '{"phone":"1"}')" locked
reason "new paper while sent" "$(paper $ANN license $ANN/license-a.pdf)" locked
has "no upload while sent" "$(upload $ANN $ANN/license-c.pdf)" 'row-level security'
ID=$(q su "select id from private.sellers where user_id='$ANN'")
has "seller cannot approve herself" "$(q $ANN "select public.owner_seller('$ID','approve',null,'$ALL')")" 'owner only'
has "stranger cannot list sellers" "$(q $BOB 'select public.owner_sellers()')" 'owner only'
has "owner list has username and legal name" "$(q $ADMIN 'select public.owner_sellers()')" '"username": "ann"'
hasnt "owner list leaves drafts out" "$(q $ADMIN 'select public.owner_sellers()')" 'Owner Cart'
reason "approve without checks" "$(own $ID approve null null)" checks
reason "approve with one check missing" "$(own $ID approve null "'{\"name\":true,\"date\":true,\"fits\":true,\"city\":true}'")" checks
reason "a check as text is not true" "$(own $ID approve null "'{\"name\":true,\"date\":true,\"fits\":true,\"city\":true,\"insured\":\"yes\"}'")" checks
reason "fix needs a note" "$(own $ID fix "'no'" null)" note
reason "resume a sent one" "$(own $ID resume null null)" state
reason "unknown action" "$(own $ID delete null null)" bad
reason "unknown seller" "$(own $(U 50) approve null null)" gone
yes_ "approve" "$(own $ID approve null "'$ALL'")"
reason "approve twice" "$(own $ID approve null "'$ALL'")" state
PL=$(q su "select place_id from private.sellers where id='$ID'")
is "the place" "$(q su "select concat_ws(',',name,cuisine,kind,coalesce(osm_id,'-'),coalesce(created_by::text,'-'),lat,lng,(gone_at is null)) from public.places where id='$PL'")" 'Ann Tacos,Mexican,food,-,-,40.0362,-75.0465,t'
is "owner in place_team, page live" "$(q su "select role||' '||(select live from public.shop_pages where place_id='$PL') from public.place_team where place_id='$PL' and user_id='$ANN'")" 'owner true'
has "listed with no spot" "$(q anon 'select public.sellers_checked()')" '"spot": null'
PUB=$(q anon 'select public.sellers_checked()'); for w in Secretlegal LIC-SECRET 555-9999 papers legal_name Mayfair; do hasnt "public answer has no $w" "$PUB" "$w"; done
has "no check-in with no spot" "$(q su "insert into public.checkins(user_id,place_id) values('$BUYER','$PL')")" 'Not out right now.'
is "no trip with no spot" "$(q su "insert into public.trips(user_id,place_id) values('$BUYER','$PL') returning 1; select count(*) from public.trips")" 0

echo '# spots'
reason "stranger has no spot to set" "$(spot $BOB '0' '2 hours')" state
reason "out of bounds" "$(spot $ANN '0' '2 hours' St 41.0)" place
reason "NaN" "$(spot $ANN '0' '2 hours' St "'NaN'")" place
reason "long street" "$(spot $ANN '0' '2 hours' $(long 121))" place
reason "street with a link" "$(spot $ANN '0' '2 hours' 'www.x.com')" place
reason "over 14 hours" "$(spot $ANN '0' '15 hours')" time
reason "already over" "$(spot $ANN '-3 hours' '-1 hour')" time
reason "ends before it starts" "$(spot $ANN '2 hours' '1 hour')" time
reason "15 days ahead" "$(spot $ANN '15 days' '15 days 2 hours')" time
reason "infinite start" "$(q $ANN "select public.seller_spot(40,-75,null,'-infinity',now()+interval '1 hour')")" time
yes_ "a future spot" "$(spot $ANN '2 days' '2 days 3 hours' 'Cottman Ave')"
has "announced to everybody" "$(q anon 'select public.sellers_checked()')" 'Cottman Ave'
has "no check-in before it starts" "$(q su "insert into public.checkins(user_id,place_id) values('$BUYER','$PL')")" 'Not out right now.'
yes_ "a live spot replaces it" "$(spot $ANN '-1 minute' '3 hours')"
is "still one row for the place" "$(q su 'select count(*) from private.seller_spots')" 1
is "the place moved" "$(q su "select lat||' '||lng||' '||street from public.places where id='$PL'")" '40.04 -75.04 Frankford Ave'
reason "a later spot while one is live" "$(spot $ANN '1 day' '1 day 2 hours' 'Elsewhere' 40.1)" time
is "and the place did not move" "$(q su "select lat from public.places where id='$PL'")" 40.04
has "mine shows the spot" "$(q $ANN 'select public.seller_mine()')" '"street": "Frankford Ave"'
is "check-in when live" "$(q su "insert into public.checkins(user_id,place_id) values('$BUYER','$PL') returning 'in'")" in
is "trip when live" "$(q su "insert into public.trips(user_id,place_id) values('$BUYER','$PL') returning 'go'")" go
yes_ "end it" "$(q $ANN 'select public.seller_spot_end()')"
q su 'delete from public.checkins; delete from public.trips' >/dev/null
has "no check-in after ending" "$(q su "insert into public.checkins(user_id,place_id) values('$BUYER','$PL')")" 'Not out right now.'
is "other places are untouched" "$(q su "insert into public.places(name,lat,lng) values('Real',40.04,-75.04); insert into public.checkins(user_id,place_id) select '$BUYER',id from public.places where name='Real' returning 'in'")" in

echo '# approved: what may change'
yes_ "phone, instagram, allergens" "$(save $ANN '{"phone":"215 555 0000","instagram":"@ann.tacos","allergens":"Dairy","name":"Ann Tacos","license_until":"'$FUT'"}')"
is "saved" "$(q su "select instagram||' '||allergens from private.sellers where id='$ID'")" 'ann.tacos Dairy'
reason "name is locked" "$(save $ANN '{"name":"Other"}')" locked
reason "dates are locked" "$(save $ANN '{"license_until":"2099-01-01"}')" locked
reason "phone cannot be emptied" "$(save $ANN '{"phone":""}')" bad
reason "send when approved" "$(send $ANN)" locked
reason "no paper change with nothing expiring" "$(paper $ANN license $ANN/license-a.pdf)" locked
q su "delete from storage.objects where name like '$ANN/extra-%'; update private.sellers set license_until='$SOON' where id='$ID'" >/dev/null
is "upload when expiring within 30 days" "$(upload $ANN $ANN/license-c.pdf)" up
yes_ "and keep it" "$(paper $ANN license $ANN/license-c.pdf)"
reason "a spot past the license date" "$(spot $ANN '12 days' '12 days 2 hours')" expired

echo '# expiry'
spot $ANN '-1 minute' '3 hours' >/dev/null
q su "update private.sellers set license_until='$PAST' where id='$ID'" >/dev/null
is "expired: out of sellers_checked at once" "$(q anon 'select public.sellers_checked()')" "[{\"off\": true, \"place_id\": \"$PL\"}]"
has "expired: no check-in, even with a spot" "$(q su "insert into public.checkins(user_id,place_id) values('$BUYER','$PL')")" 'Not out right now.'
reason "expired: no spot" "$(spot $ANN '0' '2 hours')" expired
q su 'select private.seller_sweep()' >/dev/null
is "sweep hides it and drops the spot" "$(q su "select (gone_at is not null)||' '||(select count(*) from private.seller_spots) from public.places where id='$PL'")" 'true 0'
is "sweep job is scheduled" "$(q su "select schedule||' '||command from cron.job where jobname='seller_sweep'")" '5 4,5 * * * select private.seller_sweep()'

echo '# fix, again, pause, resume'
q su "update private.sellers set license_until='$FUT' where id='$ID'" >/dev/null
yes_ "fix from approved" "$(own $ID fix "'Send the new license.'" null)"
is "hidden" "$(q su "select (gone_at is not null)||' '||(select live from public.shop_pages where place_id='$PL') from public.places where id='$PL'")" 'true false'
has "seller reads the note" "$(q $ANN 'select public.seller_mine()')" 'Send the new license.'
is "not listed" "$(q anon 'select public.sellers_checked()')" "[{\"off\": true, \"place_id\": \"$PL\"}]"
yes_ "save in fix" "$(save $ANN '{"name":"Ann Tacos 2"}')"
yes_ "send again" "$(send $ANN)"
yes_ "approve again" "$(own $ID approve null "'$ALL'")"
is "same place, renamed, shown" "$(q su "select (select count(*) from public.places where osm_id is null and name like 'Ann%')||' '||name||' '||(gone_at is null)||' '||(id='$PL') from public.places where id='$PL'")" '1 Ann Tacos 2 true true'
spot $ANN '-1 minute' '3 hours' >/dev/null
reason "pause needs a note" "$(own $ID pause null null)" note
yes_ "pause" "$(own $ID pause "'Complaint, checking.'" null)"
is "paused: hidden, no spot, not listed" "$(q su "select (gone_at is not null)||' '||(select count(*) from private.seller_spots)||' '||public.sellers_checked()::text from public.places where id='$PL'")" "true 0 [{\"off\": true, \"place_id\": \"$PL\"}]"
reason "paused: no spot" "$(spot $ANN '0' '2 hours')" state
reason "paused: locked" "$(save $ANN '{"phone":"2"}')" locked
q su "update private.sellers set insured_until='$PAST' where id='$ID'" >/dev/null
reason "resume with expired insurance" "$(own $ID resume null null)" expired
q su "update private.sellers set insured_until='$FUT' where id='$ID'" >/dev/null
yes_ "resume" "$(own $ID resume null null)"
has "listed again" "$(q anon 'select public.sellers_checked()')" "$PL"

echo '# rented kitchen, expired at send, five a day, refuse'
save $BOB "$(printf '%s' "$FULL" | sed "s/Ann Tacos/Bob Pies/;s/\"truck\"/\"kitchen\"/;s/\"license_until\":\"$FUT\"/\"license_until\":\"$PAST\"/")" >/dev/null
papers3 $BOB
has "kitchen needs name, phone, letter" "$(send $BOB)" '"missing": ["kitchen_name", "kitchen_phone", "kitchen"]'
save $BOB '{"kitchen_name":"K","kitchen_phone":"215 555 1111"}' >/dev/null; upload $BOB $BOB/kitchen-a.pdf >/dev/null; paper $BOB kitchen $BOB/kitchen-a.pdf >/dev/null
reason "expired license cannot be sent" "$(send $BOB)" expired
save $BOB "{\"license_until\":\"$FUT\"}" >/dev/null
BID=$(q su "select id from private.sellers where user_id='$BOB'")
for i in 1 2 3 4 5; do send $BOB >/dev/null; own $BID fix "'again please'" null >/dev/null; done
reason "sixth send in a day" "$(send $BOB)" slow
q su "update private.sellers set sends='{}' where id='$BID'" >/dev/null; send $BOB >/dev/null
reason "kitchen needs the kitchen check" "$(own $BID approve null "'$ALL'")" checks
q su "update private.sellers set license_until='$PAST' where id='$BID'" >/dev/null
reason "owner cannot approve an expired one" "$(own $BID approve null "'${ALL%\}},\"kitchen\":true}'")" expired
yes_ "refuse" "$(own $BID refuse "'Not a licensed kitchen.'" null)"
reason "refused is locked" "$(save $BOB '{"name":"y"}')" locked
is "refused papers are on the delete list" "$(q su "select count(*) from private.seller_trash() where why='refused'")" 4

echo '# renewing papers'
q su "update private.sellers set state='approved', license_until='$FUT', insured_until='$FUT' where id='$ID'; update private.seller_papers set at=now()-interval '90 days' where seller_id='$ID'; update public.places set gone_at=null where id='$PL'" >/dev/null
renew() { q "$ANN" "select public.seller_renew($1,$2)"; }
NEW=$(day 500)
reason "renew too early" "$(renew "'$NEW'" null)" locked
q su "update private.sellers set license_until='$SOON' where id='$ID'" >/dev/null
reason "renew without a new paper" "$(renew "'$NEW'" null)" missing
reason "renew with nothing" "$(renew null null)" missing
upload $ANN "$ANN/license-new.pdf" >/dev/null; yes_ "new paper goes up" "$(paper $ANN license "$ANN/license-new.pdf")"
reason "renew to an older date" "$(renew "'$PAST'" null)" date
reason "insurance date needs its own paper" "$(renew "'$NEW'" "'$NEW'")" missing
reason "owner: nothing to renew yet" "$(own $ID renew null null)" state
yes_ "renew asked" "$(renew "'$NEW'" null)"
is "date has not changed by itself" "$(q su "select license_until from private.sellers where id='$ID'")" "$SOON"
has "a stranger cannot renew it" "$(q $BUYER "select public.owner_seller('$ID','renew')")" 'owner only'
reason "no needs a note" "$(own $ID norenew null null)" note
yes_ "no, with a note" "$(own $ID norenew "'Blurry photo.'" null)"
is "old date stays, note is there" "$(q su "select license_until||' '||note||' '||(renew is null) from private.sellers where id='$ID'")" "$SOON Blurry photo. true"
q su "update private.sellers set license_until='$PAST' where id='$ID'; select private.seller_sweep()" >/dev/null
is "expired is hidden at night" "$(q su "select gone_at is not null from public.places where id='$PL'")" t
yes_ "renew after it ran out" "$(renew "'$NEW'" null)"
yes_ "owner says yes" "$(own $ID renew null null)"
is "new date, back on the map" "$(q su "select license_until||' '||(gone_at is null) from private.sellers s join public.places p on p.id=s.place_id where s.id='$ID'")" "$NEW true"
hasnt "guests see nothing of it" "$(q anon "select public.sellers_checked()")" renew
has "a guest cannot call renew" "$(q anon "select public.seller_renew(null,null)")" 'permission denied'

echo '# delete the account'
spot $ANN '-1 minute' '3 hours' >/dev/null
is "delete works" "$(q su "delete from auth.users where id='$ANN' returning 'gone'")" gone
is "seller, papers, spot gone" "$(q su "select (select count(*) from private.sellers where id='$ID')+(select count(*) from private.seller_papers where seller_id='$ID')+(select count(*) from private.seller_spots)")" 0
is "place hidden, no address" "$(q su "select (gone_at is not null)||' '||coalesce(street,'-')||' '||lat||' '||lng from public.places where id='$PL'")" 'true - 40.0362 -75.0465'
has "still no check-in there" "$(q su "insert into public.checkins(user_id,place_id) values('$BUYER','$PL')")" 'Not out right now.'
has "their files are on the delete list" "$(q su "select string_agg(distinct why,',') from private.seller_trash()")" 'no seller'

echo; echo "$PASS passed, $FAIL failed"; [ $FAIL = 0 ]
