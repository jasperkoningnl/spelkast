package nl.jasperkoning.spelkast.spellen

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.put
import nl.jasperkoning.spelkast.*
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.roundToInt

/** kleur, dikte, x, y, x, y... op een blad van 1000 bij 1000 */
private typealias Lijn = List<Int>
@Serializable private data class DoekUitslag(val speler: Int, val punten: Int? = null, val gokken: List<String>)
@Serializable private data class Doek(val nr: Int, val door: Int, val woord: String, val lijnen: List<List<Int>>, val uitslag: List<DoekUitslag>)
@Serializable private data class TeTekenen(val nr: Int, val ronde: Int, val keuzes: List<String>)
@Serializable private data class Gok(val tekst: String, val bijna: Boolean)
@Serializable private data class TeRaden(val nr: Int, val door: Int, val lengte: Int, val lijnen: List<List<Int>>, val gokken: List<Gok>)
@Serializable private data class Krabbelaar(val id: Int, val punten: Int, val bezig: Boolean)
@Serializable private data class KrabbelBeeld(
    val rondes: Int, val gestopt: List<Int>, val teken: TeTekenen? = null, val raad: TeRaden? = null, val nogRaden: Int, val galerij: List<Doek>, val spelers: List<Krabbelaar>,
)
@Serializable private data class Klad(val sleutel: String, val keuze: Int, val lijnen: List<List<Int>>)

private val VERF = listOf(0xFF17252A, 0xFFD8352A, 0xFFF08A1D, 0xFFF7CF2E, 0xFF2F9E4F, 0xFF2B7FD4, 0xFF7A45B8, 0xFF8A5A33, 0xFFF59AB5, 0xFFFFFFFF).map { Color(it) }
private val VERFNAAM = listOf("zwart", "rood", "oranje", "geel", "groen", "blauw", "paars", "bruin", "roze", "gum")
private val DIKTE = listOf(8, 20, 48)
private const val VOL = 8800

private fun pad(l: Lijn) = Path().apply {
    moveTo(l[2].toFloat(), l[3].toFloat())
    for (i in 4 until l.size - 2 step 2) quadraticTo(l[i].toFloat(), l[i + 1].toFloat(), (l[i] + l[i + 2]) / 2f, (l[i + 1] + l[i + 3]) / 2f)
    lineTo(l[l.size - 2].toFloat(), l[l.size - 1].toFloat())
}
private fun DrawScope.haal(l: Lijn, p: Path) {
    // Een stip heeft geen lengte, en een lijn zonder lengte tekent niet op elke telefoon.
    if ((4 until l.size).all { l[it] == l[it - 2] }) drawCircle(VERF[l[0]], l[1] / 2f, Offset(l[2].toFloat(), l[3].toFloat()))
    else drawPath(p, VERF[l[0]], style = Stroke(l[1].toFloat(), cap = StrokeCap.Round, join = StrokeJoin.Round))
}

@Composable
private fun Tekening(lijnen: List<Lijn>, modifier: Modifier = Modifier, nu: Lijn? = null) {
    val paden = remember(lijnen) { lijnen.map(::pad) }
    Canvas(modifier.aspectRatio(1f).clip(RoundedCornerShape(14.dp)).background(Color.White).randje(RoundedCornerShape(14.dp)).semantics { contentDescription = "Tekening" }) {
        scale(size.width / 1000, size.width / 1000, Offset.Zero) {
            lijnen.forEachIndexed { i, l -> haal(l, paden[i]) }
            if (nu != null) haal(nu, pad(nu))
        }
    }
}

