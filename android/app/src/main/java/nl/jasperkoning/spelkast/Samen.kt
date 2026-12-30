package nl.jasperkoning.spelkast

import androidx.compose.ui.text.TextStyle
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.put
import nl.jasperkoning.spelkast.spellen.Spelregister

fun opsomming(n: List<String>) = if (n.size < 2) n.firstOrNull() ?: "" else n.dropLast(1).joinToString(", ") + " en " + n.last()

@Composable
private fun Uitdaging(staat: Staat, t: Thuis, p: PartijInfo, naam: String, anderen: List<PartijSpeler>) = Kaart(vulling = 12.dp) {
    val ik = p.spelers.filter { it.id == t.ik.id && it.aanZet }
    val ook = anderen.filter { it.id != p.door }.map { staat.lid(it.id).naam }
    Row(verticalAlignment = Alignment.CenterVertically) {
        DoosTegel(p.spel, Modifier.size(52.dp))
        Column(Modifier.weight(1f).padding(start = 12.dp)) {
            Text("${staat.lid(p.door).naam} daagt je uit voor $naam", fontWeight = FontWeight.Bold)
            Klein(
                (if (ik.isNotEmpty()) "Jij mag meteen beginnen" + nogTijd(ik) else "${kort(anderen.filter { it.aanZet }.map { staat.lid(it.id).naam })} is eerst aan de beurt" + nogTijd(anderen)) +
                    if (ook.isEmpty()) "" else ". Ook ${kort(ook)} ${if (ook.size > 1) "zijn" else "is"} gevraagd",
            )
        }
    }
    Row(Modifier.fillMaxWidth().padding(top = 10.dp), Arrangement.spacedBy(10.dp)) {
        Knop("Weiger", {
            staat.doe {
                staat.thuis = staat.api.stuur("partijen/${p.id}/weiger").als<Thuis>()
                staat.melding = "Geweigerd. Dit kost je geen punten."
            }
        }, Modifier.weight(1f), vol = false)
        Knop(if (ik.isNotEmpty()) "Doe mee" else "Bekijk", { staat.naar(Scherm.Partij(p.id, p.spel)) }, Modifier.weight(1f), kleur = spelKleur(p.spel))
    }
}

/** Hoe lang iemand nog heeft voor zijn beurt. */
private fun nogTijd(l: List<PartijSpeler>): String {
    val tot = l.filter { it.aanZet }.mapNotNull { it.tot }.minOrNull() ?: return ""
    val uren = (tot - System.currentTimeMillis() + 3599999L) / 3600000L
    return if (uren <= 1) ", nog minder dan een uur" else ", nog ${uren.coerceAtMost(72)} uur"
}

/** Bij schaken en dammen zegt een score niets. */
val ZONDER_SCORE = setOf("schaken", "dammen", "negenbord", "vlaggenroof")

@Composable
fun PartijRegel(staat: Staat, t: Thuis, p: PartijInfo) {
    val naam = t.duels.find { it.id == p.spel }?.naam ?: p.spel
    val anderen = p.spelers.filter { it.id != t.ik.id }
    if (p.uitdaging) return Uitdaging(staat, t, p, naam, anderen)
    Kaart(op = { staat.naar(Scherm.Partij(p.id, p.spel)) }, vulling = 12.dp) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            DoosTegel(p.spel, Modifier.size(52.dp))
            Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                Text("$naam met ${kort(anderen.map { staat.lid(it.id).naam })}", fontWeight = FontWeight.Bold)
                val ikZet = p.spelers.any { it.id == t.ik.id && it.aanZet }
                Klein(
                    when {
                        p.klaar && p.spel in ZONDER_SCORE -> p.spelers.filter { it.plek == 1 }.let { w -> if (w.size > 1) "Remise" else if (w.first().id == t.ik.id) "Jij hebt gewonnen" else "${staat.lid(w.first().id).naam} heeft gewonnen" }
                        p.klaar -> p.spelers.joinToString(", ") { "${if (it.id == t.ik.id) "jij" else staat.lid(it.id).naam} ${it.score}" }
                        ikZet -> "Jij bent aan de beurt" + nogTijd(p.spelers.filter { it.id == t.ik.id })
                        else -> "Wacht op ${kort(anderen.filter { it.aanZet }.map { staat.lid(it.id).naam })}" + nogTijd(anderen)
                    },
                )
            }
            if (p.klaar && p.spelers.find { it.id == t.ik.id }?.plek == 1) Pil(if (p.spelers.count { it.plek == 1 } > 1) "Gelijk" else "Gewonnen", K.goed, Color.White)
            else if (!p.klaar && p.spelers.any { it.id == t.ik.id && it.aanZet }) Box(Modifier.size(11.dp).clip(CircleShape).background(spelKleur(p.spel)))
        }
    }
}

