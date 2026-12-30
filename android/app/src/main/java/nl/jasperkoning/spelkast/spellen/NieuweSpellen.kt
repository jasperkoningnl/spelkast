package nl.jasperkoning.spelkast.spellen

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import nl.jasperkoning.spelkast.*
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.roundToInt

// Negenbord, Kamertje verhuren, Letterbak en Lijntje. De regels staan op de server (lib/spellen); hier alleen wat het scherm nodig heeft.

private val KRUIS = Color(0xFFC93A33)
private val ROND = Color(0xFF2472BE)

/** Een zet sturen en daarna de stand verversen. */
private fun DuelSpel.stuur(z: JsonObject, bezig: (Boolean) -> Unit, daarna: (Partij) -> Unit = {}) {
    bezig(true)
    staat.doe { try { zet(z)?.let { daarna(it); staat.doe { staat.ververs() } } } finally { bezig(false) } }
}

@Composable
private fun Opgegeven(s: DuelSpel, wie: Int?) { if (wie != null) Klein(if (wie == s.ik) "Je hebt opgegeven." else "${s.staat.lid(wie).naam} heeft opgegeven.", Modifier.padding(bottom = 10.dp)) }

@Composable
private fun Uitleg(tekst: String) = Klein(tekst, Modifier.padding(top = 12.dp))

// ---------- Negenbord

@Serializable data class NegenEinde(val winnaar: Int? = null, val hoe: String = "")
@Serializable data class NegenBeeld(val spelers: List<Int>, val ik: Int, val vakken: List<Int?>, val borden: List<String?>, val volgend: Int? = null, val laatste: Int? = null, val rij: List<Int>? = null, val vrij: List<Int> = emptyList(), val einde: NegenEinde? = null)

private fun DrawScope.teken(w: Int, m: Offset, r: Float, dikte: Float) {
    if (w == 1) drawCircle(ROND, r * 0.62f, m, style = Stroke(dikte))
    else { val d = r * 0.55f; drawLine(KRUIS, m + Offset(-d, -d), m + Offset(d, d), dikte, StrokeCap.Round); drawLine(KRUIS, m + Offset(d, -d), m + Offset(-d, d), dikte, StrokeCap.Round) }
}

@Composable
fun Negenbord(s: DuelSpel) {
    val b = remember(s.partij) { s.partij.beeld.als<NegenBeeld>() }
    val klaar = s.partij.klaar
    var keus by remember(s.partij) { mutableStateOf<Int?>(null) }
    var bezig by remember { mutableStateOf(false) }
    var stop by remember { mutableStateOf(false) }
    val ik = b.ik.coerceAtLeast(0)
    val hij = s.staat.lid(b.spelers[1 - ik]).naam
    val mijn = !klaar && b.vrij.isNotEmpty() && !bezig
    val inkt = K.inkt; val kaart = K.kaart; val lijn = K.lijn; val oranje = spelKleur("top5"); val groen = K.goed
    Blad(s.staat, "Negenbord tegen $hij", rechts = { if (!klaar) IcoonKnop(Iconen.Meer, "Meer", { stop = true }) }) {
        Schuif {
            if (klaar) {
                EindUitslag(s)
                b.einde?.let { e -> if (e.hoe == "opgegeven" && e.winnaar != null) Opgegeven(s, b.spelers.first { it != e.winnaar }) else if (e.hoe.isNotEmpty()) Klein(e.hoe.replaceFirstChar { it.uppercase() } + ".", Modifier.padding(bottom = 10.dp)) }
            }
            else Kop(if (!mijn) "$hij is aan de beurt" else if (keus != null) "Hier zetten?" else if (b.volgend == null) "Je mag op elk open bord" else "Zet op het gemarkeerde bord", Modifier.padding(bottom = 10.dp), 20)
            Row(Modifier.padding(bottom = 10.dp), horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                listOf(ik to "Jij", 1 - ik to hij).forEach { (w, naam) -> Row(verticalAlignment = Alignment.CenterVertically) { Canvas(Modifier.size(20.dp)) { teken(w, center, size.width / 2, size.width * 0.14f) }; Text("  $naam", fontWeight = FontWeight.Bold) } }
            }
            val tik by rememberUpdatedState { v: Int -> if (mijn && v in b.vrij) keus = if (keus == v) null else v }
            Canvas(
                Modifier.align(Alignment.CenterHorizontally).widthIn(max = 460.dp).fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(14.dp)).background(inkt).testTag("negenbord")
                    .semantics { contentDescription = "Negenbord, ${b.borden.count { it == "$ik" }} borden van jou, ${b.borden.count { it == "${1 - ik}" }} van $hij" }
                    .pointerInput(b, mijn) {
                        detectTapGestures { o ->
                            val rand = size.width * 0.016f; val gat = size.width * 0.016f; val bw = (size.width - 2 * rand - 2 * gat) / 3
                            val bx = ((o.x - rand) / (bw + gat)).toInt().coerceIn(0, 2); val by = ((o.y - rand) / (bw + gat)).toInt().coerceIn(0, 2)
                            val cx = (((o.x - rand - bx * (bw + gat)) / bw) * 3).toInt().coerceIn(0, 2); val cy = (((o.y - rand - by * (bw + gat)) / bw) * 3).toInt().coerceIn(0, 2)
                            tik((by * 3 + bx) * 9 + cy * 3 + cx)
                        }
                    },
            ) {
                val rand = size.width * 0.016f; val gat = size.width * 0.016f; val bw = (size.width - 2 * rand - 2 * gat) / 3; val c = bw / 3
                for (bi in 0 until 9) {
                    val o = Offset(rand + (bi % 3) * (bw + gat), rand + (bi / 3) * (bw + gat))
                    val hier = mijn && (b.volgend == bi || (b.volgend == null && b.borden[bi] == null))
                    drawRoundRect(lijn, o, Size(bw, bw), CornerRadius(c * 0.25f))
                    for (ci in 0 until 9) {
                        val v = bi * 9 + ci
                        val co = o + Offset((ci % 3) * c + 1f, (ci / 3) * c + 1f)
                        val achter = when { v == keus -> oranje.copy(alpha = 0.35f); hier && v in b.vrij -> oranje.copy(alpha = 0.12f); v == b.laatste -> inkt.copy(alpha = 0.1f); else -> Color.Transparent }
                        drawRect(kaart, co, Size(c - 2f, c - 2f)); if (achter != Color.Transparent) drawRect(achter, co, Size(c - 2f, c - 2f))
                        val w = b.vakken[v]
                        val m = co + Offset(c / 2 - 1f, c / 2 - 1f)
                        if (w != null) teken(w, m, c / 2, c * 0.1f).also { if (b.borden[bi] != null) drawRect(kaart.copy(alpha = 0.6f), co, Size(c - 2f, c - 2f)) }
                        else if (v == keus) teken(ik, m, c / 2, c * 0.08f)
                    }
                    if (hier) drawRoundRect(oranje, o, Size(bw, bw), CornerRadius(c * 0.25f), style = Stroke(c * 0.1f))
                    if (b.rij?.contains(bi) == true) drawRoundRect(groen, o, Size(bw, bw), CornerRadius(c * 0.25f), style = Stroke(c * 0.12f))
                    b.borden[bi]?.toIntOrNull()?.let { teken(it, o + Offset(bw / 2, bw / 2), bw * 0.42f, bw * 0.08f) }
                }
            }
            if (!klaar) { Tussen(14); Knop(if (mijn) "Zet hier" else "Wacht op $hij", { keus?.let { v -> s.stuur(buildJsonObject { put("soort", "zet"); put("v", v) }, { bezig = it }) } }, Modifier.fillMaxWidth(), aan = mijn && keus != null, kleur = spelKleur("negenbord")) }
            Uitleg("Waar jij zet, bepaalt op welk bord $hij verder moet. Drie gewonnen borden op een rij wint.")
        }
    }
    if (stop) Bevestig("De partij opgeven?", "Dan wint $hij. Dit kun je niet terugdraaien.", "Opgeven", { stop = false }) { s.stuur(buildJsonObject { put("soort", "stop") }, { bezig = it }) }
}

