# FRAME for Android

The local prototype runs on Android 10 or newer with Android System WebView 119 or newer. Install the signed APK from `android/build/FRAME-Android.apk`. Android may ask for permission to install from your file manager. There is no account or shared desktop profile.

Use the category strip to switch catalogs. Swipe it sideways for more categories. Filters includes Playable only and More filters. Library contains Continue, Watchlist and History. More contains Appearance, Ad blocking, Updates, Streaming sites and Open media.

The standard player supports local files, direct links with backups, subtitle loading and timing. Swipe horizontally on standard direct video to seek, or vertically on the left for brightness and right for gain. The optional Media3 player uses the first HTTPS link and device-dependent audio effects. Web players control their own subtitle and seek support. The Android filter uses a bundled host list and popup controls. It cannot match all desktop extension behavior.

## Development

Use JDK 17, Android SDK 36 with build tools 36.0.0, and Gradle 9.3.1. From the repository root run `gradle -p android assembleDebug`. The debug application ID ends in .debug. Connect a disposable emulator and run `gradle -p android connectedDebugAndroidTest`. The tests use the debug app’s library.

The prepareWeb task combines Frame/ui, Frame/VolumeControl and the phone adapters at build time. Keep film-archive.bin compressed. The Android asset packager expands and renames files ending in .gz.

## Signed builds

On Windows with PowerShell 7, set JAVA_HOME and ANDROID_HOME and run `./packaging/Build-Android.ps1 -Version 0.1.0 -VersionCode 1`. It also supports the Gradle launcher in the installed Unity Android toolchain. Increment both numbers for upgrades. The first build creates the key under %LOCALAPPDATA%/FrameDesktop/AndroidSigning with a password protected by the current Windows account. Preserve that key and access to its password. Keep both out of source control.

The Android updater looks for FRAME-Android.apk on stable GitHub releases, verifies the checksum, package, version and signer, and asks Android to complete installation. The current public workflow ships only Windows. End-to-end Android updates require a subsequent signed release.
