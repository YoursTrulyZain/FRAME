package io.github.yourstrulyzain.frame

import android.net.Uri
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

internal object Network {
    private fun address(route: String): String? {
        val term = route.substringAfter('/')
        return when {
            route.matches(Regex("""(maze|suggest)/[A-Za-z0-9%_.!~'()*-]{1,512}""")) -> {
                val raw = Uri.decode(term).trim()
                if (raw.length !in 1..120 || raw == "." || raw == "..") return null
                if (route.startsWith("maze/")) "https://api.tvmaze.com/search/shows?q=" + Uri.encode(raw)
                else "https://v3.sg.media-imdb.com/suggestion/x/" + Uri.encode(raw) + ".json"
            }
            route.matches(Regex("""episodes/[0-9]{1,7}""")) -> "https://api.tvmaze.com/shows/$term/episodes"
            route == "servers/tv" || route == "servers/movie" -> "https://nxsha.space/api/ItsNitroX/servers?type=$term"
            route.matches(Regex("""info/(movie/tt[0-9]{5,12}|tv/tt[0-9]{5,12}(/[0-9]{1,5}/[0-9]{1,5})?)\.json""")) -> "https://vidsrc.sh/$route"
            route.matches(Regex("""(catalog|meta)/(movie|series)/[a-zA-Z0-9%_=.!~'()*-]+(/[a-zA-Z0-9%_=.!~'()*-]+)?\.json""")) -> "https://v3-cinemeta.strem.io/$route"
            else -> null
        }
    }

    fun get(url: String, quality: Boolean = false): String {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 5000
        c.readTimeout = 9000
        c.setRequestProperty("User-Agent", "FRAME-Android/" + BuildConfig.VERSION_NAME)
        try {
            if (quality && c.responseCode == 404) return """{"status_code":404}"""
            check(c.responseCode == 200)
            return c.inputStream.bufferedReader().use { reader ->
                val result = StringBuilder()
                val buf = CharArray(8192)
                while (true) {
                    val count = reader.read(buf)
                    if (count < 0) break
                    result.append(buf, 0, count)
                    check(result.length < 8_000_000)
                }
                result.toString()
            }
        } finally { c.disconnect() }
    }

    fun metadata(route: String): JSONObject {
        val result = runCatching { get(requireNotNull(address(route)), route.startsWith("info/")) }.getOrDefault("null")
        return JSONObject().put("route",route).put("json",result)
    }

    fun guide(target: String): String? {
        val slugs = mapOf("tt2560140" to "attack-titan", "tt0388629" to "one-piece",
            "tt0877057" to "death-note", "tt9335498" to "demon-slayer-kimetsu-no-yaiba",
            "tt12343534" to "jujutsu-kaisen", "tt1355642" to "fullmetal-alchemist-brotherhood",
            "tt0988824" to "naruto-shippuden")
        return when(target) {
            "tvmaze" -> "https://www.tvmaze.com/"
            "schedule" -> "https://animeschedule.net/"
            "filler", in slugs -> "https://www.animefillerlist.com/shows/" + slugs[target].orEmpty()
            else -> null
        }
    }
}