// ---------- Kamertje verhuren

private const val KN = 5
private const val LIGGEND = (KN + 1) * KN
@Serializable data class KamerBeeld(val spelers: List<Int>, val ik: Int, val strepen: List<Int?>, val kamers: List<Int?>, val beurt: Int, val laatste: List<Int> = emptyList(), val laatsteVan: Int? = null, val stand: List<Int>, val gestopt: Int? = null)

private fun lijnEinden(l: Int): Pair<Offset, Offset> = if (l < LIGGEND) { val r = l / KN; val c = l % KN; Offset(c.toFloat(), r.toFloat()) to Offset(c + 1f, r.toFloat()) }
else { val m = l - LIGGEND; val r = m / (KN + 1); val c = m % (KN + 1); Offset(c.toFloat(), r.toFloat()) to Offset(c.toFloat(), r + 1f) }

@Composable
fun Kamertje(s: DuelSpel) {
    val b = remember(s.partij) { s.partij.beeld.als<KamerBeeld>() }
    val klaar = s.partij.klaar
    var keus by remember(s.partij) { mutableStateOf<Int?>(null) }
    var bezig by remember { mutableStateOf(false) }
    var stop by remember { mutableStateOf(false) }
    val ik = b.ik.coerceAtLeast(0)
    val hij = s.staat.lid(b.spelers[1 - ik])
    val mijn = !klaar && b.beurt == ik && !bezig
    // Vaste kleuren: avatarkleuren lijken soms te veel op elkaar.
    val kleur = { i: Int -> if (i == ik) Color(0xFF2472BE) else Color(0xFFD9701A) }
    val inkt = K.inkt; val lijn = K.lijn
    val meter = rememberTextMeasurer()
    val letter = { i: Int -> s.staat.lid(b.spelers[i]).naam.take(1).uppercase() }
    Blad(s.staat, "Kamertje verhuren met ${hij.naam}", rechts = { if (!klaar) IcoonKnop(Iconen.Meer, "Meer", { stop = true }) }) {
        Schuif {
            if (klaar) { EindUitslag(s); Opgegeven(s, b.gestopt) }
            else Kop(if (!mijn) "${hij.naam} is aan de beurt" else if (keus != null) "Deze lijn zetten?" else if (b.laatsteVan == ik && b.laatste.isNotEmpty()) "Kamertje dicht, je mag nog een keer" else "Zet een lijn", Modifier.padding(bottom = 8.dp), 20)
            Row(Modifier.padding(bottom = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                listOf(ik, 1 - ik).forEach { i ->
                    Row(Modifier.weight(1f).clip(RoundedCornerShape(12.dp)).background(K.kaart).randje(RoundedCornerShape(12.dp), kleur(i), 2.dp).padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Gezicht(s.staat.lid(b.spelers[i]), 26.dp); Text(if (i == ik) "  Jij" else "  ${hij.naam}", Modifier.weight(1f), fontWeight = FontWeight.Bold); Text("${b.stand[i]}", fontWeight = FontWeight.ExtraBold, fontSize = 20.sp)
                    }
                }
            }
            val tik by rememberUpdatedState { l: Int -> if (mijn && b.strepen[l] == null) keus = if (keus == l) null else l }
            Canvas(
                Modifier.align(Alignment.CenterHorizontally).widthIn(max = 460.dp).fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(16.dp)).background(K.kaart).testTag("kamerbord")
                    .semantics { contentDescription = "Kamertje verhuren: jij ${b.stand[ik]}, ${hij.naam} ${b.stand[1 - ik]}" }
                    .pointerInput(b, mijn) {
                        detectTapGestures { o ->
                            val m = size.width / (KN + 1f); val x = o.x / m - 0.5f; val y = o.y / m - 0.5f
                            // De dichtstbijzijnde lijn, als die dichtbij genoeg is.
                            val beste = (0 until 2 * LIGGEND).minByOrNull { l -> val (a, z) = lijnEinden(l); hypot(x - (a.x + z.x) / 2, y - (a.y + z.y) / 2) }!!
                            val (a, z) = lijnEinden(beste)
                            if (hypot(x - (a.x + z.x) / 2, y - (a.y + z.y) / 2) < 0.45f) tik(beste)
                        }
                    },
            ) {
                val m = size.width / (KN + 1f)
                fun p(o: Offset) = Offset((o.x + 0.5f) * m, (o.y + 0.5f) * m)
                b.kamers.forEachIndexed { k, w ->
                    if (w == null) return@forEachIndexed
                    drawRoundRect(kleur(w).copy(alpha = 0.85f), p(Offset(k % KN + 0.06f, k / KN + 0.06f)), Size(m * 0.88f, m * 0.88f), CornerRadius(m * 0.08f))
                    val t = meter.measure(letter(w), TextStyle(color = Color.White, fontSize = (m * 0.42f).toSp(), fontWeight = FontWeight.ExtraBold))
                    drawText(t, topLeft = p(Offset(k % KN + 0.5f, k / KN + 0.5f)) - Offset(t.size.width / 2f, t.size.height / 2f))
                }
                for (l in 0 until 2 * LIGGEND) {
                    val (a, z) = lijnEinden(l); val w = b.strepen[l]
                    when {
                        w != null -> drawLine(if (l in b.laatste) kleur(w) else inkt, p(a), p(z), m * if (l in b.laatste) 0.15f else 0.12f, StrokeCap.Round)
                        l == keus -> drawLine(kleur(ik).copy(alpha = 0.7f), p(a), p(z), m * 0.14f, StrokeCap.Round)
                        else -> drawLine(lijn, p(a), p(z), m * 0.05f, StrokeCap.Round, PathEffect.dashPathEffect(floatArrayOf(m * 0.08f, m * 0.1f)))
                    }
                }
                for (i in 0 until (KN + 1) * (KN + 1)) drawCircle(inkt, m * 0.09f, p(Offset((i % (KN + 1)).toFloat(), (i / (KN + 1)).toFloat())))
            }
            if (!klaar) { Tussen(14); Knop(if (mijn) "Zet lijn" else "Wacht op ${hij.naam}", { keus?.let { l -> s.stuur(buildJsonObject { put("soort", "zet"); put("l", l) }, { bezig = it }) } }, Modifier.fillMaxWidth(), aan = mijn && keus != null, kleur = spelKleur("kamertje")) }
            Uitleg("Wie de vierde lijn om een kamertje zet, krijgt het kamertje en mag nog een keer.")
        }
    }
    if (stop) Bevestig("De partij opgeven?", "Dan wint ${hij.naam}. Dit kun je niet terugdraaien.", "Opgeven", { stop = false }) { s.stuur(buildJsonObject { put("soort", "stop") }, { bezig = it }) }
}

