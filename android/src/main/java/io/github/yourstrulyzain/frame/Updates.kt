package io.github.yourstrulyzain.frame

import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import androidx.core.content.FileProvider
import org.json.*
import java.io.File
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors

internal class Updates(private val activity:MainActivity,private val post:(JSONObject)->Unit) {
    private val pool=Executors.newSingleThreadExecutor()
    private val handler=Handler(Looper.getMainLooper())
    private val apk=File(activity.cacheDir,"releases/FRAME-Android.apk")
    private val repo="YoursTrulyZain/FRAME"
    private val file="FRAME-Android.apk"
    private val checkLater=Runnable {handle("check")}
    private var busy=false
    private var ready=false
    private var asset: JSONObject?=null
    private var latest=""
    private var notes=JSONArray()

    private fun report(state:String,message:String?=null,percent:Int=0) {
        val data=JSONObject().put("current",BuildConfig.VERSION_NAME).put("state",state)
            .put("latest",latest).put("changes",notes).put("busy",state=="checking" || state=="downloading")
            .put("message",message).put("percent",percent)
        post(JSONObject().put("update",data))
    }
    fun handle(action:String) {
        if(busy)return
        if(action=="install" && ready){
            if(!activity.packageManager.canRequestPackageInstalls()){
                activity.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+activity.packageName)))
                report("ready","Allow installs from FRAME, then tap Install again.")
            } else {
                val uri=FileProvider.getUriForFile(activity,activity.packageName+".files",apk)
                activity.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
            }
            return
        }
        if(action !in listOf("check","init","download") || (ready && action=="check"))return
        busy=true
        handler.removeCallbacks(checkLater)
        handler.postDelayed(checkLater,6*60*60*1000L)
        pool.execute {
            try {
                if(action=="download")download(requireNotNull(asset)) else checkRelease()
            } catch(_:Exception) {
                ready=false
                report("error",if(action=="download")"Download or verification failed. Check for updates again." else "Could not check GitHub. Try again later.")
            } finally { handler.post { busy=false } }
        }
    }
    private fun checkRelease(){
        report("checking")
        asset=null
        val releases=JSONArray(Network.get("https://api.github.com/repos/$repo/releases?per_page=30"))
        for(i in 0 until releases.length()){
            val release=releases.getJSONObject(i)
            if(release.optBoolean("draft") || release.optBoolean("prerelease"))continue
            val tag=release.getString("tag_name")
            if(!tag.matches(Regex("v[0-9]+[.][0-9]+[.][0-9]+")))continue
            val items=release.getJSONArray("assets")
            val found=(0 until items.length()).map {items.getJSONObject(it)}.firstOrNull {
                it.optString("name")==file && it.optString("state")=="uploaded"
            } ?: continue
            val version=tag.drop(1)
            val diff=version.split('.').zip(BuildConfig.VERSION_NAME.split('.')).map {(a,b)->a.toInt().compareTo(b.toInt())}
            if((diff.firstOrNull {it!=0} ?: 0)<=0)break
            check(found.getString("browser_download_url")=="https://github.com/$repo/releases/download/$tag/$file")
            asset=found
            latest=version
            notes=JSONArray(release.optString("body").substringBefore("## Installation").lines()
                .filter {it.startsWith("- ")}.take(20).map {it.drop(2).take(400)})
            report("available")
            return
        }
        report("current","No newer Android build is available.")
    }
    private fun download(item:JSONObject) {
        val size=item.getLong("size")
        require(size in 1..300_000_000L)
        val hash=MessageDigest.getInstance("SHA-256")
        apk.parentFile!!.mkdirs()
        report("downloading")
        var total=0L
        var percent=0
        URL(item.getString("browser_download_url")).openConnection().apply {
            connectTimeout=12000; readTimeout=30000
        }.getInputStream().use { input ->
            apk.outputStream().use {out->
                val buf=ByteArray(65536)
                while(true){
                    val n=input.read(buf)
                    if(n<0)break
                    total+=n
                    check(total<=size)
                    hash.update(buf,0,n)
                    out.write(buf,0,n)
                    val next=(total*100/size).toInt()
                    if(next!=percent){percent=next;report("downloading",percent=next)}
                }
            }
        }
        check(total==size && "sha256:"+hash.digest().joinToString(""){"%02x".format(it)}==item.getString("digest"))
        val pm=activity.packageManager
        val pkg=requireNotNull(pm.getPackageArchiveInfo(apk.path,PackageManager.GET_SIGNING_CERTIFICATES))
        val installed=pm.getPackageInfo(activity.packageName,PackageManager.GET_SIGNING_CERTIFICATES)
        check(pkg.packageName==activity.packageName && pkg.longVersionCode>installed.longVersionCode && pkg.versionName==latest)
        check(pkg.signingInfo!!.apkContentsSigners.toSet()==installed.signingInfo!!.apkContentsSigners.toSet())
        ready=true
        report("ready","Verified. Confirm installation in Android.")
    }
    fun close(){handler.removeCallbacks(checkLater);pool.shutdownNow()}
}
