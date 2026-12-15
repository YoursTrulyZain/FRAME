package io.github.yourstrulyzain.frame

import android.app.*
import android.media.audiofx.LoudnessEnhancer
import android.os.Bundle
import android.view.WindowManager
import android.widget.*
import androidx.media3.common.*
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView

class NativePlayer: Activity() {
    private lateinit var player:ExoPlayer
    private var boost:LoudnessEnhancer?=null
    private var level=0
    private val prefs by lazy {getSharedPreferences("direct",MODE_PRIVATE)}
    private val key by lazy {intent.data.toString().hashCode().toString()}
    override fun onCreate(state:Bundle?){
        super.onCreate(state)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        val root=LinearLayout(this).apply {orientation=LinearLayout.VERTICAL}
        val bar=LinearLayout(this)
        val gain=Button(this).apply {text="Boost";isEnabled=false}
        bar.addView(Button(this).apply {text="‹ FRAME";setOnClickListener {finish()}})
        bar.addView(gain)
        bar.addView(Button(this).apply {text="PiP";setOnClickListener {
            runCatching {enterPictureInPictureMode(PictureInPictureParams.Builder().build())}
        }})
        root.addView(bar)
        player=ExoPlayer.Builder(this).build()
        player.setAudioAttributes(AudioAttributes.DEFAULT,true)
        root.addView(PlayerView(this).also {it.player=player},LinearLayout.LayoutParams(-1,0,1f))
        setContentView(root)
        fun update(){
            gain.text="Boost +"+level+" dB"
            runCatching {boost?.setTargetGain(level*100);boost?.enabled=level>0}
                .onFailure {gain.isEnabled=false}
        }
        gain.setOnClickListener {
            val seek=SeekBar(this).apply { max=32;progress=level }
            AlertDialog.Builder(this).setTitle("Audio boost · 0 to 32 dB").setView(seek)
                .setPositiveButton("Apply"){_,_->level=seek.progress;update()}
                .setNegativeButton("Reset"){_,_->level=0;update()}.show()
        }
        player.addListener(object:Player.Listener{
            override fun onAudioSessionIdChanged(id:Int){
                boost?.release()
                boost=if(id>0)runCatching {LoudnessEnhancer(id)}.getOrNull() else null
                gain.isEnabled=boost!=null
                update()
            }
            override fun onPlayerError(error:PlaybackException){
                Toast.makeText(this@NativePlayer,"Cannot play this link. Try the standard player.",Toast.LENGTH_LONG).show()
            }
        })
        player.setMediaItem(MediaItem.fromUri(requireNotNull(intent.data)))
        player.seekTo(prefs.getLong(key,0))
        player.prepare()
        player.play()
    }
    override fun onStop(){
        player.pause()
        prefs.edit().putLong(key,if(player.playbackState==Player.STATE_ENDED)0 else player.currentPosition).apply()
        super.onStop()
    }
    override fun onDestroy(){boost?.release();player.release();super.onDestroy()}
}
