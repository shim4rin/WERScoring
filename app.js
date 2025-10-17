// WER Scoring Application - Main JavaScript
class WERScoringApp {
    constructor() {
        this.currentView = 'menu';
        this.data = {
            scoringHistory: [],
            taskPresets: [],
            taskLibrary: [],
            settings: {
                defaultReferee: '',
                defaultScorer: '',
                autoSave: true
            }
        };
        this.db = null; // IndexedDB handle
        this.init();
    }

    init() {
        this.loadData();
        // Fire-and-forget load from IndexedDB; UI will update when ready
        this.loadFromIndexedDB && this.loadFromIndexedDB();
        this.bindEvents();
        this.bindMenuEvents(); // Bind initial menu events
        this.checkCordova();
        this.initDragScroll(); // Initialize drag-to-scroll
        
        // Hide home button on initial load (we're on menu)
        this.showHomeButton(false);
        
        // Make app globally accessible for debugging
        window.app = this;
        console.log('App initialized, use window.app to inspect');
    }

    // Drag-to-Scroll Functionality
    initDragScroll() {
        // Add drag-scroll to all scrollable containers
        document.addEventListener('DOMContentLoaded', () => {
            this.enableDragScroll();
        });
        
        // Re-enable on dynamic content
        const observer = new MutationObserver(() => {
            this.enableDragScroll();
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }

    enableDragScroll() {
        const scrollContainers = [
            '.modal-content',
            '.modal-body',
            '.view-content',
            '.preset-list',
            '.presets-grid',
            '.history-list',
            '.task-list',
            '#taskLibraryList',
            '#presetList',
            '#historyList',
            '.selected-tasks',
            '.objectives-section',
            '.preset-tasks',
            '.menu-container'
        ];

        scrollContainers.forEach(selector => {
            const elements = document.querySelectorAll(selector);
            elements.forEach(element => {
                if (element && !element.dataset.dragScrollEnabled) {
                    this.makeDraggable(element);
                    element.dataset.dragScrollEnabled = 'true';
                }
            });
        });
    }

    makeDraggable(element) {
        let isDown = false;
        let startX, startY;
        let scrollLeft, scrollTop;

        element.classList.add('draggable-scroll');

        element.addEventListener('mousedown', (e) => {
            // Don't interfere with buttons, inputs, or links
            if (e.target.closest('button, a, input, select, textarea')) {
                return;
            }
            
            isDown = true;
            element.classList.add('dragging');
            startX = e.pageX - element.offsetLeft;
            startY = e.pageY - element.offsetTop;
            scrollLeft = element.scrollLeft;
            scrollTop = element.scrollTop;
            e.preventDefault();
        });

        element.addEventListener('mouseleave', () => {
            isDown = false;
            element.classList.remove('dragging');
        });

        element.addEventListener('mouseup', () => {
            isDown = false;
            element.classList.remove('dragging');
        });

        element.addEventListener('mousemove', (e) => {
            if (!isDown) return;
            e.preventDefault();
            const x = e.pageX - element.offsetLeft;
            const y = e.pageY - element.offsetTop;
            const walkX = (x - startX) * 2; // Scroll speed multiplier
            const walkY = (y - startY) * 2;
            element.scrollLeft = scrollLeft - walkX;
            element.scrollTop = scrollTop - walkY;
        });

        // Touch support
        let touchStartX, touchStartY;

        element.addEventListener('touchstart', (e) => {
            if (e.target.closest('button, a, input, select, textarea')) {
                return;
            }
            touchStartX = e.touches[0].pageX;
            touchStartY = e.touches[0].pageY;
            scrollLeft = element.scrollLeft;
            scrollTop = element.scrollTop;
            element.classList.add('dragging');
        }, { passive: true });

        element.addEventListener('touchmove', (e) => {
            if (!touchStartX || !touchStartY) return;
            const touchX = e.touches[0].pageX;
            const touchY = e.touches[0].pageY;
            const walkX = (touchStartX - touchX) * 1.5;
            const walkY = (touchStartY - touchY) * 1.5;
            element.scrollLeft = scrollLeft + walkX;
            element.scrollTop = scrollTop + walkY;
        }, { passive: true });

        element.addEventListener('touchend', () => {
            touchStartX = null;
            touchStartY = null;
            element.classList.remove('dragging');
        }, { passive: true });
    }

    // Data Management
    loadData() {
        try {
            const savedData = localStorage.getItem('werScoringData');
            console.log('Loading data from localStorage, raw data:', savedData);
            if (savedData) {
                const parsedData = JSON.parse(savedData);
                console.log('Parsed data:', parsedData);
                
                // Merge, but do not rely on localStorage for heavy arrays
                this.data = {
                    ...this.data,
                    scoringHistory: parsedData.scoringHistory || this.data.scoringHistory,
                    settings: {
                        ...this.data.settings,
                        ...parsedData.settings
                    }
                };
                console.log('Data after merge:', this.data);
                
                console.log('Data loaded successfully:', this.data);
            } else {
                console.log('No saved data found, using defaults');
            }
        } catch (error) {
            console.error('Error loading data:', error);
            this.showMessage('Error loading saved data', 'error');
        }
    }

    // IndexedDB helpers
    openIndexedDB() {
        return new Promise((resolve, reject) => {
            if (this.db) return resolve(this.db);
            const request = indexedDB.open('WERScoringDB', 2); // Increment version to trigger upgrade
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains('taskLibrary')) {
                    db.createObjectStore('taskLibrary', { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains('taskPresets')) {
                    db.createObjectStore('taskPresets', { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains('scoringHistory')) {
                    db.createObjectStore('scoringHistory', { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains('settings')) {
                    db.createObjectStore('settings', { keyPath: 'key' });
                }
            };
            request.onsuccess = () => {
                this.db = request.result;
                resolve(this.db);
            };
            request.onerror = () => reject(request.error);
        });
    }

    idbGetAll(storeName) {
        return this.openIndexedDB().then(db => new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readonly');
            const store = tx.objectStore(storeName);
            const req = store.getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => reject(req.error);
        }));
    }

    idbPut(storeName, value) {
        return this.openIndexedDB().then(db => new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            const store = tx.objectStore(storeName);
            const req = store.put(value);
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
        }));
    }

    idbBulkPut(storeName, values) {
        return this.openIndexedDB().then(db => new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            const store = tx.objectStore(storeName);
            for (const v of values) store.put(v);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        }));
    }

    async loadFromIndexedDB() {
        try {
            const [tasks, presets, history, settingsData] = await Promise.all([
                this.idbGetAll('taskLibrary'),
                this.idbGetAll('taskPresets'),
                this.idbGetAll('scoringHistory'),
                this.idbGetAll('settings')
            ]);
            if (Array.isArray(tasks) && tasks.length) {
                this.data.taskLibrary = tasks;
            }
            if (Array.isArray(presets) && presets.length) {
                this.data.taskPresets = presets;
            }
            if (Array.isArray(history) && history.length) {
                this.data.scoringHistory = history;
            }
            if (Array.isArray(settingsData) && settingsData.length) {
                // Convert settings array to object
                settingsData.forEach(setting => {
                    if (setting.key && setting.value !== undefined) {
                        this.data.settings[setting.key] = setting.value;
                    }
                });
            }
            // Update UI if we're on presets view
            if (this.currentView === 'taskPresets') {
                this.loadPresetList();
                this.updatePresetStats();
            }
            console.log('Loaded from IndexedDB - history items:', history?.length || 0);
        } catch (e) {
            console.error('Failed to load from IndexedDB', e);
        }
    }
    async saveData() {
        try {
            // Store only lightweight settings in localStorage as backup
            const lightSettings = { settings: this.data.settings };
            localStorage.setItem('werScoringData', JSON.stringify(lightSettings));
            console.log('Settings saved to localStorage');
        } catch (error) {
            console.error('Error saving to localStorage:', error);
        }
    }

    async saveScoreToHistory(scoreRecord) {
        try {
            await this.idbPut('scoringHistory', scoreRecord);
            this.data.scoringHistory.push(scoreRecord);
            console.log('Score saved to IndexedDB successfully');
        } catch (error) {
            console.error('Error saving score to IndexedDB:', error);
            throw error;
        }
    }

    // Event Binding
    bindEvents() {
        // Home button - use event delegation to handle dynamic content
        document.addEventListener('click', (e) => {
            if (e.target.closest('#homeBtn')) {
                console.log('Home button clicked!');
                this.navigateTo('menu');
            }
        });

        // Menu navigation will be handled dynamically in bindMenuEvents()

        // Modal events
        document.getElementById('aboutBtn').addEventListener('click', () => {
            this.showModal('aboutModal');
        });

        document.getElementById('helpBtn').addEventListener('click', () => {
            this.showModal('helpModal');
        });

        document.getElementById('closeAboutModal').addEventListener('click', () => {
            this.hideModal('aboutModal');
        });

        document.getElementById('closeHelpModal').addEventListener('click', () => {
            this.hideModal('helpModal');
        });

        // Close modals when clicking outside
        window.addEventListener('click', (event) => {
            const modals = document.querySelectorAll('.modal');
            modals.forEach(modal => {
                if (event.target === modal) {
                    modal.style.display = 'none';
                }
            });
        });

        // Handle back button (for mobile)
        document.addEventListener('backbutton', () => {
            this.handleBackButton();
        }, false);

        // Handle device ready (Cordova)
        document.addEventListener('deviceready', () => {
            this.onDeviceReady();
        }, false);
    }

    // Navigation
    navigateTo(view) {
        console.log('Navigating to:', view);
        this.currentView = view;
        
        // Close all open modals when navigating
        this.closeAllModals();
        
        // Add loading state
        this.showLoading();
        
        // Simulate navigation delay for better UX
        setTimeout(() => {
            this.hideLoading();
            
            switch (view) {
                case 'newScoring':
                    this.loadNewScoringView();
                    break;
                case 'scoringHistory':
                    console.log('Navigating to scoringHistory view');
                    this.loadScoringHistoryView();
                    break;
                case 'taskPresets':
                    this.loadTaskPresetsView();
                    break;
                case 'settings':
                    this.loadSettingsView();
                    break;
                default:
                    this.loadMenuView();
            }
        }, 300);
    }
    
    // Close all modals utility function
    closeAllModals() {
        const modals = document.querySelectorAll('.modal');
        modals.forEach(modal => {
            if (modal.id !== 'aboutModal' && modal.id !== 'helpModal') {
                modal.remove();
            } else {
                modal.style.display = 'none';
            }
        });
    }

    loadMenuView() {
        // Restore the original menu HTML
        const originalMenuHTML = `
            <div class="menu-container">
                <!-- New Scoring Section -->
                <div class="menu-card primary-card" id="newScoringBtn">
                    <div class="card-icon">
                        <img src="icons/New Scoring.svg" alt="" class="icon icon-lg">
                    </div>
                    <div class="card-content">
                        <h2 class="card-title">New Scoring Section</h2>
                        <p class="card-description">Start a new scoring session for a team</p>
                    </div>
                    <div class="card-arrow">
                        ›
                    </div>
                </div>

                <!-- Scoring History -->
                <div class="menu-card secondary-card" id="scoringHistoryBtn">
                    <div class="card-icon">
                        <img src="icons/History.svg" alt="" class="icon icon-lg">
                    </div>
                    <div class="card-content">
                        <h2 class="card-title">Scoring History</h2>
                        <p class="card-description">View and export previous scoring sessions</p>
                    </div>
                    <div class="card-arrow">
                        ›
                    </div>
                </div>

                <!-- Task Presets -->
                <div class="menu-card secondary-card" id="taskPresetsBtn">
                    <div class="card-icon">
                        <img src="icons/Task.svg" alt="" class="icon icon-lg">
                    </div>
                    <div class="card-content">
                        <h2 class="card-title">Task Presets</h2>
                        <p class="card-description">Manage and import/export task configurations</p>
                    </div>
                    <div class="card-arrow">
                        ›
                    </div>
                </div>

                

                <!-- Settings -->
                <div class="menu-card tertiary-card" id="settingsBtn">
                    <div class="card-icon">
                        <img src="icons/Settings.svg" alt="" class="icon icon-lg">
                    </div>
                    <div class="card-content">
                        <h2 class="card-title">Settings</h2>
                        <p class="card-description">Application preferences and data management</p>
                    </div>
                    <div class="card-arrow">
                        ›
                    </div>
                </div>
            </div>
        `;
        
        this.replaceMainContent(originalMenuHTML);
        this.currentView = 'menu';
        this.showHomeButton(false);
        
        // Re-bind menu events
        this.bindMenuEvents();
    }

    bindMenuEvents() {
        // Menu navigation events
        const newScoringBtn = document.getElementById('newScoringBtn');
        const scoringHistoryBtn = document.getElementById('scoringHistoryBtn');
        const taskPresetsBtn = document.getElementById('taskPresetsBtn');
        const settingsBtn = document.getElementById('settingsBtn');

        if (newScoringBtn) {
            newScoringBtn.addEventListener('click', () => {
                this.navigateTo('newScoring');
            });
        }

        if (scoringHistoryBtn) {
            scoringHistoryBtn.addEventListener('click', () => {
                this.navigateTo('scoringHistory');
            });
        }

        if (taskPresetsBtn) {
            taskPresetsBtn.addEventListener('click', () => {
                this.navigateTo('taskPresets');
            });
        }


        if (settingsBtn) {
            settingsBtn.addEventListener('click', () => {
                this.navigateTo('settings');
            });
        }
    }

    loadNewScoringView() {
        // Create new scoring view HTML
        const newScoringHTML = `
            <div class="view-container">
                <div class="view-header">
                    <button class="back-btn" onclick="app.navigateTo('menu')">
                        &lt;
                    </button>
                    <h2>New Scoring Section</h2>
                </div>
                <div class="view-content">
                    <div class="step-indicator">
                        <div class="step active" data-step="1">
                            <div class="step-number">1</div>
                            <div class="step-label">Round Info</div>
                        </div>
                        <div class="step" data-step="2">
                            <div class="step-number">2</div>
                            <div class="step-label">Task Selection</div>
                        </div>
                        <div class="step" data-step="3">
                            <div class="step-number">3</div>
                            <div class="step-label">Scoring</div>
                        </div>
                        <div class="step" data-step="4">
                            <div class="step-number">4</div>
                            <div class="step-label">Final Info</div>
                        </div>
                    </div>
                    
                    <div class="step-content" id="stepContent">
                        <!-- Step content will be loaded here -->
                    </div>
                </div>
            </div>
        `;
        
        this.replaceMainContent(newScoringHTML);
        this.showHomeButton(true);
        this.loadStep(1);
    }

    loadScoringHistoryView() {
        const historyHTML = `
            <div class="view-container">
                <div class="view-header">
                    <button class="back-btn" onclick="app.navigateTo('menu')">
                        &lt;
                    </button>
                    <h2>Scoring History</h2>
                </div>
                <div class="view-content">
                    <div class="history-controls">
                        <div class="filter-section">
                            <input type="text" id="teamFilter" placeholder="Filter by team name/number" class="filter-input">
                            <input type="date" id="dateFilter" class="filter-input" placeholder="mm/dd/yyyy" title="Filter by date">
                            <select id="sortFilter" class="filter-select">
                                <option value="date">Sort by Date</option>
                                <option value="score">Sort by Score</option>
                                <option value="time">Sort by Time</option>
                            </select>
                        </div>
                        <button class="export-btn" onclick="app.exportHistory()">
                            <img src="icons/Download.svg" alt="" class="icon icon-sm"> Export CSV
                        </button>
                    </div>
                    <div class="history-list" id="historyList">
                        <!-- History items will be loaded here -->
                    </div>
                </div>
            </div>
        `;
        
        this.replaceMainContent(historyHTML);
        this.showHomeButton(true);
        this.loadHistoryList();
        this.bindHistoryFilters();
    }

