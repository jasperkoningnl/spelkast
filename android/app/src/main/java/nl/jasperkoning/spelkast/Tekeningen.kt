package nl.jasperkoning.spelkast

import android.content.Context
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.vector.PathParser
import kotlinx.serialization.Serializable
import kotlinx.serialization.Transient

private fun pad(d: String): Path = if (d.isEmpty()) Path() else PathParser().parsePathString(d).toPath()

@Serializable data class Stuk(val vlak: String, val lijn: String) {
    @Transient val vlakPad = pad(vlak)
    @Transient val lijnPad = pad(lijn)
}
@Serializable data class BekerVorm(val vlak: List<String>, val lijn: String) {
    @Transient val vlakPad = vlak.map(::pad)
    @Transient val lijnPad = pad(lijn)
}
@Serializable data class Tekeningen(val stukken: Map<String, Stuk>, val dingen: Map<String, List<Vorm>>, val beker: BekerVorm) {
    /** Een kopie van data/tekeningen.json; tests/server.mjs bewaakt dat ze gelijk zijn. */
    companion object {
        private var klaar: Tekeningen? = null
        val nu get() = klaar!!
        fun laad(c: Context) { if (klaar == null) klaar = json.decodeFromString<Tekeningen>(c.assets.open("tekeningen.json").bufferedReader().use { it.readText() }) }
    }
}

/** Tekent iets dat op een veld van 24 bij 24 is gemaakt. */
fun DrawScope.op24(o: Offset, maat: Float, teken: DrawScope.() -> Unit) = withTransform({ translate(o.x, o.y); scale(maat / 24, maat / 24, Offset.Zero) }) { teken() }

fun DrawScope.vormen(l: List<Vorm>) = l.forEach { v ->
    if (v.l == null) drawPath(v.pad, v.kleur) else drawPath(v.pad, v.kleur, style = Stroke(v.l, cap = StrokeCap.Round, join = StrokeJoin.Round))
}
