package nl.jasperkoning.spelkast.spellen

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.boundsInRoot
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import nl.jasperkoning.spelkast.*
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.roundToInt

@Serializable private data class TijdKaart(val titel: String, val jaar: Int)
@Serializable private data class TijdPuzzel(val thema: String? = null, val van: Int, val tot: Int, val kaarten: List<TijdKaart>)

private const val MAX_KAART = 18
private const val KAART_DP = 48f
private const val RAND_DP = 14f

// Zelfde rekenwerk als lib/spellen/tijdlijn-regels.ts.
private fun kaartPunten(p: TijdPuzzel, gok: Int, jaar: Int) = (MAX_KAART * max(0.0, 1 - abs(gok - jaar) / ((p.tot - p.van) * 0.15))).roundToInt()
private fun rang(w: List<Int>): IntArray {
    val r = IntArray(w.size)
    w.indices.sortedWith(compareBy<Int>({ w[it] }, { it })).forEachIndexed { k, i -> r[i] = k }
    return r
}
private fun goedInVolgorde(p: TijdPuzzel, gok: List<Int>): List<Boolean> { val e = rang(p.kaarten.map { it.jaar }); val m = rang(gok); return p.kaarten.indices.map { e[it] == m[it] } }
private fun puntKleur(x: Int) = when { x >= MAX_KAART * 0.8 -> Color(0xFF23875A); x >= MAX_KAART * 0.5 -> Color(0xFFA8841A); x >= MAX_KAART * 0.2 -> Color(0xFFD9701A); else -> Color(0xFFC93A33) }

