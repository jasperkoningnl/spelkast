package nl.jasperkoning.spelkast

import android.graphics.Bitmap
import androidx.activity.ComponentActivity
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.*
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import java.io.File

/**
 * Loopt door de hele app tegen een draaiende testserver en maakt schermafdrukken.
 * Starten: zie LEESMIJ.md, "Testen".
 */
@RunWith(RobolectricTestRunner::class)
class RondgangTest {
    @get:Rule val r = createAndroidComposeRule<ComponentActivity>()
    private val map = File("/tmp/shots").apply { mkdirs() }
    private val server = System.getenv("SPELKAST_TESTSERVER")
    private val log = File("/tmp/server.log")
    private val donker = System.getenv("DONKER") == "1"
    private lateinit var staat: Staat

    @Before fun alleenMetServer() = assumeTrue("geen testserver", server != null)

    private fun foto(naam: String) {
        r.waitForIdle()
        val b = r.onAllNodes(isRoot()).onLast().captureToImage().asAndroidBitmap()
        File(map, "$naam${if (donker) "-donker" else ""}.png").outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 90, it) }
    }
    private fun wacht(tekst: String, deel: Boolean = true) = r.waitUntil(15000) { r.onAllNodesWithText(tekst, deel).fetchSemanticsNodes().isNotEmpty() }
    private fun tik(tekst: String, deel: Boolean = false) = r.onAllNodesWithText(tekst, deel).onLast().performScrollToAls().performClick()
    private fun SemanticsNodeInteraction.performScrollToAls() = apply { runCatching { performScrollTo() } }
    private fun code(email: String) = log.readLines().last { it.startsWith("TESTMAIL $email") }.split(" ")[2]
    private fun als(email: String) = runBlocking {
        val a = Api(server!!, null)
        a.stuur("inlog/vraag") { put("email", email) }
        a.token = a.stuur("inlog/code") { put("email", email); put("code", code(email)) }.jsonObject["token"]!!.jsonPrimitive.content
        a
    }

    @Test fun rondgang() {
        r.activity.runOnUiThread { }
        r.setContent {
            val s = androidx.compose.runtime.remember { Staat(Api(server!!, null), Opslag(r.activity), MainScope()).also { staat = it } }
            SpelkastThema(donker) { App(s) }
        }
        runBlocking { Woorden.laad(r.activity) }
        foto("01-inloggen")
        r.onNodeWithText("Je e-mailadres").performTextInput("jasper@test.nl")
        tik("Stuur mij een inloglink")
        wacht("Kijk in je mail")
        foto("02-code")
        r.onNodeWithText("Code van zes cijfers").performTextInput(code("jasper@test.nl"))
        wacht("Hoi Jasper")
        foto("03-vandaag")

        // Woordle
        tik("Woordle"); wacht("Begin"); foto("04-voorkant"); tik("Begin"); wacht("Raad")
        val antwoord = runBlocking { staat.api.stuur("dag/woordle/begin").jsonObject["puzzel"]!!.jsonObject["antwoord"]!!.jsonPrimitive.content }
        fun typ(w: String) { w.forEach { r.onNodeWithContentDescription(it.uppercase()).performClick() }; r.onNodeWithContentDescription("Raad").performClick(); r.waitForIdle() }
        typ("xxxxx"); wacht("staat niet in de woordenlijst")
        repeat(5) { r.onNodeWithContentDescription("Wis letter").performClick() }
        typ("regel"); typ("motor"); r.onNodeWithContentDescription("Vakje 4").performClick(); r.onNodeWithContentDescription(antwoord[3].uppercase()).performClick(); foto("05-woordle")
        typ(antwoord.removeRange(3, 4))
        wacht("Opgelost"); wacht("Hilda"); foto("06-woordle-klaar")
        r.onNodeWithContentDescription("Terug").performClick()

        // Verbanden: een fout en dan goed
        tik("Verbanden"); wacht("Begin"); tik("Begin"); wacht("Controleer")
        val v = runBlocking { staat.api.stuur("dag/verbanden/begin").jsonObject["puzzel"]!!.jsonObject["groepen"]!!.jsonArray.map { g -> g.jsonObject["woorden"]!!.jsonArray.map { it.jsonPrimitive.content } } }
        (v[0].take(3) + v[1][0]).forEach { tik(it) }
        foto("07-verbanden"); tik("Controleer"); wacht("Bijna")
        tik(v[1][0]); tik(v[0][3]); tik("Controleer"); r.waitForIdle()
        v[1].forEach { tik(it) }; tik("Controleer"); r.waitForIdle(); foto("08-verbanden")
        v.drop(2).forEach { g -> g.forEach { tik(it) }; tik("Controleer"); r.waitForIdle() }
        wacht("Opgelost"); foto("09-verbanden-klaar")
        r.onNodeWithContentDescription("Terug").performClick()

        // Strengen: slepen en tikken
        tik("Strengen"); wacht("Begin"); tik("Begin"); wacht("Invoeren")
        val st = runBlocking { staat.api.stuur("dag/strengen/begin").jsonObject["puzzel"]!!.jsonObject["woorden"]!!.jsonArray.map { w -> w.jsonObject["cellen"]!!.jsonArray.map { it.jsonPrimitive.int } } }
        fun TouchInjectionScope.midden(i: Int) = androidx.compose.ui.geometry.Offset((i % 6 + 0.5f) * width / 6f, (i / 6 + 0.5f) * height / 8f)
        fun sleep(c: List<Int>, los: Boolean = true) = r.onNodeWithTag("raster").performTouchInput { down(midden(c[0])); c.drop(1).forEach { moveTo(midden(it)) }; if (los) up() }
        sleep(st[0]); r.waitForIdle(); sleep(st[1])
        st[2].dropLast(1).forEach { i -> r.onNodeWithTag("raster").performTouchInput { click(midden(i)) } }
        foto("10-strengen")
        r.onNodeWithTag("raster").performTouchInput { click(midden(st[2].last())) }
        tik("Invoeren"); r.waitForIdle()
        st.drop(3).forEach { sleep(it); r.waitForIdle() }
        wacht("Opgelost"); foto("11-strengen-klaar")
        r.onNodeWithContentDescription("Terug").performClick()

        // Top 5
        tik("Top 5"); wacht("Begin"); tik("Begin"); wacht("Controleer")
        val t5 = runBlocking { staat.api.stuur("dag/top5/begin").jsonObject["puzzel"]!!.jsonObject["top"]!!.jsonArray.map { it.jsonObject["naam"]!!.jsonPrimitive.content } }
        listOf(t5[0], t5[2], t5[1], t5[3], t5[4]).forEach { tik(it) }
        foto("12-top5"); tik("Controleer", true); r.waitForIdle(); foto("13-top5")
        listOf(t5[1], t5[2]).forEach { tik(it) }; tik("Controleer", true)
        wacht("Opgelost"); foto("14-top5-klaar")
        r.onNodeWithContentDescription("Terug").performClick()

        // Prikker: tikken, vergroten, schuiven
        tik("Prikker"); wacht("Begin"); foto("40-prik-voor"); tik("Begin"); wacht("Waar ligt"); r.waitUntil(5000) { r.onAllNodesWithTag("kaart").fetchSemanticsNodes().isNotEmpty() }
        for (i in 0..4) {
            wacht("${i + 1} van 5")
            if (i == 1) {
                r.onNodeWithContentDescription("Vergroot").performClick()
                r.onNodeWithTag("kaart").performTouchInput { swipe(center, center + androidx.compose.ui.geometry.Offset(-80f, 60f), 200) }
                r.onNodeWithText("Kies een plek").assertExists()
                r.onNodeWithTag("kaart").performTouchInput { pinch(center + androidx.compose.ui.geometry.Offset(-40f, 0f), center + androidx.compose.ui.geometry.Offset(-90f, 0f), center + androidx.compose.ui.geometry.Offset(40f, 0f), center + androidx.compose.ui.geometry.Offset(90f, 0f)) }
                r.onNodeWithText("Kies een plek").assertExists()
            }
            r.onNodeWithTag("kaart").performTouchInput { click(androidx.compose.ui.geometry.Offset(width * (0.4f + i * 0.05f), height * 0.5f)) }
            if (i < 2) foto("41-prik$i")
            tik("Prik hier"); wacht("van 100."); if (i < 2) foto("42-prikna$i")
            tik(if (i < 4) "Volgende plaats" else "Bekijk je resultaat")
        }
        r.waitUntil(15000) { r.onAllNodesWithText("Goed geprikt").fetchSemanticsNodes().size + r.onAllNodesWithText("Ver ernaast").fetchSemanticsNodes().size > 0 }
        foto("43-prik-klaar"); r.onNodeWithText("Plaatsen: Wikipedia", true).performScrollTo(); foto("44-prik-lijst")
        r.onNodeWithContentDescription("Terug").performClick()

        // Kroontjes: tikken, slepen, ongedaan maken en een hint
        tik("Kroontjes"); wacht("Begin"); tik("Begin"); wacht("kronen")
        val kp = runBlocking { staat.api.stuur("dag/kroontjes/begin").jsonObject["puzzel"]!!.jsonObject }
        val kn = kp["n"]!!.jsonPrimitive.int
        val ko = kp["oplossing"]!!.jsonArray.map { it.jsonPrimitive.int }
        fun TouchInjectionScope.kv(r: Int, c: Int) = androidx.compose.ui.geometry.Offset((c + 0.5f) * width / kn, (r + 0.5f) * height / kn)
        fun kroon(rij: Int, c: Int) { repeat(2) { r.onNodeWithTag("kroonbord").performTouchInput { click(kv(rij, c)) }; r.waitForIdle() } }
        r.onNodeWithTag("kroonbord").performTouchInput { down(kv(kn - 1, 0)); for (c in 1..3) moveTo(kv(kn - 1, c)); up() }
        foto("45-kroon-kruisjes"); r.onNodeWithContentDescription("Ongedaan maken").performClick()
        kroon(1, ko[1]); kroon(3, ko[1]); wacht("Rode kronen"); foto("46-kroon")
        repeat(2) { r.onNodeWithContentDescription("Ongedaan maken").performClick() }
        r.onNodeWithContentDescription("Terug").performClick(); wacht("Ga verder"); tik("Kroontjes"); wacht("1 van $kn kronen")
        tik("Hint", true); wacht("2 van $kn kronen")
        for (q in 2 until kn) kroon(q, ko[q])
        wacht("Opgelost"); foto("47-kroon-klaar")
        r.onNodeWithContentDescription("Terug").performClick()
        wacht("Hoi Jasper"); foto("15-vandaag-klaar")

        // Quiz
        r.onAllNodesWithText("Samen").onLast().performClick(); wacht("Speel om de beurt"); foto("16-samen")
        tik("Quiz"); wacht("Met wie?"); tik("Hilda"); foto("17-nieuw"); tik("Start Quiz"); wacht("Tien vragen, twintig")
        tik("Begin"); wacht("Vraag 1 van 10"); foto("18-quiz")
        for (i in 1..10) {
            wacht("Vraag $i van 10")
            val p = runBlocking { staat.api.haal("partijen/1").jsonObject["beeld"]!!.jsonObject["vraag"]!!.jsonObject["opties"]!!.jsonArray.map { it.jsonPrimitive.content } }
            r.onNodeWithText(p[i % 4]).performScrollTo().performClick()
            wacht(if (i < 10) "Volgende vraag" else "Bekijk je resultaat")
            if (i <= 2) foto("19-quiz-antwoord$i")
            tik(if (i < 10) "Volgende vraag" else "Bekijk je resultaat")
        }
        wacht("Nog niet klaar"); foto("20-quiz-overzicht")
        r.onNodeWithContentDescription("Terug").performClick()

        // Scrabble
        wacht("Speel om de beurt")
        tik("Daag uit"); wacht("Met wie?"); tik("Scrabble"); tik("Hilda"); tik("Start Scrabble"); wacht("Blanco of niet".take(0).ifEmpty { "in de zak" })
        val h = als("hilda@test.nl")
        val spelers = mapOf(1 to staat.api, 2 to h)
        fun stand(a: Api) = runBlocking { a.haal("partijen/2").als<Partij>() }
        repeat(9) {
            val p = stand(staat.api)
            if (p.klaar) return@repeat
            val a = spelers.getValue(p.aanZet[0])
            val beeld = stand(a).beeld
            val rek = beeld["rek"]!!.jsonArray.map { it.jsonPrimitive.content }
            val z = Zoeker.beste(beeld["bord"]!!.jsonArray.map { it.jsonPrimitive.content }, rek)
            runBlocking {
                if (z == null) a.stuur("partijen/2/zet") { putJsonObject("zet") { put("soort", "pas") } }
                else {
                    val voor = beeld["scores"]!!.jsonArray.map { it.jsonPrimitive.int }[beeld["spelers"]!!.jsonArray.map { it.jsonPrimitive.int }.indexOf(p.aanZet[0])]
                    val na = a.stuur("partijen/2/zet") { putJsonObject("zet") { put("soort", "leg"); putJsonArray("tegels") { z.first.forEach { t -> addJsonObject { put("i", t.i); put("letter", t.letter.toString()); put("blanco", t.blanco) } } } } }.als<Partij>().beeld
                    val nu = na["scores"]!!.jsonArray.map { it.jsonPrimitive.int }[na["spelers"]!!.jsonArray.map { it.jsonPrimitive.int }.indexOf(p.aanZet[0])]
                    check(nu - voor == z.second || na["klaar"]!!.jsonPrimitive.boolean) { "telefoon en server tellen anders: ${z.second} en ${nu - voor}" }
                }
            }
        }
        if (stand(staat.api).aanZet.firstOrNull() == 2) runBlocking { h.stuur("partijen/2/zet") { putJsonObject("zet") { put("soort", "pas") } } }
        r.onNodeWithContentDescription("Terug").performClick(); wacht("Jij bent aan de beurt"); foto("21-samen")
        tik("Scrabble met Hilda"); wacht("in de zak"); r.waitForIdle(); foto("22-scrabble")
        // Een echt woord leggen door te tikken
        val beeld = stand(staat.api).beeld
        val z = Zoeker.beste(beeld["bord"]!!.jsonArray.map { it.jsonPrimitive.content }, beeld["rek"]!!.jsonArray.map { it.jsonPrimitive.content }.filter { it != "_" })
        if (z != null) {
            z.first.forEachIndexed { k, t ->
                val steen = r.onAllNodesWithContentDescription("Letter ${t.letter}").onFirst()
                if (k == 0) { // de eerste slepen
                    val bord = r.onNodeWithTag("bord").fetchSemanticsNode().boundsInRoot
                    val hier = steen.fetchSemanticsNode().boundsInRoot
                    steen.performTouchInput {
                        down(center)
                        val doel = androidx.compose.ui.geometry.Offset(bord.left + (t.i % 15 + 0.5f) * bord.width / 15 - hier.left, bord.top + (t.i / 15 + 0.5f) * bord.height / 15 - hier.top + 44 * density)
                        for (q in 1..10) moveTo(center + (doel - center) * (q / 10f))
                    }
                    foto("23-scrabble-slepen")
                    r.onRoot().performTouchInput { up() }
                } else {
                    steen.performClick()
                    r.onNodeWithTag("bord").performTouchInput { click(androidx.compose.ui.geometry.Offset((t.i % 15 + 0.5f) * width / 15f, (t.i / 15 + 0.5f) * height / 15f)) }
                }
                r.waitForIdle()
            }
            // Een gelegde letter verslepen naar een ander vakje en weer terug
            val vast = beeld["bord"]!!.jsonArray.map { it.jsonPrimitive.content }
            val bezet = z.first.map { it.i }
            val van = bezet[0]
            val ander = (0 until 225).filter { vast[it].isEmpty() && it !in bezet && it / 15 in 3..11 }.minBy { kotlin.math.abs(it - van) }
            fun versleep(a: Int, b: Int) {
                r.onNodeWithTag("bord").performTouchInput {
                    fun v(i: Int) = androidx.compose.ui.geometry.Offset((i % 15 + 0.5f) * width / 15f, (i / 15 + 0.5f) * height / 15f)
                    val doel = v(b) + androidx.compose.ui.geometry.Offset(0f, 44 * density)
                    down(v(a)); for (q in 1..10) moveTo(v(a) + (doel - v(a)) * (q / 10f)); up()
                }
                r.waitForIdle()
            }
            r.onAllNodesWithText("${z.second} punt", true).onLast().assertExists()
            versleep(van, ander); foto("23b-scrabble-verlegd"); check(r.onAllNodesWithText("Leg ${z.first.size}", true).fetchSemanticsNodes().isEmpty())
            versleep(ander, van)
            foto("24-scrabble-gelegd")
            r.onAllNodesWithText("${z.second} punt", true).onLast().performClick()
            wacht("Wacht op Hilda")
        }
        r.onNodeWithContentDescription("Vergroot").performClick(); foto("25-scrabble-groot")
        r.onNodeWithContentDescription("Hele bord").performClick(); tik("in de zak", true); wacht("Alle zetten"); foto("26-zetten"); tik("Sluiten")
        r.onNodeWithContentDescription("Terug").performClick()

        // Zeeslag: opstellen, draaien, slepen en winnen
        fun zet(a: Api, id: Int, z: JsonObjectBuilder.() -> Unit) = runBlocking { a.stuur("partijen/$id/zet") { put("zet", buildJsonObject(z)) }.als<Partij>() }
        fun getallen(l: List<Int>) = JsonArray(l.map { JsonPrimitive(it) })
        wacht("Speel om de beurt"); tik("Daag uit"); wacht("Met wie?"); r.onAllNodesWithText("Zeeslag").onFirst().performClick(); tik("Hilda"); tik("Start Zeeslag"); wacht("Sleep een schip"); foto("50-opstel")
        tik("Schud")
        fun TouchInjectionScope.zee(i: Int) = androidx.compose.ui.geometry.Offset((i % 10 + 0.5f) * width / 10f, (i / 10 + 0.5f) * height / 10f)
        for (i in 0..99 step 7) { r.onNodeWithTag("opstel").performTouchInput { click(zee(i)) }; r.waitForIdle() }
        for (i in 0..99 step 11) { r.onNodeWithTag("opstel").performTouchInput { down(zee(i)); moveTo(zee(99 - i)); moveTo(zee(44)); up() }; r.waitForIdle() }
        foto("51-opstel"); tik("Klaar"); wacht("Wacht tot Hilda")
        val vloot = listOf((0..4).toList(), (10..13).toList(), (20..22).toList(), (30..32).toList(), listOf(98, 99))
        var zs = zet(h, 3) { put("soort", "vloot"); put("schepen", JsonArray(vloot.map(::getallen))) }
        val doelen = listOf(98, 99) + vloot.dropLast(1).flatten() + listOf(60, 61, 62)
        var js = 0; var hs = 0
        while (!zs.klaar) {
            zs = runBlocking { h.haal("partijen/3").als() }
            if (zs.klaar) break
            val q = zs.beeld["schoten"]!!.jsonPrimitive.int
            if (zs.aanZet[0] == 2) zs = zet(h, 3) { put("soort", "vuur"); put("cellen", getallen(List(q) { hs++ })) }
            else {
                r.waitUntil(20000) { r.onAllNodesWithText("Kies $q vakken").fetchSemanticsNodes().isNotEmpty() }
                doelen.subList(js, js + q).forEach { i -> r.onNodeWithTag("zee").performTouchInput { click(zee(i)) }; r.waitForIdle() }
                js += q
                if (js in 5..6) foto("52-zee")
                tik("Vuur ($q van $q)"); r.waitUntil(15000) { r.onAllNodesWithText("Vuur (", true).fetchSemanticsNodes().isEmpty() }
                if (js in 5..6) foto("53-zee")
                r.mainClock.advanceTimeBy(7100)
            }
        }
        wacht("Jij hebt gewonnen"); foto("54-zee-klaar")
        r.onNodeWithContentDescription("Terug").performClick()

        // Krabbel: tekenen, weglopen, raden
        wacht("Speel om de beurt"); tik("Daag uit"); wacht("Met wie?"); r.onAllNodesWithText("Krabbel").onFirst().performClick(); listOf("Hilda", "Martijn", "Lena").forEach { tik(it) }; tik("Start Krabbel")
        wacht("Maak je tekening"); foto("55-krabbel"); tik("Maak je tekening"); wacht("Wat ga je tekenen?"); foto("56-woorden")
        val keus = runBlocking { staat.api.haal("partijen/4").jsonObject["beeld"]!!.jsonObject["teken"]!!.jsonObject["keuzes"]!!.jsonArray[0].jsonPrimitive.content }
        tik(keus)
        fun haal(vararg pt: Pair<Double, Double>) {
            r.onNodeWithTag("doek").performTouchInput {
                val o = pt.map { androidx.compose.ui.geometry.Offset((it.first * width).toFloat(), (it.second * height).toFloat()) }
                down(o[0]); o.drop(1).forEach { moveTo(it) }; up()
            }
            r.waitForIdle()
        }
        haal(*Array(41) { 0.5 + 0.3 * kotlin.math.cos(it * 0.157) to 0.5 + 0.3 * kotlin.math.sin(it * 0.157) })
        r.onNodeWithContentDescription("rood").performClick(); r.onNodeWithContentDescription("dik").performClick(); haal(0.38 to 0.58, 0.45 to 0.65, 0.55 to 0.65, 0.62 to 0.58)
        r.onNodeWithContentDescription("blauw").performClick(); haal(0.4 to 0.42); haal(0.6 to 0.42); foto("57-tekenen")
        r.onNodeWithContentDescription("Terug").performClick(); tik("Maak je tekening"); wacht("Teken: $keus"); foto("58-bewaard")
        tik("Klaar"); wacht("0 van 3 goed"); foto("59-galerij")
        val hb = runBlocking { h.haal("partijen/4").als<Partij>().beeld }
        val lijnen = hb["raad"]!!.jsonObject["lijnen"]!!.jsonArray
        check(lijnen.size == 4) { "vier lijnen, niet ${lijnen.size}" }
        val hw = hb["teken"]!!.jsonObject
        zet(h, 4) { put("soort", "teken"); put("nr", hw["nr"]!!); put("keuze", 0); put("lijnen", lijnen) }
        r.mainClock.advanceTimeBy(7100); r.waitUntil(20000) { r.onAllNodesWithText("Raad de tekening van Hilda").fetchSemanticsNodes().isNotEmpty() }
        tik("Raad de tekening van Hilda"); wacht("nog 3 gokken")
        r.onNodeWithText("Wat is het?", true).performTextInput("zeppelin"); foto("60-raden"); tik("Raad"); wacht("nog 2 gokken")
        r.onNodeWithText("Wat is het?", true).performTextInput(hw["keuzes"]!!.jsonArray[0].jsonPrimitive.content); tik("Raad"); wacht("70 punten voor jou"); foto("61-goed")
        tik("Verder"); wacht("Tekeningen"); tik(keus); wacht("nog niet"); foto("62-groot"); tik("Sluiten")
        r.onNodeWithContentDescription("Terug").performClick(); wacht("Speel om de beurt")

        r.onAllNodesWithText("Stand").onLast().performClick(); wacht("Deel deze stand"); foto("27-stand")
        r.onAllNodesWithText("Hilda").onFirst().performClick(); foto("28-stand-open")
        r.onAllNodesWithText("Ideeën").onLast().performClick(); wacht("Schaken")
        r.onNodeWithText("Jouw idee").performTextInput("Boggle"); tik("Voeg toe"); wacht("van Jasper"); foto("29-ideeen")
        r.onAllNodesWithText("Vandaag").onLast().performClick()
        r.onAllNodesWithContentDescription("Jasper").onFirst().performClick(); wacht("Voorraad puzzels"); foto("30-profiel")
        r.onNodeWithContentDescription("Kokosnootje").performScrollTo().performClick(); foto("31-avatar"); r.onNodeWithText("Bewaar").performScrollTo().performClick(); wacht("Bewaard")
        check(runBlocking { h.haal("thuis").als<Thuis>() }.leden.first { it.naam == "Jasper" }.avatar == "kokosnootje")
        r.onNodeWithText("Voorraad puzzels").performScrollTo(); foto("31-beheer")
    }
}

