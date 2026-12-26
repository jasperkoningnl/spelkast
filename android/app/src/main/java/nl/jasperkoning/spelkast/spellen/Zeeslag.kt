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
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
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
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.put
import nl.jasperkoning.spelkast.*
import kotlin.random.Random

private const val ZN = 10
private val VLOOT = listOf(5, 4, 3, 3, 2)
private val NAMEN = listOf("vliegdekschip", "slagschip", "kruiser", "onderzeeër", "patrouilleboot")

@Serializable private data class ZeeBeeld(
    val ander: Int, val opgesteld: Boolean, val mijnVloot: List<List<Int>>? = null, val schoten: Int, val raak: List<Int>, val mis: List<Int>, val gezonken: List<List<Int>?>,
    val zijnRaak: List<Int>, val zijnMis: List<Int>, val mijnLaatste: List<Int>, val zijnLaatste: List<Int>,
)

private fun schip(i: Int, l: Int, omlaag: Boolean): List<Int>? {
    val uit = List(l) { i + it * if (omlaag) ZN else 1 }
    return uit.takeIf { i >= 0 && it.last() < ZN * ZN && (omlaag || it.last() / ZN == i / ZN) }
}
private fun willekeurigeVloot(): List<List<Int>> {
    val uit = mutableListOf<List<Int>>()
    while (uit.size < VLOOT.size) schip(Random.nextInt(ZN * ZN), VLOOT[uit.size], Random.nextBoolean())?.takeIf { s -> uit.none { q -> q.any { it in s } } }?.let { uit += it }
    return uit
}
private fun staat(s: List<Int>) = s[1] - s[0] == ZN

private fun DrawScope.boot(s: List<Int>, kleur: Color, door: Float = 1f) {
    val c = size.width / ZN
    val l = s.size.toFloat()
    withTransform({
        translate(s[0] % ZN * c, s[0] / ZN * c)
        scale(c, c, Offset.Zero)
        if (staat(s)) { translate(1f, 0f); rotate(90f, Offset.Zero) }
    }) {
        drawPath(Path().apply {
            moveTo(0.12f, 0.5f); quadraticTo(0.12f, 0.14f, 0.5f, 0.14f); lineTo(l - 0.75f, 0.14f); quadraticTo(l - 0.3f, 0.2f, l - 0.08f, 0.5f)
            quadraticTo(l - 0.3f, 0.8f, l - 0.75f, 0.86f); lineTo(0.5f, 0.86f); quadraticTo(0.12f, 0.86f, 0.12f, 0.5f); close()
        }, kleur.copy(alpha = door))
        val brug = Color.White.copy(alpha = 0.55f * door)
        drawRoundRect(brug, Offset(l / 2 - 0.42f, 0.32f), Size(0.84f, 0.36f), CornerRadius(0.1f))
        if (l > 2) { drawCircle(brug, 0.13f, Offset(0.75f, 0.5f)); drawCircle(brug, 0.13f, Offset(l - 0.95f, 0.5f)) }
    }
}

