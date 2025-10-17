# Cordova File Operations Integration Guide

## Overview
This guide explains how to use the `fileHandler.js` module to handle CSV exports and JSON imports/exports in your Cordova-wrapped WER Scoring application.

## Installation

### 1. Install Required Cordova Plugins

Run these commands in your Cordova project directory:

```bash
# Core file system access
cordova plugin add cordova-plugin-file

# File chooser for Android & iOS (RECOMMENDED)
cordova plugin add https://github.com/ihadeed/cordova-filechooser.git

# Optional: Social sharing for better file export experience
cordova plugin add cordova-plugin-x-socialsharing

# Optional: Toast notifications
cordova plugin add cordova-plugin-x-toast

# Device info
cordova plugin add cordova-plugin-device
```

### Alternative File Chooser (if the above doesn't work)

```bash
# Alternative option (returns base64 data)
cordova plugin add cordova-plugin-chooser
```

### 2. Android Permissions

The `config.xml` file already includes necessary permissions:
- `READ_EXTERNAL_STORAGE`
- `WRITE_EXTERNAL_STORAGE` (for Android 12 and below)
- `READ_MEDIA_IMAGES` (for Android 13+)

### 3. Platform-Specific Notes

**Android:**
- Files are saved to the external data directory
- Uses the share sheet to let users choose where to save
- Requires storage permissions (requested automatically)

**iOS:**
- Files are saved to the documents directory
- Can be accessed via iTunes File Sharing
- Uses share sheet for exporting

**Browser (Testing):**
- Falls back to browser download
- Uses file input for imports
- Useful for development and testing

## Usage Examples

### Export CSV (Scoring History)

```javascript
// In your app.js, modify the exportHistoryCSV function:

exportHistoryCSV() {
    const history = this.data.scoringHistory || [];
    
    if (history.length === 0) {
        this.showMessage('No history to export', 'error');
        return;
    }
    
    // Prepare data for CSV
    const csvData = history.map(session => ({
        'Session ID': session.id,
        'Team Number': session.teamNumber,
        'Team Name': session.teamName,
        'Round': session.round,
        'Date': new Date(session.timestamp).toLocaleString(),
        'Final Score': session.finalScore,
        'Tasks Completed': session.tasks ? session.tasks.length : 0,
        'Bonus Points': session.bonusPoints || 0
    }));
    
    // Generate filename with date
    const date = new Date().toISOString().split('T')[0];
    const filename = `wer-scoring-history-${date}.csv`;
    
    // Use fileHandler to export
    window.fileHandler.exportCSV(csvData, filename)
        .then(result => {
            console.log('Export successful:', result);
            if (result.message) {
                this.showMessage(result.message, 'success');
            } else {
                this.showMessage('History exported successfully!', 'success');
            }
        })
        .catch(error => {
            console.error('Export failed:', error);
            this.showMessage('Failed to export: ' + error.message, 'error');
        });
}
```

### Export Single Preset (JSON)

