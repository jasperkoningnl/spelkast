package nl.jasperkoning.spelkast.spellen

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import nl.jasperkoning.spelkast.*
import java.net.HttpURLConnection
import java.net.URL
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.roundToInt

// Zoek de verschillen en Wanneer was dit?, met beelden uit het Rijksmuseum (via spelkamer.eu).

/** Laadt een beeld van de eigen server en houdt de laatste in het geheugen. */
object Beelden {
    var basis = ""
    private val geheugen = object : LruCache<String, Bitmap>(24 * 1024 * 1024) { override fun sizeOf(k: String, b: Bitmap) = b.byteCount }
    suspend fun haal(pad: String): Bitmap? = geheugen.get(pad) ?: withContext(Dispatchers.IO) {
        runCatching {
            val c = URL(basis + pad).openConnection() as HttpURLConnection
            c.connectTimeout = 15000; c.readTimeout = 30000
            c.inputStream.use { BitmapFactory.decodeStream(it) }
        }.getOrNull()?.also { geheugen.put(pad, it) }
    }
}

@Composable
fun WebBeeld(pad: String, modifier: Modifier = Modifier, schaal: ContentScale = ContentScale.Crop) {
    var b by remember(pad) { mutableStateOf<Bitmap?>(null) }
    var poging by remember(pad) { mutableIntStateOf(0) }
    LaunchedEffect(pad, poging) { b = Beelden.haal(pad) ?: run { kotlinx.coroutines.delay(2000); poging++; null } }
    Box(modifier.background(K.vak), Alignment.Center) {
        b?.let { Image(it.asImageBitmap(), null, Modifier.fillMaxSize(), contentScale = schaal) } ?: Klein("Beeld laden…")
    }
}

private fun bijschrift(titel: String, maker: String, jaar: String, bron: String = "Rijksmuseum") = "$titel${if (maker.isNotEmpty()) ", $maker" else ""}${if (jaar.isNotEmpty()) ", $jaar" else ""}. $bron, vrij te gebruiken."

// ---------- Zoek de verschillen

private const val LEVENS = 3
private const val HINTS = 2
private const val MARGE = 0.025f
@Serializable data class Plek(val x: Float, val y: Float, val w: Float, val h: Float)
@Serializable data class VerschilPuzzel(val id: String, val beelden: List<String>, val titel: String, val maker: String = "", val jaar: String = "", val verhouding: Float, val plekken: List<Plek>)
@Serializable data class VerschilZet(val t: String, val x: Float = 0f, val y: Float = 0f)

private class Loop(val gevonden: Set<Int>, val hints: List<Int>, val mis: Int)
private fun loop(p: VerschilPuzzel, zetten: List<VerschilZet>): Loop {
    val gevonden = mutableSetOf<Int>(); val hints = mutableListOf<Int>(); var mis = 0
    for (z in zetten) {
        if (z.t == "hint") { p.plekken.indices.firstOrNull { it !in gevonden && it !in hints }?.let { hints += it } }
        else {
            val i = p.plekken.indices.firstOrNull { k -> val b = p.plekken[k]; k !in gevonden && z.x >= b.x - MARGE && z.x <= b.x + b.w + MARGE && z.y >= b.y - MARGE && z.y <= b.y + b.h + MARGE }
            if (i != null) gevonden += i else mis++
        }
    }
    return Loop(gevonden, hints, mis)
}

