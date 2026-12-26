package nl.jasperkoning.spelkast.spellen

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DontMemoize
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import nl.jasperkoning.spelkast.*
import kotlin.math.abs

@Serializable private data class BordZet(val p: List<Int>, val x: String? = null, val na: String)
@Serializable private data class BordEinde(val winnaar: Int? = null, val hoe: String)
@Serializable private data class BordBeeld(
    val n: Int, val bord: String, val laatste: List<Int>, val schaak: Int, val weg: List<String>, val lijst: List<String>, val spelers: List<Int>,
    val ik: Int, val beurt: Int, val zetten: List<BordZet>, val remise: Int? = null, val einde: BordEinde? = null,
)
private val STUKNAAM = mapOf('q' to "dame", 'r' to "toren", 'b' to "loper", 'n' to "paard")
private val WIT = Color.White
private val WITRAND = Color(0xFF1C2B2F)
private val ZWART = Color(0xFF223036)
private val ZWARTRAND = Color(0xFF0C1518)
private val KROONTJE = PathParser().parsePathString("M7.8 13.4L7.2 8.4L10 10.4L12 7L14 10.4L16.8 8.4L16.2 13.4Z").toPath()

/** Een schaakstuk of damsteen in een vierkant vlak. */
private fun DrawScope.steen(t: Char, dam: Boolean, o: Offset, maat: Float) = op24(o, maat) {
    val wit = if (dam) t.lowercaseChar() == 'w' else t.isUpperCase()
    val vlak = if (wit) WIT else ZWART
    val rand = if (wit) WITRAND else ZWARTRAND
    val lijn = if (wit) WITRAND else Color(0xFFC9D5D2)
    if (dam) {
        val dubbel = t.isUpperCase()
        val m = Offset(12f, if (dubbel) 10.6f else 12f)
        if (dubbel) { drawCircle(vlak, 8.8f, Offset(12f, 14f)); drawCircle(rand, 8.8f, Offset(12f, 14f), style = Stroke(1.1f)) }
        drawCircle(vlak, 8.8f, m); drawCircle(rand, 8.8f, m, style = Stroke(1.1f)); drawCircle(lijn, 5.4f, m, style = Stroke(1.1f))
        if (dubbel) drawPath(KROONTJE, if (wit) Color(0xFFC98A12) else Color(0xFFEFB229))
    } else {
        val s = Tekeningen.nu.stukken.getValue(t.lowercase())
        drawPath(s.vlakPad, vlak)
        drawPath(s.vlakPad, rand, style = Stroke(1.1f, join = StrokeJoin.Round))
        drawPath(s.lijnPad, lijn, style = Stroke(1.1f, cap = StrokeCap.Round, join = StrokeJoin.Round))
    }
}

