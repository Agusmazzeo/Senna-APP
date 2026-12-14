ADB := /Users/E67244/Library/Android/sdk/platform-tools/adb
DEVICE := RFCX11DEFAX
PACKAGE := com.senna.vehiclecapture
NODE := $(HOME)/.nvm/versions/node/v22.15.0/bin/node
NPX  := $(HOME)/.nvm/versions/node/v22.15.0/bin/npx
EAS  := $(HOME)/.nvm/versions/node/v22.15.0/bin/eas

export JAVA_HOME := /Applications/Android Studio.app/Contents/jbr/Contents/Home
export ANDROID_HOME := /Users/E67244/Library/Android/sdk
export PATH := $(HOME)/.nvm/versions/node/v22.15.0/bin:$(ANDROID_HOME)/platform-tools:$(PATH)

# JS-layer error filter — catches React Native / Reanimated / OOM errors,
# excludes camera HAL noise (CamX, ChiX, Unihal, CameraService, IQMod).
JS_ERRORS := ReactNativeJS|Worklets|TypeError|ReferenceError|Cannot read|OutOfMemoryError|FATAL|AndroidRuntime|LOG

.PHONY: run run-debug dev watch build build-debug-dev build-dev logs reload restart \
        eas-login eas-setup eas-build-dev eas-build-preview eas-build-prod \
        eas-update eas-submit-android eas-open

# Day-to-day: set up port tunnels, launch the dev build, then start Metro.
# Fast Refresh is automatic — press 'r' in this terminal to force a full reload.
run:
	$(ADB) start-server
	$(ADB) -s $(DEVICE) reverse tcp:8081 tcp:8081
	$(ADB) -s $(DEVICE) reverse tcp:8080 tcp:8080
	$(ADB) -s $(DEVICE) reverse tcp:8000 tcp:8000
	$(ADB) -s $(DEVICE) shell am start -n $(PACKAGE)/.MainActivity
	EXPO_PUBLIC_APP_ENV=development $(HOME)/.nvm/versions/node/v22.15.0/bin/node \
		$(HOME)/.nvm/versions/node/v22.15.0/bin/npx expo start --host localhost

# Metro in background + JS-only logcat in foreground.
# Fast Refresh fires automatically on file save.  Press Ctrl-C to stop both.
run-debug:
	$(ADB) start-server
	$(ADB) -s $(DEVICE) reverse tcp:8081 tcp:8081
	$(ADB) -s $(DEVICE) reverse tcp:8080 tcp:8080
	$(ADB) -s $(DEVICE) reverse tcp:8000 tcp:8000
	$(ADB) -s $(DEVICE) shell am start -n $(PACKAGE)/.MainActivity
	EXPO_PUBLIC_APP_ENV=development $(HOME)/.nvm/versions/node/v22.15.0/bin/node \
		$(HOME)/.nvm/versions/node/v22.15.0/bin/npx expo start --host localhost & \
	$(ADB) -s $(DEVICE) logcat -v time | grep --line-buffered -E "$(JS_ERRORS)" \
		| grep --line-buffered -v "CamX\|ChiX\|Unihal\|CameraService\|CameraDevice\|IQMod\|SemWifi\|CameraManager"

# Alias for run-debug
dev: run-debug

# Watch JS errors only — use alongside a separate 'make run' terminal.
watch:
	$(ADB) -s $(DEVICE) logcat -v time | grep --line-buffered -E "$(JS_ERRORS)" \
		| grep --line-buffered -v "CamX\|ChiX\|Unihal\|CameraService\|CameraDevice\|IQMod\|SemWifi\|CameraManager"

# Full native rebuild + install debug (run once after adding native deps)
build:
	$(NODE) $(NPX) expo run:android --device $(DEVICE)

# Debug build against development env URLs (Metro session, remote APIs)
build-debug-dev:
	EXPO_PUBLIC_APP_ENV=development $(NODE) $(NPX) expo run:android --device $(DEVICE)

# Development build — remote dev server URLs baked in, no Metro needed
build-dev:
	EXPO_PUBLIC_APP_ENV=development $(NODE) $(NPX) expo run:android --device $(DEVICE) --variant release

# Release build — bundles JS into APK with development env URLs, no Metro needed
build-release:
	EXPO_PUBLIC_APP_ENV=development $(NODE) $(NPX) expo run:android --device $(DEVICE) --variant release

# Same as watch but also shows last 50 buffered lines before tailing
logs:
	$(ADB) -s $(DEVICE) logcat -v time -t 50 | grep --line-buffered -E "$(JS_ERRORS)" \
		| grep --line-buffered -v "CamX\|ChiX\|Unihal\|CameraService\|CameraDevice\|IQMod\|SemWifi\|CameraManager"

# Trigger a JS bundle reload without restarting the process
reload:
	$(ADB) -s $(DEVICE) shell input keyevent 82
	@echo "Dev menu opened — tap 'Reload' or press R twice for Fast Refresh"

restart:
	$(ADB) -s $(DEVICE) shell am force-stop $(PACKAGE)
	sleep 2
	$(ADB) -s $(DEVICE) reverse tcp:8081 tcp:8081
	$(ADB) -s $(DEVICE) shell am start -n $(PACKAGE)/.MainActivity

# ─── EAS / Cloud Builds ───────────────────────────────────────────────────────

# One-time: authenticate and link this project to your EAS account.
eas-login:
	$(NODE) $(EAS) login

# One-time: initialise EAS for this project (sets projectId in app.config.ts).
eas-setup:
	$(NODE) $(NPX) eas-cli build:configure

# Build a development client APK (includes dev menu + Fast Refresh over LAN).
# Use this when you add new native dependencies.
eas-build-dev:
	$(NODE) $(EAS) build --platform android --profile development

# Build a release-mode APK for internal sharing (no Metro, self-contained).
# Share the install link with testers after the build completes.
eas-build-preview:
	$(NODE) $(EAS) build --platform android --profile preview

# Build a production AAB for Play Store submission.
eas-build-prod:
	$(NODE) $(EAS) build --platform android --profile production

# Push a JS-only OTA update to all preview/production installs instantly.
# No rebuild needed — only works for JS/asset changes (no native code changes).
eas-update:
	$(NODE) $(EAS) update --auto

# Submit the latest production build to Google Play Internal Track.
# Requires google-service-account.json in project root.
eas-submit-android:
	$(NODE) $(EAS) submit --platform android --profile production --latest

# Open the EAS dashboard for this project in the browser.
eas-open:
	$(NODE) $(NPX) eas-cli project:info
