package nl.jasperkoning.spelkast.spellen

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DontMemoize
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import nl.jasperkoning.spelkast.*

@Serializable private data class Verdachte(val naam: String, val rol: String, val tips: List<String>)
@Serializable private data class Zaak(val n: Int, val titel: String, val kamers: List<String>, val kamer: List<Int>, val dingen: List<String>, val mensen: List<Verdachte>, val plek: List<Int>, val dader: Int)
@Serializable private data class ZaakZet(val t: String, val p: Int = -1)
private data class Opstelling(val plek: List<Int>, val kruis: Set<Int>)

private val VLOER = listOf(0xFFF6DCC4, 0xFFD3E6C9, 0xFFCFE0F0, 0xFFECD5E8, 0xFFF4E7B4, 0xFFD8DCD4).map { Color(it) }
private val DICHT = setOf("plant", "tafel", "kast", "lamp")
private val INKT = Color(0xFF12282D)

@Composable
fun Dader(s: DagSpel) {
    val p = remember(s.puzzel) { s.puzzel.als<Zaak>() }
    val n = p.n
    val v = n - 1 // de laatste is het slachtoffer
    val zetten = s.zetten.map { it.als<ZaakZet>() }
    val hints = zetten.filter { it.t == "h" }.map { it.p }.toSet()
    val af = s.klaar || zetten.any { it.t == "k" }
    val context = LocalContext.current
    val opslag = remember { Opslag(context) }
    val sleutel = remember(p) { "${p.titel}${p.kamer.joinToString("")}${p.mensen[0].naam}" }
    var stand by remember(p) {
        val oud = opslag.lees("dader")?.split("|")?.takeIf { it.size == 3 && it[0] == sleutel }?.let { d -> Opstelling(d[1].split(",").map { it.toIntOrNull() ?: -1 }, d[2].split(",").mapNotNull { it.toIntOrNull() }.toSet()) }?.takeIf { it.plek.size == n }
        mutableStateOf(oud ?: Opstelling(List(n) { -1 }, emptySet()))
    }
    var terug by remember(p) { mutableStateOf(listOf<Opstelling>()) }
    var wie by remember(p) { mutableStateOf<Int?>(null) }
    LaunchedEffect(stand) { opslag.bewaar("dader", "$sleutel|${stand.plek.joinToString(",")}|${stand.kruis.joinToString(",")}") }

    val plek = stand.plek.mapIndexed { q, x -> if (af || q in hints) p.plek[q] else x }
    fun naar(x: Opstelling) { terug = (terug + stand).takeLast(60); stand = x }
    fun dicht(i: Int) = p.dingen[i] in DICHT
    fun bezet(i: Int, zonder: Int?) = plek.indices.any { q -> q != zonder && plek[q] >= 0 && (plek[q] / n == i / n || plek[q] % n == i % n) }
    fun tik(i: Int) {
        if (af || dicht(i)) return
        val daar = plek.indexOf(i)
        val w = wie
        when {
            w == null && daar >= 0 -> wie = daar
            w == null -> naar(stand.copy(kruis = if (i in stand.kruis) stand.kruis - i else stand.kruis + i))
            w in hints -> s.zeg("${p.mensen[w].naam} staat al goed.")
            daar == w -> naar(stand.copy(plek = plek.mapIndexed { q, x -> if (q == w) -1 else x }))
            daar >= 0 -> wie = daar
            bezet(i, w) -> s.zeg("In elke rij en kolom staat maar een persoon.")
            else -> { naar(Opstelling(plek.mapIndexed { q, x -> if (q == w) i else x }, stand.kruis - i)); wie = null }
        }
    }
    fun kleurVan(q: Int) = if (q == v) Color(0xFF4A5A60) else LidKleuren[listOf(0, 1, 2, 3, 6, 5).getOrElse(q) { 7 }]
    // Een verwijzing als ::tik telt als gelijk, ook als de gegevens erachter nieuw zijn. Vandaar steeds een verse functie.
    val tikNu by rememberUpdatedState(@DontMemoize { i: Int -> tik(i) })
    val slachtoffer = p.mensen[v].naam

    Kop(p.titel, maat = 24)
    if (af) Text(buildAnnotatedString {
        withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append("${p.mensen[p.dader].naam}, ${p.mensen[p.dader].rol}, heeft het gedaan.") }
        append(" Alleen ${p.mensen[p.dader].naam} was samen met $slachtoffer in dezelfde kamer.")
    }, Modifier.padding(top = 4.dp, bottom = 12.dp), color = K.zacht, fontSize = 14.sp, lineHeight = 19.sp)
    else Klein("$slachtoffer is vermoord. Zet iedereen op de juiste plek. Wie met $slachtoffer in de kamer was, is de dader.", Modifier.padding(top = 4.dp, bottom = 12.dp))
    val meter = rememberTextMeasurer(cacheSize = 32)
    BoxWithConstraints(Modifier.widthIn(max = 460.dp).fillMaxWidth()) {
        val breed = maxWidth
        val letter = with(LocalDensity.current) { (breed / n * 0.33f).toSp() }
        val initialen = remember(p, letter) { p.mensen.map { meter.measure(it.naam.take(1), TextStyle(fontFamily = KopLetter, fontWeight = FontWeight.Bold, fontSize = letter, color = Color.White)) } }
        val kop = with(LocalDensity.current) { 10.5.dp.toSp() }
        val kamers = remember(p) { p.kamers.map { meter.measure(it, TextStyle(fontFamily = TekstLetter, fontWeight = FontWeight.Bold, fontSize = kop, color = INKT), maxLines = 1) } }
        Canvas(
            Modifier.size(breed).clip(RoundedCornerShape(6.dp)).testTag("plattegrond").semantics { contentDescription = "Plattegrond van $n bij $n, ${plek.count { it >= 0 }} van $n mensen geplaatst" }
                .then(if (af) Modifier else Modifier.pointerInput(p) { detectTapGestures { o -> val c = size.width / n.toFloat(); tikNu((o.y / c).toInt().coerceIn(0, n - 1) * n + (o.x / c).toInt().coerceIn(0, n - 1)) } }),
        ) {
            val c = size.width / n
            for (i in p.kamer.indices) drawRect(VLOER[p.kamer[i]], Offset(i % n * c, i / n * c), Size(c + 1, c + 1))
            for (i in 1 until n) {
                drawLine(INKT.copy(alpha = 0.12f), Offset(i * c, 0f), Offset(i * c, size.height), 1.dp.toPx())
                drawLine(INKT.copy(alpha = 0.12f), Offset(0f, i * c), Offset(size.width, i * c), 1.dp.toPx())
            }
            for (i in p.kamer.indices) {
                val o = Offset(i % n * c, i / n * c)
                val m = o + Offset(c / 2, c / 2)
                val q = plek.indexOf(i)
                Tekeningen.nu.dingen[p.dingen[i]]?.let { d -> if (q >= 0) op24(o + Offset(c * 0.58f, c * 0.58f), c * 0.38f) { vormen(d) } else op24(o + Offset(c * 0.2f, c * 0.24f), c * 0.6f) { vormen(d) } }
                if (q < 0 && !af && !dicht(i)) {
                    val vol = i in stand.kruis
                    if (vol || bezet(i, null)) {
                        val d = c * 0.1f
                        val kleur = INKT.copy(alpha = if (vol) 0.85f else 0.25f)
                        drawLine(kleur, m + Offset(-d, -d), m + Offset(d, d), 2.dp.toPx(), StrokeCap.Round)
                        drawLine(kleur, m + Offset(-d, d), m + Offset(d, -d), 2.dp.toPx(), StrokeCap.Round)
                    }
                }
            }
            val dik = 4.dp.toPx()
            for (i in p.kamer.indices) {
                val x = i % n * c
                val y = i / n * c
                if (i % n < n - 1 && p.kamer[i] != p.kamer[i + 1]) drawLine(INKT, Offset(x + c, y), Offset(x + c, y + c), dik, StrokeCap.Square)
                if (i < n * n - n && p.kamer[i] != p.kamer[i + n]) drawLine(INKT, Offset(x, y + c), Offset(x + c, y + c), dik, StrokeCap.Square)
            }
            kamers.forEachIndexed { k, t -> val i = p.kamer.indexOf(k); if (i >= 0) drawText(t, topLeft = Offset(i % n * c + 5.dp.toPx(), i / n * c + 3.dp.toPx())) }
            plek.forEachIndexed { q, i ->
                if (i < 0) return@forEachIndexed
                val m = Offset((i % n + 0.5f) * c, (i / n + 0.5f) * c)
                if (q == wie || (af && q == p.dader)) drawCircle(if (af) Color(0xFFC4231B) else INKT, c * 0.31f + 5.dp.toPx(), m)
                drawCircle(Color.White, c * 0.31f + 2.dp.toPx(), m)
                drawCircle(kleurVan(q), c * 0.31f, m)
                drawText(initialen[q], topLeft = m - Offset(initialen[q].size.width / 2f, initialen[q].size.height / 2f))
            }
            drawRoundRect(INKT, style = Stroke(6.dp.toPx()), cornerRadius = CornerRadius(6.dp.toPx()))
        }
    }
    if (!af) {
        // Iedereen ook als rondje onder de plattegrond, zodat je tijdens het plaatsen niet hoeft te schuiven.
        Row(Modifier.widthIn(max = 460.dp).fillMaxWidth().padding(top = 10.dp)) {
            p.mensen.forEachIndexed { q, m ->
                Box(Modifier.weight(1f).height(48.dp).clip(RoundedCornerShape(14.dp)).clickable(role = Role.RadioButton) { wie = if (q == wie) null else q }.clearAndSetSemantics { contentDescription = "Kies ${m.naam}"; selected = q == wie; onClick { wie = if (q == wie) null else q; true } }, Alignment.Center) {
                    Box(Modifier.size(42.dp).then(if (q == wie) Modifier.randje(CircleShape, K.inkt, 3.dp) else Modifier).alpha(if (plek[q] >= 0) 0.45f else 1f), Alignment.Center) {
                        Box(Modifier.size(34.dp).clip(CircleShape).background(kleurVan(q)), Alignment.Center) { Text(m.naam.take(1), color = Color.White, fontFamily = KopLetter, fontWeight = FontWeight.Bold, fontSize = 17.sp) }
                    }
                }
            }
        }
        val m = wie?.let { p.mensen[it] }
        Klein(if (m == null) "Kies iemand en tik op een vak. Zonder keuze zet je kruisjes." else "${m.naam}, ${m.rol}, ${m.tips.joinToString(" en ")}.", Modifier.padding(top = 4.dp).heightIn(min = 38.dp), kleur = if (m == null) K.zacht else K.inkt)
    }
    if (!af) Row(Modifier.fillMaxWidth().padding(top = 4.dp, bottom = 12.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
        IcoonKnop(Iconen.Ongedaan, "Ongedaan maken", { stand = terug.last(); terug = terug.dropLast(1) }, aan = terug.isNotEmpty())
        Knop("Hint", {
            val q = plek.indices.firstOrNull { plek[it] != p.plek[it] }
            if (q == null) { s.zeg("Iedereen staat al goed."); return@Knop }
            val i = p.plek[q]
            terug = emptyList()
            // Wie hierdoor in de weg staat, gaat terug naar de lijst.
            stand = Opstelling(plek.mapIndexed { k, x -> if (k == q) i else if (x >= 0 && (x / n == i / n || x % n == i % n)) -1 else x }, stand.kruis - i)
            wie = null
            s.doe(buildJsonObject { put("t", "h"); put("p", q) })
        }, Modifier.weight(1f), vol = false, icoon = Iconen.Idee)
        Knop("Los op", {
            if (plek == p.plek) s.doe(buildJsonObject { put("t", "k"); putJsonArray("plek") { p.plek.forEach { add(it) } } })
            else { s.doe(buildJsonObject { put("t", "f") }); s.zeg("Er klopt nog iets niet. Dat kost 10 punten.") }
        }, Modifier.weight(1f), aan = plek.all { it >= 0 }, kleur = spelKleur("dader"))
    } else Tussen(14)
    p.mensen.forEachIndexed { q, m ->
        val aan = q == wie
        Row(
            Modifier.padding(bottom = 6.dp).fillMaxWidth().clip(RoundedCornerShape(13.dp)).background(K.kaart).randje(RoundedCornerShape(13.dp), if (aan) K.inkt else K.lijn, if (aan) 2.5.dp else 1.dp)
                .clickable(enabled = !af, role = Role.RadioButton) { wie = if (aan) null else q }.semantics { selected = aan }.testTag("verdachte$q").padding(horizontal = 11.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(Modifier.size(34.dp).alpha(if (plek[q] >= 0 && !af) 0.45f else 1f).clip(CircleShape).background(kleurVan(q)), Alignment.Center) { Text(m.naam.take(1), color = Color.White, fontFamily = KopLetter, fontWeight = FontWeight.Bold, fontSize = 17.sp) }
            Column(Modifier.weight(1f).padding(start = 11.dp)) {
                Text(buildAnnotatedString { withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(m.naam) }; append(", ${m.rol}") })
                Klein(m.tips.joinToString(" en "), kleur = K.inkt)
            }
        }
    }
    if (!af) Klein("Op een stoel of kleed kan iemand staan, op een plant, tafel, kast of lamp niet. Naast betekent direct ernaast, in dezelfde kamer. Een hint kost 15 punten.", Modifier.padding(top = 8.dp))
}
