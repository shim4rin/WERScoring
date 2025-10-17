# Cordova File Operations Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         WER Scoring Application                          │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────┐    │
│  │                         index.html                              │    │
│  │  ┌──────────┐  ┌──────────────┐  ┌────────────┐               │    │
│  │  │ cordova  │→ │ fileHandler  │→ │   app.js   │               │    │
│  │  │   .js    │  │    .js       │  │            │               │    │
│  │  └──────────┘  └──────────────┘  └────────────┘               │    │
│  └────────────────────────────────────────────────────────────────┘    │
│                                ↓                                         │
│                    ┌───────────────────────┐                            │
│                    │   fileHandler API     │                            │
│                    │  • exportCSV()        │                            │
│                    │  • exportJSON()       │                            │
│                    │  • importJSON()       │                            │
│                    └───────────────────────┘                            │
│                                ↓                                         │
│                    ┌───────────────────────┐                            │
│                    │  Environment Check    │                            │
│                    │  Cordova or Browser?  │                            │
│                    └───────────────────────┘                            │
│                         ↓              ↓                                 │
│                    Cordova         Browser                               │
└─────────────────────────────────────────────────────────────────────────┘
         ↓                                  ↓
┌────────────────────────┐     ┌──────────────────────────┐
│  Cordova File System   │     │  Browser Fallback        │
│                        │     │                          │
│  ┌──────────────────┐  │     │  ┌────────────────────┐  │
│  │ cordova-plugin-  │  │     │  │ Blob Download      │  │
│  │ file             │  │     │  │ (for export)       │  │
│  └──────────────────┘  │     │  └────────────────────┘  │
│  ┌──────────────────┐  │     │  ┌────────────────────┐  │
│  │ File Chooser     │  │     │  │ File Input Element │  │
│  │ Plugin           │  │     │  │ (for import)       │  │
│  └──────────────────┘  │     │  └────────────────────┘  │
│  ┌──────────────────┐  │     └──────────────────────────┘
│  │ Social Sharing   │  │
│  │ Plugin           │  │
│  └──────────────────┘  │
└────────────────────────┘
         ↓
┌────────────────────────┐
│  Device File System    │
│                        │
│  • Android: External   │
│    Data Directory      │
│  • iOS: Documents Dir  │
│  • Files accessible    │
│    via share sheet     │
└────────────────────────┘
```

## Data Flow Diagrams

### CSV Export Flow

```
User clicks         app.js calls         fileHandler         Result
"Export CSV"        exportCSV()          processes data
      │                   │                    │                │
      │                   │                    │                │
      ├──────────────────→│                    │                │
      │                   │                    │                │
      │                   ├───────────────────→│                │
      │                   │  Pass data array   │                │
      │                   │  and filename      │                │
      │                   │                    │                │
      │                   │                    │ Convert to CSV │
      │                   │                    │ Check Cordova  │
      │                   │                    │                │
      │                   │                    ├───────────────→│
      │                   │                    │                │ Android/iOS:
      │                   │                    │                │ → Save to file
      │                   │                    │                │ → Open share sheet
      │                   │                    │                │
      │                   │                    │                │ Browser:
      │                   │                    │                │ → Download file
      │                   │                    │                │
      │                   │←───────────────────────────────────│
      │                   │  Return success/error              │
      │                   │                                    │
      │←──────────────────│                                    │
      │  Show message                                          │
```

### JSON Import Flow

```
User clicks         app.js calls         fileHandler         File System
"Import Preset"     importJSON()         opens picker
      │                   │                    │                │
      │                   │                    │                │
      ├──────────────────→│                    │                │
      │                   │                    │                │
      │                   ├───────────────────→│                │
      │                   │                    │                │
      │                   │                    │ Check Cordova  │
      │                   │                    │                │
      │                   │                    ├───────────────→│
      │                   │                    │ Open file      │
      │                   │                    │ picker/chooser │
      │                   │                    │                │
      │                   │                    │←───────────────│
      │                   │                    │ User selects   │
      │                   │                    │ file           │
      │                   │                    │                │
      │                   │                    │ Read file      │
      │                   │                    │ Parse JSON     │
      │                   │                    │ Validate       │
      │                   │                    │                │
      │                   │←───────────────────│                │
      │                   │  Return parsed data                │
      │                   │                                    │
      │                   │ Validate structure                 │
      │                   │ Add to app data                    │
      │                   │ Save to storage                    │
      │                   │                                    │
      │←──────────────────│                                    │
      │  Show success                                          │
