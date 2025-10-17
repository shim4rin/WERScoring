// INTEGRATION CODE SNIPPETS FOR app.js
// Copy and paste these functions into your app.js file to replace the existing implementations

// =============================================================================
// 1. EXPORT CSV - Scoring History
// =============================================================================
// Replace the existing exportHistoryCSV() function with this:

exportHistoryCSV() {
    const history = this.data.scoringHistory || [];
    
    if (history.length === 0) {
        this.showMessage('No history to export', 'error');
        return;
    }
    
    // Prepare data for CSV export
    const csvData = history.map(session => ({
        'Session ID': session.id || '',
        'Team Number': session.teamNumber || '',
        'Team Name': session.teamName || '',
        'Round': session.round || '',
        'Date': session.timestamp ? new Date(session.timestamp).toLocaleString() : '',
        'Final Score': session.finalScore || 0,
        'Tasks Completed': session.tasks ? session.tasks.length : 0,
        'Bonus Points': session.bonusPoints || 0,
        'Notes': session.notes || ''
    }));
    
    // Generate filename with current date
    const date = new Date().toISOString().split('T')[0];
    const filename = `wer-scoring-history-${date}.csv`;
    
    // Show loading message
    this.showMessage('Exporting history...', 'info');
    
    // Use fileHandler to export
    window.fileHandler.exportCSV(csvData, filename)
        .then(result => {
            console.log('CSV Export successful:', result);
            
            // Show appropriate success message based on method used
            if (result.message) {
                this.showMessage(result.message, 'success');
            } else if (result.method === 'cordova-share') {
                this.showMessage('History exported! Choose where to save.', 'success');
            } else {
                this.showMessage('History exported successfully!', 'success');
            }
        })
        .catch(error => {
            console.error('CSV Export failed:', error);
            this.showMessage('Failed to export history: ' + error.message, 'error');
        });
}

// =============================================================================
// 2. EXPORT SINGLE PRESET - JSON
// =============================================================================
// Replace or add this function:

exportPreset(presetId) {
    const preset = this.data.taskPresets.find(p => p.id === presetId);
    
    if (!preset) {
        this.showMessage('Preset not found', 'error');
        return;
    }
    
    console.log('Exporting preset:', preset.name);
    
    // Prepare export data with all preset information
    const exportData = {
        name: preset.name,
        description: preset.description || '',
        tasks: preset.tasks.map(task => ({
            id: task.id,
            name: task.name,
            description: task.description || '',
            basePoints: task.basePoints || 0,
            objectives: task.objectives || [],
            bonusRules: task.bonusRules || [],
            image: task.image || null // Include base64 image if present
        })),
        version: '1.0',
        exportDate: new Date().toISOString(),
        exportedBy: 'WER Scoring App v1.0.0'
    };
    
    // Generate safe filename
    const safeName = preset.name.replace(/[^a-z0-9]/gi, '-').toLowerCase();
    const filename = `preset-${safeName}.json`;
    
    // Show loading message
    this.showMessage('Exporting preset...', 'info');
    
    // Use fileHandler to export JSON
    window.fileHandler.exportJSON(exportData, filename)
        .then(result => {
            console.log('Preset export successful:', result);
            
            if (result.message) {
                this.showMessage(result.message, 'success');
            } else if (result.method === 'cordova-share') {
                this.showMessage('Preset exported! Choose where to save.', 'success');
            } else {
                this.showMessage(`Preset "${preset.name}" exported successfully!`, 'success');
            }
            
            // Close the export modal if it's open
            this.hideModal('exportPresetModal');
        })
        .catch(error => {
            console.error('Preset export failed:', error);
            this.showMessage('Failed to export preset: ' + error.message, 'error');
        });
}

// =============================================================================
// 3. EXPORT ALL PRESETS - JSON
// =============================================================================
// Replace or add this function:

exportAllPresets() {
    const presets = this.data.taskPresets || [];
    
    if (presets.length === 0) {
        this.showMessage('No presets to export', 'error');
        return;
    }
    
    console.log(`Exporting ${presets.length} presets`);
    
    // Prepare export data with all presets
    const exportData = {
        presets: presets.map(preset => ({
            name: preset.name,
            description: preset.description || '',
            tasks: preset.tasks.map(task => ({
                id: task.id,
                name: task.name,
                description: task.description || '',
                basePoints: task.basePoints || 0,
                objectives: task.objectives || [],
                bonusRules: task.bonusRules || [],
                image: task.image || null
            }))
        })),
        totalPresets: presets.length,
        version: '1.0',
        exportDate: new Date().toISOString(),
        exportedBy: 'WER Scoring App v1.0.0'
    };
    
    // Generate filename with date
    const date = new Date().toISOString().split('T')[0];
    const filename = `wer-all-presets-${date}.json`;
    
    // Show loading message
    this.showMessage('Exporting all presets...', 'info');
    
    // Use fileHandler to export JSON
    window.fileHandler.exportJSON(exportData, filename)
        .then(result => {
            console.log('All presets export successful:', result);
            
            if (result.message) {
                this.showMessage(result.message, 'success');
            } else if (result.method === 'cordova-share') {
                this.showMessage(`${presets.length} presets exported! Choose where to save.`, 'success');
            } else {
                this.showMessage(`All ${presets.length} presets exported successfully!`, 'success');
            }
            
            // Close the export modal if it's open
            this.hideModal('exportPresetModal');
        })
        .catch(error => {
            console.error('All presets export failed:', error);
            this.showMessage('Failed to export presets: ' + error.message, 'error');
        });
}

