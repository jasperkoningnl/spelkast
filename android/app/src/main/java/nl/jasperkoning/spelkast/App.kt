package nl.jasperkoning.spelkast

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.LifecycleResumeEffect
import kotlinx.coroutines.delay
import nl.jasperkoning.spelkast.spellen.DagScherm
import nl.jasperkoning.spelkast.spellen.PartijScherm

@Composable
fun App(staat: Staat) {
    val context = LocalContext.current
    remember { Tekeningen.laad(context) }
    LaunchedEffect(Unit) { Woorden.laad(context) }
    Box(Modifier.fillMaxSize().background(K.papier)) {
        if (!staat.ingelogd) Inloggen(staat)
        else {
            LifecycleResumeEffect(staat.scherm) {
                staat.doe { staat.ververs() }
                onPauseOrDispose { }
            }
            BackHandler(staat.pad.size > 1) { staat.terug() }
            val thuis = staat.thuis
            if (thuis == null) Laden(staat.laadfout) { staat.doe { staat.ververs() } }
            else Column(Modifier.fillMaxSize()) {
                // Nieuwe spelers eerst de kennismaking, behalve als ze met een uitnodiging binnenkwamen.
                val welkom = !thuis.welkom && !staat.uitnodigingOpen && staat.scherm == Scherm.Vandaag
                Box(Modifier.weight(1f)) {
                    if (welkom) WelkomScherm(staat, thuis) else
                    when (val s = staat.scherm) {
                        Scherm.Vandaag -> VandaagScherm(staat, thuis)
                        Scherm.Samen -> SamenScherm(staat, thuis)
                        Scherm.Stand -> StandScherm(staat, thuis)
                        Scherm.Ideeen -> IdeeenScherm(staat, thuis)
                        Scherm.Profiel -> ProfielScherm(staat, thuis)
                        is Scherm.Favorieten -> FavorietenScherm(staat, thuis, s.soort)
                        Scherm.Over -> OverScherm(staat)
                        is Scherm.Kast -> key(s) { KastScherm(staat, thuis, s.id, s.kamer) }
                        Scherm.Kamers -> KamersScherm(staat, thuis)
                        is Scherm.Kamer -> key(s) { KamerScherm(staat, thuis, s.id) }
                        is Scherm.Meedoen -> key(s) { MeedoenScherm(staat, s.code) }
                        is Scherm.Dag -> key(s) { DagScherm(staat, thuis, s.spel) }
                        is Scherm.Partij -> key(s) { PartijScherm(staat, thuis, s.id, s.spel) }
                        is Scherm.NieuwePartij -> NieuwePartijScherm(staat, thuis, s.spel)
                    }
                }
                if (!welkom && staat.scherm in TABS.map { it.first }) Balk(staat, thuis)
            }
            if (thuis != null) {
                val open = (staat.scherm as? Scherm.Partij)?.id
                if (nieuweUitslagen(thuis, open).isNotEmpty()) UitslagMelding(staat, thuis, open) else BekerMelding(staat, thuis)
            }
        }
        Toost(staat.melding, Modifier.align(Alignment.BottomCenter)) { staat.melding = null }
    }
}

@Composable
fun Toost(tekst: String?, modifier: Modifier = Modifier, weg: () -> Unit) {
    var laatste by remember { mutableStateOf("") }
    if (tekst != null) laatste = tekst
    LaunchedEffect(tekst) { if (tekst != null) { delay(1800L + tekst.length * 35); weg() } }
    AnimatedVisibility(tekst != null, modifier, enter = fadeIn() + slideInVertically { it / 2 }, exit = fadeOut() + slideOutVertically { it / 2 }) {
        Text(
            laatste,
            Modifier.navigationBarsPadding().imePadding().padding(start = 20.dp, end = 20.dp, bottom = 90.dp).clip(RoundedCornerShape(14.dp)).background(K.inkt)
                .padding(horizontal = 18.dp, vertical = 13.dp).semantics { liveRegion = LiveRegionMode.Polite },
            color = K.papier, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center,
        )
    }
}

@Composable
fun Laden(fout: String?, opnieuw: () -> Unit) = Column(Modifier.fillMaxSize().padding(32.dp), Arrangement.Center, Alignment.CenterHorizontally) {
    if (fout == null) CircularProgressIndicator(color = K.petrol)
    else {
        Text(fout, textAlign = TextAlign.Center)
        Tussen(16)
        Knop("Opnieuw proberen", opnieuw)
    }
}

private val TABS: List<Triple<Scherm, String, ImageVector>> = listOf(
    Triple(Scherm.Vandaag, "Vandaag", Iconen.Kast),
    Triple(Scherm.Samen, "Samen", Iconen.Samen),
    Triple(Scherm.Stand, "Stand", Iconen.Stand),
    Triple(Scherm.Ideeen, "Ideeën", Iconen.Idee),
)

@Composable
private fun Balk(staat: Staat, thuis: Thuis) {
    val beurten = thuis.partijen.count { p -> !p.klaar && p.spelers.any { it.id == thuis.ik.id && it.aanZet } }
    Row(Modifier.fillMaxWidth().background(K.kaart).navigationBarsPadding().padding(horizontal = 6.dp, vertical = 6.dp)) {
        TABS.forEach { (s, naam, icoon) ->
            val hier = staat.scherm == s
            val kleur = if (hier) (if (K.donker) K.inkt else K.petrol) else K.zacht
            Column(
                Modifier.weight(1f).clip(RoundedCornerShape(14.dp)).clickable(role = Role.Tab) { staat.tab(s) }.semantics { selected = hier }.padding(vertical = 6.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Box {
                    Icon(icoon, null, Modifier.size(25.dp), kleur)
                    if (s == Scherm.Samen && beurten > 0) Text(
                        "$beurten", Modifier.align(Alignment.TopEnd).padding(start = 22.dp).clip(RoundedCornerShape(9.dp)).background(spelKleur("scrabble")).padding(horizontal = 5.dp),
                        color = androidx.compose.ui.graphics.Color.White, fontSize = 11.sp, lineHeight = 16.sp, fontWeight = FontWeight.Bold,
                    )
                }
                Text(naam, color = kleur, fontSize = 12.sp, lineHeight = 16.sp, fontWeight = if (hier) FontWeight.Bold else FontWeight.Medium)
            }
        }
    }
}

/** Basis voor schermen met een terugknop en een titel. */
@Composable
fun Blad(staat: Staat, titel: String, rechts: @Composable RowScope.() -> Unit = {}, terug: (() -> Unit)? = null, inhoud: @Composable ColumnScope.() -> Unit) = Column(Modifier.fillMaxSize().statusBarsPadding()) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
        IcoonKnop(Iconen.Terug, "Terug", terug ?: { staat.terug() })
        Kop(titel, Modifier.weight(1f), 21)
        rechts()
    }
    inhoud()
}

/** Schuifbare inhoud, op brede schermen niet te breed. */
@Composable
fun Schuif(modifier: Modifier = Modifier, boven: Boolean = false, naarBoven: Any? = null, inhoud: @Composable ColumnScope.() -> Unit) = Box(modifier.fillMaxSize(), Alignment.TopCenter) {
    val schuif = rememberScrollState()
    LaunchedEffect(naarBoven) { schuif.scrollTo(0) }
    Column(
        Modifier.then(if (boven) Modifier.statusBarsPadding() else Modifier).widthIn(max = 560.dp).fillMaxSize().verticalScroll(schuif).imePadding().padding(horizontal = 18.dp, vertical = 14.dp),
        content = inhoud,
    )
}