/** Simpele woordzoeker om partijen mee te spelen in de test. */
object Zoeker {
    private val woorden by lazy { File("src/main/assets/woorden.txt").readLines().filter { it.length in 2..8 }.map { it.uppercase() } }
    fun beste(bord: List<String>, rek: List<String>): Pair<List<Tegel>, Int>? {
        var top: Pair<List<Tegel>, Int>? = null
        val leeg = bord.all { it.isEmpty() }
        val letters = rek.groupingBy { it }.eachCount()
        val ankers = if (leeg) listOf(112) else (0 until 225).filter { i -> bord[i].isEmpty() && listOf(i - 1 to (i % 15 > 0), i + 1 to (i % 15 < 14), i - 15 to (i > 14), i + 15 to (i < 210)).any { (j, ok) -> ok && bord[j].isNotEmpty() } }
        val kleinBord = bord.filter { it.isNotEmpty() }.map { it.uppercase() }.toSet()
        for (w in woorden) {
            if (w.count { (it.toString() !in letters) && it.toString() !in kleinBord } > (letters["_"] ?: 0)) continue
            for (a in ankers) for (d in listOf(1, 15)) for (k in w.indices) {
                val s = a - k * d
                val e = s + (w.length - 1) * d
                if (s < 0 || e > 224 || (d == 1 && s / 15 != e / 15)) continue
                val over = letters.toMutableMap()
                val t = mutableListOf<Tegel>()
                var kan = true
                for ((q, c) in w.withIndex()) {
                    val i = s + q * d
                    if (bord[i].isNotEmpty()) { if (bord[i].uppercase() != c.toString()) { kan = false; break } else continue }
                    val l = c.toString()
                    if ((over[l] ?: 0) > 0) { over[l] = over[l]!! - 1; t += Tegel(i, c, false) }
                    else if ((over["_"] ?: 0) > 0) { over["_"] = over["_"]!! - 1; t += Tegel(i, c, true) }
                    else { kan = false; break }
                }
                if (!kan || t.isEmpty()) continue
                val u = runCatching { nl.jasperkoning.spelkast.spellen.berekenLeg(bord, t) }.getOrNull() ?: continue
                if (u.punten > (top?.second ?: 0) && u.woorden.all { Woorden.bevat(it.first) }) top = t to u.punten
            }
        }
        return top
    }
}
private typealias Tegel = nl.jasperkoning.spelkast.spellen.Tegel