/** Laat punten weg die op een rechte lijn liggen, dan blijft een tekening licht om te versturen. */
private fun dunner(l: Lijn): Lijn {
    fun x(i: Int) = l[2 + i * 2]
    fun y(i: Int) = l[3 + i * 2]
    val houd = sortedSetOf(0, l.size / 2 - 2)
    fun doe(a: Int, b: Int) {
        val dx = (x(b) - x(a)).toDouble()
        val dy = (y(b) - y(a)).toDouble()
        val len = hypot(dx, dy)
        var ver = 0.0
        var wie = -1
        for (i in a + 1 until b) {
            val d = if (len > 0) abs(dy * (x(i) - x(a)) - dx * (y(i) - y(a))) / len else hypot((x(i) - x(a)).toDouble(), (y(i) - y(a)).toDouble())
            if (d > ver) { ver = d; wie = i }
        }
        if (ver > 2) { houd += wie; doe(a, wie); doe(wie, b) }
    }
    doe(0, l.size / 2 - 2)
    return l.take(2) + houd.flatMap { listOf(x(it), y(it)) }
}

@Composable
fun Krabbel(s: DuelSpel) {
    val b = remember(s.partij) { s.partij.beeld.als<KrabbelBeeld>() }
    var modus by remember { mutableStateOf("") }
    var stop by remember { mutableStateOf(false) }
    var open by remember { mutableStateOf<Int?>(null) }
    val kleur = spelKleur("krabbel")
    fun wie(id: Int) = if (id == s.ik) "Jij" else s.staat.lid(id).naam
    suspend fun stuur(z: JsonObjectBuilder.() -> Unit): Partij? = s.zet(buildJsonObject(z))?.also { s.staat.doe { s.staat.ververs() } }
    BackHandler(modus != "") { modus = "" }
    if (modus == "teken" && b.teken != null) return key(b.teken.nr) { Tekenen(s, b.teken, ::stuur) { modus = "" } }
    if (modus == "raad") return Raden(s, b, ::stuur, ::wie) { modus = "" }
    val gestopt = s.ik in b.gestopt

    Blad(s.staat, "Krabbel", rechts = { if (!s.partij.klaar && !gestopt) IcoonKnop(Iconen.Meer, "Meer", { stop = true }) }) {
        Schuif {
            if (s.partij.klaar) EindUitslag(s)
            else {
                Kaart(vulling = 13.dp) {
                    b.spelers.sortedByDescending { it.punten }.forEach {
                        Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                            Gezicht(s.staat.lid(it.id), 28.dp)
                            Text(wie(it.id), Modifier.weight(1f).padding(start = 10.dp), fontWeight = FontWeight.Bold)
                            Klein(if (it.id in b.gestopt) "gestopt" else if (it.bezig) "bezig" else "klaar")
                            Text("${it.punten}", Modifier.widthIn(min = 44.dp), fontWeight = FontWeight.Bold, textAlign = TextAlign.End)
                        }
                    }
                }
                Tussen(14)
                b.raad?.let { Knop(if (b.nogRaden == 1) "Raad de tekening van ${wie(it.door)}" else "Raad ${b.nogRaden} tekeningen", { modus = "raad" }, Modifier.fillMaxWidth(), kleur = kleur, icoon = Iconen.Loep); Tussen(10) }
                b.teken?.let { Knop(if (b.rondes > 1) "Maak tekening ${it.ronde + 1} van ${b.rondes}" else "Maak je tekening", { modus = "teken" }, Modifier.fillMaxWidth(), vol = b.raad == null, kleur = kleur, icoon = Iconen.Potlood) }
                if (b.raad == null && b.teken == null) Klein(if (gestopt) "Je bent gestopt met deze partij." else "Je bent bij. Zodra iemand tekent, kun je weer raden.")
                Tussen(16)
            }
            if (b.galerij.isNotEmpty()) Kop("Tekeningen", maat = 20)
            b.galerij.reversed().chunked(2).forEach { rij ->
                Row(Modifier.fillMaxWidth().padding(top = 10.dp), Arrangement.spacedBy(14.dp)) {
                    rij.forEach { g ->
                        Column(Modifier.weight(1f).clip(RoundedCornerShape(topStart = 14.dp, topEnd = 14.dp)).clickable(role = Role.Button) { open = g.nr }) {
                            Tekening(g.lijnen, Modifier.fillMaxWidth())
                            Text(g.woord, Modifier.padding(top = 6.dp), fontWeight = FontWeight.Bold)
                            Klein("${wie(g.door)}, ${g.uitslag.count { (it.punten ?: 0) > 0 }} van ${g.uitslag.size} goed")
                        }
                    }
                    if (rij.size == 1) Box(Modifier.weight(1f))
                }
            }
        }
    }
    b.galerij.find { it.nr == open }?.let { g ->
        AlertDialog(
            onDismissRequest = { open = null }, confirmButton = { TextButton({ open = null }) { Text("Sluiten", color = K.inkt) } }, title = { Kop(g.woord, maat = 21) },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    Tekening(g.lijnen, Modifier.fillMaxWidth())
                    Tussen(10)
                    g.uitslag.forEach {
                        Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
                            Gezicht(s.staat.lid(it.speler), 26.dp)
                            Column(Modifier.weight(1f)) { Text(wie(it.speler), color = K.inkt, fontWeight = FontWeight.Bold); if (it.gokken.isNotEmpty()) Klein(it.gokken.joinToString(", ")) }
                            Text(it.punten?.toString() ?: "nog niet", color = K.inkt, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            },
        )
    }
    if (stop) Bevestig("Stoppen met deze partij?", "Je eindigt dan onderaan. Dit kun je niet terugdraaien.", "Stoppen", { stop = false }) { s.staat.doe { stuur { put("soort", "stop") } } }
}

