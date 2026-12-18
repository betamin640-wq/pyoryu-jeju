import java.util.Properties

plugins {
    id("com.android.application")
}

// 서명 정보는 코드에 넣지 않아요.
//  - GitHub Actions: 저장소 Secrets(ANDROID_KEYSTORE_BASE64 등)를 환경 변수로 받아요.
//  - 내 컴퓨터: android-app/keystore.properties (git 제외 파일)를 읽어요.
val ksProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun secret(env: String, prop: String): String? = System.getenv(env)?.takeIf { it.isNotBlank() } ?: ksProps.getProperty(prop)

val storePath = secret("KEYSTORE_FILE", "storeFile")
val hasRelease = storePath != null && file(storePath).exists()

android {
    namespace = "app.pyoryu.jeju"
    compileSdk = 34

    defaultConfig {
        applicationId = "app.pyoryu.jeju"
        minSdk = 26
        targetSdk = 34
        versionCode = (System.getenv("VERSION_CODE") ?: "1").toInt()
        versionName = "1.0"
    }

    signingConfigs {
        if (hasRelease) {
            create("release") {
                storeFile = file(storePath!!)
                storeType = "pkcs12"
                storePassword = secret("KEYSTORE_PASSWORD", "storePassword")
                keyAlias = secret("KEY_ALIAS", "keyAlias")
                keyPassword = secret("KEY_PASSWORD", "keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // 서명 키가 없으면(처음 시험할 때) 안드로이드 기본 디버그 키로 서명해서 설치는 되게 해요.
            signingConfig = if (hasRelease) signingConfigs.getByName("release") else signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
