package nl.jasperkoning.spelkast

import android.content.Context
import android.content.Intent
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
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
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.json.put
import java.net.URLEncoder

// Kamers: een eigen groep spelers met een eigen stand. De beheerder nodigt uit met een link of code.

private fun nogNodig(k: KamerApp) = maxOf(0, k.min - k.leden.size)

fun uitnodigTekst(k: KamerApp, van: Int? = null) =
    "Doe je mee in mijn Spelkamer \"${k.naam}\"? Elke dag nieuwe puzzels, en spellen als Woordbouwer en schaken tegen elkaar.\n\nTik op de link om mee te doen: ${uitnodigLink(k.code!!, van)}\nOf vul in de app deze code in: ${k.code}"

/** Het deelmenu van de telefoon, zodat je zelf kiest waarheen. */
fun deelMenu(context: Context, tekst: String) =
    context.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, tekst), "Nodig uit"))

/** Op Vandaag: als je nog nergens in zit, of als je kamer nog spelers nodig heeft. */
@Composable
fun KamerKaart(staat: Staat, t: Thuis) {
    if (t.kamers.isEmpty()) {
        Tussen(14)
        Kaart(op = { staat.naar(Scherm.Kamers) }) {
            Text("Speel samen in een kamer", fontWeight = FontWeight.Bold)
            Klein("Open een spelkamer voor je familie of vrienden, of doe mee met een uitnodiging. De puzzels kun je nu al spelen.")
        }
        return
    }
    val wacht = t.kamers.firstOrNull { !it.gestart } ?: return
    val n = nogNodig(wacht)
    Tussen(14)
    Kaart(op = { staat.naar(Scherm.Kamer(wacht.id)) }) {
        Text("${wacht.naam} wacht op spelers", fontWeight = FontWeight.Bold)
        Klein(if (wacht.ikBeheer) "Nodig nog ${mv(n, "speler", "spelers")} uit. Dan begint de stand." else "Er ${if (n == 1) "is" else "zijn"} nog ${mv(n, "speler", "spelers")} nodig. Dan begint de stand.")
    }
}

/** Kies een kamer, als je in meer dan een zit. */
@Composable
fun KamerKeuze(staat: Staat, t: Thuis) {
    if (t.kamers.size < 2) return
    val nu = staat.kamer(t)?.id
    Tussen(10)
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        t.kamers.forEach { k ->
            val aan = k.id == nu
            Pil(k.naam, if (aan) K.inkt else K.vak, if (aan) K.papier else K.zacht, Modifier.clip(CircleShape).clickable(role = Role.RadioButton) { staat.kiesKamer(k.id) }.semantics { selected = aan })
        }
    }
}

/** Wat Stand laat zien zolang er geen stand is. */
@Composable
fun GeenStand(staat: Staat, k: KamerApp?) {
    Tussen(14)
    if (k == null) Kaart(op = { staat.naar(Scherm.Kamers) }) {
        Text("Nog geen kamer", fontWeight = FontWeight.Bold)
        Klein("De stand en de bekers horen bij een kamer. Open er een, of doe mee met een uitnodiging.")
    } else Kaart(op = { staat.naar(Scherm.Kamer(k.id)) }) {
        Text("De stand begint bij ${k.min} spelers", fontWeight = FontWeight.Bold)
        Klein("${k.naam} heeft er nu ${k.leden.size}. ${if (k.ikBeheer) "Tik om iemand uit te nodigen." else "Vraag de beheerder om meer spelers uit te nodigen."}")
    }
}

