ADB := /Users/E67244/Library/Android/sdk/platform-tools/adb
DEVICE := RFCX11DEFAX
PACKAGE := com.senna.vehiclecapture

export JAVA_HOME := /Applications/Android Studio.app/Contents/jbr/Contents/Home
export ANDROID_HOME := /Users/E67244/Library/Android/sdk
export PATH := $(HOME)/.nvm/versions/node/v22.15.0/bin:$(ANDROID_HOME)/platform-tools:$(PATH)

.PHONY: run build logs restart

# Day-to-day: set up port tunnels and start Metro with hot reload
run:
	$(ADB) -s $(DEVICE) reverse tcp:8081 tcp:8081
	$(ADB) -s $(DEVICE) reverse tcp:8080 tcp:8080
	$(ADB) -s $(DEVICE) reverse tcp:8000 tcp:8000
	$(HOME)/.nvm/versions/node/v22.15.0/bin/node \
		$(HOME)/.nvm/versions/node/v22.15.0/bin/npx expo start --android

# Full native rebuild + install (run once after adding native deps)
build:
	$(HOME)/.nvm/versions/node/v22.15.0/bin/node \
		$(HOME)/.nvm/versions/node/v22.15.0/bin/npx expo run:android --device $(DEVICE)

logs:
	$(ADB) -s $(DEVICE) logcat | grep -E "ReactNativeJS|VideoRecorder|VehicleDetect|CameraError|error|exception"

restart:
	$(ADB) -s $(DEVICE) shell am force-stop $(PACKAGE)
	sleep 2
	$(ADB) -s $(DEVICE) reverse tcp:8081 tcp:8081
	$(ADB) -s $(DEVICE) shell am start -n $(PACKAGE)/.MainActivity
