package nl.jasperkoning.spelkast

import androidx.compose.ui.text.TextStyle
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.OutlinedTextField
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.json.put

@Composable
fun IdeeenScherm(staat: Staat, t: Thuis) {
    var lijst by remember { mutableStateOf<List<Suggestie>?>(null) }
    var tekst by remember { mutableStateOf("") }
    var soort by remember { mutableStateOf("") }
    var spel by remember { mutableStateOf("") }
    val spellen = (t.dagspellen.map { it.id to it.naam } + t.duels.map { it.id to it.naam })
    fun spelNaam(id: String?) = spellen.firstOrNull { it.first == id }?.second
    LaunchedEffect(Unit) { try { lijst = staat.api.haal("suggesties").als<Suggesties>().suggesties } catch (e: ApiFout) { staat.fout(e) } }
    Schuif(boven = true) {
        Kop("Ideeën", maat = 30)
        Klein("Een idee voor een nieuw spel, of voor iets wat beter kan? Stuur het in. Het komt rechtstreeks bij de maker binnen.")
        Tussen(14)
        Keuzelijst("Waar gaat je idee over?", soort, IDEESOORTEN) { soort = it; if (it != "verbetering") spel = "" }
        if (soort == "verbetering") { Tussen(8); Keuzelijst("Welk spel?", spel, spellen) { spel = it } }
        Tussen(12)
        Veld(tekst, { tekst = it.take(300) }, "Jouw idee", regels = 4)
        Tussen(10)
        Knop("Stuur in", {
            staat.doe {
                lijst = staat.api.stuur("suggesties") { put("tekst", tekst); put("soort", soort); if (soort == "verbetering") put("spel", spel) }.als<Suggesties>().suggesties
                tekst = ""; soort = ""; spel = ""; staat.melding = "Verstuurd, dank je wel"
            }
        }, Modifier.fillMaxWidth(), aan = soort.isNotEmpty() && (soort != "verbetering" || spel.isNotEmpty()) && tekst.trim().length >= 3)
        val l = lijst.orEmpty()
        if (l.isNotEmpty()) { Tussen(24); Kop(if (t.ik.beheerder) "Alle ideeën" else "Jouw ideeën", maat = 20); Tussen(4); Klein("Een idee dat gemaakt is of niet doorgaat, verdwijnt na 30 dagen uit deze lijst."); Tussen(8) }
        l.forEach { s ->
            Kaart(Modifier.padding(bottom = 8.dp), vulling = 12.dp) {
                Text(s.tekst, fontWeight = FontWeight.SemiBold)
                Klein((IDEESOORTEN.firstOrNull { it.first == s.soort }?.second ?: "Overig") + (spelNaam(s.spel)?.let { " ($it)" } ?: "") + (if (t.ik.beheerder) ", van ${staat.lid(s.lid).naam}" else "") +
                    when (s.status) { "gemaakt" -> ", gemaakt"; "nee" -> ", gaat niet door"; else -> "" })
                if (t.ik.beheerder) Row(Modifier.padding(top = 8.dp), Arrangement.spacedBy(8.dp)) {
                    listOf("open" to "Open", "gemaakt" to "Gemaakt", "nee" to "Niet").forEach { (id, naam) ->
                        Pil(naam, if (s.status == id) K.inkt else K.vak, if (s.status == id) K.papier else K.zacht, Modifier.clip(CircleShape).clickable { staat.doe { lijst = staat.api.stuur("beheer/suggesties/${s.id}") { put("status", id) }.als<Suggesties>().suggesties } })
                    }
                }
            }
        }
    }
}

private val IDEESOORTEN = listOf("spel" to "Nieuw spel", "verbetering" to "Bestaand spel", "app" to "De app", "overig" to "Overig")

