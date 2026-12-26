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
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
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
fun StandScherm(staat: Staat, t: Thuis) = Schuif(boven = true) {
    var deelvan by remember { mutableStateOf("puzzels") }
    Row(verticalAlignment = Alignment.CenterVertically) {
        Kop("Stand", Modifier.weight(1f), 30)
        Pilknop("Mijn prijzenkast") { staat.naar(Scherm.Kast(t.ik.id)) }
    }
    Tussen(12)
    Keuze(listOf("puzzels" to "Puzzels", "partijen" to "Partijen", "spel" to "Per spel"), deelvan) { deelvan = it }
    Tussen(12)
    when (deelvan) {
        "puzzels" -> Puzzelstand(staat, t)
        "partijen" -> Ranglijst(staat, t, "partijen")
        else -> {
            val alle = t.dagspellen.map { it.id to it.naam } + t.duels.map { it.id to it.naam }
            var spel by remember { mutableStateOf(alle[0].first) }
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
            key(spel) { Ranglijst(staat, t, spel) }
        }
    }
}

/** Een kleine knop die niet om aandacht vraagt. */
@Composable
fun Pilknop(tekst: String, op: () -> Unit) = Text(
    tekst, Modifier.clip(CircleShape).background(K.vak).clickable(role = Role.Button, onClick = op).padding(horizontal = 14.dp, vertical = 11.dp),
    color = K.zacht, fontSize = 14.sp, lineHeight = 18.sp, fontWeight = FontWeight.Bold,
)

@Composable
private fun Puzzelstand(staat: Staat, t: Thuis) {
    val context = LocalContext.current
    var periode by remember { mutableStateOf("dag") }
    var stand by remember { mutableStateOf<StandBeeld?>(null) }
    var open by remember { mutableStateOf<Int?>(null) }
    LaunchedEffect(periode, t) { try { stand = staat.api.haal("stand?periode=$periode").als<StandBeeld>() } catch (e: ApiFout) { staat.fout(e) } }
    Keuze(listOf("dag" to "Vandaag", "week" to "Week", "maand" to "Maand", "alles" to "Altijd"), periode) { periode = it }
    val s = stand ?: return
    Tussen(14)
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
                            t.dagspellen.forEach { d -> r.perSpel[d.id]?.takeIf { it > 0 }?.let { Box(Modifier.weight(it.toFloat()).height(7.dp).background(spelKleur(d.id))) } }
                        }
                    }
                    Klein(if (r.puzzels == 0) "Nog niet gespeeld" else if (s.periode == "dag") "${r.puzzels} van ${t.dagspellen.size} puzzels" else "${mv(r.puzzels, "puzzel", "puzzels")} op ${mv(r.dagen, "dag", "dagen")}", Modifier.padding(top = 5.dp))
                }
                Kop("${r.punten}", maat = 21)
            }
            if (open == r.id) {
                Tussen(12)
                t.dagspellen.forEach { d ->
                    val p = r.perSpel[d.id] ?: 0
                    if (p > 0) Row(Modifier.fillMaxWidth().padding(vertical = 3.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(11.dp).clip(CircleShape).background(spelKleur(d.id)))
                        Text(d.naam, Modifier.weight(1f).padding(start = 10.dp))
                        Text("$p", fontWeight = FontWeight.Bold)
                    }
                }
                if (r.reekspunten > 0) Row(Modifier.fillMaxWidth().padding(vertical = 3.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Iconen.Vlam, null, Modifier.size(13.dp), spelKleur("top5"))
                    Text("Reeks", Modifier.weight(1f).padding(start = 8.dp))
                    Text("${r.reekspunten}", fontWeight = FontWeight.Bold)
                }
                Klein((if (r.puzzels > 0) "Gemiddeld ${(r.dagpunten / r.puzzels.toFloat()).roundToInt()} punten per puzzel. " else "") + "Langste reeks ooit: ${mv(r.besteReeks, "dag", "dagen")}.", Modifier.padding(top = 6.dp, bottom = 10.dp))
                Knop("Bekijk de prijzenkast", { staat.naar(Scherm.Kast(r.id)) }, Modifier.fillMaxWidth(), vol = false)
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
    Klein("Een opgeloste puzzel geeft 50 punten en tot 50 extra voor je plek van die dag, bij gelijke score telt de tijd. Zo is elk spel evenveel waard. Je beste vijf puzzels tellen, elke puzzel meer geeft 5 punten en je reeks 2 per dag, tot 20. In de week tellen je beste vijf dagen, in de maand je beste twintig, en elke dag meer geeft 25 punten. Zolang anderen nog spelen, kan je score verschuiven.", Modifier.padding(top = 14.dp))
}

@Composable
private fun Ranglijst(staat: Staat, t: Thuis, spel: String) {
    var lijst by remember { mutableStateOf<RangLijst?>(null) }
    LaunchedEffect(spel, t) { try { lijst = staat.api.haal("ranglijst?spel=$spel").als<RangLijst>() } catch (e: ApiFout) { staat.fout(e) } }
    val l = lijst ?: return
    val rating = l.soort == "rating"
    if (l.rang.isEmpty()) Klein(if (rating) "Nog geen partij afgelopen." else "Dit spel is de laatste dertig dagen niet gespeeld.")
    l.rang.forEachIndexed { i, r ->
        val telt = (if (rating) r.partijen else r.keer) >= l.vanaf
        Kaart(Modifier.padding(bottom = 8.dp), op = { staat.naar(Scherm.Kast(r.id)) }, vulling = 13.dp) {
            Row(Modifier.alpha(if (telt) 1f else 0.62f), verticalAlignment = Alignment.CenterVertically) {
                Kop(if (telt) "${i + 1}" else "-", Modifier.width(28.dp), 20, if (i == 0 && telt) spelKleur("top5") else K.zacht)
                Gezicht(staat.lid(r.id), 36.dp)
                Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                    Text(staat.lid(r.id).naam, fontWeight = FontWeight.Bold)
                    Klein(
                        if (rating) "${r.gewonnen} gewonnen${if (r.gelijk > 0) ", ${r.gelijk} gelijk" else ""}, ${r.verloren} verloren"
                        else "${r.keer} keer${if (r.reeks > 0) ", ${mv(r.reeks, "dag", "dagen")} op rij" else ""}${r.snelste?.let { ", snelste ${duur(it)}" } ?: ""}",
                    )
                }
                Column(horizontalAlignment = Alignment.End) {
                    Kop("${if (rating) r.rating else r.gemiddeld}", maat = 21)
                    if (rating) Klein("${if (r.laatste > 0) "+" else ""}${r.laatste}")
                }
            }
        }
    }
    Klein(
        if (rating) "Iedereen begint op 1000. Winnen van iemand met een hogere rating levert meer op, verliezen kost dan minder. Vanaf ${l.vanaf} partijen krijg je een plek op de lijst."
        else "Je gemiddelde aantal punten over de laatste dertig dagen. Vanaf ${l.vanaf} keer spelen krijg je een plek op de lijst.",
        Modifier.padding(top = 6.dp),
    )
}
