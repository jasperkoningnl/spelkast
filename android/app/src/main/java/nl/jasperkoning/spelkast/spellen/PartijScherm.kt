package nl.jasperkoning.spelkast.spellen

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import kotlinx.coroutines.delay
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import nl.jasperkoning.spelkast.*

@Composable
fun PartijScherm(staat: Staat, t: Thuis, id: Int, spel: String) {
    var partij by remember { mutableStateOf<Partij?>(null) }
    var fout by remember { mutableStateOf<String?>(null) }
    var poging by remember { mutableStateOf(0) }
    val leven = LocalLifecycleOwner.current.lifecycle

    // Zolang je op de ander wacht, kijken we af en toe of er iets veranderd is.
    // Bij Krabbel kan er ook iets bijkomen terwijl jij zelf nog wat te doen hebt.
    LaunchedEffect(poging) {
        while (true) {
            val p = partij
            if (p == null || (!p.klaar && (spel == "krabbel" || t.ik.id !in p.aanZet) && leven.currentState.isAtLeast(Lifecycle.State.RESUMED))) {
                try {
                    val na = staat.api.haal("partijen/$id" + if (p != null) "?versie=${p.versie}" else "")
                    if ("gelijk" !in na.jsonObject) na.als<Partij>().let { if (it.versie >= (partij?.versie ?: 0)) partij = it }
                    fout = null
                } catch (e: ApiFout) {
                    if (e.status == 401) staat.fout(e)
                    if (partij == null) { fout = e.message; break }
                }
            }
            if (partij?.klaar == true) break
            delay(7000)
        }
    }
    // Wie het einde hier ziet, hoeft de uitslag niet nog eens in een venster te krijgen (de server weet het al).
    LaunchedEffect(partij?.klaar) {
        if (partij?.klaar == true) staat.thuis = staat.thuis?.let { th -> if (th.partijen.any { it.id == id && it.nieuweUitslag }) th.copy(partijen = th.partijen.map { if (it.id == id) it.copy(nieuweUitslag = false) else it }) else th }
    }
    val p = partij
    val naam = t.duels.find { it.id == spel }?.naam ?: spel
    when {
        !Spelregister.kent(spel) -> Blad(staat, naam) { Laden("Dit spel is nieuw. Installeer de nieuwste versie van de app om het te spelen.") { staat.terug() } }
        p == null -> Blad(staat, naam) { Laden(fout) { fout = null; poging++ } }
        else -> Spelregister.ToonDuel(spel, DuelSpel(staat, t, p) { z ->
            try {
                staat.api.stuur("partijen/$id/zet") { put("zet", z) }.als<Partij>().also { partij = it }
            } catch (e: ApiFout) {
                staat.fout(e)
                if (e.status == 410) { staat.terug(); staat.ververs() } // geweigerd
                null
            }
        })
    }
}

@Composable
fun EindUitslag(s: DuelSpel) {
    val u = s.partij.uitslag ?: return
    val eersten = u.filter { it.plek == 1 }
    Kaart(kleur = spelKleur(s.partij.spel)) {
        Kop(
            when {
                eersten.size > 1 -> if (s.partij.spel in ZONDER_SCORE) "Remise" else "Gelijkspel"
                eersten[0].speler == s.ik -> "Jij hebt gewonnen"
                else -> "${s.staat.lid(eersten[0].speler).naam} heeft gewonnen"
            },
            maat = 25, kleur = Color.White,
        )
        if (s.partij.verlopen.isNotEmpty()) Text("${s.partij.verlopen.joinToString(" en ") { if (it == s.ik) "Jij" else s.staat.lid(it).naam }} reageerde niet binnen 72 uur.", Modifier.padding(top = 4.dp), color = Color.White.copy(alpha = 0.9f))
        Tussen(8)
        u.forEach {
            Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                Gezicht(s.staat.lid(it.speler), 28.dp)
                Text(if (it.speler == s.ik) "Jij" else s.staat.lid(it.speler).naam, Modifier.weight(1f).padding(start = 10.dp), color = Color.White, fontWeight = FontWeight.SemiBold)
                if (s.partij.spel !in ZONDER_SCORE) Text("${it.score}", color = Color.White, fontWeight = FontWeight.ExtraBold)
                s.partij.rating?.get("${it.speler}")?.let { q -> Text("  rating ${if (q > 0) "+" else ""}$q", color = Color.White.copy(alpha = 0.85f)) }
            }
        }
    }
    Tussen(14)
}

@Composable
fun Bevestig(titel: String, tekst: String, ja: String, weg: () -> Unit, doe: () -> Unit) = AlertDialog(
    onDismissRequest = weg, title = { Kop(titel, maat = 21) }, text = { Text(tekst) },
    confirmButton = { TextButton({ weg(); doe() }) { Text(ja, color = spelKleur("scrabble"), fontWeight = FontWeight.Bold) } },
    dismissButton = { TextButton(weg) { Text("Terug", color = K.inkt) } },
)
