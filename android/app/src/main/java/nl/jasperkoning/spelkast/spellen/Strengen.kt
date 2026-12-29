package nl.jasperkoning.spelkast.spellen

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import nl.jasperkoning.spelkast.*
import kotlin.math.abs
import kotlin.math.hypot

private const val KOL = 6
private const val RIJ = 8

@Serializable private data class StrengWoord(val woord: String, val cellen: List<Int>, val spangram: Boolean)
@Serializable private data class StrengenPuzzel(val hint: String, val letters: List<String>, val woorden: List<StrengWoord>)
@Serializable private data class StrengZet(val t: String, val w: String? = null)

private fun buren(a: Int, b: Int) = a != b && abs(a / KOL - b / KOL) <= 1 && abs(a % KOL - b % KOL) <= 1
private fun zet(t: String, w: String? = null): JsonObject = buildJsonObject { put("t", t); if (w != null) put("w", w) }

@Composable
fun Strengen(s: DagSpel) {
    val p = remember(s.puzzel) { s.puzzel.als<StrengenPuzzel>() }
    val zetten = s.zetten.map { it.als<StrengZet>() }
    val gevonden = zetten.filter { it.t == "w" }.map { it.w!! }
    val extra = zetten.filter { it.t == "x" }.map { it.w!! }
    var keuze by remember { mutableStateOf(listOf<Int>()) }
    val af = s.klaar || gevonden.size == p.woorden.size

    // Hints volgen uit de zetten: de eerste wijst een woord aan, de tweede op hetzelfde woord toont de volgorde.
    var hintWoord: StrengWoord? = null
    var hintVolgorde = false
    val tot = mutableListOf<String>()
    zetten.forEach { z ->
        if (z.t == "w") { tot += z.w!!; if (z.w == hintWoord?.woord) { hintWoord = null; hintVolgorde = false } }
        if (z.t == "h") {
            if (hintWoord != null) hintVolgorde = true
            else { val open = p.woorden.filter { it.woord !in tot }; hintWoord = open.find { !it.spangram } ?: open.firstOrNull(); hintVolgorde = false }
        }
    }
    val tegoed = extra.size / 3 - zetten.count { it.t == "h" }
    val hintKan = tegoed > 0 && !(hintWoord != null && hintVolgorde)

    fun dien(sel: List<Int>) {
        keuze = emptyList()
        val woord = sel.joinToString("") { p.letters[it] }
        val raak = p.woorden.find { it.woord == woord }
        // Een themawoord mag korter zijn.
        if (sel.size < 4 && raak == null) { if (sel.size > 1) s.zeg("Een woord heeft minstens vier letters"); return }
        when {
            raak != null && woord in gevonden || woord in extra -> s.zeg("Die had je al")
            raak != null -> { s.zeg(if (raak.spangram) "Spangram!" else "Themawoord!"); s.doe(zet("w", woord)) }
            !Woorden.bevat(woord) -> s.zeg("Geen woord uit de lijst")
            else -> { s.zeg(if (extra.size % 3 == 2) "Geen themawoord, maar je hebt een hint verdiend" else "Geen themawoord. Nog ${2 - extra.size % 3} voor een hint"); s.doe(zet("x", woord)) }
        }
    }
    val dienNu by rememberUpdatedState(::dien)
    val keuzeNu by rememberUpdatedState(keuze)

    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        Klein("Thema")
        Kop(p.hint, maat = 23, uitlijnen = TextAlign.Center)
        Klein("${gevonden.size} van ${p.woorden.size} woorden gevonden")
        Text(keuze.joinToString("") { p.letters[it] }.ifEmpty { " " }, fontWeight = FontWeight.ExtraBold, fontSize = 22.sp, lineHeight = 32.sp)

        val groen = Color(0xFF23875A) // gevonden woorden: groen, zoals overal bij goed
        val geel = Color(0xFFE0A614)
        val grijs = K.zacht
        Box(
            Modifier.widthIn(max = 400.dp).fillMaxWidth().aspectRatio(KOL / RIJ.toFloat()).testTag("raster").then(
                if (af) Modifier else Modifier.pointerInput(p) {
                    val cel = size.width / KOL.toFloat()
                    fun op(o: Offset, ruim: Boolean): Int? {
                        val k = (o.x / cel).toInt()
                        val r = (o.y / cel).toInt()
                        if (o.x < 0 || o.y < 0 || k >= KOL || r >= RIJ) return null
                        // Bij slepen telt alleen het midden van een vak, dan lukt schuin ook.
                        return if (ruim || hypot(o.x - (k + 0.5f) * cel, o.y - (r + 0.5f) * cel) < cel * 0.42f) r * KOL + k else null
                    }
                    awaitEachGesture {
                        val neer = awaitFirstDown()
                        neer.consume()
                        val begin = op(neer.position, true) ?: return@awaitEachGesture
                        var sel = keuzeNu
                        var gesleept = false
                        if (sel.size >= 3 && sel.last() == begin) { dienNu(sel); return@awaitEachGesture }
                        sel = when {
                            sel.isNotEmpty() && begin !in sel && buren(sel.last(), begin) -> sel + begin
                            sel.size >= 2 && sel[sel.size - 2] == begin -> sel.dropLast(1)
                            else -> listOf(begin)
                        }
                        keuze = sel
                        while (true) {
                            val e = awaitPointerEvent().changes.firstOrNull { it.id == neer.id } ?: break
                            if (!e.pressed) break
                            e.consume()
                            val i = op(e.position, false) ?: continue
                            if (i == sel.last()) continue
                            if (sel.size >= 2 && sel[sel.size - 2] == i) sel = sel.dropLast(1)
                            else if (i !in sel && buren(sel.last(), i)) sel = sel + i
                            else continue
                            gesleept = true
                            keuze = sel
                        }
                        if (gesleept) dienNu(sel)
                    }
                },
            ),
        ) {
            Canvas(Modifier.fillMaxSize()) {
                val c = size.width / KOL
                fun m(i: Int) = Offset((i % KOL + 0.5f) * c, (i / KOL + 0.5f) * c)
                fun lijn(cellen: List<Int>, k: Color) {
                    cellen.zipWithNext { a, b -> drawLine(k, m(a), m(b), c * 0.2f, StrokeCap.Round) }
                    cellen.forEach { drawCircle(k, c * 0.4f, m(it)) }
                }
                p.woorden.filter { it.woord in gevonden || af }.forEach { lijn(it.cellen, if (it.spangram) geel else groen) }
                hintWoord?.let { if (!af) it.cellen.forEach { i -> drawCircle(groen, c * 0.4f, m(i), style = androidx.compose.ui.graphics.drawscope.Stroke(c * 0.05f)) } }
                lijn(keuze, grijs)
            }
            Column(Modifier.fillMaxSize()) {
                repeat(RIJ) { r ->
                    Row(Modifier.weight(1f)) {
                        repeat(KOL) { k ->
                            val i = r * KOL + k
                            val bezet = i in keuze || af || p.woorden.any { it.woord in gevonden && i in it.cellen }
                            Box(Modifier.weight(1f).fillMaxSize(), Alignment.Center) {
                                Text(p.letters[i], fontWeight = FontWeight.Bold, fontSize = 24.sp, color = if (bezet) Color.White else K.inkt)
                                val rang = hintWoord?.cellen?.indexOf(i) ?: -1
                                if (hintVolgorde && rang >= 0) Text("${rang + 1}", Modifier.align(Alignment.TopEnd).clip(CircleShape).background(groen).widthIn(min = 18.dp), color = Color.White, fontSize = 11.sp, lineHeight = 18.sp, textAlign = TextAlign.Center, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
        }
        if (!af) {
            Tussen(12)
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) {
                Knop(if (hintWoord != null && !hintVolgorde && tegoed > 0) "Toon volgorde" else if (tegoed > 0) "Hint ($tegoed)" else "Hint ${extra.size % 3}/3", { s.doe(zet("h")) }, Modifier.weight(1f), aan = hintKan, vol = false, icoon = Iconen.Idee)
                Knop("Invoeren", { dien(keuze) }, Modifier.weight(1f), aan = keuze.size >= 3, kleur = spelKleur("strengen"))
            }
        }
    }
}
