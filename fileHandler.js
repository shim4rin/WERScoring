// File Handler for Cordova - Handles CSV export and JSON import/export
// Works with both Cordova mobile apps and browser environments

class FileHandler {
    constructor() {
        this.isCordova = typeof cordova !== 'undefined' && cordova.platformId !== 'browser';
        this.isReady = false;
        this.fileSystem = null;
        
        // Initialize when device is ready
        if (this.isCordova) {
            document.addEventListener('deviceready', () => {
                this.initialize();
            }, false);
        } else {
            this.isReady = true;
        }
    }
    
    initialize() {
        console.log('FileHandler: Initializing for platform:', cordova.platformId);
        this.isReady = true;
    }
    
    // Export CSV file
    exportCSV(data, filename) {
        return new Promise((resolve, reject) => {
            try {
                // Convert data to CSV format
                const csvContent = this.convertToCSV(data);
                
                if (this.isCordova) {
                    // Use Cordova file system
                    this.exportFileCordova(csvContent, filename, 'text/csv').then(resolve).catch(reject);
                } else {
                    // Use browser download
                    this.exportFileBrowser(csvContent, filename, 'text/csv');
                    resolve({ success: true, method: 'browser' });
                }
            } catch (error) {
                reject(error);
            }
        });
    }
    
    // Export JSON file (for presets)
    exportJSON(data, filename) {
        return new Promise((resolve, reject) => {
            try {
                const jsonContent = JSON.stringify(data, null, 2);
                
                if (this.isCordova) {
                    this.exportFileCordova(jsonContent, filename, 'application/json').then(resolve).catch(reject);
                } else {
                    this.exportFileBrowser(jsonContent, filename, 'application/json');
                    resolve({ success: true, method: 'browser' });
                }
            } catch (error) {
                reject(error);
            }
        });
    }
    
    // Import JSON file (for presets)
    importJSON() {
        return new Promise((resolve, reject) => {
            // Use the same simple file input method for both Cordova and browser
            // This is the same approach that works for image upload
            this.importFileBrowser('*/*', 'text/plain').then(resolve).catch(reject);
        });
    }
    
    // Convert array of objects to CSV
    convertToCSV(data) {
        if (!Array.isArray(data) || data.length === 0) {
            throw new Error('Data must be a non-empty array');
        }
        
        // Get headers from first object
        const headers = Object.keys(data[0]);
        
        // Create CSV header row
        const headerRow = headers.map(h => this.escapeCSVValue(h)).join(',');
        
        // Create CSV data rows
        const dataRows = data.map(row => {
            return headers.map(header => {
                const value = row[header];
                return this.escapeCSVValue(value);
            }).join(',');
        });
        
        // Combine header and data
        return [headerRow, ...dataRows].join('\n');
    }
    
    // Escape CSV values (handle commas, quotes, newlines)
    escapeCSVValue(value) {
        if (value === null || value === undefined) {
            return '';
        }
        
        const stringValue = String(value);
        
        // If value contains comma, quote, or newline, wrap in quotes and escape quotes
        if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
            return '"' + stringValue.replace(/"/g, '""') + '"';
        }
        
        return stringValue;
    }
    
