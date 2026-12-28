ADB     := /Users/E67244/Library/Android/sdk/platform-tools/adb
DEVICE  := RFCX11DEFAX
PACKAGE := com.senna.vehiclecapture
NODE    := $(HOME)/.nvm/versions/node/v22.15.0/bin/node
NPX     := $(HOME)/.nvm/versions/node/v22.15.0/bin/npx
EAS     := $(HOME)/.nvm/versions/node/v22.15.0/bin/eas

export JAVA_HOME    := /Applications/Android Studio.app/Contents/jbr/Contents/Home
export ANDROID_HOME := /Users/E67244/Library/Android/sdk
export PATH         := $(HOME)/.nvm/versions/node/v22.15.0/bin:$(ANDROID_HOME)/platform-tools:$(PATH)

JS_ERRORS := ReactNativeJS|Worklets|TypeError|ReferenceError|Cannot read|OutOfMemoryError|FATAL|AndroidRuntime|LOG
JS_IGNORE := CamX\|ChiX\|Unihal\|CameraService\|CameraDevice\|IQMod\|SemWifi\|CameraManager

.DEFAULT_GOAL := help
.PHONY: help run-dev build-install build-standalone build-release

# ─────────────────────────────────────────────────────────────────────────────
help:
	@echo ""
	@echo "  Senna  —  Android commands"
	@echo ""
	@echo "    make run-dev          Start Metro debugger (requires installed APK)"
	@echo "    make build-install    Full native rebuild + install on device (requires Metro)"
	@echo "    make build-standalone Bundle JS + install debug APK (works without Metro)"
	@echo "    make build-release    Release APK — works standalone, no Metro needed"
	@echo ""
	@echo "  Switch APIs at runtime: Ajustes → Entorno."
	@echo "  Fast Refresh fires on file save. Ctrl-C stops Metro and logcat."
	@echo ""

# ─── run-dev ──────────────────────────────────────────────────────────────────
# Requires the debug APK already installed on the device.
# Forwards all local ports so any API combination works via Ajustes → Entorno.

run-dev:
	$(ADB) start-server
	-lsof -ti tcp:8081 | xargs kill -9 2>/dev/null; true
	$(ADB) -s $(DEVICE) reverse tcp:8081 tcp:8081
	$(ADB) -s $(DEVICE) reverse tcp:3000 tcp:3000
	$(ADB) -s $(DEVICE) reverse tcp:3001 tcp:3001
	$(ADB) -s $(DEVICE) reverse tcp:8080 tcp:8080
	$(ADB) -s $(DEVICE) reverse tcp:9000 tcp:9000
	$(ADB) -s $(DEVICE) shell am force-stop $(PACKAGE)
	EXPO_PUBLIC_APP_ENV=local-dev-catalog $(NODE) $(NPX) expo start --host localhost --dev-client & \
	until nc -z 127.0.0.1 8081 2>/dev/null; do sleep 1; done; \
	$(ADB) -s $(DEVICE) shell am start -a android.intent.action.VIEW \
		-d "senna://?__expo_url=http%3A%2F%2F127.0.0.1%3A8081" $(PACKAGE); \
	$(ADB) -s $(DEVICE) logcat -v time | grep --line-buffered -E "$(JS_ERRORS)" \
		| grep --line-buffered -v "$(JS_IGNORE)"

# ─── build-install ────────────────────────────────────────────────────────────
# Full native rebuild + install. Run after adding native dependencies.

build-install:
	$(ADB) start-server
	$(ADB) -s $(DEVICE) reverse tcp:8081 tcp:8081
	EXPO_PUBLIC_APP_ENV=development $(NODE) $(NPX) expo run:android --device $(DEVICE)

# ─── build-standalone ─────────────────────────────────────────────────────────
# Embeds the JS bundle into the debug APK so it runs without Metro.
# Slower than run-dev but works offline / disconnected from debugger.

build-standalone:
	$(ADB) start-server
	-$(ADB) -s $(DEVICE) uninstall $(PACKAGE)
	cd android && JAVA_HOME="$(JAVA_HOME)" ANDROID_HOME="$(ANDROID_HOME)" \
		EXPO_PUBLIC_APP_ENV=development ./gradlew installRelease \
		-Pandroid.injected.signing.store.file=$(HOME)/.android/debug.keystore \
		-Pandroid.injected.signing.store.password=android \
		-Pandroid.injected.signing.key.alias=androiddebugkey \
		-Pandroid.injected.signing.key.password=android
	$(ADB) -s $(DEVICE) shell am start -n $(PACKAGE)/.MainActivity

# ─── build-release ────────────────────────────────────────────────────────────
# Full release APK — no Metro needed. Requires a release keystore.
# Set KEYSTORE, KEY_ALIAS, KEYSTORE_PASS, KEY_PASS env vars before running.

build-release:
	$(ADB) start-server
	mkdir -p android/app/src/main/assets
	EXPO_PUBLIC_APP_ENV=development $(NODE) $(NPX) react-native bundle \
		--platform android \
		--dev false \
		--entry-file index.ts \
		--bundle-output android/app/src/main/assets/index.android.bundle \
		--assets-dest android/app/src/main/res
	cd android && JAVA_HOME="$(JAVA_HOME)" ./gradlew assembleRelease
	$(ADB) install -r android/app/build/outputs/apk/release/app-release-unsigned.apk
	$(ADB) -s $(DEVICE) shell am start -n $(PACKAGE)/.MainActivity

