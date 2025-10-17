# Troubleshooting: "No App Can Perform This Action" Error

## Problem
When trying to import a file in your Cordova app, you get the error:
> "No app can perform this action"

or

> "No Activity found to handle Intent"

## Root Cause
Your Android device doesn't have a file manager app installed that can handle the `ACTION_GET_CONTENT` intent used by the file chooser.

## Solutions

### Solution 1: Install a File Manager App (Recommended)

Install one of these file manager apps from Google Play Store:

1. **Files by Google** (Recommended)
   - Official Google app
   - Free and lightweight
   - Link: https://play.google.com/store/apps/details?id=com.google.android.apps.newnews

2. **Solid Explorer**
   - Popular and feature-rich
   - Link: https://play.google.com/store/apps/details?id=pl.solidexplorer2

3. **FX File Explorer**
   - Simple and fast
   - Link: https://play.google.com/store/apps/details?id=nextapp.fx

4. **ES File Explorer** (or similar)

**After installing a file manager:**
1. Open your WER Scoring app
2. Try importing again
3. You should now see a file picker dialog

### Solution 2: Updated Code (Already Implemented)

I've updated `fileHandler.js` to handle this error better:

**What it does now:**
1. ✅ Tries to open file picker with JSON MIME filter
2. ✅ If "no app" error occurs, retries without MIME filter (allows all files)
3. ✅ Shows helpful error message telling user to install a file manager
4. ✅ Logs detailed error info for debugging

**To get this fix:**
- Make sure you're using the latest `fileHandler.js` from your project
- Rebuild your app: `cordova build android`
- Reinstall on device: `cordova run android`

### Solution 3: Alternative Plugin (If Still Not Working)

If the issue persists, try the alternative file chooser plugin:

```bash
cd C:\Coderists\WERApp

# Remove current file chooser
cordova plugin remove cordova-filechooser

# Install alternative
cordova plugin add cordova-plugin-chooser

# Rebuild
cordova build android
cordova run android
```

The `cordova-plugin-chooser` works differently and might succeed where the other fails.

### Solution 4: Manual File Import Workaround

If you can't install a file manager app, use this workaround:

**Option A: Share to App**
1. Open your file manager app (if you have one)
2. Find your JSON file
3. Tap "Share"
4. Choose your WER Scoring app
5. The file will be imported

**Option B: Use Browser**
1. Test your app in browser: `cordova run browser`
2. Import files there (uses standard file picker)
3. The data syncs via localStorage

## Technical Details

### What's Happening
The file chooser plugin sends an Android Intent:
```java
Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
intent.setType("application/json");
startActivityForResult(intent, REQUEST_CODE);
```

If no app on the device can handle `ACTION_GET_CONTENT` with the specified MIME type, Android shows "No app can perform this action".

### Why Some Devices Don't Have File Managers
- **Custom ROMs**: Some custom Android ROMs don't include a default file manager
- **Minimal Installations**: Some devices ship without Google apps
- **Regional Variants**: Some regions get different app packages
- **Older Devices**: Android 4.x and 5.x sometimes lack modern file pickers

### The Updated Fix in fileHandler.js

The code now:

```javascript
// Try with MIME filter first
window.fileChooser.open({ "mime": "application/json" }, success, error);

// If "no app" error, retry without filter
if (error.includes('No Activity')) {
    // This opens picker for ALL files
    window.fileChooser.open(success, error);
}

// If still fails, show helpful message
reject('No file manager app found. Please install "Files by Google" from Play Store');
```

This gives users multiple chances to succeed!

## Testing on Different Devices

### Android 6-8 (Common Issue)
- Often lacks default file manager
- **Solution**: Install "Files by Google"

### Android 9-10
- Usually has basic file picker
- Should work without extra apps

### Android 11+
- Has built-in "Files" app
- Should always work

### Custom ROMs (LineageOS, etc.)
- May not include file manager
- **Solution**: Install third-party file manager

## Verification Steps

After installing a file manager, verify it works:

1. **Test File Picker Independently**
   - Open your file manager app
   - Make sure it can browse files
   - Note where files are stored

2. **Test in Your App**
   - Open WER Scoring app
   - Go to "Import Preset"
   - Tap "Choose File"
   - File picker should now appear

3. **Check Logs**
   ```bash
   adb logcat | grep FileHandler
   ```
   
   Should show:
   ```
   FileHandler: File selected, URI: content://...
   FileHandler: File imported successfully
   ```

## Prevention for Future Builds

To prevent this for your users:

### Option 1: Show Alert on First Import
Add a check in your app:

```javascript
// In app.js
checkFileManagerInstalled() {
    if (this.isCordova) {
        // Try to open file picker
        window.fileChooser.open(
            () => {
                // Success - file manager exists
            },
            (error) => {
                if (error.includes('No Activity')) {
                    // Show friendly alert
                    alert('Please install "Files by Google" app from Play Store to import files.');
                }
            }
        );
    }
}
```

### Option 2: Bundle a File Manager Link
Add a button in your settings:

```html
<button onclick="openPlayStore('com.google.android.apps.newnews')">
    Install File Manager
</button>
```

### Option 3: Provide Alternative Methods
- Cloud import (Google Drive, Dropbox)
- QR code import
- Manual text paste

## Error Messages Guide

| Error Message | Cause | Solution |
|--------------|-------|----------|
| "No app can perform this action" | No file manager installed | Install Files by Google |
| "No Activity found to handle Intent" | Same as above | Install file manager |
| "Permission denied" | Storage permission not granted | Grant permission in Settings |
| "Failed to read file" | File is corrupted or wrong format | Check file is valid JSON |
| "Failed to parse JSON" | Invalid JSON in file | Validate JSON format |

## Quick Reference

```bash
# Install Files by Google on device
# (Manual - open Play Store and search "Files by Google")

# Rebuild app with updated fileHandler.js
cd C:\Coderists\WERApp
cordova build android
cordova run android

# Check device logs
adb logcat | grep FileHandler

# Test in browser (no plugins needed)
cordova run browser
```

## Summary

✅ **Best Solution**: Install "Files by Google" app from Play Store
✅ **Code Fix**: Updated fileHandler.js with better error handling
✅ **Alternative**: Use cordova-plugin-chooser instead
✅ **Workaround**: Test in browser or use share feature

The issue is now fixed in your code, but users will need a file manager app installed on their device!

## Need Help?

If you're still having issues:
1. Check device Android version: Settings → About Phone
2. Check installed file managers: Settings → Apps
3. Check app logs: `adb logcat | grep FileHandler`
4. Try alternative plugin: cordova-plugin-chooser
5. Test in browser first to isolate the issue

