package nl.jasperkoning.spelkast.spellen

import android.os.SystemClock
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.foundation.clickable
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import kotlinx.coroutines.delay
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.put
import nl.jasperkoning.spelkast.*

@Composable
fun DagScherm(staat: Staat, t: Thuis, id: String) {
    Geluiden.basis = staat.api.basis
    val info = t.dagspellen.first { it.id == id }
    var stand by remember { mutableStateOf<DagStand?>(null) }
    var zetten by remember { mutableStateOf<List<JsonElement>>(emptyList()) }
    var gestart by remember { mutableStateOf(info.status != "open") }
    var ijk by remember { mutableLongStateOf(0L) } // klok van de telefoon toen de server zijn tijd gaf
    var nu by remember { mutableLongStateOf(0L) }
    var fout by remember { mutableStateOf<String?>(null) }
    var wacht by remember { mutableStateOf(false) }
    var poging by remember { mutableStateOf(0) }

    LaunchedEffect(gestart, poging) {
        if (!gestart || stand != null) return@LaunchedEffect
        fout = null
        try {
            val s = staat.api.stuur("dag/$id/begin").als<DagStand>()
            zetten = s.zetten
            ijk = SystemClock.elapsedRealtime()
            nu = ijk
            stand = s
        } catch (e: ApiFout) {
            if (e.status == 401) staat.fout(e) else fout = e.message
        }
    }

    // Elke zet gaat naar de server. Zonder verbinding speel je door en proberen we het opnieuw.
    LaunchedEffect(zetten) {
        val s = stand ?: return@LaunchedEffect
        if (s.klaar || zetten.size <= s.zetten.size) return@LaunchedEffect
        var wacht = 1500L
        while (true) {
            try {
                val na = staat.api.stuur("dag/$id/zetten") { put("dag", s.dag); put("zetten", JsonArray(zetten)) }.als<DagStand>()
                if (na.klaar) { stand = na; ijk = SystemClock.elapsedRealtime(); staat.ververs() } else stand = na.copy(ms = s.ms)
                break
            } catch (e: ApiFout) {
                if (e.status in 400..499) { staat.fout(e); zetten = s.zetten; break }
                staat.melding = "Geen verbinding, ik probeer het opnieuw."
                delay(wacht)
                wacht = (wacht * 2).coerceAtMost(15000)
            }
        }
    }
    LaunchedEffect(stand?.klaar, stand == null) { while (stand?.klaar == false) { nu = SystemClock.elapsedRealtime(); delay(250) } }

    // Laat de tussenstand meelopen zolang je ernaar kijkt.
    val leven = LocalLifecycleOwner.current.lifecycle
    LaunchedEffect(stand?.klaar) { while (stand?.klaar == true) { if (leven.currentState.isAtLeast(Lifecycle.State.RESUMED)) staat.ververs(); delay(30000) } }

    Blad(staat, info.naam, rechts = {
        stand?.let { s -> Text(duur(if (s.klaar) s.ms else s.ms + nu - ijk), Modifier.padding(end = 18.dp), fontWeight = FontWeight.Bold, fontSize = 17.sp, color = K.zacht) }
    }) {
        val s = stand
        when {
            Spelregister.dagUitleg(id) == null -> Laden("Dit spel is nieuw. Installeer de nieuwste versie van de app om het te spelen.") { staat.terug() }
            !gestart -> Voorkant(id, info) { gestart = true }
            s == null -> Laden(fout) { poging++ }
            else -> Schuif(naarBoven = s.klaar && !wacht) {
                if (s.klaar && !wacht) Uitslag(staat, t, info, s)
                Spelregister.ToonDag(id, DagSpel(s.puzzel, zetten, s.klaar, { if (!s.klaar) zetten = zetten + it }, { staat.melding = it }, { wacht = it }))
                if (id in MELDBAAR) Meld(staat, id, s.dag)
                Tussen(24)
            }
        }
    }
}

// Geluiden komen uit grote collecties en zijn niet vooraf nagekeken. Wie iets ziet dat niet klopt, meldt het.
private val MELDBAAR = setOf("geluid")

