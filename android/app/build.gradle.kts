import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
}

// De sleutel staat bewust niet in de repo. Zie LEESMIJ.md, "Een nieuwe apk maken".
val sleutel = Properties().apply {
    val f = rootProject.file("sleutel.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "nl.jasperkoning.spelkast"
    compileSdk { version = release(37) { minorApiLevel = 2 } }

    defaultConfig {
        applicationId = "nl.jasperkoning.spelkamer"
        minSdk = 26
        targetSdk = 36
        versionCode = 13
        versionName = "1.4.0"
        val server = providers.gradleProperty("spelkastServer").getOrElse("https://spelkast.vercel.app")
        buildConfigField("String", "SERVER", "\"$server\"")
        // Alleen een testserver op je eigen computer mag zonder https.
        manifestPlaceholders["zonderSlot"] = server.startsWith("http://localhost").toString()
        manifestPlaceholders["serverHost"] = server.removePrefix("https://").removePrefix("http://").substringBefore(":")
    }

    // "los" is de apk van de eigen site en wijst zelf op updates. "winkel" is voor F-Droid en de Play Store,
    // die de updates zelf regelen.
    flavorDimensions += "kanaal"
    productFlavors {
        create("los") { dimension = "kanaal"; buildConfigField("Boolean", "UPDATES", "true") }
        create("winkel") { dimension = "kanaal"; buildConfigField("Boolean", "UPDATES", "false") }
    }

    signingConfigs {
        if (sleutel.isNotEmpty()) create("uitgave") {
            storeFile = file(sleutel.getProperty("bestand"))
            storePassword = sleutel.getProperty("wachtwoord")
            keyAlias = sleutel.getProperty("alias")
            keyPassword = sleutel.getProperty("wachtwoord")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (sleutel.isNotEmpty()) signingConfig = signingConfigs.getByName("uitgave")
        }
    }

    buildFeatures { compose = true; buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    testOptions { unitTests { isIncludeAndroidResources = true; all { it.maxHeapSize = "2g"; it.systemProperty("robolectric.graphicsMode", "NATIVE"); it.systemProperty("robolectric.pixelCopyRenderMode", "hardware"); it.outputs.upToDateWhen { false }; it.testLogging { exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL; showStandardStreams = false } } } }
}

dependencies {
    val bom = platform("androidx.compose:compose-bom:2026.12.00")
    implementation(bom)
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.activity:activity-compose:1.13.1")
    implementation("androidx.work:work-runtime-ktx:2.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.11.0")

    testImplementation(bom)
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.18.1")
    testImplementation("androidx.compose.ui:ui-test-junit4")
    testImplementation("androidx.test:core:1.7.0")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
}
