package nl.jasperkoning.spelkast.spellen

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.foundation.text.BasicText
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
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import nl.jasperkoning.spelkast.*

@Serializable private data class Groep(val titel: String, val niveau: Int, val woorden: List<String>)
@Serializable private data class VerbandenPuzzel(val groepen: List<Groep>, val tegels: List<String>, val valkuil: String)

private val NiveauKleur = listOf(Color(0xFFF2CF5B), Color(0xFF8CCB9B), Color(0xFF8FB9E8), Color(0xFFC3A1E6))

@Composable
fun Verbanden(s: DagSpel) {
    val p = remember(s.puzzel) { s.puzzel.als<VerbandenPuzzel>() }
    val pogingen = s.zetten.map { it.als<List<String>>() }
    var keuze by remember { mutableStateOf(listOf<String>()) }
    var volgorde by remember { mutableStateOf(p.tegels) }
    val gevonden = pogingen.mapNotNull { z -> p.groepen.find { it.woorden.toSet() == z.toSet() } }
    val fouten = pogingen.size - gevonden.size
    val af = s.klaar || gevonden.size == 4 || fouten >= 4

    Column(Modifier.fillMaxWidth().animateContentSize(), Arrangement.spacedBy(7.dp)) {
        gevonden.forEach { GroepBalk(it, false) }
        if (af) p.groepen.filter { it !in gevonden }.forEach { GroepBalk(it, true) }
        if (!af) volgorde.filter { w -> gevonden.none { w in it.woorden } }.chunked(4).forEach { rij ->
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(7.dp)) {
                rij.forEach { w ->
                    val aan = w in keuze
                    Box(
                        Modifier.weight(1f).height(76.dp).clip(RoundedCornerShape(12.dp)).background(if (aan) spelKleur("verbanden") else K.vak)
                            .clickable(role = Role.Checkbox) { keuze = if (aan) keuze - w else if (keuze.size < 4) keuze + w else keuze }.semantics { selected = aan }.padding(horizontal = 4.dp),
                        Alignment.Center,
                    ) {
                        BasicText(w, style = TextStyle(fontFamily = TekstLetter, fontWeight = FontWeight.ExtraBold, color = if (aan) Color.White else K.inkt, textAlign = TextAlign.Center), maxLines = if (' ' in w) 2 else 1, autoSize = TextAutoSize.StepBased(7.sp, 15.sp, 0.5.sp))
                    }
                }
            }
        }
    }
    Tussen(14)
    if (af) {
        Klein(p.valkuil)
        return
    }
    Row(Modifier.fillMaxWidth().semantics { contentDescription = "Nog ${4 - fouten} fouten over" }, Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally), Alignment.CenterVertically) {
        Klein("Fouten over")
        repeat(4) { i -> Box(Modifier.size(13.dp).clip(CircleShape).background(if (i < 4 - fouten) spelKleur("verbanden") else K.lijn)) }
    }
    Tussen(14)
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) {
        IcoonKnop(Iconen.Schud, "Schudden", { volgorde = volgorde.shuffled() })
        IcoonKnop(Iconen.Kruis, "Keuze wissen", { keuze = emptyList() }, aan = keuze.isNotEmpty())
        Knop("Controleer", {
            val set = keuze.toSet()
            if (pogingen.any { it.toSet() == set }) s.zeg("Deze vier heb je al geprobeerd")
            else {
                if (p.groepen.none { it.woorden.toSet() == set }) s.zeg(if (p.groepen.any { g -> g.woorden.count { it in set } == 3 }) "Bijna, eentje klopt niet" else "Dat is geen groep")
                else keuze = emptyList()
                s.doe(JsonArray(set.map { JsonPrimitive(it) }))
            }
        }, Modifier.weight(1f), aan = keuze.size == 4, kleur = spelKleur("verbanden"))
    }
}

@Composable
private fun GroepBalk(g: Groep, gemist: Boolean) = Column(
    Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(NiveauKleur[g.niveau - 1]).padding(12.dp), horizontalAlignment = Alignment.CenterHorizontally,
) {
    val inkt = Color(0xFF17252A)
    Text(g.titel + if (gemist) " (gemist)" else "", color = inkt, fontWeight = FontWeight.ExtraBold, textAlign = TextAlign.Center)
    Text(g.woorden.joinToString(", "), color = inkt, fontSize = 14.sp, lineHeight = 19.sp, textAlign = TextAlign.Center)
}