// =============================================================================
// 4. IMPORT SINGLE PRESET - JSON
// =============================================================================
// Replace the existing importPresetFromFile() function with this:

importPresetFromFile() {
    console.log('Starting preset import...');
    
    // Show loading message
    this.showMessage('Opening file picker...', 'info');
    
    // Use fileHandler to import JSON
    window.fileHandler.importJSON()
        .then(result => {
            console.log('Import successful, method:', result.method);
            console.log('Filename:', result.filename);
            
            const presetData = result.data;
            
            // Validate preset data structure
            if (!presetData.name) {
                throw new Error('Invalid preset file: missing name');
            }
            
            if (!presetData.tasks || !Array.isArray(presetData.tasks)) {
                throw new Error('Invalid preset file: missing or invalid tasks array');
            }
            
            if (presetData.tasks.length === 0) {
                throw new Error('Invalid preset file: no tasks found');
            }
            
            // Check if preset with same name already exists
            const existingPreset = this.data.taskPresets.find(p => p.name === presetData.name);
            if (existingPreset) {
                const confirmOverwrite = confirm(
                    `A preset named "${presetData.name}" already exists. Do you want to overwrite it?`
                );
                if (!confirmOverwrite) {
                    this.showMessage('Import cancelled', 'info');
                    return;
                }
                // Remove existing preset
                this.data.taskPresets = this.data.taskPresets.filter(p => p.id !== existingPreset.id);
            }
            
            // Create new preset with imported data
            const newPreset = {
                id: 'preset_' + Date.now(),
                name: presetData.name,
                description: presetData.description || '',
                tasks: presetData.tasks.map(task => ({
                    id: task.id || 'task_' + Date.now() + '_' + Math.random(),
                    name: task.name,
                    description: task.description || '',
                    basePoints: parseInt(task.basePoints) || 0,
                    objectives: Array.isArray(task.objectives) ? task.objectives : [],
                    bonusRules: Array.isArray(task.bonusRules) ? task.bonusRules : [],
                    image: task.image || null
                })),
                createdAt: Date.now(),
                imported: true,
                importDate: Date.now()
            };
            
            // Add to presets
            this.data.taskPresets.push(newPreset);
            
            // Save data
            this.saveData();
            
            // Save to IndexedDB if available
            if (this.idbPut) {
                this.idbPut('taskPresets', newPreset).catch(console.error);
            }
            
            // Close modal and refresh UI
            this.hideModal('importPresetModal');
            this.loadPresetList && this.loadPresetList();
            this.updatePresetStats && this.updatePresetStats();
            
            // Show success message
            this.showMessage(
                `Preset "${presetData.name}" imported successfully with ${newPreset.tasks.length} task(s)!`, 
                'success'
            );
            
            console.log('Preset imported successfully:', newPreset);
        })
        .catch(error => {
            console.error('Import failed:', error);
            
            // User-friendly error messages
            let errorMessage = 'Failed to import preset';
            if (error.message.includes('No file selected')) {
                errorMessage = 'No file was selected';
            } else if (error.message.includes('parse')) {
                errorMessage = 'Invalid JSON file format';
            } else {
                errorMessage = 'Failed to import: ' + error.message;
            }
            
            this.showMessage(errorMessage, 'error');
        });
}

// =============================================================================
// 5. IMPORT PRESET WITH TASKS TO LIBRARY
// =============================================================================
// Replace the existing importPresetWithTasks() function with this:

importPresetWithTasks() {
    console.log('Starting preset import with tasks to library...');
    
    // Show loading message
    this.showMessage('Opening file picker...', 'info');
    
    // Use fileHandler to import JSON
    window.fileHandler.importJSON()
        .then(result => {
            console.log('Import successful, method:', result.method);
            const presetData = result.data;
            
            // Check if it's a multi-preset export or single preset
            const isBulkExport = presetData.presets && Array.isArray(presetData.presets);
            
            if (isBulkExport) {
                // Handle bulk import (all presets)
                return this.importBulkPresets(presetData);
            } else {
                // Handle single preset import with tasks to library
                return this.importSinglePresetWithLibrary(presetData);
            }
        })
        .catch(error => {
            console.error('Import with tasks failed:', error);
            
            let errorMessage = 'Failed to import';
            if (error.message.includes('No file selected')) {
                errorMessage = 'No file was selected';
            } else if (error.message.includes('parse')) {
                errorMessage = 'Invalid JSON file format';
            } else {
                errorMessage = 'Failed to import: ' + error.message;
            }
            
            this.showMessage(errorMessage, 'error');
        });
}

