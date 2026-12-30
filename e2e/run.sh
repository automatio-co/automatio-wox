#!/usr/bin/env bash
# Opens the plugin in the real Wox on a virtual screen: run.sh <the Wox program>
set -eu
WOX=$1
ID=$(node -p "require('./plugin.json').Id"); VERSION=$(node -p "require('./plugin.json').Version")
HOME_DIR="$HOME/.wox/wox-user/plugins/$ID@$VERSION"
mkdir -p "$HOME_DIR" pictures
unzip -q -o automatio.wox -d "$HOME_DIR"
python3 e2e/stand_in.py > api.log & API=$!
AUTOMATIO_API_URL=http://127.0.0.1:8765 "$WOX" > wox.log 2>&1 & APP=$!
trap 'kill $API $APP 2>/dev/null || true' EXIT
shot() { import -window root "pictures/$1.png"; }
sleep 45; shot 0-start
"$WOX" 'wox://query?q=aut%20' || true; sleep 8; shot 1-key
xdotool mousemove 448 275 click 1; sleep 1; xdotool type --delay 40 'test-key'; sleep 1; xdotool key ctrl+Return; sleep 6; shot 2-key-saved
"$WOX" 'wox://query?q=aut%20' || true; sleep 8; shot 3-tasks
"$WOX" 'wox://query?q=aut%20compare%20the%20weight%20of%20three%20bikes' || true; sleep 5; shot 4-typed
xdotool key Return; sleep 7; shot 5-started
"$WOX" 'wox://query?q=aut%20example.com' || true; sleep 5; shot 6-page
cat api.log
grep -q 'GET /api/v1/agent/job-1' api.log
grep -q '"goal": "compare the weight of three bikes"' api.log
echo ALL STEPS PASSED
