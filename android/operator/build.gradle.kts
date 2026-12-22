plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.ppfm.floodmap.operator"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.ppfm.floodmap.operator"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        // These are public client configuration values. The protected deployment token,
        // Cloudflare credentials, and GitHub credentials never appear in this module.
        buildConfigField("String", "SUPABASE_URL", "\"https://lhpshpcdoxcaxpmanosr.supabase.co\"")
        buildConfigField(
            "String",
            "SUPABASE_PUBLISHABLE_KEY",
            "\"sb_publishable_m4s4xgj3KgIVYKEJRTL8qw_J1icwGGb\"",
        )
        buildConfigField(
            "String",
            "OPERATOR_FUNCTION_URL",
            "\"https://lhpshpcdoxcaxpmanosr.supabase.co/functions/v1/operator-control\"",
        )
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
