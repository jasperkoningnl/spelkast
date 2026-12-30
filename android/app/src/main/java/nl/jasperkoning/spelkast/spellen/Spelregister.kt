package nl.jasperkoning.spelkast.spellen

import androidx.compose.runtime.Composable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import nl.jasperkoning.spelkast.Partij
import nl.jasperkoning.spelkast.Staat
import nl.jasperkoning.spelkast.Thuis

/** Wat een dagspel van de app krijgt: de puzzel, de zetten tot nu toe en een manier om er een toe te voegen. */
class DagSpel(
    val puzzel: JsonObject,
    val zetten: List<JsonElement>,
    val klaar: Boolean,
    val doe: (JsonElement) -> Unit,
    val zeg: (String) -> Unit,
    /** Houdt de uitslag nog even achter, zolang de speler het laatste antwoord bekijkt. */
    val wacht: (Boolean) -> Unit,
)

/** Wat een spel tegen elkaar krijgt. Een zet geeft de nieuwe partij terug, of null als het niet mocht. */
class DuelSpel(
    val staat: Staat,
    val thuis: Thuis,
    val partij: Partij,
    val zet: suspend (JsonObject) -> Partij?,
) {
    val ik get() = thuis.ik.id
    val mijnBeurt get() = ik in partij.aanZet
}

/**
 * Alle spellen die deze versie van de app kent. Nieuw spel: maak een scherm en zet het hier neer.
 * De server heeft een eigen register in lib/spellen/register.ts met dezelfde namen.
 */
object Spelregister {
    private class Dag(val uitleg: String, val scherm: @Composable (DagSpel) -> Unit)
    private class Duel(val uitleg: String, val scherm: @Composable (DuelSpel) -> Unit)

    private val dag = mapOf(
        "woordle" to Dag("Raad het woord van vijf letters in zes beurten. Groen staat goed, oranje zit in het woord maar op een andere plek.") { Woordle(it) },
        "verbanden" to Dag("Zestien woorden, vier groepen van vier. Pas op: sommige woorden lijken in meer groepen te passen. Je mag vier fouten maken.") { Verbanden(it) },
        "strengen" to Dag("Zoek de themawoorden door letters aan elkaar te slepen, ook schuin. Elke letter hoort bij één woord. Het gele spangram raakt twee overkanten. Drie andere woorden leveren een hint op.") { Strengen(it) },
        "top5" to Dag("Kies de vijf goede antwoorden en zet ze op volgorde. Je hebt vijf pogingen.") { Top5(it) },
        "prikker" to Dag("Prik vijf plaatsen op een kaart zonder namen, van makkelijk naar lastig. Hoe dichterbij, hoe meer punten. De laatste twee tellen driedubbel.") { Prikker(it) },
        "kroontjes" to Dag("Zet in elke rij, elke kolom en elke kleur precies één kroon. Kronen mogen elkaar niet raken, ook niet schuin. Gokken is nooit nodig.") { Kroontjes(it) },
        "sudoku" to Dag("Vul het bord zo dat elk cijfer van 1 tot en met 9 een keer voorkomt in elke rij, elke kolom en elk blok. Door de week is hij makkelijker dan in het weekend.") { Sudoku(it) },
        "verschillen" to Dag("Twee keer hetzelfde beeld, maar op vijf plekken is het andere anders. Tik ze aan. Drie keer mis en je ronde is voorbij.") { Verschillen(it) },
        "jaartal" to Dag("Vijf oude foto's. Raad bij elke in welk jaar hij gemaakt is. Hoe dichterbij, hoe meer punten.") { Jaartal(it) },
        "geluid" to Dag("Vijf geluiden. Speel ze zo vaak af als je wilt en kies wat je hoort. Wie sneller kiest, krijgt een paar punten extra.") { Geluid(it) },
        "lijntje" to Dag("Trek één lijn door alle vakken, langs de cijfers op volgorde. De lijn gaat recht, niet schuin, en komt nergens twee keer.") { Lijntje(it) },
        "dader" to Dag("Er is een moord gepleegd. Zet alle verdachten met hun aanwijzingen op de plattegrond. In elke rij en elke kolom staat precies een persoon. Wie met het slachtoffer in de kamer was, heeft het gedaan.") { Dader(it) },
    )
    private val duel = mapOf(
        "scrabble" to Duel("Leg om de beurt een woord. Woorden worden nagekeken met de lijst van OpenTaal.") { Scrabble(it) },
        "quiz" to Duel("Tien vragen, voor iedereen dezelfde. Je hebt 20 seconden per vraag en een snel goed antwoord levert meer op.") { Quiz(it) },
        "krabbel" to Duel("Teken een woord en laat de anderen raden wat het is. Je tekent en raadt wanneer het jou uitkomt.") { Krabbel(it) },
        "zeeslag" to Duel("Leg je vloot klaar en breng die van de ander tot zinken. Je schiet drie keer per beurt.") { Zeeslag(it) },
        "schaken" to Duel("Zet de koning van de ander schaakmat. Tik een stuk aan en daarna het veld. Je hebt voor elke zet alle tijd.") { Bordspel(it) },
        "dammen" to Duel("Dammen op het grote bord van tien bij tien. Slaan is verplicht, en altijd zo veel mogelijk stenen.") { Bordspel(it) },
        "negenbord" to Duel("Boter, kaas en eieren op negen borden. Waar jij zet, bepaalt op welk bord de ander verder moet. Drie gewonnen borden op een rij wint.") { Negenbord(it) },
        "kamertje" to Duel("Zet om de beurt een lijn tussen twee stippen. Wie een kamertje dichtmaakt, krijgt het en mag nog een keer. De meeste kamertjes wint.") { Kamertje(it) },
        "vlaggenroof" to Duel("Stel je twaalf stukken op en verover de vlag van de ander. Het hoogste getal wint een gevecht. Een bom verslaat iedereen behalve een mineur, en de spion wint als hij de maarschalk aanvalt.") { Vlaggenroof(it) },
        "letterbak" to Duel("Drie minuten om woorden te vinden in zestien letters. Woorden die jullie allebei vinden, tellen niet. Lange woorden leveren meer op.") { Letterbak(it) },
    )

    fun kent(id: String) = id in dag || id in duel
    fun dagUitleg(id: String) = dag[id]?.uitleg
    fun duelUitleg(id: String) = duel[id]?.uitleg ?: ""
    @Composable fun ToonDag(id: String, s: DagSpel) = dag.getValue(id).scherm(s)
    @Composable fun ToonDuel(id: String, s: DuelSpel) = duel.getValue(id).scherm(s)
}
