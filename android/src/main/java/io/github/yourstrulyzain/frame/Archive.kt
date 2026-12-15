package io.github.yourstrulyzain.frame

import android.content.res.AssetManager
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.Executors
import java.util.concurrent.Future
import java.util.zip.GZIPInputStream

internal class Archive(private val assets:AssetManager,private val send:(JSONObject)->Unit) {
    private val pool=Executors.newSingleThreadExecutor()
    private var current:Future<*>?=null
    fun cancel(){current?.cancel(true)}
    fun close(){pool.shutdownNow()}
    fun search(request:JSONObject){
        cancel()
        val id=request.getInt("id")
        val term=request.getString("q").lowercase()
        current=pool.submit {
            if(BuildConfig.DEBUG)android.util.Log.d("FrameArchive","Search started")
            val response=JSONObject().put("archive",id)
            try {
                require(term.length>=2)
                val exact=JSONArray()
                val others=JSONArray()
                var truncated=false
                GZIPInputStream(assets.open("film-archive.bin"),65536).reader().buffered(65536).use { input ->
                    while(!Thread.currentThread().isInterrupted){
                        val line=input.readLine() ?: break
                        if(!line.lowercase().contains(term))continue
                        val row=JSONArray(line)
                        val names=listOf(row.getString(0),row.getString(1).lowercase(),row.getString(8).lowercase())
                        if(term in names) exact.put(row)
                        else if(names.any {it.contains(term)}){
                            if(others.length()<1500)others.put(row) else truncated=true
                        }
                    }
                }
                for(i in 0 until others.length())exact.put(others.get(i))
                response.put("rows",exact).put("truncated",truncated)
            }catch(e:Exception){
                if(BuildConfig.DEBUG)android.util.Log.w("FrameArchive","Read error",e)
                response.put("error",true)
            }
            if(BuildConfig.DEBUG)android.util.Log.d("FrameArchive","Rows: "+response.optJSONArray("rows")?.length())
            if(!Thread.currentThread().isInterrupted)send(response)
        }
    }
}
