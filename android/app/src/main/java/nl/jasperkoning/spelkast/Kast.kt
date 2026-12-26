package nl.jasperkoning.spelkast

import androidx.compose.foundation.Canvas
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
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.put

fun mv(n: Int, een: String, meer: String) = "$n ${if (n == 1) een else meer}"

private val METAAL = listOf(Color.Transparent, Color(0xFFC98148), Color(0xFFAEBBC1), Color(0xFFEFB229))
private val NIVEAU = listOf("", "brons", "zilver", "goud")

/** Niveau 0 is een lege plek op de plank. */
@Composable
fun Beker(niveau: Int, kleur: Color? = null, maat: Dp = 62.dp) {
    val leeg = K.zacht
    Canvas(Modifier.size(maat).alpha(if (niveau > 0) 1f else 0.45f)) {
        val b = Tekeningen.nu.beker
        op24(Offset.Zero, size.width) {
            val vol = niveau > 0
            drawPath(b.lijnPad, if (vol) METAAL[niveau] else leeg, style = Stroke(if (vol) 1.8f else 1f, cap = StrokeCap.Round, join = StrokeJoin.Round))
            b.vlakPad.forEach { if (vol) drawPath(it, METAAL[niveau]) else drawPath(it, leeg, style = Stroke(1f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(2f, 1.6f)))) }
            if (vol) {
                drawPath(PathParser().parsePathString("M8 4.6V8.6C8 10.6 8.7 12 9.8 13").toPath(), Color.White.copy(alpha = 0.6f), style = Stroke(1.3f, cap = StrokeCap.Round))
                if (kleur != null) { drawCircle(Color.White, 3.4f, Offset(12.6f, 8.2f)); drawCircle(kleur, 2.7f, Offset(12.6f, 8.2f)) }
            }
        }
    }
}

@Serializable data class Trap(val id: String, val naam: String, val spel: String? = null, val aantal: Int, val niveau: Int, val volgende: Int? = null, val uitleg: String)
@Serializable data class UniekeBeker(val naam: String, val maand: String, val spel: String? = null)
@Serializable data class KastBeeld(val lid: Int, val trappen: List<Trap>, val uniek: List<UniekeBeker>)

@Composable
fun Uitleg(titel: String, weg: () -> Unit, inhoud: @Composable ColumnScope.() -> Unit) = AlertDialog(
    onDismissRequest = weg, title = { Kop(titel, maat = 21) }, text = { Column(content = inhoud) },
    confirmButton = { TextButton(weg) { Text("Sluiten", color = K.inkt, fontWeight = FontWeight.Bold) } },
)

@Composable
fun KastScherm(staat: Staat, t: Thuis, id: Int) {
    var kast by remember { mutableStateOf<KastBeeld?>(null) }
    var fout by remember { mutableStateOf<String?>(null) }
    var poging by remember { mutableStateOf(0) }
    var open by remember { mutableStateOf<Trap?>(null) }
    LaunchedEffect(poging) { try { kast = staat.api.haal("kast/$id").als<KastBeeld>() } catch (e: ApiFout) { if (e.status == 401) staat.fout(e) else fout = e.message } }
    val ik = id == t.ik.id
    Blad(staat, if (ik) "Jouw prijzenkast" else "Prijzenkast van ${staat.lid(id).naam}") {
        val k = kast
        if (k == null) Laden(fout) { fout = null; poging++ }
        else Schuif {
            fun aantal(x: Trap) = if (x.id == "reeks") mv(x.aantal, "dag", "dagen") else "${x.aantal} keer"
            Row(verticalAlignment = Alignment.CenterVertically) {
                Gezicht(staat.lid(id), 48.dp)
                Column(Modifier.padding(start = 14.dp)) {
                    Kop(mv(k.trappen.count { it.niveau > 0 } + k.uniek.size, "beker", "bekers"), maat = 22)
                    Klein("Tik op een beker om te zien hoe je hem wint.")
                }
            }
            Tussen(14)
            k.uniek.forEach { u ->
                Kaart(Modifier.padding(bottom = 8.dp), vulling = 11.dp) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Beker(3, u.spel?.let(::spelKleur) ?: Color(0xFF12282D), 52.dp)
                        Column(Modifier.padding(start = 12.dp)) { Text(u.naam, fontWeight = FontWeight.Bold); Klein(u.maand) }
                    }
                }
            }
            k.trappen.chunked(3).forEach { rij ->
                Row(Modifier.fillMaxWidth()) {
                    rij.forEach { x ->
                        Column(
                            Modifier.weight(1f).clip(RoundedCornerShape(14.dp)).clickable(role = Role.Button) { open = x }.padding(horizontal = 2.dp, vertical = 10.dp)
                                .clearAndSetSemantics { contentDescription = "${x.naam}, ${if (x.niveau > 0) "${NIVEAU[x.niveau]}, ${aantal(x)}" else "nog niet gewonnen"}" },
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Beker(x.niveau, x.spel?.let(::spelKleur))
                            Box(Modifier.heightIn(min = 38.dp).padding(top = 4.dp), Alignment.Center) { Text(x.naam.replace("-", "-\u200B"), textAlign = TextAlign.Center, fontWeight = FontWeight.Bold, fontSize = 14.sp, lineHeight = 17.sp) }
                            Klein(if (x.aantal > 0) aantal(x) else "nog leeg")
                        }
                    }
                    repeat(3 - rij.size) { Box(Modifier.weight(1f)) }
                }
                Plankje()
            }
            Klein("Een beker van de dag of week wordt uitgereikt als minstens drie mensen speelden. Elke maand is er ook een algemeen kampioen en een kampioen per partijspel. Die bekers zijn uniek.", Modifier.padding(top = 8.dp, bottom = 16.dp))
        }
    }
    open?.let { x ->
        Uitleg(x.naam + if (x.niveau > 0) ", ${NIVEAU[x.niveau]}" else "", { open = null }) {
            Text("${x.uitleg} " + (x.volgende?.let { "Bij ${if (x.id == "reeks") "$it dagen" else "$it keer"} wordt hij ${NIVEAU[x.niveau + 1]}." } ?: "Hoger dan goud gaat niet, maar hij telt gewoon door."))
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