@Composable
private fun Meld(staat: Staat, id: String, dag: String) {
    var klaar by remember(id, dag) { mutableStateOf(false) }
    if (klaar) Klein("Gemeld, dank je. Na drie meldingen komt deze puzzel niet meer terug.", Modifier.padding(top = 16.dp))
    else Text("Klopt er iets niet? Meld deze puzzel", Modifier.fillMaxWidth().padding(top = 16.dp).clickable { staat.doe { staat.api.stuur("dag/$id/meld") { put("dag", dag) }; klaar = true } }.padding(8.dp), color = K.zacht, fontSize = 14.sp, textAlign = TextAlign.Center, textDecoration = TextDecoration.Underline)
}

@Composable
private fun Voorkant(id: String, info: DagInfo, start: () -> Unit) = Schuif {
    Box(Modifier.fillMaxWidth().height(250.dp).clip(RoundedCornerShape(22.dp)).background(spelKleur(id))) {
        Canvas(Modifier.fillMaxSize()) { doosPatroon(id) }
        Kop(info.naam, Modifier.align(Alignment.BottomStart).padding(18.dp), 38, Color.White)
    }
    Tussen(18)
    Text(Spelregister.dagUitleg(id) ?: "", fontSize = 17.sp, lineHeight = 25.sp)
    Tussen(12)
    Klein("De klok loopt zodra je begint en stopt pas als je klaar bent, ook als je de app sluit.")
    if (info.reeks > 0) Klein("Je hebt dit spel ${info.reeks} ${if (info.reeks == 1) "dag" else "dagen op rij"} opgelost.", Modifier.padding(top = 6.dp))
    Tussen(20)
    Knop("Begin", start, Modifier.fillMaxWidth(), kleur = spelKleur(id))
}

// Spellen met een score in plaats van gelukt of niet: daar staat in de uitslag altijd de tijd.
private val MET_SCORE = setOf("prikker", "geluid", "tijdlijn", "top5")

@Composable
private fun Uitslag(staat: Staat, t: Thuis, info: DagInfo, s: DagStand) {
    val context = LocalContext.current
    Kaart(kleur = spelKleur(info.id)) {
        Kop(if (info.id == "prikker") (if (s.gewonnen) "Goed geprikt" else "Ver ernaast") else if (info.id == "geluid") (if (s.gewonnen) "Goed geluisterd" else "Niet goed gehoord") else if (info.id == "tijdlijn") (if (s.gewonnen) "Goed getimed" else "Mis in de tijd") else if (info.id == "dader") "Zaak opgelost" else if (s.gewonnen) "Opgelost" else "Niet gelukt", maat = 26, kleur = Color.White)
        Text("${s.samenvatting}, in ${duur(s.ms)}. ${s.punten} punten.", color = Color.White)
        if (info.uitslagen.size > 1) {
            Tussen(12)
            info.uitslagen.forEachIndexed { i, u ->
                Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("${i + 1}", Modifier.padding(end = 10.dp), color = Color.White, fontWeight = FontWeight.Bold)
                    Gezicht(staat.lid(u.lid), 28.dp, Modifier.randje(androidx.compose.foundation.shape.CircleShape, Color.White, 2.dp))
                    Text(if (u.lid == t.ik.id) "Jij" else staat.lid(u.lid).naam, Modifier.weight(1f).padding(start = 10.dp), color = Color.White, fontWeight = FontWeight.SemiBold)
                    Text(if (u.gewonnen || info.id in MET_SCORE) duur(u.ms) else "niet gelukt", color = Color.White)
                    Text("${u.punten}", Modifier.padding(start = 14.dp), color = Color.White, fontWeight = FontWeight.ExtraBold)
                }
            }
        }
        Tussen(12)
        Knop("Deel zonder te verklappen", { deel(context, "${info.naam} van ${s.dag.drop(8).trimStart('0')}-${s.dag.substring(5, 7).trimStart('0')}: ${s.samenvatting}, ${duur(s.ms)}\n${s.emoji}") }, Modifier.fillMaxWidth(), kleur = Color.Black.copy(alpha = 0.24f), icoon = Iconen.Deel)
    }
    Tussen(18)
}
