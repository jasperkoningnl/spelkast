package nl.jasperkoning.spelkast

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

val json = Json { ignoreUnknownKeys = true; explicitNulls = false; coerceInputValues = true }

/** Een fout met een tekst voor de speler. status 0 = geen verbinding. */
class ApiFout(tekst: String, val status: Int) : Exception(tekst)

class Api(val basis: String, var token: String?) {
    suspend fun haal(pad: String): JsonElement = roep("GET", pad, null)
    suspend fun stuur(pad: String, bouw: JsonObjectBuilder.() -> Unit = {}): JsonElement = roep("POST", pad, buildJsonObject(bouw))

    private suspend fun roep(methode: String, pad: String, lichaam: JsonObject?): JsonElement = withContext(Dispatchers.IO) {
        val c = try {
            (URL("$basis/api/$pad").openConnection() as HttpURLConnection).apply {
                requestMethod = methode
                connectTimeout = 10_000
                readTimeout = 25_000
                token?.let { setRequestProperty("Authorization", "Bearer $it") }
                if (lichaam != null) {
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    outputStream.use { it.write(lichaam.toString().toByteArray()) }
                }
            }
        } catch (e: IOException) {
            throw ApiFout("Geen verbinding. Controleer je internet.", 0)
        }
        try {
            val status = c.responseCode
            val tekst = (if (status < 400) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            val antwoord = runCatching { json.parseToJsonElement(tekst) }.getOrNull()
            if (status >= 400 || antwoord == null) {
                val fout = runCatching { antwoord!!.jsonObject["fout"]!!.jsonPrimitive.content }.getOrNull()
                throw ApiFout(fout ?: "De server geeft geen goed antwoord ($status).", status)
            }
            antwoord
        } catch (e: IOException) {
            throw ApiFout("Geen verbinding. Controleer je internet.", 0)
        } finally {
            c.disconnect()
        }
    }
}

inline fun <reified T> JsonElement.als(): T = json.decodeFromJsonElement(kotlinx.serialization.serializer<T>(), this)

@Serializable data class Ik(val id: Int, val naam: String, val kleur: Int, val avatar: String = "", val beheerder: Boolean = false, val email: String = "")
@Serializable data class Lid(val id: Int, val naam: String, val kleur: Int = 0, val actief: Boolean = true, val email: String = "", val beheerder: Boolean = false, val avatar: String = "")
@Serializable data class DagUitslag(val lid: Int, val punten: Int, val bonus: Int, val score: Int = 0, val ms: Long, val gewonnen: Boolean)
@Serializable data class DagInfo(val id: String, val naam: String, val status: String, val reeks: Int, val gespeeld: List<Int>, val uitslagen: List<DagUitslag>)
@Serializable data class DuelInfo(val id: String, val naam: String, val min: Int, val max: Int)
@Serializable data class PartijSpeler(val id: Int, val aanZet: Boolean, val score: Int? = null, val plek: Int? = null, val punten: Int? = null, val tot: Long? = null)
@Serializable data class PartijInfo(val id: Int, val spel: String, val klaar: Boolean, val door: Int, val bijgewerkt: Long, val spelers: List<PartijSpeler>, val uitdaging: Boolean = false, val verlopen: List<Int> = emptyList(), val nieuweUitslag: Boolean = false)
@Serializable data class AppVersie(val code: Int, val naam: String, val pad: String, val nieuw: String = "")
@Serializable data class Favorieten(val dag: List<String> = emptyList(), val samen: List<String> = emptyList())
@Serializable data class Thuis(
    val ik: Ik, val leden: List<Lid>, val dag: String, val reeks: Int, val besteReeks: Int,
    val dagspellen: List<DagInfo>, val duels: List<DuelInfo>, val partijen: List<PartijInfo>, val app: AppVersie, val favorieten: Favorieten = Favorieten(), val nieuweBekers: List<BekerInfo> = emptyList(),
    val kamers: List<KamerApp> = emptyList(),
    val welkom: Boolean = true, val alleen: Int? = null,
)
@Serializable data class KamerLid(val id: Int, val beheerder: Boolean = false)
@Serializable data class KamerApp(val id: Int, val naam: String, val gestart: Boolean, val ikBeheer: Boolean = false, val code: String? = null, val leden: List<KamerLid> = emptyList(), val max: Int = 50, val min: Int = 3)
@Serializable data class CodeInfo(val id: Int, val naam: String, val aantal: Int, val vol: Boolean, val alLid: Boolean)

@Serializable data class DagStand(
    val dag: String, val puzzel: JsonObject, val zetten: List<JsonElement>, val klaar: Boolean, val gewonnen: Boolean,
    val punten: Int, val samenvatting: String, val emoji: String, val ms: Long,
)

@Serializable data class UitslagRegel(val speler: Int, val score: Int, val plek: Int, val punten: Int)
@Serializable data class Partij(val id: Int, val spel: String, val versie: Int, val klaar: Boolean, val aanZet: List<Int>, val uitslag: List<UitslagRegel>? = null, val beeld: JsonObject, val rating: Map<String, Int>? = null, val verlopen: List<Int> = emptyList())

@Serializable data class BekerInfo(
    val id: String, val lid: Int, val spel: String, val periode: String, val metaal: String, val van: String, val tot: String,
    val naam: String, val waarde: Double, val eenheid: String, val met: List<Int> = emptyList(),
)
@Serializable data class MedailleRij(val id: Int, val goud: Int = 0, val zilver: Int = 0, val brons: Int = 0)
@Serializable data class Medailles(val jaar: Int, val rang: List<MedailleRij>, val kamer: Int? = null, val jaren: List<Int> = emptyList())
@Serializable data class KlassPlek(val id: Int, val punten: Double, val reeks: Int = 0, val keer: Int = 0, val gewonnen: Int = 0, val gelijk: Int = 0, val verloren: Int = 0)
@Serializable data class Klassement(val spel: String, val periode: String, val kamer: Int? = null, val naam: String, val soort: String, val vanaf: Int, val rang: List<KlassPlek>, val terug: Int = 0, val eerder: Boolean = false)
@Serializable data class Prijzenkast(val lid: Int, val bekers: List<BekerInfo>)

@Serializable data class Suggestie(val id: Int, val lid: Int, val tekst: String, val soort: String = "overig", val spel: String? = null, val status: String, val stemmen: Int, val ikStem: Boolean)
@Serializable data class Suggesties(val suggesties: List<Suggestie>)
@Serializable data class Voorraad(val spel: String, val naam: String, val totaal: Int, val over: Int)
@Serializable data class Beheer(val leden: List<Lid>, val voorraad: List<Voorraad>)
@Serializable data class Melding(val id: String, val titel: String, val tekst: String, val doel: String)
@Serializable data class Meldingen(val meldingen: List<Melding>)
