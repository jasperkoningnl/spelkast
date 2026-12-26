package nl.jasperkoning.spelkast

import android.content.Intent
import android.provider.Settings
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
    LaunchedEffect(Unit) { try { lijst = staat.api.haal("suggesties").als<Suggesties>().suggesties } catch (e: ApiFout) { staat.fout(e) } }
    Schuif(boven = true) {
        Kop("Ideeën", maat = 30)
        Klein("Welk spel mist er in de kast? Stem op wat je graag wilt spelen.")
        Tussen(14)
        Veld(tekst, { tekst = it.take(300) }, "Jouw idee", regels = 4)
        Tussen(10)
        Knop("Voeg toe", {
            staat.doe { lijst = staat.api.stuur("suggesties") { put("tekst", tekst) }.als<Suggesties>().suggesties; tekst = "" }
        }, Modifier.fillMaxWidth(), aan = tekst.trim().length >= 3)
        Tussen(18)
        lijst?.forEach { s ->
            Kaart(Modifier.padding(bottom = 8.dp), vulling = 12.dp) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(
                        Modifier.clip(RoundedCornerShape(12.dp)).background(if (s.ikStem) K.petrol else K.vak)
                            .clickable(role = Role.Checkbox) { staat.doe { lijst = staat.api.stuur("suggesties/${s.id}/stem").als<Suggesties>().suggesties } }
                            .semantics { selected = s.ikStem; contentDescription = "Stem, nu ${s.stemmen}" }.padding(horizontal = 13.dp, vertical = 6.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        val voor = if (s.ikStem) Color.White else K.inkt
                        Icon(Iconen.Op, null, Modifier.size(20.dp), voor)
                        Text("${s.stemmen}", color = voor, fontWeight = FontWeight.Bold)
                    }
                    Column(Modifier.weight(1f).padding(start = 13.dp)) {
                        Text(s.tekst, fontWeight = FontWeight.SemiBold)
                        Klein("van ${staat.lid(s.lid).naam}" + when (s.status) { "gemaakt" -> ", staat in de kast"; "nee" -> ", gaat niet door"; else -> "" })
                    }
                }
                if (t.ik.beheerder) Row(Modifier.padding(top = 8.dp), Arrangement.spacedBy(8.dp)) {
                    listOf("open" to "Open", "gemaakt" to "Gemaakt", "nee" to "Niet").forEach { (id, naam) ->
                        Pil(naam, if (s.status == id) K.inkt else K.vak, if (s.status == id) K.papier else K.zacht, Modifier.clip(CircleShape).clickable { staat.doe { lijst = staat.api.stuur("beheer/suggesties/${s.id}") { put("status", id) }.als<Suggesties>().suggesties } })
                    }
                }
            }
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
    if (t.ik.beheerder) LaunchedEffect(Unit) { try { beheer = staat.api.haal("beheer").als<Beheer>() } catch (e: ApiFout) { staat.fout(e) } }
    Blad(staat, "Profiel") {
        Schuif {
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                Gezicht(Lid(t.ik.id, naam.trim(), kleur, avatar = avatar), 64.dp)
                Box(Modifier.weight(1f)) { Veld(naam, { naam = it.take(20) }, "Je naam") }
            }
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
            alle.map { it.groep }.distinct().forEach { groep ->
                Klein(groep, Modifier.padding(top = 10.dp))
                val keus = (if (groep == "Spellen") listOf("" to "Je eerste letter") else emptyList()) + alle.filter { it.groep == groep }.map { it.id to it.naam }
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
            Knop("Bewaar", { staat.doe { staat.thuis = staat.api.stuur("profiel") { put("naam", naam); put("kleur", kleur); put("avatar", avatar) }.als<Thuis>(); staat.melding = "Bewaard" } }, Modifier.fillMaxWidth(), aan = naam.isNotBlank() && (naam.trim() != t.ik.naam || kleur != t.ik.kleur || avatar != t.ik.avatar))
            Tussen(18)
            Kaart(op = { staat.naar(Scherm.Kast(t.ik.id)) }) { Text("Jouw prijzenkast", fontWeight = FontWeight.Bold); Klein("Bekijk welke bekers je hebt en welke er nog te winnen zijn.") }
            Tussen(8)
            Kaart(op = { staat.naar(Scherm.Favorieten) }) { Text("Favorieten", fontWeight = FontWeight.Bold); Klein("Kies welke spellen bovenaan staan, en in welke volgorde.") }
            if (!Kijker.magMelden(context)) {
                Tussen(18)
                Kaart(op = { context.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)) }) {
                    Text("Meldingen staan uit", fontWeight = FontWeight.Bold)
                    Klein("Tik om ze aan te zetten. Dan hoor je het als je aan de beurt bent.")
                }
            }
            beheer?.let { b -> BeheerDeel(staat, t, b) { beheer = it } }
            Tussen(26)
            Knop("Uitloggen", { staat.doe { runCatching { staat.api.stuur("uitloggen") }; staat.uit() } }, Modifier.fillMaxWidth(), vol = false)
            Klein("Versie ${BuildConfig.VERSION_NAME}. Schaakregels van chess.js. Woordenlijst van OpenTaal (CC BY 3.0). Antwoorden van de quiz en Top 5 zijn nagezocht op Wikipedia. Kaarten van CBS en Kadaster (CC BY) en Natural Earth, plaatsen van Wikipedia en GeoNames.", Modifier.padding(top = 14.dp, bottom = 20.dp))
        }
    }
}

@Composable
private fun BeheerDeel(staat: Staat, t: Thuis, b: Beheer, nieuw: (Beheer) -> Unit) {
    val context = LocalContext.current
    var naam by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    Tussen(28)
    Kop("Spelers", maat = 20)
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
    Tussen(16)
    Text("Speler toevoegen", fontWeight = FontWeight.Bold)
    Tussen(6)
    Veld(naam, { naam = it.take(20) }, "Naam")
    Tussen(8)
    Veld(email, { email = it }, "E-mailadres", soort = KeyboardType.Email)
    Tussen(10)
    Knop("Voeg toe en stuur uitnodiging", {
        staat.doe {
            nieuw(staat.api.stuur("beheer/leden") { put("naam", naam); put("email", email) }.als<Beheer>())
            deel(context, "Hoi ${naam.trim()}! Doe je mee met De Spelkast? Elke dag nieuwe puzzels, en spellen als Scrabble en schaken tegen elkaar.\n\nZo doe je mee, op Android en iPhone: ${BuildConfig.SERVER}\nLog in met ${email.trim()}")
            naam = ""; email = ""
            staat.ververs()
        }
    }, Modifier.fillMaxWidth(), aan = naam.isNotBlank() && email.contains("@"))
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