// ---------- Letterbak

private const val LN = 4
private fun waarde(w: String) = when { w.length <= 4 -> 1; w.length == 5 -> 2; w.length == 6 -> 3; w.length == 7 -> 5; else -> 11 }
private fun buur(a: Int, b: Int) = a != b && abs(a / LN - b / LN) <= 1 && abs(a % LN - b % LN) <= 1
@Serializable data class BakBeeld(val ander: Int, val letters: List<String>, val begonnen: Boolean, val rest: Long, val klaar: Boolean, val anderKlaar: Boolean = false, val woorden: List<String>, val zijn: List<String>? = null, val punten: Map<String, Int>? = null, val mogelijk: Int = 0, val langste: List<String>? = null, val gestopt: Int? = null)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun Letterbak(s: DuelSpel) {
    val b = remember(s.partij) { s.partij.beeld.als<BakBeeld>() }
    val hij = s.staat.lid(b.ander).naam
    var bezig by remember { mutableStateOf(false) }
    var stop by remember { mutableStateOf(false) }
    var pad by remember { mutableStateOf(listOf<Int>()) }
    var woorden by remember(b.woorden.size) { mutableStateOf(b.woorden) }
    val eind = remember(s.partij) { System.currentTimeMillis() + b.rest }
    var nu by remember { mutableLongStateOf(System.currentTimeMillis()) }
    val loopt = b.begonnen && !b.klaar && !s.partij.klaar
    LaunchedEffect(loopt) { while (loopt) { nu = System.currentTimeMillis(); delay(250) } }
    val rest = (eind - nu).coerceAtLeast(0)
    LaunchedEffect(loopt, rest == 0L) { if (loopt && rest == 0L) s.stuur(buildJsonObject { put("soort", "klaar") }, { bezig = it }) }
    val woord = pad.joinToString("") { b.letters[it] }
    fun voegToe(w: String) {
        pad = emptyList()
        if (w.length < 3) return
        if (w in woorden) { s.staat.melding = "Dat woord had je al"; return }
        if (!Woorden.bevat(w)) { s.staat.melding = "${w.uppercase()} staat niet in de lijst"; return }
        woorden = woorden + w
        s.staat.doe { if (s.zet(buildJsonObject { put("soort", "woord"); put("w", w) }) == null) woorden = woorden - w }
    }
    val titel = "Letterbak met $hij"
    if (!s.partij.klaar && !b.begonnen) {
        Blad(s.staat, titel, rechts = { IcoonKnop(Iconen.Meer, "Meer", { stop = true }) }) {
            Schuif {
                Kop("Drie minuten woorden zoeken", maat = 24)
                Text("Je krijgt een raster van zestien letters. Veeg over letters die elkaar raken, ook schuin, om een woord te maken. Elke letter een keer per woord, minstens drie letters.", Modifier.padding(vertical = 10.dp))
                Text("Woorden die $hij ook vindt, tellen voor geen van jullie. Lange woorden leveren meer op.", Modifier.padding(bottom = 16.dp))
                Knop("Start de klok", { s.stuur(buildJsonObject { put("soort", "start") }, { bezig = it }) }, Modifier.fillMaxWidth(), aan = !bezig, kleur = spelKleur("letterbak"))
            }
        }
    } else if (s.partij.klaar || b.klaar) {
        Blad(s.staat, titel) {
            Schuif {
                if (s.partij.klaar) { EindUitslag(s); Opgegeven(s, b.gestopt) } else { Kaart { Text("Jouw ronde is klaar", fontWeight = FontWeight.Bold); Klein("Je vond ${mv(b.woorden.size, "woord", "woorden")}. Wacht tot $hij ook heeft gespeeld; pas dan zie je wie wint.") }; Tussen(14) }
                Raster(b.letters, emptyList(), Modifier)
                @Composable fun Lijst(l: List<String>, ander: Set<String>) = FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    l.sortedWith(compareByDescending<String> { it.length }.thenBy { it }).forEach { w ->
                        Text(w + if (w in ander) "" else " ${waarde(w)}", Modifier.clip(CircleShape).background(K.vak).padding(horizontal = 10.dp, vertical = 4.dp), fontWeight = FontWeight.Bold, fontSize = 14.sp, textDecoration = if (w in ander) TextDecoration.LineThrough else null, color = if (w in ander) K.zacht else K.inkt)
                    }
                    if (l.isEmpty()) Klein("Geen woorden")
                }
                Kop("Jij" + (b.punten?.get("${s.ik}")?.let { ", $it punten" } ?: ""), Modifier.padding(top = 16.dp, bottom = 6.dp), 20)
                Lijst(b.woorden, b.zijn?.toSet() ?: emptySet())
                b.zijn?.let { z ->
                    Kop(hij + (b.punten?.get("${b.ander}")?.let { ", $it punten" } ?: ""), Modifier.padding(top = 16.dp, bottom = 6.dp), 20)
                    Lijst(z, b.woorden.toSet())
                    Klein("Doorgestreept: allebei gevonden, telt niet.", Modifier.padding(top = 6.dp))
                }
                b.langste?.let { Kop("Er zaten ${b.mogelijk} woorden in", Modifier.padding(top = 16.dp, bottom = 6.dp), 20); Klein("De langste: ${it.joinToString(", ")}") }
            }
        }
    } else {
        Blad(s.staat, titel, rechts = { IcoonKnop(Iconen.Meer, "Meer", { stop = true }) }) {
            Schuif {
                Row(Modifier.padding(bottom = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Kop("${rest / 60000}:${"%02d".format((rest % 60000) / 1000)}", Modifier.weight(1f), 30)
                    Text(mv(woorden.size, "woord", "woorden"), fontWeight = FontWeight.Bold)
                }
                Text(woord.uppercase().ifEmpty { " " }, Modifier.fillMaxWidth().padding(bottom = 8.dp), textAlign = TextAlign.Center, fontFamily = KopLetter, fontWeight = FontWeight.ExtraBold, fontSize = 24.sp, letterSpacing = 2.sp)
                val voeg by rememberUpdatedState { w: String -> voegToe(w) }
                Raster(b.letters, pad, Modifier.pointerInput(Unit) {
                    awaitEachGesture {
                        val eerst = awaitFirstDown()
                        fun vak(o: Offset): Int? { val c = size.width / LN.toFloat(); val fx = o.x / c; val fy = o.y / c; val x = fx.toInt(); val y = fy.toInt(); return if (x !in 0 until LN || y !in 0 until LN || hypot(fx - x - 0.5f, fy - y - 0.5f) > 0.38f) null else y * LN + x }
                        var geveegd = 0
                        vak(eerst.position)?.let { i -> val q = pad; pad = if (q.isNotEmpty() && (i == q.last() || (i !in q && buur(q.last(), i)))) (if (i == q.last()) q else q + i) else listOf(i) }
                        while (true) {
                            val e = awaitPointerEvent(); val c = e.changes.firstOrNull() ?: break
                            if (!c.pressed) break
                            val i = vak(c.position) ?: continue
                            val q = pad
                            when { i == q.lastOrNull() -> {}; q.size > 1 && q[q.size - 2] == i -> pad = q.dropLast(1); i !in q && q.isNotEmpty() && buur(q.last(), i) -> { pad = q + i; geveegd++ } }
                            c.consume()
                        }
                        if (geveegd >= 2 && pad.size >= 3) voeg(pad.joinToString("") { b.letters[it] })
                    }
                })
                Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Knop("Wis", { pad = emptyList() }, Modifier.weight(1f), vol = false)
                    Knop("Voeg toe", { voegToe(woord) }, Modifier.weight(1f), aan = woord.length >= 3, kleur = spelKleur("letterbak"))
                }
                Tussen(14)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    woorden.reversed().forEach { Text(it, Modifier.clip(CircleShape).background(K.vak).padding(horizontal = 10.dp, vertical = 4.dp), fontWeight = FontWeight.Bold, fontSize = 14.sp) }
                }
                Tussen(16)
                Knop("Ik ben klaar", { s.stuur(buildJsonObject { put("soort", "klaar") }, { bezig = it }) }, Modifier.fillMaxWidth(), vol = false)
            }
        }
    }
    if (stop) Bevestig("De partij opgeven?", "Dan wint $hij. Dit kun je niet terugdraaien.", "Opgeven", { stop = false }) { s.stuur(buildJsonObject { put("soort", "stop") }, { bezig = it }) }
}

