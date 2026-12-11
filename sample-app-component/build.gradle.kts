plugins {
    id("java")
}

group = "org.bytechef.sampleapp"
version = "1.0.0"

java {
    toolchain {
        languageVersion.set(JavaLanguageVersion.of(25))
    }
}

repositories {
    mavenCentral()
}

dependencies {
    annotationProcessor("com.google.auto.service:auto-service:1.1.1")

    implementation("com.google.auto.service:auto-service:1.1.1")
    implementation(files("libs/component-api-1.0.jar"))
    implementation(files("libs/definition-api-1.0.jar"))

    testImplementation(platform("org.junit:junit-bom:5.10.0"))
    testImplementation("org.junit.jupiter:junit-jupiter")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

tasks.test {
    useJUnitPlatform()
}

tasks.jar {
    archiveBaseName.set("sample-app-component")
}
