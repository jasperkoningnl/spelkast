package nl.jasperkoning.spelkast.spellen

import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.int
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonPrimitive
import nl.jasperkoning.spelkast.*

// Tijdlijn (vanaf 1.12): zeven kaarten met een afbeelding, zonder jaartallen. De eerste ligt al op de lijn;
// leg de andere een voor een op hun plek. Drie levens. Zelfde regels als lib/spellen/tijdlijn-regels.ts.
@Serializable private data class LegKaart(val titel: String, val jaar: Int, val beeld: String, val bron: String)
@Serializable private data class LegPuzzel(val regels: Int, val thema: String? = null, val kaarten: List<LegKaart>)
private const val LEVENS = 3
private data class Gelegd(val kaart: Int, val goed: Boolean)
private data class LegStand(val lijn: List<Int>, val uitslag: List<Gelegd>, val fouten: Int, val klaar: Boolean) {
    val goed get() = uitslag.count { it.goed }
    val levens get() = LEVENS - fouten
    val volgende get() = if (klaar) null else uitslag.size + 1
}

private fun legVerloop(p: LegPuzzel, zetten: List<Int>): LegStand {
    val lijn = mutableListOf(0); val uit = mutableListOf<Gelegd>(); var fouten = 0
    for (z in zetten) {
        val k = uit.size + 1
        if (k >= p.kaarten.size || fouten >= LEVENS) break
        val juist = lijn.count { p.kaarten[it].jaar < p.kaarten[k].jaar }
        val goed = z == juist
        if (!goed) fouten++
        lijn.add(juist, k); uit += Gelegd(k, goed)
    }
    return LegStand(lijn, uit, fouten, fouten >= LEVENS || uit.size == p.kaarten.size - 1)
}

/** Kleine cache voor de afbeeldingen van de kaarten; ze komen van de server. */
private object Beelden {
    val cache = LruCache<String, ImageBitmap>(24)
    suspend fun haal(pad: String): ImageBitmap? = cache.get(pad) ?: withContext(Dispatchers.IO) {
        runCatching {
            val c = (java.net.URL(Geluiden.basis.trimEnd('/') + pad).openConnection() as java.net.HttpURLConnection).apply { connectTimeout = 8_000; readTimeout = 12_000 }
            c.inputStream.use { BitmapFactory.decodeStream(it) }?.asImageBitmap()
        }.getOrNull()?.also { cache.put(pad, it) }
    }
}

@Composable
private fun Beeld(pad: String, modifier: Modifier) {
    var b by remember(pad) { mutableStateOf(Beelden.cache.get(pad)) }
    LaunchedEffect(pad) { if (b == null) b = Beelden.haal(pad) }
    Box(modifier.background(K.vak)) { b?.let { Image(it, null, Modifier.matchParentSize(), contentScale = ContentScale.Crop) } }
}

private val ROOD = Color(0xFFC93A33)

