package nl.jasperkoning.spelkast.spellen

import android.os.SystemClock
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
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
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import nl.jasperkoning.spelkast.*

@Serializable private data class Vraag(val tekst: String, val categorie: String, val opties: List<String>, val restMs: Long)
@Serializable private data class Vorige(val keuze: Int, val juist: Int, val punten: Int, val weetje: String? = null)
@Serializable private data class QuizSpeler(val id: Int, val beantwoord: Int, val punten: Int? = null)
@Serializable private data class Terug(val vraag: String, val opties: List<String>, val juist: Int, val weetje: String? = null, val keuzes: List<Int>)
@Serializable private data class QuizBeeld(
    val nr: Int, val totaal: Int, val tijdMs: Long, val punten: Int, val vraag: Vraag? = null, val vorige: Vorige? = null, val spelers: List<QuizSpeler>, val overzicht: List<Terug>? = null,
)

@Composable
fun Quiz(s: DuelSpel) {
    val b = remember(s.partij) { s.partij.beeld.als<QuizBeeld>() }
    val kleur = spelKleur("quiz")
    // Na een antwoord blijft de vraag staan tot je doorgaat.
    var getoond by remember { mutableStateOf<Vraag?>(null) }
    var keuze by remember { mutableStateOf<Int?>(null) }
    var bezig by remember { mutableStateOf(false) }
    val onthuld = getoond != null && b.vraag == null && b.vorige != null

    suspend fun volgende() {
        bezig = true
        val p = s.zet(buildJsonObject { put("soort", "volgende") })
        bezig = false
        if (p != null) { keuze = null; getoond = p.beeld.als<QuizBeeld>().vraag }
    }
    suspend fun antwoord(i: Int) {
        if (keuze != null) return
        keuze = i
        bezig = true
        val p = s.zet(buildJsonObject { put("soort", "antwoord"); put("nr", b.nr); put("keuze", i) })
        bezig = false
        if (p == null) keuze = null else if (p.klaar) s.staat.ververs()
    }
    LaunchedEffect(Unit) { if (b.vraag != null) getoond = b.vraag }

    Blad(s.staat, "Quiz", rechts = { if (getoond != null) Text("${b.punten} punten", Modifier.padding(end = 18.dp), color = K.zacht, fontWeight = FontWeight.Bold) }) {
        Schuif {
            val v = getoond
            if (v == null) {
                if (b.overzicht == null) {
                    DoosTegel("quiz", Modifier.fillMaxWidth().height(170.dp))
                    Tussen(16)
                    Kop(if (b.nr == 0) "Tien vragen, twintig seconden per vraag" else "Je was bij vraag ${b.nr + 1}", maat = 25)
                    Klein("Tegen ${opsomming(b.spelers.filter { it.id != s.ik }.map { s.staat.lid(it.id).naam })}. Een vraag die eenmaal openstaat, telt door.", Modifier.padding(top = 6.dp))
                    Tussen(18)
                    Knop(if (b.nr == 0) "Begin" else "Ga verder", { s.staat.doe { volgende() } }, Modifier.fillMaxWidth(), aan = !bezig, kleur = kleur)
                } else Overzicht(s, b)
                return@Schuif
            }
            val nr = if (onthuld) b.nr else b.nr + 1
            var rest by remember(v) { mutableStateOf(v.restMs) }
            LaunchedEffect(v) {
                val eind = SystemClock.elapsedRealtime() + v.restMs
                while (keuze == null) {
                    rest = (eind - SystemClock.elapsedRealtime()).coerceAtLeast(0)
                    if (rest == 0L) { antwoord(-1); break }
                    delay(50)
                }
            }
            Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                Pil(v.categorie, kleur, Color.White)
                Klein("Vraag $nr van ${b.totaal}")
            }
            Tussen(12)
            Box(Modifier.fillMaxWidth().height(9.dp).clip(CircleShape).background(K.vak)) {
                Box(Modifier.fillMaxWidth(rest / b.tijdMs.toFloat()).height(9.dp).clip(CircleShape).background(if (rest < 5000) spelKleur("scrabble") else kleur))
            }
            Tussen(20)
            Kop(v.tekst, maat = 25)
            Tussen(20)
            v.opties.forEachIndexed { i, o ->
                val goed = onthuld && i == b.vorige!!.juist
                val mis = onthuld && i == keuze && !goed
                val achter = if (goed) K.goed else if (mis) spelKleur("scrabble") else K.kaart
                Row(
                    Modifier.fillMaxWidth().padding(bottom = 9.dp).clip(RoundedCornerShape(15.dp)).background(achter).randje(RoundedCornerShape(15.dp), if (keuze == i) K.inkt else K.lijn, if (keuze == i) 2.dp else 1.dp)
                        .clickable(enabled = keuze == null, role = Role.Button) { s.staat.doe { antwoord(i) } }.defaultMinSize(minHeight = 58.dp).padding(horizontal = 16.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(o, Modifier.weight(1f), fontWeight = FontWeight.SemiBold, fontSize = 17.sp, color = if (goed || mis) Color.White else K.inkt)
                    if (goed) Icon(Iconen.Vink, "goed", tint = Color.White)
                    if (mis) Icon(Iconen.Kruis, "fout", tint = Color.White)
                }
            }
            if (onthuld) {
                val w = b.vorige!!
                Text(if (w.keuze == w.juist) "Goed, ${w.punten} punten" else if (keuze == -1) "De tijd is om" else "Helaas", fontWeight = FontWeight.Bold, fontSize = 18.sp)
                if (w.weetje != null) Klein(w.weetje)
                Tussen(14)
                if (b.overzicht == null) Knop("Volgende vraag", { s.staat.doe { volgende() } }, Modifier.fillMaxWidth(), aan = !bezig, kleur = kleur)
                else Knop("Bekijk je resultaat", { getoond = null }, Modifier.fillMaxWidth(), kleur = kleur)
            }
        }
    }
}

@Composable
private fun Overzicht(s: DuelSpel, b: QuizBeeld) {
    if (s.partij.klaar) EindUitslag(s)
    else {
        Kop("Jij hebt ${b.punten} punten", maat = 27)
        Klein("Nog niet klaar: ${opsomming(b.spelers.filter { it.beantwoord < b.totaal }.map { s.staat.lid(it.id).naam })}.")
        Tussen(14)
    }
    b.overzicht!!.forEachIndexed { i, q ->
        Kaart(Modifier.padding(bottom = 8.dp), vulling = 13.dp) {
            Text("${i + 1}. ${q.vraag}", fontWeight = FontWeight.SemiBold)
            Text(q.opties[q.juist], color = if (K.donker) Color(0xFF6CCB9C) else K.goed, fontWeight = FontWeight.Bold)
            if (q.weetje != null) Klein(q.weetje)
            Row(Modifier.padding(top = 7.dp), Arrangement.spacedBy(9.dp)) {
                b.spelers.forEachIndexed { k, sp ->
                    if (q.keuzes[k] != -2) Row(verticalAlignment = Alignment.CenterVertically) {
                        Gezicht(s.staat.lid(sp.id), 24.dp)
                        val goed = q.keuzes[k] == q.juist
                        Icon(if (goed) Iconen.Vink else Iconen.Kruis, if (goed) "goed" else "fout", Modifier.padding(start = 3.dp), if (goed) K.goed else spelKleur("scrabble"))
                    }
                }
            }
        }
    }
}
