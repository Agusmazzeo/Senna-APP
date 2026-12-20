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

.PHONY: dev-local dev-local-senna dev-develop build-develop

# ─── Run with debugger ────────────────────────────────────────────────────────
# These targets use the already-installed debug APK on the phone.
# Metro starts in the background; JS errors stream in the foreground.
# Fast Refresh fires automatically on file save. Press Ctrl-C to stop both.

# local senna-api (localhost:3000) + local catalog (localhost:3001)
dev-local:
	$(ADB) start-server
	$(ADB) -s $(DEVICE) reverse tcp:8081 tcp:8081
	$(ADB) -s $(DEVICE) reverse tcp:8080 tcp:8080
	$(ADB) -s $(DEVICE) reverse tcp:8000 tcp:8000
	$(ADB) -s $(DEVICE) shell am start -n $(PACKAGE)/.MainActivity
	EXPO_PUBLIC_APP_ENV=local $(NODE) $(NPX) expo start --host localhost & \
	$(ADB) -s $(DEVICE) logcat -v time | grep --line-buffered -E "$(JS_ERRORS)" \
		| grep --line-buffered -v "$(JS_IGNORE)"

# local senna-api (localhost:3000) + develop catalog (remote)
dev-local-senna:
	$(ADB) start-server
	$(ADB) -s $(DEVICE) reverse tcp:8081 tcp:8081
	$(ADB) -s $(DEVICE) reverse tcp:8080 tcp:8080
	$(ADB) -s $(DEVICE) reverse tcp:8000 tcp:8000
	$(ADB) -s $(DEVICE) shell am start -n $(PACKAGE)/.MainActivity
	EXPO_PUBLIC_APP_ENV=local-dev-catalog $(NODE) $(NPX) expo start --host localhost & \
	$(ADB) -s $(DEVICE) logcat -v time | grep --line-buffered -E "$(JS_ERRORS)" \
		| grep --line-buffered -v "$(JS_IGNORE)"

# develop senna-api (remote) + develop catalog (remote)
dev-develop:
	$(ADB) start-server
	$(ADB) -s $(DEVICE) reverse tcp:8081 tcp:8081
	$(ADB) -s $(DEVICE) reverse tcp:8080 tcp:8080
	$(ADB) -s $(DEVICE) reverse tcp:8000 tcp:8000
	$(ADB) -s $(DEVICE) shell am start -n $(PACKAGE)/.MainActivity
	EXPO_PUBLIC_APP_ENV=development $(NODE) $(NPX) expo start --host localhost & \
	$(ADB) -s $(DEVICE) logcat -v time | grep --line-buffered -E "$(JS_ERRORS)" \
		| grep --line-buffered -v "$(JS_IGNORE)"

# ─── Build + install on phone ─────────────────────────────────────────────────

# Full native rebuild + install against develop senna-api + develop catalog.
# Run this after adding native dependencies. Metro starts automatically.
build-develop:
	$(ADB) start-server
	$(ADB) -s $(DEVICE) reverse tcp:8081 tcp:8081
	$(ADB) -s $(DEVICE) reverse tcp:8080 tcp:8080
	$(ADB) -s $(DEVICE) reverse tcp:8000 tcp:8000
	EXPO_PUBLIC_APP_ENV=development $(NODE) $(NPX) expo run:android --device $(DEVICE)

