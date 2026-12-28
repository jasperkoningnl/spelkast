package nl.jasperkoning.spelkast

import androidx.compose.foundation.Canvas
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.widthIn
import androidx.compose.runtime.key
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import kotlinx.coroutines.delay
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.put
import java.time.LocalDate
import java.time.temporal.IsoFields

fun mv(n: Int, een: String, meer: String) = "$n ${if (n == 1) een else meer}"

val METAAL = mapOf("brons" to Color(0xFFC98148), "zilver" to Color(0xFFAEBBC1), "goud" to Color(0xFFEFB229))
val BEKERNAAM = mapOf("brons" to "Bronzen beker", "zilver" to "Zilveren beker", "goud" to "Gouden beker")

/** Een beker in zijn metaal. */
@Composable
fun Beker(metaal: String, maat: Dp = 62.dp, modifier: Modifier = Modifier) {
    val m = METAAL[metaal] ?: K.zacht
    Canvas(modifier.size(maat)) {
        val b = Tekeningen.nu.beker
        op24(Offset.Zero, size.width) {
            drawPath(b.lijnPad, m, style = Stroke(1.8f, cap = StrokeCap.Round, join = StrokeJoin.Round))
            b.vlakPad.forEach { drawPath(it, m) }
            drawPath(PathParser().parsePathString("M8 4.6V8.6C8 10.6 8.7 12 9.8 13").toPath(), Color.White.copy(alpha = 0.6f), style = Stroke(1.3f, cap = StrokeCap.Round))
        }
    }
}

/** "Woordle · 21 dec t/m 27 dec · 330 punten" zonder het spel. */
fun bekerRegel(b: BekerInfo): String {
    val w = if (b.waarde % 1.0 == 0.0) "${b.waarde.toInt()}" else "${b.waarde.toInt()}½"
    return "${b.naam} · $w ${if (b.eenheid == "punten") "punten" else if (b.waarde == 1.0) "overwinning" else "overwinningen"}"
}

/** Wat onder een beker op de plank staat: weeknummer, korte maand of het jaar. */
fun bekerLabel(b: BekerInfo) = when (b.periode) {
    "week" -> "wk ${LocalDate.parse(b.van).get(IsoFields.WEEK_OF_WEEK_BASED_YEAR)}"
    "maand" -> b.naam.split(" ").let { "${it[0].take(3)} ${it.getOrElse(1) { "" }}" }
    else -> b.naam
}

@Composable
fun Uitleg(titel: String, weg: () -> Unit, inhoud: @Composable ColumnScope.() -> Unit) = AlertDialog(
    onDismissRequest = weg, title = { Kop(titel, maat = 21) }, text = { Column(content = inhoud) },
    confirmButton = { TextButton(weg) { Text("Sluiten", color = K.inkt, fontWeight = FontWeight.Bold) } },
)

@Composable
fun KastScherm(staat: Staat, t: Thuis, id: Int) {
    var kast by remember { mutableStateOf<Prijzenkast?>(null) }
    var fout by remember { mutableStateOf<String?>(null) }
    var poging by remember { mutableStateOf(0) }
    var open by remember { mutableStateOf<BekerInfo?>(null) }
    LaunchedEffect(poging) { try { kast = staat.api.haal("prijzenkast/$id").als<Prijzenkast>() } catch (e: ApiFout) { if (e.status == 401) staat.fout(e) else fout = e.message } }
    val alle = t.dagspellen.map { it.id to it.naam } + t.duels.map { it.id to it.naam }
    fun spelNaam(s: String) = alle.firstOrNull { it.first == s }?.second ?: s
    Blad(staat, if (id == t.ik.id) "Jouw prijzenkast" else "Prijzenkast van ${staat.lid(id).naam}") {
        val k = kast
        if (k == null) Laden(fout) { fout = null; poging++ }
        else Schuif {
            if (k.bekers.isEmpty()) Klein("Nog leeg.", Modifier.padding(top = 8.dp))
            alle.forEach { (spel, naam) ->
                val hier = k.bekers.filter { it.spel == spel }
                if (hier.isEmpty()) return@forEach
                Kop(naam, maat = 18)
                hier.chunked(4).forEach { rij ->
                    Row(Modifier.fillMaxWidth().padding(top = 6.dp)) {
                        rij.forEach { b ->
                            Column(
                                Modifier.weight(1f).clip(RoundedCornerShape(12.dp)).clickable(role = Role.Button) { open = b }.padding(vertical = 4.dp)
                                    .clearAndSetSemantics { contentDescription = "${BEKERNAAM[b.metaal]}, ${b.naam}" },
                                horizontalAlignment = Alignment.CenterHorizontally,
                            ) {
                                Beker(b.metaal, 46.dp)
                                Klein(bekerLabel(b), uitlijnen = TextAlign.Center)
                            }
                        }
                        repeat(4 - rij.size) { Box(Modifier.weight(1f)) }
                    }
                    Tussen(4)
                    Plankje()
                }
                Tussen(6)
            }
            Tussen(12)
        }
    }
    open?.let { b ->
        Uitleg(BEKERNAAM[b.metaal] ?: "", { open = null }) {
            Text("${spelNaam(b.spel)} · ${bekerRegel(b)}" + if (b.met.isNotEmpty()) ", samen met ${b.met.joinToString(" en ") { staat.lid(it).naam }}" else "")
        }
    }
}

