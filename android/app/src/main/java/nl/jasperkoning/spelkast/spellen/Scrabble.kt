package nl.jasperkoning.spelkast.spellen

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import nl.jasperkoning.spelkast.*
import kotlin.math.roundToInt

const val N = 15
private val WAARDE = mapOf(
    '_' to 0, 'E' to 1, 'N' to 1, 'A' to 1, 'O' to 1, 'I' to 1, 'D' to 2, 'R' to 2, 'S' to 2, 'T' to 2, 'G' to 3, 'K' to 3, 'L' to 3, 'M' to 3, 'B' to 3, 'P' to 3,
    'U' to 4, 'F' to 4, 'H' to 4, 'J' to 4, 'V' to 4, 'Z' to 4, 'C' to 5, 'W' to 5, 'X' to 8, 'Y' to 8, 'Q' to 10,
)
private val KWART = listOf("W..l...W", ".w...L..", "..w...l.", "l..w...l", "....w...", ".L...L..", "..l...l.", "W..l...w")
fun vakSoort(i: Int): Char { val r = i / N; val c = i % N; return KWART[if (r > 7) 14 - r else r][if (c > 7) 14 - c else c] }

data class Tegel(val i: Int, val letter: Char, val blanco: Boolean)
class Telling(val woorden: List<Pair<String, Int>>, val punten: Int)
class LegFout(tekst: String) : Exception(tekst)

/** Zelfde regels als lib/spellen/scrabble.ts; de server beslist, dit is om vooraf de punten te tonen. */
fun berekenLeg(bord: List<String>, tegels: List<Tegel>): Telling {
    if (tegels.isEmpty()) throw LegFout("Leg eerst letters op het bord")
    val nieuw = tegels.associateBy { it.i }
    fun vol(i: Int) = bord[i].isNotEmpty() || i in nieuw
    val rijen = tegels.map { it.i / N }.toSet()
    val kols = tegels.map { it.i % N }.toSet()
    if (rijen.size > 1 && kols.size > 1) throw LegFout("Leg alles in één rij of kolom")
    fun woordDoor(i: Int, d: Int): List<Int> {
        fun mag(a: Int, b: Int) = b in 0 until N * N && (d == N || a / N == b / N)
        var s = i
        while (mag(s, s - d) && vol(s - d)) s -= d
        val c = mutableListOf(s)
        while (mag(s, s + d) && vol(s + d)) { s += d; c += s }
        return c
    }
    val e = tegels[0].i
    val richting = if (rijen.size > 1) N else if (kols.size > 1) 1 else if (woordDoor(e, 1).size > 1) 1 else N
    val hoofd = woordDoor(e, richting)
    if (!hoofd.containsAll(nieuw.keys)) throw LegFout("Er zit een gat tussen je letters")
    val leeg = bord.all { it.isEmpty() }
    if (leeg && 112 !in nieuw) throw LegFout("Begin over de ster in het midden")
    if (leeg && tegels.size < 2) throw LegFout("Leg minstens twee letters")
    val dwars = tegels.map { woordDoor(it.i, if (richting == 1) N else 1) }.filter { it.size > 1 }
    if (!leeg && dwars.isEmpty() && hoofd.all { it in nieuw }) throw LegFout("Sluit aan op een ander woord")
    fun tel(c: List<Int>): Pair<String, Int> {
        var som = 0
        var keer = 1
        val w = StringBuilder()
        for (i in c) {
            val t = nieuw[i]
            val teken = t?.letter ?: bord[i][0]
            w.append(teken.uppercaseChar())
            var p = if (t != null) (if (t.blanco) 0 else WAARDE[t.letter] ?: 0) else WAARDE[teken] ?: 0
            if (t != null) when (vakSoort(i)) { 'l' -> p *= 2; 'L' -> p *= 3; 'w' -> keer *= 2; 'W' -> keer *= 3 }
            som += p
        }
        return w.toString() to som * keer
    }
    val woorden = ((if (hoofd.size > 1) listOf(hoofd) else emptyList()) + dwars).map { tel(it) }
    return Telling(woorden, woorden.sumOf { it.second } + if (tegels.size == 7) 50 else 0)
}

@Serializable private data class Beurt(val speler: Int, val soort: String, val woorden: List<String>, val punten: Int, val cellen: List<Int>)
@Serializable private data class ScrabbleBeeld(
    val spelers: List<Int>, val bord: List<String>, val rek: List<String>, val zak: Int, val scores: List<Int>, val gestopt: List<Int>, val beurt: Int? = null, val historie: List<Beurt>, val klaar: Boolean,
)