@Composable
private fun Tekenen(s: DuelSpel, t: TeTekenen, stuur: suspend (JsonObjectBuilder.() -> Unit) -> Partij?, terug: () -> Unit) {
    val opslag = s.staat.opslag
    val sleutel = "${s.partij.id}-${t.nr}"
    // Een halve tekening blijft op de telefoon bewaard.
    val klad = remember { opslag.lees("krabbel")?.let { runCatching { json.decodeFromString<Klad>(it) }.getOrNull() }?.takeIf { it.sleutel == sleutel } }
    var keuze by remember { mutableStateOf(klad?.keuze) }
    var lijnen by remember { mutableStateOf(klad?.lijnen ?: emptyList()) }
    var nu by remember { mutableStateOf<Lijn?>(null) }
    var verf by remember { mutableStateOf(0) }
    var dik by remember { mutableStateOf(1) }
    var bezig by remember { mutableStateOf(false) }
    LaunchedEffect(keuze, lijnen) { opslag.bewaar("krabbel", keuze?.let { json.encodeToString(Klad(sleutel, it, lijnen)) }) }
    val kleur = spelKleur("krabbel")
    val k = keuze ?: return Blad(s.staat, "Krabbel", terug = terug) {
        Schuif {
            Kop("Wat ga je tekenen?", maat = 27)
            Klein("Van makkelijk naar lastig. De anderen raden het later. Voor elke speler die het raadt, krijg jij 50 punten. Letters en cijfers tekenen is flauw.", Modifier.padding(top = 6.dp, bottom = 8.dp))
            t.keuzes.forEachIndexed { i, w -> Tussen(8); Kaart(op = { keuze = i }) { Kop(w, maat = 22) } }
        }
    }
    val vol = remember(lijnen) { lijnen.sumOf { it.size } }
    val volNu by rememberUpdatedState(vol)
    val penNu by rememberUpdatedState(verf to DIKTE[dik])
    Blad(s.staat, "Teken: ${t.keuzes[k]}", terug = terug, rechts = {
        if (lijnen.isEmpty()) Box(Modifier.padding(end = 10.dp).clip(CircleShape).background(K.vak).clickable(role = Role.Button) { keuze = null }.padding(horizontal = 13.dp, vertical = 8.dp)) { Text("Ander woord", color = K.zacht, fontSize = 13.sp, fontWeight = FontWeight.Bold) }
    }) {
        Column(Modifier.align(Alignment.CenterHorizontally).widthIn(max = 560.dp).fillMaxWidth().navigationBarsPadding().padding(14.dp), Arrangement.spacedBy(12.dp), Alignment.CenterHorizontally) {
            Tekening(lijnen, Modifier.widthIn(max = (LocalConfiguration.current.screenHeightDp - 270).coerceAtLeast(200).dp).fillMaxWidth().testTag("doek").pointerInput(Unit) {
                fun punt(o: Offset) = listOf(o.x, o.y).map { (it / size.width * 1000).roundToInt().coerceIn(0, 1000) }
                awaitEachGesture {
                    val neer = awaitFirstDown()
                    neer.consume()
                    if (volNu > VOL) { s.staat.melding = "Je papier is vol. Haal een lijn weg of lever hem in."; return@awaitEachGesture }
                    val l = (listOf(penNu.first, penNu.second) + punt(neer.position)).toMutableList()
                    nu = l + l.takeLast(2)
                    while (true) {
                        val e = awaitPointerEvent().changes.firstOrNull { it.id == neer.id } ?: break
                        for (o in e.historical.map { it.position } + e.position) {
                            val (a, c) = punt(o)
                            if (hypot((a - l[l.size - 2]).toFloat(), (c - l[l.size - 1]).toFloat()) >= 5 && volNu + l.size < VOL + 150) { l += a; l += c }
                        }
                        if (l.size > 4) nu = l.toList()
                        if (!e.pressed) break
                        e.consume()
                    }
                    nu = null
                    lijnen = lijnen + listOf(if (l.size < 6) l + l.takeLast(2) else dunner(l))
                }
            }, nu)
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(3.dp)) {
                VERF.forEachIndexed { i, v ->
                    val aan = verf == i
                    Box(Modifier.weight(1f).height(46.dp).clickable(role = Role.RadioButton) { verf = i }.semantics { selected = aan; contentDescription = VERFNAAM[i] }, Alignment.Center) {
                        Box(Modifier.fillMaxWidth().widthIn(max = 36.dp).aspectRatio(1f).then(if (aan) Modifier.randje(CircleShape, K.inkt, 3.dp).padding(5.dp) else Modifier.padding(1.dp)).clip(CircleShape).background(v).randje(CircleShape, Color(0x4012282D)), Alignment.Center) {
                            if (i == 9) Text("gum", color = Color(0xFF12282D), fontSize = 9.sp, lineHeight = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1, softWrap = false)
                        }
                    }
                }
            }
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                DIKTE.indices.forEach { i ->
                    Box(Modifier.size(44.dp, 48.dp).clip(RoundedCornerShape(12.dp)).background(if (dik == i) K.vak else Color.Transparent).clickable(role = Role.RadioButton) { dik = i }.semantics { selected = dik == i; contentDescription = listOf("dun", "gewoon", "dik")[i] }, Alignment.Center) {
                        Box(Modifier.size((6 + i * 8).dp).clip(CircleShape).background(K.inkt))
                    }
                }
                IcoonKnop(Iconen.Ongedaan, "Laatste lijn weg", { lijnen = lijnen.dropLast(1) }, aan = lijnen.isNotEmpty())
                Knop(if (bezig) "Bezig" else "Klaar", {
                    bezig = true
                    s.staat.doe {
                        val na = stuur { put("soort", "teken"); put("nr", t.nr); put("keuze", k); put("lijnen", json.encodeToJsonElement(lijnen)) }
                        if (na != null) { opslag.bewaar("krabbel", null); terug() } else bezig = false
                    }
                }, Modifier.weight(1f).padding(start = 6.dp), aan = lijnen.isNotEmpty() && !bezig, kleur = kleur)
            }
        }
    }
}