/** Al je kamers, en een nieuwe starten of meedoen. */
@Composable
fun KamersScherm(staat: Staat, t: Thuis) = Blad(staat, "Spelkamers") {
    var naam by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    Schuif {
        t.kamers.forEach { k ->
            Kaart(Modifier.padding(bottom = 8.dp), op = { staat.naar(Scherm.Kamer(k.id)) }) {
                Text(k.naam, fontWeight = FontWeight.Bold)
                Klein(mv(k.leden.size, "speler", "spelers") + (if (k.ikBeheer) ", jij bent beheerder" else "") + (if (k.gestart) "" else ", wacht op ${mv(nogNodig(k), "speler", "spelers")}"))
            }
        }
        Tussen(16)
        Kop("Ik heb een uitnodiging", maat = 20)
        Klein("Vul de code van zes tekens in, of plak de hele link.", Modifier.padding(top = 4.dp, bottom = 8.dp))
        Veld(code, { code = it.take(60) }, "Code")
        Tussen(10)
        Knop("Verder", { staat.naar(Scherm.Meedoen(code)) }, Modifier.fillMaxWidth(), aan = code.count { it.isLetterOrDigit() } >= 6)
        Tussen(28)
        Kop("Open een spelkamer", maat = 20)
        Klein("Jij wordt beheerder en nodigt de anderen uit. De stand begint zodra er drie spelers zijn.", Modifier.padding(top = 4.dp, bottom = 8.dp))
        Veld(naam, { naam = it.take(30) }, "Naam van de kamer")
        Tussen(10)
        Knop("Open spelkamer", {
            staat.doe {
                val voor = t.kamers.map { it.id }.toSet()
                val n = staat.api.stuur("kamers") { put("naam", naam) }.als<Thuis>()
                staat.thuis = n
                naam = ""
                n.kamers.firstOrNull { it.id !in voor }?.let { staat.kiesKamer(it.id); staat.vervang(Scherm.Kamer(it.id)) }
            }
        }, Modifier.fillMaxWidth(), aan = naam.trim().length >= 2)
        Tussen(24)
    }
}

/** Na een uitnodiging: eerst laten zien welke kamer het is. */
@Composable
fun MeedoenScherm(staat: Staat, code: String) = Blad(staat, "Uitnodiging") {
    var info by remember { mutableStateOf<CodeInfo?>(null) }
    var fout by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(code) {
        try { info = staat.api.haal("kamers/code?code=${URLEncoder.encode(code, "UTF-8")}").als<CodeInfo>() } catch (e: ApiFout) { if (e.status == 401) staat.fout(e) else fout = e.message }
    }
    Schuif {
        fout?.let { Text(it); Tussen(14); Knop("Probeer een andere code", { staat.vervang(Scherm.Kamers) }, Modifier.fillMaxWidth(), vol = false) }
        info?.let { i ->
            Kop(i.naam, maat = 26)
            Klein(mv(i.aantal, "speler", "spelers"), Modifier.padding(top = 4.dp, bottom = 18.dp))
            when {
                i.alLid -> { Text("Je zit al in deze kamer."); Tussen(14); Knop("Naar de kamer", { staat.vervang(Scherm.Kamer(i.id)) }, Modifier.fillMaxWidth()) }
                i.vol -> Text("Deze kamer is vol.")
                else -> {
                    Text("De anderen in deze kamer zien je naam, je plaatje en je uitslagen. Je mailadres zien ze niet.")
                    Tussen(16)
                    Knop("Doe mee", {
                        staat.doe {
                            staat.thuis = staat.api.stuur("kamers/meedoen") { put("code", code) }.als<Thuis>()
                            staat.kiesKamer(i.id)
                            staat.melding = "Welkom in ${i.naam}"
                            staat.tab(Scherm.Vandaag)
                        }
                    }, Modifier.fillMaxWidth())
                }
            }
        }
        if (info == null && fout == null) Klein("Even kijken welke kamer het is.")
    }
}

private class Vraag(val titel: String, val tekst: String, val knop: String, val pad: String, val weg: Boolean = false)