/** Bij veel spelers alleen de eerste twee namen. */
private fun kort(namen: List<String>) = if (namen.size > 3) "${namen.take(2).joinToString(", ")} en ${namen.size - 2} anderen" else opsomming(namen)

@Composable
fun SamenScherm(staat: Staat, t: Thuis) = Schuif(boven = true) {
    // De Samen-spellen gaan open zodra de kamer drie spelers heeft.
    val kamer = staat.kamer(t)
    val kamerOpen = kamer?.gestart == true
    KamerKop(staat, t, titel = "Samen") { if (kamerOpen) Knop("Daag uit", { staat.naar(Scherm.NieuwePartij(null)) }, icoon = Iconen.Plus) }
    if (kamerOpen) Klein("Speel om de beurt. Laat je je beurt 72 uur liggen, dan verlies je.", Modifier.padding(top = 8.dp)) else UitnodigKaart(staat, t, samen = true)
    val (af, lopend) = t.partijen.partition { it.klaar }
    val (daagt, open) = lopend.partition { it.uitdaging }
    Groep(staat, t, "Je bent uitgedaagd", daagt)
    val mijn = open.filter { p -> p.spelers.any { it.id == t.ik.id && it.aanZet } }
    Groep(staat, t, "Jij bent aan de beurt", mijn)
    Tussen(22)
    Row(verticalAlignment = Alignment.CenterVertically) {
        Kop(if (kamerOpen) "Daag iemand uit" else "Samen-spellen", Modifier.weight(1f), 20)
        if (kamerOpen) Pilknop("Kies je favorieten") { staat.naar(Scherm.Favorieten) }
    }
    t.duels.take(t.favorieten.samen.size.takeIf { it > 0 } ?: t.duels.size).filter { Spelregister.kent(it.id) }.chunked(3).forEach { rij ->
        Row(Modifier.fillMaxWidth().padding(top = 8.dp), Arrangement.spacedBy(8.dp)) {
            rij.forEach { d ->
                Box(Modifier.weight(1f).aspectRatio(1.16f).clip(RoundedCornerShape(13.dp)).alpha(if (kamerOpen) 1f else 0.45f).background(if (kamerOpen) spelKleur(d.id) else K.zacht)
                    .clickable(enabled = kamerOpen, role = Role.Button) { staat.naar(Scherm.NieuwePartij(d.id)) }
                    .semantics { if (!kamerOpen) contentDescription = "${d.naam}, gaat open bij ${kamer?.min ?: 3} spelers" }) {
                    Canvas(Modifier.fillMaxSize()) { doosPatroon(d.id) }
                    if (!kamerOpen && kamer != null) Pil("${kamer.leden.size} van ${kamer.min}", Color.Black.copy(alpha = 0.55f), Color.White, Modifier.align(Alignment.TopEnd).padding(6.dp))
                    // Lange namen als Woordbouwer krimpen tot ze passen, ook bij grote letters in de telefooninstellingen.
                    BasicText(d.naam, Modifier.align(Alignment.BottomStart).fillMaxWidth().background(if (kamerOpen) spelKleur(d.id) else K.zacht).padding(start = 9.dp, end = 6.dp, top = 3.dp, bottom = 6.dp), style = TextStyle(fontFamily = TekstLetter, color = Color.White, fontWeight = FontWeight.Bold), maxLines = 1, autoSize = TextAutoSize.StepBased(9.sp, 15.sp, 0.5.sp))
                }
            }
            repeat(3 - rij.size) { Box(Modifier.weight(1f)) }
        }
    }
    Groep(staat, t, "Wachten op de ander", open - mijn.toSet())
    Groep(staat, t, "Afgelopen", af)
    if (t.partijen.isEmpty()) { Tussen(24); Klein("Je lopende partijen komen hier te staan.") }
}