private val Steen = Color(0xFFFBEFD5)
private val SteenNieuw = Color(0xFFFFD97A)
private val SteenInkt = Color(0xFF33240E)

private fun vakVerf(soort: Char, donker: Boolean): Color? = when (soort) {
    'W' -> Color(0xFFC93A33); 'w' -> if (donker) Color(0xFF8C4A50) else Color(0xFFEDA6A0)
    'L' -> Color(0xFF2472BE); 'l' -> if (donker) Color(0xFF3B6485) else Color(0xFFA9CFEC)
    else -> null
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun Scrabble(s: DuelSpel) {
    val b = remember(s.partij) { s.partij.beeld.als<ScrabbleBeeld>() }
    // Het rek met een vast nummer per steen, zodat dubbele letters uit elkaar te houden zijn.
    var rek by remember(b.rek) { mutableStateOf(b.rek.mapIndexed { i, l -> i to l }) }
    var gelegd by remember(b.rek, b.bord) { mutableStateOf(mapOf<Int, Tegel>()) } // steennummer -> plek
    var gekozen by remember(b.rek) { mutableStateOf<Int?>(null) }
    var blancoOp by remember { mutableStateOf<Pair<Int, Int>?>(null) }
    var ruilen by remember { mutableStateOf<Set<Int>?>(null) }
    var vraag by remember { mutableStateOf<String?>(null) }
    var menu by remember { mutableStateOf(false) }
    var bezig by remember { mutableStateOf(false) }
    var groot by remember { mutableStateOf(false) }
    var schuif by remember { mutableStateOf(Offset.Zero) }
    var bordPlek by remember { mutableStateOf<LayoutCoordinates?>(null) }
    var wortel by remember { mutableStateOf(Offset.Zero) }
    var sleep by remember { mutableStateOf<Pair<Int, Offset>?>(null) } // steennummer en plek van de vinger

    fun letterVan(nr: Int) = rek.first { it.first == nr }.second
    fun leg(nr: Int, i: Int) {
        if (b.bord[i].isNotEmpty() || gelegd.any { it.value.i == i && it.key != nr }) return
        gekozen = null
        if (letterVan(nr) == "_") { if (gelegd[nr] != null) gelegd = gelegd + (nr to gelegd[nr]!!.copy(i = i)) else blancoOp = nr to i }
        else gelegd = gelegd + (nr to Tegel(i, letterVan(nr)[0], false))
    }
    fun vakOnder(p: Offset): Int? {
        val c = bordPlek?.takeIf { it.isAttached } ?: return null
        val l = c.windowToLocal(p)
        val cel = c.size.width / N.toFloat()
        val k = (l.x / cel).toInt()
        val r = (l.y / cel).toInt()
        return if (l.x < 0 || l.y < 0 || k >= N || r >= N) null else r * N + k
    }
    fun stuur(z: JsonObject) {
        bezig = true
        s.staat.doe { try { if (s.zet(z) != null) s.staat.ververs() } finally { bezig = false } }
    }
    val telling = remember(gelegd, b.bord) { runCatching { berekenLeg(b.bord, gelegd.values.toList()) } }
    val mis = telling.getOrNull()?.woorden?.map { it.first }?.filter { !Woorden.bevat(it) } ?: emptyList()

    Box(Modifier.fillMaxSize().onGloballyPositioned { wortel = it.positionInWindow() }) {
        Blad(s.staat, "Scrabble", rechts = {
            IcoonKnop(Iconen.Loep, if (groot) "Hele bord" else "Vergroot", { groot = !groot; schuif = Offset.Zero })
            if (!s.partij.klaar && s.ik !in b.gestopt) IcoonKnop(Iconen.Meer, "Meer", { menu = true })
        }) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp), Arrangement.spacedBy(6.dp)) {
                b.spelers.forEachIndexed { i, id ->
                    val aan = b.beurt == id
                    Row(
                        Modifier.weight(1f).clip(RoundedCornerShape(12.dp)).background(if (aan) spelKleur("scrabble") else K.vak).padding(horizontal = 8.dp, vertical = 6.dp),
                        Arrangement.Center, Alignment.CenterVertically,
                    ) {
                        if (b.spelers.size < 4) Gezicht(s.staat.lid(id), 26.dp, if (aan) Modifier.randje(androidx.compose.foundation.shape.CircleShape, Color.White, 2.dp) else Modifier)
                        Text(if (id == s.ik) " Jij " else " ${s.staat.lid(id).naam} ", Modifier.weight(1f, false), color = if (aan) Color.White else K.inkt, maxLines = 1, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                        Text("${b.scores[i]}", color = if (aan) Color.White else K.inkt, fontWeight = FontWeight.ExtraBold)
                    }
                }
            }
            Tussen(8)
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState()), horizontalAlignment = Alignment.CenterHorizontally) {
                val schaal by animateFloatAsState(if (groot) 1.75f else 1f, label = "schaal")
                val grootNu by rememberUpdatedState(groot)
                val tikNu by rememberUpdatedState { i: Int ->
                    val hier = gelegd.entries.find { it.value.i == i }
                    val g = gekozen
                    if (hier != null) gelegd = gelegd - hier.key
                    else if (g != null) leg(g, i)
                }
                Box(
                    Modifier.padding(horizontal = 6.dp).widthIn(max = 560.dp).fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(8.dp)).clipToBounds()
                        .then(if (groot) Modifier.pointerInput(Unit) {
                            detectDragGestures { c, d ->
                                c.consume()
                                val ruimte = size.width * 0.75f
                                schuif = Offset((schuif.x + d.x).coerceIn(-ruimte, 0f), (schuif.y + d.y).coerceIn(-ruimte, 0f))
                            }
                        } else Modifier),
                ) {
                    val laatste = b.historie.lastOrNull { it.soort == "leg" }?.cellen ?: emptyList()
                    Box(
                        Modifier.fillMaxSize().graphicsLayer { transformOrigin = TransformOrigin(0f, 0f); scaleX = schaal; scaleY = schaal; translationX = if (grootNu) schuif.x else 0f; translationY = if (grootNu) schuif.y else 0f }
                            .onGloballyPositioned { bordPlek = it }.testTag("bord")
                            .pointerInput(Unit) { detectTapGestures { o -> val c = size.width / N.toFloat(); tikNu((o.y / c).toInt().coerceIn(0, 14) * N + (o.x / c).toInt().coerceIn(0, 14)) } },
                    ) { Bord(b.bord, gelegd.values, laatste, sleep?.let { vakOnder(it.second) }) }
                }
                Tussen(6)
                b.historie.asReversed().take(12).forEachIndexed { i, h ->
                    val wie = if (h.speler == s.ik) "Jij" else s.staat.lid(h.speler).naam
                    Klein(
                        when (h.soort) {
                            "leg" -> "$wie: ${h.woorden.joinToString(", ")}, ${h.punten} punten"
                            "ruil" -> "$wie: ${h.woorden[0]} ${if (h.woorden[0] == "1") "letter" else "letters"} geruild"
                            "pas" -> "$wie: gepast"
                            "stop" -> "$wie: gestopt"
                            else -> if (h.punten > 0) "$wie: ${h.punten} punten erbij voor de letters van anderen" else "$wie: ${h.punten} voor overgebleven letters"
                        },
                        Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 2.dp), kleur = if (i == 0) K.inkt else K.zacht,
                    )
                }
                if (b.historie.isEmpty()) Klein("Het eerste woord gaat over de ster in het midden.", Modifier.padding(horizontal = 18.dp))
                Klein("Nog ${b.zak} letters in de zak", Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 4.dp))
            }
            // Onderkant: het rek en de knoppen
            Column(Modifier.fillMaxWidth().background(K.kaart).navPad().padding(horizontal = 10.dp, vertical = 10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                if (s.partij.klaar) { EindUitslag(s); return@Column }
                if (s.ik in b.gestopt) { Klein("Je bent gestopt met deze partij."); return@Column }
                Row(Modifier.widthIn(max = 460.dp).fillMaxWidth(), Arrangement.spacedBy(5.dp)) {
                    rek.forEach { (nr, l) ->
                        val weg = nr in gelegd || sleep?.first == nr
                        val aan = gekozen == nr || ruilen?.contains(nr) == true
                        var plek by remember { mutableStateOf<LayoutCoordinates?>(null) }
                        val magSlepen by rememberUpdatedState(nr !in gelegd && ruilen == null)
                        Box(
                            Modifier.weight(1f).widthIn(max = 62.dp).aspectRatio(0.94f).onGloballyPositioned { plek = it }.offset(y = if (aan) (-6).dp else 0.dp)
                                .pointerInput(nr) {
                                    detectDragGestures(
                                        onDragStart = { o -> if (magSlepen) plek?.let { sleep = nr to it.localToWindow(o) } },
                                        onDragEnd = { sleep?.let { (n, p) -> vakOnder(p)?.let { leg(n, it) } }; sleep = null },
                                        onDragCancel = { sleep = null },
                                    ) { c, _ -> if (sleep != null) { c.consume(); plek?.let { sleep = nr to it.localToWindow(c.position) } } }
                                }
                                .clickable(enabled = !weg) {
                                    val r = ruilen
                                    if (r != null) ruilen = if (nr in r) r - nr else r + nr else gekozen = if (gekozen == nr) null else nr
                                }
                                .semantics { contentDescription = if (weg) "Leeg vak" else if (l == "_") "Blanco" else "Letter $l" },
                        ) { if (!weg) SteenBeeld(l, aan, Modifier.fillMaxSize()) else Box(Modifier.fillMaxSize().clip(RoundedCornerShape(8.dp)).background(K.vak)) }
                    }
                    repeat(7 - rek.size) { Box(Modifier.weight(1f).aspectRatio(0.94f)) }
                }
                Tussen(10)
                val r = ruilen
                if (r != null) Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) {
                    Knop("Toch niet", { ruilen = null }, Modifier.weight(1f), vol = false)
                    Knop("Ruil ${r.size}", { stuur(buildJsonObject { put("soort", "ruil"); put("letters", JsonArray(r.map { JsonPrimitive(letterVan(it)) })) }); ruilen = null }, Modifier.weight(1f), aan = r.isNotEmpty() && !bezig, kleur = spelKleur("scrabble"))
                }
                else Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(4.dp), Alignment.CenterVertically) {
                    if (gelegd.isEmpty()) IcoonKnop(Iconen.Schud, "Schud je letters", { rek = rek.shuffled() }) else IcoonKnop(Iconen.Neer, "Letters terug", { gelegd = emptyMap() })
                    val t = telling.getOrNull()
                    val tekst = when {
                        !s.mijnBeurt -> "Wacht op ${s.staat.lid(b.beurt ?: 0).naam}"
                        gelegd.isEmpty() -> "Leg een woord"
                        t == null -> telling.exceptionOrNull()?.message ?: ""
                        mis.isNotEmpty() -> "${mis.first()} staat niet in de lijst"
                        else -> "Leg ${t.woorden.first().first}, ${t.punten} ${if (t.punten == 1) "punt" else "punten"}"
                    }
                    Knop(tekst, {
                        stuur(buildJsonObject {
                            put("soort", "leg")
                            put("tegels", JsonArray(gelegd.values.map { buildJsonObject { put("i", it.i); put("letter", it.letter.toString()); put("blanco", it.blanco) } }))
                        })
                    }, Modifier.weight(1f), aan = s.mijnBeurt && t != null && mis.isEmpty() && !bezig, kleur = spelKleur("scrabble"))
                }
            }
        }
        // De steen onder je vinger
        sleep?.let { (nr, p) ->
            val maat = 54.dp
            val px = with(LocalDensity.current) { maat.toPx() }
            SteenBeeld(letterVan(nr), true, Modifier.offset { IntOffset((p.x - wortel.x - px / 2).roundToInt(), (p.y - wortel.y - px * 0.95f).roundToInt()) }.size(maat))
        }
    }

    if (menu) AlertDialog(
        onDismissRequest = { menu = false }, confirmButton = { TextButton({ menu = false }) { Text("Sluiten", color = K.inkt) } }, title = { Kop("Wat wil je doen?", maat = 21) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (b.zak >= 7) Knop("Letters ruilen", { menu = false; gelegd = emptyMap(); gekozen = null; ruilen = emptySet() }, Modifier.fillMaxWidth(), aan = s.mijnBeurt, vol = false, icoon = Iconen.Ruil)
                Knop("Beurt overslaan", { menu = false; vraag = "pas" }, Modifier.fillMaxWidth(), aan = s.mijnBeurt, vol = false)
                Knop("Stoppen met deze partij", { menu = false; vraag = "stop" }, Modifier.fillMaxWidth(), vol = false)
            }
        },
    )
    vraag?.let { v ->
        AlertDialog(
            onDismissRequest = { vraag = null },
            title = { Kop(if (v == "pas") "Beurt overslaan?" else "Stoppen?", maat = 21) },
            text = { Text(if (v == "pas") "Je krijgt geen punten en de volgende is aan de beurt." else "Je eindigt dan als laatste. Dit kun je niet terugdraaien.") },
            confirmButton = { TextButton({ vraag = null; gelegd = emptyMap(); stuur(buildJsonObject { put("soort", v) }) }) { Text(if (v == "pas") "Overslaan" else "Stoppen", color = spelKleur("scrabble"), fontWeight = FontWeight.Bold) } },
            dismissButton = { TextButton({ vraag = null }) { Text("Terug", color = K.inkt) } },
        )
    }
    blancoOp?.let { (nr, i) ->
        AlertDialog(
            onDismissRequest = { blancoOp = null }, confirmButton = { TextButton({ blancoOp = null }) { Text("Terug", color = K.inkt) } }, title = { Kop("Welke letter wordt de blanco?", maat = 21) },
            text = {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(5.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    ('A'..'Z').forEach { l -> Box(Modifier.size(43.dp).clip(RoundedCornerShape(8.dp)).background(Steen).clickable { gelegd = gelegd + (nr to Tegel(i, l, true)); blancoOp = null }, Alignment.Center) { Text("$l", color = SteenInkt, fontWeight = FontWeight.Bold, fontSize = 19.sp) } }
                }
            },
        )
    }
}