```

## Plugin Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Cordova Plugins Layer                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  cordova-plugin-file                                    │    │
│  │  • File system access                                   │    │
│  │  • Read/Write files                                     │    │
│  │  • Directory management                                 │    │
│  │  • Works on Android & iOS                               │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  com.megster.cordova.FileChooser (Android)              │    │
│  │  • Opens native file picker                             │    │
│  │  • Returns file URI                                     │    │
│  │  • Android only                                         │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  cordova-plugin-filepath                                │    │
│  │  • Resolves content:// URIs to paths                    │    │
│  │  • Helper for FileChooser                               │    │
│  │  • Android only                                         │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  cordova-plugin-x-socialsharing                         │    │
│  │  • Opens native share sheet                             │    │
│  │  • Share files via any app                              │    │
│  │  • Works on Android & iOS                               │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  cordova-plugin-x-toast (optional)                      │    │
│  │  • Native toast notifications                           │    │
│  │  • Better UX than alerts                                │    │
│  │  • Works on Android & iOS                               │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                    Native Platform Layer                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Android                              iOS                       │
│  ┌─────────────────────────┐         ┌──────────────────────┐  │
│  │ File System             │         │ File System          │  │
│  │ /sdcard/Android/data/   │         │ Documents/           │  │
│  │                         │         │                      │  │
│  │ Storage Permissions     │         │ Automatic access     │  │
│  │ Required (runtime)      │         │                      │  │
│  │                         │         │                      │  │
│  │ Share Intent            │         │ UIActivityView       │  │
│  │ (Share Sheet)           │         │ (Share Sheet)        │  │
│  └─────────────────────────┘         └──────────────────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## File Format Specifications

### CSV Export Format

```
Header Row:
┌──────────┬────────┬───────┬───────┬──────┬────────┬────────┬────────┐
│Session ID│Team No.│Team   │Round  │Date  │Final   │Tasks   │Bonus   │
│          │        │Name   │       │      │Score   │Count   │Points  │
└──────────┴────────┴───────┴───────┴──────┴────────┴────────┴────────┘

Data Rows:
┌──────────┬────────┬───────┬───────┬──────┬────────┬────────┬────────┐
│session_1 │ 101    │Team A │ R1    │10/10 │ 250    │ 5      │ 50     │
│session_2 │ 102    │Team B │ R1    │10/10 │ 300    │ 6      │ 75     │
└──────────┴────────┴───────┴───────┴──────┴────────┴────────┴────────┘

Features:
• Comma-separated values
• Quoted strings if contain commas
• Escaped quotes ("") if contain quotes
• Universal format (Excel, Google Sheets compatible)
```

### JSON Export Format

```json
{
  "name": "Competition Preset",
  "description": "Tasks for 2024 competition",
  "tasks": [
    {
      "id": "task_001",
      "name": "Navigate Maze",
      "description": "Robot must navigate through maze",
      "basePoints": 100,
      "objectives": [
        {
          "id": "obj_1",
          "description": "Reach checkpoint 1",
          "points": 25
        }
      ],
      "bonusRules": [
        {
          "id": "bonus_1",
          "description": "Complete under 60 seconds",
          "points": 50
        }
      ],
      "image": "data:image/png;base64,..." // Optional base64
    }
  ],
  "version": "1.0",
  "exportDate": "2024-10-10T12:00:00.000Z",
  "exportedBy": "WER Scoring App v1.0.0"
}
```

### Bulk Export Format

```json
{
  "presets": [
    {
      "name": "Preset 1",
      "description": "...",
      "tasks": [...]
    },
    {
      "name": "Preset 2",
      "description": "...",
      "tasks": [...]
    }
  ],
  "totalPresets": 2,
  "version": "1.0",
  "exportDate": "2024-10-10T12:00:00.000Z",
  "exportedBy": "WER Scoring App v1.0.0"
}
```

## Platform-Specific Behavior

### Android

```
Export CSV/JSON:
├─ Create file in external data directory
├─ Write content to file
└─ Open share sheet with file
   └─ User chooses where to save
      ├─ Save to Downloads
      ├─ Send via email
      ├─ Save to Google Drive
      └─ Share with another app