/** Een keuzelijst in dezelfde stijl als een veld: tik erop en kies uit het menu. */
@Composable
fun Keuzelijst(naam: String, waarde: String, opties: List<Pair<String, String>>, op: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box(Modifier.fillMaxWidth()) {
        OutlinedTextField(
            opties.firstOrNull { it.first == waarde }?.second ?: "", {}, Modifier.fillMaxWidth(), readOnly = true, label = { Text(naam) }, singleLine = true,
            shape = RoundedCornerShape(14.dp), textStyle = TextStyle(fontFamily = TekstLetter, fontSize = 17.sp, color = K.inkt),
            trailingIcon = { Icon(Iconen.Klapuit, null, Modifier.size(20.dp), tint = K.zacht) },
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = K.lijn, unfocusedBorderColor = K.lijn, focusedLabelColor = K.zacht, unfocusedLabelColor = K.zacht,
                focusedContainerColor = K.kaart, unfocusedContainerColor = K.kaart, focusedTextColor = K.inkt, unfocusedTextColor = K.inkt,
            ),
        )
        Box(Modifier.matchParentSize().padding(top = 8.dp).clip(RoundedCornerShape(14.dp)).clickable(role = Role.DropdownList) { open = true }.semantics { contentDescription = naam })
        DropdownMenu(open, { open = false }, Modifier.background(K.kaart)) {
            opties.forEach { (id, n) -> DropdownMenuItem({ Text(n, color = K.inkt, fontWeight = if (id == waarde) FontWeight.Bold else FontWeight.Normal) }, { op(id); open = false }) }
        }
    }
}

