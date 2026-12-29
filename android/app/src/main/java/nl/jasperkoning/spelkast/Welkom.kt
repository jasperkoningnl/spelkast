package nl.jasperkoning.spelkast

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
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
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.put
import java.net.URLEncoder

// De Spelkamer als middelpunt: de kennismaking voor nieuwe spelers, de kamer bovenaan elk scherm, en de vraag om mensen uit te nodigen.

private fun nogNodig(k: KamerApp) = maxOf(0, k.min - k.leden.size)
private fun ledenVan(staat: Staat, k: KamerApp, ik: Int) = k.leden.sortedByDescending { it.id == ik }.map { staat.lid(it.id) }

/** De balk met de vier stappen van de kennismaking. */
@Composable
fun Stappen(nu: Int) = Row(Modifier.fillMaxWidth().padding(bottom = 4.dp).semantics { contentDescription = "Stap $nu van 4" }, Arrangement.spacedBy(6.dp)) {
    (1..4).forEach { i -> Box(Modifier.weight(1f).height(5.dp).clip(RoundedCornerShape(3.dp)).background(if (i <= nu) K.petrol else K.lijn)) }
}

/** Gezichten van wie er al is, en lege plekken tot het minimum. */
@Composable
fun Plaatsen(leden: List<Lid>, min: Int = 3) = Row(Modifier.clearAndSetSemantics { }, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
    repeat(maxOf(min, minOf(leden.size, 5))) { i ->
        val l = leden.getOrNull(i)
        if (l != null) Gezicht(l, 34.dp)
        else Box(Modifier.size(34.dp).clip(CircleShape).randje(CircleShape, K.lijn, 2.dp), Alignment.Center) { Icon(Iconen.Plus, null, Modifier.size(16.dp), K.zacht) }
    }
}

/** Gezichten die een beetje over elkaar vallen. */
@Composable
fun Gezichten(leden: List<Lid>, maat: Int = 26) = Row(Modifier.clearAndSetSemantics { }) {
    leden.forEachIndexed { i, l -> Box(Modifier.offset(x = (-4 * i).dp).size((maat + 4).dp).clip(CircleShape).background(K.papier), Alignment.Center) { Gezicht(l, maat.dp) } }
}

/** De kamer bovenaan Vandaag, Samen en Stand. Tik om te wisselen. */
@Composable
fun KamerKop(staat: Staat, t: Thuis, titel: String? = null, onder: String? = null, rechts: @Composable RowScope.() -> Unit = {}) {
    var open by remember { mutableStateOf(false) }
    val k = staat.kamer(t)
    Row(verticalAlignment = if (k == null) Alignment.CenterVertically else Alignment.Top) {
        Column(Modifier.weight(1f).padding(end = 8.dp)) {
            onder?.let { Klein(it) }
            if (k == null) Kop(titel ?: "Hoi ${t.ik.naam}", maat = 30)
            else {
                Row(Modifier.clip(RoundedCornerShape(8.dp)).clickable(role = Role.Button, onClickLabel = "Kies een andere kamer") { open = true }, verticalAlignment = Alignment.CenterVertically) {
                    Kop(k.naam, Modifier.weight(1f, fill = false), maat = 28)
                    Icon(Iconen.Af, null, Modifier.padding(start = 4.dp).size(22.dp), K.zacht)
                }
                val leden = ledenVan(staat, k, t.ik.id)
                Row(Modifier.padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Gezichten(leden.take(5))
                    Klein((titel?.let { "$it · " } ?: "") + if (leden.size == 1) "Alleen jij" else mv(leden.size, "speler", "spelers"), Modifier.padding(start = 4.dp))
                }
            }
        }
        rechts()
    }
    if (open) KamerPaneel(staat, t) { open = false }
}