Import JSON:
├─ Open file chooser dialog
├─ User selects file
├─ Get file URI (content://)
├─ Resolve to actual path
├─ Read file content
├─ Parse JSON
└─ Return data to app

Permissions Required:
├─ READ_EXTERNAL_STORAGE (Android 5-12)
├─ WRITE_EXTERNAL_STORAGE (Android 5-12)
└─ READ_MEDIA_IMAGES (Android 13+)
```

### iOS

```
Export CSV/JSON:
├─ Create file in Documents directory
├─ Write content to file
└─ Open share sheet with file
   └─ User chooses where to save
      ├─ Save to Files app
      ├─ Send via AirDrop
      ├─ Save to iCloud Drive
      └─ Share with another app

Import JSON:
├─ Open document picker
├─ User selects file
├─ Get file URL
├─ Read file content
├─ Parse JSON
└─ Return data to app

Permissions:
├─ No special permissions needed
└─ Files auto-accessible in Documents/
```

### Browser (Development)

```
Export CSV/JSON:
└─ Create Blob from data
   └─ Trigger browser download
      └─ File saved to Downloads folder

Import JSON:
└─ Create file input element
   └─ User selects file
      └─ Read with FileReader API
         └─ Parse and return data

No Permissions:
└─ Browser handles security automatically
```

## Error Handling Flow

```
┌────────────────────────────────────────────────────────────────┐
│                     Error Handling Chain                        │
└────────────────────────────────────────────────────────────────┘

Try Export/Import
      │
      ├─ File System Error?
      │  └→ "Failed to access file system"
      │
      ├─ Permission Denied?
      │  └→ "Storage permission required"
      │     └→ Prompt user to grant in Settings
      │
      ├─ Invalid Data?
      │  └→ "Invalid file format"
      │     └→ Show specific validation error
      │
      ├─ File Not Found?
      │  └→ "File not found or inaccessible"
      │
      ├─ Parse Error?
      │  └→ "Invalid JSON format"
      │     └→ Show parse error details
      │
      ├─ No File Selected?
      │  └→ "No file was selected"
      │     └→ User cancelled, no error shown
      │
      └─ Success
         └→ Show success message
            └→ Update UI
```

## Integration Points

### In app.js

```javascript
// Export CSV
exportHistoryCSV() {
    window.fileHandler.exportCSV(data, filename)
        .then(result => this.showMessage('Success!'))
        .catch(error => this.showMessage('Error: ' + error.message));
}

// Export JSON
exportPreset(id) {
    window.fileHandler.exportJSON(data, filename)
        .then(result => this.showMessage('Success!'))
        .catch(error => this.showMessage('Error: ' + error.message));
}

// Import JSON
importPreset() {
    window.fileHandler.importJSON()
        .then(result => {
            // result.data contains parsed JSON
            // result.filename contains original filename
            // result.method tells you how it was imported
            this.processImportedData(result.data);
        })
        .catch(error => this.showMessage('Error: ' + error.message));
}
```

## Testing Strategy

```
Development Phase          Device Testing Phase       Production
─────────────────         ────────────────────       ──────────

Browser Testing           Android Testing            Release
├─ Run: cordova          ├─ Build APK               ├─ Build release
│  run browser           ├─ Install on device       ├─ Sign APK
├─ Test export           ├─ Grant permissions       ├─ Test thoroughly
│  (downloads file)      ├─ Test export             ├─ Distribute
├─ Test import           │  (share sheet)           └─ Monitor feedback
│  (file picker)         ├─ Test import
├─ Debug console         │  (file chooser)
└─ Fix issues            ├─ Check logs
                         │  (adb logcat)
iOS Testing              └─ Fix device issues
├─ Build in Xcode
├─ Run on simulator
├─ Test export
│  (share sheet)
├─ Test import
│  (document picker)
└─ Test on device
```

## Performance Considerations

```
Small Files (<1MB)        Medium Files (1-10MB)      Large Files (>10MB)
──────────────           ──────────────────         ──────────────────

✓ Fast processing        ⚠ May take 1-2 seconds     ⚠ Consider async
✓ Instant share          ⚠ Show loading indicator    ⚠ Progress bar
✓ No optimization        ⚠ Consider compression      ⚠ Stream processing
  needed                   (for images)               ⚠ Chunk reading
                         ⚠ Batch operations          ⚠ Background worker

CSV: 100s of rows        CSV: 1000s of rows         CSV: 10000+ rows
JSON: Small presets      JSON: Multiple presets     JSON: Large datasets
```

## Summary

This architecture provides:

✓ Cross-platform compatibility (Android, iOS, Browser)
✓ Seamless integration with existing app
✓ Robust error handling
✓ User-friendly file operations
✓ No breaking changes to existing code
✓ Easy to maintain and extend
✓ Graceful fallbacks for unsupported features
✓ Native platform integration