/** Een kamer: wie erin zit, uitnodigen, en wat een beheerder mag. */
@Composable
fun KamerScherm(staat: Staat, t: Thuis, id: Int) {
    val context = LocalContext.current
    val k = t.kamers.firstOrNull { it.id == id }
    var vraag by remember { mutableStateOf<Vraag?>(null) }
    var naam by remember { mutableStateOf<String?>(null) }
    Blad(staat, k?.naam ?: "Kamer") {
        if (k == null) { Schuif { Text("Je zit niet (meer) in deze kamer.") }; return@Blad }
        Schuif {
            Klein("${mv(k.leden.size, "speler", "spelers")} van de ${k.max}" + if (k.gestart) "" else ". De stand begint bij ${k.min} spelers.")
            val code = k.code
            if (k.ikBeheer && code != null) {
                Tussen(14)
                Kaart {
                    Text("Nodig iemand uit", fontWeight = FontWeight.Bold)
                    Klein("Deel de link. Wie hem opent, kan meedoen. Op een iPhone of zonder de app kan het ook met de code.")
                    Text(code, Modifier.fillMaxWidth().padding(vertical = 10.dp).semantics { contentDescription = "Code ${code.toList().joinToString(" ")}" }, fontFamily = KopLetter, fontSize = 32.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = 6.sp, textAlign = TextAlign.Center)
                    Knop("Nodig uit", { deelMenu(context, uitnodigTekst(k, t.ik.id)) }, Modifier.fillMaxWidth())
                    Tussen(8)
                    Knop("Nieuwe link", { vraag = Vraag("Nieuwe link maken?", "De oude link en code werken dan niet meer. Wie al in de kamer zit, blijft erin.", "Maak een nieuwe link", "kamers/${k.id}/code") }, Modifier.fillMaxWidth(), vol = false)
                }
            }
            if (t.kamers.size > 1 && t.kamers.first().id != k.id) {
                Tussen(14)
                Knop("Maak dit je thuiskamer", { staat.doe { staat.thuis = staat.api.stuur("kamers/${k.id}/thuis").als<Thuis>(); staat.melding = "${k.naam} is nu je thuiskamer" } }, Modifier.fillMaxWidth(), vol = false)
            }
            Tussen(22)
            Kop("Spelers", maat = 20)
            Tussen(8)
            Kaart(vulling = 12.dp) {
                k.leden.sortedWith(compareBy<KamerLid> { it.id != t.ik.id }.thenBy { !it.beheerder }.thenBy { staat.lid(it.id).naam.lowercase() }).forEach { m ->
                    val l = staat.lid(m.id)
                    Row(Modifier.fillMaxWidth().padding(vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                        Gezicht(l, 32.dp)
                        Column(Modifier.weight(1f).padding(start = 11.dp)) {
                            Text(l.naam + if (m.id == t.ik.id) " (jij)" else "", fontWeight = FontWeight.SemiBold, maxLines = 1)
                            if (m.beheerder) Klein("Beheerder")
                        }
                        if (k.ikBeheer && m.id != t.ik.id) {
                            if (!m.beheerder) Pil("Beheerder", K.vak, K.inkt, Modifier.padding(start = 6.dp).clip(CircleShape).clickable(role = Role.Button) {
                                vraag = Vraag("${l.naam} beheerder maken?", "Een beheerder kan uitnodigen, spelers verwijderen en anderen beheerder maken.", "Maak beheerder", "kamers/${k.id}/leden/${m.id}/beheerder")
                            })
                            Pil("Verwijder", K.vak, K.inkt, Modifier.padding(start = 6.dp).clip(CircleShape).clickable(role = Role.Button) {
                                vraag = Vraag("${l.naam} verwijderen?", "Wat al gespeeld is, blijft in de stand van eerdere weken staan. Maak ook een nieuwe link, anders kan iemand er zo weer in.", "Verwijder uit de kamer", "kamers/${k.id}/leden/${m.id}/weg", weg = true)
                            })
                        }
                    }
                }
            }
            if (k.ikBeheer) {
                Tussen(18)
                val n = naam
                if (n == null) Knop("Naam van de kamer wijzigen", { naam = k.naam }, Modifier.fillMaxWidth(), vol = false)
                else {
                    Veld(n, { naam = it.take(30) }, "Naam van de kamer")
                    Tussen(10)
                    Knop("Bewaar", { staat.doe { staat.thuis = staat.api.stuur("kamers/${k.id}/naam") { put("naam", n) }.als<Thuis>(); naam = null; staat.melding = "Bewaard" } }, Modifier.fillMaxWidth(), aan = n.trim().length >= 2 && n.trim() != k.naam)
                }
            }
            Text("Verlaat kamer", Modifier.fillMaxWidth().padding(top = 18.dp).clickable(role = Role.Button) {
                vraag = Vraag("Kamer verlaten?", "Je kunt alleen terug met een nieuwe uitnodiging. Wat je al speelde, blijft in de stand van eerdere weken staan.", "Verlaat de kamer", "kamers/${k.id}/verlaat", weg = true)
            }.padding(8.dp), color = spelKleur("scrabble"), fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center)
            Tussen(24)
        }
        vraag?.let { v ->
            Uitleg(v.titel, { vraag = null }) {
                Text(v.tekst)
                Tussen(14)
                Knop(v.knop, {
                    staat.doe {
                        staat.thuis = staat.api.stuur(v.pad).als<Thuis>()
                        vraag = null
                        if (v.pad.endsWith("/verlaat")) staat.terug()
                    }
                }, Modifier.fillMaxWidth(), kleur = if (v.weg) spelKleur("scrabble") else K.petrol)
            }
        }
    }
}