@Composable
fun Bordspel(s: DuelSpel) {
    val b = remember(s.partij) { s.partij.beeld.als<BordBeeld>() }
    val spel = s.partij.spel
    val dam = b.n == 10
    val kleur = spelKleur(spel)
    var weg by remember(s.partij.versie) { mutableStateOf(listOf<Int>()) } // de vakken die je tot nu toe aantikte
    var keus by remember(s.partij.versie) { mutableStateOf(listOf<BordZet>()) } // de zet die klaarstaat, bij promotie nog vier mogelijkheden
    var voorstel by remember(s.partij.versie) { mutableStateOf(false) }
    var stop by remember { mutableStateOf(false) }
    var alles by remember { mutableStateOf(false) }
    var bezig by remember { mutableStateOf(false) }
    val af = s.partij.klaar
    val mijn = !af && b.beurt == b.ik && !bezig
    val klaar = keus.singleOrNull()
    val bord = klaar?.na ?: b.bord
    fun past(q: List<Int>) = b.zetten.filter { it.p.size >= q.size && it.p.subList(0, q.size) == q }
    val doelen = if (mijn && weg.isNotEmpty() && klaar == null) past(weg).filter { it.p.size > weg.size }.flatMap { listOf(it.p[weg.size], it.p.last()) }.toSet() else emptySet()
    val kan = if (mijn && weg.isEmpty()) b.zetten.map { it.p[0] }.toSet() else emptySet()
    fun wis() { weg = emptyList(); keus = emptyList() }
    fun tik(i: Int) {
        if (!mijn) return
        if (klaar != null) return wis()
        if (weg.isNotEmpty() && i in doelen) {
            val verder = past(weg + i)
            val einde = verder.filter { it.p.size == weg.size + 1 }
            if (einde.isNotEmpty()) { weg = einde[0].p; keus = einde; return }
            if (verder.isNotEmpty()) { weg = weg + i; return }
            val e = past(weg).first { it.p.last() == i }
            weg = e.p; keus = listOf(e); return
        }
        if (past(listOf(i)).isNotEmpty()) { weg = listOf(i); return }
        if (dam && weg.isEmpty() && bord[i].lowercaseChar() == (if (b.ik == 1) 'z' else 'w'))
            s.staat.melding = if (b.zetten.any { it.p.size > 2 || abs(it.p[0] - it.p[1]) > 11 }) "Slaan is verplicht. De stenen die mogen, lichten op." else "Deze steen kan niet."
        wis()
    }
    fun stuur(z: JsonObject) { bezig = true; s.staat.doe { try { s.zet(z); s.staat.ververs() } finally { bezig = false } } }
    val ik = b.ik.coerceAtLeast(0)
    val hij = s.staat.lid(b.spelers[1 - ik])
    val draai = b.ik == 1
    val spoor = klaar?.p ?: weg.ifEmpty { b.laatste }
    // Een verwijzing als ::tik telt als gelijk, ook als de gegevens erachter nieuw zijn. Vandaar steeds een verse functie.
    val tikNu by rememberUpdatedState(@DontMemoize { i: Int -> tik(i) })

    Blad(s.staat, s.thuis.duels.find { it.id == spel }?.naam ?: spel, rechts = { if (!af) IcoonKnop(Iconen.Meer, "Meer", { stop = true }) }) {
        Schuif(naarBoven = af) {
            if (af) { EindUitslag(s); Klein("${if (b.einde?.winnaar == null) "Remise" else "Beslist"}: ${b.einde?.hoe}.", Modifier.padding(bottom = 10.dp)) }
            Speler(s, b, 1 - ik, dam)
            Canvas(
                Modifier.padding(vertical = 8.dp).widthIn(max = 520.dp).fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(8.dp)).testTag("speelbord")
                    .semantics { contentDescription = "Speelbord, ${if (af) "afgelopen" else if (b.beurt == b.ik) "jij bent aan zet" else "${hij.naam} is aan zet"}${b.lijst.lastOrNull()?.let { ", laatste zet $it" } ?: ""}" }
                    .pointerInput(b.n, draai) {
                        detectTapGestures { o ->
                            val c = size.width / b.n.toFloat()
                            val i = (o.y / c).toInt().coerceIn(0, b.n - 1) * b.n + (o.x / c).toInt().coerceIn(0, b.n - 1)
                            tikNu(if (draai) b.n * b.n - 1 - i else i)
                        }
                    },
            ) {
                val c = size.width / b.n
                for (d in 0 until b.n * b.n) {
                    val i = if (draai) b.n * b.n - 1 - d else d
                    val o = Offset(d % b.n * c, d / b.n * c)
                    val donker = (i / b.n + i % b.n) % 2 == 1
                    drawRect(
                        when {
                            b.schaak == i && klaar == null -> Color(0xFFE2766C)
                            i in spoor -> if (dam) Color(0xFFDCAE4C) else if (donker) Color(0xFFD3AD42) else Color(0xFFF0D680)
                            dam -> if (donker) Color(0xFFA8714F) else Color(0xFFF3E6D3)
                            else -> if (donker) Color(0xFF7C9F9D) else Color(0xFFEEF0E6)
                        }, o, Size(c + 1, c + 1),
                    )
                }
                for (d in 0 until b.n * b.n) {
                    val i = if (draai) b.n * b.n - 1 - d else d
                    val o = Offset(d % b.n * c, d / b.n * c)
                    val m = o + Offset(c / 2, c / 2)
                    if (bord[i] != '.') steen(bord[i], dam, o + Offset(c * 0.04f, c * 0.04f), c * 0.92f)
                    if (dam && i in kan) drawCircle(Color(0xFFFFE08A), c * 0.43f, m, style = Stroke(2.dp.toPx()))
                    if (i in doelen) { if (bord[i] == '.') drawCircle(WITRAND.copy(alpha = 0.42f), c * 0.16f, m) else drawCircle(WITRAND.copy(alpha = 0.5f), c * 0.44f, m, style = Stroke(4.dp.toPx())) }
                }
            }
            Speler(s, b, ik, dam)
            if (!af && b.remise != null && b.remise != s.ik) {
                Tussen(12)
                Kaart(vulling = 13.dp) {
                    Text("${hij.naam} stelt remise voor", fontWeight = FontWeight.Bold)
                    Klein("Doe gewoon een zet als je door wilt spelen.", Modifier.padding(bottom = 10.dp))
                    Knop("Remise aannemen", { stuur(buildJsonObject { put("soort", "remise") }) }, Modifier.fillMaxWidth(), aan = !bezig, vol = false)
                }
            }
            if (!af) Kop(
                when {
                    b.beurt != b.ik -> "${hij.naam} is aan de beurt" + if (b.remise == s.ik) ", je stelde remise voor" else ""
                    klaar != null -> "Deze zet spelen?"
                    weg.size > 1 -> "Tik het volgende veld aan"
                    b.schaak >= 0 -> "Je staat schaak"
                    else -> "Jij bent aan zet"
                }, Modifier.padding(vertical = 12.dp), 20,
            )
            if (klaar != null && !af) {
                Row(Modifier.clip(RoundedCornerShape(12.dp)).clickable(role = Role.Checkbox) { voorstel = !voorstel }.padding(end = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(voorstel, { voorstel = it }, colors = CheckboxDefaults.colors(checkedColor = K.petrol, checkmarkColor = Color.White))
                    Text("Stel remise voor bij deze zet")
                }
                Row(Modifier.fillMaxWidth().padding(top = 6.dp), Arrangement.spacedBy(10.dp)) {
                    Knop("Andere zet", { wis() }, Modifier.weight(1f), vol = false)
                    Knop("Speel deze zet", { stuur(buildJsonObject { put("soort", "zet"); putJsonArray("p") { klaar.p.forEach { add(it) } }; klaar.x?.let { put("x", it) }; if (voorstel) put("voorstel", true) }) }, Modifier.weight(1f), aan = !bezig, kleur = kleur)
                }
            }
            if (b.lijst.isNotEmpty()) {
                val van = (b.lijst.size - 6).coerceAtLeast(0)
                Text(
                    b.lijst.drop(van).mapIndexed { k, z -> val i = van + k; (if (i % 2 == 0) "${i / 2 + 1}. " else if (k == 0) "${i / 2 + 1}... " else "") + z }.joinToString("  "),
                    Modifier.padding(top = 14.dp).fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(K.vak).clickable(role = Role.Button, onClickLabel = "Alle zetten") { alles = true }.padding(horizontal = 13.dp, vertical = 11.dp), fontSize = 15.sp,
                )
            }
            Tussen(16)
        }
    }
    if (keus.size > 1) Uitleg("Waarin verandert de pion?", { wis() }) {
        Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) {
            keus.forEach { z ->
                val t = z.x!![0]
                Column(Modifier.weight(1f).clip(RoundedCornerShape(12.dp)).background(Color(0xFF7C9F9D)).clickable(role = Role.Button) { keus = listOf(z) }.padding(vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Canvas(Modifier.size(46.dp)) { steen(if (b.ik == 1) t else t.uppercaseChar(), false, Offset.Zero, size.width) }
                    Text(STUKNAAM[t] ?: "", color = ZWARTRAND, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
    if (alles) Uitleg("Alle zetten", { alles = false }) {
        Column(Modifier.heightIn(max = 380.dp).verticalScroll(rememberScrollState())) {
            b.lijst.chunked(2).forEachIndexed { i, z -> Row(Modifier.fillMaxWidth().padding(vertical = 2.dp)) { Text("${i + 1}.", Modifier.width(38.dp), color = K.zacht); Text(z[0], Modifier.weight(1f)); Text(z.getOrElse(1) { "" }, Modifier.weight(1f)) } }
        }
    }
    if (stop) Bevestig("De partij opgeven?", "Dan wint ${hij.naam}. Dit kun je niet terugdraaien.", "Opgeven", { stop = false }) { stuur(buildJsonObject { put("soort", "stop") }) }
}

@Composable
private fun Speler(s: DuelSpel, b: BordBeeld, k: Int, dam: Boolean) = Row(
    Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).then(if (!s.partij.klaar && b.beurt == k) Modifier.background(K.vak) else Modifier).padding(horizontal = 10.dp, vertical = 7.dp),
    Arrangement.spacedBy(9.dp), Alignment.CenterVertically,
) {
    Gezicht(s.staat.lid(b.spelers[k]), 30.dp)
    Text(if (k == b.ik) "Jij" else s.staat.lid(b.spelers[k]).naam, fontWeight = FontWeight.Bold)
    Klein(if (k == 1) "zwart" else "wit")
    val weg = b.weg[k].toList().sortedBy { "pnbrq".indexOf(it.lowercaseChar()) }
    // De geslagen stukken schuiven over elkaar, zodat ze altijd passen.
    Box(Modifier.weight(1f), Alignment.CenterEnd) {
        if (weg.isNotEmpty()) Canvas(Modifier.clip(RoundedCornerShape(9.dp)).background(Color(0xFF7C9F9D)).padding(horizontal = 5.dp, vertical = 2.dp).width((10 + weg.size * 10).dp.coerceAtMost(150.dp)).height(18.dp).semantics { contentDescription = "${weg.size} geslagen" }) {
            val m = 18.dp.toPx()
            val stap = ((size.width - m) / weg.size).coerceAtMost(10.dp.toPx())
            weg.forEachIndexed { i, t -> steen(t, dam, Offset(size.width - m - (weg.size - 1 - i) * stap, 0f), m) }
        }
    }
}
