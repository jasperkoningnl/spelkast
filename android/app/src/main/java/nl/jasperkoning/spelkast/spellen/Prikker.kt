package nl.jasperkoning.spelkast.spellen

import android.content.Context
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculateCentroid
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.graphics.StrokeCap
import kotlinx.coroutines.launch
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.ImageShader
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.graphics.TileMode
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.platform.LocalDensity
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonPrimitive
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import nl.jasperkoning.spelkast.*
import kotlin.math.*

@Serializable private data class PrikPlek(val naam: String, val wat: String, val lat: Double, val lon: Double)
@Serializable private data class Regio(val naam: String, val vak: List<Double>) // west, zuid, oost, noord
@Serializable private data class PrikPuzzel(val kaart: String, val regio: Regio? = null, val plaatsen: List<PrikPlek>)

/** Een kaart is altijd 1000 breed. Zelfde rekenwerk als lib/spellen/kaart-regels.ts. */
@Serializable data class KaartVorm(
    val h: Double, val west: Double, val noord: Double, val sx: Double, val sy: Double, val mercator: Boolean, val land: String,
    val rivier: String? = null, val meer: String? = null, val buren: String? = null, val vlakken: List<JsonArray> = emptyList(),
) {
    private fun merc(lat: Double) = Math.toDegrees(ln(tan(PI / 4 + Math.toRadians(lat) / 2)))
    fun naarKaart(lat: Double, lon: Double) = Offset(((lon - west) * sx).toFloat(), ((if (mercator) merc(noord) - merc(lat) else noord - lat) * sy).toFloat())
    fun vanKaart(p: Offset): Pair<Double, Double> =
        (if (mercator) Math.toDegrees(2 * atan(exp(Math.toRadians(merc(noord) - p.y / sy))) - PI / 2) else noord - p.y / sy) to p.x / sx + west
}

fun afstand(a: Double, b: Double, c: Double, d: Double): Double {
    val h = sin(Math.toRadians(c - a) / 2).pow(2) + cos(Math.toRadians(a)) * cos(Math.toRadians(c)) * sin(Math.toRadians(d - b) / 2).pow(2)
    return 12742 * asin(sqrt(min(1.0, h)))
}
private val MAAT = mapOf("nl" to (5.0 to 45.0), "europa" to (40.0 to 400.0), "wereld" to (120.0 to 1700.0))
private val GEWICHT = listOf(1, 1, 2, 3, 3)
fun prikPunten(kaart: String, km: Double) = MAAT.getValue(kaart).let { (raak, schaal) -> (100 * exp(-max(0.0, km - raak) / schaal)).roundToInt() }
private fun kmTekst(km: Double) = (if (km < 10) "%.1f".format(java.util.Locale.ROOT, km).replace('.', ',') else "%,d".format(java.util.Locale.ROOT, km.roundToInt()).replace(',', '.')) + " km"

private fun pad(d: String, evenOneven: Boolean = false) = PathParser().parsePathString(d).toPath().apply { if (evenOneven) fillType = PathFillType.EvenOdd }
private class Kaart(val vorm: KaartVorm) {
    val land = pad(vorm.land, true)
    val rivier = vorm.rivier?.let { pad(it) }
    val meer = vorm.meer?.let { pad(it, true) }
    val buren = vorm.buren?.let { pad(it) }
    val vlakken = vorm.vlakken.map { it[0].jsonPrimitive.int to pad(it[1].jsonPrimitive.content, true) }
}
// Speelbordstijl, dezelfde kleuren als web/prikker.tsx.
private object Stijl {
    val zee = listOf(Color(0xFF4CB8E6), Color(0xFF1F7FC0))
    val golf = Color.White.copy(alpha = 0.16f)
    val ringen = listOf(0.55f, 0.28f, 0.12f).map { Color.White.copy(alpha = it) }
    val kleuren = listOf(0xFFFFD166, 0xFF8ED88F, 0xFFFF9B7A, 0xFFB6A4FF, 0xFF6FDCCD, 0xFFFFB0CF, 0xFFF4E06D).map { Color(it) }
    val rand = Color(0xFF1D3B4A)
    val sokkel = Color(0xFF1D5A6E)
    val grens = Color(0xFF1D3B4A).copy(alpha = 0.45f)
    val buren = Color(0xFFE8DCC0)
    val rivier = Color(0xFF3DA7DD)
}
private object Kaarten {
    private val klaar = mutableMapOf<String, Kaart>()
    suspend fun haal(c: Context, id: String): Kaart = klaar[id] ?: withContext(Dispatchers.IO) {
        Kaart(json.decodeFromString<Map<String, KaartVorm>>(c.assets.open("kaarten.json").bufferedReader().use { it.readText() }).getValue(id))
    }.also { klaar[id] = it }
}