    // Export file using Cordova File Plugin
    exportFileCordova(content, filename, mimeType) {
        return new Promise((resolve, reject) => {
            if (!window.cordova || !window.cordova.file) {
                reject(new Error('Cordova file plugin not available'));
                return;
            }
            
            // Determine the appropriate directory based on platform
            const directoryEntry = cordova.platformId === 'ios' 
                ? cordova.file.documentsDirectory 
                : cordova.file.externalDataDirectory || cordova.file.dataDirectory;
            
            console.log('FileHandler: Writing to directory:', directoryEntry);
            
            window.resolveLocalFileSystemURL(directoryEntry, (dir) => {
                // Create or get the file
                dir.getFile(filename, { create: true, exclusive: false }, (fileEntry) => {
                    // Create a FileWriter object for our FileEntry
                    fileEntry.createWriter((fileWriter) => {
                        fileWriter.onwriteend = () => {
                            console.log('FileHandler: File written successfully:', fileEntry.nativeURL);
                            
                            // Try to share the file if social sharing plugin is available
                            if (window.plugins && window.plugins.socialsharing) {
                                window.plugins.socialsharing.shareWithOptions({
                                    message: 'Export from WER Scoring App',
                                    subject: filename,
                                    files: [fileEntry.nativeURL]
                                }, 
                                () => {
                                    resolve({ 
                                        success: true, 
                                        method: 'cordova-share',
                                        path: fileEntry.nativeURL 
                                    });
                                }, 
                                (error) => {
                                    console.log('FileHandler: Social sharing not available, file saved at:', fileEntry.nativeURL);
                                    resolve({ 
                                        success: true, 
                                        method: 'cordova-save',
                                        path: fileEntry.nativeURL,
                                        message: 'File saved to: ' + fileEntry.nativeURL
                                    });
                                });
                            } else {
                                resolve({ 
                                    success: true, 
                                    method: 'cordova-save',
                                    path: fileEntry.nativeURL,
                                    message: 'File saved to: ' + fileEntry.nativeURL
                                });
                            }
                        };
                        
                        fileWriter.onerror = (error) => {
                            console.error('FileHandler: Failed to write file:', error);
                            reject(error);
                        };
                        
                        // Write content to file
                        const blob = new Blob([content], { type: mimeType });
                        fileWriter.write(blob);
                    }, reject);
                }, reject);
            }, reject);
        });
    }
    
    // Export file using browser download
    exportFileBrowser(content, filename, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        console.log('FileHandler: Browser download triggered for:', filename);
    }
    
    // DEPRECATED: No longer used - we use HTML input for all platforms now
    // Import file using Cordova File Chooser
    importFileCordova() {
        return new Promise((resolve, reject) => {
            console.log('FileHandler: importFileCordova called');
            console.log('FileHandler: window.fileChooser available?', typeof window.fileChooser);
            console.log('FileHandler: window.chooser available?', typeof window.chooser);
            console.log('FileHandler: isCordova?', this.isCordova);
            
            // Check if fileChooser plugin is available (ihadeed/cordova-filechooser)
            if (window.fileChooser && typeof window.fileChooser.open === 'function') {
                // Don't use MIME filter - most devices don't have apps registered for JSON
                // Instead, let user pick ANY file and we'll validate it's JSON when reading
                console.log('FileHandler: Opening file picker for all files (no MIME filter)...');
                
                try {
                    window.fileChooser.open((uri) => {
                    console.log('FileHandler: File selected, URI:', uri);
                    
                    // Read the file using the URI
                    this.readFileFromUri(uri)
                        .then(content => {
                            try {
                                // Validate it's JSON
                                const data = JSON.parse(content);
                                // Extract filename from URI
                                const filename = uri.split('/').pop() || 'unknown';
                                resolve({
                                    data: data,
                                    filename: filename,
                                    method: 'cordova-filechooser'
                                });
                            } catch (error) {
                                reject(new Error('Invalid JSON file. Please select a valid preset file.'));
                            }
                        })
                        .catch(error => {
                            reject(new Error('Failed to read file: ' + error.message));
                        });
                }, (error) => {
                    console.log('FileHandler: File chooser error:', error);
                    console.log('FileHandler: Error type:', typeof error);
                    console.log('FileHandler: Error string:', error ? error.toString() : 'null');
                    
                    // User cancelled or error occurred
                    if (error && error !== 'canceled' && error !== 'Selection cancelled.') {
                        // Provide helpful error message
                        let errorMsg = 'File picker error: ';
                        if (error.toString().includes('No Activity') || 
                            error.toString().includes('no app') ||
                            error.toString().includes('perform this action')) {
                            errorMsg = 'No file manager found. Please install a file manager app (like "Files by Google") and try again.';
                        } else {
                            errorMsg += error;
                        }
                        reject(new Error(errorMsg));
                    } else {
                        reject(new Error('No file selected'));
                    }
                });
                } catch (error) {
                    console.error('FileHandler: Exception calling fileChooser.open:', error);
                    reject(new Error('Failed to open file picker: ' + error.message));
                }
            }
            // Fallback to chooser plugin (cordova-plugin-chooser)
            else if (window.chooser) {
                // Also no MIME filter for chooser plugin
                window.chooser.getFile(null, (file) => {
                    if (file && file.data) {
                        try {
                            // For base64 encoded data
                            const content = atob(file.data);
                            const data = JSON.parse(content);
                            resolve({
                                data: data,
                                filename: file.name || 'unknown',
                                method: 'cordova-chooser'
                            });
                        } catch (error) {
                            reject(new Error('Invalid JSON file. Please select a valid preset file.'));
                        }
                    } else {
                        reject(new Error('No file selected'));
                    }
                }, reject);
            }
            // Fallback to browser-style file input
            else {
                console.error('FileHandler: No file chooser plugin available!');
                console.log('FileHandler: Cordova available?', typeof cordova);
                console.log('FileHandler: Platform:', this.isCordova ? cordova.platformId : 'browser');
                
                // Show alert on mobile to help diagnose
                if (this.isCordova) {
                    alert('DEBUG: No file chooser plugin found!\n' +
                          'fileChooser: ' + typeof window.fileChooser + '\n' +
                          'chooser: ' + typeof window.chooser + '\n' +
                          'Platform: ' + cordova.platformId);
                    reject(new Error('File chooser plugin not installed. Please install: cordova plugin add https://github.com/ihadeed/cordova-filechooser.git'));
                } else {
                    console.warn('FileHandler: Falling back to browser method');
                    this.importFileBrowser('*/*', 'text/plain').then(resolve).catch(reject);
                }
            }
        });
    }
    
