package nl.jasperkoning.spelkast.spellen

import android.media.AudioAttributes
import android.media.MediaPlayer
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.long
import kotlinx.serialization.json.put
import nl.jasperkoning.spelkast.*
import kotlin.math.roundToInt

// Raad het geluid: vijf geluiden, vier keuzes, afspelen zo vaak je wilt.
@Serializable data class GeluidVraag(val opties: List<String>, val goed: Int, val titel: String, val maker: String = "", val licentie: String, val bron: String, val bestand: String)
@Serializable data class GeluidPuzzel(val id: String, val geluiden: List<GeluidVraag>)
private data class GeluidZet(val keuze: Int, val ms: Long)

private fun geluidPunten(z: GeluidZet, goed: Int): Int {
    if (z.keuze != goed) return 0
    val s = maxOf(0L, z.ms) / 1000.0
    return 15 + (5 * ((20 - s) / 16).coerceIn(0.0, 1.0)).roundToInt()
}

private fun geluidBron(g: GeluidVraag) =
    if (g.licentie == "Public Domain") "\"${g.titel}\", ${g.bron}, publiek domein." else "\"${g.titel}\" door ${g.maker.ifEmpty { "onbekend" }}, ${g.bron}, CC BY 3.0."

@Composable
private fun Afspeler(bestand: String, kleur: Color, maat: Dp = 112.dp, opStart: () -> Unit = {}) {
    var speelt by remember(bestand) { mutableStateOf(false) }
    val speler = remember(bestand) { arrayOfNulls<MediaPlayer>(1) }
    DisposableEffect(bestand) { onDispose { runCatching { speler[0]?.release() }; speler[0] = null } }
    val klein = maat < 80.dp
    val golf = rememberInfiniteTransition(label = "golf").animateFloat(0f, 1f, infiniteRepeatable(tween(1600), RepeatMode.Restart), label = "g")
    val speel = {
        val oud = speler[0]
        if (speelt && oud != null) {
            runCatching { oud.pause(); oud.seekTo(0) }; speelt = false
        } else {
            opStart()
            runCatching {
                val m = oud ?: MediaPlayer().also { mp ->
                    mp.setAudioAttributes(AudioAttributes.Builder().setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).setUsage(AudioAttributes.USAGE_GAME).build())
                    mp.setDataSource(Beelden.basis.trimEnd('/') + bestand)
                    mp.setOnCompletionListener { speelt = false }
                    speler[0] = mp
                }
                if (oud == null) {
                    m.setOnPreparedListener { it.start(); speelt = true }
                    m.prepareAsync()
                } else { m.seekTo(0); m.start(); speelt = true }
            }.onFailure { speelt = false }
        }
    }
    Box(Modifier.size(maat), contentAlignment = Alignment.Center) {
        if (speelt && !klein) Canvas(Modifier.fillMaxSize()) {
            listOf(golf.value, (golf.value + 0.5f) % 1f).forEach { t ->
                drawCircle(kleur.copy(alpha = 0.7f * (1 - t)), radius = size.minDimension / 2 * (1 + 0.6f * t), style = Stroke(3.dp.toPx()))
            }
        }
        Box(
            Modifier.size(maat).clip(CircleShape).background(kleur).clickable(role = Role.Button) { speel() }
                .semantics { contentDescription = if (speelt) "Stop geluid" else "Speel geluid af" }.testTag(if (klein) "geluidklein" else "geluidknop"),
            contentAlignment = Alignment.Center,
        ) {
            Canvas(Modifier.size(maat * 0.42f)) {
                val w = size.width
                if (speelt) drawRoundRect(Color.White, Offset(w * 0.2f, w * 0.2f), androidx.compose.ui.geometry.Size(w * 0.6f, w * 0.6f), androidx.compose.ui.geometry.CornerRadius(w * 0.08f))
                else drawPath(Path().apply { moveTo(w * 0.3f, w * 0.18f); lineTo(w * 0.3f, w * 0.82f); lineTo(w * 0.84f, w * 0.5f); close() }, Color.White)
            }
        }
    }
}

