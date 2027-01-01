package nl.jasperkoning.spelkast.spellen

import android.media.AudioAttributes
import android.media.MediaPlayer
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.jsonPrimitive
import nl.jasperkoning.spelkast.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import kotlinx.coroutines.isActive

object Geluiden {
    var basis = ""
    /** Extra zoekwoorden per antwoord, van de server. Leeg als ze (nog) niet binnen zijn. */
    var zoek: Map<String, List<String>> = emptyMap()
    suspend fun haalZoek() {
        if (zoek.isNotEmpty() || basis.isEmpty()) return
        zoek = withContext(Dispatchers.IO) {
            runCatching {
                val tekst = (java.net.URL(basis.trimEnd('/') + "/geluiden/zoek.json").openConnection() as java.net.HttpURLConnection)
                    .apply { connectTimeout = 8_000; readTimeout = 10_000 }.inputStream.bufferedReader().use { it.readText() }
                json.decodeFromString<Map<String, List<String>>>(tekst)
            }.getOrDefault(emptyMap())
        }
    }
}

private val LOS = setOf("een", "de", "het", "in", "op", "van", "die", "dat", "met", "bij", "en")
/** Losse woorden zonder accenten en lidwoorden. */
internal fun woordjes(t: String): List<String> =
    java.text.Normalizer.normalize(t.lowercase(), java.text.Normalizer.Form.NFD).replace(Regex("\\p{M}+"), "").split(Regex("[^a-z]+")).filter { it.isNotEmpty() && it !in LOS }

/** Zoek antwoorden bij wat iemand typt, op de woorden van het antwoord en op zoekwoorden. Zelfde regels als op de server. */
internal fun zoekGeluid(tekst: String, lijst: List<String>, zoek: Map<String, List<String>>, max: Int = 6): List<String> {
    val vraag = woordjes(tekst)
    if (vraag.isEmpty()) return emptyList()
    fun score(a: String): Double {
        val eigen = woordjes(a); val extra = (zoek[a] ?: emptyList()).flatMap { woordjes(it) }
        var t = 0.0
        for (q in vraag) {
            fun pas(w: String) = if (w == q) 4.0 else if (w.startsWith(q)) 3.0 else if (q.length >= 3 && w.contains(q)) 1.0 else 0.0
            // Een woord uit het antwoord zelf telt zwaarder dan een zoekwoord.
            val best = maxOf(0.0, eigen.maxOfOrNull { pas(it).let { p -> if (p > 0) p + 1 else 0.0 } } ?: 0.0, extra.maxOfOrNull { pas(it).let { p -> if (p > 0) p - 0.5 else 0.0 } } ?: 0.0)
            t += if (best == 0.0) -1.0 else best // een woord dat nergens past, kost iets maar sluit niet uit
        }
        return t
    }
    return lijst.map { it to score(it) }.filter { it.second > 0.0 }.sortedWith(compareBy({ -it.second }, { it.first.length })).take(max).map { it.first }
}

// Raad het geluid: eerst 1 seconde, na een fout of overslaan 2, 4 en 8. Typ en kies uit de lijst.
private val STAPPEN = listOf(1, 2, 4, 8)
private val STAPPUNTEN = listOf(20, 14, 9, 5)
@Serializable data class GeluidVraag(val antwoord: String, val titel: String, val maker: String = "", val licentie: String, val bron: String, val bestand: String, val buren: List<String> = emptyList())
@Serializable data class GeluidPuzzel(val id: String, val lijst: List<String>, val geluiden: List<GeluidVraag>)
private data class Verloop(val pogingen: List<String>, val goed: Boolean, val klaar: Boolean)

private fun verloop(p: GeluidPuzzel, zetten: List<String>): List<Verloop> {
    val uit = mutableListOf<Verloop>(); var i = 0
    for (g in p.geluiden) {
        val pog = mutableListOf<String>(); var goed = false
        while (i < zetten.size && pog.size < STAPPEN.size && !goed) { pog += zetten[i]; goed = zetten[i] == g.antwoord; i++ }
        val v = Verloop(pog, goed, goed || pog.size == STAPPEN.size); uit += v
        if (!v.klaar) break
    }
    return uit
}
private fun punten(v: Verloop) = if (v.goed) STAPPUNTEN[v.pogingen.size - 1] else 0
private fun seconden(n: Int) = if (n == 1) "1 seconde" else "$n seconden"

private fun geluidBron(g: GeluidVraag) =
    if (g.licentie == "Public Domain") "\"${g.titel}\", ${g.bron}, publiek domein." else "\"${g.titel}\" door ${g.maker.ifEmpty { "onbekend" }}, ${g.bron}, CC BY 3.0."