/** De plank waar dozen en bekers op staan. */
@Composable
fun Plankje() {
    Box(Modifier.fillMaxWidth().height(9.dp).clip(RoundedCornerShape(3.dp)).background(if (K.donker) Color(0xFF2B4247) else K.petrol))
    Tussen(12)
}

private const val MAX = 6

@Composable
fun FavorietenScherm(staat: Staat, t: Thuis) {
    var dag by remember { mutableStateOf(t.favorieten.dag) }
    var samen by remember { mutableStateOf(t.favorieten.samen) }
    Blad(staat, "Favorieten") {
        Schuif(Modifier.weight(1f)) {
            Deel(staat, "Vandaag", "Deze puzzels staan bovenaan je beginscherm, in deze volgorde. De rest vind je eronder.", t.dagspellen.map { it.id to it.naam }, dag) { dag = it }
            Tussen(26)
            Deel(staat, "Samen", "Deze spellen staan klaar om iemand uit te dagen.", t.duels.map { it.id to it.naam }, samen) { samen = it }
        }
        Box(Modifier.padding(horizontal = 18.dp, vertical = 12.dp).navPad()) {
            Knop("Bewaar", {
                staat.doe {
                    fun l(x: List<String>) = JsonArray(x.map { JsonPrimitive(it) })
                    staat.thuis = staat.api.stuur("favorieten") { put("dag", l(dag)); put("samen", l(samen)) }.als<Thuis>()
                    staat.melding = "Bewaard"
                    staat.terug()
                }
            }, Modifier.fillMaxWidth())
        }
    }
}