/** Een paneel van onderaf met al je kamers. Kies er een, of houd hem ingedrukt om hem je thuiskamer te maken. */
@OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)
@Composable
fun KamerPaneel(staat: Staat, t: Thuis, dicht: () -> Unit) {
    val nu = staat.kamer(t)
    ModalBottomSheet(dicht, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true), containerColor = K.kaart, contentColor = K.inkt) {
        Column(Modifier.padding(horizontal = 18.dp).padding(bottom = 22.dp).navigationBarsPadding()) {
            Kop("Je Spelkamers", maat = 22)
            t.kamers.forEachIndexed { i, k ->
                Row(
                    Modifier.fillMaxWidth().combinedClickable(
                        role = Role.Button,
                        onLongClickLabel = "Maak thuiskamer",
                        onLongClick = { if (i > 0) staat.doe { staat.thuis = staat.api.stuur("kamers/${k.id}/thuis").als<Thuis>(); staat.melding = "${k.naam} is nu je thuiskamer" } },
                    ) { staat.kiesKamer(k.id); dicht() }.padding(vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Gezichten(ledenVan(staat, k, t.ik.id).take(3))
                    Column(Modifier.weight(1f).padding(start = 6.dp)) {
                        Text(k.naam, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Klein(mv(k.leden.size, "speler", "spelers") + if (i == 0) " · thuiskamer" else "")
                    }
                    if (nu?.id == k.id) Icon(Iconen.Vink, "Open", Modifier.size(22.dp), K.goed) else Pil("Kies", K.vak, K.zacht)
                }
                HorizontalDivider(color = K.lijn)
            }
            if (t.kamers.size > 1) Klein("Je thuiskamer opent als eerste. Houd een kamer ingedrukt om hem je thuiskamer te maken.", Modifier.padding(vertical = 12.dp))
            Tussen(8)
            nu?.let { Knop("Naar ${it.naam}", { dicht(); staat.naar(Scherm.Kamer(it.id)) }, Modifier.fillMaxWidth(), vol = false) }
            Tussen(8)
            Knop("Open een nieuwe spelkamer", { dicht(); staat.naar(Scherm.Kamers) }, Modifier.fillMaxWidth(), vol = false, icoon = Iconen.Plus)
        }
    }
}

/** Het vaste bericht bovenin zolang je kamer te weinig spelers heeft. */
@Composable
fun UitnodigKaart(staat: Staat, t: Thuis, samen: Boolean = false) {
    val context = LocalContext.current
    val k = staat.kamer(t)
    if (k == null) {
        Tussen(14)
        Kaart(Modifier.randje(RoundedCornerShape(16.dp), K.petrol), op = { staat.naar(Scherm.Kamers) }) {
            Text("Open je Spelkamer", fontWeight = FontWeight.Bold)
            Klein("Spelkamer speel je samen. Open een kamer voor je familie, vrienden of collega's, of doe mee met een uitnodiging.")
        }
        return
    }
    if (k.leden.size >= k.min && (!samen || k.gestart)) return
    val nodig = nogNodig(k)
    val solo = t.alleen == 0
    val kop = when {
        samen -> if (nodig > 0) "Nog ${mv(nodig, "speler", "spelers")}, dan gaan ze open" else "Bijna open"
        solo -> "Je speelt nu zonder reeks en scores"
        else -> "Nodig nog ${mv(nodig, "mens", "mensen")} uit"
    }
    val tekst = when {
        samen -> "Samen-spellen speel je om de beurt met de mensen in je kamer."
        solo -> "De puzzels blijven open. Zodra er iemand in je kamer zit, tellen je reeks en je scores weer mee."
        t.alleen != null -> "Spelkamer is leuker samen. Je reeks en je beste scores tellen nog ${mv(t.alleen, "dag", "dagen")} mee zonder medespelers."
        else -> "Vanaf drie spelers gaan de Samen-spellen open en begint de stand."
    }
    Tussen(14)
    Kaart(Modifier.randje(RoundedCornerShape(16.dp), if (solo && !samen) spelKleur("top5") else K.petrol)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Plaatsen(ledenVan(staat, k, t.ik.id), k.min)
            Column(Modifier.weight(1f).padding(start = 10.dp)) { Text(kop, fontWeight = FontWeight.Bold); Klein(tekst) }
        }
        Tussen(12)
        if (k.ikBeheer && k.code != null) Knop(if (samen) "Nodig iemand uit" else "Deel de uitnodiging", { deelMenu(context, uitnodigTekst(k, t.ik.id)) }, Modifier.fillMaxWidth(), icoon = Iconen.Deel)
        else Klein("Vraag de beheerder van ${k.naam} om meer mensen uit te nodigen.")
    }
}