@Composable
private fun Afspeler(bestand: String, kleur: Color, maat: Dp = 112.dp, tot: Int? = null) {
    var speelt by remember(bestand, tot) { mutableStateOf(false) }
    var pos by remember(bestand, tot) { mutableFloatStateOf(0f) }
    val speler = remember(bestand) { arrayOfNulls<MediaPlayer>(1) }
    DisposableEffect(bestand) { onDispose { runCatching { speler[0]?.release() }; speler[0] = null } }
    LaunchedEffect(bestand, tot) { runCatching { speler[0]?.let { if (it.isPlaying) it.pause() } } }
    LaunchedEffect(speelt) {
        while (speelt && isActive) {
            val m = speler[0]
            val t = runCatching { (m?.currentPosition ?: 0) / 1000f }.getOrDefault(0f)
            pos = t
            if (tot != null && t >= tot) { runCatching { m?.pause() }; speelt = false }
            delay(30)
        }
    }
    val klein = maat < 80.dp
    val vak = K.vak; val papier = K.papier
    val golf = rememberInfiniteTransition(label = "golf").animateFloat(0f, 1f, infiniteRepeatable(tween(1600), RepeatMode.Restart), label = "g")
    val speel = {
        val oud = speler[0]
        if (speelt && oud != null) {
            runCatching { oud.pause(); oud.seekTo(0) }; speelt = false
        } else {
            runCatching {
                val m = oud ?: MediaPlayer().also { mp ->
                    mp.setAudioAttributes(AudioAttributes.Builder().setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).setUsage(AudioAttributes.USAGE_GAME).build())
                    mp.setDataSource(Geluiden.basis.trimEnd('/') + bestand)
                    mp.setOnCompletionListener { speelt = false }
                    speler[0] = mp
                }
                if (oud == null) {
                    m.setOnPreparedListener { it.start(); speelt = true }
                    m.prepareAsync()
                } else { m.seekTo(0); m.start(); speelt = true }
            }.onFailure { speelt = false }
        }
    }
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.size(maat), contentAlignment = Alignment.Center) {
            if (speelt && !klein) Canvas(Modifier.fillMaxSize()) {
                listOf(golf.value, (golf.value + 0.5f) % 1f).forEach { t ->
                    drawCircle(kleur.copy(alpha = 0.7f * (1 - t)), radius = size.minDimension / 2 * (1 + 0.6f * t), style = Stroke(3.dp.toPx()))
                }
            }
            Box(
                Modifier.size(maat).clip(CircleShape).background(kleur).clickable(role = Role.Button) { speel() }
                    .semantics { contentDescription = if (speelt) "Stop geluid" else if (tot != null) "Speel ${seconden(tot)} af" else "Speel geluid af" }.testTag(if (klein) "geluidklein" else "geluidknop"),
                contentAlignment = Alignment.Center,
            ) {
                Canvas(Modifier.size(maat * 0.42f)) {
                    val w = size.width
                    if (speelt) drawRoundRect(Color.White, Offset(w * 0.2f, w * 0.2f), androidx.compose.ui.geometry.Size(w * 0.6f, w * 0.6f), androidx.compose.ui.geometry.CornerRadius(w * 0.08f))
                    else drawPath(Path().apply { moveTo(w * 0.3f, w * 0.18f); lineTo(w * 0.3f, w * 0.82f); lineTo(w * 0.84f, w * 0.5f); close() }, Color.White)
                }
            }
        }
        if (tot != null) {
            Tussen(10)
            Canvas(Modifier.widthIn(max = 360.dp).fillMaxWidth().height(10.dp).clip(RoundedCornerShape(5.dp))) {
                val w = size.width
                drawRect(vak)
                drawRect(kleur.copy(alpha = 0.3f), size = androidx.compose.ui.geometry.Size(w * tot / 8f, size.height))
                drawRect(kleur, size = androidx.compose.ui.geometry.Size(w * minOf(pos, tot.toFloat()) / 8f, size.height))
                for (s in STAPPEN) if (s < 8) drawLine(papier, Offset(w * s / 8f, 0f), Offset(w * s / 8f, size.height), 2.dp.toPx())
            }
        }
    }
}