@Composable
private fun Deel(staat: Staat, kop: String, uitleg: String, alle: List<Pair<String, String>>, fav: List<String>, zet: (List<String>) -> Unit) {
    val namen = alle.toMap()
    fun ruil(i: Int, j: Int) = zet(fav.toMutableList().also { it[i] = fav[j]; it[j] = fav[i] })
    Kop(kop, maat = 21)
    Klein(uitleg, Modifier.padding(bottom = 4.dp))
    fav.forEachIndexed { i, id ->
        val naam = namen[id] ?: id
        Row(Modifier.padding(top = 8.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(K.kaart).randje().padding(start = 10.dp, top = 6.dp, bottom = 6.dp, end = 2.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("${i + 1}", Modifier.width(18.dp), color = K.zacht, fontWeight = FontWeight.Bold)
            DoosTegel(id, Modifier.size(40.dp))
            Text(naam, Modifier.weight(1f).padding(start = 10.dp), fontWeight = FontWeight.Bold, maxLines = 1)
            IcoonKnop(Iconen.Op, "$naam omhoog", { ruil(i, i - 1) }, Modifier.width(42.dp), aan = i > 0)
            IcoonKnop(Iconen.Af, "$naam omlaag", { ruil(i, i + 1) }, Modifier.width(42.dp), aan = i < fav.lastIndex)
            IcoonKnop(Iconen.Kruis, "$naam weghalen", { zet(fav - id) }, Modifier.width(42.dp), aan = fav.size > 1)
        }
    }
    val rest = alle.filter { it.first !in fav }
    if (rest.isEmpty()) return
    Klein("Niet bij je favorieten", Modifier.padding(top = 14.dp))
    rest.forEach { (id, naam) ->
        Row(
            Modifier.padding(top = 8.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(K.kaart).randje()
                .clickable(role = Role.Button) { if (fav.size >= MAX) staat.melding = "Je hebt al zes favorieten. Haal er eerst een weg." else zet(fav + id) }
                .clearAndSetSemantics { contentDescription = "$naam toevoegen" }.padding(start = 10.dp, top = 6.dp, bottom = 6.dp, end = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            DoosTegel(id, Modifier.size(40.dp))
            Text(naam, Modifier.weight(1f).padding(start = 10.dp), fontWeight = FontWeight.Bold)
            Icon(Iconen.Plus, null)
        }
    }
}

private val PERIODE = mapOf("week" to "de week", "maand" to "de maand", "jaar" to "het jaar")

/** Nieuwe bekers een voor een. Na de tik zakt de beker op de plank, dan komt de volgende. */
@Composable
fun BekerMelding(staat: Staat, t: Thuis) {
    val b = t.nieuweBekers.firstOrNull() ?: return
    var weg by remember(b.id) { mutableStateOf(false) }
    val zak by animateFloatAsState(if (weg) 1f else 0f, tween(900, easing = CubicBezierEasing(0.5f, 0f, 0.3f, 1.2f)), label = "zak")
    val plank by animateFloatAsState(if (weg) 1f else 0f, tween(300), label = "plank")
    LaunchedEffect(weg) {
        if (!weg) return@LaunchedEffect
        delay(1100)
        staat.thuis = staat.thuis?.let { it.copy(nieuweBekers = it.nieuweBekers.filter { x -> x.id != b.id }) }
    }
    val spel = (t.dagspellen.map { it.id to it.naam } + t.duels.map { it.id to it.naam }).firstOrNull { it.first == b.spel }?.second ?: b.spel
    Box(
        Modifier.fillMaxSize().background(Color(0x99061215)).clickable(remember { MutableInteractionSource() }, null) {}.padding(20.dp),
        Alignment.Center,
    ) {
        key(b.id) {
            Column(
                Modifier.widthIn(max = 360.dp).fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(K.kaart).padding(start = 20.dp, end = 20.dp, top = 22.dp, bottom = 20.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Box(Modifier.fillMaxWidth().height(150.dp)) {
                    Beker(b.metaal, 104.dp, Modifier.align(Alignment.TopCenter).padding(top = 8.dp).graphicsLayer {
                        transformOrigin = TransformOrigin(0.5f, 1f)
                        scaleX = 1f - 0.45f * zak; scaleY = 1f - 0.45f * zak; translationY = 28.dp.toPx() * zak
                    })
                    Box(Modifier.align(Alignment.BottomCenter).padding(bottom = 8.dp).fillMaxWidth(0.56f).height(8.dp).alpha(plank).clip(RoundedCornerShape(4.dp)).background(if (K.donker) Color(0xFF2B4247) else K.petrol))
                }
                Kop(BEKERNAAM[b.metaal] ?: "", maat = 24, uitlijnen = TextAlign.Center)
                Tussen(4)
                Text("Je won ${PERIODE[b.periode]} bij $spel", fontSize = 17.sp, textAlign = TextAlign.Center)
                Tussen(4)
                Klein(bekerRegel(b) + if (b.met.isNotEmpty()) ", samen met ${b.met.joinToString(" en ") { staat.lid(it).naam }}" else "", uitlijnen = TextAlign.Center)
                Tussen(12)
                Knop("Zet in de kast", {
                    weg = true
                    staat.doe { runCatching { staat.api.stuur("bekers/gezien") { put("ids", JsonArray(listOf(JsonPrimitive(b.id)))) } } }
                }, Modifier.fillMaxWidth(), aan = !weg)
            }
        }
    }
}
