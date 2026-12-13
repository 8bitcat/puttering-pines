#!/usr/bin/env bash
# Pushar till 8bitcat/puttering-pines med 8bitcat-kontots gh-token, utan att byta aktivt gh-konto (andra sessioner
# använder carlpalsson). Token skrivs aldrig ut.   bash tools/push.sh [git push-argument]
cd "$(dirname "$0")/.."
T=$(gh auth token -u 8bitcat) || exit 1
git -c credential.helper= -c "credential.helper=!f() { echo username=x-access-token; echo password=$T; }; f" push -q "${@:-origin}" "${@:+}" 
