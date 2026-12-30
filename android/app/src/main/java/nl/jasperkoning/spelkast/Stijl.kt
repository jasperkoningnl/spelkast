package nl.jasperkoning.spelkast

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@OptIn(androidx.compose.ui.text.ExperimentalTextApi::class)
private fun familie(bron: Int) = FontFamily(
    listOf(400, 500, 600, 700, 800).map { Font(bron, FontWeight(it), variationSettings = FontVariation.Settings(FontVariation.weight(it))) },
)
val KopLetter = familie(R.font.kop)
val TekstLetter = familie(R.font.tekst)

data class Kleuren(
    val papier: Color, val kaart: Color, val inkt: Color, val zacht: Color, val lijn: Color, val vak: Color,
    val petrol: Color, val opPetrol: Color, val goed: Color, val plek: Color, val fout: Color, val donker: Boolean,
)
private val Licht = Kleuren(
    Color(0xFFF1F5F4), Color.White, Color(0xFF12282D), Color(0xFF56696D), Color(0xFFD9E2E0), Color(0xFFE5ECEA),
    Color(0xFF0E4A52), Color.White, Color(0xFF23875A), Color(0xFFD19A0A), Color(0xFF74858A), false,
)
private val Donker = Kleuren(
    Color(0xFF0B181B), Color(0xFF142529), Color(0xFFE9F1F0), Color(0xFF9BAEB1), Color(0xFF27393D), Color(0xFF1E3237),
    Color(0xFF1C6A75), Color.White, Color(0xFF2A9565), Color(0xFFC08F12), Color(0xFF3C4E53), true,
)
val LokaleKleuren = staticCompositionLocalOf { Licht }
val K: Kleuren @Composable get() = LokaleKleuren.current

/** Elk spel heeft een eigen kleur, overal in de app. */
fun spelKleur(id: String) = when (id) {
    "woordle" -> Color(0xFF23875A)
    "verbanden" -> Color(0xFF7446BA)
    "strengen" -> Color(0xFF2472BE)
    "top5" -> Color(0xFFD9701A)
    "scrabble" -> Color(0xFFC93A33)
    "quiz" -> Color(0xFFB9357F)
    "prikker" -> Color(0xFF0B757C)
    "kroontjes" -> Color(0xFF86630A)
    "krabbel" -> Color(0xFF4C55B5)
    "zeeslag" -> Color(0xFF27496D)
    "sudoku" -> Color(0xFF5A6B1F)
    "dader" -> Color(0xFF64294F)
    "schaken" -> Color(0xFF4D3D34)
    "dammen" -> Color(0xFF9A4A30)
    "lijntje" -> Color(0xFF0B8A6F)
    "negenbord" -> Color(0xFFB83B5E)
    "kamertje" -> Color(0xFF3F6F3A)
    "letterbak" -> Color(0xFF2F7F9F)
    "vlaggenroof" -> Color(0xFF8C3B2E)
    "verschillen" -> Color(0xFFA0522D)
    "jaartal" -> Color(0xFF86630A)
    "geluid" -> Color(0xFF7446BA)
    else -> Color(0xFF56696D)
}

val LidKleuren = listOf(
    0xFF0E7C86, 0xFFC93A33, 0xFF7446BA, 0xFFD9701A, 0xFF2472BE, 0xFF23875A, 0xFFB9357F, 0xFF8A6414, 0xFF4A5A9E, 0xFF5B7F1E, 0xFF9C4A2F, 0xFF3F5F66,
).map { Color(it) }

private val Letters = Typography().run {
    copy(
        bodyLarge = bodyLarge.copy(fontFamily = TekstLetter), bodyMedium = bodyMedium.copy(fontFamily = TekstLetter), bodySmall = bodySmall.copy(fontFamily = TekstLetter),
        labelLarge = labelLarge.copy(fontFamily = TekstLetter), headlineSmall = headlineSmall.copy(fontFamily = KopLetter),
    )
}

@Composable
fun SpelkastThema(donker: Boolean = isSystemInDarkTheme(), inhoud: @Composable () -> Unit) {
    val k = if (donker) Donker else Licht
    val schema = (if (donker) darkColorScheme() else lightColorScheme()).copy(
        primary = k.petrol, onPrimary = k.opPetrol, background = k.papier, onBackground = k.inkt, surface = k.kaart, onSurface = k.inkt,
        surfaceContainerHigh = k.kaart, surfaceContainerLow = k.kaart, surfaceContainer = k.kaart, onSurfaceVariant = k.zacht, outline = k.zacht,
    )
    CompositionLocalProvider(LokaleKleuren provides k) {
        MaterialTheme(colorScheme = schema, typography = Letters) {
            CompositionLocalProvider(
                LocalTextStyle provides TextStyle(fontFamily = TekstLetter, fontSize = 16.sp, lineHeight = 22.sp),
                LocalContentColor provides k.inkt,
                content = inhoud,
            )
        }
    }
}