@Composable
fun Verschillen(s: DagSpel) {
    val p = remember(s.puzzel) { s.puzzel.als<VerschilPuzzel>() }
    val zetten = s.zetten.map { it.als<VerschilZet>() }
    val l = loop(p, zetten)
    val af = s.klaar || l.gevonden.size == p.plekken.size || l.mis >= LEVENS
    var flits by remember { mutableStateOf<Offset?>(null) }
    val vervaag = remember { Animatable(0f) }
    LaunchedEffect(flits) { if (flits != null) { vervaag.snapTo(1f); vervaag.animateTo(0f, tween(900)) } }
    val kleur = spelKleur("verschillen")
    val hoog = (LocalConfiguration.current.screenHeightDp * 0.5f - 115f).coerceAtLeast(160f)
    Row(Modifier.fillMaxWidth().padding(bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Pil("${l.gevonden.size} van ${p.plekken.size}", kleur, Color.White)
        Box(Modifier.weight(1f))
        Row(Modifier.semantics { contentDescription = "${LEVENS - l.mis} van $LEVENS levens" }) { repeat(LEVENS) { Text("♥", color = if (it < LEVENS - l.mis) Color(0xFFC93A33) else K.lijn, fontSize = 22.sp) } }
    }
    if (!af) Klein("Tik op een plek die anders is, in welk beeld je wilt. Drie keer mis en je ronde is voorbij.", Modifier.padding(bottom = 8.dp))
    val inkt = K.inkt
    for (i in 0..1) Box(Modifier.fillMaxWidth(), Alignment.Center) {
        Box(
            Modifier.widthIn(max = (hoog * p.verhouding).dp).fillMaxWidth().aspectRatio(p.verhouding).padding(bottom = 8.dp).clip(RoundedCornerShape(12.dp)).testTag("verschil$i")
                .semantics { contentDescription = if (i == 0) "Origineel" else "Bewerkte versie" }
                .pointerInput(af, zetten.size) {
                    if (af) return@pointerInput
                    detectTapGestures { o ->
                        val z = VerschilZet("tik", ((o.x / size.width) * 1e4f).roundToInt() / 1e4f, ((o.y / size.height) * 1e4f).roundToInt() / 1e4f)
                        if (loop(p, zetten + z).mis > l.mis) flits = Offset(z.x, z.y)
                        s.doe(buildJsonObject { put("t", "tik"); put("x", z.x); put("y", z.y) })
                    }
                },
        ) {
            WebBeeld(p.beelden[i], Modifier.fillMaxSize())
            Canvas(Modifier.fillMaxSize()) {
                p.plekken.forEachIndexed { k, b ->
                    val goed = k in l.gevonden; val hint = k in l.hints && !goed
                    if (!goed && !hint && !af) return@forEachIndexed
                    val c = Offset((b.x + b.w / 2) * size.width, (b.y + b.h / 2) * size.height)
                    val r = max(b.w * size.width, b.h * size.height * 0.8f) * 0.6f
                    drawCircle(Color.White, r, c, style = Stroke(6.dp.toPx()))
                    drawCircle(if (goed) Color(0xFF23875A) else if (af) Color(0xFFD9701A) else inkt, r, c, style = Stroke(3.5.dp.toPx(), pathEffect = if (hint) PathEffect.dashPathEffect(floatArrayOf(8f, 8f)) else null))
                }
                flits?.let { f -> if (vervaag.value > 0f) { val c = Offset(f.x * size.width, f.y * size.height); val d = 12.dp.toPx(); for (t in listOf(Color.White to 7.dp.toPx(), Color(0xFFC93A33) to 4.dp.toPx())) { drawLine(t.first.copy(alpha = vervaag.value), c + Offset(-d, -d), c + Offset(d, d), t.second); drawLine(t.first.copy(alpha = vervaag.value), c + Offset(d, -d), c + Offset(-d, d), t.second) } } }
            }
        }
    }
    if (!af) Knop("Hint (${HINTS - l.hints.size} over, kost punten)", { s.doe(buildJsonObject { put("t", "hint") }) }, Modifier.fillMaxWidth().padding(top = 4.dp), vol = false, aan = l.hints.size < HINTS && l.hints.size + l.gevonden.size < p.plekken.size)
    else Klein(if (l.gevonden.size == p.plekken.size) "Alles gevonden." else "De oranje rondjes had je nog niet gevonden.", Modifier.padding(top = 6.dp))
    Klein(bijschrift(p.titel, p.maker, p.jaar), Modifier.padding(top = 12.dp))
}

// ---------- Wanneer was dit?

private const val VANAF = 1850
private const val TOT = 2000
@Serializable data class JaarFoto(val beeld: String, val titel: String, val maker: String = "", val jaar: Int, val bron: String = "Rijksmuseum")
@Serializable data class JaarPuzzel(val id: String, val fotos: List<JaarFoto>)
private fun jaarPunten(gok: Int, jaar: Int) = (100 * exp(-abs(gok - jaar) / 12.0)).roundToInt()

@Composable
fun Jaartal(s: DagSpel) {
    val p = remember(s.puzzel) { s.puzzel.als<JaarPuzzel>() }
    val zetten = s.zetten.map { (it as JsonPrimitive).content.toInt() }
    var toon by remember { mutableStateOf(false) }
    var gok by remember { mutableIntStateOf(1920) }
    val af = s.klaar || zetten.size >= p.fotos.size
    val kleur = spelKleur("jaartal")
    if (af && !toon) {
        p.fotos.forEachIndexed { i, f ->
            Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                WebBeeld(f.beeld, Modifier.size(72.dp, 54.dp).clip(RoundedCornerShape(8.dp)))
                Column(Modifier.weight(1f)) { Text("${f.jaar}", fontWeight = FontWeight.Bold); Klein(f.titel); Klein("Jij: ${zetten[i]}, ${abs(zetten[i] - f.jaar)} jaar ernaast") }
                Text("${jaarPunten(zetten[i], f.jaar)}", fontWeight = FontWeight.Bold)
            }
        }
        Klein("Foto's: Rijksmuseum, vrij te gebruiken.", Modifier.padding(top = 10.dp))
        return
    }
    val nr = if (toon) zetten.size - 1 else minOf(zetten.size, p.fotos.size - 1)
    val f = p.fotos[nr]
    Pil("Foto ${nr + 1} van ${p.fotos.size}", kleur, Color.White)
    Tussen(8)
    WebBeeld(f.beeld, Modifier.fillMaxWidth().heightIn(max = (LocalConfiguration.current.screenHeightDp * 0.56f).dp).aspectRatio(4f / 3f).clip(RoundedCornerShape(12.dp)).background(Color.Black).testTag("jaarfoto"), ContentScale.Fit)
    Tussen(12)
    if (toon) {
        val m = abs(zetten[nr] - f.jaar)
        Kop("${f.jaar}", maat = 34)
        Text("${if (m == 0) "Precies goed" else "$m jaar ernaast"}, ${jaarPunten(zetten[nr], f.jaar)} van 100. Jij zei ${zetten[nr]}.", fontWeight = FontWeight.Bold)
        Klein(bijschrift(f.titel, f.maker, "", f.bron), Modifier.padding(top = 6.dp))
        Tussen(12)
        Knop(if (zetten.size >= p.fotos.size) "Bekijk je resultaat" else "Volgende foto", { toon = false; s.wacht(false) }, Modifier.fillMaxWidth(), kleur = kleur)
    } else {
        Text("$gok", Modifier.fillMaxWidth().semantics { contentDescription = "Jaartal $gok" }, textAlign = TextAlign.Center, fontFamily = KopLetter, fontWeight = FontWeight.ExtraBold, fontSize = 52.sp)
        Slider(gok.toFloat(), { gok = it.roundToInt() }, valueRange = VANAF.toFloat()..TOT.toFloat(), modifier = Modifier.testTag("jaarschuif"), colors = SliderDefaults.colors(thumbColor = kleur, activeTrackColor = kleur, inactiveTrackColor = K.lijn, activeTickColor = Color.Transparent, inactiveTickColor = Color.Transparent))
        Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween) { listOf(VANAF, 1900, 1950, TOT).forEach { Klein("$it") } }
        Row(Modifier.fillMaxWidth().padding(top = 10.dp), Arrangement.spacedBy(8.dp)) { listOf(-10, -1, 1, 10).forEach { d -> Knop(if (d > 0) "+$d" else "−${-d}", { gok = (gok + d).coerceIn(VANAF, TOT) }, Modifier.weight(1f), vol = false) } }
        Tussen(12)
        Knop("Raad $gok", { toon = true; s.wacht(true); s.doe(JsonPrimitive(gok)) }, Modifier.fillMaxWidth(), kleur = kleur)
    }
}