@Composable
private fun Raster(letters: List<String>, pad: List<Int>, modifier: Modifier) {
    val kleur = spelKleur("letterbak")
    Column(modifier.widthIn(max = 360.dp).fillMaxWidth().testTag("letterbak").semantics { contentDescription = "Letterbak: ${letters.joinToString(" ") { it.uppercase() }}" }, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        letters.chunked(LN).forEachIndexed { r, rij ->
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                rij.forEachIndexed { c, l ->
                    val aan = (r * LN + c) in pad
                    Box(Modifier.weight(1f).aspectRatio(1f).clip(RoundedCornerShape(14.dp)).background(if (aan) kleur else K.kaart), Alignment.Center) {
                        Text(l.uppercase(), fontFamily = KopLetter, fontWeight = FontWeight.ExtraBold, fontSize = 30.sp, color = if (aan) Color.White else K.inkt)
                    }
                }
            }
        }
    }
}

// ---------- Lijntje

@Serializable data class LijnPuzzel(val n: Int, val cijfers: List<List<Int>>, val oplossing: List<Int>)
@Serializable data class LijnZet(val t: String)

private fun raakt(n: Int, a: Int, b: Int) = abs(a - b) == n || (abs(a - b) == 1 && a / n == b / n)
private fun lijnFout(p: LijnPuzzel, pad: List<Int>): String? {
    val cijfer = p.cijfers.associate { it[0] to it[1] }
    val laatste = p.cijfers.maxOf { it[1] }
    if (pad.size != p.n * p.n) return "De lijn gaat nog niet door alle vakken."
    if (pad.toSet().size != pad.size) return "De lijn komt twee keer door hetzelfde vak."
    if (pad.zipWithNext().any { (a, b) -> !raakt(p.n, a, b) }) return "De lijn springt."
    if (cijfer[pad.first()] != 1) return "De lijn begint bij 1."
    if (cijfer[pad.last()] != laatste) return "De lijn eindigt bij $laatste."
    var nu = 0
    for (i in pad) { val c = cijfer[i] ?: continue; if (c != nu + 1) return "De cijfers komen niet op volgorde."; nu = c }
    return null
}