@Composable
private fun SteenBeeld(l: String, aan: Boolean, modifier: Modifier) = BoxWithConstraints(modifier.clip(RoundedCornerShape(8.dp)).background(if (aan) SteenNieuw else Steen).randje(RoundedCornerShape(8.dp), Color(0xFFD9C08E)), Alignment.Center) {
    val m: Dp = maxWidth
    if (l != "_") {
        Text(l, color = SteenInkt, style = TextStyle(fontFamily = KopLetter, fontWeight = FontWeight.ExtraBold, fontSize = (m.value * 0.56f).sp))
        Text("${WAARDE[l[0]]}", Modifier.align(Alignment.BottomEnd).padding(end = 4.dp, bottom = 1.dp), color = SteenInkt, fontSize = (m.value * 0.2f).coerceAtLeast(9f).sp, lineHeight = 13.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun Bord(bord: List<String>, gelegd: Collection<Tegel>, laatste: List<Int>, boven: Int?) {
    val meter = rememberTextMeasurer(400)
    val donker = K.donker
    val leegVak = K.vak
    val inkt = K.zacht
    val nieuw = gelegd.associateBy { it.i }
    Canvas(Modifier.fillMaxSize().background(if (donker) Color(0xFF0E1C1F) else Color(0xFFC9D5D2))) {
        val c = size.width / N
        val g = c * 0.05f
        val rond = CornerRadius(c * 0.14f)
        fun midden(tekst: String, x: Float, y: Float, maat: Float, kleur: Color, vet: Int, letter: androidx.compose.ui.text.font.FontFamily = TekstLetter) {
            val t = meter.measure(tekst, TextStyle(fontFamily = letter, fontSize = maat.toSp(), fontWeight = FontWeight(vet), color = kleur))
            drawText(t, topLeft = Offset(x - t.size.width / 2f, y - t.size.height / 2f))
        }
        for (i in 0 until N * N) {
            val o = Offset(i % N * c + g, i / N * c + g)
            val m = Size(c - 2 * g, c - 2 * g)
            val t = nieuw[i]
            val vast = bord[i]
            if (t != null || vast.isNotEmpty()) {
                drawRoundRect(if (t != null) SteenNieuw else Steen, o, m, rond)
                if (i in laatste && t == null) drawRoundRect(Color(0xFFC93A33), o, m, rond, style = Stroke(c * 0.07f))
                val teken = t?.letter ?: vast[0]
                val blanco = t?.blanco ?: vast[0].isLowerCase()
                midden(teken.uppercase(), o.x + m.width * 0.46f, o.y + m.height * 0.46f, c * 0.66f, if (blanco) Color(0xFF9A6A2A) else SteenInkt, 800, KopLetter)
                if (!blanco) midden("${WAARDE[teken]}", o.x + m.width * 0.85f, o.y + m.height * 0.82f, c * 0.24f, SteenInkt, 700)
            } else {
                val soort = vakSoort(i)
                drawRoundRect(vakVerf(soort, donker) ?: leegVak, o, m, rond)
                if (i == 112) midden("★", o.x + m.width / 2, o.y + m.height / 2, c * 0.6f, if (donker) Color.White else Color(0xFF8E2A25), 700)
                else if (soort != '.') midden(when (soort) { 'W' -> "3W"; 'w' -> "2W"; 'L' -> "3L"; else -> "2L" }, o.x + m.width / 2, o.y + m.height / 2, c * 0.36f, if (soort.isUpperCase() || donker) Color.White else inkt, 700)
            }
            if (i == boven) drawRoundRect(Color(0xFFE0A614), o, m, rond, style = Stroke(c * 0.12f))
        }
    }
}
