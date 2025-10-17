# Cordova Setup Guide for WER Scoring App

## Prerequisites

Before you begin, make sure you have the following installed:

### Required Software

1. **Node.js and npm** (v14 or higher)
   - Download from: https://nodejs.org/
   - Verify: `node --version` and `npm --version`

2. **Cordova CLI**
   ```bash
   npm install -g cordova
   ```
   - Verify: `cordova --version`

3. **Platform-Specific Tools**

   **For Android:**
   - Java JDK 11 or higher
   - Android Studio (with Android SDK)
   - Set environment variables:
     - `JAVA_HOME` → JDK installation path
     - `ANDROID_HOME` → Android SDK path
     - Add to PATH: `%ANDROID_HOME%\platform-tools` and `%ANDROID_HOME%\tools`

   **For iOS (macOS only):**
   - Xcode (latest version from App Store)
   - Xcode Command Line Tools: `xcode-select --install`
   - CocoaPods: `sudo gem install cocoapods`

## Step-by-Step Setup

### 1. Initialize Cordova Project

Since you already have the web files, you need to create a Cordova wrapper:

```bash
# Navigate to parent directory
cd "C:\Coderists\"

# Create new Cordova project
cordova create WER-Scoring-Cordova com.wer.scoring "WER Scoring"

# This creates a new folder with Cordova structure
```

### 2. Copy Your Web Files

Copy your existing web files into the Cordova `www` folder:

```bash
# Copy files from your current project to Cordova www folder
# From: C:\Coderists\WER Scoring V3 - 1\
# To: C:\Coderists\WER-Scoring-Cordova\www\

# Copy these files:
# - index.html
# - app.js
# - fileHandler.js (new file we created)
# - cordova.js (will be overwritten by Cordova, that's OK)
# - styles.css
# - *.png (images)
```

Or if you want to keep your current folder structure:

```bash
# Navigate to your current folder
cd "C:\Coderists\WER Scoring V3 - 1"

# Initialize Cordova in current directory
# (This will add Cordova files without changing your structure)
cordova create . com.wer.scoring "WER Scoring"
```

### 3. Copy Configuration Files

Copy the files we just created:

```bash
# Make sure these files are in your project root:
# - config.xml (Cordova configuration)
# - package.json (npm dependencies)
# - fileHandler.js (file operations handler)
```

### 4. Add Platforms

Add the platforms you want to build for:

```bash
# For Android
cordova platform add android

# For iOS (macOS only)
cordova platform add ios

# For browser testing
cordova platform add browser
```

### 5. Install Plugins

Install all required Cordova plugins:

```bash
  # Core file system plugin (REQUIRED)
  cordova plugin add cordova-plugin-file

  # Device information
  cordova plugin add cordova-plugin-device

  # File chooser plugins are NO LONGER NEEDED!
  # We now use standard HTML <input type="file"> which works in both browser and Cordova
  # This is the same method used for image upload - simple and reliable!
  
  # Social sharing (IMPORTANT - Required for file export with share dialog!)
  # This plugin lets users choose where to save exported files (Downloads, Drive, Email, etc.)
  cordova plugin add cordova-plugin-x-socialsharing

  # Toast notifications (optional but nice)
  cordova plugin add cordova-plugin-x-toast

  # Status bar (UI)
  cordova plugin add cordova-plugin-statusbar

  # Splash screen (optional)
  cordova plugin add cordova-plugin-splashscreen
  
  # NOTE: cordova-plugin-whitelist is deprecated and NOT needed
  # Whitelist functionality is now built into Cordova core
```

### 6. Verify Plugin Installation

Check that all plugins are installed:

```bash
cordova plugin list
```

You should see something like:
```
cordova-plugin-device 2.1.0 "Device"
cordova-plugin-file 8.0.0 "File"
cordova-plugin-statusbar 4.0.0 "StatusBar"
cordova-plugin-x-socialsharing 6.0.4 "SocialSharing"
cordova-plugin-x-toast 2.7.3 "Toast"
cordova-filechooser 1.0.0 "FileChooser"
```

**Note:** Do NOT install `cordova-plugin-whitelist` - it's deprecated and will cause build errors!

## Building and Testing

### Test in Browser

Test your app in a browser first (good for debugging):

```bash
# Run in browser
cordova run browser

# Or with live reload
cordova run browser --livereload
```

This will open the app in your default browser at `http://localhost:8000`

### Build for Android

```bash
# Build debug APK
cordova build android

# Build release APK (for distribution)
cordova build android --release

# Run on connected device
cordova run android

# Run on emulator
cordova emulate android
```

The APK will be created at:
`platforms/android/app/build/outputs/apk/debug/app-debug.apk`

### Build for iOS

```bash
# Build for iOS
cordova build ios

# Run on simulator
cordova emulate ios

# Run on device (requires Apple Developer account)
cordova run ios
```

## Testing File Operations

### Browser Testing

1. Run the app in browser:
   ```bash
   cordova run browser
   ```

2. Test file operations:
   - Export CSV: Should download file to Downloads folder
   - Export JSON: Should download file to Downloads folder
   - Import JSON: Should open file picker dialog

3. Check browser console for debug messages:
   - Press F12 to open DevTools
   - Look for "FileHandler:" messages

### Android Device Testing

1. Enable Developer Options on your Android device:
   - Go to Settings → About phone
   - Tap "Build number" 7 times
   - Go back to Settings → Developer options
   - Enable "USB debugging"

