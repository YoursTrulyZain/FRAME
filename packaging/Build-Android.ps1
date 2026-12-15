param(
    [string]$Version='0.1.0',
    [int]$VersionCode=1
)
$ErrorActionPreference='Stop'
$repo=Split-Path $PSScriptRoot -Parent
$android=Join-Path $repo 'android'
$keys=Join-Path $env:LOCALAPPDATA 'FrameDesktop/AndroidSigning'
$store=Join-Path $keys 'frame.p12'
$secret=Join-Path $keys 'password.dpapi'
if(!$env:JAVA_HOME -or !$env:ANDROID_HOME){throw 'Set JAVA_HOME and ANDROID_HOME first.'}
New-Item -ItemType Directory -Force $keys | Out-Null
try {
    if(!(Test-Path $secret)){
        if(Test-Path $store){throw 'Restore the original keystore password before continuing.'}
        $random=[Security.Cryptography.RandomNumberGenerator]::GetBytes(36)
        ConvertTo-SecureString ([Convert]::ToBase64String($random)) -AsPlainText -Force |
            ConvertFrom-SecureString | Set-Content $secret
        $create=$true
    }
    $secure=Get-Content $secret | ConvertTo-SecureString
    $env:FRAME_SIGNING_PASSWORD=[Net.NetworkCredential]::new('frame',$secure).Password
    $env:FRAME_KEYSTORE=$store
    if($create){
        & "$env:JAVA_HOME/bin/keytool.exe" -genkeypair -keystore $store -alias frame -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=FRAME Android' -storetype PKCS12 -storepass:env FRAME_SIGNING_PASSWORD -keypass:env FRAME_SIGNING_PASSWORD
        if($LASTEXITCODE){throw 'Could not generate signing key.'}
    }
    if(!(Test-Path $store)){throw 'Restore the original FRAME signing key.'}
    $arguments=@('-p',$android,'assembleRelease',"-PframeVersion=$Version","-PframeVersionCode=$VersionCode")
    $launcher=Join-Path (Split-Path $env:JAVA_HOME -Parent) 'Tools/gradle/lib/gradle-launcher-9.3.1.jar'
    if(Test-Path $launcher){
        & "$env:JAVA_HOME/bin/java.exe" -cp $launcher org.gradle.launcher.GradleMain @arguments
    }else{ & gradle @arguments }
    if($LASTEXITCODE){throw 'Build failed.'}
    $apk=Join-Path $android 'build/outputs/apk/release/FrameAndroid-release.apk'
    & "$env:ANDROID_HOME/build-tools/36.0.0/apksigner.bat" verify --verbose $apk
    if($LASTEXITCODE){throw 'Signature verification failed.'}
    Copy-Item $apk "$android/build/FRAME-Android.apk" -Force
    Get-FileHash "$android/build/FRAME-Android.apk"
}finally{
    $env:FRAME_SIGNING_PASSWORD=$null
    $env:FRAME_KEYSTORE=$null
}