@Composable
fun Kop(tekst: String, modifier: Modifier = Modifier, maat: Int = 28, kleur: Color = LocalContentColor.current, uitlijnen: TextAlign? = null) =
    Text(tekst, modifier, color = kleur, textAlign = uitlijnen, style = TextStyle(fontFamily = KopLetter, fontWeight = FontWeight.ExtraBold, fontSize = maat.sp, lineHeight = (maat * 1.12f).sp, letterSpacing = (-0.015 * maat).sp))

@Composable
fun Klein(tekst: String, modifier: Modifier = Modifier, kleur: Color = K.zacht, uitlijnen: TextAlign? = null) =
    Text(tekst, modifier, color = kleur, textAlign = uitlijnen, style = LocalTextStyle.current.copy(fontSize = 14.sp, lineHeight = 19.sp))

@Composable
fun Kaart(modifier: Modifier = Modifier, op: (() -> Unit)? = null, vulling: Dp = 16.dp, kleur: Color = K.kaart, inhoud: @Composable ColumnScope.() -> Unit) {
    val vorm = RoundedCornerShape(18.dp)
    Surface(modifier.fillMaxWidth(), vorm, kleur, border = if (kleur == K.kaart) BorderStroke(1.dp, K.lijn) else null, contentColor = K.inkt) {
        Column((if (op != null) Modifier.clickable(onClick = op) else Modifier).padding(vulling), content = inhoud)
    }
}