2. Connect device via USB

3. Run the app:
   ```bash
   cordova run android
   ```

4. Test file operations:
   - Export CSV: Should open share sheet or save to Downloads
   - Export JSON: Should open share sheet
   - Import JSON: Should open file picker

5. View logs:
   ```bash
   adb logcat | grep "FileHandler"
   ```

### iOS Device Testing

1. Connect iPhone/iPad via USB

2. Open Xcode project:
   ```bash
   open platforms/ios/WER\ Scoring.xcworkspace
   ```

3. In Xcode:
   - Select your device as the target
   - Click Run (▶️) button

4. Test file operations:
   - Export: Should open iOS share sheet
   - Import: Should open document picker

## Troubleshooting

### Common Issues

#### 1. "cannot find symbol: class Whitelist" Build Error

**Solution:**
The whitelist plugin is deprecated and causes build errors. Remove it:
```bash
cordova plugin remove cordova-plugin-whitelist
cordova clean
cordova platform remove android
cordova platform add android
cordova build android
```

See `FIX_BUILD_ERROR.md` for detailed instructions.

#### 2. "cordova: command not found"

**Solution:**
```bash
npm install -g cordova
```

#### 3. "Failed to find 'ANDROID_HOME'"

**Solution (Windows):**
1. Open System Environment Variables
2. Add new System Variable:
   - Name: `ANDROID_HOME`
   - Value: `C:\Users\YourName\AppData\Local\Android\Sdk`
3. Edit PATH variable, add:
   - `%ANDROID_HOME%\platform-tools`
   - `%ANDROID_HOME%\tools`

#### 4. "No Java files found that extend CordovaActivity"

**Solution:**
```bash
# Remove and re-add Android platform
cordova platform remove android
cordova platform add android
```

#### 5. File plugin not working

**Solution:**
```bash
# Reinstall file plugin
cordova plugin remove cordova-plugin-file
cordova plugin add cordova-plugin-file

# Rebuild
cordova build android --clean
```

#### 6. "fileChooser is not defined"

**Solution:**
```bash
# Install the correct file chooser plugin
cordova plugin add https://github.com/ihadeed/cordova-filechooser.git

# Or try alternative
cordova plugin add cordova-plugin-chooser

# Rebuild the project
cordova build android
```

#### 7. Android app crashes on file export

**Solution:**
- Check Android version (should be 5.0+)
- Grant storage permissions in Settings → Apps → WER Scoring → Permissions
- Check logs: `adb logcat`

#### 7. iOS file operations not working

**Solution:**
- Check Info.plist has required permissions
- Add to config.xml:
  ```xml
  <edit-config file="*-Info.plist" mode="merge" target="UIFileSharingEnabled">
      <true/>
  </edit-config>
  <edit-config file="*-Info.plist" mode="merge" target="LSSupportsOpeningDocumentsInPlace">
      <true/>
  </edit-config>
  ```

### Debug Mode

Enable verbose logging:

```bash
# For Android
cordova build android --verbose

# View detailed logs
adb logcat | grep -i cordova
```

### Clean Build

If things aren't working, try a clean build:

```bash
# Remove platforms
cordova platform remove android
cordova platform remove ios

# Remove plugins
cordova plugin remove --all

# Clean cache
cordova clean

# Re-add everything
cordova platform add android
cordova plugin add cordova-plugin-file
# ... (add all other plugins)

# Build fresh
cordova build android
```

## File Locations

### Development Files
- Project root: `C:\Coderists\WER Scoring V3 - 1\`
- Web files: `www\`
- Config: `config.xml`
- Plugins: `plugins\`
- Platforms: `platforms\`

### Build Output

**Android:**
- Debug APK: `platforms\android\app\build\outputs\apk\debug\app-debug.apk`
- Release APK: `platforms\android\app\build\outputs\apk\release\app-release.apk`

**iOS:**
- Xcode project: `platforms\ios\WER Scoring.xcworkspace`

### Runtime File Storage

**Android:**
- External storage: `/sdcard/Android/data/com.wer.scoring/files/`
- Downloads: `/sdcard/Download/`

**iOS:**
- Documents: `Application/[UUID]/Documents/`
- Can be accessed via Files app or iTunes

## Next Steps

1. ✅ Install prerequisites (Node.js, Cordova, Android Studio)
2. ✅ Set up Cordova project structure
3. ✅ Copy web files to www folder
4. ✅ Install required plugins
5. ✅ Test in browser
6. ✅ Build for Android/iOS
7. ✅ Test on physical device
8. ✅ Integrate fileHandler.js functions (use integration-snippets.js)
9. ✅ Test file export/import functionality
10. ✅ Build release version

## Additional Resources

- Cordova Documentation: https://cordova.apache.org/docs/en/latest/
- File Plugin: https://cordova.apache.org/docs/en/latest/reference/cordova-plugin-file/
- Android Development: https://developer.android.com/studio
- iOS Development: https://developer.apple.com/xcode/

## Support

If you encounter issues:

1. Check the console/logs for error messages
2. Verify all plugins are installed: `cordova plugin list`
3. Try a clean build: `cordova clean && cordova build`
4. Check platform versions: `cordova platform list`
5. Google the specific error message with "cordova" included

Remember: Most Cordova issues are due to:
- Missing environment variables (ANDROID_HOME, JAVA_HOME)
- Outdated plugins or platform versions
- Permission issues on Android 6+
- Incorrect config.xml settings

