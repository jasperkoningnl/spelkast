package nl.jasperkoning.spelkast.spellen

import androidx.compose.animation.core.animate
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculateCentroid
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.gestures.detectDragGestures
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.floor
import kotlin.math.roundToInt
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import nl.jasperkoning.spelkast.*

const val N = 15
private const val GROOT = 1.8f
private val WAARDE = mapOf(
    '_' to 0, 'E' to 1, 'N' to 1, 'A' to 1, 'O' to 1, 'I' to 1, 'D' to 2, 'R' to 2, 'S' to 2, 'T' to 2, 'G' to 3, 'K' to 3, 'L' to 3, 'M' to 3, 'B' to 3, 'P' to 3,
    'U' to 4, 'F' to 4, 'H' to 4, 'J' to 4, 'V' to 4, 'Z' to 4, 'C' to 5, 'W' to 5, 'X' to 8, 'Y' to 8, 'Q' to 10,
)
// Indeling 2 is het eigen bord van Woordbouwer; 1 hoort bij partijen van voor versie 1.4.0. Gelijk aan lib/spellen/scrabble-regels.ts.
private val KWART = mapOf(
    1 to listOf("W..l...W", ".w...L..", "..w...l.", "l..w...l", "....w...", ".L...L..", "..l...l.", "W..l...w"),
    2 to listOf("L...W..l", ".w...L..", "..l...l.", "...w...w", "W...L...", ".L...w..", "..l...l.", "l..w...w"),
)
fun vakSoort(i: Int, indeling: Int = 2): Char { val r = i / N; val c = i % N; return (KWART[indeling] ?: KWART.getValue(2))[if (r > 7) 14 - r else r][if (c > 7) 14 - c else c] }

data class Tegel(val i: Int, val letter: Char, val blanco: Boolean)
class Telling(val woorden: List<Pair<String, Int>>, val punten: Int)
class LegFout(tekst: String) : Exception(tekst)

/** Zelfde regels als lib/spellen/scrabble.ts; de server beslist, dit is om vooraf de punten te tonen. */
fun berekenLeg(bord: List<String>, tegels: List<Tegel>, indeling: Int = 2): Telling {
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
            if (t != null) when (vakSoort(i, indeling)) { 'l' -> p *= 2; 'L' -> p *= 3; 'w' -> keer *= 2; 'W' -> keer *= 3 }
            som += p
        }
        return w.toString() to som * keer
    }
    val woorden = ((if (hoofd.size > 1) listOf(hoofd) else emptyList()) + dwars).map { tel(it) }
    return Telling(woorden, woorden.sumOf { it.second } + if (tegels.size == 7) 50 else 0)
}

