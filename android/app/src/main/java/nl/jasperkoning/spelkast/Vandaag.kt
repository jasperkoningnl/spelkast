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
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.clearAndSetSemantics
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
                Gezicht(Lid(t.ik.id, t.ik.naam, t.ik.kleur, avatar = t.ik.avatar), 42.dp)
            }
        }
        if (BuildConfig.UPDATES && t.app.code > BuildConfig.VERSION_CODE) {
            Tussen(14)
            Kaart(op = { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.SERVER + t.app.pad))) }) {
                Text("Nieuwe versie ${t.app.naam}", fontWeight = FontWeight.Bold)
                Klein("${t.app.nieuw}. Tik om te downloaden en open daarna het bestand.")
            }
        }
        KamerKaart(staat, t)
        if (staat.laadfout != null) { Tussen(12); Klein(staat.laadfout!!, kleur = spelKleur("scrabble")) }
        Tussen(18)

        val vast = t.dagspellen.take(t.favorieten.dag.size.takeIf { it > 0 } ?: t.dagspellen.size)
        val meer = t.dagspellen.drop(vast.size)
        vast.chunked(2).forEach { rij ->
            Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp), Arrangement.spacedBy(12.dp)) {
                rij.forEach { d -> Doos(staat, t, d, Modifier.weight(1f)) }
                if (rij.size == 1) Box(Modifier.weight(1f))
            }
            Plankje()
            Tussen(6)
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            Kop(if (meer.isEmpty()) "" else "Meer puzzels", Modifier.weight(1f), 21)
            Pilknop("Kies je favorieten") { staat.naar(Scherm.Favorieten) }
        }
        meer.chunked(2).forEach { rij ->
            Row(Modifier.fillMaxWidth().padding(top = 10.dp), Arrangement.spacedBy(10.dp)) {
                rij.forEach { d ->
                    val mijn = d.uitslagen.find { it.lid == t.ik.id }
                    Row(
                        Modifier.weight(1f).clip(RoundedCornerShape(14.dp)).background(K.kaart).randje().clickable(role = Role.Button) { staat.naar(Scherm.Dag(d.id)) }.padding(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        DoosTegel(d.id, Modifier.size(48.dp))
                        Column(Modifier.weight(1f).padding(start = 10.dp)) {
                            Text(d.naam, fontWeight = FontWeight.Bold, maxLines = 1)
                            Klein(if (mijn != null) "${mijn.punten} punten" else if (d.status == "bezig") "Ga verder" else if (d.gespeeld.isNotEmpty()) "${d.gespeeld.size} gespeeld" else "Speel")
                        }
                        if (mijn != null) Icon(Iconen.Vink, "klaar", Modifier.size(18.dp), K.goed)
                    }
                }
                if (rij.size == 1) Box(Modifier.weight(1f))
            }
        }
        Tussen(22)

        val beurt = t.partijen.filter { p -> !p.klaar && p.spelers.any { it.id == t.ik.id && it.aanZet } }
        if (beurt.isNotEmpty()) Kop("Jij bent aan de beurt", maat = 21)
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
                    mijn != null -> Row(
                        Modifier.clip(CircleShape).background(Color.White).padding(start = 6.dp, end = 10.dp, top = 4.dp, bottom = 4.dp).clearAndSetSemantics { contentDescription = "${mijn.punten + mijn.bonus} punten" },
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(Iconen.Vink, null, Modifier.size(14.dp), kleur)
                        Text(" ${mijn.punten + mijn.bonus}", color = Color(0xFF12282D), fontSize = 13.sp, lineHeight = 16.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                    }
                    d.status == "bezig" -> Pil("Ga verder", Color.White, Color(0xFF12282D))
                    else -> Pil("Speel", Color.White, Color(0xFF12282D))
                }
                // Hoogstens drie rondjes die elkaar deels bedekken, zodat ze altijd passen.
                val anderen = d.gespeeld.filter { it != t.ik.id }
                Row(horizontalArrangement = Arrangement.spacedBy((-4).dp)) {
                    anderen.take(if (anderen.size > 3) 2 else 3).forEach { id -> Gezicht(staat.lid(id), 24.dp, Modifier.randje(CircleShape, Color.White, 2.dp)) }
                    if (anderen.size > 3) Box(
                        Modifier.size(24.dp).clip(CircleShape).background(Color.White).clearAndSetSemantics { contentDescription = "en ${anderen.size - 2} anderen" }, Alignment.Center,
                    ) { Text("+${anderen.size - 2}", color = Color(0xFF12282D), fontSize = 11.sp, lineHeight = 13.sp, fontWeight = FontWeight.Bold) }
                }
            }
        }
    }
}