private class Paar(val nr: Int, val van: Offset, val naar: Offset, val naam: String)
private data class Zicht(val x: Float, val y: Float, val z: Float)

@Composable
fun Prikker(s: DagSpel) {
    val p = remember(s.puzzel) { s.puzzel.als<PrikPuzzel>() }
    val zetten = s.zetten.map { it.als<List<Double>>() }
    val context = LocalContext.current
    var kaart by remember { mutableStateOf<Kaart?>(null) }
    LaunchedEffect(p.kaart) { kaart = Kaarten.haal(context, p.kaart) }
    var toon by remember { mutableStateOf(false) } // het antwoord op de laatste prik staat in beeld
    var midden by remember { mutableStateOf<Offset?>(null) } // waar het vizier op de kaart staat
    val k = kaart ?: return Box(Modifier.fillMaxWidth().height(300.dp)) { Laden(null) {} }
    val af = s.klaar || zetten.size >= p.plaatsen.size
    val nr = if (toon) zetten.size - 1 else zetten.size
    val los = zetten.mapIndexed { i, z -> afstand(z[0], z[1], p.plaatsen[i].lat, p.plaatsen[i].lon).let { it to prikPunten(p.kaart, it) } }
    fun paar(i: Int) = Paar(i + 1, k.vorm.naarKaart(zetten[i][0], zetten[i][1]), k.vorm.naarKaart(p.plaatsen[i].lat, p.plaatsen[i].lon), p.plaatsen[i].naam)
    val paren = if (toon) listOf(paar(nr)) else if (af) zetten.indices.map(::paar) else emptyList()
    val kleur = spelKleur("prikker")

    if (af && !toon) Klein("De open rondjes zijn jouw prikken, de volle de echte plekken.", Modifier.padding(bottom = 8.dp))
    else {
        val plek = p.plaatsen[nr]
        Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
            Pil(p.regio?.naam ?: when (p.kaart) { "nl" -> "Nederland"; "europa" -> "Europa"; else -> "De wereld" }, kleur, Color.White)
            Klein("${nr + 1} van ${p.plaatsen.size}" + when (GEWICHT[nr]) { 1 -> ""; 2 -> ", telt dubbel"; else -> ", telt driedubbel" })
        }
        Kop(if (toon) plek.naam else "Waar ligt ${plek.naam}?", Modifier.padding(top = 8.dp), 27)
        Text(
            if (toon) buildAnnotatedString {
                withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append("${if (los[nr].first < 1) "Precies raak" else kmTekst(los[nr].first) + " ernaast"}, ${los[nr].second} van 100. ") }
                append(plek.wat)
            } else buildAnnotatedString { append("Schuif de kaart tot het kruisje op de plek staat. Tikken brengt je er ook heen.") },
            Modifier.padding(top = 3.dp, bottom = 10.dp).defaultMinSize(minHeight = 44.dp), fontSize = 15.sp, lineHeight = 21.sp,
        )
    }
    val start = p.regio?.vak?.let { (w, z, o, n) -> k.vorm.naarKaart(n, w) to k.vorm.naarKaart(z, o) }
    Landkaart(k, when (p.kaart) { "nl" -> 9f; "europa" -> 14f; else -> 24f }, if (toon || af) null else { { midden = it } }, paren, start)
    Tussen(12)
    when {
        toon -> Knop(if (af) "Bekijk je resultaat" else "Volgende plaats", { toon = false; s.wacht(false) }, Modifier.fillMaxWidth(), kleur = kleur)
        !af -> Knop("Prik hier", {
            val (lat, lon) = k.vorm.vanKaart(midden!!)
            toon = true
            s.wacht(true)
            s.doe(buildJsonArray { add(JsonPrimitive((lat * 1e4).roundToLong() / 1e4)); add(JsonPrimitive((lon * 1e4).roundToLong() / 1e4)) })
        }, Modifier.fillMaxWidth(), aan = midden != null, kleur = kleur)
        else -> p.plaatsen.zip(los).forEachIndexed { i, (plek, uit) ->
            Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                Box(Modifier.size(24.dp).clip(CircleShape).background(kleur), Alignment.Center) { Text("${i + 1}", color = Color.White, fontSize = 13.sp, lineHeight = 16.sp, fontWeight = FontWeight.Bold) }
                Column(Modifier.weight(1f)) { Text(plek.naam, fontWeight = FontWeight.Bold); Klein(plek.wat) }
                Column(horizontalAlignment = Alignment.End) { Text("${uit.second}", fontWeight = FontWeight.Bold); Klein(kmTekst(uit.first)) }
            }
        }
    }
    Text((if (p.kaart == "nl") "Kaart: CBS en Kadaster (CC BY)." else "Kaart: Natural Earth.") + " Plaatsen: Wikipedia en GeoNames.", Modifier.padding(top = 12.dp), color = K.zacht, fontSize = 12.sp, lineHeight = 16.sp)
}

