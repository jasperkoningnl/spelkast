package nl.jasperkoning.spelkast

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.json.put

/** De plank met speldozen, het beeldmerk van de app. */
@Composable
fun Plank(modifier: Modifier = Modifier) = Column(modifier) {
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(7.dp, Alignment.CenterHorizontally), Alignment.Bottom) {
        listOf("woordle" to 92, "schaken" to 126, "prikker" to 118, "verbanden" to 128, "kroontjes" to 84, "strengen" to 78, "top5" to 108, "zeeslag" to 96, "scrabble" to 138, "krabbel" to 112, "quiz" to 88).forEach { (id, h) ->
            Canvas(Modifier.weight(1f, false).widthIn(max = 44.dp).fillMaxWidth().height(h.dp).clip(RoundedCornerShape(topStart = 6.dp, topEnd = 6.dp)).background(spelKleur(id))) {
                drawRect(Color.White.copy(alpha = 0.85f), topLeft = androidx.compose.ui.geometry.Offset(0f, size.height - 26.dp.toPx()), size = androidx.compose.ui.geometry.Size(size.width, 7.dp.toPx()))
                drawRect(Color.White.copy(alpha = 0.35f), topLeft = androidx.compose.ui.geometry.Offset(0f, 14.dp.toPx()), size = androidx.compose.ui.geometry.Size(size.width, 3.dp.toPx()))
            }
        }
    }
    Box(Modifier.fillMaxWidth().height(12.dp).clip(RoundedCornerShape(4.dp)).background(Color(0xFFF1F5F4)))
}

@Composable
fun Veld(
    waarde: String, op: (String) -> Unit, naam: String, modifier: Modifier = Modifier, soort: KeyboardType = KeyboardType.Text, klaar: (() -> Unit)? = null, stijl: TextStyle? = null, regels: Int = 1,
) = OutlinedTextField(
    waarde, op, modifier.fillMaxWidth(), label = { Text(naam) }, singleLine = regels == 1, maxLines = regels, shape = RoundedCornerShape(14.dp),
    textStyle = stijl ?: TextStyle(fontFamily = TekstLetter, fontSize = 17.sp, color = K.inkt),
    keyboardOptions = KeyboardOptions(keyboardType = soort, imeAction = if (klaar != null) ImeAction.Done else ImeAction.Default),
    keyboardActions = KeyboardActions(onDone = { klaar?.invoke() }),
    colors = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = if (K.donker) K.zacht else K.petrol, unfocusedBorderColor = K.lijn, focusedLabelColor = K.zacht, unfocusedLabelColor = K.zacht,
        focusedContainerColor = K.kaart, unfocusedContainerColor = K.kaart, focusedTextColor = K.inkt, unfocusedTextColor = K.inkt, cursorColor = K.inkt,
    ),
)

@Composable
fun Inloggen(staat: Staat) {
    var email by rememberSaveable { mutableStateOf(staat.opslag.email) }
    var code by rememberSaveable { mutableStateOf("") }
    var verstuurd by rememberSaveable { mutableStateOf(false) }
    var bezig by remember { mutableStateOf(false) }
    val uitgenodigd = staat.uitnodigingOpen
    val u = uitnodigingInfo(staat)

    fun vraag() {
        if (bezig || email.isBlank()) return
        bezig = true
        staat.doe {
            try {
                staat.api.stuur("inlog/vraag") { put("email", email) }
                staat.opslag.email = email.trim()
                verstuurd = true
            } finally { bezig = false }
        }
    }
    fun log() {
        if (bezig || code.length != 6) return
        bezig = true
        staat.doe { try { staat.metCode(email, code) } finally { bezig = false } }
    }

    Column(Modifier.fillMaxSize().background(Color(0xFF0E4A52))) {
        Column(Modifier.fillMaxWidth().weight(1f).statusBarsPadding().padding(horizontal = 28.dp), Arrangement.Bottom) {
            Kop("Spelkamer", maat = 44, kleur = Color.White)
            Text(u?.van?.let { "${it.naam} nodigt je uit om mee te spelen." } ?: if (uitgenodigd) "Je bent uitgenodigd om mee te spelen." else "Spelkamer speel je samen. Elke dag nieuwe puzzels, en spellen tegen familie, vrienden of collega's.", Modifier.padding(top = 6.dp, bottom = 28.dp), color = Color(0xFFC7DEE0), fontSize = 18.sp, lineHeight = 25.sp)
            Plank()
        }
        Column(Modifier.fillMaxWidth().background(K.papier).imePadding().navigationBarsPadding().verticalScroll(rememberScrollState()).padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Column(Modifier.widthIn(max = 480.dp)) {
                if (!verstuurd) {
                    if (uitgenodigd) u?.let { UitnodigingKaart(it); Tussen(12) } else { Stappen(1); Tussen(10) }
                    Veld(email, { email = it }, "Je e-mailadres", soort = KeyboardType.Email, klaar = ::vraag)
                    Tussen(12)
                    Knop(if (bezig) "Bezig" else if (uitgenodigd) "Doe mee" else "Stuur mij een inlogcode", ::vraag, Modifier.fillMaxWidth(), aan = !bezig && email.contains("@"))
                    Klein(if (uitgenodigd) "Je krijgt een code in je mail. Daarna zit je meteen in de kamer." else "Al een uitnodiging gekregen? Tik op de link in je bericht, dan kom je meteen in die Spelkamer.", Modifier.padding(top = 12.dp))
                } else {
                    if (!uitgenodigd) { Stappen(2); Tussen(10) }
                    Text("Kijk in je mail", fontWeight = FontWeight.Bold, fontSize = 19.sp)
                    Klein("Er is een mail onderweg naar ${email.trim()}. Kijk ook bij de spam. Tik daarin op de knop of vul hier de code in.", Modifier.padding(top = 4.dp, bottom = 14.dp))
                    Veld(code, { code = it.filter(Char::isDigit).take(6); if (code.length == 6) log() }, "Code van zes cijfers", soort = KeyboardType.Number, klaar = ::log, stijl = TextStyle(fontFamily = KopLetter, fontSize = 26.sp, letterSpacing = 8.sp, fontWeight = FontWeight.Bold))
                    Tussen(12)
                    Knop(if (bezig) "Bezig" else "Inloggen", ::log, Modifier.fillMaxWidth(), aan = !bezig && code.length == 6)
                    Tussen(8)
                    Knop("Ander adres of nieuwe code", { verstuurd = false; code = "" }, Modifier.fillMaxWidth(), vol = false)
                }
            }
        }
    }
}
