// Cordova compatibility layer for browser testing
// This file provides a mock Cordova environment when running in a browser

(function() {
    'use strict';
    
    // Mock cordova object for browser compatibility
    if (typeof cordova === 'undefined') {
        window.cordova = {
            platformId: 'browser',
            version: '9.0.0'
        };
        
        // Mock device object
        window.device = {
            cordova: '9.0.0',
            model: 'Browser',
            platform: 'Browser',
            uuid: 'browser-uuid-' + Math.random().toString(36).substr(2, 9),
            version: '1.0.0',
            manufacturer: 'Browser',
            isVirtual: false,
            serial: 'browser-serial'
        };
        
        // Mock navigator.app for back button handling
        if (!window.navigator.app) {
            window.navigator.app = {
                exitApp: function() {
                    if (confirm('Are you sure you want to exit the application?')) {
                        window.close();
                    }
                }
            };
        }
        
        // Mock file system for import/export functionality
        window.requestFileSystem = window.requestFileSystem || function(type, size, successCallback, errorCallback) {
            // Mock implementation - in real Cordova this would use the file system
            if (successCallback) {
                successCallback({
                    root: {
                        getFile: function(path, options, success, error) {
                            // Mock file creation
                            if (success) {
                                success({
                                    createWriter: function(success, error) {
                                        if (success) {
                                            success({
                                                write: function(data) {
                                                    // In browser, trigger download
                                                    const blob = new Blob([data], { type: 'text/plain' });
                                                    const url = URL.createObjectURL(blob);
                                                    const a = document.createElement('a');
                                                    a.href = url;
                                                    a.download = path.split('/').pop();
                                                    a.click();
                                                    URL.revokeObjectURL(url);
                                                }
                                            });
                                        }
                                    }
                                });
                            }
                        }
                    }
                });
            }
        };
        
        // Mock file chooser for import functionality
        window.FileChooser = {
            open: function(success, error) {
                // Create a file input element
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = '.json,.csv';
                input.onchange = function(event) {
                    const file = event.target.files[0];
                    if (file) {
                        const reader = new FileReader();
                        reader.onload = function(e) {
                            if (success) {
                                success({
                                    data: e.target.result,
                                    name: file.name,
                                    type: file.type
                                });
                            }
                        };
                        reader.readAsText(file);
                    }
                };
                input.click();
            }
        };
        
        // Mock social sharing
        window.plugins = window.plugins || {};
        window.plugins.socialsharing = {
            share: function(message, subject, file, url, success, error) {
                // Mock sharing - in browser, just log
                console.log('Sharing:', { message, subject, file, url });
                if (success) success();
            }
        };
        
        // Mock toast notifications
        window.plugins.toast = {
            show: function(message, duration, position) {
                // Create a simple toast notification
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
                }, duration || 3000);
            }
        };
        
        // Mock device ready event
        setTimeout(function() {
            var event = new Event('deviceready');
            document.dispatchEvent(event);
        }, 100);
        
        console.log('Cordova mock environment initialized for browser testing');
    }
})();
