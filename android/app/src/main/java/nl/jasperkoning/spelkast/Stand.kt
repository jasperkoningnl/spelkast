package nl.jasperkoning.spelkast

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.roundToInt

fun Modifier.navPad() = this.navigationBarsPadding()

/** Opent WhatsApp met de tekst klaar; je kiest daar zelf de groep. */
fun deel(context: Context, tekst: String) {
    val basis = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, tekst)
    try {
        context.startActivity(Intent(basis).setPackage("com.whatsapp"))
    } catch (_: ActivityNotFoundException) {
        context.startActivity(Intent.createChooser(basis, "Delen"))
    }
}

@Composable
fun Keuze(opties: List<Pair<String, String>>, nu: String, op: (String) -> Unit) = Row(
    Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(K.vak).padding(4.dp),
) {
    opties.forEach { (id, naam) ->
        val aan = id == nu
        Text(
            naam,
            Modifier.weight(1f).clip(RoundedCornerShape(11.dp)).background(if (aan) K.kaart else K.vak).clickable(role = Role.Tab) { op(id) }.semantics { selected = aan }.padding(vertical = 10.dp),
            color = if (aan) K.inkt else K.zacht, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, fontSize = 15.sp,
        )
    }
}

@Composable
fun StandScherm(staat: Staat, t: Thuis) {
    val context = LocalContext.current
    var periode by remember { mutableStateOf("dag") }
    var stand by remember { mutableStateOf<StandBeeld?>(null) }
    var open by remember { mutableStateOf<Int?>(null) }
    LaunchedEffect(periode) { try { stand = staat.api.haal("stand?periode=$periode").als<StandBeeld>() } catch (e: ApiFout) { staat.fout(e) } }
    Schuif(boven = true) {
        Kop("Stand", maat = 30)
        Tussen(12)
        Keuze(listOf("dag" to "Vandaag", "week" to "Week", "maand" to "Maand", "alles" to "Altijd"), periode) { periode = it }
        val s = stand ?: return@Schuif
        Tussen(16)
        val top = s.rang.maxOfOrNull { it.punten }?.coerceAtLeast(1) ?: 1
        s.rang.forEach { r ->
            val plek = s.rang.indexOfFirst { it.punten == r.punten } + 1
            Kaart(Modifier.padding(bottom = 8.dp), op = { open = if (open == r.id) null else r.id }, vulling = 13.dp) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Kop(if (r.punten > 0) "$plek" else "-", Modifier.width(28.dp), 20, if (plek == 1 && r.punten > 0) spelKleur("top5") else K.zacht)
                    Gezicht(staat.lid(r.id), 36.dp)
                    Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(r.naam, fontWeight = FontWeight.Bold)
                            if (r.reeks > 0) {
                                Icon(Iconen.Vlam, "dagen op rij", Modifier.padding(start = 8.dp).size(15.dp), spelKleur("top5"))
                                Klein(" ${r.reeks}")
                            }
                        }
                        Box(Modifier.padding(top = 6.dp).fillMaxWidth().height(7.dp).clip(CircleShape).background(K.vak)) {
                            Row(Modifier.fillMaxWidth(r.punten / top.toFloat()).height(7.dp).clip(CircleShape)) {
                                (t.dagspellen.map { it.id } + t.duels.map { it.id }).forEach { id -> r.perSpel[id]?.takeIf { it > 0 }?.let { Box(Modifier.weight(it.toFloat()).height(7.dp).background(spelKleur(id))) } }
                            }
                        }
                        if (s.periode == "dag") Klein(if (r.puzzels > 0) "${r.puzzels} van ${t.dagspellen.size} puzzels, gemiddeld ${(r.dagpunten / r.puzzels.toFloat()).roundToInt()}" else "Nog niet gespeeld", Modifier.padding(top = 5.dp))
                    }
                    Kop("${r.punten}", maat = 21)
                }
                if (open == r.id) {
                    Tussen(12)
                    (t.dagspellen.map { it.id to it.naam } + t.duels.map { it.id to it.naam }).forEach { (id, naam) ->
                        val p = r.perSpel[id] ?: 0
                        if (p > 0) Row(Modifier.fillMaxWidth().padding(vertical = 3.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(11.dp).clip(CircleShape).background(spelKleur(id)))
                            Text(naam, Modifier.weight(1f).padding(start = 10.dp))
                            Text("$p", fontWeight = FontWeight.Bold)
                        }
                    }
                    Klein("${r.puzzels} ${if (r.puzzels == 1) "puzzel" else "puzzels"} gespeeld${if (r.puzzels > 0) ", gemiddeld ${(r.dagpunten / r.puzzels.toFloat()).roundToInt()} punten" else ""}${if (s.periode != "dag") ", ${r.gewonnen} van ${r.partijen} partijen gewonnen" else ""}, langste reeks ooit ${r.besteReeks} ${if (r.besteReeks == 1) "dag" else "dagen"}.", Modifier.padding(top = 6.dp))
                }
            }
        }
        if (s.snelste.isNotEmpty()) {
            Tussen(14)
            Kop("Snelste oplossers", maat = 20)
            Tussen(8)
            Kaart(vulling = 14.dp) {
                s.snelste.forEach {
                    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), Arrangement.SpaceBetween) {
                        Text(it.naam)
                        Text("${staat.lid(it.speler).naam}  ${duur(it.ms)}", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
        Tussen(18)
        Knop("Deel deze stand in WhatsApp", { deel(context, s.tekst) }, Modifier.fillMaxWidth(), icoon = Iconen.Deel)
        Klein("De dagstand gaat alleen over de puzzels van vandaag en begint elke dag opnieuw. Een puzzel levert tot 100 punten op, plus 15, 10 of 5 voor de drie snelste oplossers van de dag. Winst bij Scrabble is 150 punten waard, bij Krabbel en Zeeslag 80 en bij de quiz 60.", Modifier.padding(top = 14.dp))
    }
}
