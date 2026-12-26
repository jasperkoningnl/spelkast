package nl.jasperkoning.spelkast.spellen

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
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
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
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
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import nl.jasperkoning.spelkast.*

@Serializable private data class SudokuPuzzel(val gegeven: List<Int>, val oplossing: List<Int>)
@Serializable private data class SudokuZet(val t: String, val i: Int = -1)
private data class Vakken(val v: List<Int>, val n: List<Int>) // cijfers, en per vak de notities als bits

private fun raakt(a: Int, b: Int) = a != b && (a / 9 == b / 9 || a % 9 == b % 9 || (a / 27 == b / 27 && a % 9 / 3 == b % 9 / 3))

@Composable
fun Sudoku(s: DagSpel) {
    val p = remember(s.puzzel) { s.puzzel.als<SudokuPuzzel>() }
    val zetten = s.zetten.map { it.als<SudokuZet>() }
    val hints = zetten.filter { it.t == "h" }.map { it.i }.toSet()
    val af = s.klaar || zetten.any { it.t == "k" }
    val context = LocalContext.current
    val opslag = remember { Opslag(context) }
    val sleutel = remember(p) { p.gegeven.joinToString("") }
    var stand by remember(p) {
        val oud = opslag.lees("sudoku")?.split("|")?.takeIf { it.size == 3 && it[0] == sleutel }?.let { d -> Vakken(d[1].map { it - '0' }, d[2].split(",").map { it.toIntOrNull() ?: 0 }) }?.takeIf { it.v.size == 81 && it.n.size == 81 }
        mutableStateOf(oud ?: Vakken(List(81) { 0 }, List(81) { 0 }))
    }
    var terug by remember(p) { mutableStateOf(listOf<Vakken>()) }
    var hier by remember(p) { mutableStateOf<Int?>(null) }
    var notitie by remember { mutableStateOf(false) }
    LaunchedEffect(stand) { opslag.bewaar("sudoku", "$sleutel|${stand.v.joinToString("")}|${stand.n.joinToString(",")}") }

    fun vast(i: Int) = p.gegeven[i] > 0 || i in hints
    val bord = List(81) { if (af || it in hints) p.oplossing[it] else if (p.gegeven[it] > 0) p.gegeven[it] else stand.v[it] }
    val fout = if (af) emptySet() else bord.indices.filter { i -> bord[i] > 0 && bord.indices.any { bord[it] == bord[i] && raakt(i, it) } }.toSet()
    LaunchedEffect(bord) { if (!af && bord == p.oplossing) s.doe(buildJsonObject { put("t", "k"); putJsonArray("v") { p.oplossing.forEach { add(it) } } }) }
    fun naar(x: Vakken) { terug = (terug + stand).takeLast(80); stand = x }
    fun typ(c: Int) {
        val h = hier
        if (af || h == null || vast(h)) return
        if (notitie) { if (stand.v[h] == 0) naar(stand.copy(n = stand.n.mapIndexed { i, x -> if (i == h) x xor (1 shl c) else x })); return }
        val w = if (stand.v[h] == c) 0 else c
        // Een ingevuld cijfer streept de notities in dezelfde rij, kolom en hetzelfde blok weg.
        naar(Vakken(stand.v.mapIndexed { i, x -> if (i == h) w else x }, stand.n.mapIndexed { i, x -> if (i == h) 0 else if (w > 0 && raakt(i, h)) x and (1 shl w).inv() else x }))
    }

    val meter = rememberTextMeasurer(cacheSize = 64)
    val gekozen = hier?.let { bord[it] } ?: 0
    BoxWithConstraints(Modifier.widthIn(max = 470.dp).fillMaxWidth()) {
        val breed = maxWidth
        val groot = with(LocalDensity.current) { (breed / 9 * 0.62f).toSp() }
        val klein = with(LocalDensity.current) { (breed / 9 * 0.27f).toSp() }
        val vastTekst = remember(groot) { List(10) { meter.measure("$it", TextStyle(fontFamily = TekstLetter, fontWeight = FontWeight.ExtraBold, fontSize = groot)) } }
        val eigenTekst = remember(groot) { List(10) { meter.measure("$it", TextStyle(fontFamily = TekstLetter, fontWeight = FontWeight.SemiBold, fontSize = groot)) } }
        val kleinTekst = remember(klein) { List(10) { meter.measure("$it", TextStyle(fontFamily = TekstLetter, fontWeight = FontWeight.SemiBold, fontSize = klein)) } }
        val k = K
        val eigen = if (k.donker) Color(0xFF7DB5EE) else spelKleur("strengen")
        Canvas(
            Modifier.size(breed).clip(RoundedCornerShape(8.dp)).testTag("sudoku")
                .semantics { contentDescription = "Sudoku, ${bord.count { it > 0 }} van 81 vakken gevuld" + (hier?.let { ", rij ${it / 9 + 1} kolom ${it % 9 + 1} gekozen" } ?: "") }
                .then(if (af) Modifier else Modifier.pointerInput(p) { detectTapGestures { o -> val c = size.width / 9f; hier = (o.y / c).toInt().coerceIn(0, 8) * 9 + (o.x / c).toInt().coerceIn(0, 8) } }),
        ) {
            val c = size.width / 9
            fun cijfer(t: TextLayoutResult, m: Offset, kleur: Color) = drawText(t, kleur, m - Offset(t.size.width / 2f, t.size.height / 2f))
            for (i in 0..80) {
                val o = Offset(i % 9 * c, i / 9 * c)
                val h = hier
                val licht = !af && (i in fout || i == h || (gekozen > 0 && bord[i] == gekozen))
                drawRect(
                    when {
                        af -> k.kaart
                        i == h -> Color(0xFFE8C95A)
                        i in fout -> Color(0xFFF7D9D5)
                        gekozen > 0 && bord[i] == gekozen -> Color(0xFFCDD9A0)
                        h != null && raakt(i, h) -> k.vak
                        else -> k.kaart
                    }, o, Size(c + 1, c + 1),
                )
                val m = o + Offset(c / 2, c / 2)
                if (bord[i] > 0) cijfer((if (vast(i) || af) vastTekst else eigenTekst)[bord[i]], m, if (i in fout) Color(0xFFC4231B) else if (licht) Color(0xFF12282D) else if (vast(i)) k.inkt else eigen)
                else for (x in 1..9) if (stand.n[i] and (1 shl x) != 0) cijfer(kleinTekst[x], o + Offset(((x - 1) % 3 + 0.5f) * c / 3.2f + c * 0.03f, ((x - 1) / 3 + 0.5f) * c / 3.2f + c * 0.03f), if (licht) Color(0xFF3D5257) else k.zacht)
            }
            for (i in 1..8) {
                val dik = if (i % 3 == 0) 2.dp.toPx() else 1.dp.toPx()
                val kleur = if (i % 3 == 0) k.inkt else k.lijn
                drawLine(kleur, Offset(i * c, 0f), Offset(i * c, size.height), dik)
                drawLine(kleur, Offset(0f, i * c), Offset(size.width, i * c), dik)
            }
            for (i in listOf(3, 6)) { drawLine(k.inkt, Offset(i * c, 0f), Offset(i * c, size.height), 2.dp.toPx()) }
            drawRoundRect(k.inkt, style = Stroke(4.dp.toPx()), cornerRadius = CornerRadius(8.dp.toPx()))
        }
    }
    if (af) return
    Row(Modifier.widthIn(max = 470.dp).fillMaxWidth().padding(top = 14.dp), Arrangement.spacedBy(4.dp)) {
        for (c in 1..9) {
            val over = 9 - bord.count { it == c }
            val aan = over > 0 || notitie || gekozen == c
            Column(
                Modifier.weight(1f).height(56.dp).clip(RoundedCornerShape(10.dp)).background(if (notitie) K.vak else spelKleur("sudoku")).alpha(if (aan) 1f else 0.3f)
                    .clickable(enabled = aan, role = Role.Button) { typ(c) }.clearAndSetSemantics { contentDescription = "Cijfer $c"; onClick { typ(c); true } },
                Arrangement.Center, Alignment.CenterHorizontally,
            ) {
                val kleur = if (notitie) K.inkt else Color.White
                Text("$c", color = kleur, fontSize = 24.sp, lineHeight = 27.sp, fontWeight = FontWeight.Bold)
                Text(if (over > 0) "$over" else "", color = kleur.copy(alpha = 0.85f), fontSize = 11.sp, lineHeight = 13.sp)
            }
        }
    }
    Row(Modifier.fillMaxWidth().padding(top = 12.dp), Arrangement.spacedBy(4.dp), Alignment.CenterVertically) {
        val h = hier
        IcoonKnop(Iconen.Ongedaan, "Ongedaan maken", { stand = terug.last(); terug = terug.dropLast(1) }, aan = terug.isNotEmpty())
        IcoonKnop(Iconen.Wis, "Vak wissen", { if (h != null) naar(Vakken(stand.v.mapIndexed { i, x -> if (i == h) 0 else x }, stand.n.mapIndexed { i, x -> if (i == h) 0 else x })) }, aan = h != null && !vast(h) && (stand.v[h] > 0 || stand.n[h] > 0))
        Text(
            "Notities", Modifier.clip(RoundedCornerShape(24.dp)).background(if (notitie) K.inkt else K.vak).clickable(role = Role.Switch) { notitie = !notitie }.semantics { selected = notitie }.padding(horizontal = 16.dp, vertical = 13.dp),
            color = if (notitie) K.papier else K.zacht, fontWeight = FontWeight.Bold, fontSize = 15.sp,
        )
        Knop("Hint", {
            val i = h?.takeIf { bord[it] != p.oplossing[it] } ?: bord.indices.firstOrNull { bord[it] != p.oplossing[it] } ?: return@Knop
            val c = p.oplossing[i]
            hier = i
            terug = emptyList()
            stand = Vakken(stand.v.mapIndexed { j, x -> if (j == i) c else if (x == c && raakt(i, j)) 0 else x }, stand.n.mapIndexed { j, x -> if (j == i) 0 else if (raakt(i, j)) x and (1 shl c).inv() else x })
            s.doe(buildJsonObject { put("t", "h"); put("i", i) })
        }, Modifier.weight(1f).padding(start = 6.dp), vol = false, icoon = Iconen.Idee)
    }
    Row(Modifier.fillMaxWidth().padding(top = 10.dp), Arrangement.spacedBy(8.dp)) {
        Knop("Haal fouten weg", {
            val mis = stand.v.indices.count { stand.v[it] > 0 && !vast(it) && stand.v[it] != p.oplossing[it] }
            terug = emptyList()
            stand = stand.copy(v = stand.v.mapIndexed { i, x -> if (x == p.oplossing[i]) x else 0 })
            s.doe(buildJsonObject { put("t", "c") })
            s.zeg(if (mis == 0) "Er staan geen fouten in." else "$mis ${if (mis == 1) "fout" else "fouten"} weggehaald.")
        }, Modifier.weight(1f), aan = stand.v.any { it > 0 }, vol = false)
        Knop("Begin opnieuw", {
            naar(Vakken(List(81) { 0 }, List(81) { 0 }))
            s.zeg("Leeg bord. Toch niet? Tik op ongedaan maken.")
        }, Modifier.weight(1f), aan = stand.v.any { it > 0 } || stand.n.any { it > 0 }, vol = false)
    }
    Klein(if (fout.isNotEmpty()) "Rode cijfers staan dubbel in een rij, kolom of blok." else "Tik een vak aan en kies een cijfer. Een hint of fouten weghalen kost 8 punten, opnieuw beginnen is gratis.", Modifier.padding(top = 10.dp))
}
