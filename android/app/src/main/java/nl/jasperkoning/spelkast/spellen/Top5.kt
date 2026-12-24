package nl.jasperkoning.spelkast.spellen

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.style.Hyphens
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import nl.jasperkoning.spelkast.*

@Serializable private data class Optie(val naam: String, val toon: String)
@Serializable private data class Bron(val naam: String, val url: String)
@Serializable private data class Top5Puzzel(val thema: String, val vraag: String, val maat: String, val top: List<Optie>, val buiten: List<Optie>, val bronnen: List<Bron>, val opties: List<String>)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun Top5(s: DagSpel) {
    val context = LocalContext.current
    val p = remember(s.puzzel) { s.puzzel.als<Top5Puzzel>() }
    val juist = p.top.map { it.naam }
    val pogingen = s.zetten.map { it.als<List<String>>() }
    fun kleur(naam: String, i: Int) = if (juist[i] == naam) Kleur.GOED else if (naam in juist) Kleur.PLEK else Kleur.FOUT
    fun groenen() = List(5) { i -> pogingen.lastOrNull()?.get(i)?.takeIf { it == juist[i] } }
    var gok by remember(pogingen.size) { mutableStateOf(groenen()) }
    val af = s.klaar || pogingen.lastOrNull() == juist || pogingen.size >= 5

    Pil(p.thema, spelKleur("top5"), Color.White)
    Tussen(8)
    Kop(p.vraag, maat = 22)
    Klein("Gemeten in ${p.maat}.")
    Tussen(14)

    if (af) {
        Kaart(vulling = 14.dp) {
            p.top.forEachIndexed { i, o ->
                Row(Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
                    Text("${i + 1}", Modifier.width(26.dp), fontWeight = FontWeight.ExtraBold, color = spelKleur("top5"))
                    Text(o.naam, Modifier.weight(1f), fontWeight = FontWeight.Bold)
                    Text(o.toon)
                }
            }
            Klein("Buiten de top 5", Modifier.padding(top = 8.dp))
            p.buiten.forEach { o -> Row(Modifier.fillMaxWidth().padding(vertical = 3.dp)) { Klein(o.naam, Modifier.weight(1f)); Klein(o.toon) } }
        }
        Tussen(8)
        p.bronnen.take(3).forEach { b -> Klein("Bron: ${b.naam}", Modifier.clip(RoundedCornerShape(6.dp)).clickable { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(b.url))) }.padding(vertical = 5.dp)) }
        Tussen(10)
    }
    pogingen.forEach { g ->
        Row(Modifier.fillMaxWidth().padding(bottom = 6.dp), Arrangement.spacedBy(5.dp)) {
            g.forEachIndexed { i, naam ->
                Box(Modifier.weight(1f).height(46.dp).clip(RoundedCornerShape(9.dp)).background(vakKleur(kleur(naam, i))).padding(3.dp), Alignment.Center) {
                    Text(
                        naam, maxLines = 3, overflow = TextOverflow.Ellipsis,
                        style = TextStyle(color = Color.White, fontFamily = TekstLetter, fontSize = 11.sp, lineHeight = 13.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, hyphens = Hyphens.Auto, lineBreak = LineBreak.Paragraph, localeList = LocaleList("nl")),
                    )
                }
            }
        }
    }
    if (af) return

    val bekend = HashMap<String, Kleur>()
    pogingen.forEach { g -> g.forEachIndexed { i, n -> bekend.merge(n, kleur(n, i)) { a, b -> if (a < b) a else b } } }
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        gok.forEachIndexed { i, naam ->
            Row(
                Modifier.fillMaxWidth().height(50.dp).clip(RoundedCornerShape(13.dp)).background(if (naam != null) K.kaart else K.vak).randje(RoundedCornerShape(13.dp), if (naam != null) spelKleur("top5") else K.lijn, if (naam != null) 2.dp else 1.dp).padding(start = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Kop("${i + 1}", Modifier.width(26.dp), 20, spelKleur("top5"))
                Text(naam ?: "Kies hieronder", Modifier.weight(1f), fontWeight = if (naam != null) FontWeight.Bold else FontWeight.Normal, color = if (naam != null) K.inkt else K.zacht, maxLines = 1, overflow = TextOverflow.Ellipsis)
                if (naam != null) {
                    fun ruil(j: Int) { gok = gok.toMutableList().also { it[i] = gok[j]; it[j] = naam } }
                    IcoonKnop(Iconen.Op, "Omhoog", { ruil(i - 1) }, Modifier.width(38.dp), i > 0)
                    IcoonKnop(Iconen.Af, "Omlaag", { ruil(i + 1) }, Modifier.width(38.dp), i < 4)
                    IcoonKnop(Iconen.Kruis, "Weghalen", { gok = gok.toMutableList().also { it[i] = null } }, Modifier.width(42.dp))
                }
            }
        }
    }
    Tussen(14)
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        p.opties.filter { it !in gok }.forEach { naam ->
            val k = bekend[naam]
            Box(
                Modifier.clip(RoundedCornerShape(12.dp)).background(if (k == Kleur.FOUT) K.vak else k?.let { vakKleur(it) } ?: K.kaart).randje(RoundedCornerShape(12.dp)).clickable {
                    val vrij = gok.indexOf(null)
                    if (vrij >= 0) gok = gok.toMutableList().also { it[vrij] = naam } else s.zeg("Alle vijf plekken zijn gevuld")
                }.defaultMinSize(minHeight = 46.dp).padding(horizontal = 14.dp, vertical = 11.dp),
                Alignment.Center,
            ) { Text(naam, fontWeight = FontWeight.SemiBold, color = when (k) { null -> K.inkt; Kleur.FOUT -> K.zacht.copy(alpha = 0.7f); else -> Color.White }) }
        }
    }
    Tussen(16)
    Knop("Controleer (${5 - pogingen.size} over)", {
        val vol = gok.filterNotNull()
        if (vol in pogingen) s.zeg("Deze volgorde heb je al geprobeerd") else s.doe(JsonArray(vol.map { JsonPrimitive(it) }))
    }, Modifier.fillMaxWidth(), aan = gok.none { it == null }, kleur = spelKleur("top5"))
}