// Helper function for single preset import with library
importSinglePresetWithLibrary(presetData) {
    // Validate data
    if (!presetData.name || !presetData.tasks || !Array.isArray(presetData.tasks)) {
        throw new Error('Invalid preset file format');
    }
    
    let tasksAddedToLibrary = 0;
    
    // Add tasks to library if they don't exist
    presetData.tasks.forEach(task => {
        const existingTask = this.data.taskLibrary.find(t => 
            t.name === task.name || t.id === task.id
        );
        
        if (!existingTask) {
            const libraryTask = {
                id: task.id || 'task_' + Date.now() + '_' + Math.random(),
                name: task.name,
                description: task.description || '',
                basePoints: parseInt(task.basePoints) || 0,
                objectives: task.objectives || [],
                bonusRules: task.bonusRules || [],
                image: task.image || null,
                createdAt: Date.now()
            };
            
            this.data.taskLibrary.push(libraryTask);
            tasksAddedToLibrary++;
        }
    });
    
    // Create preset
    const newPreset = {
        id: 'preset_' + Date.now(),
        name: presetData.name,
        description: presetData.description || '',
        tasks: presetData.tasks,
        createdAt: Date.now(),
        imported: true
    };
    
    this.data.taskPresets.push(newPreset);
    
    // Save data
    this.saveData();
    
    // Update IndexedDB
    if (this.idbPut) {
        this.idbPut('taskPresets', newPreset).catch(console.error);
    }
    if (this.idbBulkPut && tasksAddedToLibrary > 0) {
        this.idbBulkPut('taskLibrary', this.data.taskLibrary).catch(console.error);
    }
    
    // Close modal and refresh UI
    this.hideModal('importPresetModal');
    this.loadPresetList && this.loadPresetList();
    this.updatePresetStats && this.updatePresetStats();
    
    // Show success message
    let message = `Preset "${presetData.name}" imported successfully!`;
    if (tasksAddedToLibrary > 0) {
        message += ` ${tasksAddedToLibrary} new task(s) added to library.`;
    }
    
    this.showMessage(message, 'success');
}

// Helper function for bulk presets import
importBulkPresets(data) {
    let presetsAdded = 0;
    let tasksAddedToLibrary = 0;
    
    // First, add all unique tasks to library
    const allTasks = [];
    data.presets.forEach(presetData => {
        if (presetData.tasks && Array.isArray(presetData.tasks)) {
            allTasks.push(...presetData.tasks);
        }
    });
    
    // Add unique tasks to library
    allTasks.forEach(task => {
        const existingTask = this.data.taskLibrary.find(t => 
            t.name === task.name || t.id === task.id
        );
        
        if (!existingTask) {
            const libraryTask = {
                id: task.id || 'task_' + Date.now() + '_' + Math.random(),
                name: task.name,
                description: task.description || '',
                basePoints: parseInt(task.basePoints) || 0,
                objectives: task.objectives || [],
                bonusRules: task.bonusRules || [],
                image: task.image || null,
                createdAt: Date.now()
            };
            
            this.data.taskLibrary.push(libraryTask);
            tasksAddedToLibrary++;
        }
    });
    
    // Then import all presets
    data.presets.forEach(presetData => {
        if (!presetData.name || !presetData.tasks || !Array.isArray(presetData.tasks)) {
            return; // Skip invalid presets
        }
        
        // Check if preset already exists
        const existingPreset = this.data.taskPresets.find(p => p.name === presetData.name);
        if (existingPreset) {
            console.log('Skipping duplicate preset:', presetData.name);
            return;
        }
        
        const newPreset = {
            id: 'preset_' + Date.now() + '_' + Math.random(),
            name: presetData.name,
            description: presetData.description || '',
            tasks: presetData.tasks,
            createdAt: Date.now(),
            imported: true
        };
        
        this.data.taskPresets.push(newPreset);
        presetsAdded++;
    });
    
    // Save data
    this.saveData();
    
    // Update IndexedDB
    if (this.idbBulkPut) {
        if (presetsAdded > 0) {
            this.idbBulkPut('taskPresets', this.data.taskPresets).catch(console.error);
        }
        if (tasksAddedToLibrary > 0) {
            this.idbBulkPut('taskLibrary', this.data.taskLibrary).catch(console.error);
        }
    }
    
    // Close modal and refresh UI
    this.hideModal('importPresetModal');
    this.loadPresetList && this.loadPresetList();
    this.updatePresetStats && this.updatePresetStats();
    
    // Show success message
    let message = `${presetsAdded} preset(s) imported successfully!`;
    if (tasksAddedToLibrary > 0) {
        message += ` ${tasksAddedToLibrary} task(s) added to library.`;
    }
    
    this.showMessage(message, 'success');
}

// =============================================================================
// USAGE NOTES:
// =============================================================================
// 1. Make sure fileHandler.js is loaded before app.js in index.html
// 2. The fileHandler automatically detects Cordova vs Browser environment
// 3. In browser, it falls back to standard download/file input
// 4. In Cordova, it uses the file system and share sheet
// 5. All functions return promises for better error handling
// 6. File formats are validated before import
// 7. User-friendly error messages are provided
// =============================================================================

