package nl.jasperkoning.spelkast.spellen

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import nl.jasperkoning.spelkast.*
import kotlin.math.abs

@Serializable private data class KroonPuzzel(val n: Int, val vakken: List<Int>, val oplossing: List<Int>)
@Serializable private data class KroonZet(val t: String, val r: Int = -1)

private val TINT = listOf(0xFFF4B8B0, 0xFFF6D27A, 0xFFB9DD9B, 0xFF9FD0EA, 0xFFCDB4EA, 0xFFF3B27A, 0xFFD9D6CD, 0xFF93D6C4, 0xFFF0A9D2).map { Color(it) }
const val KROON = "M3.5 18.5L2 7.5L7.8 11.6L12 4.5L16.2 11.6L22 7.5L20.5 18.5Z"

@Composable
fun Kroontjes(s: DagSpel) {
    val p = remember(s.puzzel) { s.puzzel.als<KroonPuzzel>() }
    val n = p.n
    val zetten = s.zetten.map { it.als<KroonZet>() }
    val hints = zetten.filter { it.t == "h" }.map { it.r * n + p.oplossing[it.r] }.toSet()
    val ingeleverd = s.klaar || zetten.any { it.t == "k" }
    val context = LocalContext.current
    val opslag = remember { Opslag(context) }
    val sleutel = remember(p) { p.vakken.joinToString("") }
    // 0 leeg, 1 kruisje, 2 kroon. De stand blijft op de telefoon bewaard.
    var bord by remember(p) {
        val oud = opslag.lees("kroontjes")?.split("|")?.takeIf { it.size == 2 && it[0] == sleutel && it[1].length == n * n }?.get(1)
        mutableStateOf(oud?.map { it - '0' } ?: List(n * n) { 0 })
    }
    var terug by remember(p) { mutableStateOf(listOf<List<Int>>()) }
    LaunchedEffect(bord) { opslag.bewaar("kroontjes", "$sleutel|${bord.joinToString("")}") }

    fun raakt(a: Int, b: Int): Boolean {
        val dr = abs(a / n - b / n)
        val dc = abs(a % n - b % n)
        return a != b && (dr == 0 || dc == 0 || p.vakken[a] == p.vakken[b] || (dr == 1 && dc == 1))
    }
    val toon = if (ingeleverd) List(n * n) { if (p.oplossing[it / n] == it % n) 2 else 0 } else bord.mapIndexed { i, x -> if (i in hints) 2 else x }
    val kronen = toon.indices.filter { toon[it] == 2 }
    val fout = kronen.filter { a -> kronen.any { raakt(a, it) } }.toSet()
    LaunchedEffect(toon) {
        if (!ingeleverd && kronen.size == n && fout.isEmpty()) s.doe(buildJsonObject { put("t", "k"); putJsonArray("k") { kronen.forEach { add(it % n) } } })
    }
    fun bewaar(oud: List<Int>) { terug = (terug + listOf(oud)).takeLast(60) }
    val hintsNu by rememberUpdatedState(hints)

    Klein(if (ingeleverd) "Elke rij, kolom en kleur heeft één kroon." else "${kronen.size} van $n kronen. Tik een keer voor een kruisje, twee keer voor een kroon.", Modifier.padding(bottom = 10.dp))
    val kroon = remember { PathParser().parsePathString(KROON).toPath() }
    val inkt = Color(0xFF12282D)
    Canvas(
        Modifier.widthIn(max = 460.dp).fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(10.dp)).testTag("kroonbord")
            .semantics { contentDescription = "Bord van $n bij $n met ${kronen.size} kronen" }
            .then(if (ingeleverd) Modifier else Modifier.pointerInput(p) {
                fun vak(o: Offset): Int? {
                    val c = size.width / n.toFloat()
                    val k = (o.x / c).toInt()
                    val r = (o.y / c).toInt()
                    return if (o.x < 0 || o.y < 0 || k >= n || r >= n) null else r * n + k
                }
                awaitEachGesture {
                    val neer = awaitFirstDown()
                    neer.consume()
                    val start = vak(neer.position) ?: return@awaitEachGesture
                    val begin = bord
                    var verf: Int? = null
                    while (true) {
                        val e = awaitPointerEvent().changes.firstOrNull { it.id == neer.id } ?: break
                        if (!e.pressed) break
                        e.consume()
                        val i = vak(e.position) ?: continue
                        // Slepen vanaf een leeg vak zet kruisjes, slepen vanaf een kruisje haalt ze weg.
                        if (verf == null) {
                            if (i == start || begin[start] == 2 || start in hintsNu) continue
                            verf = if (begin[start] == 0) 1 else 0
                        }
                        bord = bord.mapIndexed { j, x -> if ((j == i || j == start) && x != 2 && j !in hintsNu) verf else x }
                    }
                    if (verf != null) bewaar(begin)
                    else if (start !in hintsNu) { bewaar(begin); bord = begin.mapIndexed { j, x -> if (j == start) (x + 1) % 3 else x } }
                }
            }),
    ) {
        val c = size.width / n
        for (i in toon.indices) {
            val o = Offset(i % n * c, i / n * c)
            drawRect(TINT[p.vakken[i]], o, Size(c + 1, c + 1))
        }
        for (i in 1 until n) {
            drawLine(inkt.copy(alpha = 0.16f), Offset(i * c, 0f), Offset(i * c, size.height), 1.dp.toPx())
            drawLine(inkt.copy(alpha = 0.16f), Offset(0f, i * c), Offset(size.width, i * c), 1.dp.toPx())
        }
        val dik = 3.dp.toPx()
        for (i in toon.indices) {
            val x = i % n * c
            val y = i / n * c
            if (i % n < n - 1 && p.vakken[i] != p.vakken[i + 1]) drawLine(inkt, Offset(x + c, y), Offset(x + c, y + c), dik, StrokeCap.Square)
            if (i < n * n - n && p.vakken[i] != p.vakken[i + n]) drawLine(inkt, Offset(x, y + c), Offset(x + c, y + c), dik, StrokeCap.Square)
        }
        for (i in toon.indices) {
            val m = Offset((i % n + 0.5f) * c, (i / n + 0.5f) * c)
            if (toon[i] == 2) withTransform({ translate(m.x - c * 0.33f, m.y - c * 0.33f); scale(c * 0.66f / 24, c * 0.66f / 24, Offset.Zero) }) {
                val kleur = if (i in fout) Color(0xFFC4231B) else if (i in hints && !ingeleverd) Color(0xFF5B4A00) else inkt
                drawPath(kroon, kleur)
                drawPath(kroon, kleur, style = Stroke(1.6f, join = StrokeJoin.Round))
            } else {
                val licht = toon[i] == 0
                if (licht && (ingeleverd || kronen.none { raakt(i, it) })) continue
                val d = c * 0.12f
                val kleur = inkt.copy(alpha = if (licht) 0.28f else 1f)
                drawLine(kleur, m + Offset(-d, -d), m + Offset(d, d), 2.dp.toPx(), StrokeCap.Round)
                drawLine(kleur, m + Offset(-d, d), m + Offset(d, -d), 2.dp.toPx(), StrokeCap.Round)
            }
        }
        drawRoundRect(inkt, style = Stroke(4.dp.toPx()), cornerRadius = androidx.compose.ui.geometry.CornerRadius(10.dp.toPx()))
    }
    if (ingeleverd) return
    Row(Modifier.fillMaxWidth().padding(top = 14.dp), Arrangement.spacedBy(4.dp), Alignment.CenterVertically) {
        IcoonKnop(Iconen.Ongedaan, "Ongedaan maken", { bord = terug.last(); terug = terug.dropLast(1) }, aan = terug.isNotEmpty())
        IcoonKnop(Iconen.Kruis, "Bord leegmaken", { bewaar(bord); bord = List(n * n) { 0 } }, aan = bord.any { it > 0 })
        Knop("Hint (kost 12 punten)", {
            val r = p.oplossing.indices.firstOrNull { toon[it * n + p.oplossing[it]] != 2 } ?: return@Knop
            val i = r * n + p.oplossing[r]
            // Een kroon die hiermee botst, staat zeker fout en gaat dus weg.
            bord = bord.mapIndexed { j, x -> if (j == i) 2 else if (x == 2 && raakt(i, j) && j !in hints) 0 else x }
            terug = emptyList()
            s.doe(buildJsonObject { put("t", "h"); put("r", r) })
        }, Modifier.weight(1f), vol = false, icoon = Iconen.Idee)
    }
    if (fout.isNotEmpty()) Klein("Rode kronen zitten elkaar in de weg.", Modifier.padding(top = 10.dp), kleur = spelKleur("scrabble"))
}
