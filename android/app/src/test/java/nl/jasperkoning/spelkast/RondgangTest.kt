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
        r.onNodeWithText("Je e-mailadres").performTextInput("sam@test.nl")
        tik("Stuur mij een inlogcode")
        wacht("Kijk in je mail")
        foto("02-code")
        r.onNodeWithText("Code van zes cijfers").performTextInput(code("sam@test.nl"))
        wacht("Koninklijke Loge")
        // Bekers uit de afgelopen weken: een voor een in de kast
        wacht("Zet in de kast"); foto("03-beker")
        var n = 0
        while (r.onAllNodesWithText("Zet in de kast").fetchSemanticsNodes().isNotEmpty()) {
            check(n++ < 30) { "bekers blijven komen" }
            tik("Zet in de kast")
            
            r.mainClock.advanceTimeBy(1300); r.waitForIdle()
        }
        foto("03-vandaag")

        // Woordle
        tik("Woordje"); wacht("Begin"); foto("04-voorkant"); tik("Begin"); wacht("Raad")
        val antwoord = runBlocking { staat.api.stuur("dag/woordle/begin").jsonObject["puzzel"]!!.jsonObject["antwoord"]!!.jsonPrimitive.content }
        fun typ(w: String) { w.forEach { r.onNodeWithContentDescription(it.uppercase()).performClick() }; r.onNodeWithContentDescription("Raad").performClick(); r.waitForIdle() }
        typ("xxxxx"); wacht("staat niet in de woordenlijst")
        repeat(5) { r.onNodeWithContentDescription("Wis letter").performClick() }
        typ("regel"); typ("motor"); r.onNodeWithContentDescription("Vakje 4").performClick(); r.onNodeWithContentDescription(antwoord[3].uppercase()).performClick(); foto("05-woordle")
        typ(antwoord.removeRange(3, 4))
        wacht("Opgelost"); wacht("Noor"); foto("06-woordle-klaar")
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
                r.onNodeWithText("Prik hier").assertIsEnabled()
                r.onNodeWithTag("kaart").performTouchInput { pinch(center + androidx.compose.ui.geometry.Offset(-40f, 0f), center + androidx.compose.ui.geometry.Offset(-90f, 0f), center + androidx.compose.ui.geometry.Offset(40f, 0f), center + androidx.compose.ui.geometry.Offset(90f, 0f)) }
                r.onNodeWithText("Prik hier").assertIsEnabled()
            }
            r.onNodeWithTag("kaart").performTouchInput { click(androidx.compose.ui.geometry.Offset(width * (0.4f + i * 0.05f), height * 0.5f)) }
            r.mainClock.advanceTimeBy(400); r.waitForIdle()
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
        wacht("Koninklijke Loge"); r.onNodeWithText("Meer puzzels").performScrollTo(); foto("70-meer")

        // Sudoku: notities, een dubbel cijfer, een hint en weglopen
        tik("Sudoku"); wacht("Begin"); foto("71-sudoku-voor"); tik("Begin"); wacht("Notities")
        val sp = runBlocking { staat.api.stuur("dag/sudoku/begin").jsonObject["puzzel"]!!.jsonObject }
        val sg = sp["gegeven"]!!.jsonArray.map { it.jsonPrimitive.int }
        val so = sp["oplossing"]!!.jsonArray.map { it.jsonPrimitive.int }
        val open = sg.indices.filter { sg[it] == 0 }
        fun vak(i: Int) { r.onNodeWithTag("sudoku").performTouchInput { click(androidx.compose.ui.geometry.Offset((i % 9 + 0.5f) * width / 9f, (i / 9 + 0.5f) * height / 9f)) }; r.waitForIdle() }
        fun cijfer(c: Int) { r.onNodeWithContentDescription("Cijfer $c").performClick(); r.waitForIdle() }
        tik("Notities"); vak(open[1]); listOf(1, 5, 9).forEach(::cijfer); tik("Notities")
        vak(open[0]); cijfer(sg.subList(open[0] / 9 * 9, open[0] / 9 * 9 + 9).first { it > 0 }); wacht("staan dubbel"); foto("72-sudoku")
        tik("Begin opnieuw"); wacht("Leeg bord"); r.onNodeWithContentDescription("Ongedaan maken").performClick(); wacht("staan dubbel")
        tik("Haal fouten weg"); wacht("1 fout weggehaald"); tik("Hint"); r.waitForIdle()
        vak(open[1]); cijfer(so[open[1]])
        r.onNodeWithContentDescription("Terug").performClick(); wacht("Ga verder"); tik("Sudoku"); wacht("Notities")
        open.drop(2).forEach { vak(it); cijfer(so[it]) }
        wacht("Opgelost"); foto("73-sudoku-klaar"); r.onNodeWithContentDescription("Terug").performClick()
        // Lijntje: een stuk slepen, een hint, en dan af
        tik("Lijntje"); wacht("Begin"); foto("74-lijntje-voor"); tik("Begin"); r.waitUntil(15000) { r.onAllNodesWithTag("lijnbord").fetchSemanticsNodes().isNotEmpty() }
        run {
            val lp = runBlocking { staat.api.stuur("dag/lijntje/begin").jsonObject["puzzel"]!!.jsonObject }
            val n = lp["n"]!!.jsonPrimitive.int; val o = lp["oplossing"]!!.jsonArray.map { it.jsonPrimitive.int }
            fun veeg(l: List<Int>) = r.onNodeWithTag("lijnbord").performTouchInput { val m = { i: Int -> androidx.compose.ui.geometry.Offset((i % n + 0.5f) * width / n, (i / n + 0.5f) * width / n) }; down(m(l[0])); l.drop(1).forEach { moveTo(m(it)) }; up() }
            veeg(o.take(9)); wacht("Nog ${n * n - 9} vakken"); tik("Hint"); r.waitForIdle(); foto("74-lijntje")
            veeg(o.drop(8)); wacht("Opgelost"); foto("74-lijntje-klaar"); r.onNodeWithContentDescription("Terug").performClick()
        }
        // Zoek de verschillen: alle vijf aantikken
        tik("Zoek de verschillen"); wacht("Begin"); tik("Begin"); r.waitUntil(15000) { r.onAllNodesWithTag("verschil1").fetchSemanticsNodes().isNotEmpty() }
        run {
            val vp = runBlocking { staat.api.stuur("dag/verschillen/begin").jsonObject["puzzel"]!!.jsonObject }
            val pl = vp["plekken"]!!.jsonArray.map { it.jsonObject }
            r.waitUntil(20000) { r.onAllNodesWithText("Beeld laden…").fetchSemanticsNodes().isEmpty() }
            foto("75-verschillen")
            pl.forEach { b ->
                val x = b["x"]!!.jsonPrimitive.float + b["w"]!!.jsonPrimitive.float / 2; val y = b["y"]!!.jsonPrimitive.float + b["h"]!!.jsonPrimitive.float / 2
                r.onNodeWithTag("verschil1").performScrollTo().performTouchInput { click(androidx.compose.ui.geometry.Offset(x * width, y * height)) }
                r.waitForIdle()
            }
            wacht("Alles gevonden"); foto("75-verschillen-klaar"); r.onNodeWithContentDescription("Terug").performClick()
        }
        // Wanneer was dit?: vijf keer raden
        tik("Wanneer was dit?"); wacht("Begin"); tik("Begin"); wacht("Raad 1920")
        r.waitUntil(20000) { r.onAllNodesWithText("Beeld laden…").fetchSemanticsNodes().isEmpty() }; foto("76-jaartal")
        repeat(5) { i -> tik("+10"); tik("Raad 19", true); wacht("van 100."); if (i == 0) foto("76-jaartal-na"); tik(if (i < 4) "Volgende foto" else "Bekijk je resultaat") }
        wacht("jaar ernaast"); foto("76-jaartal-klaar"); r.onNodeWithContentDescription("Terug").performClick()
        // Raad het geluid: luisteren, kiezen, vijf keer
        tik("Raad het geluid"); wacht("Begin"); tik("Begin"); wacht("Tik om het geluid te horen."); foto("77-geluid")
        val gp = runBlocking { staat.api.stuur("dag/geluid/begin").jsonObject["puzzel"]!!.jsonObject["geluiden"]!!.jsonArray }
        repeat(5) { i ->
            val gv = gp[i].jsonObject; val opt = gv["opties"]!!.jsonArray.map { it.jsonPrimitive.content }; val gd = gv["goed"]!!.jsonPrimitive.int
            r.onNodeWithTag("geluidknop").performScrollTo().performClick(); wacht("Speel zo vaak af als je wilt.")
            tik(opt[if (i == 1) (gd + 1) % 4 else gd]); wacht(if (i == 1) "Helaas, het was" else " punten.", true)
            if (i < 2) foto("77-geluid-na$i"); tik(if (i < 4) "Volgend geluid" else "Bekijk je resultaat")
        }
        wacht("Jij: "); foto("77-geluid-klaar"); r.onNodeWithContentDescription("Terug").performClick()

        // De Dader: neerzetten, een valse beschuldiging, een hint en oplossen
        tik("De Dader"); wacht("Begin"); foto("74-dader-voor"); tik("Begin"); wacht("is vermoord"); foto("75-dader")
        val dp = runBlocking { staat.api.stuur("dag/dader/begin").jsonObject["puzzel"]!!.jsonObject }
        val dn = dp["n"]!!.jsonPrimitive.int
        val dpl = dp["plek"]!!.jsonArray.map { it.jsonPrimitive.int }
        fun zetNeer(q: Int) {
            if (q % 2 == 0) r.onNodeWithTag("verdachte$q").performScrollTo().performClick() else r.onNodeWithContentDescription("Kies ${dp["mensen"]!!.jsonArray[q].jsonObject["naam"]!!.jsonPrimitive.content}").performClick()
            r.onNodeWithTag("plattegrond").performScrollTo().performTouchInput { click(androidx.compose.ui.geometry.Offset((dpl[q] % dn + 0.5f) * width / dn, (dpl[q] / dn + 0.5f) * height / dn)) }; r.waitForIdle()
        }
        zetNeer(0); foto("76-dader-een"); tik("Hint"); r.waitForIdle(); (2 until dn).forEach(::zetNeer); foto("77-dader-vol")
        tik("Los op"); wacht("Zaak opgelost"); foto("78-dader-klaar"); r.onNodeWithContentDescription("Terug").performClick()
        wacht("Koninklijke Loge"); foto("15-vandaag-klaar")

        // Quiz
        r.onAllNodesWithText("Samen").onLast().performClick(); wacht("Speel om de beurt"); foto("16-samen")
        tik("Quiz"); wacht("Tegen wie?"); tik("Noor"); foto("17-nieuw"); tik("Start Quiz"); wacht("Tien vragen, twintig")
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
        tik("Daag uit"); wacht("Tegen wie?"); tik("Woordbouwer"); tik("Noor"); tik("Start Woordbouwer"); wacht("Blanco of niet".take(0).ifEmpty { "in de zak" })
        val h = als("noor@test.nl")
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
        tik("Woordbouwer met Noor"); wacht("in de zak"); r.waitForIdle(); foto("22-scrabble")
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
            wacht("Wacht op Noor")
        }
        r.onNodeWithContentDescription("Vergroot").performClick(); foto("25-scrabble-groot")
        r.onNodeWithContentDescription("Hele bord").performClick(); tik("in de zak", true); wacht("Alle zetten"); foto("26-zetten"); tik("Sluiten")
        r.onNodeWithContentDescription("Terug").performClick()

        // Zeeslag: opstellen, draaien, slepen en winnen
        fun zet(a: Api, id: Int, z: JsonObjectBuilder.() -> Unit) = runBlocking { a.stuur("partijen/$id/zet") { put("zet", buildJsonObject(z)) }.als<Partij>() }
        fun getallen(l: List<Int>) = JsonArray(l.map { JsonPrimitive(it) })
        wacht("Speel om de beurt"); tik("Daag uit"); wacht("Tegen wie?"); r.onAllNodesWithText("Zeeslag").onFirst().performClick(); tik("Noor"); tik("Start Zeeslag"); wacht("Sleep een schip"); foto("50-opstel")
        tik("Schud")
        fun TouchInjectionScope.zee(i: Int) = androidx.compose.ui.geometry.Offset((i % 10 + 0.5f) * width / 10f, (i / 10 + 0.5f) * height / 10f)
        for (i in 0..99 step 7) { r.onNodeWithTag("opstel").performTouchInput { click(zee(i)) }; r.waitForIdle() }
        for (i in 0..99 step 11) { r.onNodeWithTag("opstel").performTouchInput { down(zee(i)); moveTo(zee(99 - i)); moveTo(zee(44)); up() }; r.waitForIdle() }
        foto("51-opstel"); tik("Klaar"); wacht("Wacht tot Noor")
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
        wacht("Speel om de beurt"); tik("Daag uit"); wacht("Tegen wie?"); r.onAllNodesWithText("Krabbel").onFirst().performClick(); tik("Noor"); tik("Start Krabbel")
        wacht("Maak tekening 1 van 3"); foto("55-krabbel"); tik("Maak tekening 1 van 3"); wacht("Wat ga je tekenen?"); foto("56-woorden")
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
        r.onNodeWithContentDescription("Terug").performClick(); tik("Maak tekening 1 van 3"); wacht("Teken: $keus"); foto("58-bewaard")
        tik("Klaar"); wacht("0 van 1 goed"); foto("59-galerij")
        val hb = runBlocking { h.haal("partijen/4").als<Partij>().beeld }
        val lijnen = hb["raad"]!!.jsonObject["lijnen"]!!.jsonArray
        check(lijnen.size == 4) { "vier lijnen, niet ${lijnen.size}" }
        val hw = hb["teken"]!!.jsonObject
        zet(h, 4) { put("soort", "teken"); put("nr", hw["nr"]!!); put("keuze", 0); put("lijnen", lijnen) }
        r.mainClock.advanceTimeBy(7100); r.waitUntil(20000) { r.onAllNodesWithText("Raad de tekening van Noor").fetchSemanticsNodes().isNotEmpty() }
        tik("Raad de tekening van Noor"); wacht("nog 3 gokken")
        r.onNodeWithText("Wat is het?", true).performTextInput("zeppelin"); foto("60-raden"); tik("Raad"); wacht("nog 2 gokken")
        r.onNodeWithText("Wat is het?", true).performTextInput(hw["keuzes"]!!.jsonArray[0].jsonPrimitive.content); tik("Raad"); wacht("70 punten voor jou"); foto("61-goed")
        tik("Verder"); wacht("Tekeningen"); tik(keus); wacht("nog niet"); foto("62-groot"); tik("Sluiten")
        r.onNodeWithContentDescription("Terug").performClick(); wacht("Speel om de beurt")

        // Schaken en dammen
        for ((spel, naam, id) in listOf(Triple("schaken", "Schaken", 5), Triple("dammen", "Dammen", 6))) {
            tik("Daag uit"); wacht("Tegen wie?"); tik(naam); tik("Noor"); tik("Start $naam")
            r.waitUntil(15000) { r.onAllNodesWithTag("speelbord").fetchSemanticsNodes().isNotEmpty() }; foto("80-$spel")
            fun beeld(a: Api) = runBlocking { a.haal("partijen/$id").als<Partij>() }.beeld
            fun hilda(voorstel: Boolean) { val z = beeld(h)["zetten"]!!.jsonArray[0].jsonObject; zet(h, id) { put("soort", "zet"); put("p", z["p"]!!); put("voorstel", voorstel) } }
            for (q in 0 until 5) {
                if (beeld(staat.api)["zetten"]!!.jsonArray.isEmpty()) { hilda(q == 4); r.mainClock.advanceTimeBy(7100) }
                r.waitUntil(20000) { r.onAllNodesWithText("Jij bent aan zet").fetchSemanticsNodes().size + r.onAllNodesWithText("Je staat schaak").fetchSemanticsNodes().size > 0 }
                val v = beeld(staat.api)
                val n = v["n"]!!.jsonPrimitive.int
                val zwart = v["ik"]!!.jsonPrimitive.int == 1
                val z = v["zetten"]!!.jsonArray.let { it[(q * 5) % it.size] }.jsonObject["p"]!!.jsonArray.map { it.jsonPrimitive.int }
                fun veld(i: Int) { val d = if (zwart) n * n - 1 - i else i; r.onNodeWithTag("speelbord").performTouchInput { click(androidx.compose.ui.geometry.Offset((d % n + 0.5f) * width / n, (d / n + 0.5f) * height / n)) }; r.waitForIdle() }
                veld(z[0]); if (q == 1) foto("81-$spel-doel")
                z.drop(1).forEach(::veld); if (q == 1) foto("82-$spel-klaar")
                tik("Speel deze zet"); wacht("Noor is aan de beurt")
            }
            hilda(true); r.mainClock.advanceTimeBy(7100); r.waitUntil(20000) { r.onAllNodesWithText("Noor stelt remise voor").fetchSemanticsNodes().isNotEmpty() }; foto("83-$spel-remise")
            if (spel == "schaken") { tik("Remise aannemen"); wacht("afgesproken") } else { r.onNodeWithContentDescription("Meer").performClick(); foto("84-opgeven"); tik("Opgeven"); wacht("opgegeven") }
            foto("85-$spel-klaar"); r.onNodeWithContentDescription("Terug").performClick(); wacht("Speel om de beurt")
        }
        // Negenbord, Kamertje verhuren en Letterbak
        fun partijId(spel: String) = runBlocking { staat.api.haal("thuis") }.jsonObject["partijen"]!!.jsonArray.map { it.jsonObject }.first { it["spel"]!!.jsonPrimitive.content == spel && !it["klaar"]!!.jsonPrimitive.boolean }["id"]!!.jsonPrimitive.int
        fun stand(id: Int, a: Api = staat.api) = runBlocking { a.haal("partijen/$id").als<Partij>() }
        fun wachtOp(id: Int, voor: String) {
            for (k in 0 until 150) { org.robolectric.Shadows.shadowOf(android.os.Looper.getMainLooper()).idle(); r.mainClock.advanceTimeBy(50); r.waitForIdle(); if (stand(id).beeld.toString() != voor) return; Thread.sleep(100) }
            foto("fout"); error("zet komt niet aan")
        }
        for ((spel, naam) in listOf("negenbord" to "Negenbord", "kamertje" to "Kamertje verhuren")) {
            val tag = if (spel == "negenbord") "negenbord" else "kamerbord"
            tik("Daag uit"); wacht("Tegen wie?"); tik(naam); tik("Noor"); tik("Start $naam")
            r.waitUntil(15000) { r.onAllNodesWithTag(tag).fetchSemanticsNodes().isNotEmpty() }; foto("88-$spel")
            val id = partijId(spel)
            for (q in 0 until 3) {
                if (staat.thuis!!.ik.id !in stand(id).aanZet) {
                    val hb = stand(id, h).beeld
                    if (spel == "negenbord") zet(h, id) { put("soort", "zet"); put("v", hb["vrij"]!!.jsonArray[q].jsonPrimitive.int) }
                    else zet(h, id) { put("soort", "zet"); put("l", hb["strepen"]!!.jsonArray.withIndex().filter { it.value is JsonNull }.map { it.index }.let { it[(q * 7 + 3) % it.size] }) }
                    r.mainClock.advanceTimeBy(7100)
                    r.waitUntil(20000) { r.onAllNodesWithText("Noor is aan de beurt").fetchSemanticsNodes().isEmpty() }
                }
                val b = stand(id).beeld
                if (spel == "negenbord") {
                    val v = b["vrij"]!!.jsonArray[0].jsonPrimitive.int
                    r.onNodeWithTag(tag).performTouchInput {
                        val rand = width * 0.016f; val bw = (width - 4 * rand) / 3; val bi = v / 9; val ci = v % 9
                        click(androidx.compose.ui.geometry.Offset(rand + (bi % 3) * (bw + rand) + (ci % 3 + 0.5f) * bw / 3, rand + (bi / 3) * (bw + rand) + (ci / 3 + 0.5f) * bw / 3))
                    }
                } else {
                    val l = b["strepen"]!!.jsonArray.withIndex().filter { it.value is JsonNull }.map { it.index }.let { it[(q * 3) % it.size] }
                    val (x, y) = if (l < 30) (l % 5 + 0.5f) to (l / 5).toFloat() else ((l - 30) % 6).toFloat() to ((l - 30) / 6 + 0.5f)
                    r.onNodeWithTag(tag).performTouchInput { val m = width / 6f; click(androidx.compose.ui.geometry.Offset((x + 0.5f) * m, (y + 0.5f) * m)) }
                }
                r.waitForIdle(); if (q == 0) foto("88-$spel-keus")
                val voor = b.toString()
                tik(if (spel == "negenbord") "Zet hier" else "Zet lijn"); wachtOp(id, voor)
            }
            foto("88-$spel-bezig")
            r.onNodeWithContentDescription("Meer").performClick(); tik("Opgeven"); wacht("opgegeven"); foto("88-$spel-af")
            r.onNodeWithContentDescription("Terug").performClick(); wacht("Speel om de beurt")
        }
        run {
            tik("Daag uit"); wacht("Tegen wie?"); tik("Letterbak"); tik("Noor"); tik("Start Letterbak")
            wacht("Start de klok"); foto("89-letterbak-voor"); tik("Start de klok"); r.waitUntil(15000) { r.onAllNodesWithTag("letterbak").fetchSemanticsNodes().isNotEmpty() }
            val id = partijId("letterbak")
            val letters = stand(id).beeld["letters"]!!.jsonArray.map { it.jsonPrimitive.content }
            fun buur(a: Int, b: Int) = a != b && kotlin.math.abs(a / 4 - b / 4) <= 1 && kotlin.math.abs(a % 4 - b % 4) <= 1
            fun zoek(w: String, q: List<Int>): List<Int>? = if (q.size == w.length) q else letters.indices.filter { letters[it] == w[q.size].toString() && it !in q && (q.isEmpty() || buur(q.last(), it)) }.firstNotNullOfOrNull { zoek(w, q + it) }
            fun pad(w: String) = zoek(w, emptyList())
            val te = File("../../data/woorden.txt").readLines().filter { Regex("^[a-z]{3,6}$").matches(it) }.mapNotNull { w -> pad(w)?.let { w to it } }.sortedByDescending { it.first.length }.take(2)
            check(te.size == 2) { "geen woorden in de letterbak" }
            r.onNodeWithTag("letterbak").performTouchInput { val m = { i: Int -> androidx.compose.ui.geometry.Offset((i % 4 + 0.5f) * width / 4f, (i / 4 + 0.5f) * width / 4f) }; down(m(te[0].second[0])); te[0].second.drop(1).forEach { moveTo(m(it)) }; up() }
            wacht(te[0].first, false); foto("89-letterbak")
            tik("Ik ben klaar"); wacht("Jouw ronde is klaar")
            zet(h, id) { put("soort", "start") }; zet(h, id) { put("soort", "woord"); put("w", te[0].first) }; zet(h, id) { put("soort", "klaar") }
            r.mainClock.advanceTimeBy(7100); staat.doe { staat.ververs() }; wacht("punten"); foto("89-letterbak-af")
            r.onNodeWithContentDescription("Terug").performClick(); wacht("Speel om de beurt")
        }
        run {
            tik("Daag uit"); wacht("Tegen wie?"); tik("Vlaggenroof"); tik("Noor"); tik("Start Vlaggenroof")
            r.waitUntil(15000) { r.onAllNodesWithTag("vlagbord").fetchSemanticsNodes().isNotEmpty() }
            val id = partijId("vlaggenroof")
            fun vak(d: Int) = r.onNodeWithTag("vlagbord").performTouchInput { click(androidx.compose.ui.geometry.Offset((d % 8 + 0.5f) * width / 8f, (d / 8 + 0.5f) * width / 8f)) }
            val plek = listOf(56, 57, 58, 59, 49, 50, 51, 52, 53, 54, 55, 48)
            r.onNodeWithContentDescription("vlag").performClick()
            plek.forEachIndexed { i, d -> vak(d); if (i == 5) foto("90-vlag-opstellen") }
            wacht("Alles staat. Klaar?"); foto("90-vlag-opgesteld"); tik("Klaar"); wacht("Wacht tot Noor heeft opgesteld")
            val ik = stand(id).beeld["ik"]!!.jsonPrimitive.int
            fun scherm(v: Int) = if (ik == 1) 63 - v else v
            zet(h, id) { put("soort", "opstelling"); putJsonArray("plek") { (if (ik == 1) plek else listOf(0, 1, 2, 3, 8, 9, 10, 11, 12, 13, 14, 15)).forEach { add(it) } } }
            fun eerste(b: JsonObject) = b["mag"]!!.jsonObject.entries.first().let { it.key.toInt() to it.value.jsonArray[0].jsonPrimitive.int }
            if (stand(id).beeld["beurt"]!!.jsonPrimitive.int != staat.thuis!!.ik.id) {
                val (van, naar) = eerste(stand(id, h).beeld); zet(h, id) { put("soort", "zet"); put("van", van); put("naar", naar) }
            }
            r.mainClock.advanceTimeBy(7100); staat.doe { staat.ververs() }; wacht("Kies een stuk")
            val b = stand(id).beeld; val (van, naar) = eerste(b)
            vak(scherm(van)); r.waitForIdle(); vak(scherm(naar)); r.waitForIdle(); foto("90-vlag-keus")
            tik("Zet"); wachtOp(id, b.toString()); foto("90-vlag-gezet")
            r.onNodeWithContentDescription("Meer").performClick(); tik("Opgeven"); wacht("opgegeven"); foto("90-vlag-af")
            r.onNodeWithContentDescription("Terug").performClick(); wacht("Speel om de beurt")
        }
        foto("86-samen")
        // Uitgedaagd worden en weigeren
        runBlocking { h.stuur("partijen") { put("spel", "quiz"); putJsonArray("spelers") { add(JsonPrimitive(1)) } } }
        staat.doe { staat.ververs() }; r.waitForIdle()
        wacht("Noor daagt je uit voor Quiz"); foto("86-uitdaging"); tik("Weiger"); wacht("Geweigerd")
        r.waitUntil(15000) { r.onAllNodesWithText("Noor daagt je uit voor Quiz").fetchSemanticsNodes().isEmpty() }

        r.onAllNodesWithText("Stand").onLast().performClick(); wacht("Bekers 20", true); wacht("Per spel"); foto("27-stand")
        tik("Maand"); r.onAllNodesWithText("Schaken").onFirst().performScrollTo().performClick(); r.waitUntil(15000) { listOf("gewonnen", "Nog niet gespeeld").any { r.onAllNodesWithText(it, true).fetchSemanticsNodes().isNotEmpty() } }; foto("87-stand-schaken")
        tik("Prijzenkast"); wacht("Jouw prijzenkast"); r.waitUntil(15000) { r.onAllNodesWithContentDescription("Bronzen beker", true).fetchSemanticsNodes().isNotEmpty() }; foto("89-kast"); r.onAllNodesWithContentDescription("Bronzen beker", true).onFirst().performClick(); wacht(" punten", true); foto("90-beker"); tik("Sluiten")
        r.onNodeWithContentDescription("Terug").performClick()
        // Kamers: de Loge bekijken, een tweede kamer starten en wisselen bij Stand
        runBlocking { staat.api.stuur("kamers/1/leden/3/beheerder") }; staat.doe { staat.ververs() }; r.waitForIdle()
        tik("Koninklijke Loge"); wacht("Je Spelkamers"); foto("94-paneel-een"); tik("Naar Koninklijke Loge"); wacht("LOGE23"); wacht("Nodig iemand uit"); foto("94-kamer"); r.onNodeWithContentDescription("Terug").performClick()
        r.onAllNodesWithText("Vandaag").onLast().performClick(); r.onAllNodesWithContentDescription("Sam").onFirst().performClick(); wacht("Voorraad puzzels")
        r.onNodeWithText("Open een nieuwe spelkamer").performScrollTo().performClick(); wacht("Open een spelkamer"); r.onNodeWithText("Naam van de kamer").performScrollTo().performTextInput("Vrienden"); foto("95-kamers"); tik("Open spelkamer")
        wacht("De stand begint bij 3 spelers"); foto("96-nieuwe-kamer")
        r.onNodeWithContentDescription("Terug").performClick(); r.onNodeWithContentDescription("Terug").performClick()
        r.onAllNodesWithText("Stand").onLast().performClick(); wacht("Vrienden heeft er nu 1"); foto("97-stand-wacht")
        r.onAllNodesWithText("Vandaag").onLast().performClick(); wacht("Nodig nog 2 mensen uit"); foto("97-vandaag-vrienden")
        r.onAllNodesWithText("Samen").onLast().performClick(); wacht("Nog 2 spelers, dan gaan ze open"); check(r.onAllNodesWithText("Daag uit").fetchSemanticsNodes().isEmpty()); foto("97-samen-dicht")
        r.onAllNodesWithText("Stand").onLast().performClick(); tik("Vrienden"); wacht("Je Spelkamers"); foto("97-paneel"); tik("Koninklijke Loge"); wacht("Bekers 20", true); foto("98-stand-loge")
        r.onAllNodesWithText("Vandaag").onLast().performClick(); wacht("Kies je favorieten"); tik("Kies je favorieten"); wacht("Niet bij je favorieten"); foto("91-favorieten")
        r.onNodeWithContentDescription("Woordje weghalen").performClick(); r.onNodeWithContentDescription("Sudoku toevoegen").performScrollTo().performClick()
        repeat(5) { r.onNodeWithContentDescription("Sudoku omhoog").performScrollTo().performClick(); r.waitForIdle() }; foto("92-favorieten"); tik("Bewaar"); wacht("Bewaard"); wacht("Koninklijke Loge"); foto("93-vandaag")
        check(runBlocking { staat.api.haal("thuis").als<Thuis>() }.favorieten.dag.take(2) == listOf("sudoku", "verbanden"))
        r.onAllNodesWithText("Ideeën").onLast().performClick(); wacht("Stuur in")
        r.onNodeWithContentDescription("Waar gaat je idee over?").performClick(); tik("Bestaand spel")
        r.onNodeWithContentDescription("Welk spel?").performClick(); tik("Woordje"); foto("29-ideeen-spel")
        r.onNodeWithText("Jouw idee").performTextInput("Woordje met zes letters"); tik("Stuur in"); wacht("Bestaand spel (Woordje)", true)
        r.onNodeWithContentDescription("Waar gaat je idee over?").performClick(); tik("Nieuw spel")
        r.onNodeWithText("Jouw idee").performTextInput("Boggle"); tik("Stuur in"); wacht("Boggle"); wacht("Alle ideeën"); foto("29-ideeen")
        r.onAllNodesWithText("Vandaag").onLast().performClick()
        r.onAllNodesWithContentDescription("Sam").onFirst().performClick(); wacht("Voorraad puzzels"); wacht("Maker van de app"); foto("30-profiel")
        tik("Bewerk"); r.onNodeWithContentDescription("Kokosnootje").performScrollTo().performClick(); foto("31-avatar"); r.onNodeWithText("Bewaar").performScrollTo().performClick()
        r.waitUntil(15000) { r.waitForIdle(); runBlocking { h.haal("thuis").als<Thuis>() }.leden.first { it.naam == "Sam" }.avatar == "kokosnootje" }
        r.onNodeWithText("Voorraad puzzels").performScrollTo(); foto("31-beheer")
        r.onNodeWithText("Over Spelkamer").performScrollTo().performClick(); wacht("Bronnen"); foto("32-over")
        r.onNodeWithContentDescription("Terug").performClick(); wacht("Account verwijderen")
        r.onNodeWithText("Account verwijderen").performScrollTo().performClick(); wacht("Ja, verwijder mijn account"); foto("33-weg"); tik("Sluiten")
        // Uitgenodigd met een link, nog zonder account: na het inloggen meteen in de kamer
        val vcode = runBlocking { staat.api.haal("thuis").als<Thuis>() }.kamers.first { it.naam == "Vrienden" }.code!!
        r.runOnIdle { staat.uit(); staat.uitnodiging(vcode, "1") }
        wacht("Sam nodigt je uit"); wacht("Vrienden"); foto("34-uitgenodigd")
        r.onNodeWithText("Je e-mailadres").performTextClearance(); r.onNodeWithText("Je e-mailadres").performTextInput("gast@test.nl"); tik("Doe mee"); wacht("Kijk in je mail")
        r.onNodeWithText("Code van zes cijfers").performTextInput(code("gast@test.nl"))
        wacht("Welkom in Vrienden"); wacht("Vrienden"); foto("35-gast-binnen")
        check(runBlocking { staat.api.haal("thuis").als<Thuis>() }.kamers.map { it.naam } == listOf("Vrienden"))
        // Zonder uitnodiging: de kennismaking met een eigen kamer
        r.runOnIdle { staat.uit() }
        wacht("Al een uitnodiging gekregen"); foto("36-welkom")
        r.onNodeWithText("Je e-mailadres").performTextClearance(); r.onNodeWithText("Je e-mailadres").performTextInput("solo@test.nl"); tik("Stuur mij een inlogcode"); wacht("Kijk in je mail")
        r.onNodeWithText("Code van zes cijfers").performTextInput(code("solo@test.nl"))
        wacht("Open je Spelkamer"); check(r.onAllNodesWithText("Ideeën").fetchSemanticsNodes().isEmpty()); foto("37-openen")
        r.onNodeWithText("Naam van je kamer").performTextInput("Familie Solo"); tik("Open Spelkamer")
        wacht("Wie nodig je uit?"); wacht("1 van 3 spelers"); foto("38-uitnodigen")
        tik("Later, ik ga eerst zelf spelen"); wacht("Nodig nog 2 mensen uit"); wacht("nog 30 dagen mee"); foto("39-vandaag-solo")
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