@Serializable private data class Beurt(val speler: Int, val soort: String, val woorden: List<String>, val punten: Int, val cellen: List<Int>)
@Serializable private data class ScrabbleBeeld(
    val indeling: Int = 1, val spelers: List<Int>, val bord: List<String>, val rek: List<String>, val zak: Int, val scores: List<Int>, val gestopt: List<Int>, val beurt: Int? = null, val historie: List<Beurt>, val klaar: Boolean,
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
    var verloop by remember { mutableStateOf(false) }
    var bezig by remember { mutableStateOf(false) }
    var zoom by remember { mutableStateOf(1f) }
    var schuif by remember { mutableStateOf(Offset.Zero) }
    var raam by remember { mutableStateOf<LayoutCoordinates?>(null) } // het bord zoals je het ziet, ook als het vergroot is
    var rekPlek by remember { mutableStateOf<LayoutCoordinates?>(null) }
    val loop = rememberCoroutineScope()
    val til = with(LocalDensity.current) { 44.dp.toPx() } // zo ver zweeft een steen boven je vinger
    val tril = LocalHapticFeedback.current
    var wortel by remember { mutableStateOf(Offset.Zero) }
    var sleep by remember { mutableStateOf<Pair<Int, Offset>?>(null) } // steennummer en plek van de vinger

    fun letterVan(nr: Int) = rek.first { it.first == nr }.second
    fun leg(nr: Int, i: Int) {
        if (b.bord[i].isNotEmpty() || gelegd.any { it.value.i == i && it.key != nr }) return
        gekozen = null
        if (letterVan(nr) == "_") { if (gelegd[nr] != null) gelegd = gelegd + (nr to gelegd[nr]!!.copy(i = i)) else blancoOp = nr to i }
        else gelegd = gelegd + (nr to Tegel(i, letterVan(nr)[0], false))
    }
    fun binnen(o: Offset, z: Float): Offset {
        val ruimte = (raam?.size?.width ?: 0) * (z - 1)
        return Offset(o.x.coerceIn(-ruimte, 0f), o.y.coerceIn(-ruimte, 0f))
    }
    /** Vergroot of verkleint, waarbij het punt onder je vinger op zijn plek blijft. */
    fun zoomNaar(z: Float, om: Offset) { schuif = binnen(om - (om - schuif) * (z / zoom), z); zoom = z }
    fun wissel(om: Offset) { val doel = if (zoom > 1f) 1f else GROOT; loop.launch { animate(zoom, doel) { z, _ -> zoomNaar(z, om) } } }
    fun vakOp(l: Offset): Int? {
        val cel = (raam?.size?.width ?: return null) * zoom / N
        val k = floor((l.x - schuif.x) / cel).toInt()
        val r = floor((l.y - schuif.y) / cel).toInt()
        return if (k in 0 until N && r in 0 until N) r * N + k else null
    }
    fun opRek(vinger: Offset) = rekPlek?.takeIf { it.isAttached }?.let { vinger.y >= it.positionInWindow().y } == true
    /** Het vakje onder de zwevende steen. Is dat bezet, dan het dichtstbijzijnde vrije vakje ernaast. */
    fun doelVak(nr: Int, vinger: Offset): Int? {
        val c = raam?.takeIf { it.isAttached } ?: return null
        if (opRek(vinger)) return null
        val l = c.windowToLocal(vinger - Offset(0f, til))
        val cel = c.size.width * zoom / N
        val rand = if (zoom > 1f) 0f else cel * 0.6f
        if (l.x < -rand || l.y < -rand || l.x > c.size.width + rand || l.y > c.size.height + rand) return null
        val bezet = gelegd.filterKeys { it != nr }.values.map { it.i }
        return (0 until N * N).filter { b.bord[it].isEmpty() && it !in bezet }
            .map { it to (Offset((it % N + 0.5f) * cel, (it / N + 0.5f) * cel) + schuif - l).getDistance() }
            .minByOrNull { it.second }?.takeIf { it.second < cel * 1.15f }?.first
    }
    fun laatLos() {
        val (nr, p) = sleep ?: return
        sleep = null
        gekozen = null
        val i = doelVak(nr, p)
        if (i != null) { leg(nr, i); return }
        gelegd = gelegd - nr
        val c = rekPlek?.takeIf { it.isAttached && opRek(p) } ?: return
        val naar = floor(c.windowToLocal(p).x / c.size.width * 7).toInt().coerceIn(0, rek.size - 1)
        val steen = rek.first { it.first == nr }
        rek = (rek - steen).toMutableList().apply { add(naar, steen) }
    }
    fun stuur(z: JsonObject) {
        bezig = true
        s.staat.doe { try { if (s.zet(z) != null) s.staat.ververs() } finally { bezig = false } }
    }
    fun regel(h: Beurt): String {
        val wie = if (h.speler == s.ik) "Jij" else s.staat.lid(h.speler).naam
        return when (h.soort) {
            "leg" -> "$wie: ${h.woorden.joinToString(", ")}, ${h.punten} punten"
            "ruil" -> "$wie: ${h.woorden[0]} ${if (h.woorden[0] == "1") "letter" else "letters"} geruild"
            "pas" -> "$wie: gepast"
            "stop" -> "$wie: gestopt"
            else -> if (h.punten > 0) "$wie: ${h.punten} punten erbij voor de letters van anderen" else "$wie: ${h.punten} voor overgebleven letters"
        }
    }
    val telling = remember(gelegd, b.bord) { runCatching { berekenLeg(b.bord, gelegd.values.toList(), b.indeling) } }
    val mis = telling.getOrNull()?.woorden?.map { it.first }?.filter { !Woorden.bevat(it) } ?: emptyList()

    val doel = sleep?.let { (nr, p) -> doelVak(nr, p) }
    LaunchedEffect(doel) { if (doel != null) tril.performHapticFeedback(HapticFeedbackType.TextHandleMove) }
    // Sleep je op een vergroot bord naar de rand, dan schuift het bord mee.
    val sleepNu by rememberUpdatedState(sleep)
    LaunchedEffect(sleep != null && zoom > 1f) {
        while (sleepNu != null && zoom > 1f) {
            withFrameNanos { }
            val c = raam?.takeIf { it.isAttached && zoom > 1f } ?: continue
            val p = sleepNu?.second ?: continue
            if (opRek(p)) continue
            val l = c.windowToLocal(p - Offset(0f, til))
            val rand = c.size.width * 0.09f
            fun kant(x: Float) = if (x < rand) 1f else if (x > c.size.width - rand) -1f else 0f
            schuif = binnen(schuif + Offset(kant(l.x), kant(l.y)) * (til * 0.13f), zoom)
        }
    }
    // De gebaren blijven lopen als het scherm opnieuw wordt opgebouwd; hierlangs zien ze altijd de stand van nu.
    val loslaten by rememberUpdatedState { laatLos() }
    val tikNu by rememberUpdatedState { i: Int ->
        val hier = gelegd.entries.find { it.value.i == i }
        val g = gekozen
        when {
            hier != null -> { gelegd = gelegd - hier.key; true }
            g != null -> { leg(g, i); true }
            else -> false
        }
    }
    val steenOp by rememberUpdatedState { i: Int? -> gelegd.entries.find { it.value.i == i }?.key }

    Box(Modifier.fillMaxSize().onGloballyPositioned { wortel = it.positionInWindow() }) {
        Blad(s.staat, "Woordbouwer", rechts = {
            IcoonKnop(Iconen.Loep, if (zoom > 1f) "Hele bord" else "Vergroot", { raam?.size?.let { wissel(Offset(it.width / 2f, it.height / 2f)) } })
            if (!s.partij.klaar && s.ik !in b.gestopt) IcoonKnop(Iconen.Meer, "Stoppen met deze partij", { vraag = "stop" })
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
            Box(Modifier.weight(1f).fillMaxWidth().padding(horizontal = 4.dp, vertical = 6.dp), Alignment.Center) {
                Box(
                    Modifier.widthIn(max = 600.dp).aspectRatio(1f).clip(RoundedCornerShape(8.dp)).clipToBounds().onGloballyPositioned { raam = it }
                        .pointerInput(Unit) {
                            var vorigeTik = 0L
                            awaitEachGesture {
                                val neer = awaitFirstDown()
                                val steen = steenOp(vakOp(neer.position))
                                var ver = false
                                var knijp = false
                                while (true) {
                                    val e = awaitPointerEvent()
                                    if (e.changes.count { it.pressed } > 1 && sleep == null) {
                                        knijp = true
                                        val midden = e.calculateCentroid()
                                        if (midden != Offset.Unspecified) { zoomNaar((zoom * e.calculateZoom()).coerceIn(1f, 2.6f), midden); schuif = binnen(schuif + e.calculatePan(), zoom) }
                                        e.changes.forEach { it.consume() }
                                        continue
                                    }
                                    val c = e.changes.firstOrNull { it.id == neer.id } ?: if (e.changes.any { it.pressed }) continue else break
                                    if (!c.pressed) { if (e.changes.any { it.pressed }) continue else break }
                                    if (!ver && !knijp && (c.position - neer.position).getDistance() > viewConfiguration.touchSlop) ver = true
                                    if (!ver && !knijp) continue
                                    if (steen != null && !knijp) raam?.let { sleep = steen to it.localToWindow(c.position) }
                                    else if (zoom > 1f) schuif = binnen(schuif + c.position - c.previousPosition, zoom)
                                    c.consume()
                                }
                                if (sleep != null) loslaten()
                                else if (knijp) { if (zoom < 1.12f) zoomNaar(1f, Offset.Zero) }
                                else if (!ver) {
                                    // Een tik legt of pakt meteen; twee tikken op een leeg vakje vergroten het bord daar.
                                    val gedaan = vakOp(neer.position)?.let { tikNu(it) } == true
                                    if (!gedaan && neer.uptimeMillis - vorigeTik < 350) { wissel(neer.position); vorigeTik = 0 } else vorigeTik = if (gedaan) 0 else neer.uptimeMillis
                                }
                            }
                        },
                ) {
                    val laatste = b.historie.lastOrNull { it.soort == "leg" }?.cellen ?: emptyList()
                    Box(Modifier.fillMaxSize().graphicsLayer { transformOrigin = TransformOrigin(0f, 0f); scaleX = zoom; scaleY = zoom; translationX = schuif.x; translationY = schuif.y }.testTag("bord")) {
                        val los = sleep?.first
                        Bord(b.bord, b.indeling, gelegd.filterKeys { it != los }.values, laatste, doel?.let { it to (gelegd[los]?.letter ?: letterVan(los!!)[0]) })
                    }
                }
            }
            // De laatste zet op één regel; een tik laat alle zetten zien.
            Row(
                Modifier.fillMaxWidth().clickable(onClickLabel = "Alle zetten") { verloop = true }.padding(start = 18.dp, end = 12.dp).height(40.dp),
                Arrangement.spacedBy(8.dp), Alignment.CenterVertically,
            ) {
                Text(b.historie.lastOrNull()?.let(::regel) ?: "Begin over de ster in het midden", Modifier.weight(1f), fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Klein("${b.zak} in de zak")
                Icon(Iconen.Op, null, Modifier.size(18.dp), K.zacht)
            }
            // Onderkant: het rek en de knoppen
            Column(Modifier.fillMaxWidth().background(K.kaart).navPad().padding(horizontal = 10.dp, vertical = 10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                if (s.partij.klaar) { Column(Modifier.heightIn(max = 290.dp).verticalScroll(rememberScrollState())) { EindUitslag(s) }; return@Column }
                if (s.ik in b.gestopt) { Klein("Je bent gestopt met deze partij."); return@Column }
                Row(Modifier.widthIn(max = 460.dp).fillMaxWidth().onGloballyPositioned { rekPlek = it }, Arrangement.spacedBy(5.dp)) {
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
                                        onDragEnd = { loslaten() },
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
                Tussen(12)
                val r = ruilen
                if (r != null) Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) {
                    Knop("Toch niet", { ruilen = null }, Modifier.weight(1f), vol = false)
                    Knop("Ruil ${r.size}", { stuur(buildJsonObject { put("soort", "ruil"); put("letters", JsonArray(r.map { JsonPrimitive(letterVan(it)) })) }); ruilen = null }, Modifier.weight(1f), aan = r.isNotEmpty() && !bezig, kleur = spelKleur("scrabble"))
                }
                else if (s.mijnBeurt && gelegd.isEmpty()) Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) {
                    Actie("Pas", Iconen.Pas, Modifier.weight(1f)) { vraag = "pas" }
                    Actie("Schud", Iconen.Schud, Modifier.weight(1f)) { rek = rek.shuffled() }
                    Actie("Ruil", Iconen.Ruil, Modifier.weight(1f), aan = b.zak >= 7) { gekozen = null; ruilen = emptySet() }
                }
                else Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(4.dp), Alignment.CenterVertically) {
                    if (gelegd.isEmpty()) IcoonKnop(Iconen.Schud, "Schud je letters", { rek = rek.shuffled() }) else IcoonKnop(Iconen.Neer, "Letters terug", { gelegd = emptyMap() })
                    val t = telling.getOrNull()
                    val tekst = when {
                        !s.mijnBeurt -> "Wacht op ${s.staat.lid(b.beurt ?: 0).naam}"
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
        // De steen boven je vinger; boven een vrij vakje ligt hij al op het bord.
        if (doel == null) sleep?.let { (nr, p) ->
            val maat = 54.dp
            val px = with(LocalDensity.current) { maat.toPx() }
            SteenBeeld(gelegd[nr]?.letter?.toString() ?: letterVan(nr), true, Modifier.offset { IntOffset((p.x - wortel.x - px / 2).roundToInt(), (p.y - wortel.y - til - px / 2).roundToInt()) }.size(maat))
        }
    }

    if (verloop) AlertDialog(
        onDismissRequest = { verloop = false }, confirmButton = { TextButton({ verloop = false }) { Text("Sluiten", color = K.inkt) } }, title = { Kop("Alle zetten", maat = 21) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), Arrangement.spacedBy(6.dp)) {
                b.historie.asReversed().forEachIndexed { i, h -> Klein(regel(h), kleur = if (i == 0) K.inkt else K.zacht) }
                if (b.historie.isEmpty()) Klein("Er is nog niets gelegd.")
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
private fun Actie(tekst: String, icoon: ImageVector, modifier: Modifier, aan: Boolean = true, op: () -> Unit) = Row(
    modifier.height(50.dp).clip(RoundedCornerShape(14.dp)).background(K.vak).clickable(enabled = aan, role = Role.Button, onClick = op),
    Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally), Alignment.CenterVertically,
) {
    val kleur = if (aan) K.inkt else K.zacht.copy(alpha = 0.5f)
    Icon(icoon, null, Modifier.size(20.dp), kleur)
    Text(tekst, color = kleur, fontWeight = FontWeight.Bold, maxLines = 1)
}

/** boven: het vakje waar de zwevende steen terechtkomt, met de letter. */
@Composable
private fun Bord(bord: List<String>, indeling: Int, gelegd: Collection<Tegel>, laatste: List<Int>, boven: Pair<Int, Char>?) {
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
                val soort = vakSoort(i, indeling)
                drawRoundRect(vakVerf(soort, donker) ?: leegVak, o, m, rond)
                if (i == 112) midden("★", o.x + m.width / 2, o.y + m.height / 2, c * 0.6f, if (donker) Color.White else Color(0xFF8E2A25), 700)
                else if (soort != '.') midden(when (soort) { 'W' -> "3W"; 'w' -> "2W"; 'L' -> "3L"; else -> "2L" }, o.x + m.width / 2, o.y + m.height / 2, c * 0.36f, if (soort.isUpperCase() || donker) Color.White else inkt, 700)
            }
            if (i == boven?.first) {
                drawRoundRect(SteenNieuw, o, m, rond)
                if (boven.second != '_') midden("${boven.second}", o.x + m.width / 2, o.y + m.height * 0.46f, c * 0.66f, SteenInkt, 800, KopLetter)
                drawRoundRect(Color(0xFFE0A614), o, m, rond, style = Stroke(c * 0.12f))
            }
        }
    }
}
