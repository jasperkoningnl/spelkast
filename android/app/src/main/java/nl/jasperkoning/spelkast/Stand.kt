package nl.jasperkoning.spelkast

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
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
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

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

private fun half(n: Double) = if (n % 1.0 == 0.0) "${n.toInt()}" else "${n.toInt()}½"

/** Pijltjes om naar een eerdere of latere periode te gaan. */
@Composable
private fun Bladeren(naam: String, label: String, kop: Boolean = false, terug: (() -> Unit)?, verder: (() -> Unit)?) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        BladKnop("‹", "Vorige $label", terug)
        Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
            if (kop) Kop(naam, maat = 20) else Text(naam, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        }
        BladKnop("›", "Volgende $label", verder)
    }
}

@Composable
private fun BladKnop(teken: String, uitleg: String, doe: (() -> Unit)?) {
    Box(
        Modifier.size(40.dp).clip(CircleShape).background(K.kaart).alpha(if (doe == null) 0.3f else 1f)
            .then(if (doe != null) Modifier.clickable(role = Role.Button, onClick = doe) else Modifier)
            .semantics { contentDescription = uitleg; if (doe == null) disabled() },
        contentAlignment = Alignment.Center,
    ) { Text(teken, fontSize = 24.sp, fontWeight = FontWeight.Bold) }
}

