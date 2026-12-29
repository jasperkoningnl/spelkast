package nl.jasperkoning.spelkast.spellen

import androidx.compose.foundation.border
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.widthIn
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
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonPrimitive
import nl.jasperkoning.spelkast.*

enum class Kleur { GOED, PLEK, FOUT }

fun beoordeel(gok: String, antwoord: String): List<Kleur> {
    val res = MutableList(5) { Kleur.FOUT }
    val rest = HashMap<Char, Int>()
    for (i in 0 until 5) if (gok[i] == antwoord[i]) res[i] = Kleur.GOED else rest.merge(antwoord[i], 1, Int::plus)
    for (i in 0 until 5) if (res[i] != Kleur.GOED && (rest[gok[i]] ?: 0) > 0) { res[i] = Kleur.PLEK; rest.merge(gok[i], -1, Int::plus) }
    return res
}

@Composable
fun vakKleur(k: Kleur) = when (k) { Kleur.GOED -> K.goed; Kleur.PLEK -> WOORDJE_PLEK; Kleur.FOUT -> K.fout }

// Woordje: groen staat goed, oranje zit op een andere plek.
val WOORDJE_PLEK = androidx.compose.ui.graphics.Color(0xFFC9741A)

/**
 * Het woord dat je aan het invullen bent. Een spatie is een leeg vakje. Gewoon typen vult van links naar rechts;
 * wie wil, tikt een vakje aan (gekozen). Wissen haalt de letter weg die je het laatst typte. Zelfde regels als in web/dag.tsx.
 */
private data class Invoer(val w: String = "     ", val gekozen: Int? = null, val volg: List<Int> = emptyList()) {
    fun typ(l: Char): Invoer {
        val i = gekozen ?: w.indexOf(' ')
        return if (i < 0) this else Invoer(w.replaceRange(i, i + 1, l.toString()), null, volg - i + i)
    }
    fun wis(): Invoer {
        val i = gekozen?.takeIf { w[it] != ' ' } ?: volg.lastOrNull() ?: return this
        return Invoer(w.replaceRange(i, i + 1, " "), if (gekozen == null) null else i, volg - i)
    }
}

@Composable
fun Woordle(s: DagSpel) {
    val antwoord = s.puzzel["antwoord"]!!.jsonPrimitive.content
    val gokken = s.zetten.map { it.jsonPrimitive.content }
    val eerder = remember { gokken.size } // deze rijen niet nog eens omdraaien
    var v by remember { mutableStateOf(Invoer()) }
    val invoer = v.w
    val af = s.klaar || antwoord in gokken || gokken.size >= 6

    Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(6.dp), Alignment.CenterHorizontally) {
        for (r in 0 until 6) Row(Modifier.widthIn(max = 330.dp), Arrangement.spacedBy(6.dp)) {
            val gok = gokken.getOrNull(r)
            val kleuren = gok?.let { beoordeel(it, antwoord) }
            val bezig = !af && r == gokken.size
            for (c in 0 until 5) Vak(
                gok?.get(c) ?: if (bezig) invoer[c].takeIf { it != ' ' } else null, kleuren?.get(c),
                Modifier.weight(1f).then(if (bezig) Modifier.clip(RoundedCornerShape(10.dp)).clickable(onClickLabel = "Kies dit vakje") { v = v.copy(gekozen = if (v.gekozen == c) null else c) }.semantics { contentDescription = "Vakje ${c + 1}" } else Modifier),
                if (r >= eerder) c * 170 else -1, bezig && v.gekozen == c,
            )
        }
    }
    Tussen(16)
    if (af) {
        if (antwoord !in gokken) Text("Het woord was ${antwoord.uppercase()}.", fontWeight = FontWeight.Bold, fontSize = 18.sp)
        return
    }
    val bekend = HashMap<Char, Kleur>()
    gokken.forEach { g -> beoordeel(g, antwoord).forEachIndexed { i, k -> bekend.merge(g[i], k) { a, b -> if (a < b) a else b } } }
    fun enter() {
        when {
            ' ' in invoer -> s.zeg("Een woord heeft vijf letters")
            invoer in gokken -> s.zeg("Dat woord heb je al geprobeerd")
            !Woorden.bevat(invoer) && invoer != antwoord -> s.zeg("${invoer.uppercase()} staat niet in de woordenlijst")
            else -> { s.doe(JsonPrimitive(invoer)); v = Invoer() }
        }
    }
    Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(7.dp)) {
        listOf("qwertyuiop", "asdfghjkl", "<zxcvbnm>").forEach { rij ->
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(5.dp, Alignment.CenterHorizontally)) {
                rij.forEach { ch ->
                    val k = bekend[ch]
                    val speciaal = ch == '>' || ch == '<'
                    Box(
                        Modifier.weight(if (speciaal) 1.55f else 1f).height(52.dp).clip(RoundedCornerShape(9.dp))
                            // Wissen ziet er anders uit dan een letter: geen vlak, wel een rand.
                            .then(if (ch == '<') Modifier.border(1.5.dp, K.zacht, RoundedCornerShape(9.dp)) else Modifier.background(if (ch == '>') spelKleur("woordle") else k?.let { vakKleur(it) } ?: K.vak))
                            .clickable { when (ch) { '>' -> enter(); '<' -> v = v.wis(); else -> v = v.typ(ch) } }
                            .semantics { contentDescription = when (ch) { '>' -> "Raad"; '<' -> "Wis letter"; else -> ch.uppercase() } },
                        Alignment.Center,
                    ) {
                        when (ch) {
                            '>' -> Text("Raad", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            '<' -> Icon(Iconen.Wis, null, tint = K.zacht)
                            else -> Text(ch.uppercase(), color = if (k == null) K.inkt else Color.White, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun Vak(letter: Char?, kleur: Kleur?, modifier: Modifier, vertraging: Int, hier: Boolean) {
    var om by remember(kleur) { mutableStateOf(vertraging < 0) }
    LaunchedEffect(kleur) { if (kleur != null) om = true }
    val d by animateFloatAsState(if (kleur != null && om) 1f else 0f, tween(360, vertraging.coerceAtLeast(0)), label = "omdraaien")
    val toon = kleur != null && d > 0.5f
    Box(
        modifier.aspectRatio(1f).graphicsLayer { scaleY = if (d < 0.5f) 1 - 2 * d else 2 * d - 1 }.clip(RoundedCornerShape(10.dp)).background(if (toon) vakKleur(kleur!!) else K.kaart)
            .then(if (toon) Modifier else Modifier.randje(RoundedCornerShape(10.dp), if (hier) spelKleur("woordle") else if (letter != null) K.zacht else K.lijn, if (hier) 3.dp else 2.dp)),
        Alignment.Center,
    ) { if (letter != null) Kop(letter.uppercase(), maat = 30, kleur = if (toon) Color.White else K.inkt) }
}
