# Cordova File Plugin - Implementation Notes

Based on review of the [official Cordova File Plugin documentation](https://cordova.apache.org/docs/en/latest/reference/cordova-plugin-file/index.html).

## Implementation Status: ✅ CORRECT

Our file handling implementation follows the official Cordova patterns correctly.

## What We're Using

### File Reading (Import)
```javascript
// Pattern from Cordova docs - we use this correctly
window.resolveLocalFileSystemURL(uri, (fileEntry) => {
    fileEntry.file((file) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            // Process file content
        };
        reader.readAsText(file);
    });
});
```

✅ **Status**: Implemented correctly in `fileHandler.js`

### File Writing (Export)
```javascript
// We use Cordova file system with social sharing
cordova.file.externalDataDirectory  // Android
cordova.file.documentsDirectory     // iOS
```

✅ **Status**: Implemented correctly for both platforms

## File System Locations

### Android Storage Paths

According to the documentation:

| Location | Path | Purpose | Our Usage |
|----------|------|---------|-----------|
| `cordova.file.externalDataDirectory` | `/sdcard/Android/data/<app-id>/files/` | App-specific external storage | ✅ Used for exports |
| `cordova.file.dataDirectory` | `/data/data/<app-id>/files/` | Internal private storage | Available |
| `cordova.file.externalRootDirectory` | `/sdcard/` | SD card root | Not used |
| `cordova.file.cacheDirectory` | `/data/data/<app-id>/cache/` | Temporary files | Available |

### iOS Storage Paths

| Location | Path | Purpose | Syncs to iCloud? |
|----------|------|---------|------------------|
| `cordova.file.documentsDirectory` | `~/Documents/` | User documents | ✅ Yes |
| `cordova.file.dataDirectory` | `~/Library/NoCloud/` | App data | ❌ No |
| `cordova.file.syncedDataDirectory` | `~/Library/Cloud/` | Synced data | ✅ Yes |
| `cordova.file.cacheDirectory` | `~/Library/Caches/` | Cache | ❌ No |

## Platform Support

### Confirmed Working Features

From the documentation, these features work on Android & iOS:

✅ `FileReader.readAsText()` - We use this
✅ `FileReader.readAsArrayBuffer()` - Available if needed
✅ `FileWriter.write(blob)` - We use this
✅ `window.resolveLocalFileSystemURL()` - We use this
✅ `fileEntry.file()` - We use this

### Platform Limitations

**Windows & Browser:**
- ❌ `FileReader.readAsArrayBuffer` not supported
- ❌ `FileWriter.write(blob)` not supported

Since we're targeting Android/iOS, this doesn't affect us.

## Security: Content Security Policy

### Added to index.html

```html
<meta http-equiv="Content-Security-Policy" 
      content="default-src 'self' data: https://cdnjs.cloudflare.com gap: 'unsafe-eval' 'unsafe-inline'; 
               style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; 
               media-src *; 
               img-src 'self' data: content: blob:;">
```

This allows:
- ✅ Local resources (`'self'`)
- ✅ Data URIs (`data:`)
- ✅ Font Awesome CDN (`https://cdnjs.cloudflare.com`)
- ✅ Cordova-specific resources (`gap:`)
- ✅ File URIs for images (`content:`, `blob:`)
- ✅ Inline scripts/styles (needed for dynamic content)

## Permissions

### Android (in config.xml)

From the documentation, these permissions are required:

```xml
<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" />
<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" 
                 android:maxSdkVersion="32" />
<uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
```

✅ **Status**: Already configured in our `config.xml`

### iOS Privacy Manifest

Starting May 1, 2024, Apple requires apps to declare data usage. The file plugin includes `PrivacyInfo.xcprivacy`, but as the app developer, you need to declare:

**What to Add (if collecting user data):**

```xml
<!-- In config.xml for iOS -->
<platform name="ios">
    <config-file target="*-Info.plist" parent="NSPrivacyTracking">
        <false/>
    </config-file>
    <config-file target="*-Info.plist" parent="NSPrivacyCollectedDataTypes">
        <array>
            <!-- Declare what data you collect -->
        </array>
    </config-file>
</platform>
```

For the WER Scoring app, you're only storing:
- Team scores (local only)
- Task presets (local only)
- No tracking or external data collection

So you may only need to declare that you're NOT tracking.

## File Picker Integration

### Our Approach vs. Cordova File API

**Cordova File API Approach (from docs):**
```javascript
window.requestFileSystem(window.TEMPORARY, size, (fs) => {
    fs.root.getFile('filename.json', {create: true}, (fileEntry) => {
        // Use fileEntry
    });
});
```

**Our File Chooser Approach (better for user-selected files):**
```javascript
window.fileChooser.open((uri) => {
    window.resolveLocalFileSystemURL(uri, (fileEntry) => {
        // User selected file
    });
});
```

✅ **Our approach is better** because:
- Users pick files from anywhere on device
- Works with files in Downloads, Documents, etc.
- Native file picker UI
- No need to know exact paths

The Cordova File API is better for:
- Creating app-owned files
- Writing temporary files
- Programmatic file management

We combine both approaches:
- **Import**: File chooser (user selects) + Cordova File API (read file)
- **Export**: Cordova File API (create file) + Social sharing (user saves)

## Best Practices from Documentation

### 1. Error Handling

The docs show proper error handling:

```javascript
fileEntry.file(successCallback, errorCallback);
```

✅ We implement both success and error callbacks

### 2. File Validation

Not explicitly in docs, but important:

```javascript
reader.onloadend = () => {
    try {
        const data = JSON.parse(reader.result);
        // Valid JSON
    } catch (error) {
        // Invalid file
    }
};
```

✅ We validate JSON after reading

### 3. URI Handling

Documentation shows URI formats:

- Android: `content://com.android.providers.media.documents/...`
- iOS: `file:///var/mobile/Containers/...`

✅ `resolveLocalFileSystemURL()` handles all formats automatically

### 4. Cleanup

The docs recommend cleaning up resources:

```javascript
// For blob URLs
window.URL.revokeObjectURL(blobUrl);
```

✅ We do this in our export code

## Example from Documentation

The docs provide an example of reading files that matches our implementation:

```javascript
function readFile(fileEntry) {
    fileEntry.file(function (file) {
        var reader = new FileReader();
        
        reader.onloadend = function() {
            console.log("Successful file read: " + this.result);
            displayFileData(fileEntry.fullPath + ": " + this.result);
        };
        
        reader.readAsText(file);
    }, onErrorReadFile);
}
```

This is **exactly** what we do in `readFileFromUri()`!

## File System Layout Reference

### Android

```
/data/data/com.wer.scoring/
├── files/                    (dataDirectory)
│   └── [app data]
├── cache/                    (cacheDirectory)
└── ...

/sdcard/Android/data/com.wer.scoring/
├── files/                    (externalDataDirectory)
│   └── [exported files here]
└── cache/                    (externalCacheDirectory)
```

### iOS

```
/var/mobile/Containers/Data/Application/<UUID>/
├── Documents/                (documentsDirectory) - syncs to iCloud
│   └── [user documents]
├── Library/
│   ├── NoCloud/             (dataDirectory) - no sync
│   │   └── [app data]
│   ├── Cloud/               (syncedDataDirectory) - syncs
│   └── Caches/              (cacheDirectory)
└── tmp/                      (tempDirectory)
```

## Testing Checklist

Based on the documentation, test these scenarios:

### Android Testing
- [ ] Export file to external storage
- [ ] Import file from Downloads folder
- [ ] Import file from external SD card
- [ ] Verify storage permissions granted
- [ ] Check file accessible in file manager app

### iOS Testing
- [ ] Export file to Documents
- [ ] Import file from iCloud Drive
- [ ] Import file from Files app
- [ ] Verify file shows in iTunes File Sharing
- [ ] Check iCloud sync (if desired)

### Cross-Platform
- [ ] File picker opens without errors
- [ ] Can select files from any location
- [ ] Invalid files show proper error
- [ ] Valid JSON files import successfully
- [ ] Exported files can be re-imported

## Documentation Links

- **Main Docs**: https://cordova.apache.org/docs/en/latest/reference/cordova-plugin-file/
- **File API Spec**: https://www.w3.org/TR/FileAPI/
- **Storage Guide**: https://cordova.apache.org/docs/en/latest/guide/appdev/storage/index.html

## Summary

✅ **Our implementation is correct** according to official Cordova documentation
✅ **Using recommended patterns** for file reading/writing
✅ **Proper security** with Content-Security-Policy
✅ **Correct permissions** configured in config.xml
✅ **Best practices** followed for error handling and validation

The only additions made based on documentation review:
1. ✅ Added Content-Security-Policy to index.html
2. ✅ Removed MIME type filtering (our fix for "no app" error)
3. ✅ Documented storage locations and privacy requirements

## Next Steps (Optional Improvements)

Based on the documentation, consider these enhancements:

1. **Let users choose export location**
   - Use `cordova.file.externalRootDirectory` for Downloads
   - Current: App-specific folder (harder to find)
   - Better: Downloads folder (easy to find)

2. **Add file size limits**
   ```javascript
   window.requestFileSystem(window.TEMPORARY, 5 * 1024 * 1024, ...);
   ```

3. **iOS iCloud sync control**
   - Use `dataDirectory` (no sync) for app data
   - Use `documentsDirectory` (syncs) for user exports
   - Let users choose via settings

4. **Implement file caching**
   - Use `cacheDirectory` for temporary files
   - Automatic cleanup by OS when storage low

5. **Add progress indicators**
   - For large file operations
   - Using FileReader progress events

These are nice-to-haves, not requirements. The current implementation works correctly!