@Composable
fun StandScherm(staat: Staat, t: Thuis) = Schuif(boven = true) {
    val alle = t.dagspellen.map { it.id to it.naam } + t.duels.map { it.id to it.naam }
    var spel by remember { mutableStateOf(alle[0].first) }
    var periode by remember { mutableStateOf("week") }
    var m by remember { mutableStateOf<Medailles?>(null) }
    var jaar by remember { mutableStateOf<Int?>(null) }
    var terug by remember { mutableStateOf(0) }
    var k by remember { mutableStateOf<Klassement?>(null) }
    val kamer = staat.kamer(t)
    val kid = kamer?.takeIf { it.gestart }?.id
    LaunchedEffect(t, kid, jaar) { if (kid != null) try { m = staat.api.haal("medailles?kamer=$kid" + (jaar?.let { "&jaar=$it" } ?: "")).als<Medailles>() } catch (e: ApiFout) { staat.fout(e) } }
    LaunchedEffect(spel, periode, terug, t, kid) { if (kid != null) try { k = staat.api.haal("klassement?spel=$spel&periode=$periode&kamer=$kid&terug=$terug").als<Klassement>() } catch (e: ApiFout) { staat.fout(e) } }
    KamerKop(staat, t, titel = "Stand") { if (kid != null) Pilknop("Prijzenkast") { staat.naar(Scherm.Kast(t.ik.id, kid)) } }
    if (kid == null) { GeenStand(staat, kamer); return@Schuif }
    m?.takeIf { it.kamer == kid }?.let { med ->
        Tussen(16)
        val ji = med.jaren.indexOf(med.jaar)
        Bladeren("Bekers ${med.jaar}", "jaar", kop = true,
            terug = if (ji > 0) ({ jaar = med.jaren[ji - 1] }) else null,
            verder = if (ji >= 0 && ji < med.jaren.size - 1) ({ jaar = med.jaren[ji + 1] }) else null)
        Tussen(8)
        if (med.rang.isEmpty()) Klein("Nog geen bekers.")
        else Kaart(vulling = 6.dp) {
            med.rang.forEachIndexed { i, r ->
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable(role = Role.Button) { staat.naar(Scherm.Kast(r.id, kid)) }.padding(horizontal = 8.dp, vertical = 7.dp)
                        .clearAndSetSemantics { contentDescription = "${i + 1}, ${staat.lid(r.id).naam}: ${r.goud} goud, ${r.zilver} zilver, ${r.brons} brons" },
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("${i + 1}", Modifier.width(20.dp), fontWeight = FontWeight.Bold)
                    Gezicht(staat.lid(r.id), 30.dp)
                    Text(staat.lid(r.id).naam, Modifier.weight(1f).padding(start = 10.dp), fontWeight = FontWeight.Bold, maxLines = 1)
                    listOf("goud" to r.goud, "zilver" to r.zilver, "brons" to r.brons).forEach { (x, n) ->
                        Row(Modifier.width(42.dp), verticalAlignment = Alignment.CenterVertically) {
                            Beker(x, 20.dp)
                            Text("$n", Modifier.padding(start = 2.dp), fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
    Tussen(22)
    Kop("Per spel", maat = 20)
    Tussen(8)
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), Arrangement.spacedBy(6.dp)) {
        alle.forEach { (id, naam) ->
            val aan = id == spel
            Column(
                Modifier.width(80.dp).clip(RoundedCornerShape(13.dp)).then(if (aan) Modifier.background(K.kaart).randje(RoundedCornerShape(13.dp), K.inkt, 2.dp) else Modifier)
                    .clickable(role = Role.Tab) { spel = id }.semantics { selected = aan }.padding(vertical = 8.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                DoosTegel(id, Modifier.size(46.dp))
                Text(naam, Modifier.padding(top = 5.dp), fontSize = 13.sp, lineHeight = 16.sp, maxLines = 1, fontWeight = if (aan) FontWeight.Bold else FontWeight.Normal)
            }
        }
    }
    Tussen(12)
    Keuze(listOf("week" to "Week", "maand" to "Maand", "jaar" to "Jaar"), periode) { periode = it; terug = 0 }
    val l = k?.takeIf { it.spel == spel && it.periode == periode && it.kamer == kid } ?: return@Schuif
    Tussen(8)
    Bladeren(l.naam, periode, terug = if (l.eerder) ({ terug = l.terug + 1 }) else null, verder = if (l.terug > 0) ({ terug = l.terug - 1 }) else null)
    if (l.terug > 0) Text("Afgelopen · naar nu", Modifier.fillMaxWidth().clickable(role = Role.Button) { terug = 0 }.padding(vertical = 4.dp), color = K.zacht, fontSize = 14.sp, textAlign = TextAlign.Center)
    Tussen(8)
    if (l.rang.isEmpty()) Klein(if (l.terug > 0) "Toen niet gespeeld." else "Nog niet gespeeld.")
    l.rang.forEach { r ->
        val telt = r.keer >= l.vanaf
        Kaart(Modifier.padding(bottom = 8.dp), vulling = 12.dp) {
            Row(Modifier.alpha(if (telt) 1f else 0.6f), verticalAlignment = Alignment.CenterVertically) {
                Kop(if (telt) "${l.rang.indexOfFirst { it.punten == r.punten && it.reeks == r.reeks } + 1}" else "-", Modifier.width(26.dp), 20, K.zacht)
                Gezicht(staat.lid(r.id), 34.dp)
                Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                    Text(staat.lid(r.id).naam, fontWeight = FontWeight.Bold)
                    if (l.soort == "dag") Row(verticalAlignment = Alignment.CenterVertically) {
                        Klein("${r.keer}×")
                        if (r.reeks > 0) {
                            Klein(" · ")
                            Icon(Iconen.Vlam, "langste reeks", Modifier.size(13.dp), spelKleur("top5"))
                            Klein(" ${r.reeks}")
                        }
                    } else Klein("${r.gewonnen} gewonnen${if (r.gelijk > 0) ", ${r.gelijk} gelijk" else ""}, ${r.verloren} verloren")
                }
                Kop(half(r.punten), maat = 21)
            }
        }
    }
}

/** Een kleine knop die niet om aandacht vraagt. */
@Composable
fun Pilknop(tekst: String, op: () -> Unit) = Text(
    tekst, Modifier.clip(CircleShape).background(K.vak).clickable(role = Role.Button, onClick = op).padding(horizontal = 14.dp, vertical = 11.dp),
    color = K.zacht, fontSize = 14.sp, lineHeight = 18.sp, fontWeight = FontWeight.Bold,
)
