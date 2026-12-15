package io.github.yourstrulyzain.frame

import android.app.*
import android.content.*
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.*
import android.webkit.*
import android.widget.*
import androidx.core.view.*
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.*
import java.util.concurrent.Executors

private const val ORIGIN = "https://frame.example"
private const val HOME = "$ORIGIN/index.html"

class MainActivity : Activity() {
    private lateinit var root: FrameLayout
    private lateinit var web: WebView
    private var site: WebView? = null
    private var sitePanel: View? = null
    private var full: View? = null
    private var fullscreenExit: WebChromeClient.CustomViewCallback? = null
    private var fileResult: ValueCallback<Array<Uri>>? = null
    private val worker = Executors.newFixedThreadPool(5)
    private val archive by lazy { Archive(assets,::send) }
    private val prefs by lazy { getSharedPreferences("frame", MODE_PRIVATE) }
    private val updates by lazy { Updates(this, ::send) }
    @Volatile private var filter = true
    private val blocked by lazy { assets.open("blocked.txt").bufferedReader().useLines { it.toSet() } }
    private val sites by lazy { JSONArray(textFile("sites.json")) }
    private var playing = false
    private var reply: androidx.webkit.JavaScriptReplyProxy? = null
    private fun textFile(name: String) = assets.open(name).bufferedReader().use { it.readText() }
    private fun toast(message: String) = Toast.makeText(this,message,Toast.LENGTH_SHORT).show()

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        filter = prefs.getBoolean("shield",true)
        WindowCompat.setDecorFitsSystemWindows(window,false)
        root = FrameLayout(this)
        root.setBackgroundColor(Color.BLACK)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v,w ->
            val i=w.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.setPadding(i.left,i.top,i.right,i.bottom)
            WindowInsetsCompat.CONSUMED
        }
        setContentView(root)
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) ||
            (WebView.getCurrentWebViewPackage()?.versionName?.substringBefore('.')?.toIntOrNull() ?: 0) < 119) {
            root.addView(TextView(this).apply { text="Update Android System WebView to open FRAME."; gravity=Gravity.CENTER })
            return
        }
        web = browser(true)
        root.addView(web)
        WebViewCompat.addWebMessageListener(web,"FrameHost",setOf(ORIGIN)) { _,msg,origin,main,proxy ->
            if (main && origin.toString().trimEnd('/')==ORIGIN && web.url==HOME) {
                reply=proxy
                runCatching { handle(msg.data.orEmpty()) }.onFailure { toast("That action is unavailable.") }
            }
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            val audio = textFile("audio/page-audio-hook.js") + "\n;" + textFile("audio/bridge.js")
            WebViewCompat.addDocumentStartJavaScript(web,
                "if (!/(^|\\.)(youtube\\.com|youtube-nocookie\\.com)$/.test(location.hostname)) {\n$audio\n}",setOf("*"))
        }
        if (Build.VERSION.SDK_INT >= 33) onBackInvokedDispatcher.registerOnBackInvokedCallback(0) { back() }
        web.loadUrl(HOME)
    }

    private fun browser(trusted: Boolean) = WebView(this).apply {
        setBackgroundColor(Color.BLACK)
        settings.apply {
            javaScriptEnabled=true
            domStorageEnabled=true
            allowFileAccess=false
            allowContentAccess=false
            mediaPlaybackRequiresUserGesture=false
            setSupportMultipleWindows(true)
            mixedContentMode=WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }
        webViewClient=object: WebViewClient() {
            override fun shouldOverrideUrlLoading(view:WebView,r:WebResourceRequest):Boolean {
                if (r.isForMainFrame && trusted) return r.url.toString()!=HOME
                return r.url.scheme!="https" && r.url.toString()!="about:blank"
            }
            override fun shouldInterceptRequest(view:WebView,r:WebResourceRequest):WebResourceResponse? {
                val host=r.url.host.orEmpty().lowercase()
                if (host=="frame.example") {
                    val path=r.url.path.orEmpty().removePrefix("/")
                    if (!trusted || r.url.scheme!="https" || r.url.port!=-1 ||
                        !path.matches(Regex("[a-zA-Z0-9_-]+\\.(html|js|css|json|gz|mp4)")) ||
                        (r.isForMainFrame && r.url.toString()!=HOME)) return empty()
                    val type=when(path.substringAfterLast('.')) {
                        "js" -> "application/javascript"
                        "json" -> "application/json"
                        "css" -> "text/css"
                        "html" -> "text/html"
                        "mp4" -> "video/mp4"
                        else -> "application/octet-stream"
                    }
                    return runCatching { WebResourceResponse(type,if(type.startsWith("text")) "UTF-8" else null,assets.open(path)) }.getOrElse { empty() }
                }
                if (filter && !r.isForMainFrame && !r.requestHeaders["Referer"].orEmpty().let {
                        val h=Uri.parse(it).host.orEmpty()
                        h=="youtube.com" || h.endsWith(".youtube.com") || h.endsWith(".youtube-nocookie.com")
                    }) {
                    var suffix=host
                    while (suffix.contains('.')) {
                        if (suffix in blocked) return empty()
                        suffix=suffix.substringAfter('.')
                    }
                }
                return null
            }
            private fun empty()=WebResourceResponse("text/plain","UTF-8",403,"Blocked",emptyMap(),byteArrayOf().inputStream())
            private fun failed(r:WebResourceRequest) {
                if (trusted && !r.isForMainFrame && r.url.scheme=="https")
                    send(JSONObject().put("failedUrl",r.url.toString()))
            }
            override fun onReceivedHttpError(v:WebView,r:WebResourceRequest,response:WebResourceResponse) {
                if(response.statusCode>=400) failed(r)
            }
            override fun onReceivedError(v:WebView,r:WebResourceRequest,e:WebResourceError) { failed(r) }
        }
        webChromeClient=object: WebChromeClient() {
            override fun onShowCustomView(v:View,cb:CustomViewCallback) {
                if(full!=null) return cb.onCustomViewHidden()
                full=v
                fullscreenExit=cb
                root.addView(v)
                WindowCompat.getInsetsController(window,root).hide(WindowInsetsCompat.Type.systemBars())
            }
            override fun onHideCustomView() = leaveFullscreen()
            override fun onShowFileChooser(v:WebView,cb:ValueCallback<Array<Uri>>,p:FileChooserParams):Boolean {
                if(!trusted || v.url!=HOME || fileResult!=null) return false
                val video=p.acceptTypes.any { it.startsWith("video") }
                fileResult=cb
                val pick=Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(if(video) "video/*" else "*/*")
                try { startActivityForResult(pick,31) } catch(_:ActivityNotFoundException) {
                    fileResult=null; cb.onReceiveValue(null)
                }
                return true
            }
        }
    }

    @Deprecated("System document picker callback")
    override fun onActivityResult(request:Int,result:Int,data:Intent?) {
        super.onActivityResult(request,result,data)
        if(request!=31)return
        val uri=data?.data?.takeIf { result==RESULT_OK && it.scheme=="content" && it.authority!="$packageName.files" }
        fileResult?.onReceiveValue(uri?.let { arrayOf(it) })
        fileResult=null
    }

    private fun send(payload:JSONObject) {
        runOnUiThread {
            if(!isDestroyed && web.url==HOME)
                reply?.postMessage(payload.toString())
        }
    }

    private fun handle(message:String) {
        if(message.length>8192)return
        val arg=message.substringAfter(':')
        when {
            message.startsWith("archive:") -> archive.search(JSONObject(arg))
            message=="cancelArchive" -> archive.cancel()
            message.startsWith("meta:") -> worker.execute { send(Network.metadata(arg)) }
            message.startsWith("guide:") -> Network.guide(arg)?.let { external(it) }
            message.matches(Regex("yt:[A-Za-z0-9_-]{11}")) -> external("https://www.youtube.com/watch?v=$arg")
            message.startsWith("shield:") -> {
                if(arg=="on" || arg=="off") {
                    filter=arg=="on"
                    prefs.edit().putBoolean("shield",filter).apply()
                }
                send(JSONObject().put("shield",JSONObject().put("enabled",filter).put("available",true).put("name","Android host filter")))
            }
            message.startsWith("update:") -> updates.handle(arg)
            message.startsWith("{") -> openSite(JSONObject(message).getJSONObject("site"))
            message.startsWith("native:") -> {
                val uri=Uri.parse(arg)
                if(uri.scheme=="https" && uri.host!=null && uri.userInfo==null)
                    startActivity(Intent(this,NativePlayer::class.java).setData(uri))
            }
            message.startsWith("playing:") -> {
                playing=arg=="true"
                if(playing)window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
            message.startsWith("brightness:") -> window.attributes=window.attributes.apply {
                screenBrightness=arg.toFloat().coerceIn(.04f,1f)
            }
            message=="pip" && playing -> {
                if(!packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE) ||
                    !runCatching { enterPictureInPictureMode(PictureInPictureParams.Builder().setAspectRatio(android.util.Rational(16,9)).build()) }.getOrDefault(false))
                    toast("Picture-in-picture unavailable")
            }
        }
    }

    private fun external(url:String) = startActivity(Intent(Intent.ACTION_VIEW,Uri.parse(url)))
    private fun openSite(msg:JSONObject) {
        if(site!=null)return
        val entry=sites.getJSONObject(msg.getInt("index"))
        val url=Uri.parse(entry.getJSONArray("urls").getString(msg.getInt("mirror")))
        if(url.scheme!="https" || url.userInfo!=null || url.host==null)return
        val browser=browser(false)
        site=browser
        val bar=HorizontalScrollView(this)
        val row=LinearLayout(this)
        bar.addView(row)
        fun action(label:String,block:()->Unit) {
            row.addView(Button(this).apply {
                text=label; isAllCaps=false
                setTextColor(Color.WHITE)
                setOnClickListener { block() }
            })
        }
        action("‹ FRAME"){closeSite()}
        action("Back"){if(browser.canGoBack())browser.goBack()}
        action("Reload"){browser.reload()}
        val term=msg.optString("title").take(200)
        if(term.isNotBlank())action("Fill search"){
            browser.evaluateJavascript("""(()=>{const f=document.querySelector('input[type=search],input[name=q],input[placeholder*="search" i]');if(f){f.focus();f.value=${JSONObject.quote(term)};f.dispatchEvent(new Event('input',{bubbles:true}))}})()""",null)
        }
        val panel=LinearLayout(this)
        panel.orientation=LinearLayout.VERTICAL
        panel.setBackgroundColor(if(msg.optBoolean("amoled"))Color.BLACK else Color.rgb(14,14,17))
        panel.addView(bar)
        panel.addView(TextView(this).apply { text=url.host; gravity=Gravity.CENTER })
        panel.addView(browser,LinearLayout.LayoutParams(-1,0,1f))
        sitePanel=panel
        root.addView(panel)
        browser.loadUrl(url.toString())
    }
    private fun closeSite(){
        sitePanel?.let {root.removeView(it)}
        site?.destroy();site=null;sitePanel=null
    }
    private fun leaveFullscreen(){
        full?.let {root.removeView(it)}
        full=null
        val cb=fullscreenExit
        fullscreenExit=null
        cb?.onCustomViewHidden()
        WindowCompat.getInsetsController(window,root).show(WindowInsetsCompat.Type.systemBars())
    }
    private fun back(){
        when {
            full!=null -> leaveFullscreen()
            site!=null -> if(site!!.canGoBack())site!!.goBack() else closeSite()
            !::web.isInitialized -> finish()
            else -> web.evaluateJavascript("window.phoneBack?.()"){if(it!="true")moveTaskToBack(true)}
        }
    }
    @Deprecated("Pre Android 13")
    override fun onBackPressed()=back()
    override fun onPictureInPictureModeChanged(active:Boolean,config:android.content.res.Configuration) {
        super.onPictureInPictureModeChanged(active,config)
        if(::web.isInitialized)web.evaluateJavascript("document.body.classList.toggle('pip',$active)",null)
    }
    override fun onStop(){
        if(::web.isInitialized)web.onPause()
        site?.onPause()
        super.onStop()
    }
    override fun onStart(){
        super.onStart()
        if(::web.isInitialized)web.onResume()
        site?.onResume()
    }
    override fun onDestroy(){
        if(::web.isInitialized){
            updates.close()
            archive.close()
            closeSite()
            root.removeAllViews()
            web.destroy()
        }
        worker.shutdownNow()
        super.onDestroy()
    }
}
