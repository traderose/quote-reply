#!/bin/zsh
# Drives a Claude Code session inside a private tmux server for the quote-reply demo.
# Usage: demo-tmux.sh start | type "<text>" [enter] | key <tmux-key> | click <col> <row> | drag <col1> <row1> <col2> <row2> | show | stop
set -u
tmux_socket=quotedemo
session_name=demo
demo_dir="${0:A:h}/trail-app"

send_raw() {
	# Sends a string as raw bytes into the pane, as if the terminal produced it.
	local raw_bytes
	raw_bytes=$(printf '%s' "$1" | xxd -p | tr -d '\n' | sed 's/../& /g')
	tmux -L "$tmux_socket" send-keys -t "$session_name" -H ${=raw_bytes}
}

mouse_event() {
	# SGR mouse report: button code, column, row (1-based), M for press or motion, m for release.
	send_raw $'\e'"[<${1};${2};${3}${4}"
}

case "$1" in
	start)
		tmux -L "$tmux_socket" -f /dev/null new-session -d -s "$session_name" -x 118 -y 36 -c "$demo_dir"
		tmux -L "$tmux_socket" set -g status off
		tmux -L "$tmux_socket" set -g escape-time 0
		"$0" launch
		;;
	launch)
		tmux -L "$tmux_socket" send-keys -t "$session_name" -l "unset CLAUDECODE CLAUDE_CODE_SSE_PORT CLAUDE_CODE_ENTRYPOINT CLAUDE_CODE_MESSAGING_SOCKET CLAUDE_CODE_MESSAGING_TOKEN CLAUDE_CODE_EXECPATH CLAUDE_CODE_SESSION_ID CLAUDE_CODE_CHILD_SESSION CLAUDE_CODE_SESSION_ATTENDED CLAUDE_PID CLAUDE_CODE_CHILD_NOTES_DIR TMUX; export CLAUDE_EFFORT=low; PROMPT='\$ '; clear; claude --allowedTools 'Bash(ls:*)'"
		tmux -L "$tmux_socket" send-keys -t "$session_name" Enter
		;;
	type)
		local_text="$2"
		for character_index in $(seq 1 ${#local_text}); do
			tmux -L "$tmux_socket" send-keys -t "$session_name" -l "${local_text[$character_index]}"
			sleep 0.05
		done
		if [[ "${3:-}" == "enter" ]]; then
			sleep 0.4
			tmux -L "$tmux_socket" send-keys -t "$session_name" Enter
		fi
		;;
	key)
		tmux -L "$tmux_socket" send-keys -t "$session_name" "$2"
		;;
	click)
		mouse_event 0 "$2" "$3" M
		sleep 0.08
		mouse_event 0 "$2" "$3" m
		;;
	drag)
		start_column=$2; start_row=$3; end_column=$4; end_row=$5
		mouse_event 0 "$start_column" "$start_row" M
		current_row=$start_row
		while (( current_row <= end_row )); do
			current_column=$start_column
			(( current_row > start_row )) && current_column=1
			last_column=$end_column
			(( current_row < end_row )) && last_column=40
			while (( current_column <= last_column )); do
				mouse_event 32 "$current_column" "$current_row" M
				sleep 0.015
				(( current_column += 2 ))
			done
			(( current_row += 1 ))
		done
		mouse_event 32 "$end_column" "$end_row" M
		mouse_event 0 "$end_column" "$end_row" m
		;;
	show)
		tmux -L "$tmux_socket" capture-pane -p -t "$session_name"
		;;
	stop)
		tmux -L "$tmux_socket" kill-server
		;;
esac