    loadTaskPresetsView() {
        const presetsHTML = `
            <div class="view-container">
                <div class="view-header">
                    <button class="back-btn" onclick="app.navigateTo('menu')">
                        &lt;
                    </button>
                    <h2>Task Presets</h2>
                </div>
                <div class="view-content">
                    <!-- Stats Box at Top -->
                    <div class="preset-stats-box">
                        <div class="stat-box-item">
                            <span class="stat-box-label">Task Library</span>
                            <span class="stat-box-value" id="taskLibraryCount">0</span>
                        </div>
                        <div class="stat-box-divider"></div>
                        <div class="stat-box-item">
                            <span class="stat-box-label">Saved Presets</span>
                            <span class="stat-box-value" id="presetCount">0</span>
                        </div>
                    </div>
                    
                    <!-- Action Buttons -->
                    <div class="preset-actions-row">
                        <button class="btn-action" onclick="app.showTaskLibraryModal()">
                            <img src="icons/Task.svg" alt="" class="icon icon-sm"> Task Library
                        </button>
                        <div class="preset-actions-right">
                            <button class="btn-action-sm" onclick="app.showCreatePresetModal()">
                                <img src="icons/Add.svg" alt="" class="icon icon-sm"> Create
                            </button>
                            <button class="btn-action-sm" onclick="app.showImportPresetModal()">
                                <img src="icons/Upload.svg" alt="" class="icon icon-sm"> Import
                            </button>
                            <button class="btn-action-sm" onclick="app.showExportPresetModal()">
                                <img src="icons/Download.svg" alt="" class="icon icon-sm"> Export
                            </button>
                        </div>
                    </div>
                    
                    <div class="preset-list" id="presetList">
                        <!-- Preset items will be loaded here -->
                    </div>
                </div>
            </div>
        `;
        
        this.replaceMainContent(presetsHTML);
        this.showHomeButton(true);
        this.loadPresetList();
        this.updatePresetStats();
    }

    loadSettingsView() {
        const settingsHTML = `
            <div class="view-container">
                <div class="view-header">
                    <button class="back-btn" onclick="app.navigateTo('menu')">
                        &lt;
                    </button>
                    <h2>Settings</h2>
                </div>
                <div class="view-content">
                    <div class="settings-section">
                        <h3>Default Information</h3>
                        <div class="setting-item">
                            <label for="defaultReferee">Default Referee Name:</label>
                            <input type="text" id="defaultReferee" value="${this.data.settings.defaultReferee}" 
                                   onchange="app.updateSetting('defaultReferee', this.value)">
                        </div>
                        <div class="setting-item">
                            <label for="defaultScorer">Default Scorer Name:</label>
                            <input type="text" id="defaultScorer" value="${this.data.settings.defaultScorer}" 
                                   onchange="app.updateSetting('defaultScorer', this.value)">
                        </div>
                    </div>
                    
                    <div class="settings-section">
                        <h3>Data Management</h3>
                        <div class="setting-item">
                            <label>
                                <input type="checkbox" ${this.data.settings.autoSave ? 'checked' : ''} 
                                       onchange="app.updateSetting('autoSave', this.checked)">
                                Auto-save data
                            </label>
                        </div>
                        <div class="setting-actions">
                            <button class="clear-btn" onclick="app.clearAllData()">
                                <img src="icons/Delete.svg" alt="" class="icon icon-sm"> Clear All Data
                            </button>
                            <button class="backup-btn" onclick="app.backupData()">
                                💾 Backup Data
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        this.replaceMainContent(settingsHTML);
        this.showHomeButton(true);
    }

    // Deprecated: Task Library is integrated into Task Presets view now
    loadTaskLibraryView() {
        const viewHTML = `
            <div class="view-container">
                <div class="view-header">
                    <button class="back-btn" onclick="app.navigateTo('menu')">
                        &lt;
                    </button>
                    <h2>Task Library</h2>
                </div>
                <div class="view-content">
                    <div class="task-controls">
                        <button class="btn-primary" onclick="app.showCreateTaskModal()">
                            <img src="icons/Add.svg" alt="" class="icon icon-sm"> New Task
                        </button>
                    </div>
                    <div id="taskLibraryList"></div>
                </div>
            </div>
        `;
        this.replaceMainContent(viewHTML);
        this.showHomeButton(true);
        this.renderTaskLibraryList();
    }

    renderTaskLibraryList() {
        const container = document.getElementById('taskLibraryList');
        if (!container) return;
        const tasks = this.data.taskLibrary || [];
        if (tasks.length === 0) {
            container.innerHTML = '<p class="no-tasks">No tasks yet. Create one to get started.</p>';
            return;
        }
        let html = '<div class="library-tasks-compact">';
        tasks.forEach(task => {
            const totalPoints = task.objectives.reduce((sum, obj) => sum + (obj.points * obj.maxBoxes), 0);
            html += `
                <div class="library-task-compact">
                    <div class="task-compact-info">
                        <h5 class="task-compact-name">${task.name}</h5>
                        <div class="task-compact-stats">
                            <span>${task.objectives.length} obj</span>
                            <span>•</span>
                            <span>${totalPoints} pts</span>
                        </div>
                    </div>
                    <div class="task-compact-actions">
                        <button class="btn-icon-sm" title="Edit" onclick="app.showEditTaskModal(${task.id})">
                            <img src="icons/Edit.svg" alt="Edit" class="icon">
                        </button>
                        <button class="btn-icon-sm" title="Delete" onclick="app.deleteTask(${task.id})">
                            <img src="icons/Delete.svg" alt="Delete" class="icon">
                        </button>
                    </div>
                </div>
            `;
        });
        html += '</div>';
        container.innerHTML = html;
    }

    showTaskLibraryModal() {
        const modalHTML = `
            <div class="modal" id="taskLibraryModal">
                <div class="modal-content">
                    <span class="modal-close" onclick="app.hideModal('taskLibraryModal')">&times;</span>
                    <div class="modal-header">
                        <h3>Task Library</h3>
                    </div>
                    <div class="modal-body">
                        <div class="task-controls">
                            <button class="btn-primary" onclick="app.showCreateTaskModal()">
                                <img src="icons/Add.svg" alt="" class="icon icon-sm"> New Task
                            </button>
                        </div>
                        <div id="taskLibraryList" style="max-height:50vh; overflow:auto;"></div>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        this.showModal('taskLibraryModal');
        this.renderTaskLibraryList();
    }

    showEditTaskModal(taskId) {
        const task = this.data.taskLibrary.find(t => t.id === taskId);
        if (!task) return;

        const modalHTML = `
            <div class="modal" id="editTaskModal">
                <div class="modal-content">
                    <span class="modal-close" onclick="app.hideModal('editTaskModal')">&times;</span>
                    <div class="modal-header">
                        <h3>Edit Task</h3>
                    </div>
                    <div class="modal-body">
                        <div class="form-group">
                            <label for="editTaskName">Task Name *</label>
                            <input type="text" id="editTaskName" class="form-input" placeholder="Enter task name" required>
                        </div>
                        <div class="form-group">
                            <label for="editTaskDescription">Task Description</label>
                            <textarea id="editTaskDescription" class="form-textarea" placeholder="Describe the task"></textarea>
                        </div>
                        <div class="form-group">
                            <label for="editTaskImage">Task Image</label>
                            <div class="image-upload-section">
                                <input type="file" id="editTaskImageFile" accept="image/*" style="display: none;" onchange="app.handleEditImageUpload(this)">
                                <button type="button" class="btn-secondary" onclick="document.getElementById('editTaskImageFile').click()">
                                    <img src="icons/Upload.svg" alt="" class="icon icon-sm"> Choose Image
                                </button>
                                <div class="image-preview-edit" id="editImagePreview" style="display: none;">
                                    <img id="editPreviewImg" src="" alt="Preview">
                                    <button type="button" onclick="app.removeEditImage()" class="btn-remove-small">
                                        ✕
                                    </button>
                                </div>
                            </div>
                        </div>
                        
                        <div class="objectives-section">
                            <h4>Objectives</h4>
                            <div id="editObjectivesList">
                            </div>
                            <button type="button" onclick="app.addEditObjective()" class="btn-secondary">
                                <img src="icons/Add.svg" alt="" class="icon icon-sm"> Add Objective
                            </button>
                        </div>
                        
                        <div class="modal-actions">
                            <button class="btn-secondary" onclick="app.hideModal('editTaskModal')">Cancel</button>
                            <button class="btn-primary" onclick="app.saveTaskEdit(${taskId})">Save Changes</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        // Prefill values
        document.getElementById('editTaskName').value = task.name;
        document.getElementById('editTaskDescription').value = task.description || '';
        
        // Load image preview if exists
        if (task.image) {
            const preview = document.getElementById('editImagePreview');
            const previewImg = document.getElementById('editPreviewImg');
            previewImg.src = task.image;
            preview.style.display = 'block';
            this.currentEditImageData = task.image;
        }
        
        // Load objectives
        const list = document.getElementById('editObjectivesList');
        list.innerHTML = '';
        (task.objectives || []).forEach((obj, idx) => {
            this.addEditObjectiveWithData(obj, idx);
        });
        
        this.showModal('editTaskModal');
    }

    addEditObjective() {
        const objectivesList = document.getElementById('editObjectivesList');
        const objectiveCount = objectivesList.children.length;
        
        const objectiveHTML = `
            <div class="objective-input">
                <div class="objective-header">
                    <input type="text" placeholder="Objective name" class="form-input edit-objective-name">
                    <div class="objective-type-selector">
                        <label class="objective-type-label">
                            <input type="radio" name="editObjectiveType_${objectiveCount}" value="simple" checked onchange="app.updateEditObjectiveType(${objectiveCount})">
                            Simple
                        </label>
                        <label class="objective-type-label">
                            <input type="radio" name="editObjectiveType_${objectiveCount}" value="perBox" onchange="app.updateEditObjectiveType(${objectiveCount})">
                            Per-Box
                        </label>
                    </div>
                </div>
                <div class="objective-controls">
                    <input type="number" placeholder="Points" class="form-input edit-objective-points" min="0">
                    <input type="number" placeholder="Max boxes" class="form-input edit-objective-max-boxes" min="1" value="1" style="display: none;">
                    <button type="button" onclick="app.removeEditObjective(this)" class="btn-remove-small">
                        ✕
                    </button>
                </div>
            </div>
        `;
        objectivesList.insertAdjacentHTML('beforeend', objectiveHTML);
    }

    addEditObjectiveWithData(obj, idx) {
        const objectivesList = document.getElementById('editObjectivesList');
        const objectiveCount = objectivesList.children.length;
        
        const type = obj.type || 'simple';
        const maxBoxesDisplay = type === 'perBox' ? 'block' : 'none';
        
        const objectiveHTML = `
            <div class="objective-input">
                <div class="objective-header">
                    <input type="text" placeholder="Objective name" class="form-input edit-objective-name" value="${obj.name || ''}">
                    <div class="objective-type-selector">
                        <label class="objective-type-label">
                            <input type="radio" name="editObjectiveType_${objectiveCount}" value="simple" ${type === 'simple' ? 'checked' : ''} onchange="app.updateEditObjectiveType(${objectiveCount})">
                            Simple
                        </label>
                        <label class="objective-type-label">
                            <input type="radio" name="editObjectiveType_${objectiveCount}" value="perBox" ${type === 'perBox' ? 'checked' : ''} onchange="app.updateEditObjectiveType(${objectiveCount})">
                            Per-Box
                        </label>
                    </div>
                </div>
                <div class="objective-controls">
                    <input type="number" placeholder="Points" class="form-input edit-objective-points" min="0" value="${obj.points || 0}">
                    <input type="number" placeholder="Max boxes" class="form-input edit-objective-max-boxes" min="1" value="${obj.maxBoxes || 1}" style="display: ${maxBoxesDisplay};">
                    <button type="button" onclick="app.removeEditObjective(this)" class="btn-remove-small">
                        ✕
                    </button>
                </div>
            </div>
        `;
        objectivesList.insertAdjacentHTML('beforeend', objectiveHTML);
    }

    updateEditObjectiveType(objectiveIndex) {
        const objectivesList = document.getElementById('editObjectivesList');
        const objectiveInput = objectivesList.children[objectiveIndex];
        if (!objectiveInput) return;
        
        const objectiveType = objectiveInput.querySelector('input[name="editObjectiveType_' + objectiveIndex + '"]:checked').value;
        const maxBoxesInput = objectiveInput.querySelector('.edit-objective-max-boxes');
        
        if (maxBoxesInput) {
            maxBoxesInput.style.display = objectiveType === 'perBox' ? 'block' : 'none';
        }
    }

    removeEditObjective(button) {
        button.closest('.objective-input').remove();
        // Re-index remaining objectives
        const objectivesList = document.getElementById('editObjectivesList');
        Array.from(objectivesList.children).forEach((obj, idx) => {
            const radios = obj.querySelectorAll('input[type="radio"]');
            radios.forEach(radio => {
                const oldName = radio.name;
                radio.name = `editObjectiveType_${idx}`;
            });
            const onChange = obj.querySelector('input[type="radio"]');
            if (onChange) {
                onChange.setAttribute('onchange', `app.updateEditObjectiveType(${idx})`);
            }
        });
    }

    handleEditImageUpload(input) {
        const file = input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const originalDataUrl = e.target.result;
                const optimizedDataUrl = await this.optimizeImageDataUrl(originalDataUrl, 900, 900, 0.75);

                const preview = document.getElementById('editImagePreview');
                const previewImg = document.getElementById('editPreviewImg');
                previewImg.src = optimizedDataUrl;
                preview.style.display = 'block';

                // Store optimized image data for later use
                this.currentEditImageData = optimizedDataUrl;
            } catch (err) {
                console.error('Image optimization failed, using original.', err);
                const preview = document.getElementById('editImagePreview');
                const previewImg = document.getElementById('editPreviewImg');
                previewImg.src = e.target.result;
                preview.style.display = 'block';
                this.currentEditImageData = e.target.result;
            }
        };
        reader.readAsDataURL(file);
    }

    removeEditImage() {
        const preview = document.getElementById('editImagePreview');
        const previewImg = document.getElementById('editPreviewImg');
        previewImg.src = '';
        preview.style.display = 'none';
        this.currentEditImageData = null;
        document.getElementById('editTaskImageFile').value = '';
    }

    saveTaskEdit(taskId) {
        const task = this.data.taskLibrary.find(t => t.id === taskId);
        if (!task) return;
        
        const name = document.getElementById('editTaskName').value.trim();
        const description = document.getElementById('editTaskDescription').value.trim();
        const image = this.currentEditImageData || null;
        
        const objectiveInputs = document.querySelectorAll('#editObjectivesList .objective-input');
        const objectives = [];
        
        objectiveInputs.forEach((input, index) => {
            const nameEl = input.querySelector('.edit-objective-name');
            const pointsEl = input.querySelector('.edit-objective-points');
            const maxBoxesEl = input.querySelector('.edit-objective-max-boxes');
            const typeEls = input.querySelectorAll(`input[name="editObjectiveType_${index}"]`);
            const type = Array.from(typeEls).find(r => r.checked)?.value || 'simple';
            
            if (nameEl && pointsEl) {
                objectives.push({
                    name: nameEl.value.trim(),
                    points: parseInt(pointsEl.value) || 0,
                    maxBoxes: parseInt(maxBoxesEl?.value) || 1,
                    type
                });
            }
        });
        
        task.name = name;
        task.description = description;
        task.image = image;
        task.objectives = objectives;
        
        // Persist
        this.idbPut && this.idbPut('taskLibrary', task).catch(console.error);
        this.saveData();
        this.hideModal('editTaskModal');
        this.renderTaskLibraryList();
        this.showMessage('Task updated successfully!', 'success');
        
        // Clear edit image data
        this.currentEditImageData = null;
    }

    deleteTask(taskId) {
        if (!confirm('Delete this task?')) return;
        this.data.taskLibrary = this.data.taskLibrary.filter(t => t.id !== taskId);
        if (this.db) {
            try {
                const tx = this.db.transaction('taskLibrary', 'readwrite');
                tx.objectStore('taskLibrary').delete(taskId);
            } catch (e) { console.error(e); }
        }
        this.saveData();
        this.renderTaskLibraryList();
        this.updatePresetStats && this.updatePresetStats();
        this.showMessage('Task deleted.', 'success');
    }

    // Utility Methods
    replaceMainContent(html) {
        const mainContent = document.querySelector('.main-content');
        mainContent.innerHTML = html;
    }

    showHomeButton(show) {
        const homeBtn = document.getElementById('homeBtn');
        if (homeBtn) {
            homeBtn.style.display = show ? 'flex' : 'none';
        }
    }

    showLoading() {
        const loadingHTML = `
            <div class="loading-overlay">
                <div class="loading-spinner">
                    <div class="loading"></div>
                    <p>Loading...</p>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', loadingHTML);
    }