/** Legt kaarten zo dicht mogelijk bij hun jaar, zonder dat ze over elkaar vallen. */
private fun uitElkaar(ys: List<Float>, min: Float, max: Float, gat: Float): List<Float> {
    val volgorde = ys.indices.sortedBy { ys[it] }
    val uit = ys.toMutableList()
    var vorige = Float.NEGATIVE_INFINITY
    for (i in volgorde) { uit[i] = maxOf(uit[i], vorige + gat, min); vorige = uit[i] }
    var volgende = Float.POSITIVE_INFINITY
    for (i in volgorde.reversed()) { uit[i] = minOf(uit[i], volgende - gat, max); volgende = uit[i] }
    return uit
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun TijdlijnOud(s: DagSpel) {
    val p = remember(s.puzzel) { s.puzzel.als<TijdPuzzel>() }
    val kleur = spelKleur("tijdlijn")
    val gedaan = s.zetten.firstOrNull()?.als<List<Int>>()
    val af = s.klaar || gedaan != null
    val dichtheid = LocalDensity.current
    // De as past met de kaartjes erboven op het scherm, zodat je nooit hoeft te scrollen tijdens het slepen.
    val hoog = (LocalConfiguration.current.screenHeightDp - 340).coerceIn(320, 560).toFloat()
    var gok by remember(p) { mutableStateOf<List<Int?>>(gedaan ?: p.kaarten.map { null }) }
    var keus by remember { mutableStateOf<Int?>(null) }
    var sleep by remember { mutableStateOf<Pair<Int, Int?>?>(null) } // kaart en jaar onder de vinger
    var asVak by remember { mutableStateOf(Rect.Zero) }
    val span = p.tot - p.van
    fun naarY(j: Int) = RAND_DP + (j - p.van).toFloat() / span * (hoog - 2 * RAND_DP)
    fun jaarBij(wortel: Offset): Int? {
        val r = asVak
        val marge = with(dichtheid) { 24.dp.toPx() }
        if (r == Rect.Zero || wortel.y < r.top - marge || wortel.y > r.bottom + marge || wortel.x < r.left - marge || wortel.x > r.right + marge) return null
        val y = with(dichtheid) { (wortel.y - r.top).toDp().value }
        return (p.van + (y - RAND_DP) / (hoog - 2 * RAND_DP) * span).roundToInt().coerceIn(p.van, p.tot)
    }
    fun leg(i: Int, j: Int?) { gok = gok.toMutableList().also { it[i] = j } }
    // Slepen: de plek van de vinger in het hele scherm, opgeteld vanaf waar het slepen begon.
    fun Modifier.sleepbaar(i: Int, wortelStart: () -> Offset): Modifier = if (af) this else this.pointerInput(i, asVak) {
        var vinger = Offset.Zero
        detectDragGestures(
            onDragStart = { o -> vinger = wortelStart() + o; keus = i; sleep = i to jaarBij(vinger) },
            onDrag = { c, d -> c.consume(); vinger += d; sleep = i to jaarBij(vinger) },
            onDragEnd = { jaarBij(vinger)?.let { leg(i, it) }; sleep = null },
            onDragCancel = { sleep = null },
        )
    }

    val toon = gok.mapIndexed { i, j -> if (sleep?.first == i) sleep?.second ?: j else j }
    val liggen = toon.withIndex().filter { it.value != null }.map { it.index to it.value!! }
    val kaartY = uitElkaar(liggen.map { naarY(it.second) - KAART_DP / 2 }, 0f, hoog - KAART_DP, KAART_DP + 6)
    val posVan = liggen.mapIndexed { k, (i, _) -> i to kaartY[k] }.toMap()
    val punten = gedaan?.let { g -> p.kaarten.mapIndexed { i, k -> kaartPunten(p, g[i], k.jaar) } }

    p.thema?.let { Pil("Thema: $it", kleur, Color.White); Tussen(8) }
    if (!af) {
        Klein("Sleep elke kaart naar het jaar waarin je denkt dat het gebeurde, of tik een kaart aan en dan op de lijn.", Modifier.heightIn(min = 44.dp)) // vaste tekst, anders verschuift de lijn onder je vinger
        val open = p.kaarten.indices.filter { gok[it] == null } // blijft staan tijdens het slepen, anders raakt de vinger de kaart kwijt
        if (open.isNotEmpty()) Klein("NOG TE LEGGEN", Modifier.padding(top = 2.dp, bottom = 6.dp))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            open.forEach { i ->
                var plek by remember { mutableStateOf(Offset.Zero) }
                Text(
                    p.kaarten[i].titel,
                    Modifier.onGloballyPositioned { plek = it.positionInRoot() }.alpha(if (sleep?.first == i) 0.4f else 1f).clip(RoundedCornerShape(11.dp)).background(kleur)
                        .then(if (keus == i) Modifier.randje(RoundedCornerShape(11.dp), Color.White, 2.dp) else Modifier)
                        .sleepbaar(i) { plek }.clickable { keus = if (keus == i) null else i }.testTag("tlkaartje").padding(horizontal = 11.dp, vertical = 8.dp),
                    color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp, lineHeight = 16.sp,
                )
            }
        }
    }
    Tussen(10)

    val stap = if (span <= 150) 25 else if (span <= 350) 50 else if (span <= 700) 100 else 200
    Box(
        Modifier.fillMaxWidth().height(hoog.dp).onGloballyPositioned { asVak = it.boundsInRoot() }.testTag("tlas")
            .then(if (af) Modifier else Modifier.pointerInput(keus, gok) { detectTapGestures { o -> val k = keus ?: return@detectTapGestures; jaarBij(asVak.topLeft + o)?.let { leg(k, it); if (gok[k] == null) keus = null } } }),
    ) {
        Box(Modifier.offset(58.dp, 0.dp).width(6.dp).fillMaxSize().clip(RoundedCornerShape(3.dp)).background(kleur.copy(alpha = 0.8f)))
        var j = (ceil(p.van / stap.toDouble()) * stap).toInt()
        while (j <= p.tot) {
            Text("$j", Modifier.offset(0.dp, (naarY(j) - 9).dp).width(50.dp), textAlign = TextAlign.End, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = K.zacht)
            j += stap
        }
        // Stippen op de as en lijntjes naar de kaarten; na afloop ook het echte jaar.
        val papier = K.papier; val zacht = K.zacht
        Canvas(Modifier.fillMaxSize()) {
            val x = 61.dp.toPx()
            liggen.forEach { (i, jaar) ->
                val y = naarY(jaar).dp.toPx(); val kaart = ((posVan[i] ?: 0f) + KAART_DP / 2).dp.toPx()
                drawLine(kleur, Offset(x, y), Offset(80.dp.toPx(), kaart), 2.dp.toPx())
                drawCircle(papier, 9.dp.toPx(), Offset(x, y)); drawCircle(kleur, 7.dp.toPx(), Offset(x, y))
            }
            if (gedaan != null && punten != null) p.kaarten.forEachIndexed { i, k ->
                val y = naarY(k.jaar).dp.toPx(); val kaart = ((posVan[i] ?: 0f) + KAART_DP / 2).dp.toPx()
                drawLine(zacht, Offset(x, y), Offset(80.dp.toPx(), kaart), 2.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 6f)))
                drawCircle(papier, 8.dp.toPx(), Offset(x, y)); drawCircle(puntKleur(punten[i]), 6.dp.toPx(), Offset(x, y))
            }
        }
        liggen.forEach { (i, jaar) ->
            var plek by remember { mutableStateOf(Offset.Zero) }
            val gekozen = keus == i && !af
            Row(
                Modifier.offset { IntOffset(with(dichtheid) { 80.dp.roundToPx() }, with(dichtheid) { (posVan[i] ?: 0f).dp.roundToPx() }) }
                    .fillMaxWidth().padding(end = 80.dp).height(KAART_DP.dp).widthIn(min = 100.dp)
                    .onGloballyPositioned { plek = it.positionInRoot() }
                    .shadow(if (sleep?.first == i) 8.dp else 1.dp, RoundedCornerShape(14.dp)).clip(RoundedCornerShape(14.dp)).background(K.kaart)
                    .randje(RoundedCornerShape(14.dp), if (gekozen || sleep?.first == i) kleur else K.lijn, if (gekozen) 2.dp else 1.dp)
                    .sleepbaar(i) { plek }.clickable(enabled = !af) { keus = if (keus == i) null else i }
                    .semantics { contentDescription = "${p.kaarten[i].titel}, $jaar" }.testTag("tlkaart").padding(start = 12.dp, end = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("$jaar", Modifier.width(46.dp), fontFamily = KopLetter, fontSize = 17.sp, color = if (K.donker) Color(0xFFA9C3E6) else kleur)
                Text(p.kaarten[i].titel, Modifier.weight(1f), fontWeight = FontWeight.SemiBold, fontSize = if (af) 13.sp else 14.sp, lineHeight = 16.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                if (af && punten != null) Text("${p.kaarten[i].jaar} · ${punten[i]}", Modifier.clip(RoundedCornerShape(99.dp)).background(puntKleur(punten[i])).padding(horizontal = 8.dp, vertical = 4.dp), color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
                if (gekozen) {
                    Fijn("−", "Een jaar eerder") { leg(i, (jaar - 1).coerceAtLeast(p.van)) }
                    Fijn("+", "Een jaar later") { leg(i, (jaar + 1).coerceAtMost(p.tot)) }
                }
            }
        }
    }
    Tussen(12)
    if (!af) {
        val vol = gok.none { it == null }
        Knop(if (vol) "Controleer" else "Leg eerst alle kaarten", { s.doe(JsonArray(gok.map { JsonPrimitive(it!!) })) }, Modifier.fillMaxWidth(), aan = vol, kleur = kleur)
    }
}

@Composable
private fun Fijn(teken: String, naam: String, op: () -> Unit) = Box(
    Modifier.padding(start = 4.dp).size(32.dp).clip(RoundedCornerShape(9.dp)).background(K.vak).clickable(onClick = op).semantics { contentDescription = naam },
    Alignment.Center,
) { Text(teken, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp) }
