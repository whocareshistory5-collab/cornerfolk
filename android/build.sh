#!/bin/sh
# Builds and signs Cornerfolk.apk.
#   android/build.sh VERSION index.html KEYSTORE PASSWORD_FILE OUTPUT.apk
# Raise VERSION for every new app, and always use the same keystore: Android refuses updates signed with another.
# Needs (Ubuntu): libandroid-23-java aapt apksigner zipalign dalvik-exchange openjdk-17-jdk-headless
set -e
cd "$(dirname "$0")/.."; HERE=$PWD/android; JAR=/usr/lib/android-sdk/platforms/android-23/android.jar; T=$(mktemp -d)
mkdir "$T/assets" "$T/gen" "$T/classes"; cp "$2" "$T/assets/index.html"
aapt package -f -m -J "$T/gen" -M "$HERE/AndroidManifest.xml" -S "$HERE/res" -A "$T/assets" -I $JAR --min-sdk-version 24 --target-sdk-version 34 --version-code "$1" --version-name "1.$1" -F "$T/app.apk"
javac -nowarn -source 8 -target 8 -Xlint:-options -bootclasspath $JAR -d "$T/classes" "$T"/gen/io/github/whocareshistory5/cornerfolk/R.java "$HERE"/src/io/github/whocareshistory5/cornerfolk/*.java
dalvik-exchange --dex --min-sdk-version=24 --output="$T/classes.dex" "$T/classes"
(cd "$T" && aapt add app.apk classes.dex >/dev/null)
zipalign -f 4 "$T/app.apk" "$T/aligned.apk"
apksigner sign --ks "$3" --ks-pass "file:$4" --out "$5" "$T/aligned.apk"
rm -r "$T"; [ ! -f "$5.idsig" ] || rm "$5.idsig"
