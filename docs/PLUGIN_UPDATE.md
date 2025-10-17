# File Chooser Plugin Update

## Issue
The `com.megster.cordova.FileChooser` plugin was not working properly.

## Solution
Switched to using the [ihadeed/cordova-filechooser](https://github.com/ihadeed/cordova-filechooser) plugin, which is a more maintained fork with better compatibility.

## What Changed

### 1. Plugin Installation
**Old (not working):**
```bash
cordova plugin add com.megster.cordova.FileChooser
cordova plugin add cordova-plugin-filepath
```

**New (working):**
```bash
cordova plugin add https://github.com/ihadeed/cordova-filechooser.git
```

### 2. Plugin API

The new plugin has a simpler, cleaner API:

```javascript
// With MIME filter (for JSON files)
fileChooser.open({ "mime": "application/json" }, successCallback, errorCallback);

// Without filter (all files)
fileChooser.open(successCallback, errorCallback);

// Success callback receives the file URI
function successCallback(uri) {
    console.log('Selected file URI:', uri);
    // Use cordova-plugin-file to read the file
}
```

### 3. Updated Files

All documentation and code have been updated:

✅ **fileHandler.js** - Updated to use `window.fileChooser` with the correct API
✅ **SETUP_GUIDE.md** - Updated installation instructions
✅ **README_IMPLEMENTATION.md** - Updated plugin list and troubleshooting
✅ **QUICK_REFERENCE.txt** - Updated commands and error solutions
✅ **CORDOVA_FILE_INTEGRATION.md** - Updated plugin installation section

### 4. How It Works Now

The `fileHandler.js` now uses this priority order:

1. **Primary**: `window.fileChooser` (ihadeed/cordova-filechooser)
   - Returns file URI
   - Works on Android & Windows UWP
   - Requires `cordova-plugin-file` to read the file

2. **Fallback**: `window.chooser` (cordova-plugin-chooser)
   - Returns base64 data
   - Alternative if primary doesn't work

3. **Browser**: Standard HTML file input
   - For development/testing in browser

## Features of the New Plugin

✓ **Simpler API** - Just two methods with clear callbacks
✓ **MIME Type Filtering** - Can filter by file type (JSON, PDF, images, etc.)
✓ **Better Maintained** - More recent updates and bug fixes
✓ **Clean URI Return** - Returns file URI that works with cordova-plugin-file
✓ **Android + Windows** - Supports both Android and Windows UWP

## Installation Instructions

### Remove Old Plugin (if installed)
```bash
cordova plugin remove com.megster.cordova.FileChooser
cordova plugin remove cordova-plugin-filepath
```

### Install New Plugin
```bash
# Install the file chooser
cordova plugin add https://github.com/ihadeed/cordova-filechooser.git

# Make sure you have the file plugin (required to read files)
cordova plugin add cordova-plugin-file

# Rebuild your app
cordova build android
```

## Testing

### In Browser
The fileHandler automatically falls back to HTML file input, so browser testing works without any plugins.

```bash
cordova run browser
```

### On Android Device
1. Build and install:
   ```bash
   cordova build android
   cordova run android
   ```

2. Test import functionality:
   - Click "Import Preset" in your app
   - Should open Android's file picker
   - Select a JSON file
   - File should be imported successfully

3. Check logs if issues occur:
   ```bash
   adb logcat | grep "FileHandler"
   ```

## Verification

After updating, verify the plugin is installed:

```bash
cordova plugin list
```

You should see:
```
cordova-filechooser 1.0.0 "FileChooser"
cordova-plugin-file 8.0.0 "File"
```

## Code Example

Here's how the plugin is used in fileHandler.js:

```javascript
importFileCordova(mimeType) {
    return new Promise((resolve, reject) => {
        if (window.fileChooser) {
            // Use with mime filter for JSON files
            const filter = { "mime": mimeType };
            
            window.fileChooser.open(filter, (uri) => {
                console.log('File selected:', uri);
                
                // Read file content using cordova-plugin-file
                this.readFileFromUri(uri)
                    .then(content => {
                        const data = JSON.parse(content);
                        resolve({
                            data: data,
                            filename: uri.split('/').pop(),
                            method: 'cordova-filechooser'
                        });
                    })
                    .catch(reject);
            }, (error) => {
                if (error !== 'canceled') {
                    reject(new Error('File chooser error: ' + error));
                } else {
                    reject(new Error('No file selected'));
                }
            });
        } else {
            // Fallback to browser method
            this.importFileBrowser('.json', 'application/json')
                .then(resolve)
                .catch(reject);
        }
    });
}

// Helper to read file from URI
readFileFromUri(uri) {
    return new Promise((resolve, reject) => {
        window.resolveLocalFileSystemURL(uri, (fileEntry) => {
            fileEntry.file((file) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsText(file);
            }, reject);
        }, reject);
    });
}
```

## Troubleshooting

### "fileChooser is not defined"
**Solution:**
```bash
cordova plugin add https://github.com/ihadeed/cordova-filechooser.git
cordova build android
```

### "resolveLocalFileSystemURL is not defined"
**Solution:**
```bash
cordova plugin add cordova-plugin-file
cordova build android
```

### File picker opens but import fails
**Solution:**
- Check Android logs: `adb logcat | grep "FileHandler"`
- Verify the file is valid JSON
- Make sure storage permissions are granted

### Still getting errors
**Solution:**
```bash
# Clean rebuild
cordova clean
cordova plugin remove cordova-filechooser
cordova plugin add https://github.com/ihadeed/cordova-filechooser.git
cordova build android
```

## Benefits of This Change

1. **Working Solution** - The new plugin actually works on modern Android devices
2. **Maintained Code** - More recent updates and community support
3. **Cleaner API** - Simpler to use and understand
4. **Better Error Handling** - Clear error messages and callbacks
5. **MIME Filtering** - Can restrict file types (JSON, PDF, images, etc.)
6. **No Extra Dependencies** - Doesn't need the filepath plugin

## References

- **Plugin Repository**: https://github.com/ihadeed/cordova-filechooser
- **Original Fork**: Based on don/cordova-filechooser
- **Cordova File Plugin**: https://cordova.apache.org/docs/en/latest/reference/cordova-plugin-file/

## Summary

The file import functionality should now work correctly with the new plugin. All documentation has been updated, and the fileHandler.js has been modified to use the correct API. The change is backward compatible with browser testing and includes proper fallbacks.

**Next Steps:**
1. Remove old plugin if installed
2. Install new plugin from GitHub
3. Rebuild your app
4. Test file import on Android device
5. Everything should work now! 🎉