@Composable
private fun Raden(s: DuelSpel, b: KrabbelBeeld, stuur: suspend (JsonObjectBuilder.() -> Unit) -> Partij?, wie: (Int) -> String, terug: () -> Unit) {
    var tekst by remember { mutableStateOf("") }
    var bezig by remember { mutableStateOf(false) }
    var net by remember { mutableStateOf<Int?>(null) } // deze tekening is zojuist afgelopen
    val kleur = spelKleur("krabbel")
    val groot = Modifier.fillMaxWidth()
    b.galerij.find { it.nr == net }?.let { g ->
        val punten = g.uitslag.first { it.speler == s.ik }.punten ?: 0
        return Blad(s.staat, "Krabbel", terug = terug) {
            Schuif {
                Tekening(g.lijnen, groot)
                Kop(if (punten > 0) "Goed, ${g.woord}!" else "Het was ${g.woord}", Modifier.padding(top = 14.dp), 27)
                Klein(if (punten > 0) "$punten punten voor jou en 50 voor ${wie(g.door)}." else "Volgende keer beter. ${wie(g.door)} krijgt ook niets.", Modifier.padding(top = 4.dp, bottom = 16.dp))
                Knop(if (b.raad != null) "Volgende tekening" else "Verder", { net = null; if (b.raad == null) terug() }, Modifier.fillMaxWidth(), kleur = kleur)
            }
        }
    }
    val r = b.raad ?: return Blad(s.staat, "Krabbel", terug = terug) { Schuif { Klein("Er valt nu niets te raden."); Tussen(12); Knop("Terug naar de partij", terug, Modifier.fillMaxWidth(), vol = false) } }
    fun doe(soort: String) {
        if (bezig || (soort == "raad" && tekst.isBlank())) return
        bezig = true
        s.staat.doe {
            val na = stuur { put("soort", soort); put("nr", r.nr); put("tekst", tekst) }?.beeld?.als<KrabbelBeeld>()
            bezig = false
            if (na == null) return@doe
            tekst = ""
            if (na.galerij.any { it.nr == r.nr }) { s.staat.melding = null; net = r.nr }
            else s.staat.melding = if (na.raad?.gokken?.lastOrNull()?.bijna == true) "Bijna!" else "Dat is het niet"
        }
    }
    val over = 3 - r.gokken.size
    Blad(s.staat, "Van ${wie(r.door)}", terug = terug, rechts = { Klein("nog $over ${if (over == 1) "gok" else "gokken"}", Modifier.padding(end = 18.dp)) }) {
        Schuif {
            Tekening(r.lijnen, groot)
            Row(Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 6.dp).semantics { contentDescription = "${r.lengte} letters" }, Arrangement.spacedBy(4.dp, Alignment.CenterHorizontally)) {
                val letters = tekst.filter { !it.isWhitespace() }
                repeat(r.lengte) { i ->
                    Column(Modifier.weight(1f, false).widthIn(max = 26.dp).fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(letters.getOrNull(i)?.uppercase() ?: " ", fontSize = 19.sp, lineHeight = 28.sp, fontWeight = FontWeight.Bold, maxLines = 1, softWrap = false)
                        Box(Modifier.fillMaxWidth().height(3.dp).background(K.zacht))
                    }
                }
            }
            if (r.gokken.isNotEmpty()) Klein(r.gokken.joinToString(", ") { it.tekst + if (it.bijna) " (bijna)" else "" }, Modifier.fillMaxWidth().padding(bottom = 4.dp), uitlijnen = TextAlign.Center)
            Veld(tekst, { tekst = it.take(40) }, "Wat is het? ${r.lengte} letters", klaar = { doe("raad") })
            Tussen(12)
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(10.dp)) {
                Knop("Weet ik niet", { doe("opgeven") }, Modifier.weight(1f), aan = !bezig, vol = false)
                Knop("Raad", { doe("raad") }, Modifier.weight(1f), aan = tekst.isNotBlank() && !bezig, kleur = kleur)
            }
        }
    }
}
