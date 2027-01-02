package nl.jasperkoning.spelkast

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.put
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale


// Niet voor de partij die je op dit moment open hebt: daar zie je het einde al.
fun nieuweUitslagen(t: Thuis, open: Int? = null) = t.partijen.filter { it.klaar && it.nieuweUitslag && it.id != open }

fun winnaarTekst(t: Thuis, p: PartijInfo, naam: (Int) -> String): String {
    val eersten = p.spelers.filter { it.plek == 1 }
    if (eersten.size > 1) return if (p.spel in ZONDER_SCORE) "Remise" else "Gelijkspel"
    val w = eersten.firstOrNull()?.id ?: 0
    return if (w == t.ik.id) "Jij hebt gewonnen!" else "${naam(w)} heeft gewonnen"
}

private fun tijdstip(ms: Long): String {
    val zone = ZoneId.systemDefault()
    val d = Instant.ofEpochMilli(ms).atZone(zone)
    val nl = Locale.forLanguageTag("nl-NL")
    val uur = d.format(DateTimeFormatter.ofPattern("HH:mm"))
    val vandaag = LocalDate.now(zone)
    return when (d.toLocalDate()) {
        vandaag -> "vandaag om $uur"
        vandaag.minusDays(1) -> "gisteren om $uur"
        else -> "${d.format(DateTimeFormatter.ofPattern("EEEE d MMMM", nl))} om $uur"
    }
}

/** Afgelopen partijen waarvan je de einduitslag nog niet zag, een voor een. */
@Composable
fun UitslagMelding(staat: Staat, t: Thuis, open: Int? = null) {
    val rij = nieuweUitslagen(t, open)
    val p = rij.firstOrNull() ?: return
    val spel = t.duels.firstOrNull { it.id == p.spel }?.naam ?: p.spel
    val naam = { id: Int -> if (id == t.ik.id) "Jij" else staat.lid(id).naam }
    val weg = {
        staat.thuis = staat.thuis?.let { it.copy(partijen = it.partijen.map { x -> if (x.id == p.id) x.copy(nieuweUitslag = false) else x }) }
        staat.doe { runCatching { staat.api.stuur("partijen/gezien") { put("ids", JsonArray(listOf(JsonPrimitive(p.id)))) } } }
    }
    val kop = winnaarTekst(t, p, naam)
    Box(
        Modifier.fillMaxSize().background(Color(0x99061215)).clickable(remember { MutableInteractionSource() }, null) {}.padding(20.dp),
        Alignment.Center,
    ) {
        key(p.id) {
            Column(Modifier.widthIn(max = 360.dp).fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(K.kaart).semantics { contentDescription = "$spel: $kop" }) {
                Box(Modifier.fillMaxWidth().background(spelKleur(p.spel)).padding(start = 16.dp, end = 16.dp, top = 18.dp, bottom = 14.dp)) {
                    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("${spel.uppercase()} · AFGELOPEN", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.8.sp, modifier = Modifier.alpha(0.88f))
                        Kop(kop, maat = 27, kleur = Color.White, uitlijnen = TextAlign.Center, modifier = Modifier.padding(top = 4.dp))
                    }
                    if (rij.size > 1) Text(
                        "1 van ${rij.size}", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold,
                        modifier = Modifier.align(Alignment.TopEnd).clip(CircleShape).background(Color(0x38FFFFFF)).padding(horizontal = 8.dp, vertical = 2.dp),
                    )
                }
                Column(Modifier.padding(top = 6.dp)) {
                    p.spelers.sortedBy { it.plek ?: 99 }.forEachIndexed { i, s ->
                        if (i > 0) HorizontalDivider(color = K.lijn)
                        Row(
                            Modifier.fillMaxWidth().background(if (s.id == t.ik.id) K.vak.copy(alpha = 0.5f) else Color.Transparent).padding(horizontal = 18.dp, vertical = 9.dp),
                            horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(s.plek?.toString() ?: "–", Modifier.width(22.dp), color = K.zacht, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
                            Gezicht(staat.lid(s.id), 32.dp)
                            Text(naam(s.id), Modifier.weight(1f), fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            if (p.spel !in ZONDER_SCORE) Kop("${s.score ?: 0}", maat = 20)
                        }
                    }
                }
                val laat = if (p.verlopen.isNotEmpty()) p.verlopen.joinToString(" en ") { naam(it) } + " reageerde niet op tijd. " else ""
                Klein(laat + "Afgelopen " + tijdstip(p.bijgewerkt), Modifier.fillMaxWidth().padding(start = 18.dp, end = 18.dp, top = 4.dp), uitlijnen = TextAlign.Center)
                Row(Modifier.fillMaxWidth().padding(start = 18.dp, end = 18.dp, top = 14.dp, bottom = 18.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Knop("Bekijk partij", { weg(); staat.naar(Scherm.Partij(p.id, p.spel)) }, Modifier.weight(1f), vol = false)
                    Knop(if (rij.size > 1) "Volgende" else "Oké", { weg() }, Modifier.weight(1f))
                }
            }
        }
    }
}