@Composable
fun Geluid(s: DagSpel) {
    val p = remember(s.puzzel) { s.puzzel.als<GeluidPuzzel>() }
    val zetten = s.zetten.map { val o = it.jsonObject; GeluidZet(o["keuze"]!!.jsonPrimitive.int, o["ms"]!!.jsonPrimitive.long) }
    val kleur = spelKleur("geluid")
    var toon by remember { mutableStateOf(false) }
    val af = s.klaar || zetten.size >= p.geluiden.size
    if (af && !toon) {
        p.geluiden.forEachIndexed { i, g ->
            val z = zetten.getOrNull(i)
            Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                Afspeler(g.bestand, kleur, 44.dp)
                Column(Modifier.weight(1f)) {
                    Text(g.opties[g.goed], fontWeight = FontWeight.Bold)
                    if (z != null && z.keuze != g.goed) Klein("Jij: ${g.opties[z.keuze]}")
                    Text(geluidBron(g), color = K.zacht, fontSize = 11.sp, lineHeight = 14.sp)
                }
                Text("${if (z != null) geluidPunten(z, g.goed) else 0}", fontWeight = FontWeight.Bold)
            }
        }
        return
    }
    val nr = if (toon) zetten.size - 1 else minOf(zetten.size, p.geluiden.size - 1)
    val g = p.geluiden[nr]
    var gehoord by remember(nr) { mutableStateOf(false) }
    var begin by remember(nr) { mutableLongStateOf(0L) }
    val z = if (toon) zetten[nr] else null
    Pil("Geluid ${nr + 1} van ${p.geluiden.size}", kleur, Color.White)
    Column(Modifier.fillMaxWidth().padding(top = 18.dp, bottom = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Afspeler(g.bestand, kleur) { if (!gehoord) { begin = System.currentTimeMillis(); gehoord = true } }
        Tussen(10)
        Klein(if (gehoord) "Speel zo vaak af als je wilt." else "Tik om het geluid te horen.")
    }
    Tussen(12)
    g.opties.chunked(2).forEachIndexed { r, paar ->
        Row(Modifier.fillMaxWidth().padding(bottom = 10.dp), Arrangement.spacedBy(10.dp)) {
            paar.forEachIndexed { c, o ->
                val k = r * 2 + c
                val stand = when { z == null -> 0; k == g.goed -> 1; k == z.keuze -> 2; else -> 0 }
                val aan = gehoord && z == null
                val achter = when (stand) { 1 -> Color(0xFF23875A); 2 -> Color(0xFFC93A33); else -> K.kaart }
                Box(
                    Modifier.weight(1f).heightIn(min = 64.dp).clip(RoundedCornerShape(14.dp)).background(achter)
                        .then(if (stand == 0) Modifier.border(1.dp, K.lijn, RoundedCornerShape(14.dp)) else Modifier)
                        .clickable(enabled = aan, role = Role.Button) { toon = true; s.wacht(true); s.doe(buildJsonObject { put("keuze", k); put("ms", System.currentTimeMillis() - begin) }) }
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(o, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, color = if (stand != 0) Color.White else if (aan || z != null) K.inkt else K.zacht)
                }
            }
        }
    }
    if (z != null) {
        Text(if (z.keuze == g.goed) "Goed, ${geluidPunten(z, g.goed)} punten." else "Helaas, het was ${g.opties[g.goed].lowercase()}.", fontWeight = FontWeight.Bold)
        Text(geluidBron(g), Modifier.padding(top = 6.dp), color = K.zacht, fontSize = 12.sp)
        Tussen(12)
        Knop(if (zetten.size >= p.geluiden.size) "Bekijk je resultaat" else "Volgend geluid", { toon = false; s.wacht(false) }, Modifier.fillMaxWidth(), kleur = kleur)
    }
}