/** De kennismaking na het eerste inloggen: een kamer openen, en dan mensen uitnodigen. */
@Composable
fun WelkomScherm(staat: Staat, t: Thuis) = Schuif(boven = true) {
    val context = LocalContext.current
    var naam by remember { mutableStateOf("") }
    val eigen = t.kamers.firstOrNull { it.ikBeheer && it.code != null }
    fun klaar() = staat.doe { staat.thuis = staat.api.stuur("welkom").als<Thuis>(); staat.tab(Scherm.Vandaag) }
    if (eigen == null) {
        Stappen(3)
        Tussen(14)
        Kop("Open je Spelkamer", maat = 30)
        Text("Spelkamer speel je samen. In je eigen kamer spelen jullie elke dag dezelfde puzzels, dagen je elkaar uit en strijden jullie om de bekers.", Modifier.padding(top = 8.dp, bottom = 16.dp))
        Veld(naam, { naam = it.take(30) }, "Naam van je kamer")
        Klein("Bijvoorbeeld de naam van je familie, je vriendengroep of je afdeling. Je kunt hem later nog aanpassen.", Modifier.padding(top = 6.dp, bottom = 18.dp))
        Kaart {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Plaatsen(listOf(staat.lid(t.ik.id)))
                Column(Modifier.weight(1f).padding(start = 10.dp)) {
                    Text("Vanaf 3 spelers gaat alles open", fontWeight = FontWeight.Bold)
                    Klein("Dan kun je elkaar uitdagen voor Woordbouwer, schaken en de andere Samen-spellen.")
                }
            }
        }
        Tussen(18)
        Knop("Open Spelkamer", {
            staat.doe {
                val n = staat.api.stuur("kamers") { put("naam", naam) }.als<Thuis>()
                staat.thuis = n
                n.kamers.firstOrNull { it.ikBeheer && it.code != null }?.let { staat.kiesKamer(it.id) }
            }
        }, Modifier.fillMaxWidth(), aan = naam.trim().length >= 2)
        Weglink("Later, ik ga eerst zelf spelen") { klaar() }
        return@Schuif
    }
    Stappen(4)
    Tussen(14)
    Kop("Wie nodig je uit?", maat = 30)
    Text("Stuur de uitnodiging naar twee mensen of meer. Wie op de link tikt, komt meteen in ${eigen.naam}.", Modifier.padding(top = 8.dp, bottom = 16.dp))
    Kaart {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Plaatsen(eigen.leden.map { staat.lid(it.id) }, eigen.min)
            Column(Modifier.weight(1f).padding(start = 10.dp)) {
                Text("${eigen.leden.size} van ${eigen.min} spelers", fontWeight = FontWeight.Bold)
                Klein(if (nogNodig(eigen) > 0) "Nog ${nogNodig(eigen)} nodig voor de Samen-spellen" else "Alles is open")
            }
        }
    }
    Tussen(16)
    Knop("Deel de uitnodiging", { deelMenu(context, uitnodigTekst(eigen, t.ik.id)) }, Modifier.fillMaxWidth(), icoon = Iconen.Deel)
    Tussen(10)
    Knop("Kopieer de link", {
        (context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("Uitnodiging", uitnodigLink(eigen.code!!, t.ik.id)))
        staat.melding = "Link gekopieerd"
    }, Modifier.fillMaxWidth(), vol = false)
    Klein("Of geef ze de code ${eigen.code}", Modifier.fillMaxWidth().padding(top = 14.dp), uitlijnen = TextAlign.Center)
    Weglink(if (eigen.leden.size > 1) "Klaar, naar de puzzels" else "Later, ik ga eerst zelf spelen") { klaar() }
}

@Composable
private fun Weglink(tekst: String, op: () -> Unit) = Text(
    tekst, Modifier.fillMaxWidth().padding(top = 18.dp).clip(RoundedCornerShape(8.dp)).clickable(role = Role.Button, onClick = op).padding(8.dp),
    color = K.zacht, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center, textDecoration = androidx.compose.ui.text.style.TextDecoration.Underline,
)

@Serializable data class Gast(val naam: String, val kleur: Int = 0, val avatar: String = "")
@Serializable data class UitnodigingInfo(val naam: String, val aantal: Int, val vol: Boolean = false, val van: Gast? = null, val spelers: List<Gast> = emptyList())

/** Bij het inloggen met een uitnodiging: welke kamer, en wie er al in zit. */
@Composable
fun uitnodigingInfo(staat: Staat): UitnodigingInfo? {
    var u by remember { mutableStateOf<UitnodigingInfo?>(null) }
    val code = staat.opslag.lees("uitnodiging")
    LaunchedEffect(code) {
        if (code != null) try { u = staat.api.haal("uitnodiging?code=${URLEncoder.encode(code, "UTF-8")}&van=${staat.opslag.lees("uitnodigVan") ?: ""}").als<UitnodigingInfo>() } catch (_: Exception) { }
    }
    return u
}

@Composable
fun UitnodigingKaart(u: UitnodigingInfo) = Kaart {
    val alle = listOfNotNull(u.van?.naam) + u.spelers.map { it.naam }
    val meer = u.aantal - minOf(3, alle.size)
    val wie = if (alle.isEmpty()) mv(u.aantal, "speler", "spelers") else alle.take(3).joinToString(", ") + (if (meer > 0) " en ${mv(meer, "ander", "anderen")}" else "") + if (u.aantal > 1) " spelen al" else " speelt al"
    Row(verticalAlignment = Alignment.CenterVertically) {
        Gezichten((listOfNotNull(u.van) + u.spelers).take(4).mapIndexed { i, g -> Lid(-i - 1, g.naam, g.kleur, avatar = g.avatar) }, 30)
        Column(Modifier.weight(1f).padding(start = 6.dp)) { Text(u.naam, fontWeight = FontWeight.Bold); Klein(wie) }
    }
}

fun uitnodigLink(code: String, van: Int? = null) = "${BuildConfig.SERVER}/k/$code" + (van?.let { "?van=$it" } ?: "")