@Composable
private fun Groep(staat: Staat, t: Thuis, kop: String, lijst: List<PartijInfo>) {
    if (lijst.isEmpty()) return
    Tussen(22)
    Kop(kop, maat = 20)
    lijst.forEach { Tussen(8); PartijRegel(staat, t, it) }
}

@Composable
fun NieuwePartijScherm(staat: Staat, t: Thuis, keuze: String?) {
    val duels = t.duels.filter { Spelregister.kent(it.id) }
    var spel by remember { mutableStateOf(keuze ?: duels.first().id) }
    var gekozen by remember { mutableStateOf(setOf<Int>()) }
    var bezig by remember { mutableStateOf(false) }
    val d = duels.first { it.id == spel }
    // Alleen wie nu met je in een kamer zit.
    val genoten = t.kamers.filter { it.gestart }.flatMap { k -> k.leden.map { it.id } }.toSet()
    val anderen = t.leden.filter { it.actief && it.id != t.ik.id && it.id in genoten }
    Blad(staat, "Nieuwe partij") {
        Schuif(Modifier.weight(1f)) {
            duels.chunked(2).forEach { rij -> Row(Modifier.fillMaxWidth().padding(bottom = 10.dp), Arrangement.spacedBy(10.dp)) {
                rij.forEach { x ->
                    val aan = x.id == spel
                    Row(
                        Modifier.weight(1f).clip(RoundedCornerShape(16.dp)).background(K.kaart).randje(RoundedCornerShape(16.dp), if (aan) spelKleur(x.id) else K.lijn, if (aan) 3.dp else 1.dp)
                            .clickable(role = Role.RadioButton) { spel = x.id }.semantics { selected = aan }.padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        DoosTegel(x.id, Modifier.size(44.dp))
                        Text(x.naam, Modifier.padding(start = 10.dp), fontWeight = FontWeight.Bold)
                    }
                }
                if (rij.size == 1) Box(Modifier.weight(1f))
            } }
            Klein(Spelregister.duelUitleg(spel))
            Tussen(20)
            Kop("Tegen wie?", maat = 20)
            if (anderen.isEmpty()) Klein("Er zit nog niemand anders in je kamers. Nodig iemand uit bij Stand, Kamer.")
            anderen.forEach { l ->
                val aan = l.id in gekozen
                Tussen(8)
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(K.kaart).randje(RoundedCornerShape(16.dp), if (aan) spelKleur(spel) else K.lijn, if (aan) 3.dp else 1.dp)
                        .clickable(role = Role.RadioButton) { gekozen = if (aan) emptySet() else setOf(l.id) }.semantics { selected = aan }.padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Gezicht(l, 38.dp)
                    Text(l.naam, Modifier.weight(1f).padding(start = 12.dp), fontWeight = FontWeight.SemiBold)
                    if (aan) Icon(Iconen.Vink, null, tint = spelKleur(spel))
                }
            }
        }
        Box(Modifier.padding(horizontal = 18.dp, vertical = 12.dp).navPad()) {
            Knop(if (bezig) "Bezig" else "Start ${d.naam}", {
                bezig = true
                staat.doe {
                    try {
                        val p = staat.api.stuur("partijen") { put("spel", spel); put("spelers", JsonArray(gekozen.map { JsonPrimitive(it) })) }.als<Partij>()
                        staat.vervang(Scherm.Partij(p.id, p.spel))
                    } finally { bezig = false }
                }
            }, Modifier.fillMaxWidth(), aan = gekozen.size + 1 >= d.min && !bezig, kleur = spelKleur(spel))
        }
    }
}