@Composable
private fun Zee(modifier: Modifier, naam: String, lijnen: Boolean = true, teken: DrawScope.(bootKleur: Color) -> Unit) {
    val lijn = if (K.donker) Color(0xFF2A4C5B) else Color(0xFFA9C8D9)
    val boot = if (K.donker) Color(0xFF9DB4C0) else Color(0xFF56707F)
    Canvas(modifier.aspectRatio(1f).clip(RoundedCornerShape(if (lijnen) 12.dp else 9.dp)).background(if (K.donker) Color(0xFF17323F) else Color(0xFFCFE3EE)).semantics { contentDescription = naam }) {
        val c = size.width / ZN
        if (lijnen) for (i in 1 until ZN) { drawLine(lijn, Offset(i * c, 0f), Offset(i * c, size.height), 1.dp.toPx()); drawLine(lijn, Offset(0f, i * c), Offset(size.width, i * c), 1.dp.toPx()) }
        teken(boot)
    }
}
private fun DrawScope.schoten(raak: List<Int>, mis: List<Int>, vers: List<Int>, inkt: Color, zacht: Color) {
    val c = size.width / ZN
    fun m(i: Int) = Offset((i % ZN + 0.5f) * c, (i / ZN + 0.5f) * c)
    mis.forEach { drawCircle(zacht, c * 0.14f, m(it)); if (it in vers) drawCircle(inkt, c * 0.3f, m(it), style = Stroke(c * 0.06f)) }
    raak.forEach {
        drawCircle(Color(0xFFC93A33), c * 0.36f, m(it))
        if (it in vers) drawCircle(inkt, c * 0.45f, m(it), style = Stroke(c * 0.06f))
        val d = c * 0.15f
        drawLine(Color.White, m(it) + Offset(-d, -d), m(it) + Offset(d, d), c * 0.09f, StrokeCap.Round)
        drawLine(Color.White, m(it) + Offset(-d, d), m(it) + Offset(d, -d), c * 0.09f, StrokeCap.Round)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun Zeeslag(s: DuelSpel) {
    val b = remember(s.partij) { s.partij.beeld.als<ZeeBeeld>() }
    val klaar = s.partij.klaar
    var doel by remember { mutableStateOf(listOf<Int>()) }
    var bezig by remember { mutableStateOf(false) }
    var stop by remember { mutableStateOf(false) }
    var eigen by remember { mutableStateOf(false) }
    var nieuws by remember { mutableStateOf<String?>(null) }
    val hij = s.staat.lid(b.ander).naam
    val kleur = spelKleur("zeeslag")
    val inkt = K.inkt
    val zacht = K.zacht

    fun stuur(z: JsonObject, daarna: (ZeeBeeld) -> Unit = {}) {
        bezig = true
        s.staat.doe {
            try { s.zet(z)?.let { daarna(it.beeld.als()); s.staat.doe { s.staat.ververs() } } } finally { bezig = false }
        }
    }
    val tik by rememberUpdatedState { i: Int ->
        if (s.mijnBeurt && b.opgesteld && !bezig) when {
            i in doel -> doel = doel - i
            i in b.raak || i in b.mis -> s.staat.melding = "Daar heb je al geschoten"
            doel.size < b.schoten -> doel = doel + i
            else -> doel = doel.drop(1) + i
        }
    }
    val schade = if (b.zijnLaatste.isEmpty()) null else "$hij schoot ${b.zijnLaatste.count { it in b.zijnRaak }.takeIf { it > 0 } ?: "niets"} raak"
    @Composable fun Eigen(modifier: Modifier, lijnen: Boolean = true) = Zee(modifier, "Jouw zee: ${b.zijnRaak.size} keer geraakt", lijnen) { boot ->
        b.mijnVloot?.forEach { q -> boot(q, boot, if (q.all { it in b.zijnRaak }) 0.55f else 1f) }
        schoten(b.zijnRaak, b.zijnMis, b.zijnLaatste, inkt, zacht)
    }
    Blad(s.staat, if (b.mijnVloot == null && !klaar) "Zeeslag" else "Zeeslag tegen $hij", rechts = { if (!klaar) IcoonKnop(Iconen.Meer, "Meer", { stop = true }) }) {
        Schuif {
            if (!klaar && b.mijnVloot == null) { Opstellen(s, bezig) { v -> stuur(buildJsonObject { put("soort", "vloot"); put("schepen", json.encodeToJsonElement(v)) }) }; return@Schuif }
            if (klaar) EindUitslag(s)
            else {
                Kop(
                    when {
                        !b.opgesteld -> "Wacht tot $hij de vloot klaarlegt"
                        s.mijnBeurt -> if (doel.size < b.schoten) "Kies ${b.schoten} vakken" else "Klaar om te vuren"
                        else -> nieuws ?: "$hij is aan de beurt"
                    }, Modifier.padding(bottom = 8.dp), 21,
                )
            }
            if (b.opgesteld || klaar) {
                val midden = Modifier.align(Alignment.CenterHorizontally)
                Zee(midden.widthIn(max = 440.dp).fillMaxWidth().testTag("zee").pointerInput(Unit) {
                    detectTapGestures { o -> val c = size.width / ZN; tik((o.y / c).toInt().coerceIn(0, 9) * ZN + (o.x / c).toInt().coerceIn(0, 9)) }
                }, "Zee van $hij: ${b.raak.size} raak, ${b.mis.size} mis") { boot ->
                    b.gezonken.filterNotNull().forEach { q -> boot(q, boot, if (q.all { it in b.raak }) 0.55f else 1f) }
                    schoten(b.raak, b.mis, b.mijnLaatste, inkt, zacht)
                    val c = size.width / ZN
                    doel.forEach { i ->
                        val m = Offset((i % ZN + 0.5f) * c, (i / ZN + 0.5f) * c)
                        drawCircle(Color(0x59E0A614), c * 0.32f, m); drawCircle(inkt, c * 0.32f, m, style = Stroke(c * 0.07f))
                        listOf(Offset(1f, 0f), Offset(-1f, 0f), Offset(0f, 1f), Offset(0f, -1f)).forEach { d -> drawLine(inkt, m + d * (c * 0.18f), m + d * (c * 0.46f), c * 0.09f) }
                    }
                }
                val over = VLOOT.indices.map { i -> b.gezonken[i]?.all { it in b.raak } != true }
                FlowRow(midden.padding(vertical = 12.dp).semantics { contentDescription = "Nog ${over.count { it }} schepen van $hij" }, Arrangement.spacedBy(14.dp)) {
                    VLOOT.forEachIndexed { i, l -> Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) { repeat(l) { Box(Modifier.size(11.dp).clip(RoundedCornerShape(3.dp)).background(if (!over[i]) spelKleur("scrabble").copy(alpha = 0.45f) else if (K.donker) Color(0xFF9DB4C0) else Color(0xFF56707F))) } } }
                }
                if (!klaar) Knop(if (s.mijnBeurt) "Vuur (${doel.size} van ${b.schoten})" else "Wacht op $hij", {
                    val hier = doel
                    stuur(buildJsonObject { put("soort", "vuur"); put("cellen", json.encodeToJsonElement(hier)) }) { na ->
                        val raak = hier.count { it in na.raak }
                        val weg = na.gezonken.indices.filter { na.gezonken[it] != null && b.gezonken[it] == null }.map { NAMEN[it] }
                        nieuws = if (weg.isNotEmpty()) "Gezonken: ${opsomming(weg)}!" else if (raak > 0) "$raak keer raak!" else "Allemaal mis"
                        doel = emptyList()
                    }
                }, Modifier.fillMaxWidth(), aan = s.mijnBeurt && doel.size == b.schoten && !bezig, kleur = kleur)
            }
            if (b.opgesteld && !klaar) {
                // Tijdens het schieten is je eigen vloot een balkje; een tik laat hem groot zien.
                Row(
                    Modifier.fillMaxWidth().padding(top = 12.dp).clip(RoundedCornerShape(14.dp)).background(K.vak).clickable(onClickLabel = "Bekijk je vloot") { eigen = true }.padding(8.dp),
                    Arrangement.spacedBy(12.dp), Alignment.CenterVertically,
                ) {
                    Eigen(Modifier.size(64.dp), lijnen = false)
                    Column(Modifier.weight(1f)) {
                        Text("Jouw vloot", fontWeight = FontWeight.Bold)
                        Klein("Nog ${b.mijnVloot?.count { q -> !q.all { it in b.zijnRaak } } ?: 0} van ${VLOOT.size} schepen")
                        if (schade != null) Klein(schade)
                    }
                    Icon(Iconen.Op, null, Modifier.padding(end = 6.dp).size(20.dp), K.zacht)
                }
            } else {
                Kop("Jouw vloot", Modifier.padding(top = 20.dp, bottom = 8.dp), 18)
                Eigen(Modifier.align(Alignment.CenterHorizontally).widthIn(max = if (klaar) 230.dp else 440.dp).fillMaxWidth())
            }
        }
    }
    if (eigen) AlertDialog(
        onDismissRequest = { eigen = false }, confirmButton = { TextButton({ eigen = false }) { Text("Sluiten", color = K.inkt) } }, title = { Kop("Jouw vloot", maat = 21) },
        text = { Column { Eigen(Modifier.fillMaxWidth()); if (schade != null) Klein(schade, Modifier.padding(top = 10.dp)) } },
    )
    if (stop) Bevestig("De strijd opgeven?", "Dan wint $hij. Dit kun je niet terugdraaien.", "Opgeven", { stop = false }) { stuur(buildJsonObject { put("soort", "stop") }) }
}

@Composable
private fun Opstellen(s: DuelSpel, bezig: Boolean, klaar: (List<List<Int>>) -> Unit) {
    var v by remember { mutableStateOf(willekeurigeVloot()) }
    var sleep by remember { mutableStateOf<Triple<Int, List<Int>, Boolean>?>(null) } // welk schip, waar, en of het daar past
    Kop("Leg je vloot klaar", maat = 24)
    Klein("Sleep een schip om het te verplaatsen, tik erop om het te draaien. Schepen mogen elkaar raken.", Modifier.padding(top = 4.dp, bottom = 12.dp))
    fun vrij(q: List<Int>, nr: Int) = v.withIndex().none { (i, x) -> i != nr && x.any { it in q } }
    // Zet een schip met het gepakte deel op dit vak en schuift het zo nodig binnen het bord.
    fun leg(nr: Int, x: Int, y: Int, deel: Int, omlaag: Boolean): List<Int> {
        val l = VLOOT[nr]
        return if (omlaag) schip((y - deel).coerceIn(0, ZN - l) * ZN + x, l, true)!! else schip(y * ZN + (x - deel).coerceIn(0, ZN - l), l, false)!!
    }
    Zee(Modifier.widthIn(max = 440.dp).fillMaxWidth().testTag("opstel").pointerInput(Unit) {
        fun vak(o: Offset): Pair<Int, Int> { val c = size.width / ZN.toFloat(); return (o.x / c).toInt().coerceIn(0, 9) to (o.y / c).toInt().coerceIn(0, 9) }
        awaitEachGesture {
            val neer = awaitFirstDown()
            val (bx, by) = vak(neer.position)
            val begin = by * ZN + bx
            val nr = v.indexOfFirst { begin in it }
            if (nr < 0) return@awaitEachGesture
            neer.consume()
            val deel = v[nr].indexOf(begin)
            var ver = false
            while (true) {
                val e = awaitPointerEvent().changes.firstOrNull { it.id == neer.id } ?: break
                if (!e.pressed) break
                e.consume()
                val (x, y) = vak(e.position)
                if (!ver && y * ZN + x == begin) continue
                ver = true
                val q = leg(nr, x, y, deel, staat(v[nr]))
                sleep = Triple(nr, q, vrij(q, nr))
            }
            val d = sleep
            sleep = null
            if (ver) { if (d != null && d.third) v = v.mapIndexed { i, x -> if (i == nr) d.second else x } }
            else {
                // Draaien om het vak waar je tikt; past dat niet, dan een ander deel van het schip.
                val om = !staat(v[nr])
                val mag = (listOf(deel) + (0 until VLOOT[nr])).map { leg(nr, bx, by, it, om) }.firstOrNull { vrij(it, nr) }
                if (mag != null) v = v.mapIndexed { i, x -> if (i == nr) mag else x } else s.staat.melding = "Daar is geen ruimte om te draaien"
            }
        }
    }, "Jouw zee") { boot ->
        v.forEachIndexed { i, q -> if (i != sleep?.first) boot(q, boot) }
        sleep?.let { (_, q, goed) -> boot(q, if (goed) boot else Color(0xFFC93A33), 0.85f) }
    }
    Row(Modifier.fillMaxWidth().padding(top = 14.dp), Arrangement.spacedBy(10.dp)) {
        Knop("Schud", { v = willekeurigeVloot() }, Modifier.weight(1f), vol = false, icoon = Iconen.Schud)
        Knop("Klaar", { klaar(v) }, Modifier.weight(1f), aan = !bezig, kleur = spelKleur("zeeslag"))
    }
    Klein("Je schiet drie keer per beurt. Wie begint, schiet de eerste keer twee keer.", Modifier.padding(top = 14.dp))
}