@Composable
fun ProfielScherm(staat: Staat, t: Thuis) {
    val context = LocalContext.current
    var naam by remember { mutableStateOf(t.ik.naam) }
    var kleur by remember { mutableStateOf(t.ik.kleur) }
    var avatar by remember { mutableStateOf(t.ik.avatar) }
    var beheer by remember { mutableStateOf<Beheer?>(null) }
    var bewerk by remember { mutableStateOf(false) }
    if (t.ik.beheerder) LaunchedEffect(Unit) { try { beheer = staat.api.haal("beheer").als<Beheer>() } catch (e: ApiFout) { staat.fout(e) } }
    Blad(staat, "Profiel") {
        Schuif {
            // Eerst alleen naam en plaatje; aanpassen pas na Bewerk.
            if (!bewerk) Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                Gezicht(Lid(t.ik.id, t.ik.naam, t.ik.kleur, avatar = t.ik.avatar), 64.dp)
                Column(Modifier.weight(1f)) {
                    Text(t.ik.naam, fontFamily = KopLetter, fontWeight = FontWeight.ExtraBold, fontSize = 22.sp, maxLines = 1)
                    if (t.ik.beheerder) Klein("Maker van de app")
                }
                Pilknop("Bewerk") { naam = t.ik.naam; kleur = t.ik.kleur; avatar = t.ik.avatar; bewerk = true }
            }
            if (bewerk) {
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                Gezicht(Lid(t.ik.id, naam.trim(), kleur, avatar = avatar), 64.dp)
                Box(Modifier.weight(1f)) { Veld(naam, { naam = it.take(20) }, "Je naam") }
            }
            Klein("Gebruik liever geen achternaam. Andere spelers zien je naam.", Modifier.padding(top = 6.dp))
            Tussen(14)
            LidKleuren.indices.chunked(6).forEach { rij ->
                Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), Arrangement.SpaceBetween) {
                    rij.forEach { i ->
                        Box(Modifier.size(48.dp).clip(CircleShape).clickable(role = Role.RadioButton) { kleur = i }.semantics { selected = i == kleur; contentDescription = "Kleur ${i + 1}" }.background(if (i == kleur) K.inkt else Color.Transparent), Alignment.Center) {
                            Box(Modifier.size(39.dp).clip(CircleShape).background(LidKleuren[i]).randje(CircleShape, K.papier, 2.dp))
                        }
                    }
                }
            }
            val alle = Avatars.lijst(context)
            run {
                Tussen(10)
                val keus = listOf("" to "Je eerste letter") + alle.map { it.id to it.naam }
                keus.chunked(6).forEach { rij ->
                    Row(Modifier.fillMaxWidth()) {
                        rij.forEach { (id, uitleg) ->
                            Box(Modifier.weight(1f).height(56.dp).clip(RoundedCornerShape(14.dp)).clickable(role = Role.RadioButton) { avatar = id }.semantics(mergeDescendants = true) { selected = id == avatar; contentDescription = uitleg }, Alignment.Center) {
                                Box(Modifier.size(52.dp).then(if (id == avatar) Modifier.randje(CircleShape, K.inkt, 3.dp) else Modifier), Alignment.Center) { Box(Modifier.clearAndSetSemantics {}) { Gezicht(Lid(0, naam.trim(), kleur, avatar = id), 42.dp) } }
                            }
                        }
                        repeat(6 - rij.size) { Box(Modifier.weight(1f)) }
                    }
                }
            }
            Tussen(12)
            Knop("Bewaar", { staat.doe { staat.thuis = staat.api.stuur("profiel") { put("naam", naam); put("kleur", kleur); put("avatar", avatar) }.als<Thuis>(); staat.melding = "Bewaard"; bewerk = false } }, Modifier.fillMaxWidth(), aan = naam.isNotBlank() && (naam.trim() != t.ik.naam || kleur != t.ik.kleur || avatar != t.ik.avatar))
            Tussen(8)
            Knop("Annuleer", { bewerk = false }, Modifier.fillMaxWidth(), vol = false)
            }
            Tussen(18)
            Kaart {
                Text("Spelkamers", fontWeight = FontWeight.Bold)
                if (t.kamers.isEmpty()) Klein("Je zit nog in geen spelkamer.")
                else {
                    Klein("Je zit nu in:")
                    t.kamers.forEach { k ->
                        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).clickable(role = Role.Button) { staat.naar(Scherm.Kamer(k.id)) }.padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(k.naam, Modifier.weight(1f), fontWeight = FontWeight.SemiBold)
                            Klein(if (k.ikBeheer) "beheerder" else "${k.leden.size} spelers")
                        }
                    }
                }
                Tussen(10)
                Knop("Open een nieuwe spelkamer", { staat.naar(Scherm.Kamers) }, Modifier.fillMaxWidth())
                Text("Ik heb een uitnodiging", Modifier.fillMaxWidth().padding(top = 8.dp).clickable(role = Role.Button) { staat.naar(Scherm.Kamers) }.padding(6.dp), color = K.zacht, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center)
            }
            Tussen(8)
            Kaart(op = { staat.naar(Scherm.Kast(t.ik.id)) }) { Text("Jouw prijzenkast", fontWeight = FontWeight.Bold); Klein("Bekijk welke bekers je hebt en welke er nog te winnen zijn.") }
            Tussen(8)
            Kaart(op = { staat.naar(Scherm.Favorieten()) }) { Text("Favorieten", fontWeight = FontWeight.Bold); Klein("Kies welke spellen bovenaan staan, en in welke volgorde.") }
            if (!Kijker.magMelden(context)) {
                Tussen(18)
                Kaart(op = { context.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)) }) {
                    Text("Meldingen staan uit", fontWeight = FontWeight.Bold)
                    Klein("Tik om ze aan te zetten. Dan hoor je het als je aan de beurt bent.")
                }
            }
            beheer?.let { b -> BeheerDeel(staat, t, b) { beheer = it } }
            Tussen(26)
            Kaart(Modifier.padding(top = 8.dp), op = { staat.naar(Scherm.Over) }) { Text("Over Spelkamer", fontWeight = FontWeight.Bold); Klein("Wie de app maakt, waar de puzzels vandaan komen en wat er met je gegevens gebeurt.") }
            Tussen(26)
            Knop("Uitloggen", { staat.doe { runCatching { staat.api.stuur("uitloggen") }; staat.uit() } }, Modifier.fillMaxWidth(), vol = false)
            var weg by remember { mutableStateOf(false) }
            Text("Account verwijderen", Modifier.fillMaxWidth().padding(top = 18.dp).clickable(role = Role.Button) { weg = true }.padding(8.dp), color = spelKleur("scrabble"), fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center)
            if (weg) Uitleg("Account verwijderen", { weg = false }) {
                Text("Je naam, mailadres, plaatje en ideeën worden gewist. Je gespeelde potjes blijven anoniem staan als Oud-speler. Dit kan niet ongedaan worden gemaakt.")
                Tussen(14)
                Knop("Ja, verwijder mijn account", { staat.doe { staat.api.stuur("account/verwijder") { put("zeker", true) }; staat.uit() } }, Modifier.fillMaxWidth(), kleur = spelKleur("scrabble"))
            }
            Klein("Versie ${BuildConfig.VERSION_NAME}", Modifier.padding(top = 14.dp, bottom = 20.dp))
        }
    }
}

