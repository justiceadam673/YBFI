import java.util.Properties

plugins {
    id("com.android.application")
}

// The signing key is kept outside the repository. Without it, only the debug build can be made.
val signing = Properties().apply {
    val file = rootProject.file("keystore.properties")
    if (file.exists()) file.inputStream().use(::load)
}

android {
    namespace = "app.vercel.ybfi"
    compileSdk = 36

    defaultConfig {
        // Never change the id or the signing key: phones would treat the result as a different app.
        applicationId = "app.vercel.ybfi"
        minSdk = 24
        targetSdk = 36
        // Raise both for every APK given to people.
        versionCode = 1
        versionName = "1.0.0"
    }

    signingConfigs {
        if (signing.isNotEmpty()) {
            create("release") {
                storeFile = rootProject.file(signing.getProperty("storeFile"))
                storePassword = signing.getProperty("storePassword")
                keyAlias = signing.getProperty("keyAlias")
                keyPassword = signing.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.findByName("release")
        }
    }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.8.0")
}