@Composable
fun Lijntje(s: DagSpel) {
    val p = remember(s.puzzel) { s.puzzel.als<LijnPuzzel>() }
    val n = p.n
    val cijfer = remember(p) { p.cijfers.associate { it[0] to it[1] } }
    val een = remember(p) { p.cijfers.first { it[1] == 1 }[0] }
    val hints = s.zetten.count { it.als<LijnZet>().t == "h" }
    val klaar = s.klaar || s.zetten.any { it.als<LijnZet>().t == "p" }
    val context = LocalContext.current
    val opslag = remember { Opslag(context) }
    val sleutel = remember(p) { p.cijfers.flatten().joinToString(",") }
    var pad by remember(p) { mutableStateOf(opslag.lees("lijntje")?.split("|")?.takeIf { it.size == 2 && it[0] == sleutel }?.get(1)?.split(",")?.mapNotNull { it.toIntOrNull() }?.takeIf { it.isNotEmpty() } ?: listOf(een)) }
    LaunchedEffect(pad) { opslag.bewaar("lijntje", "$sleutel|${pad.joinToString(",")}") }
    val toon = if (klaar) p.oplossing else pad
    val hint = p.oplossing.take(if (hints > 0) (hints * 0.2 * n * n).roundToInt() + 1 else 0)
    val kleur = spelKleur("lijntje")
    val kaart = K.kaart; val zacht = K.zacht; val inkt = K.inkt
    val meter = rememberTextMeasurer()
    fun naar(i: Int) {
        if (klaar) return
        val q = pad; val k = q.indexOf(i)
        if (k >= 0) { if (k < q.size - 1) pad = q.take(k + 1); return }
        if (!raakt(n, q.last(), i)) return
        val c = cijfer[i]; val al = q.maxOf { cijfer[it] ?: 0 }
        if (c != null && c != al + 1) return
        val nieuw = q + i
        pad = nieuw
        if (nieuw.size == n * n && lijnFout(p, nieuw) == null) s.doe(buildJsonObject { put("t", "p"); putJsonArray("pad") { nieuw.forEach { add(it) } } })
    }
    val naarNu by rememberUpdatedState(::naar)
    Klein(if (klaar) "Gelukt!" else if (pad.size == n * n) lijnFout(p, pad) ?: "" else "Nog ${n * n - pad.size} vakken. Sleep vanaf het einde van de lijn.", Modifier.padding(bottom = 10.dp))
    Canvas(
        Modifier.widthIn(max = 460.dp).fillMaxWidth().aspectRatio(1f).testTag("lijnbord").semantics { contentDescription = "Lijntje van $n bij $n, ${toon.size} vakken gedaan" }
            .pointerInput(p, klaar) {
                if (klaar) return@pointerInput
                awaitEachGesture {
                    fun vak(o: Offset): Int? { val c = size.width / n.toFloat(); val x = (o.x / c).toInt(); val y = (o.y / c).toInt(); return if (x !in 0 until n || y !in 0 until n) null else y * n + x }
                    val eerst = awaitFirstDown(); vak(eerst.position)?.let { naarNu(it) }
                    while (true) { val e = awaitPointerEvent(); val c = e.changes.firstOrNull() ?: break; if (!c.pressed) break; vak(c.position)?.let { naarNu(it) }; c.consume() }
                }
            },
    ) {
        val c = size.width / n
        fun m(i: Int) = Offset((i % n + 0.5f) * c, (i / n + 0.5f) * c)
        for (i in 0 until n * n) drawRoundRect(kaart, Offset((i % n) * c + c * 0.04f, (i / n) * c + c * 0.04f), Size(c * 0.92f, c * 0.92f), CornerRadius(c * 0.12f))
        fun spoor(l: List<Int>) = Path().apply { l.forEachIndexed { k, i -> val o = m(i); if (k == 0) moveTo(o.x, o.y) else lineTo(o.x, o.y) } }
        if (hints > 0 && !klaar) drawPath(spoor(hint), zacht, style = Stroke(c * 0.16f, cap = StrokeCap.Round, join = StrokeJoin.Round, pathEffect = PathEffect.dashPathEffect(floatArrayOf(c * 0.1f, c * 0.14f))))
        drawPath(spoor(toon), kleur.copy(alpha = 0.85f), style = Stroke(c * 0.34f, cap = StrokeCap.Round, join = StrokeJoin.Round))
        p.cijfers.forEach { (i, k) ->
            drawCircle(if (i in toon) kleur else inkt, c * 0.32f, m(i))
            val t = meter.measure("$k", TextStyle(color = if (i in toon) Color.White else kaart, fontSize = (c * 0.36f).toSp(), fontWeight = FontWeight.ExtraBold))
            drawText(t, topLeft = m(i) - Offset(t.size.width / 2f, t.size.height / 2f))
        }
    }
    if (!klaar) Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Knop("Opnieuw", { pad = listOf(een) }, Modifier.weight(1f), vol = false)
        Knop("Hint", { s.doe(buildJsonObject { put("t", "h") }) }, Modifier.weight(1f), vol = false, aan = (hints + 1) * 0.2 < 1)
    }
}

