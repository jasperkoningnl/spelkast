package nl.jasperkoning.spelkast

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

@Composable
fun VandaagScherm(staat: Staat, t: Thuis) {
    val context = LocalContext.current
    val vraagMelding = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { }
    LaunchedEffect(Unit) {
        if (Build.VERSION.SDK_INT >= 33 && !staat.opslag.meldingGevraagd && !Kijker.magMelden(context)) {
            staat.opslag.meldingGevraagd = true
            vraagMelding.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }
    Schuif(boven = true) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Klein(LocalDate.parse(t.dag).format(DateTimeFormatter.ofPattern("EEEE d MMMM", Locale.forLanguageTag("nl"))).replaceFirstChar { it.uppercase() })
                Kop("Hoi ${t.ik.naam}", maat = 30)
            }
            if (t.reeks > 0) Row(
                Modifier.clip(CircleShape).background(spelKleur("top5").copy(alpha = 0.16f)).padding(start = 9.dp, end = 13.dp, top = 6.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Iconen.Vlam, "Dagen op rij", Modifier.size(20.dp), spelKleur("top5"))
                Text(" ${t.reeks}", fontWeight = FontWeight.ExtraBold, fontSize = 17.sp)
            }
            Box(Modifier.padding(start = 10.dp).size(48.dp).clip(CircleShape).clickable(role = Role.Button, onClickLabel = "Profiel") { staat.naar(Scherm.Profiel) }, Alignment.Center) {
                Gezicht(Lid(t.ik.id, t.ik.naam, t.ik.kleur), 42.dp)
            }
        }
        if (t.app.code > BuildConfig.VERSION_CODE) {
            Tussen(14)
            Kaart(op = { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.SERVER + t.app.pad))) }) {
                Text("Nieuwe versie ${t.app.naam}", fontWeight = FontWeight.Bold)
                Klein("${t.app.nieuw}. Tik om te downloaden en open daarna het bestand.")
            }
        }
        if (staat.laadfout != null) { Tussen(12); Klein(staat.laadfout!!, kleur = spelKleur("scrabble")) }
        Tussen(18)

        t.dagspellen.chunked(2).forEach { rij ->
            Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp), Arrangement.spacedBy(12.dp)) {
                rij.forEach { d -> Doos(staat, t, d, Modifier.weight(1f)) }
                if (rij.size == 1) Box(Modifier.weight(1f))
            }
            // de plank waar de dozen op staan
            Box(Modifier.fillMaxWidth().height(9.dp).clip(RoundedCornerShape(3.dp)).background(if (K.donker) Color(0xFF2B4247) else K.petrol))
            Tussen(18)
        }

        val open = t.partijen.filter { !it.klaar }
        val beurt = open.filter { p -> p.spelers.any { it.id == t.ik.id && it.aanZet } }
        Row(verticalAlignment = Alignment.CenterVertically) {
            Kop(if (beurt.isEmpty()) "Tegen elkaar" else "Jij bent aan de beurt", Modifier.weight(1f), 21)
            IcoonKnop(Iconen.Plus, "Nieuwe partij", { staat.naar(Scherm.NieuwePartij(null)) })
        }
        if (beurt.isEmpty()) Klein(if (open.isEmpty()) "Er loopt nog geen partij. Daag iemand uit voor Scrabble of een quiz." else "Je wacht op ${if (open.size == 1) "één partij" else "${open.size} partijen"}.")
        beurt.forEach { Tussen(8); PartijRegel(staat, t, it) }
        Tussen(10)
    }
}

@Composable
private fun Doos(staat: Staat, t: Thuis, d: DagInfo, modifier: Modifier) {
    val kleur = spelKleur(d.id)
    Box(
        modifier.aspectRatio(0.86f).clip(RoundedCornerShape(topStart = 14.dp, topEnd = 14.dp)).background(kleur).clickable(role = Role.Button) { staat.naar(Scherm.Dag(d.id)) },
    ) {
        Canvas(Modifier.fillMaxSize()) { doosPatroon(d.id) }
        Column(Modifier.align(Alignment.BottomStart).fillMaxWidth().background(kleur).padding(start = 13.dp, end = 13.dp, bottom = 11.dp, top = 6.dp)) {
            Kop(d.naam, maat = 23, kleur = Color.White)
            Row(Modifier.fillMaxWidth().padding(top = 5.dp).height(26.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                val mijn = d.uitslagen.find { it.lid == t.ik.id }
                when {
                    mijn != null -> Text("${mijn.punten + mijn.bonus} punten", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    d.status == "bezig" -> Pil("Ga verder", Color.White, Color(0xFF12282D))
                    else -> Pil("Speel", Color.White, Color(0xFF12282D))
                }
                Row { d.gespeeld.filter { it != t.ik.id }.take(3).forEach { id -> Gezicht(staat.lid(id), 26.dp, Modifier.randje(CircleShape, Color.White, 2.dp)) } }
            }
        }
    }
}