@Composable
private fun BeheerDeel(staat: Staat, t: Thuis, b: Beheer, nieuw: (Beheer) -> Unit) {
    Tussen(28)
    Kop("Maker van de app", maat = 24)
    Klein("Dit deel zie alleen jij.")
    Tussen(14)
    Kop("Alle spelers van de app", maat = 20)
    Tussen(8)
    Kaart(vulling = 14.dp) {
        b.leden.forEach { l ->
            Row(Modifier.fillMaxWidth().padding(vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                Gezicht(l, 32.dp)
                Column(Modifier.weight(1f).padding(start = 11.dp)) {
                    Text(l.naam, fontWeight = FontWeight.SemiBold, color = if (l.actief) K.inkt else K.zacht)
                    Klein(l.email + if (l.actief) "" else ", uitgezet")
                }
                if (l.id != t.ik.id) Pil(if (l.actief) "Zet uit" else "Zet aan", K.vak, K.inkt, Modifier.clip(CircleShape).clickable { staat.doe { nieuw(staat.api.stuur("beheer/leden/${l.id}") { put("actief", !l.actief) }.als<Beheer>()) } })
            }
        }
    }
    Tussen(24)
    Kop("Voorraad puzzels", maat = 20)
    Tussen(8)
    Kaart(vulling = 14.dp) {
        b.voorraad.forEach {
            Row(Modifier.fillMaxWidth().padding(vertical = 3.dp), Arrangement.SpaceBetween) { Text(it.naam); Text("nog ${it.over} van ${it.totaal}", fontWeight = FontWeight.Bold, fontSize = 15.sp) }
        }
        Klein("Is een voorraad op, dan komen de oudste puzzels terug.", Modifier.padding(top = 6.dp))
    }
}

@Composable
fun OverScherm(staat: Staat) = Blad(staat, "Over Spelkamer") {
    Schuif {
        Text("Spelkamer is gemaakt door Jasper Koning, voor familie en vrienden die elke dag een paar puzzels doen en elkaar uitdagen. Er is geen reclame en er wordt niets gevolgd.")
        Tussen(20); Kop("Je gegevens", maat = 20); Tussen(6)
        Text("Je mailadres wordt alleen gebruikt om in te loggen. Andere spelers zien je naam, je plaatje en je uitslagen, nooit je mailadres. Bij je profiel kun je je account verwijderen.")
        val context = LocalContext.current
        Text("Alles over je gegevens op spelkamer.eu/privacy", Modifier.padding(top = 6.dp).clickable(role = Role.Button) {
            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.SERVER + "/privacy")))
        }.padding(vertical = 6.dp), color = spelKleur("scrabble"), fontWeight = FontWeight.SemiBold)
        Tussen(20); Kop("Bronnen", maat = 20); Tussen(6)
        Klein("Woordenlijst van OpenTaal (BSD en CC BY 3.0). Antwoorden van de quiz en Top 5 en de jaartallen van Tijdlijn zijn nagezocht op Wikipedia (CC BY-SA). Plaatsen voor Prikker komen van Wikipedia (CC BY-SA) en GeoNames (CC BY 4.0), kaarten van Natural Earth (publiek domein) en de provinciegrenzen van CBS en Kadaster via PDOK (CC BY 4.0). Geluiden voor Geluid komen van SoundBible (publiek domein en CC BY 3.0, de maker staat bij elk geluid) en de Amerikaanse National Park Service (publiek domein). Schaakregels van chess.js (BSD). Lettertypen Bricolage Grotesque en Figtree (OFL).")
        Tussen(20); Kop("Broncode", maat = 20); Tussen(6)
        Klein("Spelkamer is vrije software onder de GNU GPL, versie 3.", Modifier.padding(bottom = 24.dp))
    }
}