    hideLoading() {
        const loadingOverlay = document.querySelector('.loading-overlay');
        if (loadingOverlay) {
            loadingOverlay.remove();
        }
    }

    showModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.style.display = 'block';
            // Prevent background scrolling
            document.body.classList.add('modal-open');
        }
    }

    hideModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.style.display = 'none';
            // Re-enable background scrolling
            document.body.classList.remove('modal-open');
        }
    }

    showMessage(message, type = 'info') {
        // Create toast notification
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <div class="toast-content">
                <i class="fas ${this.getToastIcon(type)}"></i>
                <span>${message}</span>
            </div>
        `;
        
        // Add to page
        document.body.appendChild(toast);
        
        // Show toast
        setTimeout(() => {
            toast.classList.add('show');
        }, 100);
        
        // Auto hide after 3 seconds
        setTimeout(() => {
            toast.classList.add('hide');
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        }, 3000);
    }

    getToastIcon(type) {
        switch(type) {
            case 'success': return '✓';
            case 'error': return '✕';
            case 'warning': return '⚠';
            case 'info': 
            default: return 'ℹ';
        }
    }

    // Cordova Integration
    checkCordova() {
        if (typeof cordova !== 'undefined') {
            console.log('Cordova detected');
            this.isCordova = true;
        } else {
            console.log('Running in browser');
            this.isCordova = false;
        }
    }

    onDeviceReady() {
        console.log('Device ready');
        this.isCordova = true;
    }

    handleBackButton() {
        if (this.currentView !== 'menu') {
            this.navigateTo('menu');
        } else {
            navigator.app.exitApp();
        }
    }

    // Step Management
    loadStep(stepNumber) {
        const stepContent = document.getElementById('stepContent');
        if (!stepContent) return;

        switch (stepNumber) {
            case 1:
                this.loadStep1();
                break;
            case 2:
                this.loadStep2();
                break;
            case 3:
                this.loadStep3();
                break;
            case 4:
                this.loadStep4();
                break;
            default:
                console.log(`Step ${stepNumber} not implemented yet`);
        }
    }

    loadStep1() {
        const step1HTML = `
            <div class="step-form">
                <h3>Round Information</h3>
                <div class="form-group">
                    <label for="roundNumber">Round Number *</label>
                    <input type="number" id="roundNumber" class="form-input" placeholder="Enter round number" required>
                </div>
                <div class="form-group">
                    <label for="refereeName">Referee Name *</label>
                    <input type="text" id="refereeName" class="form-input" placeholder="Enter referee name" required>
                </div>
                <div class="form-group">
                    <label for="scorerName">Scorer Name *</label>
                    <input type="text" id="scorerName" class="form-input" placeholder="Enter scorer name" required>
                </div>
                <div class="step-actions">
                    <button class="btn-primary" onclick="app.validateStep1()" id="step1NextBtn">Next</button>
                </div>
            </div>
        `;
        
        document.getElementById('stepContent').innerHTML = step1HTML;
        this.updateStepIndicator(1);
    }

    validateStep1() {
        const roundNumber = document.getElementById('roundNumber').value.trim();
        const refereeName = document.getElementById('refereeName').value.trim();
        const scorerName = document.getElementById('scorerName').value.trim();
        
        // Clear previous error styling
        document.querySelectorAll('.form-input').forEach(input => {
            input.classList.remove('error');
        });
        
        let hasErrors = false;
        
        if (!roundNumber) {
            document.getElementById('roundNumber').classList.add('error');
            hasErrors = true;
        }
        
        if (!refereeName) {
            document.getElementById('refereeName').classList.add('error');
            hasErrors = true;
        }
        
        if (!scorerName) {
            document.getElementById('scorerName').classList.add('error');
            hasErrors = true;
        }
        
        if (hasErrors) {
            this.showMessage('Please fill in all required fields', 'error');
            return;
        }
        
        // Save step 1 data to current session
        const currentSession = this.getCurrentSession();
        currentSession.roundNumber = parseInt(roundNumber);
        currentSession.refereeName = refereeName;
        currentSession.scorerName = scorerName;
        
        // Proceed to next step
        this.nextStep();
    }

    loadStep2() {
        const step2HTML = `
            <div class="step-form">
                <h3>Task Selection</h3>
                <div class="task-controls">
                    <button class="btn-secondary" onclick="app.showCreateTaskModal()">
                        <img src="icons/Add.svg" alt="" class="icon icon-sm"> Create New Task
                    </button>
                    <button class="btn-secondary" onclick="app.showPresetModal()">
                        <img src="icons/Download.svg" alt="" class="icon icon-sm"> Import Preset
                    </button>
                    <button class="btn-secondary" onclick="app.showTaskSelectionModal()">
                        <img src="icons/Task.svg" alt="" class="icon icon-sm"> Select from Library
                    </button>
                </div>
                
                <div class="selected-tasks" id="selectedTasks">
                    <p class="no-tasks">No tasks selected yet. Create, import, or select tasks to get started.</p>
                </div>
                
                <div class="task-limit-info">
                    <span class="task-count" id="taskCount">0</span> / 7 tasks selected
                </div>
                
                <div class="step-actions">
                    <button class="btn-secondary" onclick="app.previousStep()">Previous</button>
                    <button class="btn-primary" onclick="app.confirmTasks()" id="confirmTasksBtn" disabled>Confirm Tasks</button>
                </div>
            </div>
        `;
        
        document.getElementById('stepContent').innerHTML = step2HTML;
        this.updateStepIndicator(2);
        this.loadSelectedTasks();
    }

    loadStep3() {
        const step3HTML = `
            <div class="step-form">
                <h3>Scoring</h3>
                <div class="scoring-section">
                    <div class="bonus-section">
                        <h4>Bonus Points</h4>
                        <div class="bonus-item">
                            <label>Departure Bonus</label>
                            <div class="bonus-control">
                                <label class="simple-checkbox-label">
                                    <input type="checkbox" id="departureBonus" onchange="app.updateTotalScore()">
                                    <span class="simple-box"><span class="simple-mark"></span></span>
                                    <span>20 points</span>
                                </label>
                            </div>
                        </div>
                        <div class="bonus-item">
                            <label>Restart Bonus</label>
                            <div class="bonus-control">
                                <div class="restart-checkboxes">
                                    <label class="restart-checkbox-label">
                                        <input type="checkbox" id="restart1" onchange="app.updateRestartBonus()">
                                        <span class="restart-mark"></span>
                                    </label>
                                    <label class="restart-checkbox-label">
                                        <input type="checkbox" id="restart2" onchange="app.updateRestartBonus()">
                                        <span class="restart-mark"></span>
                                    </label>
                                    <label class="restart-checkbox-label">
                                        <input type="checkbox" id="restart3" onchange="app.updateRestartBonus()">
                                        <span class="restart-mark"></span>
                                    </label>
                                    <label class="restart-checkbox-label">
                                        <input type="checkbox" id="restart4" onchange="app.updateRestartBonus()">
                                        <span class="restart-mark"></span>
                                    </label>
                                </div>
                                <span id="restartBonusText">40 points</span>
                            </div>
                        </div>
                    </div>
                    
                    <div class="tasks-scoring" id="tasksScoring">
                        <!-- Task scoring will be loaded here -->
                    </div>
                    
                    <div class="total-score">
                        <h4>Total Score: <span id="totalScore">0</span> points</h4>
                        <div class="score-breakdown">
                            <div class="score-item">
                                <span>Task Scores:</span>
                                <span id="taskScoresTotal">0</span>
                            </div>
                            <div class="score-item">
                                <span>Departure Bonus:</span>
                                <span id="departureBonusTotal">0</span>
                            </div>
                            <div class="score-item">
                                <span>Restart Bonus:</span>
                                <span id="restartBonusTotal">0</span>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div class="step-actions">
                    <button class="btn-secondary" onclick="app.previousStep()">Previous</button>
                    <button class="btn-primary" onclick="app.nextStep()">Next</button>
                </div>
            </div>
        `;
        
        document.getElementById('stepContent').innerHTML = step3HTML;
        this.updateStepIndicator(3);
        // Capture step 3 start time if not already captured
        const session = this.getCurrentSession();
        if (!session.step3StartAtMs) {
            session.step3StartAtMs = Date.now();
        }
        this.loadTaskScoring();
    }

    loadStep4() {
        const step4HTML = `
            <div class="step-form">
                <h3>Final Information</h3>
                <div class="success-summary">
                    <div class="summary-item"><span>Start time (auto):</span><span id="autoStartTime">--</span></div>
                    <div class="summary-item"><span>End time (auto):</span><span id="autoEndTime">--</span></div>
                    <div class="summary-item"><span>Total time:</span><span id="autoTotalTime">00:00 minutes:seconds</span></div>
                </div>
                <div class="form-group">
                    <label for="teamNumber">Team Number *</label>
                    <input type="text" id="teamNumber" class="form-input" placeholder="Enter team number" required>
                </div>
                <div class="form-group">
                    <label for="teamName">Team Name *</label>
                    <input type="text" id="teamName" class="form-input" placeholder="Enter team name" required>
                </div>
                <div class="form-group">
                    <label for="teamMembers">Team Members</label>
                    <textarea id="teamMembers" class="form-textarea" placeholder="Enter team member names (one per line)"></textarea>
                </div>
                <!-- Time inputs removed (auto-captured) -->
                <div class="form-group">
                    <label for="remarks">Remarks</label>
                    <textarea id="remarks" class="form-textarea" placeholder="Any additional notes or comments"></textarea>
                </div>
                
                <div class="step-actions">
                    <button class="btn-secondary" onclick="app.previousStep()">Previous</button>
                    <button class="btn-primary" onclick="app.submitScore()">Submit Score</button>
                </div>
            </div>
        `;
        
        document.getElementById('stepContent').innerHTML = step4HTML;
        this.updateStepIndicator(4);
        // Auto-fill times from session timestamps
        const session = this.getCurrentSession();
        if (!session.step3StartAtMs) {
            session.step3StartAtMs = Date.now();
        }
        session.step4ArrivedAtMs = Date.now();
        const start = new Date(session.step3StartAtMs);
        const end = new Date(session.step4ArrivedAtMs);
        const totalSeconds = Math.max(0, Math.floor((end - start)/1000));
        const mm = String(Math.floor(totalSeconds/60)).padStart(2,'0');
        const ss = String(totalSeconds%60).padStart(2,'0');
        document.getElementById('autoStartTime').textContent = start.toLocaleString();
        document.getElementById('autoEndTime').textContent = end.toLocaleString();
        document.getElementById('autoTotalTime').textContent = `${mm}:${ss}`;
    }

    updateTotalTimeDisplay() {
        const startVal = document.getElementById('startTime')?.value;
        const endVal = document.getElementById('endTime')?.value;
        const out = document.getElementById('totalTimeDisplay');
        if (!out) return;
        if (!startVal || !endVal) {
            out.textContent = '00:00 minutes:seconds';
            return;
        }
        const start = new Date(startVal);
        const end = new Date(endVal);
        let diff = Math.max(0, end - start);
        const totalSeconds = Math.floor(diff / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        const mm = String(minutes).padStart(2, '0');
        const ss = String(seconds).padStart(2, '0');
        out.textContent = `${mm}:${ss} minutes:seconds`;
    }

    updateStepIndicator(activeStep) {
        const steps = document.querySelectorAll('.step');
        steps.forEach((step, index) => {
            step.classList.remove('active', 'completed');
            if (index + 1 < activeStep) {
                step.classList.add('completed');
            } else if (index + 1 === activeStep) {
                step.classList.add('active');
            }
        });
    }

    nextStep() {
        const currentStep = this.getCurrentStep();
        if (currentStep < 4) {
            this.loadStep(currentStep + 1);
        }
    }

    previousStep() {
        const currentStep = this.getCurrentStep();
        if (currentStep > 1) {
            this.loadStep(currentStep - 1);
        }
    }

    getCurrentStep() {
        const activeStep = document.querySelector('.step.active');
        return activeStep ? parseInt(activeStep.dataset.step) : 1;
    }

    // Task Management
    loadSelectedTasks() {
        const selectedTasksContainer = document.getElementById('selectedTasks');
        if (!selectedTasksContainer) return;

        const currentSession = this.getCurrentSession();
        const selectedTasks = currentSession.selectedTasks || [];

        if (selectedTasks.length === 0) {
            selectedTasksContainer.innerHTML = '<p class="no-tasks">No tasks selected yet. Create, import, or select tasks to get started.</p>';
            document.getElementById('confirmTasksBtn').disabled = true;
            document.getElementById('taskCount').textContent = '0';
            return;
        }

        let tasksHTML = '<div class="tasks-list">';
        selectedTasks.forEach((task, index) => {
            tasksHTML += `
                <div class="task-item" data-task-id="${task.id}">
                    <div class="task-header">
                        <h4>${task.name}</h4>
                        <button class="btn-remove" onclick="app.removeTask(${task.id})">
                            ✕
                        </button>
                    </div>
                    <div class="task-item-content">
                        ${task.image ? `<div class="task-image"><img src="${task.image}" alt="${task.name}"></div>` : ''}
                        <div class="task-details">
                            <div class="task-objectives">
                                ${task.objectives.map(obj => `
                                    <div class="objective-item">
                                        <span class="objective-name">${obj.name} ${obj.type === 'perBox' ? `(max ${obj.maxBoxes} boxes)` : ''}</span>
                                        <span class="objective-points">${obj.points} pts ${obj.type === 'perBox' ? 'per box' : ''}</span>
                                    </div>
                                `).join('')}
                            </div>
                            <div class="task-total">
                                Total: ${task.objectives.reduce((sum, obj) => sum + (obj.points * obj.maxBoxes), 0)} points
                            </div>
                        </div>
                    </div>
                </div>
            `;
        });
        tasksHTML += '</div>';

        selectedTasksContainer.innerHTML = tasksHTML;
        
        // Update task count
        document.getElementById('taskCount').textContent = selectedTasks.length;
        
        // Enable confirm button if we have 3-7 tasks
        const confirmBtn = document.getElementById('confirmTasksBtn');
        if (confirmBtn) {
            confirmBtn.disabled = selectedTasks.length < 3 || selectedTasks.length > 7;
        }
    }

    showCreateTaskModal() {
        // Determine if we're in preset context (only add to library)
        const isPresetContext = this.currentView === 'taskPresets';
        
        const modalHTML = `
            <div class="modal" id="createTaskModal">
                <div class="modal-content">
                    <span class="modal-close" onclick="app.hideModal('createTaskModal')">&times;</span>
                    <div class="modal-header">
                        <h3>Create New Task</h3>
                    </div>
                    <div class="modal-body">
                        <div class="form-group">
                            <label for="taskName">Task Name *</label>
                            <input type="text" id="taskName" class="form-input" placeholder="Enter task name" required>
                        </div>
                        <div class="form-group">
                            <label for="taskDescription">Task Description</label>
                            <textarea id="taskDescription" class="form-textarea" placeholder="Describe the task"></textarea>
                        </div>
                        <div class="form-group">
                            <label for="taskImage">Task Image</label>
                            <div class="image-upload-section">
                                <input type="file" id="taskImageFile" accept="image/*" style="display: none;" onchange="app.handleImageUpload(this)">
                                <button type="button" class="btn-secondary" onclick="document.getElementById('taskImageFile').click()">
                                    <img src="icons/Upload.svg" alt="" class="icon icon-sm"> Choose Image
                                </button>
                                <div class="image-preview" id="imagePreview" style="display: none;">
                                    <img id="previewImg" src="" alt="Preview">
                                    <button type="button" onclick="app.removeImage()" class="btn-remove-small">
                                        ✕
                                    </button>
                                </div>
                            </div>
                        </div>
                        
                        <div class="objectives-section">
                            <h4>Objectives</h4>
                            <div id="objectivesList">
                                <div class="objective-input">
                                    <div class="objective-header">
                                        <input type="text" placeholder="Objective name" class="form-input objective-name">
                                        <div class="objective-type-selector">
                                            <label class="objective-type-label">
                                                <input type="radio" name="objectiveType_0" value="simple" checked onchange="app.updateObjectiveType(0)">
                                                Simple
                                            </label>
                                            <label class="objective-type-label">
                                                <input type="radio" name="objectiveType_0" value="perBox" onchange="app.updateObjectiveType(0)">
                                                Per-Box
                                            </label>
                                        </div>
                                    </div>
                                    <div class="objective-controls">
                                        <input type="number" placeholder="Points" class="form-input objective-points" min="0">
                                        <input type="number" placeholder="Max boxes" class="form-input objective-max-boxes" min="1" value="1" style="display: none;">
                                        <button type="button" onclick="app.removeObjective(this)" class="btn-remove-small">
                                            ✕
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <button type="button" onclick="app.addObjective()" class="btn-secondary">
                                <img src="icons/Add.svg" alt="" class="icon icon-sm"> Add Objective
                            </button>
                        </div>
                        
                        <div class="modal-actions">
                            <button class="btn-secondary" onclick="app.hideModal('createTaskModal')">Cancel</button>
                            ${isPresetContext ? 
                                '<button class="btn-primary" onclick="app.createTask()">Add to Library</button>' :
                                '<button class="btn-secondary" onclick="app.createTask()">Create & Add to Library</button><button class="btn-primary" onclick="app.createAndSelectTask()">Create & Select</button>'
                            }
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        this.showModal('createTaskModal');
    }

    addObjective() {
        const objectivesList = document.getElementById('objectivesList');
        const objectiveCount = objectivesList.children.length;
        
        const objectiveHTML = `
            <div class="objective-input">
                <div class="objective-header">
                    <input type="text" placeholder="Objective name" class="form-input objective-name">
                    <div class="objective-type-selector">
                        <label class="objective-type-label">
                            <input type="radio" name="objectiveType_${objectiveCount}" value="simple" checked>
                            Simple
                        </label>
                        <label class="objective-type-label">
                            <input type="radio" name="objectiveType_${objectiveCount}" value="perBox">
                            Per-Box
                        </label>
                    </div>
                </div>
                <div class="objective-controls">
                    <input type="number" placeholder="Points" class="form-input objective-points" min="0">
                    <input type="number" placeholder="Max boxes" class="form-input objective-max-boxes" min="1" value="1" style="display: none;">
                    <button type="button" onclick="app.removeObjective(this)" class="btn-remove-small">
                        ✕
                    </button>
                </div>
            </div>
        `;
        objectivesList.insertAdjacentHTML('beforeend', objectiveHTML);
        this.updateObjectiveIndices();
    }

    updateObjectiveType(objectiveIndex) {
        const objectiveInput = document.querySelectorAll('.objective-input')[objectiveIndex];
        if (!objectiveInput) return;
        
        const objectiveType = objectiveInput.querySelector('input[name="objectiveType_' + objectiveIndex + '"]:checked').value;
        const maxBoxesInput = objectiveInput.querySelector('.objective-max-boxes');
        
        if (maxBoxesInput) {
            maxBoxesInput.style.display = objectiveType === 'perBox' ? 'block' : 'none';
        }
    }

    handleImageUpload(input) {
        const file = input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const originalDataUrl = e.target.result;
                const optimizedDataUrl = await this.optimizeImageDataUrl(originalDataUrl, 900, 900, 0.75);

                const preview = document.getElementById('imagePreview');
                const previewImg = document.getElementById('previewImg');
                previewImg.src = optimizedDataUrl;
                preview.style.display = 'block';

                // Store optimized image data for later use
                this.currentImageData = optimizedDataUrl;
            } catch (err) {
                console.error('Image optimization failed, using original.', err);
                const preview = document.getElementById('imagePreview');
                const previewImg = document.getElementById('previewImg');
                previewImg.src = e.target.result;
                preview.style.display = 'block';
                this.currentImageData = e.target.result;
            }
        };
        reader.readAsDataURL(file);
    }

    // Downscale and recompress a data URL to reduce storage size
    optimizeImageDataUrl(dataUrl, maxWidth = 900, maxHeight = 900, quality = 0.75) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                let { width, height } = img;
                const scale = Math.min(1, maxWidth / width, maxHeight / height);
                const targetWidth = Math.floor(width * scale);
                const targetHeight = Math.floor(height * scale);

                const canvas = document.createElement('canvas');
                canvas.width = targetWidth;
                canvas.height = targetHeight;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

                const isPng = dataUrl.startsWith('data:image/png');
                let out;
                try {
                    out = canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', quality);
                } catch (e) {
                    return reject(e);
                }
                resolve(out);
            };
            img.onerror = reject;
            img.src = dataUrl;
        });
    }

    removeImage() {
        const preview = document.getElementById('imagePreview');
        const fileInput = document.getElementById('taskImageFile');
        
        preview.style.display = 'none';
        fileInput.value = '';
        this.currentImageData = null;
    }

    // Clear image data when modal is closed
    clearImageData() {
        this.currentImageData = null;
    }

    removeObjective(button) {
        const objectiveInput = button.closest('.objective-input');
        objectiveInput.remove();
        this.updateObjectiveIndices();
    }

    updateObjectiveIndices() {
        const objectiveInputs = document.querySelectorAll('#objectivesList .objective-input');
        objectiveInputs.forEach((input, index) => {
            // Update radio button names
            const radios = input.querySelectorAll('input[type="radio"]');
            radios.forEach(radio => {
                radio.name = `objectiveType_${index}`;
                radio.onchange = () => this.updateObjectiveType(index);
            });
        });
    }

    createTask() {
        const taskName = document.getElementById('taskName').value.trim();
        const taskDescription = document.getElementById('taskDescription').value.trim();
        const taskImage = this.currentImageData || null;
        
        const objectiveInputs = document.querySelectorAll('#objectivesList .objective-input');
        const objectives = [];
        
        objectiveInputs.forEach((input, index) => {
            const name = input.querySelector('.objective-name').value.trim();
            const points = parseInt(input.querySelector('.objective-points').value) || 0;
            const maxBoxes = parseInt(input.querySelector('.objective-max-boxes').value) || 1;
            const objectiveType = input.querySelector('input[name="objectiveType_' + index + '"]:checked')?.value || 'simple';
            
            if (name && points > 0) {
                objectives.push({ 
                    name, 
                    points, 
                    maxBoxes: objectiveType === 'perBox' ? maxBoxes : 1,
                    type: objectiveType
                });
            }
        });

        if (!taskName) {
            this.showMessage('Task name is required', 'error');
            return;
        }

        if (objectives.length === 0) {
            this.showMessage('At least one objective is required', 'error');
            return;
        }

        const newTask = {
            id: Date.now(),
            name: taskName,
            description: taskDescription,
            image: taskImage,
            objectives: objectives
        };

        // Save to task library
        if (!this.data.taskLibrary) {
            this.data.taskLibrary = [];
        }
        this.data.taskLibrary.push(newTask);
        // Persist in IndexedDB (best-effort)
        this.idbPut && this.idbPut('taskLibrary', newTask).catch(console.error);
        this.saveData();

        this.hideModal('createTaskModal');
        this.showMessage('Task created successfully! You can now select it from the library.', 'success');
        
        // Refresh task library list if modal is open
        this.renderTaskLibraryList();
        
        // Update preset stats if we're in the preset view
        if (this.currentView === 'taskPresets') {
            this.updatePresetStats();
        }
    }

    createAndSelectTask() {
        const taskName = document.getElementById('taskName').value.trim();
        const taskDescription = document.getElementById('taskDescription').value.trim();
        const taskImage = this.currentImageData || null;
        
        const objectiveInputs = document.querySelectorAll('#objectivesList .objective-input');
        const objectives = [];
        
        objectiveInputs.forEach((input, index) => {
            const name = input.querySelector('.objective-name').value.trim();
            const points = parseInt(input.querySelector('.objective-points').value) || 0;
            const maxBoxes = parseInt(input.querySelector('.objective-max-boxes').value) || 1;
            const objectiveType = input.querySelector('input[name="objectiveType_' + index + '"]:checked')?.value || 'simple';
            
            if (name && points > 0) {
                objectives.push({ 
                    name, 
                    points, 
                    maxBoxes: objectiveType === 'perBox' ? maxBoxes : 1,
                    type: objectiveType
                });
            }
        });

        if (!taskName) {
            this.showMessage('Task name is required', 'error');
            return;
        }

        if (objectives.length === 0) {
            this.showMessage('At least one objective is required', 'error');
            return;
        }

        const newTask = {
            id: Date.now(),
            name: taskName,
            description: taskDescription,
            image: taskImage,
            objectives: objectives
        };

        // Save to task library
        if (!this.data.taskLibrary) {
            this.data.taskLibrary = [];
        }
        this.data.taskLibrary.push(newTask);
        this.idbPut && this.idbPut('taskLibrary', newTask).catch(console.error);
        this.saveData();

        // Add to current session
        this.addTaskToSession(newTask);
        
        this.hideModal('createTaskModal');
        this.loadSelectedTasks();
        this.showMessage('Task created and selected successfully!', 'success');
        
        // Update preset stats if we're in the preset view
        if (this.currentView === 'taskPresets') {
            this.updatePresetStats();
        }
    }

    addTaskToSession(task) {
        const currentSession = this.getCurrentSession();
        if (!currentSession.selectedTasks) {
            currentSession.selectedTasks = [];
        }
        
        // Check if we've reached the 7-task limit
        if (currentSession.selectedTasks.length >= 7) {
            this.showMessage('Maximum of 7 tasks allowed', 'error');
            return;
        }
        
        // Check if task is already selected
        if (currentSession.selectedTasks.some(t => t.id === task.id)) {
            this.showMessage('Task already selected', 'error');
            return;
        }
        
        currentSession.selectedTasks.push(task);
        this.saveCurrentSession();
    }

    removeTask(taskId) {
        const currentSession = this.getCurrentSession();
        if (currentSession.selectedTasks) {
            currentSession.selectedTasks = currentSession.selectedTasks.filter(task => task.id !== taskId);
            this.saveCurrentSession();
            this.loadSelectedTasks();
        }
    }

    showPresetModal() {
        const presets = this.data.taskPresets || [];
        
        const modalHTML = `
            <div class="modal" id="presetModal">
                <div class="modal-content">
                    <span class="modal-close" onclick="app.hideModal('presetModal')">&times;</span>
                    <div class="modal-header">
                        <h3>Import Task Preset</h3>
                    </div>
                    <div class="modal-body">
                        <div class="preset-options">
                            <button class="btn-secondary" onclick="app.importPresetFile()">
                                <img src="icons/Upload.svg" alt="" class="icon icon-sm"> Import from File
                            </button>
                        </div>
                        
                        ${presets.length > 0 ? `
                            <div class="presets-list">
                                <h4>Available Presets</h4>
                                ${presets.map(preset => `
                                    <div class="preset-item" onclick="app.loadPreset(${preset.id})">
                                        <h5>${preset.name}</h5>
                                        <p>${preset.tasks.length} tasks</p>
                                    </div>
                                `).join('')}
                            </div>
                        ` : '<p>No presets available. Create some tasks first.</p>'}
                        
                        <div class="modal-actions">
                            <button class="btn-secondary" onclick="app.hideModal('presetModal')">Cancel</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        this.showModal('presetModal');
    }

    loadPreset(presetId) {
        const preset = this.data.taskPresets.find(p => p.id === presetId);
        if (!preset) return;

        const currentSession = this.getCurrentSession();
        currentSession.selectedTasks = [...preset.tasks];
        this.saveCurrentSession();
        
        this.hideModal('presetModal');
        this.loadSelectedTasks();
        this.showMessage(`Preset "${preset.name}" loaded successfully!`, 'success');
    }

    importPresetFile() {
        // Create file input for JSON import
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '*/*';  // Accept all files (like image upload does)
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    try {
                        const preset = JSON.parse(e.target.result);
                        this.loadPresetFromData(preset);
                    } catch (error) {
                        this.showMessage('Invalid JSON file', 'error');
                    }
                };
                reader.readAsText(file);
            }
        };
        input.click();
    }

    loadPresetFromData(presetData) {
        if (!presetData.tasks || !Array.isArray(presetData.tasks)) {
            this.showMessage('Invalid preset format', 'error');
            return;
        }

        const currentSession = this.getCurrentSession();
        currentSession.selectedTasks = [...presetData.tasks];
        this.saveCurrentSession();
        
        this.hideModal('presetModal');
        this.loadSelectedTasks();
        this.showMessage('Preset imported successfully!', 'success');
    }

    confirmTasks() {
        const currentSession = this.getCurrentSession();
        const selectedTasks = currentSession.selectedTasks || [];
        
        if (selectedTasks.length < 3) {
            this.showMessage('Please select at least 3 tasks', 'error');
            return;
        }
        
        if (selectedTasks.length > 7) {
            this.showMessage('Please select no more than 7 tasks', 'error');
            return;
        }

        // Show confirmation dialog
        const confirmHTML = `
            <div class="modal" id="confirmTasksModal">
                <div class="modal-content">
                    <span class="modal-close" onclick="app.hideModal('confirmTasksModal')">&times;</span>
                    <div class="modal-header">
                        <h3>Confirm Tasks</h3>
                    </div>
                    <div class="modal-body">
                        <p>You have selected <strong>${selectedTasks.length}</strong> tasks:</p>
                        <div class="confirm-tasks-list">
                            ${selectedTasks.map(task => `
                                <div class="confirm-task-item">
                                    <strong>${task.name}</strong>
                                    <span>${task.objectives.length} objectives, ${task.objectives.reduce((sum, obj) => sum + obj.points, 0)} points</span>
                                </div>
                            `).join('')}
                        </div>
                        <p>Do you want to proceed with these tasks?</p>
                        
                        <div class="modal-actions">
                            <button class="btn-secondary" onclick="app.hideModal('confirmTasksModal')">Cancel</button>
                            <button class="btn-primary" onclick="app.proceedWithTasks()">Confirm & Proceed</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', confirmHTML);
        this.showModal('confirmTasksModal');
    }

    proceedWithTasks() {
        this.hideModal('confirmTasksModal');
        this.nextStep();
    }

    // Session Management
    getCurrentSession() {
        if (!this.currentSession) {
            this.currentSession = {
                selectedTasks: [],
                roundInfo: {},
                scoring: {},
                teamInfo: {}
            };
        }
        return this.currentSession;
    }

    saveCurrentSession() {
        // Session is stored in memory for now
        // Will be saved to localStorage when score is submitted
    }

    // Step 3 - Scoring Methods
    loadTaskScoring() {
        const tasksScoringContainer = document.getElementById('tasksScoring');
        if (!tasksScoringContainer) return;

        const currentSession = this.getCurrentSession();
        const selectedTasks = currentSession.selectedTasks || [];

        if (selectedTasks.length === 0) {
            tasksScoringContainer.innerHTML = '<p>No tasks selected for scoring.</p>';
            return;
        }

        let scoringHTML = '<div class="tasks-scoring-list">';
        selectedTasks.forEach(task => {
            scoringHTML += `
                <div class="task-scoring-item" data-task-id="${task.id}">
                    <h4>${task.name}</h4>
                    ${task.image ? `<div class="task-image"><img src="${task.image}" alt="${task.name}" style="max-width: 120px; max-height: 120px; border-radius: 8px; margin-bottom: 0.75rem; border: 1px solid #e5e7eb;"></div>` : ''}
                    <div class="objectives-scoring">
                        ${task.objectives.map(obj => {
                            if (obj.type === 'perBox') {
                                return `
                                    <div class="objective-scoring per-box-scoring">
                                        <label>${obj.name} (${obj.points} pts per box, max ${obj.maxBoxes} boxes)</label>
                                        <div class="scoring-controls">
                                            <div class="per-box-checkboxes">
                                                ${Array.from({length: obj.maxBoxes}, (_, i) => `
                                                    <label class="per-box-checkbox-label">
                                                        <input type="checkbox" id="obj_${task.id}_${obj.name}_${i}" 
                                                               onchange="app.updatePerBoxScore(${task.id}, '${obj.name}', ${obj.points})">
                                                        <span class="per-box-checkmark">✓</span>
                                                    </label>
                                                `).join('')}
                                            </div>
                                            <span id="perBoxCount_${task.id}_${obj.name}">0 boxes completed</span>
                                        </div>
                                    </div>
                                `;
                            } else {
                                return `
                                    <div class=\"objective-scoring\">
                                        <label>${obj.name} (${obj.points} pts)</label>
                                        <div class=\"scoring-controls\">
                                            <label class=\"simple-checkbox-label\">
                                                <input type=\"checkbox\" id=\"obj_${task.id}_${obj.name}\" onchange=\"app.updateTaskScore(${task.id}, '${obj.name}', ${obj.points}, this.checked)\">
                                                <span class=\"simple-box\"><span class=\"simple-mark\"></span></span>
                                            </label>
                                        </div>
                                    </div>
                                `;
                            }
                        }).join('')}
                    </div>
                    <div class="task-score">
                        Score: <span id="taskScore_${task.id}">0</span> / ${task.objectives.reduce((sum, obj) => sum + (obj.points * obj.maxBoxes), 0)} points
                    </div>
                </div>
            `;
        });
        scoringHTML += '</div>';

        tasksScoringContainer.innerHTML = scoringHTML;
        this.updateTotalScore();
    }

    updateTaskScore(taskId, objectiveName, points, completed) {
        const currentSession = this.getCurrentSession();
        if (!currentSession.scoring) {
            currentSession.scoring = {};
        }
        if (!currentSession.scoring[taskId]) {
            currentSession.scoring[taskId] = {};
        }
        
        currentSession.scoring[taskId][objectiveName] = completed ? points : 0;
        
        // Update task score display
        const taskScoreElement = document.getElementById(`taskScore_${taskId}`);
        if (taskScoreElement) {
            const taskScore = Object.values(currentSession.scoring[taskId]).reduce((sum, score) => sum + score, 0);
            taskScoreElement.textContent = taskScore;
        }
        
        this.updateTotalScore();
    }

    updatePerBoxScore(taskId, objectiveName, pointsPerBox) {
        const currentSession = this.getCurrentSession();
        if (!currentSession.scoring) {
            currentSession.scoring = {};
        }
        if (!currentSession.scoring[taskId]) {
            currentSession.scoring[taskId] = {};
        }
        
        // Count checked checkboxes for this objective
        const checkboxes = document.querySelectorAll(`input[id^="obj_${taskId}_${objectiveName}_"]`);
        const checkedCount = Array.from(checkboxes).filter(cb => cb.checked).length;
        
        currentSession.scoring[taskId][objectiveName] = checkedCount * pointsPerBox;
        
        // Update count display
        const countElement = document.getElementById(`perBoxCount_${taskId}_${objectiveName}`);
        if (countElement) {
            countElement.textContent = `${checkedCount} boxes completed`;
        }
        
        // Update task score display
        const taskScoreElement = document.getElementById(`taskScore_${taskId}`);
        if (taskScoreElement) {
            const taskScore = Object.values(currentSession.scoring[taskId]).reduce((sum, score) => sum + score, 0);
            taskScoreElement.textContent = taskScore;
        }
        
        this.updateTotalScore();
    }

    updateRestartBonus() {
        const restartCheckboxes = ['restart1', 'restart2', 'restart3', 'restart4'];
        const checkedCount = restartCheckboxes.filter(id => document.getElementById(id).checked).length;
        const restartBonusText = document.getElementById('restartBonusText');
        
        if (restartBonusText) {
            const bonus = Math.max(0, 40 - (checkedCount * 10));
            restartBonusText.textContent = `${bonus} points`;
        }
        
        this.updateTotalScore();
    }


    updateTotalScore() {
        const currentSession = this.getCurrentSession();
        let totalScore = 0;
        let taskScoresTotal = 0;
        let departureBonusTotal = 0;
        let restartBonusTotal = 0;
        
        // Add departure bonus
        const departureBonus = document.getElementById('departureBonus');
        if (departureBonus && departureBonus.checked) {
            departureBonusTotal = 20;
            totalScore += departureBonusTotal;
        }
        
        // Add restart bonus
        const restartCheckboxes = ['restart1', 'restart2', 'restart3', 'restart4'];
        const restartCount = restartCheckboxes.filter(id => document.getElementById(id).checked).length;
        restartBonusTotal = Math.max(0, 40 - (restartCount * 10));
        totalScore += restartBonusTotal;
        
        // Add task scores
        if (currentSession.scoring) {
            Object.values(currentSession.scoring).forEach(taskScoring => {
                Object.values(taskScoring).forEach(score => {
                    taskScoresTotal += score;
                    totalScore += score;
                });
            });
        }
        
        // Save to session for later use in Step 4
        currentSession.departureBonus = departureBonusTotal;
        currentSession.restartCount = restartCount;
        currentSession.restartBonus = restartBonusTotal;
        currentSession.totalScore = totalScore;
        
        // Update all score displays
        const totalScoreElement = document.getElementById('totalScore');
        if (totalScoreElement) {
            totalScoreElement.textContent = totalScore;
        }
        
        const taskScoresElement = document.getElementById('taskScoresTotal');
        if (taskScoresElement) {
            taskScoresElement.textContent = taskScoresTotal;
        }
        
        const departureBonusElement = document.getElementById('departureBonusTotal');
        if (departureBonusElement) {
            departureBonusElement.textContent = departureBonusTotal;
        }
        
        const restartBonusElement = document.getElementById('restartBonusTotal');
        if (restartBonusElement) {
            restartBonusElement.textContent = restartBonusTotal;
        }
    }

    // Step 4 - Final Information Methods
    setCurrentDateTime() {
        const now = new Date();
        const startTimeInput = document.getElementById('startTime');
        const endTimeInput = document.getElementById('endTime');
        
        if (startTimeInput) {
            startTimeInput.value = this.formatDateTimeLocal(now);
        }
        
        if (endTimeInput) {
            endTimeInput.value = this.formatDateTimeLocal(now);
        }
    }

    formatDateTimeLocal(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        
        return `${year}-${month}-${day}T${hours}:${minutes}`;
    }

    submitScore() {
        console.log('Submit Score button clicked');
        // Validate required fields
        const teamNumber = document.getElementById('teamNumber').value.trim();
        const teamName = document.getElementById('teamName').value.trim();
        const teamMembers = document.getElementById('teamMembers').value.trim();
        
        if (!teamNumber || !teamName) {
            this.showMessage('Please fill in Team Number and Team Name', 'error');
            return;
        }
        console.log('Validation passed, teamNumber:', teamNumber, 'teamName:', teamName);
        // Use auto-captured times
        const session = this.getCurrentSession();
        const start = new Date(session.step3StartAtMs || Date.now());
        const end = new Date(session.step4ArrivedAtMs || Date.now());
        const totalTimeSec = Math.max(0, Math.floor((end - start)/1000));
        const totalTimeMinutes = Math.floor(totalTimeSec/60) + (totalTimeSec%60)/60;
        const totalTimeFormatted = `${String(Math.floor(totalTimeSec/60)).padStart(2,'0')}:${String(totalTimeSec%60).padStart(2,'0')}`;
        
        // Collect all data
        const currentSession = this.getCurrentSession();
        const roundInfo = {
            roundNumber: currentSession.roundNumber || document.getElementById('roundNumber')?.value || '',
            refereeName: currentSession.refereeName || document.getElementById('refereeName')?.value || '',
            scorerName: currentSession.scorerName || document.getElementById('scorerName')?.value || ''
        };
        
        const teamInfo = {
            teamNumber,
            teamName,
            teamMembers: teamMembers.split('\n').filter(m => m.trim()),
            startTime: start.toISOString(),
            endTime: end.toISOString(),
            totalTime: totalTimeMinutes,
            totalTimeSeconds: totalTimeSec,
            totalTimeFormatted: totalTimeFormatted,
            remarks: document.getElementById('remarks').value.trim()
        };
        
        // Get scoring data from session (calculated in Step 3)
        const scoring = {
            departureBonus: currentSession.departureBonus || 0,
            restartCount: currentSession.restartCount || 0,
            restartBonus: currentSession.restartBonus || 0,
            taskScores: currentSession.scoring || {}
        };
        
        console.log('Scoring data from session:', scoring);
        
        // Calculate final score
        let finalScore = scoring.departureBonus + scoring.restartBonus;
        Object.values(scoring.taskScores).forEach(taskScoring => {
            Object.values(taskScoring).forEach(score => {
                finalScore += score;
            });
        });
        
        // Create score record
        const scoreRecord = {
            id: Date.now(),
            timestamp: new Date().toISOString(),
            roundInfo,
            teamInfo,
            selectedTasks: currentSession.selectedTasks,
            scoring,
            finalScore,
            totalTime: totalTimeMinutes
        };
        
        // Save to history in IndexedDB
        console.log('Saving score record:', scoreRecord);
        this.saveScoreToHistory(scoreRecord).then(() => {
            console.log('Scoring history now has', this.data.scoringHistory.length, 'records');
            console.log('Score saved successfully');
            
            // Show success message and ask for next action
            console.log('Showing submission success modal');
            this.showSubmissionSuccess(scoreRecord);
        }).catch(e => {
            console.error('Failed to save score', e);
            this.showMessage('Error saving score: ' + e.message, 'error');
        });
    }

    showSubmissionSuccess(scoreRecord) {
        console.log('Building success modal HTML');
        const successHTML = `
            <div class="modal" id="submissionSuccessModal">
                <div class="modal-content">
                    <span class="modal-close" onclick="app.hideModal('submissionSuccessModal')">&times;</span>
                    <div class="modal-header">
                        <h3>Score Submitted Successfully!</h3>
                    </div>
                    <div class="modal-body">
                        <div class="success-summary">
                            <h4>Score Summary</h4>
                            <div class="summary-item">
                                <span>Team:</span>
                                <span>${scoreRecord.teamInfo.teamNumber} - ${scoreRecord.teamInfo.teamName}</span>
                            </div>
                            <div class="summary-item">
                                <span>Final Score:</span>
                                <span><strong>${scoreRecord.finalScore} points</strong></span>
                            </div>
                            <div class="summary-item">
                                <span>Total Time:</span>
                                <span>${scoreRecord.teamInfo.totalTimeFormatted}</span>
                            </div>
                            <div class="summary-item">
                                <span>Tasks Completed:</span>
                                <span>${scoreRecord.selectedTasks.length} tasks</span>
                            </div>
                        </div>
                        
                        <p>What would you like to do next?</p>
                        
                        <div class="modal-actions">
                            <button class="btn-secondary" onclick="app.backToStep(3)">Go back to Step 3</button>
                            <button class="btn-secondary" onclick="app.backToStep(2)">Go back to Step 2</button>
                            <button class="btn-primary" onclick="app.goToMenuFromSubmission()">Go to Menu</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        console.log('Inserting modal into DOM');
        document.body.insertAdjacentHTML('beforeend', successHTML);
        console.log('Calling showModal');
        this.showModal('submissionSuccessModal');
    }

    backToStep(step) {
        this.hideModal('submissionSuccessModal');
        this.loadStep(step);
    }

    goToMenuFromSubmission() {
        this.hideModal('submissionSuccessModal');
        // Reset current session
        this.currentSession = null;
        this.navigateTo('menu');
    }

    startNewScoring() {
        this.hideModal('submissionSuccessModal');
        // Reset current session
        this.currentSession = null;
        // Go back to step 1
        this.loadStep(1);
    }

    goToHistory() {
        this.hideModal('submissionSuccessModal');
        this.navigateTo('scoringHistory');
    }

    // Task Selection Modal
    showTaskSelectionModal() {
        const taskLibrary = this.data.taskLibrary || [];
        const currentSession = this.getCurrentSession();
        const selectedTaskIds = currentSession.selectedTasks ? currentSession.selectedTasks.map(t => t.id) : [];
        
        const modalHTML = `
            <div class="modal" id="taskSelectionModal">
                <div class="modal-content">
                    <span class="modal-close" onclick="app.hideModal('taskSelectionModal')">&times;</span>
                    <div class="modal-header">
                        <h3>Select Tasks from Library</h3>
                    </div>
                    <div class="modal-body">
                        ${taskLibrary.length === 0 ? 
                            '<p>No tasks in library yet. Create some tasks first.</p>' :
                            `
                            <div class="task-library">
                                <div class="library-header">
                                    <span>${taskLibrary.length} tasks available</span>
                                    <span class="selected-count">${selectedTaskIds.length} / 7 selected</span>
                                </div>
                                <div class="library-tasks">
                                    ${taskLibrary.map(task => `
                                        <div class="library-task-item ${selectedTaskIds.includes(task.id) ? 'selected' : ''}" 
                                             onclick="app.toggleTaskSelection(${task.id})">
                                            <div class="task-checkbox">
                                                <input type="checkbox" ${selectedTaskIds.includes(task.id) ? 'checked' : ''} 
                                                       onchange="event.stopPropagation(); app.toggleTaskSelection(${task.id})">
                                            </div>
                                            <div class="task-content">
                                                ${task.image ? `<div class="task-thumbnail"><img src="${task.image}" alt="${task.name}" loading="lazy"></div>` : ''}
                                                <div class="task-info">
                                                    <h5>${task.name}</h5>
                                                    <p>${task.description || 'No description'}</p>
                                                    <div class="task-stats">
                                                        <span>${task.objectives.length} objectives</span>
                                                        <span>${task.objectives.reduce((sum, obj) => sum + (obj.points * obj.maxBoxes), 0)} max points</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                            `
                        }
                        
                        <div class="modal-actions">
                            <button class="btn-secondary" onclick="app.hideModal('taskSelectionModal')">Cancel</button>
                            <button class="btn-primary" onclick="app.confirmTaskSelection()">Add Selected Tasks</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        this.showModal('taskSelectionModal');
    }

    toggleTaskSelection(taskId) {
        const currentSession = this.getCurrentSession();
        if (!currentSession.selectedTasks) {
            currentSession.selectedTasks = [];
        }
        
        const existingIndex = currentSession.selectedTasks.findIndex(t => t.id === taskId);
        
        if (existingIndex >= 0) {
            // Remove task
            currentSession.selectedTasks.splice(existingIndex, 1);
        } else {
            // Add task (check limit)
            if (currentSession.selectedTasks.length >= 7) {
                this.showMessage('Maximum of 7 tasks allowed', 'error');
                return;
            }
            
            const task = this.data.taskLibrary.find(t => t.id === taskId);
            if (task) {
                currentSession.selectedTasks.push(task);
            }
        }
        
        this.saveCurrentSession();
        this.updateTaskSelectionDisplay();
    }

    updateTaskSelectionDisplay() {
        const currentSession = this.getCurrentSession();
        const selectedTaskIds = currentSession.selectedTasks ? currentSession.selectedTasks.map(t => t.id) : [];
        
        // Update checkboxes
        document.querySelectorAll('.library-task-item').forEach(item => {
            const taskId = parseInt(item.onclick.toString().match(/\d+/)[0]);
            if (selectedTaskIds.includes(taskId)) {
                item.classList.add('selected');
                item.querySelector('input[type="checkbox"]').checked = true;
            } else {
                item.classList.remove('selected');
                item.querySelector('input[type="checkbox"]').checked = false;
            }
        });
        
        // Update count
        const countElement = document.querySelector('.selected-count');
        if (countElement) {
            countElement.textContent = `${selectedTaskIds.length} / 7 selected`;
        }
    }

    confirmTaskSelection() {
        this.hideModal('taskSelectionModal');
        this.loadSelectedTasks();
        this.showMessage('Tasks added to selection!', 'success');
    }

    // Clear modal content when hiding
    hideModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.style.display = 'none';
            
            // Re-enable background scrolling
            document.body.classList.remove('modal-open');
            
            // Clear image data when closing create task modal
            if (modalId === 'createTaskModal') {
                this.clearImageData();
            }
            
            // Clear image data when closing edit task modal
            if (modalId === 'editTaskModal') {
                this.currentEditImageData = null;
            }
            
            // Clear temporary preset data when closing create preset modal
            if (modalId === 'createPresetModal') {
                this.tempPresetData = null;
            }
            
            // Remove modal from DOM after hiding to prevent accumulation
            setTimeout(() => {
                if (modal.parentNode) {
                    modal.parentNode.removeChild(modal);
                }
            }, 300);
        }
    }

    loadHistoryList() {
        console.log('loadHistoryList called');
        const container = document.getElementById('historyList');
        if (!container) {
            console.log('historyList container not found');
            return;
        }
        const history = this.data.scoringHistory || [];
        console.log('Scoring history has', history.length, 'items:', history);
        if (history.length === 0) {
            container.innerHTML = '<p class="no-tasks">No scores yet. Submit a score to see it here.</p>';
            return;
        }
        
        // Use the new table format with clickable rows (no time column)
        let html = `
            <div class="history-table-container">
            <table class="history-table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Team</th>
                        <th>Round</th>
                        <th class="text-right">Score</th>
                    </tr>
                </thead>
                <tbody>
        `;
        
        history.slice().reverse().forEach(item => {
            const date = new Date(item.timestamp);
            const dateStr = date.toLocaleDateString();
            const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const teamName = item.teamInfo?.teamName ?? '-';
            const teamNumber = item.teamInfo?.teamNumber ?? '';
            const roundStr = item.roundInfo?.roundNumber ?? '-';
            const final = item.finalScore ?? 0;
            
            html += `
                <tr class="history-row" onclick="app.showScoreDetails(${item.id})">
                    <td>
                        <div class="history-date">${dateStr}</div>
                        <div class="history-time">${timeStr}</div>
                    </td>
                    <td>
                        <div class="history-team-name">${teamName}</div>
                        ${teamNumber ? `<div class="history-team-number">#${teamNumber}</div>` : ''}
                    </td>
                    <td>${roundStr}</td>
                    <td class="text-right"><strong class="score-value">${final}</strong></td>
                </tr>
            `;
        });
        
        html += '</tbody></table></div>';
        container.innerHTML = html;
    }

    bindHistoryFilters() {
        const teamFilter = document.getElementById('teamFilter');
        const dateFilter = document.getElementById('dateFilter');
        const sortFilter = document.getElementById('sortFilter');

        if (teamFilter) {
            teamFilter.addEventListener('input', () => this.applyHistoryFilters());
        }
        if (dateFilter) {
            dateFilter.addEventListener('change', () => this.applyHistoryFilters());
        }
        if (sortFilter) {
            sortFilter.addEventListener('change', () => this.applyHistoryFilters());
        }
    }

    applyHistoryFilters() {
        const teamFilter = document.getElementById('teamFilter')?.value.toLowerCase() || '';
        const dateFilter = document.getElementById('dateFilter')?.value || '';
        const sortBy = document.getElementById('sortFilter')?.value || 'date';

        let filtered = [...(this.data.scoringHistory || [])];

        // Filter by team
        if (teamFilter) {
            filtered = filtered.filter(item => {
                const teamName = (item.teamInfo?.teamName || '').toLowerCase();
                const teamNumber = (item.teamInfo?.teamNumber || '').toString().toLowerCase();
                return teamName.includes(teamFilter) || teamNumber.includes(teamFilter);
            });
        }

        // Filter by date
        if (dateFilter) {
            filtered = filtered.filter(item => {
                const itemDate = new Date(item.timestamp).toISOString().split('T')[0];
                return itemDate === dateFilter;
            });
        }

        // Sort
        filtered.sort((a, b) => {
            if (sortBy === 'score') {
                return (b.finalScore || 0) - (a.finalScore || 0);
            } else if (sortBy === 'time') {
                return (a.teamInfo?.totalTimeSeconds || 0) - (b.teamInfo?.totalTimeSeconds || 0);
            } else {
                return new Date(b.timestamp) - new Date(a.timestamp);
            }
        });

        // Render filtered results
        this.renderFilteredHistory(filtered);
    }

    renderFilteredHistory(history) {
        const container = document.getElementById('historyList');
        if (!container) return;

        if (history.length === 0) {
            container.innerHTML = '<p class="no-tasks">No scores match your filters.</p>';
            return;
        }

        let html = `
            <div class="history-table-container">
            <table class="history-table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Team</th>
                        <th>Round</th>
                        <th class="text-right">Score</th>
                    </tr>
                </thead>
                <tbody>
        `;
        history.forEach(item => {
            const date = new Date(item.timestamp);
            const dateStr = date.toLocaleDateString();
            const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const teamName = item.teamInfo?.teamName ?? '-';
            const teamNumber = item.teamInfo?.teamNumber ?? '';
            const roundStr = item.roundInfo?.roundNumber ?? '-';
            const final = item.finalScore ?? 0;
            
            html += `
                <tr class="history-row" onclick="app.showScoreDetails(${item.id})">
                    <td>
                        <div class="history-date">${dateStr}</div>
                        <div class="history-time">${timeStr}</div>
                    </td>
                    <td>
                        <div class="history-team-name">${teamName}</div>
                        ${teamNumber ? `<div class="history-team-number">#${teamNumber}</div>` : ''}
                    </td>
                    <td>${roundStr}</td>
                    <td class="text-right"><strong class="score-value">${final}</strong></td>
                </tr>
            `;
        });
        html += '</tbody></table></div>';
        container.innerHTML = html;
    }

    showScoreDetails(scoreId) {
        const score = this.data.scoringHistory.find(s => s.id === scoreId);
        if (!score) {
            this.showMessage('Score record not found', 'error');
            return;
        }

        const date = new Date(score.timestamp);
        const dateStr = date.toLocaleDateString();
        const timeStr = date.toLocaleTimeString();

        // Build task breakdown
        let taskBreakdown = '';
        if (score.selectedTasks && score.selectedTasks.length > 0) {
            score.selectedTasks.forEach(task => {
                const taskScoring = score.scoring?.taskScores?.[task.id] || {};
                const taskTotal = Object.values(taskScoring).reduce((sum, val) => sum + val, 0);
                
                taskBreakdown += `
                    <div class="score-detail-task">
                        <h5>${task.name}</h5>
                        <div class="task-objectives-detail">
                `;
                
                task.objectives.forEach(obj => {
                    const objScore = taskScoring[obj.name] || 0;
                    const maxScore = obj.points * (obj.maxBoxes || 1);
                    taskBreakdown += `
                        <div class="objective-detail">
                            <span>${obj.name}</span>
                            <span>${objScore} / ${maxScore} pts</span>
                        </div>
                    `;
                });
                
                taskBreakdown += `
                        </div>
                        <div class="task-total-detail">Task Total: <strong>${taskTotal} points</strong></div>
                    </div>
                `;
            });
        }

        const modalHTML = `
            <div class="modal" id="scoreDetailsModal">
                <div class="modal-content">
                    <span class="modal-close" onclick="app.hideModal('scoreDetailsModal')">&times;</span>
                    <div class="modal-header">
                        <h3>Score Details</h3>
                    </div>
                    <div class="modal-body">
                        <div class="score-details-container">
                            <!-- Header Info -->
                            <div class="score-detail-header">
                                <div class="detail-row">
                                    <span class="detail-label">Date & Time:</span>
                                    <span class="detail-value">${dateStr} at ${timeStr}</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Round:</span>
                                    <span class="detail-value">${score.roundInfo?.roundNumber || '-'}</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Referee:</span>
                                    <span class="detail-value">${score.roundInfo?.refereeName || '-'}</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Scorer:</span>
                                    <span class="detail-value">${score.roundInfo?.scorerName || '-'}</span>
                                </div>
                            </div>

                            <!-- Team Info -->
                            <div class="score-detail-section">
                                <h4>Team Information</h4>
                                <div class="detail-row">
                                    <span class="detail-label">Team Number:</span>
                                    <span class="detail-value">${score.teamInfo?.teamNumber || '-'}</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Team Name:</span>
                                    <span class="detail-value">${score.teamInfo?.teamName || '-'}</span>
                                </div>
                                ${score.teamInfo?.teamMembers && score.teamInfo.teamMembers.length > 0 ? `
                                    <div class="detail-row">
                                        <span class="detail-label">Team Members:</span>
                                        <span class="detail-value">${score.teamInfo.teamMembers.join(', ')}</span>
                                    </div>
                                ` : ''}
                                <div class="detail-row">
                                    <span class="detail-label">Total Time:</span>
                                    <span class="detail-value">${score.teamInfo?.totalTimeFormatted || '00:00'}</span>
                                </div>
                                ${score.teamInfo?.remarks ? `
                                    <div class="detail-row">
                                        <span class="detail-label">Remarks:</span>
                                        <span class="detail-value">${score.teamInfo.remarks}</span>
                                    </div>
                                ` : ''}
                            </div>

                            <!-- Bonuses -->
                            <div class="score-detail-section">
                                <h4>Bonuses</h4>
                                <div class="detail-row">
                                    <span class="detail-label">Departure Bonus:</span>
                                    <span class="detail-value ${score.scoring?.departureBonus > 0 ? 'text-success' : ''}">${score.scoring?.departureBonus || 0} pts</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Restart Bonus:</span>
                                    <span class="detail-value ${score.scoring?.restartBonus > 0 ? 'text-success' : ''}">${score.scoring?.restartBonus || 0} pts</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Restarts Used:</span>
                                    <span class="detail-value">${score.scoring?.restartCount || 0}</span>
                                </div>
                            </div>

                            <!-- Task Breakdown -->
                            <div class="score-detail-section">
                                <h4>Task Breakdown</h4>
                                ${taskBreakdown || '<p class="no-tasks">No task data available</p>'}
                            </div>

                            <!-- Final Score -->
                            <div class="score-final-total">
                                <span>Final Score:</span>
                                <span class="final-score-value">${score.finalScore || 0} points</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        this.showModal('scoreDetailsModal');
    }

    exportHistory() {
        const history = this.data.scoringHistory || [];
        if (history.length === 0) {
            this.showMessage('No scoring history to export', 'info');
            return;
        }

        // Convert history to array format for CSV export
        const csvData = history.map(item => {
            const date = new Date(item.timestamp);
            return {
                'Date': date.toLocaleDateString(),
                'Time': date.toLocaleTimeString(),
                'Round': item.roundInfo?.roundNumber || '-',
                'Team Number': item.teamInfo?.teamNumber || '',
                'Team Name': (item.teamInfo?.teamName || '').replace(/,/g, ';'),
                'Final Score': item.finalScore || 0,
                'Total Time': item.teamInfo?.totalTimeFormatted || '00:00',
                'Departure Bonus': item.scoring?.departureBonus || 0,
                'Restart Bonus': item.scoring?.restartBonus || 0
            };
        });

        // Use fileHandler for proper Cordova export with share dialog
        const filename = `scoring-history-${new Date().toISOString().split('T')[0]}.csv`;
        
        window.fileHandler.exportCSV(csvData, filename)
            .then(result => {
                if (result.method === 'cordova-share') {
                    // User chose where to save via share dialog
                    this.showMessage('History exported successfully!', 'success');
                } else if (result.method === 'cordova-save') {
                    // File saved to app directory
                    this.showMessage('History saved! Use the share button to send it.', 'success');
                } else {
                    // Browser download
                    this.showMessage('History exported successfully!', 'success');
                }
            })
            .catch(error => {
                console.error('Export failed:', error);
                this.showMessage('Export failed: ' + error.message, 'error');
            });
    }

    loadPresetList() {
        const presetListContainer = document.getElementById('presetList');
        if (!presetListContainer) return;

        const presets = this.data.taskPresets || [];

        if (presets.length === 0) {
            presetListContainer.innerHTML = `
                <div class="no-presets">
                    <p class="no-tasks">No presets yet. Create one to get started.</p>
                </div>
            `;
            return;
        }

        let presetsHTML = '<div class="presets-compact-list">';
        presets.forEach(preset => {
            const totalPoints = preset.tasks.reduce((sum, task) => 
                sum + task.objectives.reduce((taskSum, obj) => 
                    taskSum + (obj.points * obj.maxBoxes), 0), 0);
            
            presetsHTML += `
                <div class="preset-card-compact" data-preset-id="${preset.id}">
                    <div class="preset-compact-info">
                        <h4 class="preset-compact-name">${preset.name}</h4>
                        <div class="preset-compact-stats">
                            <span>${preset.tasks.length} tasks</span>
                            <span>•</span>
                            <span>${totalPoints} pts</span>
                        </div>
                    </div>
                    <div class="preset-compact-actions">
                        <button class="btn-icon-sm btn-use" onclick="app.showUsePresetConfirmation(${preset.id})" title="Use Preset">
                            <img src="icons/Check.svg" alt="Use" class="icon">
                        </button>
                        <button class="btn-icon-sm" onclick="app.editPreset(${preset.id})" title="Edit">
                            <img src="icons/Edit.svg" alt="Edit" class="icon">
                        </button>
                        <button class="btn-icon-sm" onclick="app.deletePreset(${preset.id})" title="Delete">
                            <img src="icons/Delete.svg" alt="Delete" class="icon">
                        </button>
                    </div>
                </div>
            `;
        });
        presetsHTML += '</div>';

        presetListContainer.innerHTML = presetsHTML;
    }

    updatePresetStats() {
        const taskLibraryCount = document.getElementById('taskLibraryCount');
        const presetCount = document.getElementById('presetCount');
        
        if (taskLibraryCount) {
            taskLibraryCount.textContent = this.data.taskLibrary ? this.data.taskLibrary.length : 0;
        }
        
        if (presetCount) {
            presetCount.textContent = this.data.taskPresets ? this.data.taskPresets.length : 0;
        }
    }

    // Preset Management Methods
    showCreatePresetModal() {
        const taskLibrary = this.data.taskLibrary || [];
        
        if (taskLibrary.length === 0) {
            this.showMessage('No tasks in library. Create some tasks first.', 'error');
            return;
        }

        // Step 1: Enter preset details
        const modalHTML = `
            <div class="modal" id="createPresetModal">
                <div class="modal-content">
                    <span class="modal-close" onclick="app.hideModal('createPresetModal')">&times;</span>
                    <div class="modal-header">
                        <h3>Create New Preset - Step 1 of 2</h3>
                    </div>
                    <div class="modal-body">
                        <div class="form-group">
                            <label for="presetName">Preset Name *</label>
                            <input type="text" id="presetName" class="form-input" placeholder="Enter preset name" required>
                        </div>
                        <div class="form-group">
                            <label for="presetDescription">Description (Optional)</label>
                            <textarea id="presetDescription" class="form-textarea" placeholder="Describe this preset" rows="3"></textarea>
                        </div>
                    </div>
                    <div class="modal-actions">
                        <button class="btn-secondary" onclick="app.hideModal('createPresetModal')">Cancel</button>
                        <button class="btn-primary" onclick="app.goToPresetTaskSelection()">Next</button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        this.showModal('createPresetModal');
    }

    goToPresetTaskSelection() {
        const presetName = document.getElementById('presetName').value.trim();
        
        if (!presetName) {
            this.showMessage('Preset name is required', 'error');
            return;
        }

        // Store the values temporarily
        this.tempPresetData = {
            name: presetName,
            description: document.getElementById('presetDescription').value.trim()
        };

        // Update modal to step 2
        const taskLibrary = this.data.taskLibrary || [];
        const modalBody = document.querySelector('#createPresetModal .modal-body');
        const modalHeader = document.querySelector('#createPresetModal .modal-header h3');
        const modalActions = document.querySelector('#createPresetModal .modal-actions');

        modalHeader.textContent = 'Create New Preset - Step 2 of 2';
        
        modalBody.innerHTML = `
            <div class="preset-selection">
                <div class="preset-selection-header">
                    <span class="selection-label">Select Tasks (3-7 required)</span>
                    <span class="selection-count"><span id="presetSelectedCount">0</span> / 7 selected</span>
                </div>
                <div class="preset-task-library">
                    ${taskLibrary.map(task => `
                        <div class="preset-task-item" onclick="app.togglePresetTaskSelection(${task.id})">
                            <div class="task-checkbox">
                                <input type="checkbox" id="presetTask_${task.id}" onchange="event.stopPropagation(); app.togglePresetTaskSelection(${task.id})">
                            </div>
                            <div class="task-content">
                                ${task.image ? `<div class="task-thumbnail"><img src="${task.image}" alt="${task.name}"></div>` : ''}
                                <div class="task-info">
                                    <h5>${task.name}</h5>
                                    <p>${task.description || 'No description'}</p>
                                    <div class="task-stats">
                                        <span>${task.objectives.length} objectives</span>
                                        <span>${task.objectives.reduce((sum, obj) => sum + (obj.points * obj.maxBoxes), 0)} max points</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;

        modalActions.innerHTML = `
            <button class="btn-secondary" onclick="app.backToPresetInfo()">Back</button>
            <button class="btn-primary" onclick="app.createPreset()" id="createPresetBtn" disabled>Create Preset</button>
        `;

        this.updatePresetSelectionCount();
    }

    backToPresetInfo() {
        const modalBody = document.querySelector('#createPresetModal .modal-body');
        const modalHeader = document.querySelector('#createPresetModal .modal-header h3');
        const modalActions = document.querySelector('#createPresetModal .modal-actions');

        modalHeader.textContent = 'Create New Preset - Step 1 of 2';

        modalBody.innerHTML = `
            <div class="form-group">
                <label for="presetName">Preset Name *</label>
                <input type="text" id="presetName" class="form-input" placeholder="Enter preset name" required value="${this.tempPresetData?.name || ''}">
            </div>
            <div class="form-group">
                <label for="presetDescription">Description (Optional)</label>
                <textarea id="presetDescription" class="form-textarea" placeholder="Describe this preset" rows="3">${this.tempPresetData?.description || ''}</textarea>
            </div>
        `;

        modalActions.innerHTML = `
            <button class="btn-secondary" onclick="app.hideModal('createPresetModal')">Cancel</button>
            <button class="btn-primary" onclick="app.goToPresetTaskSelection()">Next</button>
        `;
    }

    togglePresetTaskSelection(taskId) {
        const checkbox = document.getElementById(`presetTask_${taskId}`);
        const taskItem = checkbox.closest('.preset-task-item');
        
        if (checkbox.checked) {
            // Uncheck and remove selection
            checkbox.checked = false;
            taskItem.classList.remove('selected');
        } else {
            // Check if we can add more tasks
            const selectedCount = document.querySelectorAll('#createPresetModal input[type="checkbox"]:checked').length;
            if (selectedCount >= 7) {
                this.showMessage('Maximum of 7 tasks allowed', 'error');
                return;
            }
            
            // Check and add selection
            checkbox.checked = true;
            taskItem.classList.add('selected');
        }
        
        this.updatePresetSelectionCount();
    }

    updatePresetSelectionCount() {
        const selectedCount = document.querySelectorAll('#createPresetModal input[type="checkbox"]:checked').length;
        const countElement = document.getElementById('presetSelectedCount');
        const createBtn = document.getElementById('createPresetBtn');
        
        if (countElement) {
            countElement.textContent = selectedCount;
        }
        
        if (createBtn) {
            createBtn.disabled = selectedCount < 3 || selectedCount > 7;
        }
    }

    createPreset() {
        // Use temporarily stored data
        if (!this.tempPresetData || !this.tempPresetData.name) {
            this.showMessage('Preset name is required', 'error');
            return;
        }
        
        const selectedTasks = [];
        document.querySelectorAll('#createPresetModal input[type="checkbox"]:checked').forEach(checkbox => {
            const taskId = parseInt(checkbox.id.replace('presetTask_', ''));
            const task = this.data.taskLibrary.find(t => t.id === taskId);
            if (task) {
                selectedTasks.push(task);
            }
        });
        
        if (selectedTasks.length < 3) {
            this.showMessage('Please select at least 3 tasks', 'error');
            return;
        }
        
        if (selectedTasks.length > 7) {
            this.showMessage('Please select no more than 7 tasks', 'error');
            return;
        }
        
        const newPreset = {
            id: Date.now(),
            name: this.tempPresetData.name,
            description: this.tempPresetData.description,
            tasks: selectedTasks,
            createdAt: new Date().toISOString()
        };
        
        if (!this.data.taskPresets) {
            this.data.taskPresets = [];
        }
        this.data.taskPresets.push(newPreset);
        this.idbPut && this.idbPut('taskPresets', newPreset).catch(console.error);
        this.saveData();
        
        // Clear temporary data
        this.tempPresetData = null;
        
        this.hideModal('createPresetModal');
        this.loadPresetList();
        this.updatePresetStats();
        this.showMessage('Preset created successfully!', 'success');
    }

    showImportPresetModal() {
        const modalHTML = `
            <div class="modal" id="importPresetModal">
                <div class="modal-content">
                    <span class="modal-close" onclick="app.hideModal('importPresetModal')">&times;</span>
                    <div class="modal-header">
                        <h3>Import Preset</h3>
                    </div>
                    <div class="modal-body">
                        <div class="import-options">
                            <div class="import-option">
                                <h4>IMPORT FROM FILE</h4>
                                <p>Select a JSON preset file from your device</p>
                                <button class="btn-primary" onclick="app.importPresetFromFile()">
                                    <img src="icons/Upload.svg" alt="" class="icon icon-sm"> Choose File
                                </button>
                            </div>
                            
                            <div class="import-divider">
                                <span>OR</span>
                            </div>
                            
                            <div class="import-option">
                                <h4>IMPORT WITH TASKS</h4>
                                <p>Import a preset that includes all task definitions</p>
                                <button class="btn-secondary" onclick="app.importPresetWithTasks()">
                                    <img src="icons/Upload.svg" alt="" class="icon icon-sm"> Choose File with Tasks
                                </button>
                            </div>
                        </div>
                        
                        <div class="import-info">
                            <h4>IMPORT OPTIONS EXPLAINED:</h4>
                            <ul>
                                <li><strong>Import from File:</strong> Uses tasks from your current library</li>
                                <li><strong>Import with Tasks:</strong> Adds tasks to your library if they don't exist</li>
                            </ul>
                        </div>
                        
                        <div class="modal-actions">
                            <button class="btn-secondary" onclick="app.hideModal('importPresetModal')">Cancel</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        this.showModal('importPresetModal');
    }

    importPresetFromFile() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '*/*';  // Accept all files (like image upload does)
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    try {
                        const presetData = JSON.parse(e.target.result);
                        this.processPresetImport(presetData, false);
                    } catch (error) {
                        this.showMessage('Invalid JSON file', 'error');
                    }
                };
                reader.readAsText(file);
            }
        };
        input.click();
    }

    importPresetWithTasks() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '*/*';  // Accept all files (like image upload does)
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    try {
                        const presetData = JSON.parse(e.target.result);
                        this.processPresetImport(presetData, true);
                    } catch (error) {
                        this.showMessage('Invalid JSON file', 'error');
                    }
                };
                reader.readAsText(file);
            }
        };
        input.click();
    }

    processPresetImport(presetData, includeTasks) {
        // Handle "all-presets" format
        if (presetData.presets && Array.isArray(presetData.presets)) {
            this.processAllPresetsImport(presetData, includeTasks);
            return;
        }
        
        if (!presetData.name || !presetData.tasks || !Array.isArray(presetData.tasks)) {
            this.showMessage('Invalid preset format', 'error');
            return;
        }
        
        if (presetData.tasks.length < 3 || presetData.tasks.length > 7) {
            this.showMessage('Preset must contain 3-7 tasks', 'error');
            return;
        }
        
        // Debug: Log imported task data
        console.log('=== IMPORTING PRESET ===');
        console.log('Preset name:', presetData.name);
        console.log('Tasks with images:', presetData.tasks.map(task => ({
            name: task.name,
            hasImage: !!task.image,
            imageLength: task.image ? task.image.length : 0,
            imagePreview: task.image ? task.image.substring(0, 50) + '...' : 'No image'
        })));
        
        let tasksToUse = [];
        let tasksAddedToLibrary = 0;
        
        presetData.tasks.forEach(task => {
            // Check if task exists in library by ID first, then by name
            let existingTask = this.data.taskLibrary.find(t => t.id === task.id);
            if (!existingTask) {
                existingTask = this.data.taskLibrary.find(t => t.name === task.name);
            }
            
            if (existingTask) {
                tasksToUse.push(existingTask);
            } else if (includeTasks) {
                // Add new task to library with complete data
                const newTask = {
                    id: task.id || Date.now() + Math.random(),
                    name: task.name,
                    description: task.description || '',
                    image: task.image || null,
                    objectives: task.objectives || []
                };
                
                console.log('Adding new task to library:', {
                    name: newTask.name,
                    hasImage: !!newTask.image,
                    imageLength: newTask.image ? newTask.image.length : 0
                });
                
                this.data.taskLibrary.push(newTask);
                tasksToUse.push(newTask);
                tasksAddedToLibrary++;
            } else {
                this.showMessage(`Task "${task.name}" not found in library. Use "Import with Tasks" to add missing tasks.`, 'error');
                return;
            }
        });
        
        const newPreset = {
            id: Date.now(),
            name: presetData.name,
            description: presetData.description || '',
            tasks: tasksToUse,
            createdAt: new Date().toISOString()
        };
        
        if (!this.data.taskPresets) {
            this.data.taskPresets = [];
        }
        this.data.taskPresets.push(newPreset);
        this.idbPut && this.idbPut('taskPresets', newPreset).catch(console.error);
        this.saveData();
        
        this.hideModal('importPresetModal');
        this.loadPresetList();
        this.updatePresetStats();
        
        let message = 'Preset imported successfully!';
        if (tasksAddedToLibrary > 0) {
            message += ` ${tasksAddedToLibrary} task(s) added to library.`;
        }
        this.showMessage(message, 'success');
    }

    processAllPresetsImport(data, includeTasks) {
        let presetsAdded = 0;
        let tasksAddedToLibrary = 0;
        
        // First, add all tasks to library if includeTasks is true
        if (includeTasks && data.taskLibrary) {
            data.taskLibrary.forEach(task => {
                const existingTask = this.data.taskLibrary.find(t => t.id === task.id || t.name === task.name);
                if (!existingTask) {
                    const newTask = {
                        id: task.id || Date.now() + Math.random(),
                        name: task.name,
                        description: task.description || '',
                        image: task.image || null,
                        objectives: task.objectives || []
                    };
                    this.data.taskLibrary.push(newTask);
                    tasksAddedToLibrary++;
                }
            });
        }
        
        // Then import all presets
        data.presets.forEach(presetData => {
            if (!presetData.name || !presetData.tasks || !Array.isArray(presetData.tasks)) {
                return; // Skip invalid presets
            }
            
            if (presetData.tasks.length < 3 || presetData.tasks.length > 7) {
                return; // Skip invalid presets
            }
            
            let tasksToUse = [];
            
            presetData.tasks.forEach(task => {
                // Find task in library by ID or name
                let existingTask = this.data.taskLibrary.find(t => t.id === task.id);
                if (!existingTask) {
                    existingTask = this.data.taskLibrary.find(t => t.name === task.name);
                }
                
                if (existingTask) {
                    tasksToUse.push(existingTask);
                } else if (includeTasks) {
                    // Add new task to library
                    const newTask = {
                        id: task.id || Date.now() + Math.random(),
                        name: task.name,
                        description: task.description || '',
                        image: task.image || null,
                        objectives: task.objectives || []
                    };
                    this.data.taskLibrary.push(newTask);
                    tasksToUse.push(newTask);
                    tasksAddedToLibrary++;
                }
            });
            
            if (tasksToUse.length >= 3) {
                const newPreset = {
                    id: Date.now() + Math.random(),
                    name: presetData.name,
                    description: presetData.description || '',
                    tasks: tasksToUse,
                    createdAt: new Date().toISOString()
                };
                
                if (!this.data.taskPresets) {
                    this.data.taskPresets = [];
                }
                this.data.taskPresets.push(newPreset);
                presetsAdded++;
            }
        });
        
        // After bulk import
        if (presetsAdded > 0) {
            this.idbBulkPut && this.idbBulkPut('taskPresets', this.data.taskPresets).catch(console.error);
        }
        if (tasksAddedToLibrary > 0) {
            this.idbBulkPut && this.idbBulkPut('taskLibrary', this.data.taskLibrary).catch(console.error);
        }
        this.saveData();
        this.hideModal('importPresetModal');
        this.loadPresetList();
        this.updatePresetStats();
        
        let message = `${presetsAdded} preset(s) imported successfully!`;
        if (tasksAddedToLibrary > 0) {
            message += ` ${tasksAddedToLibrary} task(s) added to library.`;
        }
        this.showMessage(message, 'success');
    }

    showExportPresetModal() {
        const presets = this.data.taskPresets || [];
        
        if (presets.length === 0) {
            this.showMessage('No presets to export', 'error');
            return;
        }

        const modalHTML = `
            <div class="modal" id="exportPresetModal">
                <div class="modal-content">
                    <span class="modal-close" onclick="app.hideModal('exportPresetModal')">&times;</span>
                    <div class="modal-header">
                        <h3>Export Preset</h3>
                    </div>
                    <div class="modal-body">
                        <div class="export-options">
                            <div class="export-option">
                                <h4>Choose a preset to export</h4>
                                <div class="preset-selection-list">
                                    ${presets.map(preset => `
                                        <div class="preset-selection-item" onclick="app.exportSinglePreset(${preset.id})">
                                            <div class="preset-info">
                                                <h5>${preset.name}</h5>
                                                <p>${preset.tasks.length} tasks</p>
                                            </div>
                                            <i class="fas fa-download"></i>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        </div>
                        
                        <div class="modal-actions">
                            <button class="btn-secondary" onclick="app.hideModal('exportPresetModal')">Cancel</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        this.showModal('exportPresetModal');
    }

    exportSinglePreset(presetId) {
        const preset = this.data.taskPresets.find(p => p.id === presetId);
        if (!preset) return;
        
        const exportData = {
            name: preset.name,
            description: preset.description,
            tasks: preset.tasks.map(task => ({
                id: task.id,
                name: task.name,
                description: task.description,
                image: task.image || null,
                objectives: task.objectives.map(obj => ({
                    name: obj.name,
                    points: obj.points,
                    maxBoxes: obj.maxBoxes,
                    type: obj.type
                }))
            })),
            exportedAt: new Date().toISOString(),
            version: '1.0'
        };
        
        // Debug: Log the export data to check if images are included
        console.log('Exporting preset with tasks:', exportData.tasks.map(t => ({ 
            name: t.name, 
            hasImage: !!t.image, 
            imageLength: t.image ? t.image.length : 0 
        })));
        
        this.downloadPresetFile(exportData, preset.name);
        this.hideModal('exportPresetModal');
    }

    exportAllPresets() {
        const exportData = {
            presets: this.data.taskPresets.map(preset => ({
                id: preset.id,
                name: preset.name,
                description: preset.description,
                tasks: preset.tasks.map(task => ({
                    id: task.id,
                    name: task.name,
                    description: task.description,
                    image: task.image || null,
                    objectives: task.objectives.map(obj => ({
                        name: obj.name,
                        points: obj.points,
                        maxBoxes: obj.maxBoxes,
                        type: obj.type
                    }))
                })),
                createdAt: preset.createdAt
            })),
            taskLibrary: this.data.taskLibrary.map(task => ({
                id: task.id,
                name: task.name,
                description: task.description,
                image: task.image || null,
                objectives: task.objectives.map(obj => ({
                    name: obj.name,
                    points: obj.points,
                    maxBoxes: obj.maxBoxes,
                    type: obj.type
                }))
            })),
            exportedAt: new Date().toISOString(),
            version: '1.0'
        };
        
        // Debug: Log the export data to check if images are included
        console.log('Exporting all presets with tasks:', exportData.presets.map(p => ({
            name: p.name,
            tasks: p.tasks.map(t => ({ 
                name: t.name, 
                hasImage: !!t.image, 
                imageLength: t.image ? t.image.length : 0 
            }))
        })));
        
        this.downloadPresetFile(exportData, 'all-presets');
        this.hideModal('exportPresetModal');
    }

    downloadPresetFile(data, filename) {
        // Use fileHandler for proper Cordova export with share dialog
        const fullFilename = `${filename}-preset-${new Date().toISOString().split('T')[0]}.json`;
        
        window.fileHandler.exportJSON(data, fullFilename)
            .then(result => {
                if (result.method === 'cordova-share') {
                    // User chose where to save via share dialog
                    this.showMessage('Preset exported successfully!', 'success');
                } else if (result.method === 'cordova-save') {
                    // File saved to app directory - show path
                    this.showMessage('Preset saved! Use share button to send it.', 'success');
                    console.log('File saved at:', result.path);
                } else {
                    // Browser download
                    this.showMessage('Preset exported successfully!', 'success');
                }
            })
            .catch(error => {
                console.error('Export failed:', error);
                this.showMessage('Export failed: ' + error.message, 'error');
            });
    }

    // Debug function to check task data
    debugTaskData() {
        console.log('=== TASK LIBRARY DEBUG ===');
        console.log('Task Library:', this.data.taskLibrary.map(task => ({
            id: task.id,
            name: task.name,
            hasImage: !!task.image,
            imageLength: task.image ? task.image.length : 0,
            imagePreview: task.image ? task.image.substring(0, 50) + '...' : 'No image'
        })));
        
        console.log('=== PRESETS DEBUG ===');
        console.log('Presets:', this.data.taskPresets.map(preset => ({
            id: preset.id,
            name: preset.name,
            tasks: preset.tasks.map(task => ({
                id: task.id,
                name: task.name,
                hasImage: !!task.image,
                imageLength: task.image ? task.image.length : 0,
                imagePreview: task.image ? task.image.substring(0, 50) + '...' : 'No image'
            }))
        })));
    }

    showUsePresetConfirmation(presetId) {
        const preset = this.data.taskPresets.find(p => p.id === presetId);
        if (!preset) return;

        // Calculate task points
        const tasksWithPoints = preset.tasks.map(task => {
            const totalPoints = task.objectives.reduce((sum, obj) => 
                sum + (obj.points * obj.maxBoxes), 0);
            return {
                name: task.name,
                points: totalPoints
            };
        });

        const totalPoints = tasksWithPoints.reduce((sum, task) => sum + task.points, 0);

        const modalHTML = `
            <div class="modal" id="usePresetConfirmModal">
                <div class="modal-content">
                    <span class="modal-close" onclick="app.hideModal('usePresetConfirmModal')">&times;</span>
                    <div class="modal-header">
                        <h3>Use Preset: ${preset.name}</h3>
                    </div>
                    <div class="modal-body">
                        <p class="confirm-message">Do you want to use this preset for a new scoring session?</p>
                        
                        <div class="preset-tasks-preview">
                            <h4>Tasks Included:</h4>
                            <div class="tasks-preview-list">
                                ${tasksWithPoints.map(task => `
                                    <div class="task-preview-item">
                                        <span class="task-preview-name">${task.name}</span>
                                        <span class="task-preview-points">${task.points} pts</span>
                                    </div>
                                `).join('')}
                            </div>
                            <div class="preset-total-points">
                                <strong>Total Points:</strong> ${totalPoints}
                            </div>
                        </div>
                    </div>
                    <div class="modal-actions">
                        <button class="btn-secondary" onclick="app.hideModal('usePresetConfirmModal')">Cancel</button>
                        <button class="btn-primary" onclick="app.confirmUsePreset(${presetId})">
                            <img src="icons/Check.svg" alt="" class="icon icon-sm"> Use Preset
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        this.showModal('usePresetConfirmModal');
    }

    confirmUsePreset(presetId) {
        this.hideModal('usePresetConfirmModal');
        this.usePreset(presetId);
    }

    usePreset(presetId) {
        const preset = this.data.taskPresets.find(p => p.id === presetId);
        if (!preset) return;
        
        // Navigate to new scoring section and load the preset
        this.navigateTo('newScoring');
        
        // Set the preset tasks in the current session, but start at step 1
        setTimeout(() => {
            const currentSession = this.getCurrentSession();
            currentSession.selectedTasks = [...preset.tasks];
            currentSession.preset = preset.name; // Store preset name for reference
            this.loadStep(1); // Start at step 1 (Round Info) instead of skipping it
            this.showMessage(`Preset "${preset.name}" loaded! Fill in round info to continue.`, 'success');
        }, 500);
    }

    editPreset(presetId) {
        const preset = this.data.taskPresets.find(p => p.id === presetId);
        if (!preset) {
            this.showMessage('Preset not found', 'error');
            return;
        }

        const modalHTML = `
            <div class="modal" id="editPresetModal">
                <div class="modal-content">
                    <span class="modal-close" onclick="app.hideModal('editPresetModal')">&times;</span>
                    <div class="modal-header">
                        <h3>Edit Preset</h3>
                    </div>
                    <div class="modal-body">
                        <div class="form-group">
                            <label for="editPresetName">Preset Name *</label>
                            <input type="text" id="editPresetName" class="form-input" value="${preset.name}" required>
                        </div>
                        <div class="form-group">
                            <label for="editPresetDescription">Description</label>
                            <textarea id="editPresetDescription" class="form-textarea" rows="3">${preset.description || ''}</textarea>
                        </div>
                        
                        <div class="preset-selection">
                            <h4>Tasks in Preset</h4>
                            <div class="preset-selection-stats">
                                <span class="selected-count" id="editPresetSelectedCount">${preset.tasks.length} task(s) selected</span>
                            </div>
                            <div class="preset-task-library" id="editPresetTaskLibrary">
                                <!-- Task library will be loaded here -->
                            </div>
                        </div>
                        
                        <div class="modal-actions">
                            <button class="btn-secondary" onclick="app.hideModal('editPresetModal')">Cancel</button>
                            <button class="btn-primary" onclick="app.savePresetEdits(${presetId})">Save Changes</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        this.showModal('editPresetModal');
        this.renderEditPresetTaskLibrary(presetId, preset.tasks.map(t => t.id));
    }

    renderEditPresetTaskLibrary(presetId, selectedTaskIds) {
        const container = document.getElementById('editPresetTaskLibrary');
        if (!container) return;

        const taskLibrary = this.data.taskLibrary || [];
        
        if (taskLibrary.length === 0) {
            container.innerHTML = '<p class="no-tasks">No tasks in library. Create tasks first!</p>';
            return;
        }

        let html = '';
        taskLibrary.forEach(task => {
            const isSelected = selectedTaskIds.includes(task.id);
            const totalPoints = task.objectives.reduce((sum, obj) => {
                return sum + (obj.points * (obj.maxBoxes || 1));
            }, 0);

            html += `
                <div class="preset-task-item ${isSelected ? 'selected' : ''}" onclick="app.toggleEditPresetTask(${presetId}, ${task.id})">
                    <div class="task-checkbox">
                        <input type="checkbox" ${isSelected ? 'checked' : ''} onchange="event.stopPropagation(); app.toggleEditPresetTask(${presetId}, ${task.id})">
                    </div>
                    <div class="task-content">
                        ${task.image ? `<div class="task-thumbnail"><img src="${task.image}" alt="${task.name}"></div>` : ''}
                        <div class="task-info">
                            <h5>${task.name}</h5>
                            <p>${task.description || 'No description'}</p>
                            <div class="task-stats">
                                <span>${task.objectives.length} objectives</span>
                                <span>${totalPoints} max points</span>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        });

        container.innerHTML = html;
    }

    toggleEditPresetTask(presetId, taskId) {
        const checkbox = event.target.closest('.preset-task-item').querySelector('input[type="checkbox"]');
        const wasChecked = checkbox.checked;
        checkbox.checked = !wasChecked;

        const item = event.target.closest('.preset-task-item');
        if (checkbox.checked) {
            item.classList.add('selected');
        } else {
            item.classList.remove('selected');
        }

        // Update count
        const selectedCount = document.querySelectorAll('#editPresetTaskLibrary .preset-task-item.selected').length;
        const countElement = document.getElementById('editPresetSelectedCount');
        if (countElement) {
            countElement.textContent = `${selectedCount} task(s) selected`;
        }
    }

    async savePresetEdits(presetId) {
        const name = document.getElementById('editPresetName').value.trim();
        const description = document.getElementById('editPresetDescription').value.trim();

        if (!name) {
            this.showMessage('Please enter a preset name', 'error');
            return;
        }

        // Get selected tasks
        const selectedCheckboxes = document.querySelectorAll('#editPresetTaskLibrary input[type="checkbox"]:checked');
        const selectedTaskIds = Array.from(selectedCheckboxes).map(cb => {
            return parseInt(cb.closest('.preset-task-item').querySelector('input').value || 
                   cb.closest('.preset-task-item').getAttribute('onclick').match(/\d+/g)[1]);
        });

        // Get actual task IDs from the DOM
        const selectedTasks = [];
        document.querySelectorAll('#editPresetTaskLibrary .preset-task-item.selected').forEach(item => {
            const taskId = parseInt(item.getAttribute('onclick').match(/toggleEditPresetTask\(\d+,\s*(\d+)\)/)[1]);
            const task = this.data.taskLibrary.find(t => t.id === taskId);
            if (task) {
                selectedTasks.push(task);
            }
        });

        if (selectedTasks.length === 0) {
            this.showMessage('Please select at least one task', 'error');
            return;
        }

        // Find and update the preset
        const presetIndex = this.data.taskPresets.findIndex(p => p.id === presetId);
        if (presetIndex === -1) {
            this.showMessage('Preset not found', 'error');
            return;
        }

        this.data.taskPresets[presetIndex] = {
            ...this.data.taskPresets[presetIndex],
            name,
            description,
            tasks: selectedTasks,
            lastModified: new Date().toISOString()
        };

        // Save to IndexedDB
        try {
            await this.idbPut('taskPresets', this.data.taskPresets[presetIndex]);
            this.hideModal('editPresetModal');
            this.showMessage('Preset updated successfully!', 'success');
            this.loadPresetList();
            this.updatePresetStats();
        } catch (error) {
            console.error('Error saving preset:', error);
            this.showMessage('Error saving preset changes', 'error');
        }
    }

    deletePreset(presetId) {
        if (confirm('Are you sure you want to delete this preset?')) {
            this.data.taskPresets = this.data.taskPresets.filter(p => p.id !== presetId);
            // Reflect delete in IndexedDB as well
            if (this.db) {
                try {
                    const tx = this.db.transaction('taskPresets', 'readwrite');
                    tx.objectStore('taskPresets').delete(presetId);
                } catch (e) { console.error(e); }
            }
            this.saveData();
            this.loadPresetList();
            this.updatePresetStats();
            this.showMessage('Preset deleted successfully!', 'success');
        }
    }

    createNewPreset() {
        // Will be implemented in next phase
        console.log('Creating new preset');
    }

    importPreset() {
        // Will be implemented in next phase
        console.log('Importing preset');
    }

    exportPreset() {
        // Will be implemented in next phase
        console.log('Exporting preset');
    }

    updateSetting(key, value) {
        this.data.settings[key] = value;
        this.saveData();
    }

    clearAllData() {
        if (confirm('Are you sure you want to clear all data? This action cannot be undone.')) {
            localStorage.clear();
            this.data = {
                scoringHistory: [],
                taskPresets: [],
                taskLibrary: [],
                settings: {
                    defaultReferee: '',
                    defaultScorer: '',
                    autoSave: true
                }
            };
            this.showMessage('All data cleared successfully', 'success');
        }
    }

    backupData() {
        const backup = {
            timestamp: new Date().toISOString(),
            data: this.data
        };
        
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `wer-scoring-backup-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
        
        this.showMessage('Data backup created successfully', 'success');
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new WERScoringApp();
});

// Handle page visibility changes
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        // Save data when app goes to background
        if (window.app && window.app.data.settings.autoSave) {
            window.app.saveData();
        }
    }
});

// Handle beforeunload for browser
window.addEventListener('beforeunload', () => {
    if (window.app && window.app.data.settings.autoSave) {
        window.app.saveData();
    }
});