    // DEPRECATED: No longer used - HTML input handles file reading directly
    // Helper method to read file from URI
    readFileFromUri(uri) {
        return new Promise((resolve, reject) => {
            // Use Cordova File plugin to read the file
            window.resolveLocalFileSystemURL(uri, (fileEntry) => {
                fileEntry.file((file) => {
                    const reader = new FileReader();
                    
                    reader.onloadend = () => {
                        resolve(reader.result);
                    };
                    
                    reader.onerror = (error) => {
                        reject(new Error('Failed to read file: ' + error));
                    };
                    
                    reader.readAsText(file);
                }, (error) => {
                    reject(new Error('Failed to get file: ' + error));
                });
            }, (error) => {
                reject(new Error('Failed to resolve file URI: ' + error));
            });
        });
    }
    
    // Import file using HTML file input (works in both browser AND Cordova!)
    // This is the same reliable method used for image upload
    importFileBrowser(accept, mimeType) {
        return new Promise((resolve, reject) => {
            const input = document.createElement('input');
            input.type = 'file';
            // Accept all files - we'll validate JSON after reading
            input.accept = accept || '*/*';
            
            input.onchange = (event) => {
                const file = event.target.files[0];
                if (!file) {
                    reject(new Error('No file selected'));
                    return;
                }
                
                const reader = new FileReader();
                reader.onload = (e) => {
                    try {
                        // Validate it's valid JSON
                        const data = JSON.parse(e.target.result);
                        resolve({
                            data: data,
                            filename: file.name,
                            method: this.isCordova ? 'cordova' : 'browser'
                        });
                    } catch (error) {
                        reject(new Error('Invalid JSON file. Please select a valid preset file.'));
                    }
                };
                reader.onerror = () => reject(new Error('Failed to read file'));
                reader.readAsText(file);
            };
            
            input.click();
        });
    }
    
    // Show a toast message (utility function)
    showToast(message, duration = 3000) {
        if (this.isCordova && window.plugins && window.plugins.toast) {
            window.plugins.toast.show(message, duration, 'bottom');
        } else {
            // Browser fallback
            const toast = document.createElement('div');
            toast.style.cssText = `
                position: fixed;
                bottom: 20px;
                left: 50%;
                transform: translateX(-50%);
                background: rgba(0,0,0,0.8);
                color: white;
                padding: 12px 24px;
                border-radius: 6px;
                z-index: 10000;
                font-family: Arial, sans-serif;
                font-size: 14px;
            `;
            toast.textContent = message;
            document.body.appendChild(toast);
            
            setTimeout(() => {
                toast.remove();
            }, duration);
        }
    }
}

// Create global instance
window.fileHandler = new FileHandler();

