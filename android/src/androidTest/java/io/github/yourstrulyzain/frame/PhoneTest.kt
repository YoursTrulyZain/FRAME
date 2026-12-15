package io.github.yourstrulyzain.frame

import android.webkit.WebView
import android.view.View
import android.view.ViewGroup
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import org.junit.*
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class PhoneTest {
    private lateinit var scenario:ActivityScenario<MainActivity>
    private fun find(v:View):WebView? {
        if(v is WebView)return v
        if(v is ViewGroup)for(i in 0 until v.childCount)find(v.getChildAt(i))?.let{return it}
        return null
    }
    private fun js(source:String):String {
        val queue=LinkedBlockingQueue<String>()
        scenario.onActivity { activity ->
            requireNotNull(find(activity.window.decorView)).evaluateJavascript(source){queue.offer(it)}
        }
        return queue.poll(10,TimeUnit.SECONDS) ?: error("Timeout $source")
    }
    private fun verify(condition:String,seconds:Int=12){
        val until=System.currentTimeMillis()+seconds*1000L
        while(System.currentTimeMillis()<until){
            if(js("(()=>{try{return !!($condition)}catch(e){return false}})()")=="true")return
            Thread.sleep(200)
        }
        error("Failed $condition. "+js("[window.scanResult,window.scanError,document.body.innerText.slice(0,100)]"))
    }
    @Before fun start(){
        scenario=ActivityScenario.launch(MainActivity::class.java)
        verify("entries.size>90000 && document.querySelector('.card')",35)
    }
    @After fun finish(){scenario.close()}

    @Test fun catalog(){
        verify("!message.textContent.includes('Loading library') && main.scrollWidth<=main.clientWidth+1")
        js("query.value='The Floor';query.oninput()")
        verify("results.some(m=>m.id==='tt7914040')")
        js("inspect(entries.get('tt7914040'))")
        verify("!info.hidden && info.scrollWidth<=info.clientWidth+1 && info.querySelector('.primary')",25)
        js("phoneBack();document.querySelector('.phoneFilters').click();more.click()")
        verify("!bar.hidden && !advanced.hidden")
        js("navigate('Pakistani')")
        verify("pak.length>=6 && results.length>0")
        js("navigate('Bollywood')")
        verify("results.length>1000")
        js("navigate('Anime')")
        verify("results.length>1000")
    }
    @Test fun appearance(){
        js("document.querySelector('#appearance').click();document.querySelector('#amoledToggle').click()")
        verify("appearance.amoled && getComputedStyle(document.body).backgroundColor==='rgb(0, 0, 0)'")
        js("phoneBack()")
        verify("!appearance.amoled")
        verify("!document.querySelector('#shieldToggle').disabled")
        verify("!document.querySelector('#updateDialog .version').textContent.includes('…')")
    }
    @Test fun video(){
        js("direct(['flower.mp4'],'Sample')")
        verify("document.querySelector('video')?.currentTime>0")
        js("window.testGain=null;window.addEventListener('message',e=>{if(e.data?.command==='setState')window.testGain=e.data.dB});frameVolumeKey('Up')")
        verify("window.testGain===1 && document.querySelector('#gain').value==='1'")
        js("document.querySelector('#resetGain').click();document.querySelector('#caption-tools').click()")
        verify("document.querySelector('#captions').open")
        js("""const input=document.querySelector('#captions input[type=file]');const dt=new DataTransfer();dt.items.add(new File(['1\n00:00:01,000 --> 00:00:02,000\nOne\n'],'test.srt'));input.files=dt.files;input.onchange()""")
        verify("document.querySelector('video').textTracks[0]?.cues.length===1")
        js("document.querySelector('#captions .adjust button').click()")
        verify("document.querySelector('video').textTracks[0].cues[0].startTime===0.75")
    }
    @Test fun archive(){
        js("""window.scanResult=0;searchArchive('the burglar').then(data=>window.scanResult=data.rows.some(r=>r[0]==='tt0049035')?1:-1).catch(e=>window.scanError=e.message)""")
        verify("window.scanResult===1",30)
    }
    @Test fun library(){
        js("""window.fixture={id:'phone-test',name:'Sample',type:'series'}
            entries.set(fixture.id,fixture);db.saved[fixture.id]=fixture
            watch={m:fixture,v:{season:1,episode:1}};record(15,60);watch=null
            navigate('Continue')""")
        verify("feed.querySelector('.libraryRemove').offsetWidth>=40")
        js("feed.querySelector('.libraryRemove').click()")
        verify("!results.includes(fixture) && lastProgress(fixture).pos===15")
        js("removalNotice.querySelector('button').click()")
        verify("results.includes(fixture)")
        js("layout='grid';navigate('History');feed.querySelector('.libraryRemove').click()")
        verify("!db.seen[fixture.id] && db.saved[fixture.id] && !lastProgress(fixture)")
        js("delete db.saved[fixture.id];save()")
    }
    @Test fun sourceSwitch(){
        js("""playBase(entries.get('tt7914040'),{season:1,episode:1},{id:'vidsrc',label:'Test',origin:location.origin,embed:'about:blank',auto:true,remaining:[{id:'test',label:'Backup',origin:location.origin,embed:'about:blank'}]})""")
        verify("document.querySelector('.next-source')")
        js("document.querySelector('.next-source').click()")
        verify("watch.provider.id==='test' && watch.v.episode===1")
        js("stop()")
    }
    @Test fun shield(){
        verify("!document.querySelector('#shieldToggle').disabled")
        js("document.querySelector('#shieldToggle').click()")
        verify("!document.querySelector('#shieldToggle').disabled && !document.querySelector('#shieldToggle').checked")
        js("document.querySelector('#shieldToggle').click()")
        verify("!document.querySelector('#shieldToggle').disabled && document.querySelector('#shieldToggle').checked")
    }
}