// ---------- Vlaggenroof

private const val VN = 8
private val LEGER = listOf(0, 11, 11, 1, 2, 2, 2, 3, 3, 5, 9, 10)
private val VNAAM = mapOf(0 to "vlag", 1 to "spion", 2 to "verkenner", 3 to "mineur", 5 to "luitenant", 9 to "generaal", 10 to "maarschalk", 11 to "bom")
private val VTEKEN = mapOf(0 to "⚑", 1 to "S", 2 to "2", 3 to "3", 5 to "5", 9 to "9", 10 to "10", 11 to "B")
private val VLAG_KLEUR = listOf(Color(0xFF2472BE), Color(0xFFD9701A))

@Serializable data class VlagStuk(val v: Int, val zij: Int, val r: Int? = null)
@Serializable data class VlagOpen(val v: Int, val r: Int)
@Serializable data class VlagWeg(val zij: Int, val r: Int)
@Serializable data class VlagBotsing(val aanvaller: Int, val verdediger: Int, val uitkomst: String)
@Serializable data class VlagLaatste(val van: Int, val naar: Int, val zij: Int, val botsing: VlagBotsing? = null)
@Serializable data class VlagBeeld(
    val spelers: List<Int>, val ik: Int, val klaar: List<Boolean>, val meer: List<Int>, val stukken: List<VlagStuk>, val open: VlagOpen? = null,
    val weg: List<VlagWeg> = emptyList(), val laatste: VlagLaatste? = null, val beurt: Int? = null, val mag: Map<String, List<Int>> = emptyMap(), val einde: NegenEinde? = null,
)

