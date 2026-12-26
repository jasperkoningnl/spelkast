package nl.jasperkoning.spelkast

import android.content.Context
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.vector.PathParser
import kotlinx.serialization.Serializable
import kotlinx.serialization.Transient

/** Een vlak, of een lijn als er een dikte (l) bij staat, op een veld van 24 bij 24. */
@Serializable data class Vorm(val k: String, val d: String, val l: Float? = null) {
    @Transient val kleur = Color(android.graphics.Color.parseColor(k))
    @Transient val pad: Path = PathParser().parsePathString(d).toPath()
}
@Serializable data class AvatarInfo(val id: String, val naam: String, val groep: String, val vormen: List<Vorm>)

/** Een kopie van data/avatars.json; tests/server.mjs bewaakt dat ze gelijk zijn. */
object Avatars {
    private var klaar: List<AvatarInfo>? = null
    fun lijst(c: Context): List<AvatarInfo> = klaar ?: json.decodeFromString<List<AvatarInfo>>(c.assets.open("avatars.json").bufferedReader().use { it.readText() }).also { klaar = it }
}
