package nl.jasperkoning.spelkast

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

/** Kleine opslag op de telefoon: het inlogbewijs en welke meldingen al getoond zijn. */
class Opslag(context: Context) {
    private val p = context.getSharedPreferences("spelkast", Context.MODE_PRIVATE)
    var token: String?
        get() = p.getString("token", null)
        set(v) = p.edit().putString("token", v).apply()
    var email: String
        get() = p.getString("email", "") ?: ""
        set(v) = p.edit().putString("email", v).apply()
    var gemeld: Set<String>?
        get() = p.getStringSet("gemeld", null)
        set(v) = p.edit().putStringSet("gemeld", v).apply()
    fun lees(k: String): String? = p.getString(k, null)
    fun bewaar(k: String, v: String?) = p.edit().putString(k, v).apply()
    /** Spellen waarvan je de uitleg overslaat. */
    fun uitlegWeg(id: String) = p.getStringSet("uitlegWeg", emptySet())!!.contains(id)
    fun zetUitlegWeg(id: String, weg: Boolean) = p.edit().putStringSet("uitlegWeg", p.getStringSet("uitlegWeg", emptySet())!!.toMutableSet().apply { if (weg) add(id) else remove(id) }).apply()
    var meldingGevraagd: Boolean
        get() = p.getBoolean("meldingGevraagd", false)
        set(v) = p.edit().putBoolean("meldingGevraagd", v).apply()
}

/** De woordenlijst van OpenTaal, een keer geladen. */
object Woorden {
    @Volatile private var set: Set<String>? = null
    suspend fun laad(context: Context) = withContext(Dispatchers.IO) {
        if (set == null) set = context.assets.open("woorden.txt").bufferedReader().useLines { r -> r.toCollection(HashSet(420_000)) }
    }
    val klaar get() = set != null
    fun bevat(w: String) = set?.contains(w.lowercase()) ?: true
}

sealed interface Scherm {
    data object Vandaag : Scherm
    data object Samen : Scherm
    data object Stand : Scherm
    data object Ideeen : Scherm
    data object Profiel : Scherm
    data class Favorieten(val soort: String? = null) : Scherm
    data object Over : Scherm
    data class Kast(val id: Int, val kamer: Int? = null) : Scherm
    data object Kamers : Scherm
    data class Kamer(val id: Int) : Scherm
    data class Meedoen(val code: String) : Scherm
    data class Dag(val spel: String) : Scherm
    data class Partij(val id: Int, val spel: String) : Scherm
    data class NieuwePartij(val spel: String?) : Scherm
}

class Staat(val api: Api, val opslag: Opslag, private val scope: CoroutineScope) {
    var ingelogd by mutableStateOf(api.token != null)
    var thuis by mutableStateOf<Thuis?>(null)
    var laadfout by mutableStateOf<String?>(null)
    var melding by mutableStateOf<String?>(null)
    val pad = mutableStateListOf<Scherm>(Scherm.Vandaag)

    val scherm get() = pad.last()
    fun naar(s: Scherm) { if (scherm != s) pad.add(s) }
    fun tab(s: Scherm) { pad.clear(); pad.add(Scherm.Vandaag); if (s != Scherm.Vandaag) pad.add(s) }
    fun terug() { if (pad.size > 1) pad.removeAt(pad.lastIndex) }
    fun vervang(s: Scherm) { pad.removeAt(pad.lastIndex); pad.add(s) }

    fun lid(id: Int): Lid = thuis?.leden?.find { it.id == id } ?: Lid(id, "?", 0)

    // De kamer die je nu bekijkt: de laatst gekozen tijdens dit bezoek, of anders je thuiskamer, die de server vooraan zet.
    private var kamerKeuze by mutableStateOf<Int?>(null)
    fun kamer(t: Thuis): KamerApp? = t.kamers.find { it.id == kamerKeuze } ?: t.kamers.firstOrNull()
    fun kiesKamer(id: Int) { kamerKeuze = id }

    /** Een uitnodiging uit een link. Wie nog niet is ingelogd, doet na het inloggen meteen mee. */
    var uitnodigingOpen by mutableStateOf(opslag.lees("uitnodiging") != null)
    fun uitnodiging(code: String, van: String? = null) {
        if (ingelogd && thuis != null) naar(Scherm.Meedoen(code))
        else { opslag.bewaar("uitnodiging", code); opslag.bewaar("uitnodigVan", van); uitnodigingOpen = true }
    }
    private suspend fun pakUitnodiging() {
        val c = opslag.lees("uitnodiging") ?: return
        if (thuis == null) return
        fun weg() { opslag.bewaar("uitnodiging", null); opslag.bewaar("uitnodigVan", null); uitnodigingOpen = false }
        try {
            val info = api.haal("kamers/code?code=${java.net.URLEncoder.encode(c, "UTF-8")}").als<CodeInfo>()
            if (!info.alLid) {
                if (info.vol) throw ApiFout("vol", 400)
                thuis = api.stuur("kamers/meedoen") { put("code", c) }.als<Thuis>()
                melding = "Welkom in ${info.naam}"
            }
            weg(); kiesKamer(info.id); tab(Scherm.Vandaag)
        } catch (e: ApiFout) {
            // Lukt het niet vanzelf, dan het scherm met uitleg.
            weg(); tab(Scherm.Vandaag); naar(Scherm.Meedoen(c))
        }
    }

    /** Voert werk uit en toont een fout als melding onderin. */
    fun doe(werk: suspend () -> Unit) = scope.launch {
        try { werk() } catch (e: ApiFout) { fout(e) }
    }

    fun fout(e: ApiFout) {
        if (e.status == 401 && api.token != null) uit() else melding = e.message
    }

    suspend fun ververs() {
        try {
            thuis = api.haal("thuis").als<Thuis>()
            laadfout = null
            pakUitnodiging()
        } catch (e: ApiFout) {
            if (e.status == 401) uit() else laadfout = e.message
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            laadfout = "Deze versie van de app is te oud. Installeer de nieuwste."
        }
    }

    private fun binnen(token: String) {
        opslag.token = token
        opslag.gemeld = null
        api.token = token
        pad.clear(); pad.add(Scherm.Vandaag)
        ingelogd = true
    }

    suspend fun metCode(email: String, code: String) =
        binnen(api.stuur("inlog/code") { put("email", email); put("code", code) }.jsonObject["token"]!!.jsonPrimitive.content)

    fun metLink(t: String) = doe {
        binnen(api.stuur("inlog/link") { put("t", t) }.jsonObject["token"]!!.jsonPrimitive.content)
        ververs()
    }

    fun uit() {
        opslag.token = null
        api.token = null
        thuis = null
        ingelogd = false
    }

    /** Opent wat er in een melding staat: "partij/12", "stand", "kast" of "thuis". */
    fun open(doel: String) = doe {
        when {
            doel.startsWith("partij/") -> {
                val p = api.haal("partijen/${doel.substringAfter('/')}").als<Partij>()
                tab(Scherm.Samen)
                naar(Scherm.Partij(p.id, p.spel))
            }
            doel == "stand" -> tab(Scherm.Stand)
            doel == "kast" -> { if (thuis == null) ververs(); tab(Scherm.Vandaag); thuis?.let { naar(Scherm.Kast(it.ik.id)) } }
            else -> tab(Scherm.Vandaag)
        }
    }
}

fun duur(ms: Long): String {
    val s = (ms + 500) / 1000
    return if (s >= 3600) "${s / 3600} u ${s % 3600 / 60} min" else "${s / 60}:${(s % 60).toString().padStart(2, '0')}"
}