```javascript
// Modify the exportPreset function in app.js:

exportPreset(presetId) {
    const preset = this.data.taskPresets.find(p => p.id === presetId);
    
    if (!preset) {
        this.showMessage('Preset not found', 'error');
        return;
    }
    
    // Prepare export data
    const exportData = {
        name: preset.name,
        description: preset.description || '',
        tasks: preset.tasks.map(task => ({
            id: task.id,
            name: task.name,
            description: task.description,
            basePoints: task.basePoints,
            objectives: task.objectives,
            bonusRules: task.bonusRules,
            image: task.image // Include base64 image if present
        })),
        version: '1.0',
        exportDate: new Date().toISOString()
    };
    
    const filename = `preset-${preset.name.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.json`;
    
    // Use fileHandler to export
    window.fileHandler.exportJSON(exportData, filename)
        .then(result => {
            console.log('Export successful:', result);
            if (result.message) {
                this.showMessage(result.message, 'success');
            } else {
                this.showMessage('Preset exported successfully!', 'success');
            }
            this.hideModal('exportPresetModal');
        })
        .catch(error => {
            console.error('Export failed:', error);
            this.showMessage('Failed to export: ' + error.message, 'error');
        });
}
```

### Export All Presets (JSON)

```javascript
// Modify the exportAllPresets function:

exportAllPresets() {
    const presets = this.data.taskPresets || [];
    
    if (presets.length === 0) {
        this.showMessage('No presets to export', 'error');
        return;
    }
    
    const exportData = {
        presets: presets.map(preset => ({
            name: preset.name,
            description: preset.description || '',
            tasks: preset.tasks.map(task => ({
                id: task.id,
                name: task.name,
                description: task.description,
                basePoints: task.basePoints,
                objectives: task.objectives,
                bonusRules: task.bonusRules,
                image: task.image
            }))
        })),
        version: '1.0',
        exportDate: new Date().toISOString()
    };
    
    const date = new Date().toISOString().split('T')[0];
    const filename = `wer-all-presets-${date}.json`;
    
    window.fileHandler.exportJSON(exportData, filename)
        .then(result => {
            console.log('Export successful:', result);
            if (result.message) {
                this.showMessage(result.message, 'success');
            } else {
                this.showMessage('All presets exported successfully!', 'success');
            }
            this.hideModal('exportPresetModal');
        })
        .catch(error => {
            console.error('Export failed:', error);
            this.showMessage('Failed to export: ' + error.message, 'error');
        });
}
```

### Import Preset (JSON)

```javascript
// Modify import functions to use fileHandler:

importPresetFromFile() {
    window.fileHandler.importJSON()
        .then(result => {
            console.log('Import successful:', result);
            const presetData = result.data;
            
            // Validate preset data
            if (!presetData.name || !presetData.tasks || !Array.isArray(presetData.tasks)) {
                throw new Error('Invalid preset file format');
            }
            
            // Create new preset
            const newPreset = {
                id: 'preset_' + Date.now(),
                name: presetData.name,
                description: presetData.description || '',
                tasks: presetData.tasks,
                createdAt: Date.now()
            };
            
            this.data.taskPresets.push(newPreset);
            this.saveData();
            
            this.hideModal('importPresetModal');
            this.loadPresetList();
            this.showMessage('Preset imported successfully!', 'success');
        })
        .catch(error => {
            console.error('Import failed:', error);
            this.showMessage('Failed to import: ' + error.message, 'error');
        });
}
```

## Testing

### Browser Testing
The fileHandler automatically detects if you're running in a browser and uses fallback methods:
- CSV export → Downloads file via browser
- JSON export → Downloads file via browser
- JSON import → Uses file input element

### Device Testing
Build and test on actual devices to verify:

```bash
# Build for Android
cordova build android

# Run on Android device
cordova run android

# Build for iOS
cordova build ios

# Run on iOS simulator
cordova run ios
```

## Troubleshooting

### Common Issues

1. **"Cordova file plugin not available"**
   - Make sure `cordova-plugin-file` is installed
   - Check that the app has initialized properly (wait for deviceready event)

2. **"Permission denied" on Android**
   - Ensure permissions are declared in config.xml
   - For Android 6+, permissions are requested at runtime
   - Check device settings → Apps → WER Scoring → Permissions

3. **"File not found" on iOS**
   - Files are saved to the Documents directory
   - Access via Files app or iTunes File Sharing
   - Share sheet is the recommended way to export

4. **Import not working**
   - Verify file is valid JSON
   - Check file format matches expected structure
   - Use browser console to debug JSON parsing errors

### Debug Mode

Enable debug logging in fileHandler:

```javascript
// In fileHandler.js, logs are already present
// Check browser console or device logs:

// Android
adb logcat | grep "FileHandler"

// iOS (in Xcode)
// View device logs in Window → Devices and Simulators
```

## File Locations

### Android
- External Data Directory: `/sdcard/Android/data/com.wer.scoring/files/`
- Internal: `/data/data/com.wer.scoring/files/`

### iOS
- Documents Directory: `Application/Documents/`
- Accessible via iTunes File Sharing

### Browser
- Downloads folder (user's default download location)

## Security Considerations

1. **Data Validation**: Always validate imported JSON data
2. **File Size Limits**: Be aware of device storage limits
3. **Permissions**: Only request necessary permissions
4. **User Privacy**: Don't export sensitive data without user consent

## Advanced Features

### Custom File Locations

You can modify `fileHandler.js` to use different directories:

```javascript
// For public downloads folder (Android)
const directoryEntry = cordova.file.externalRootDirectory + 'Download/';

// For app-specific folder (iOS)
const directoryEntry = cordova.file.documentsDirectory + 'Exports/';
```

### Progress Indication

For large files, add progress indicators:

```javascript
exportCSV(data, filename) {
    // Show loading indicator
    this.showLoading('Exporting...');
    
    return window.fileHandler.exportCSV(data, filename)
        .then(result => {
            this.hideLoading();
            // Handle success
        })
        .catch(error => {
            this.hideLoading();
            // Handle error
        });
}
```

### Batch Operations

Export multiple files:

```javascript
async exportAll() {
    try {
        // Export history
        await this.exportHistoryCSV();
        
        // Export all presets
        await this.exportAllPresets();
        
        this.showMessage('All data exported successfully!', 'success');
    } catch (error) {
        this.showMessage('Export failed: ' + error.message, 'error');
    }
}
```

## Support

For more information:
- Cordova File Plugin: https://cordova.apache.org/docs/en/latest/reference/cordova-plugin-file/
- File Chooser Plugin: https://github.com/iampossible/Cordova-Plugin-FileChooser
- Social Sharing: https://github.com/EddyVerbruggen/SocialSharing-PhoneGap-Plugin