@Composable
fun Knop(tekst: String, op: () -> Unit, modifier: Modifier = Modifier, aan: Boolean = true, vol: Boolean = true, kleur: Color = K.petrol, icoon: ImageVector? = null) {
    val achter by animateColorAsState(if (!vol) Color.Transparent else if (aan) kleur else K.vak, label = "knop")
    val voor = if (!aan) K.zacht else if (vol) Color.White else K.inkt
    Row(
        modifier.clip(RoundedCornerShape(14.dp)).background(achter)
            .then(if (vol) Modifier else Modifier.background(K.kaart).randje())
            .clickable(enabled = aan, role = Role.Button, onClick = op)
            .defaultMinSize(minHeight = 50.dp).padding(PaddingValues(horizontal = 18.dp, vertical = 12.dp)),
        Arrangement.Center, Alignment.CenterVertically,
    ) {
        if (icoon != null) {
            Icon(icoon, null, Modifier.size(20.dp), voor)
            if (tekst.isNotEmpty()) Spacer(Modifier.width(8.dp))
        }
        if (tekst.isNotEmpty()) Text(tekst, color = voor, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
    }
}

@Composable
fun Modifier.randje(vorm: androidx.compose.ui.graphics.Shape = RoundedCornerShape(14.dp), kleur: Color = K.lijn, dikte: Dp = 1.dp): Modifier =
    this.border(dikte, kleur, vorm)

@Composable
fun IcoonKnop(icoon: ImageVector, naam: String, op: () -> Unit, modifier: Modifier = Modifier, aan: Boolean = true, kleur: Color = K.inkt) = Box(
    modifier.size(48.dp).clip(CircleShape).clickable(enabled = aan, role = Role.Button, onClick = op).semantics { contentDescription = naam },
    Alignment.Center,
) { Icon(icoon, null, Modifier.size(24.dp), if (aan) kleur else K.zacht.copy(alpha = 0.45f)) }

@Composable
fun Gezicht(lid: Lid, maat: Dp = 36.dp, modifier: Modifier = Modifier) = Box(
    modifier.size(maat).clip(CircleShape).background(LidKleuren[lid.kleur.mod(LidKleuren.size)]).semantics { contentDescription = lid.naam }, Alignment.Center,
) {
    val vormen = Avatars.lijst(LocalContext.current).find { it.id == lid.avatar }?.vormen
    if (vormen == null) Text(if (lid.naam.isEmpty()) "?" else lid.naam.substring(0, lid.naam.offsetByCodePoints(0, 1)).uppercase(), color = Color.White, style = TextStyle(fontFamily = KopLetter, fontWeight = FontWeight.Bold, fontSize = (maat.value * 0.46f).sp))
    else Canvas(Modifier.size(maat * 0.8f)) {
        withTransform({ scale(size.width / 24, size.width / 24, Offset.Zero) }) {
            vormen.forEach { v -> if (v.l == null) drawPath(v.pad, v.kleur) else drawPath(v.pad, v.kleur, style = Stroke(v.l, cap = StrokeCap.Round, join = StrokeJoin.Round)) }
        }
    }
}

@Composable
fun Pil(tekst: String, achter: Color, voor: Color, modifier: Modifier = Modifier) =
    Text(tekst, modifier.clip(CircleShape).background(achter).padding(horizontal = 10.dp, vertical = 4.dp), color = voor, fontSize = 13.sp, lineHeight = 16.sp, fontWeight = FontWeight.Bold)

@Composable
fun Tussen(h: Int) = Spacer(Modifier.height(h.dp))

/** De voorkant van een speldoos: een eenvoudig patroon dat bij het spel past. */
fun DrawScope.doosPatroon(id: String, licht: Color = Color.White) {
    val w = size.width
    val h = size.height
    fun a(x: Float) = licht.copy(alpha = x)
    when (id) {
        "woordle" -> {
            val s = w / 5.6f
            val g = s * 0.14f
            val vol = listOf(0.9f, 0.18f, 0.45f, 0.18f, 0.18f, 0.9f, 0.18f, 0.18f, 0.9f, 0.45f, 0.9f, 0.9f, 0.9f, 0.9f, 0.9f)
            for (i in vol.indices) drawRoundRect(a(vol[i]), Offset(w - (5 - i % 5) * (s + g) - g, g * 2 + (i / 5) * (s + g)), Size(s, s), CornerRadius(s * 0.16f))
        }
        "verbanden" -> {
            val s = w / 4.6f
            fun p(x: Int, y: Int) = Offset(w * 0.17f + x * s, s * 0.55f + y * s * 0.72f)
            val lijnen = listOf(listOf(p(0, 0), p(1, 1), p(2, 0), p(3, 1)), listOf(p(0, 2), p(1, 0), p(2, 2), p(3, 2)))
            lijnen.forEachIndexed { i, l -> l.zipWithNext { u, v -> drawLine(a(if (i == 0) 0.9f else 0.42f), u, v, w * 0.035f, StrokeCap.Round) } }
            for (y in 0..2) for (x in 0..3) drawCircle(a(if (lijnen[0].contains(p(x, y))) 1f else if (lijnen[1].contains(p(x, y))) 0.62f else 0.22f), w * 0.052f, p(x, y))
        }
        "strengen" -> {
            val s = w / 6f
            fun p(x: Int, y: Int) = Offset(s * 0.5f + x * s, s * 0.6f + y * s * 0.86f)
            for (y in 0..3) for (x in 0..5) drawCircle(a(0.26f), w * 0.022f, p(x, y))
            val weg = listOf(p(0, 2), p(1, 1), p(2, 1), p(2, 2), p(3, 3), p(4, 2), p(3, 1), p(4, 0), p(5, 1))
            drawPath(Path().apply { moveTo(weg[0].x, weg[0].y); weg.drop(1).forEach { lineTo(it.x, it.y) } }, a(0.92f), style = Stroke(w * 0.085f, cap = StrokeCap.Round, join = StrokeJoin.Round))
        }
        "top5" -> for (i in 0..4) {
            val b = w * (0.86f - i * 0.145f)
            drawRoundRect(a(0.95f - i * 0.17f), Offset(w - b, h * 0.05f + i * h * 0.105f), Size(b + 30f, h * 0.075f), CornerRadius(h * 0.0375f))
        }
        "scrabble" -> listOf(Triple(0.16f, 0.24f, -11f), Triple(0.46f, 0.12f, 5f), Triple(0.72f, 0.3f, 16f)).forEachIndexed { i, (x, y, r) ->
            val s = w * 0.27f
            val o = Offset(w * x, h * y)
            rotate(r, o + Offset(s / 2, s / 2)) {
                drawRoundRect(Color.Black.copy(alpha = 0.16f), o + Offset(s * 0.05f, s * 0.08f), Size(s, s), CornerRadius(s * 0.14f))
                drawRoundRect(Color(0xFFFBEFD5), o, Size(s, s), CornerRadius(s * 0.14f))
                val inkt = Color(0xFF3A2A12)
                val m = o + Offset(s * 0.5f, s * 0.5f)
                val st = Stroke(s * 0.1f, cap = StrokeCap.Round, join = StrokeJoin.Round)
                fun pad(vararg q: Float) = Path().apply { for (k in q.indices step 2) if (k == 0) moveTo(m.x + q[0] * s, m.y + q[1] * s) else lineTo(m.x + q[k] * s, m.y + q[k + 1] * s) }
                when (i) {
                    0 -> { drawPath(pad(-0.17f, 0.22f, 0f, -0.23f, 0.17f, 0.22f), inkt, style = st); drawPath(pad(-0.1f, 0.07f, 0.1f, 0.07f), inkt, style = st) }
                    1 -> { drawPath(pad(-0.14f, -0.23f, -0.14f, 0.22f), inkt, style = st); drawPath(pad(0.15f, -0.23f, -0.12f, 0.02f, 0.16f, 0.22f), inkt, style = st) }
                    else -> { drawPath(pad(-0.17f, -0.2f, 0.17f, -0.2f), inkt, style = st); drawPath(pad(0f, -0.2f, 0f, 0.23f), inkt, style = st) }
                }
            }
        }
        "quiz" -> {
            val m = Offset(w * 0.68f, h * 0.36f)
            for (i in 0..2) drawCircle(a(0.13f + i * 0.05f), w * (0.52f - i * 0.13f), m)
            val s = w * 0.2f
            drawPath(
                Path().apply { moveTo(m.x - s * 0.55f, m.y - s * 0.45f); cubicTo(m.x - s * 0.5f, m.y - s * 1.35f, m.x + s * 0.8f, m.y - s * 1.25f, m.x + s * 0.6f, m.y - s * 0.35f); cubicTo(m.x + s * 0.5f, m.y + s * 0.05f, m.x, m.y, m.x, m.y + s * 0.5f) },
                a(1f), style = Stroke(s * 0.36f, cap = StrokeCap.Round),
            )
            drawCircle(a(1f), s * 0.22f, m + Offset(0f, s * 1.1f))
        }
        // De nieuwere patronen zijn getekend op een vlak van 100 breed, net als in web/ui.tsx.
        "prikker", "kroontjes", "krabbel", "zeeslag", "sudoku", "dader", "schaken", "dammen", "lijntje", "negenbord", "kamertje", "letterbak", "vlaggenroof", "verschillen", "jaartal", "geluid" -> withTransform({ scale(w / 100, w / 100, Offset.Zero) }) {
            val y = h / w * 100
            fun pad(d: String) = PathParser().parsePathString(d).toPath()
            fun lijn(x: Float, d: Float) = a(x) to Stroke(d, cap = StrokeCap.Round, join = StrokeJoin.Round)
            fun trek(d: String, l: Pair<Color, Stroke>) = drawPath(pad(d), l.first, style = l.second)
            when (id) {
                "prikker" -> {
                    val q = y * 0.36f
                    listOf(1f, 0.72f, 0.44f).forEach { f ->
                        drawPath(pad("M${62 - 46 * f} ${q + 4 * f}C${62 - 50 * f} ${q - 24 * f} ${62 - 14 * f} ${q - 34 * f} ${62 + 8 * f} ${q - 26 * f}S${62 + 52 * f} ${q - 20 * f} ${62 + 44 * f} ${q + 6 * f}S${62 + 10 * f} ${q + 20 * f} ${62 - 12 * f} ${q + 27 * f}S${62 - 43 * f} ${q + 24 * f} ${62 - 46 * f} ${q + 4 * f}Z"), a(0.16f))
                    }
                    val weg = listOf(Offset(14f, q + 20), Offset(30f, q + 10), Offset(44f, q + 14), Offset(62f, q + 2))
                    weg.zipWithNext { u, v -> val n = ((v - u).getDistance() / 5).toInt(); for (i in 0 until n) drawCircle(a(0.75f), 1.2f, u + (v - u) * (i / n.toFloat())) }
                    withTransform({ translate(62f, q + 2) }) {
                        drawPath(pad("M0 0C-3 -9 -12.5 -13 -12.5 -24A12.5 12.5 0 0 1 12.5 -24C12.5 -13 3 -9 0 0Z"), licht)
                        drawCircle(spelKleur("prikker"), 4.8f, Offset(0f, -24f))
                    }
                }
                "kroontjes" -> {
                    listOf(14, 14, 32, 32, 20, 14, 32, 32, 20, 20, 8, 8, 32, 20, 26, 8, 8, 26, 26, 26).forEachIndexed { i, x -> drawRoundRect(a(x / 100f), Offset(i % 5 * 20 + 0.8f, i / 5 * 20 + 0.8f), Size(18.4f, 18.4f), CornerRadius(2.4f)) }
                    listOf(1 to 0, 3 to 1, 0 to 2).forEach { (x, r) -> withTransform({ translate(x * 20f + 2, r * 20f + 2); scale(16f / 24, 16f / 24, Offset.Zero) }) { val k = pad(nl.jasperkoning.spelkast.spellen.KROON); drawPath(k, licht); drawPath(k, licht, style = Stroke(1.6f, join = StrokeJoin.Round)) } }
                }
                "krabbel" -> {
                    val q = y * 0.34f
                    trek("M6 ${q + 8}C14 ${q - 26} 26 ${q - 20} 22 ${q}S30 ${q + 22} 38 ${q - 4}S50 ${q - 24} 50 ${q - 2}S58 ${q + 20} 67 ${q + 2}", lijn(0.92f, 5f))
                    trek("M10 ${q + 25}C30 ${q + 19} 52 ${q + 30} 78 ${q + 22}", lijn(0.35f, 4f))
                    withTransform({ translate(67f, q + 2); rotate(38f, Offset.Zero) }) {
                        drawPath(pad("M0 0L-5.5 -11V-40H5.5V-11Z"), licht); drawPath(pad("M0 0L-2.4 -4.8H2.4Z"), Color(0xFF17252A)); drawPath(pad("M-5.5 -34H5.5V-40A5.5 4 0 0 0 -5.5 -40Z"), Color(0xFFF7CF2E))
                    }
                }
                "sudoku" -> {
                    val s = 100f / 6
                    for (r in 0..4) for (x in 0..5) drawRoundRect(a(if ((x / 3 + r / 3) % 2 == 1) 0.14f else 0.26f), Offset(x * s + 0.8f + (if (x > 2) 0.8f else 0f), r * s + 0.8f + (if (r > 2) 0.8f else 0f)), Size(s - 1.8f, s - 1.8f), CornerRadius(1.6f))
                    // De cijfers als lijnen, want hier is geen lettertype bij de hand.
                    val cijfer = mapOf(7 to "M-3 -4.4H3L-1 4.4", 2 to "M-2.8 -2.2C-2.6 -5.2 2.9 -5.2 2.8 -1.8C2.7 0.4 -2.8 2 -3 4.4H3", 4 to "M1.6 4.4V-4.4L-3 2H3.2", 9 to "M2.8 -1.6A2.8 2.8 0 1 1 -2.8 -1.6A2.8 2.8 0 1 1 2.8 -1.6C2.8 1.6 1.4 3.6 -1.6 4.4", 5 to "M2.6 -4.4H-2.2L-2.6 -0.6C-0.6 -1.8 3 -1.2 3 1.6C3 4.8 -1.6 5.2 -3 3.4", 1 to "M-1.8 -2.8L0.6 -4.4V4.4", 8 to "M0 -0.4A2 2 0 1 1 0.01 -0.4A2.5 2.4 0 1 1 0 -0.4Z", 6 to "M-2.8 1.6A2.8 2.8 0 1 1 2.8 1.6A2.8 2.8 0 1 1 -2.8 1.6C-2.8 -1.6 -1.4 -3.6 1.6 -4.4")
                    listOf(Triple(1, 0, 7), Triple(4, 0, 2), Triple(0, 1, 4), Triple(3, 1, 9), Triple(2, 2, 5), Triple(5, 2, 1), Triple(1, 3, 8), Triple(4, 3, 6)).forEach { (x, r, c) -> withTransform({ translate((x + 0.5f) * s, (r + 0.5f) * s) }) { trek(cijfer.getValue(c), lijn(1f, 2.1f)) } }
                }
                "dader" -> {
                    val q = y * 0.38f
                    trek("M8 ${q + 26}V${q - 28}H52V${q - 6}M52 ${q + 8}V${q + 26}H92V${q - 28}H52M8 ${q}H30", lijn(0.4f, 3f))
                    drawPath(pad("M24 ${q + 22}C24 ${q + 13} 31 ${q + 13} 31 ${q + 13}S38 ${q + 13} 38 ${q + 22}Z"), a(0.55f)); drawCircle(a(0.55f), 5f, Offset(31f, q + 7))
                    drawCircle(a(0.18f), 15f, Offset(67f, q - 6)); drawCircle(licht, 15f, Offset(67f, q - 6), style = Stroke(4.5f)); trek("M78 ${q + 5}L90 ${q + 18}", lijn(1f, 7f))
                    trek("M62 ${q - 10}C62 ${q - 17} 73 ${q - 17} 73 ${q - 10}C73 ${q - 6} 67.5 ${q - 6} 67.5 ${q - 2}M67.5 ${q + 3}V${q + 3.1f}", lijn(1f, 3f))
                }
                "negenbord" -> {
                    val s = 100f / 3.2f; val g = (100f - 3 * s) / 2
                    fun o(b: Int) = Offset((b % 3) * (s + g), (b / 3) * (s + g) - s * 0.25f)
                    for (b in 0 until 9) drawRoundRect(a(if (b == 4) 0.3f else 0.14f), o(b), Size(s, s), CornerRadius(3f))
                    fun m(b: Int, i: Int) = o(b) + Offset(((i % 3) + 0.5f) * s / 3, ((i / 3) + 0.5f) * s / 3)
                    fun kruis(p: Offset, d: Float, dik: Float) { drawLine(licht, p + Offset(-d, -d), p + Offset(d, d), dik, StrokeCap.Round); drawLine(licht, p + Offset(d, -d), p + Offset(-d, d), dik, StrokeCap.Round) }
                    kruis(m(4, 0), 5f, 3f); drawCircle(licht, 5.5f, m(4, 4), style = Stroke(3f)); kruis(m(4, 8), 5f, 3f); drawCircle(licht, 5.5f, m(1, 3), style = Stroke(3f)); kruis(m(3, 5), 5f, 3f)
                    kruis(o(2) + Offset(s / 2, s / 2), s * 0.3f, 5f)
                }
                "kamertje" -> {
                    val s = 100f / 5.4f * 0.92f; val o = 100f / 5.4f * 0.7f
                    fun q(x: Int, r: Int) = Offset(o + x * s, r * s + 6)
                    drawRect(a(0.45f), q(1, 1), Size(s, s)); drawRect(a(0.25f), q(2, 1), Size(s, s))
                    listOf(listOf(1, 1, 3, 1), listOf(1, 2, 3, 2), listOf(1, 1, 1, 2), listOf(2, 1, 2, 2), listOf(3, 1, 3, 2), listOf(0, 3, 2, 3), listOf(4, 0, 4, 2)).forEach { (x1, r1, x2, r2) -> drawLine(a(0.95f), q(x1, r1), q(x2, r2), 3f, StrokeCap.Round) }
                    for (r in 0..4) for (x in 0..5) drawCircle(licht, 2.2f, q(x, r))
                }
                "verschillen" -> {
                    for ((y, al) in listOf(-4f to 0.22f, 44f to 0.36f)) drawRoundRect(a(al), Offset(6f, y), Size(88f, 42f), CornerRadius(6f))
                    for (dy in listOf(0f, 48f)) drawPath(Path().apply { moveTo(14f, 34f + dy); lineTo(34f, 16f + dy); lineTo(48f, 28f + dy); lineTo(62f, 10f + dy); lineTo(86f, 34f + dy); close() }, a(0.55f))
                    drawCircle(licht, 11f, Offset(62f, 58f), style = Stroke(3.5f)); drawCircle(a(0.5f), 11f, Offset(62f, 10f), style = Stroke(2.5f))
                }
                "jaartal" -> {
                    drawRoundRect(a(0.3f), Offset(10f, -6f), Size(80f, 56f), CornerRadius(4f))
                    drawPath(Path().apply { moveTo(18f, 42f); lineTo(38f, 18f); lineTo(52f, 32f); lineTo(64f, 22f); lineTo(82f, 42f); close() }, a(0.7f))
                    drawCircle(a(0.85f), 6f, Offset(70f, 8f))
                    drawLine(a(0.5f), Offset(8f, 72f), Offset(92f, 72f), 4f, StrokeCap.Round); drawLine(licht, Offset(8f, 72f), Offset(56f, 72f), 4f, StrokeCap.Round); drawCircle(licht, 7f, Offset(56f, 72f))
                }
                "geluid" -> {
                    drawPath(Path().apply { moveTo(14f, 30f); lineTo(28f, 30f); lineTo(46f, 14f); lineTo(46f, 74f); lineTo(28f, 58f); lineTo(14f, 58f); close() }, licht)
                    for ((r, al) in listOf(14f to 1f, 26f to 0.7f, 38f to 0.4f)) drawArc(a(al), -60f, 120f, false, Offset(50f + r * 0.5f - r, 44f - r), Size(2 * r, 2 * r), style = Stroke(4f, cap = StrokeCap.Round))
                }
                "vlaggenroof" -> {
                    val s = 20f
                    for (y in 0..3) for (x in 0..4) drawRoundRect(a(if ((x + y) % 2 == 1) 0.1f else 0.2f), Offset(x * s + 1, y * s + 1), Size(s - 2, s - 2), CornerRadius(2f))
                    listOf(Triple(1, 0, 0.4f), Triple(3, 0, 0.4f), Triple(4, 0, 0.4f), Triple(0, 3, 0.95f), Triple(1, 3, 0.95f), Triple(4, 3, 0.95f)).forEach { (x, y, al) -> drawRoundRect(a(al), Offset(x * s + s * 0.16f, y * s + s * 0.16f), Size(s * 0.68f, s * 0.68f), CornerRadius(3f)) }
                    drawLine(licht, Offset(2.35f * s, 3.8f * s), Offset(2.35f * s, 0.9f * s), 2.6f, StrokeCap.Round)
                    drawPath(Path().apply { moveTo(2.35f * s, 0.9f * s); lineTo(3.5f * s, 1.35f * s); lineTo(2.35f * s, 1.8f * s); close() }, Color(0xFFF7CF2E))
                }
                "letterbak" -> {
                    val s = 100f / 4.4f
                    fun o(i: Int) = Offset((i % 4) * s * 1.1f + s * 0.05f, (i / 4) * s * 1.1f + 1)
                    val aan = listOf(1, 2, 6, 7)
                    for (i in 0 until 12) drawRoundRect(if (i in aan) licht else a(0.22f), o(i), Size(s, s), CornerRadius(4f))
                    val pad = Path().apply { aan.forEachIndexed { k, i -> val m = o(i) + Offset(s / 2, s / 2); if (k == 0) moveTo(m.x, m.y) else lineTo(m.x, m.y) } }
                    drawPath(pad, spelKleur("letterbak"), style = Stroke(s * 0.18f, cap = StrokeCap.Round, join = StrokeJoin.Round))
                }
                "lijntje" -> {
                    val s = 20f
                    for (r in 0..4) for (x in 0..4) drawRoundRect(a(0.14f), Offset(x * s + 1, r * s + 1), Size(s - 2, s - 2), CornerRadius(3f))
                    val weg = listOf(0, 1, 2, 7, 6, 5, 10, 11, 12, 13, 8, 3, 4, 9, 14, 19)
                    fun m(i: Int) = Offset((i % 5 + 0.5f) * s, (i / 5 + 0.5f) * s)
                    drawPath(Path().apply { weg.forEachIndexed { k, i -> if (k == 0) moveTo(m(i).x, m(i).y) else lineTo(m(i).x, m(i).y) } }, a(0.95f), style = Stroke(s * 0.32f, cap = StrokeCap.Round, join = StrokeJoin.Round))
                    listOf(0, 12, 19).forEach { drawCircle(Color(0xFF12282D), s * 0.3f, m(it)) }
                }
                "schaken", "dammen" -> {
                    val s = 20f
                    for (r in 0..4) for (x in 0..4) if ((x + r) % 2 == 1) drawRect(a(0.17f), Offset(x * s, r * s), Size(s, s))
                    if (id == "schaken") {
                        op24(Offset(30f, y * 0.02f), 64.8f) { drawPath(Tekeningen.nu.stukken.getValue("k").vlakPad, licht) }
                        op24(Offset(2f, y * 0.2f), 42f) { drawPath(Tekeningen.nu.stukken.getValue("n").vlakPad, a(0.55f)) }
                    } else listOf(Triple(1, 0, true), Triple(3, 0, true), Triple(2, 1, false), Triple(4, 1, true), Triple(1, 2, false), Triple(3, 2, false)).forEach { (x, r, wit) ->
                        val m = Offset((x + 0.5f) * s, (r + 0.5f) * s)
                        drawCircle(if (wit) licht else Color(0xFF2A1510), 8f, m); drawCircle((if (wit) Color(0xFF9A4A30) else licht).copy(alpha = 0.6f), 4.8f, m, style = Stroke(1.4f))
                    }
                }
                else -> {
                    val s = 100f / 6
                    for (r in 0..4) for (x in 0..5) drawCircle(a(0.28f), 1.7f, Offset((x + 0.5f) * s, (r + 0.5f) * s))
                    withTransform({ translate(s, s); scale(s, s, Offset.Zero) }) { drawPath(pad("M.12 .5Q.12 .14 .5 .14H3.25Q3.7 .2 3.92 .5Q3.7 .8 3.25 .86H.5Q.12 .86 .12 .5Z"), licht) }
                    drawCircle(Color(0xFFC93A33), 5.4f, Offset(s * 2.5f, s * 1.5f)); drawCircle(Color(0xFFC93A33), 5.4f, Offset(s * 3.5f, s * 1.5f))
                    drawCircle(a(0.8f), 4.6f, Offset(s * 4.5f, s * 0.5f), style = Stroke(1.6f)); drawCircle(a(0.8f), 4.6f, Offset(s * 1.5f, s * 2.5f), style = Stroke(1.6f))
                }
            }
        }
        else -> drawCircle(a(0.25f), w * 0.3f, Offset(w * 0.7f, h * 0.3f))
    }
}

@Composable
fun DoosTegel(id: String, modifier: Modifier = Modifier) =
    Canvas(modifier.clip(RoundedCornerShape(12.dp)).background(spelKleur(id))) { doosPatroon(id) }

private fun lijnIcoon(pad: String, vul: Boolean = false): ImageVector =
    ImageVector.Builder(defaultWidth = 24.dp, defaultHeight = 24.dp, viewportWidth = 24f, viewportHeight = 24f)
        .addPath(PathParser().parsePathString(pad).toNodes(), fill = if (vul) SolidColor(Color.Black) else null, stroke = SolidColor(Color.Black), strokeLineWidth = 2f, strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round)
        .build()

object Iconen {
    val Terug = lijnIcoon("M15 5L8 12L15 19")
    val Kast = lijnIcoon("M4 20V9H8V20M8 20V4H13V20M13 20V8H16.5V20M2.5 20H21.5M18.6 9L21 19.8")
    val Samen = lijnIcoon("M9 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.4a3.5 3.5 0 0 1 0 6.4M18.2 14.6c2.2 0.9 3.3 2.8 3.3 5.4")
    val Stand = lijnIcoon("M5 20V13M12 20V5M19 20V9")
    val Idee = lijnIcoon("M9.5 21H14.5M9 17.5H15C15 15 18.5 13.5 18.5 9.5A6.5 6.5 0 0 0 5.5 9.5C5.5 13.5 9 15 9 17.5Z")
    val Deel = lijnIcoon("M12 15V4M8 7.5L12 3.5L16 7.5M7 11H5V20H19V11H17")
    val Schud = lijnIcoon("M3 7H7L16 17H21M18 14L21 17L18 20M3 17H7L10 13.7M13 10.3L16 7H21M18 4L21 7L18 10")
    val Neer = lijnIcoon("M12 4V15M7 10.5L12 15.5L17 10.5M5 20H19")
    val Klapuit = lijnIcoon("M6 9L12 15L18 9")
    val Loep = lijnIcoon("M10.5 17a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13M15.5 15.5L20.5 20.5M10.5 8V13M8 10.5H13")
    val Plus = lijnIcoon("M12 5V19M5 12H19")
    val Min = lijnIcoon("M5 12H19")
    val Ongedaan = lijnIcoon("M8.5 5L4 9.5L8.5 14M4.5 9.5H14.5A5 5 0 0 1 14.5 19.5H9")
    val Potlood = lijnIcoon("M4 20L5 15.5L16.5 4L20 7.5L8.5 19ZM14 6.5L17.5 10")
    val Kruis = lijnIcoon("M6 6L18 18M18 6L6 18")
    val Vlam = lijnIcoon("M12 21C8 21 5.5 18.3 5.5 14.8C5.5 11 9 9 9.5 4C12.5 5.5 14 8 14 10.5C14.8 10.1 15.3 9.3 15.5 8.3C17.3 10 18.5 12.3 18.5 14.8C18.5 18.3 16 21 12 21Z", true)
    val Vink = lijnIcoon("M5 12.5L10 17.5L19 7")
    val Wis = lijnIcoon("M9 5H20V19H9L3 12ZM12 9.5L17 14.5M17 9.5L12 14.5")
    val Op = lijnIcoon("M6 15L12 9L18 15")
    val Af = lijnIcoon("M6 9L12 15L18 9")
    val Ruil = lijnIcoon("M4 8H19M15.5 4.5L19 8L15.5 11.5M20 16H5M8.5 12.5L5 16L8.5 19.5")
    val Pas = lijnIcoon("M3.5 16.5C5.5 9 14 7 20 13.5M20.5 7.5V14H14")
    val Meer = lijnIcoon("M5 12H5.01M12 12H12.01M19 12H19.01")
}
