# Varianten för bygget i WSL (kopierat från mobilfabriken/ios-linux, 2026-12-13). Puttering Pines har bara en variant.
#   . ios-linux/variant.sh [pines]     sätter VARIANT APPNAMN BUNDLE APPID NAMN SCHEMA
# APPNAMN = SwiftPM-produkten (körbara filen, modulen, ~/xt/<APPNAMN>, ~/xt/ut/<APPNAMN>.ipa).
# APPID = appens Apple ID i App Store Connect.
VARIANT=${1:-pines}
case "$VARIANT" in
  pines) APPNAMN=PutteringPines; BUNDLE=io.eightbitcat.putteringpines; APPID=6846880556; NAMN="Puttering Pines"; SCHEMA=putteringpines ;;
  *) echo "okänd variant «$VARIANT» (pines)" >&2; return 1 2>/dev/null || exit 1 ;;
esac
export VARIANT APPNAMN BUNDLE APPID NAMN SCHEMA
