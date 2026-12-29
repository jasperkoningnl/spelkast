package nl.jasperkoning.spelkast

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.lifecycle.lifecycleScope

class MainActivity : ComponentActivity() {
    private lateinit var staat: Staat

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        val opslag = Opslag(this)
        staat = Staat(Api(BuildConfig.SERVER, opslag.token), opslag, lifecycleScope)
        Kijker.plan(this)
        if (savedInstanceState == null) verwerk(intent)
        setContent { SpelkastThema { App(staat) } }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        verwerk(intent)
    }

    private fun verwerk(i: Intent?) {
        i?.data?.getQueryParameter("t")?.let { if (!staat.ingelogd) staat.metLink(it) }
        // Uitnodiging: https://spelkamer.eu/k/CODE of spelkamer://k/CODE
        i?.data?.let { d -> if (d.host == "k" || d.pathSegments.firstOrNull() == "k") d.lastPathSegment?.takeIf { it.length in 6..8 }?.let { staat.uitnodiging(it.uppercase(), d.getQueryParameter("van")?.filter(Char::isDigit)) } }
        i?.getStringExtra("doel")?.let { if (staat.ingelogd) staat.open(it) }
    }
}
