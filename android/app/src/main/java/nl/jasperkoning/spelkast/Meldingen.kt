package nl.jasperkoning.spelkast

import android.Manifest
import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

const val KANAAL = "beurten"

class SpelkastApp : Application() {
    override fun onCreate() {
        super.onCreate()
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(KANAAL, "Beurten en uitslagen", NotificationManager.IMPORTANCE_DEFAULT),
        )
    }
}

/** Kijkt elk kwartier of er iets te melden is. Zo is er geen Google-account of Firebase nodig. */
class Kijker(context: Context, p: WorkerParameters) : CoroutineWorker(context, p) {
    override suspend fun doWork(): Result {
        val opslag = Opslag(applicationContext)
        val token = opslag.token ?: return Result.success()
        val lijst = try {
            Api(BuildConfig.SERVER, token).haal("meldingen").als<Meldingen>().meldingen
        } catch (e: Exception) {
            return Result.success() // volgende keer beter
        }
        val oud = opslag.gemeld
        opslag.gemeld = lijst.map { it.id }.toSet()
        // De eerste keer na het inloggen niet alles tegelijk melden.
        if (oud != null) lijst.filter { it.id !in oud }.take(4).forEach { toon(applicationContext, it) }
        return Result.success()
    }

    companion object {
        fun plan(context: Context) {
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                "kijker",
                ExistingPeriodicWorkPolicy.UPDATE,
                PeriodicWorkRequestBuilder<Kijker>(15, TimeUnit.MINUTES)
                    .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                    .build(),
            )
        }

        fun magMelden(context: Context) =
            Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

        fun toon(context: Context, m: Melding) {
            if (!magMelden(context)) return
            val doel = Intent(context, MainActivity::class.java).putExtra("doel", m.doel).setAction("doel:${m.id}").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            val n = NotificationCompat.Builder(context, KANAAL)
                .setSmallIcon(R.drawable.ic_melding)
                .setColor(0xFF0E4A52.toInt())
                .setContentTitle(m.titel)
                .setContentText(m.tekst)
                .setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(context, m.id.hashCode(), doel, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
                .build()
            try {
                NotificationManagerCompat.from(context).notify(m.id.hashCode(), n)
            } catch (_: SecurityException) {
            }
        }
    }
}