@Composable
fun Geluid(s: DagSpel) {
    val p = remember(s.puzzel) { s.puzzel.als<GeluidPuzzel>() }
    val zetten = s.zetten.map { it.jsonPrimitive.content }
    val kleur = spelKleur("geluid")
    var toon by remember { mutableStateOf(false) }
    var tekst by remember { mutableStateOf("") }
    var zoek by remember { mutableStateOf(Geluiden.zoek) }
    LaunchedEffect(Unit) { Geluiden.haalZoek(); zoek = Geluiden.zoek }
    val per = verloop(p, zetten)
    val af = s.klaar || (per.size == p.geluiden.size && per.all { it.klaar })
    if (af && !toon) {
        p.geluiden.forEachIndexed { i, g ->
            val v = per.getOrNull(i)
            Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                Afspeler(g.bestand, kleur, 44.dp)
                Column(Modifier.weight(1f)) {
                    Text(g.antwoord, fontWeight = FontWeight.Bold)
                    Klein(if (v?.goed == true) "Na ${seconden(STAPPEN[v.pogingen.size - 1])}" else "Niet geraden")
                    Text(geluidBron(g), color = K.zacht, fontSize = 11.sp, lineHeight = 14.sp)
                }
                Text("${v?.let(::punten) ?: 0}", fontWeight = FontWeight.Bold)
            }
        }
        return
    }
    val open = per.indexOfFirst { !it.klaar }.let { if (it < 0) per.size else it }
    val nr = minOf(p.geluiden.size - 1, if (toon) maxOf(0, open - 1) else open)
    val g = p.geluiden[nr]
    val nu = per.getOrNull(nr) ?: Verloop(emptyList(), false, false)
    val stap = minOf(nu.pogingen.size, STAPPEN.size - 1)
    val tot = if (nu.klaar) 8 else STAPPEN[stap]
    fun zet(z: String) {
        val na = verloop(p, zetten + z).getOrNull(nr)
        tekst = ""
        if (na?.klaar == true) { toon = true; s.wacht(true) }
        s.doe(JsonPrimitive(z))
    }
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Pil("Geluid ${nr + 1} van ${p.geluiden.size}", kleur, Color.White)
        Spacer(Modifier.weight(1f))
        Klein(if (nu.klaar) "Hele geluid" else "${seconden(tot)}, poging ${stap + 1} van ${STAPPEN.size}")
    }
    Column(Modifier.fillMaxWidth().padding(top = 18.dp, bottom = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Afspeler(g.bestand, kleur, tot = tot)
    }
    nu.pogingen.forEach { z ->
        val goed = z == g.antwoord; val buur = !goed && z in g.buren
        Row(
            Modifier.fillMaxWidth().padding(top = 6.dp).clip(RoundedCornerShape(12.dp)).background(if (goed) Color(0xFF23875A) else K.kaart)
                .then(if (goed) Modifier else Modifier.border(if (buur) 2.dp else 1.dp, if (buur) Color(0xFFD9701A) else K.lijn, RoundedCornerShape(12.dp)))
                .padding(horizontal = 12.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(z.ifEmpty { "Overgeslagen" }, Modifier.weight(1f), fontWeight = if (z.isEmpty()) FontWeight.Normal else FontWeight.Bold,
                color = if (goed) Color.White else if (z.isEmpty() || !buur) K.zacht else K.inkt,
                textDecoration = if (!goed && z.isNotEmpty()) androidx.compose.ui.text.style.TextDecoration.LineThrough else null)
            if (buur) Text("in de buurt", color = if (K.donker) Color(0xFFF0A050) else Color(0xFFB8650A), fontSize = 13.sp, fontWeight = FontWeight.Bold)
        }
    }
    Tussen(12)
    if (nu.klaar) {
        Text(if (nu.goed) "Goed, ${punten(nu)} punten." else "Helaas, het was ${g.antwoord.lowercase()}.", fontWeight = FontWeight.Bold)
        Text(geluidBron(g), Modifier.padding(top = 6.dp), color = K.zacht, fontSize = 12.sp)
        Tussen(12)
        Knop(if (nr >= p.geluiden.size - 1) "Bekijk je resultaat" else "Volgend geluid", { toon = false; s.wacht(false) }, Modifier.fillMaxWidth(), kleur = kleur)
    } else {
        val gekozen = p.lijst.firstOrNull { it == tekst }
        val tips = if (gekozen != null) emptyList() else zoekGeluid(tekst, p.lijst, zoek)
        nl.jasperkoning.spelkast.Veld(tekst, { tekst = it }, "Wat hoor je?", Modifier.testTag("geluidveld"), klaar = { if (gekozen != null) zet(gekozen) else if (tips.isNotEmpty()) tekst = tips[0] })
        if (tips.isNotEmpty()) Column(Modifier.fillMaxWidth().padding(top = 6.dp).clip(RoundedCornerShape(14.dp)).background(K.kaart).border(1.dp, K.lijn, RoundedCornerShape(14.dp))) {
            tips.forEachIndexed { i, a ->
                if (i > 0) Box(Modifier.fillMaxWidth().height(1.dp).background(K.lijn))
                Text(a, Modifier.fillMaxWidth().clickable(role = Role.Button) { tekst = a }.padding(horizontal = 14.dp, vertical = 12.dp), fontWeight = FontWeight.SemiBold)
            }
        }
        Row(Modifier.fillMaxWidth().padding(top = 10.dp), Arrangement.spacedBy(8.dp)) {
            Knop(if (stap < STAPPEN.size - 1) "Sla over (+${STAPPEN[stap + 1] - STAPPEN[stap]} s)" else "Geef op", { zet("") }, Modifier.weight(1f), vol = false)
            Knop("Raad", { gekozen?.let { zet(it) } }, Modifier.weight(1f), kleur = kleur, aan = gekozen != null)
        }
        if (tekst.isEmpty()) Klein("Typ een paar letters en kies uit de lijst. Fout of overslaan geeft een langer stuk.", Modifier.padding(top = 8.dp))
    }
}