@Composable
private fun Landkaart(k: Kaart, diep: Float, vizier: ((Offset) -> Unit)?, paren: List<Paar>, start: Pair<Offset, Offset>? = null) {
    val hoog = k.vorm.h.toFloat()
    val heel = Zicht(500f, hoog / 2, 1f)
    var v by remember { mutableStateOf(heel) }
    var m by remember { mutableStateOf(IntSize.Zero) }
    val vizierNu by rememberUpdatedState(vizier)
    val metVizier = vizier != null
    LaunchedEffect(v.x, v.y, metVizier) { vizierNu?.invoke(Offset(v.x, v.y)) }
    val glij = rememberCoroutineScope()
    var glijTaak by remember { mutableStateOf<kotlinx.coroutines.Job?>(null) }
    fun breed() = max(1000f, hoog * m.width / m.height) // zo breed is het beeld als de hele kaart past
    fun binnen(n: Zicht): Zicht {
        val z = n.z.coerceIn(1f, diep)
        val w = breed() / z
        val h = w * m.height / m.width
        // Met het vizier mag het midden overal op de kaart staan, anders blijft de kaart in beeld.
        fun klem(x: Float, half: Float, eind: Float) = if (metVizier) x.coerceIn(0f, eind) else if (half * 2 >= eind) eind / 2 else x.coerceIn(half, eind - half)
        return Zicht(klem(n.x, w / 2, 1000f), klem(n.y, h / 2, hoog), z)
    }
    fun e(z: Float) = breed() / z / m.width // kaartmaat van een schermpunt
    fun zoom(f: Float, punt: Offset? = null) {
        val z = (v.z * f).coerceIn(1f, diep)
        val d = if (punt == null) Offset.Zero else (punt - Offset(m.width / 2f, m.height / 2f)) * (e(v.z) - e(z))
        v = binnen(Zicht(v.x + d.x, v.y + d.y, z))
    }
    // Laat bij het antwoord de prik en de echte plek samen zien.
    LaunchedEffect(m, if (paren.size == 1) paren[0].naar else paren.size) {
        if (m.width == 0) return@LaunchedEffect
        val alle = paren.flatMap { listOf(it.van, it.naar) }
        // Begin op het werelddeel, of met de kaart schermvullend: liever wat schuiven dan een smalle strook met veel zee.
        v = if (alle.isEmpty() && start != null) start.let { (a, b) -> binnen(Zicht((a.x + b.x) / 2, (a.y + b.y) / 2, breed() / maxOf(b.x - a.x, (b.y - a.y) * m.width / m.height))) }
        else if (alle.isEmpty()) binnen(heel.copy(z = breed() / minOf(1000f, hoog * m.width / m.height)))
        else {
            val x0 = alle.minOf { it.x }; val x1 = alle.maxOf { it.x }; val y0 = alle.minOf { it.y }; val y1 = alle.maxOf { it.y }
            val w = maxOf((x1 - x0) * 1.7f, (y1 - y0) * 1.7f * m.width / m.height, breed() / (diep / 3))
            binnen(Zicht((x0 + x1) / 2, (y0 + y1) / 2, breed() / w))
        }
    }
    val donker = K.donker
    val dichtheid = LocalDensity.current
    // Een tegel met golfjes, vast op het scherm even groot; hij schuift mee met de kaart.
    val golfjes = remember(dichtheid) {
        with(dichtheid) {
            val b = 26.dp.toPx().roundToInt().coerceAtLeast(1); val h = 14.dp.toPx().roundToInt().coerceAtLeast(1)
            val tegel = ImageBitmap(b, h)
            androidx.compose.ui.graphics.Canvas(tegel).drawPath(
                Path().apply { moveTo(0f, h / 2f); quadraticTo(b / 8f, h / 2f - h * 0.29f, b / 4f, h / 2f); quadraticTo(b * 3 / 8f, h / 2f + h * 0.29f, b / 2f, h / 2f) },
                androidx.compose.ui.graphics.Paint().apply { color = Stijl.golf; style = androidx.compose.ui.graphics.PaintingStyle.Stroke; strokeWidth = 1.2.dp.toPx() },
            )
            tegel
        }
    }
    val rood = spelKleur("scrabble")
    val petrol = spelKleur("prikker")
    val inkt = Color(0xFF12282D)
    val meter = rememberTextMeasurer()
    val pin = remember { PathParser().parsePathString("M0 0C-3 -9 -13 -14 -13 -25A13 13 0 0 1 13 -25C13 -14 3 -9 0 0Z").toPath() }
    Box(Modifier.fillMaxWidth().height((LocalConfiguration.current.screenHeightDp * 0.6f).coerceAtMost(560f).dp).clip(RoundedCornerShape(18.dp)).background(Brush.linearGradient(Stijl.zee))) {
        Canvas(
            Modifier.fillMaxSize().testTag("kaart").onSizeChanged { m = it }.pointerInput(k) {
                awaitEachGesture {
                    val neer = awaitFirstDown()
                    neer.consume()
                    glijTaak?.cancel()
                    var ver = false
                    while (true) {
                        val g = awaitPointerEvent()
                        if (g.changes.any { it.pressed }) {
                            if (g.changes.count { it.pressed } > 1) {
                                ver = true
                                zoom(g.calculateZoom(), g.calculateCentroid(false))
                            } else if ((g.changes.first().position - neer.position).getDistance() > viewConfiguration.touchSlop) ver = true
                            if (ver) { val d = g.calculatePan() * e(v.z); v = binnen(v.copy(x = v.x - d.x, y = v.y - d.y)) }
                            g.changes.forEach { it.consume() }
                        } else {
                            if (!ver) {
                                val q = Offset(v.x, v.y) + (g.changes.first().position - Offset(m.width / 2f, m.height / 2f)) * e(v.z)
                                // Na een tik glijdt de kaart zo dat de getikte plek onder het vizier komt.
                                if (q.x in 0f..1000f && q.y in 0f..hoog && vizierNu != null) glijTaak = glij.launch {
                                    val van = Offset(v.x, v.y)
                                    for (i in 1..12) { val a = i / 12f; val z = 1 - (1 - a) * (1 - a) * (1 - a); v = binnen(v.copy(x = van.x + (q.x - van.x) * z, y = van.y + (q.y - van.y) * z)); kotlinx.coroutines.delay(18) }
                                }
                            }
                            break
                        }
                    }
                }
            },
        ) {
            if (m.width == 0) return@Canvas
            val f = e(v.z)
            fun op(q: Offset) = (q - Offset(v.x, v.y)) / f + Offset(size.width / 2, size.height / 2)
            val tb = golfjes.width.toFloat(); val th = golfjes.height.toFloat()
            val schuif = Offset(((size.width / 2 - v.x / f) % tb + tb) % tb, ((size.height / 2 - v.y / f) % th + th) % th)
            withTransform({ translate(schuif.x - tb, schuif.y - th) }) { drawRect(ShaderBrush(ImageShader(golfjes, TileMode.Repeated, TileMode.Repeated)), size = Size(size.width + 2 * tb, size.height + 2 * th)) }
            withTransform({ translate(size.width / 2, size.height / 2); scale(1 / f, 1 / f, Offset.Zero); translate(-v.x, -v.y) }) {
                fun lijn(dp: Float) = Stroke(dp * density * f, join = androidx.compose.ui.graphics.StrokeJoin.Round, cap = StrokeCap.Round)
                Stijl.ringen.withIndex().reversed().forEach { (i, c) -> drawPath(k.land, c, style = lijn(6f + i * 9f)) }
                k.buren?.let { b -> translate(0f, 3 * density * f) { drawPath(b, Stijl.sokkel) }; drawPath(b, Stijl.buren); drawPath(b, Stijl.rand, style = lijn(1.2f)) }
                translate(0f, 3.5f * density * f) { drawPath(k.land, Stijl.sokkel) }
                if (k.vlakken.isEmpty()) drawPath(k.land, Stijl.kleuren[0])
                k.vlakken.forEach { (c, d) -> drawPath(d, Stijl.kleuren[c % 7]) }
                k.vlakken.forEach { (_, d) -> drawPath(d, Stijl.grens, style = lijn(1f)) }
                drawPath(k.land, Stijl.rand, style = lijn(1.6f))
                k.meer?.let { drawPath(it, Stijl.zee[0]); drawPath(it, Stijl.rand, style = lijn(0.8f)) }
                k.rivier?.let { drawPath(it, Stijl.rivier, style = lijn(1.8f)) }
            }
            paren.forEach { q ->
                val a = op(q.van)
                val b = op(q.naar)
                drawLine(if (donker) Color.White else inkt, a, b, 2.5.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(5.dp.toPx(), 4.dp.toPx())))
                drawCircle(rood, 8.5.dp.toPx(), a); drawCircle(Color.White, 5.5.dp.toPx(), a)
                val r = if (paren.size > 1) 9.dp else 7.dp
                drawCircle(Color.White, (r + 1.5.dp).toPx(), b); drawCircle(petrol, r.toPx(), b)
                val stijl = TextStyle(fontFamily = TekstLetter, fontWeight = FontWeight.Bold, fontSize = if (paren.size > 1) 11.sp else 16.sp)
                val t = meter.measure(if (paren.size > 1) "${q.nr}" else q.naam, stijl)
                if (paren.size > 1) drawText(t, Color.White, b - Offset(t.size.width / 2f, t.size.height / 2f))
                else {
                    val hier = b - Offset(t.size.width / 2f, t.size.height + 9.dp.toPx())
                    drawText(t, Color.White, hier, drawStyle = Stroke(4.dp.toPx(), join = androidx.compose.ui.graphics.StrokeJoin.Round))
                    drawText(t, inkt, hier, drawStyle = androidx.compose.ui.graphics.drawscope.Fill)
                }
            }
            if (metVizier) {
                val c = Offset(size.width / 2, size.height / 2); val d = 1.dp.toPx()
                for ((kl, dik) in listOf(Color.White to 5f, rood to 2.5f)) {
                    drawCircle(kl, 13 * d, c, style = Stroke(dik * d))
                    for ((a, b) in listOf(Offset(0f, -26f) to Offset(0f, -17f), Offset(0f, 17f) to Offset(0f, 26f), Offset(-26f, 0f) to Offset(-17f, 0f), Offset(17f, 0f) to Offset(26f, 0f))) drawLine(kl, c + a * d, c + b * d, dik * d, StrokeCap.Round)
                }
                drawCircle(Color.White, 3.2f * d, c); drawCircle(rood, 2.4f * d, c)
            }
        }
        Column(Modifier.align(Alignment.TopEnd).padding(8.dp), Arrangement.spacedBy(6.dp)) {
            IcoonKnop(Iconen.Plus, "Vergroot", { zoom(1.8f) }, Modifier.clip(CircleShape).background(K.kaart), aan = v.z < diep)
            IcoonKnop(Iconen.Min, "Verklein", { zoom(1 / 1.8f) }, Modifier.clip(CircleShape).background(K.kaart), aan = v.z > 1f)
        }
    }
}