/** De lijn met kaarten om en om boven en onder; met plusjes ertussen zolang je nog legt. */
@Composable
private fun Lijn(p: LegPuzzel, lijn: List<Int>, gaten: Boolean, gekozen: Int? = null, kies: (Int) -> Unit = {}, uitslag: Map<Int, Boolean>? = null, fout: Int? = null) {
    val kleur = spelKleur("tijdlijn")
    BoxWithConstraints(Modifier.fillMaxWidth().height(336.dp).padding(top = 8.dp)) {
        val breedte = maxWidth.value
        val punten = buildList { lijn.forEachIndexed { i, k -> if (gaten) add(-1 - i); add(k) }; if (gaten) add(-1 - lijn.size) }
        val boven = (lijn.size + 1) / 2
        val b = ((breedte - 8 * boven) / boven).coerceIn(64f, if (gaten) 112f else 104f)
        val rand = if (gaten) 16f else b / 2 + 2; val stap = if (punten.size > 1) (breedte - 2 * rand) / (punten.size - 1) else 0f
        val midden = 160f; val kh = b * 0.62f + 52f
        Box(Modifier.offset(0.dp, (midden - 3).dp).fillMaxWidth().height(6.dp).clip(RoundedCornerShape(3.dp)).background(Brush.horizontalGradient(listOf(kleur.copy(alpha = 0.4f), kleur))))
        Text("← EERDER", Modifier.offset(2.dp, 0.dp), color = K.zacht, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        Text("LATER →", Modifier.align(Alignment.TopEnd), color = K.zacht, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        var ki = 0
        punten.forEachIndexed { j, pt ->
            val x = rand + j * stap
            if (pt < 0) {
                val i = -1 - pt; val aan = gekozen == i
                val naam = when (i) { 0 -> "Helemaal vooraan"; lijn.size -> "Helemaal achteraan"; else -> "Tussen ${p.kaarten[lijn[i - 1]].titel} en ${p.kaarten[lijn[i]].titel}" }
                Box(
                    Modifier.offset((x - 17).dp, (midden - 17).dp).size(34.dp).clip(CircleShape).background(if (aan) kleur else K.kaart)
                        .border(2.dp, if (K.donker && !aan) Color(0xFFA9C3E6) else kleur, CircleShape).clickable(role = Role.Button) { kies(i) }
                        .semantics { contentDescription = naam; selected = aan }.testTag("gat$i"),
                    Alignment.Center,
                ) { Text("+", color = if (aan) Color.White else if (K.donker) Color(0xFFA9C3E6) else kleur, fontSize = 19.sp, fontWeight = FontWeight.ExtraBold) }
            } else {
                val op = ki++ % 2 == 0
                val links = (x - b / 2).coerceIn(0f, breedte - b)
                val top = if (op) midden - 16 - kh else midden + 16
                Box(Modifier.offset((x - 1).dp, (if (op) top + kh else midden + 3).dp).width(2.dp).height((if (op) midden - 3 - (top + kh) else top - midden - 3).dp).background(kleur))
                Box(Modifier.offset((x - 6).dp, (midden - 6).dp).size(12.dp).clip(CircleShape).background(kleur))
                val kaart = p.kaarten[pt]
                val rand2 = when { uitslag?.get(pt) == false || fout == pt -> ROOD; uitslag?.get(pt) == true -> Color(0xFF23875A); else -> null }
                Column(
                    Modifier.offset(links.dp, top.dp).width(b.dp).shadow(3.dp, RoundedCornerShape(10.dp)).clip(RoundedCornerShape(10.dp)).background(K.kaart)
                        .then(if (rand2 != null) Modifier.border(3.dp, rand2, RoundedCornerShape(10.dp)) else Modifier),
                ) {
                    Box {
                        Beeld(kaart.beeld, Modifier.fillMaxWidth().height((b * 0.62f).dp))
                        if (uitslag != null) Text("${kaart.jaar}", Modifier.padding(6.dp).clip(RoundedCornerShape(6.dp)).background(Color(0x9E000000)).padding(horizontal = 6.dp, vertical = 1.dp), color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
                    }
                    Text(kaart.titel, Modifier.height(52.dp).padding(start = 7.dp, end = 7.dp, top = 5.dp), fontSize = 11.5.sp, lineHeight = 14.sp, fontWeight = FontWeight.Bold, maxLines = 3, overflow = TextOverflow.Ellipsis)
                }
            }
        }
    }
}

@Composable
private fun Harten(levens: Int) = Row(Modifier.semantics { contentDescription = "$levens van $LEVENS levens" }) {
    repeat(LEVENS) { Text("♥", color = if (it < levens) ROOD else K.vak, fontSize = 20.sp, modifier = Modifier.padding(start = 2.dp)) }
}

@Composable
fun Tijdlijn(s: DagSpel) {
    if (s.puzzel["regels"]?.jsonPrimitive?.intOrNull != 2) { TijdlijnOud(s); return }
    val p = remember(s.puzzel) { s.puzzel.als<LegPuzzel>() }
    val kleur = spelKleur("tijdlijn")
    val zetten = s.zetten.map { it.jsonPrimitive.int }
    val v = legVerloop(p, zetten)
    var gekozen by remember { mutableStateOf<Int?>(null) }
    var nabeeld by remember { mutableStateOf<Gelegd?>(null) }
    val af = s.klaar || v.klaar
    nabeeld?.let { nb ->
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) { Pil("Kaart ${nb.kaart + 1} van ${p.kaarten.size}", kleur, Color.White); Spacer(Modifier.weight(1f)); Harten(v.levens) }
        Column(Modifier.fillMaxWidth().padding(top = 10.dp).clip(RoundedCornerShape(14.dp)).background((if (nb.goed) Color(0xFF23875A) else ROOD).copy(alpha = 0.13f)).padding(horizontal = 14.dp, vertical = 12.dp)) {
            Text(if (nb.goed) "Goed gelegd!" else "Helaas, die hoort ergens anders.", fontWeight = FontWeight.Bold, fontSize = 17.sp)
            if (!nb.goed) Text("${p.kaarten[nb.kaart].titel} ligt nu op de goede plek, met een rode rand.", fontSize = 14.sp)
        }
        Lijn(p, v.lijn, false, fout = if (nb.goed) null else nb.kaart)
        Knop(if (af) "Bekijk de uitslag" else "Volgende kaart", { nabeeld = null; if (af) s.wacht(false) }, Modifier.fillMaxWidth(), kleur = kleur)
        return
    }
    if (af) {
        if (p.thema != null) Pil("Thema: ${p.thema}", kleur, Color.White)
        Klein("${v.goed} van ${p.kaarten.size - 1} goed gelegd" + if (v.fouten >= LEVENS && v.uitslag.size < p.kaarten.size - 1) ". Je levens waren op." else ".", Modifier.padding(top = 6.dp))
        Lijn(p, v.lijn, false, uitslag = v.uitslag.associate { it.kaart to it.goed })
        var bronnen by remember { mutableStateOf(false) }
        Text(if (bronnen) "Bronnen van de afbeeldingen ▴" else "Bronnen van de afbeeldingen ▾", Modifier.clickable(role = Role.Button) { bronnen = !bronnen }.padding(vertical = 6.dp), color = K.zacht, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        if (bronnen) v.lijn.forEach { Text("${p.kaarten[it].titel}: ${p.kaarten[it].bron}", color = K.zacht, fontSize = 12.sp, lineHeight = 15.sp, modifier = Modifier.padding(bottom = 4.dp)) }
        return
    }
    val k = v.volgende!!
    val kaart = p.kaarten[k]
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Pil("Kaart ${k + 1} van ${p.kaarten.size}", kleur, Color.White)
        if (p.thema != null) Klein(p.thema, Modifier.padding(start = 8.dp))
        Spacer(Modifier.weight(1f)); Harten(v.levens)
    }
    Column(Modifier.fillMaxWidth().padding(top = 8.dp).shadow(6.dp, RoundedCornerShape(18.dp)).clip(RoundedCornerShape(18.dp)).background(K.kaart).border(2.dp, kleur, RoundedCornerShape(18.dp))) {
        Beeld(kaart.beeld, Modifier.fillMaxWidth().height(178.dp))
        Column(Modifier.padding(horizontal = 14.dp, vertical = 12.dp)) {
            Kop(kaart.titel, maat = 20)
            Klein(if (gekozen == null) "Tik op de plek waar deze kaart hoort" else "Tik op Leg hier, of kies een andere plek")
        }
    }
    Lijn(p, v.lijn, true, gekozen, { gekozen = it })
    Knop(if (gekozen == null) "Kies eerst een plek" else "Leg hier", {
        gekozen?.let { g ->
            val na = legVerloop(p, zetten + g)
            nabeeld = na.uitslag.last()
            if (na.klaar) s.wacht(true)
            gekozen = null
            s.doe(JsonPrimitive(g))
        }
    }, Modifier.fillMaxWidth(), kleur = kleur, aan = gekozen != null)
}
