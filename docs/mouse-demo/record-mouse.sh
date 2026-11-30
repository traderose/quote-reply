#!/bin/zsh
# Records the mouse demo: vhs attaches a terminal running tmux, this script drives Claude Code inside it.
set -u
zmodload zsh/datetime
cd "${0:A:h}"
driver=./demo-tmux.sh

find_row() {
	# Prints the 1-based screen row of the first line matching the pattern, after the given row.
	"$driver" show | awk -v pattern="$1" -v after="${2:-0}" 'NR > after && $0 ~ pattern { print NR; exit }'
}

wait_for_screen() {
	local pattern="$1" attempts=0
	until "$driver" show | grep -q -E "$pattern"; do
		sleep 0.5
		(( attempts += 1 ))
		(( attempts > 120 )) && { echo "timeout waiting for: $pattern"; return 1; }
	done
	return 0
}

"$driver" stop 2>/dev/null
vhs mouse.tape > vhs.log 2>&1 &
vhs_pid=$!

until tmux -L quotedemo has-session -t demo 2>/dev/null; do sleep 0.3; done
sleep 1
"$driver" launch
wait_for_screen 'auto mode on|shift\+tab' || exit 1
sleep 2
"$driver" type "Suggest three names for a small hiking app, one per line, nothing else." enter
wait_for_screen 'done [0-9]' || exit 1
sleep 1
"$driver" type "List the files here with ls." enter
wait_for_screen 'List the files here' || exit 1
until [[ $("$driver" show | grep -c -E 'done [0-9]') -ge 2 ]]; do sleep 0.5; done

# Hidden marker: vhs shows the screen 2 s after it sees "zz"; deleting it also clears the usage banner.
sleep 1
"$driver" type "zz"
until awk '/^Wait/ { seen_wait = 1; next } seen_wait { found = 1 } END { exit !found }' vhs.log; do sleep 0.1; done
"$driver" key BSpace
"$driver" key BSpace
"$driver" show | grep -q 'weekly limit' && echo 'banner still on screen'
until grep -q '^Show' vhs.log; do sleep 0.1; done
print "show $EPOCHREALTIME" > events.log
sleep 2.2

names_prompt_row=$(find_row 'Suggest three names')
names_reply_row=$(find_row '^  reply' "$names_prompt_row")
echo "names reply link row: $names_reply_row"
print "click $EPOCHREALTIME" >> events.log
"$driver" click 5 "$names_reply_row"
sleep 1.5
"$driver" type "Which one is easiest to say? One sentence." enter
until [[ $("$driver" show | grep -c -E 'done [0-9]') -ge 3 ]]; do sleep 0.5; done
sleep 1.5

first_file_row=$(find_row '(config|Config)\.ts')
last_file_row=$(find_row 'README\.md' "$first_file_row")
echo "file rows: $first_file_row to $last_file_row"
print "drag_start $EPOCHREALTIME" >> events.log
"$driver" drag 3 "$first_file_row" 13 "$last_file_row"
print "drag_end $EPOCHREALTIME" >> events.log
sleep 2
print "quote_typed $EPOCHREALTIME" >> events.log
"$driver" type "/quote" enter
sleep 1.5
"$driver" type "Add a LICENSE file next to these."
sleep 3
date +%s > visible-end.txt
wait $vhs_pid
"$driver" stop
echo "recorded"