private fun botsingTekst(b: VlagBeeld, ik: Int, hij: String): String? {
    val l = b.laatste ?: return null; val bo = l.botsing ?: return null
    val mijn = l.zij == ik
    val a = (if (mijn) "Jouw " else "De ") + VNAAM[bo.aanvaller] + if (mijn) "" else " van $hij"
    val d = if (mijn) "de ${VNAAM[bo.verdediger]} van $hij" else "jouw ${VNAAM[bo.verdediger]}"
    return when {
        bo.verdediger == 0 -> "$a veroverde $d."
        bo.uitkomst == "a" -> "$a versloeg $d."
        bo.uitkomst == "v" -> "$a viel $d aan en verloor."
        else -> "$a en $d waren even sterk. Allebei weg."
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun Vlaggenroof(s: DuelSpel) {
    val b = remember(s.partij) { s.partij.beeld.als<VlagBeeld>() }
    val klaar = s.partij.klaar
    val ik = b.ik.coerceAtLeast(0)
    val hij = s.staat.lid(b.spelers[1 - ik]).naam
    fun abs(d: Int) = if (ik == 1) VN * VN - 1 - d else d
    val context = LocalContext.current
    val opslag = remember { Opslag(context) }
    val sleutel = "vlaggenroof-${s.partij.id}"
    var plek by remember { mutableStateOf(opslag.lees(sleutel)?.split(",")?.map { it.toIntOrNull() }?.takeIf { it.size == LEGER.size } ?: LEGER.map { null }) }
    LaunchedEffect(plek) { opslag.bewaar(sleutel, plek.joinToString(",") { it?.toString() ?: "" }) }
    var pak by remember { mutableStateOf<Int?>(null) }
    var keus by remember(s.partij) { mutableStateOf<Int?>(null) }
    var doel by remember(s.partij) { mutableStateOf<Int?>(null) }
    var bezig by remember { mutableStateOf(false) }
    var stop by remember { mutableStateOf(false) }
    val opstellen = !klaar && !b.klaar[ik]
    val wacht = !klaar && b.klaar[ik] && !b.klaar[1 - ik]
    val mijn = !klaar && b.beurt == s.staat.thuis!!.ik.id && !bezig
    val meer = b.meer.toSet()
    val opVak = b.stukken.associateBy { it.v }
    val doelen = keus?.let { b.mag["$it"] }?.toSet() ?: emptySet()
    fun eigen(v: Int) = if (ik == 0) v in 48..63 else v in 0..15
    fun tik(v: Int) {
        if (opstellen) {
            val i = plek.indexOf(v)
            val p = pak
            if (p != null) {
                if (!eigen(v)) return
                val n = plek.map { if (it == v) plek[p] else it }.toMutableList(); n[p] = v
                plek = n; pak = n.indexOf(null).takeIf { it >= 0 }
            } else if (i >= 0) pak = i
            return
        }
        if (!mijn) return
        if (v in doelen) doel = if (doel == v) null else v
        else if (b.mag.containsKey("$v")) { keus = if (keus == v) null else v; doel = null }
    }
    val kop = when {
        klaar -> null
        opstellen -> pak?.let { "Zet je ${VNAAM[LEGER[it]]} neer" } ?: if (plek.all { it != null }) "Alles staat. Klaar?" else "Kies een stuk"
        wacht -> "Wacht tot $hij heeft opgesteld"
        !mijn -> "$hij is aan de beurt"
        doel != null -> if (opVak[doel!!] != null) "Aanvallen?" else "Hierheen?"
        keus != null -> "Kies waar hij heen gaat"
        else -> "Kies een stuk"
    }
    val meter = rememberTextMeasurer()
    val laatste = if (!opstellen) b.laatste?.let { setOf(it.van, it.naar) } ?: emptySet() else emptySet()
    val vlak = Color(0xFFD6E4C8); val vlakDonker = Color(0xFFC8D9B8); val water = Color(0xFF7FB0D6); val spoor = Color(0xFFEAD9A2); val gekozenKleur = Color(0xFFF0C27A)
    val donkerThema = K.inkt.red > 0.5f
    Blad(s.staat, "Vlaggenroof tegen $hij", rechts = { if (!klaar) IcoonKnop(Iconen.Meer, "Meer", { stop = true }) }) {
        Schuif {
            if (klaar) {
                EindUitslag(s)
                b.einde?.let { e -> if (e.hoe == "opgegeven" && e.winnaar != null) Opgegeven(s, b.spelers.first { it != e.winnaar }) else if (e.hoe.isNotEmpty()) Klein(e.hoe.replaceFirstChar { it.uppercase() } + ".", Modifier.padding(bottom = 10.dp)) }
            }
            kop?.let { Kop(it, Modifier.padding(bottom = 6.dp), 20) }
            if (!opstellen) botsingTekst(b, ik, hij)?.let { Klein(it, Modifier.padding(bottom = 8.dp)) }
            if (opstellen) Klein("Je stelt op in je onderste twee rijen. $hij ziet niet waar je stukken staan.", Modifier.padding(bottom = 8.dp))
            Canvas(
                Modifier.align(Alignment.CenterHorizontally).widthIn(max = 460.dp).fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(12.dp)).testTag("vlagbord")
                    .semantics { contentDescription = "Vlaggenroof-bord, ${b.stukken.count { it.zij == ik }} stukken van jou" }
                    .pointerInput(b, opstellen, mijn, plek, pak, keus, doel) { detectTapGestures { o -> val c = size.width / VN.toFloat(); val x = (o.x / c).toInt().coerceIn(0, VN - 1); val y = (o.y / c).toInt().coerceIn(0, VN - 1); val v = abs(y * VN + x); if (v !in meer && !klaar) tik(v) } },
            ) {
                val c = size.width / VN
                for (d in 0 until VN * VN) {
                    val v = abs(d); val rij = d / VN
                    val o = Offset((d % VN) * c, rij * c)
                    var kl = when { v in meer -> water; v == doel -> gekozenKleur; v in laatste -> spoor; (rij + d) % 2 == 1 -> vlakDonker; else -> vlak }
                    if (donkerThema) kl = kl.copy(red = kl.red * 0.45f, green = kl.green * 0.5f, blue = kl.blue * 0.45f)
                    drawRect(kl, o, Size(c, c))
                    if (opstellen && rij >= VN - 2) drawRect(VLAG_KLEUR[0].copy(alpha = 0.35f), o + Offset(1f, 1f), Size(c - 2f, c - 2f), style = Stroke(3f))
                    if (v in doelen) drawCircle(if (donkerThema) Color.White.copy(alpha = 0.4f) else Color(0x5912282D), c * 0.14f, o + Offset(c / 2, c / 2))
                    val inhoud: Triple<Int, Int?, Boolean> = (if (opstellen) plek.indexOf(v).takeIf { it >= 0 }?.let { i -> Triple(ik, LEGER[i], pak == i) } else opVak[v]?.let { Triple(it.zij, it.r ?: b.open?.takeIf { op -> op.v == v }?.r, v == keus) }) ?: continue
                    val (zij, r, gekozen) = inhoud
                    val m = c * 0.08f
                    drawRoundRect(VLAG_KLEUR[if (zij == ik) 0 else 1], o + Offset(m, m), Size(c - 2 * m, c - 2 * m), CornerRadius(c * 0.14f))
                    if (gekozen) drawRoundRect(if (donkerThema) Color.White else Color(0xFF12282D), o + Offset(m / 2, m / 2), Size(c - m, c - m), CornerRadius(c * 0.16f), style = Stroke(c * 0.06f))
                    if (r != null) { val t = meter.measure(VTEKEN[r]!!, TextStyle(color = Color.White, fontSize = (c * 0.36f).toSp(), fontWeight = FontWeight.ExtraBold)); drawText(t, topLeft = o + Offset(c / 2 - t.size.width / 2f, c / 2 - t.size.height / 2f)) }
                }
            }
            if (opstellen) {
                FlowRow(Modifier.fillMaxWidth().padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    LEGER.forEachIndexed { i, r ->
                        if (plek[i] == null) Box(Modifier.size(44.dp).clip(RoundedCornerShape(8.dp)).background(VLAG_KLEUR[0]).then(if (pak == i) Modifier.randje(RoundedCornerShape(8.dp), K.inkt, 3.dp) else Modifier).clickable { pak = if (pak == i) null else i }.semantics { contentDescription = VNAAM[r]!! }, Alignment.Center) {
                            Text(VTEKEN[r]!!, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                        }
                    }
                }
                Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Knop("Alles terug", { plek = LEGER.map { null }; pak = 0 }, Modifier.weight(1f), vol = false, aan = plek.any { it != null })
                    Knop("Klaar", { s.stuur(buildJsonObject { put("soort", "opstelling"); putJsonArray("plek") { plek.forEach { add(it!!) } } }, { bezig = it }) }, Modifier.weight(1f), aan = !bezig && plek.all { it != null }, kleur = spelKleur("vlaggenroof"))
                }
            }
            if (!klaar && !opstellen && !wacht) { Tussen(14); Knop(if (!mijn) "Wacht op $hij" else if (doel != null && opVak[doel!!] != null) "Val aan" else "Zet", { val v = keus; val n = doel; if (v != null && n != null) s.stuur(buildJsonObject { put("soort", "zet"); put("van", v); put("naar", n) }, { bezig = it }) }, Modifier.fillMaxWidth(), aan = mijn && keus != null && doel != null, kleur = spelKleur("vlaggenroof")) }
            if (!opstellen && b.weg.isNotEmpty()) {
                Tussen(12)
                listOf(ik to "Jij bent kwijt", 1 - ik to "$hij is kwijt").forEach { (zij, label) ->
                    val weg = b.weg.filter { it.zij == zij }.map { it.r }.sortedDescending()
                    if (weg.isNotEmpty()) FlowRow(Modifier.padding(bottom = 6.dp), horizontalArrangement = Arrangement.spacedBy(5.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Klein(label, Modifier.align(Alignment.CenterVertically))
                        weg.forEach { r -> Box(Modifier.size(26.dp).clip(RoundedCornerShape(6.dp)).background(VLAG_KLEUR[if (zij == ik) 0 else 1]), Alignment.Center) { Text(VTEKEN[r]!!, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 12.sp) } }
                    }
                }
            }
            Uitleg("Het hoogste getal wint. Een bom verslaat iedereen behalve een mineur (3), en de spion (S) wint als hij de maarschalk (10) aanvalt. Een verkenner (2) mag zo ver als hij wil.")
        }
    }
    if (stop) Bevestig("De partij opgeven?", "Dan wint $hij. Dit kun je niet terugdraaien.", "Opgeven", { stop = false }) { s.stuur(buildJsonObject { put("soort", "stop") }, { bezig = it }) }
}
