#!/bin/bash
# One-time setup for Widevine VMP signing (Prism 0.54.0): installs castLabs EVS into ~/.prism-evs and signs you in to
# (or creates) your free castLabs account. After this, `npm run release:local` VMP-signs Prism so Netflix and other
# studio services accept it. Your password and the email code are typed by you here; Prism never stores them.
set -e
python3 -m venv "$HOME/.prism-evs"
"$HOME/.prism-evs/bin/pip" install --quiet --upgrade pip castlabs-evs
echo; read -r -p "Do you already have a castLabs EVS account? (y/N) " have
if [[ "$have" =~ ^[Yy] ]]; then "$HOME/.prism-evs/bin/python3" -m castlabs_evs.account reauth
else "$HOME/.prism-evs/bin/python3" -m castlabs_evs.account signup; fi
echo; echo "Done. You can close this window and tell Claude it's set up."
