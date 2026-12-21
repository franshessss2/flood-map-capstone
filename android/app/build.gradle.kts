plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val ppfmMode = providers.gradleProperty("PPFM_MODE")
    .orElse(providers.environmentVariable("PPFM_MODE"))
    .orElse("maintenance")
    .get()
require(ppfmMode == "maintenance" || ppfmMode == "deployed") {
    "PPFM_MODE must be either maintenance or deployed; received: $ppfmMode"
}

android {
    namespace = "com.ppfm.floodmap"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.ppfm.floodmap"
        minSdk = 26
        targetSdk = 35
        versionCode = 7
        versionName = "1.1.3"
        buildConfigField("String", "PPFM_MODE", "\"$ppfmMode\"")
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
    }

    packaging {
        resources.excludes += "/META-INF/{AL2.0,LGPL2.1}"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
}
