// === src/db.js ===
// Слой локального хранения в IndexedDB с поддержкой раздельных ролей, Паспорта проекта, Конструктора Умов,
// трёхуровневого кольцевого буфера автосохранения и экспорта/импорта.

(function(root) {
  'use strict';

  var DB_NAME = 'NeuroSmithDB';
  var DB_VERSION = 1;
  var STORES = ['profiles', 'projects', 'sessions', 'receipts'];

  var DBManager = {
    db: null,
    initialized: false,
    init: function() {
      var self = this;
      return new Promise(function(resolve, reject) {
        if (self.initialized) {
          resolve();
          return;
        }

        var request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = function(event) {
          var db = event.target.result;

          // profiles — глобальный пул профилей AI-шлюзов и GitHub-токенов
          if (!db.objectStoreNames.contains('profiles')) {
            var profileStore = db.createObjectStore('profiles', { keyPath: 'id' });
            profileStore.createIndex('name', 'name', { unique: false });
          }

          // projects — профили репозиториев
          if (!db.objectStoreNames.contains('projects')) {
            var projectStore = db.createObjectStore('projects', { keyPath: 'id' });
            projectStore.createIndex('ownerRepo', 'ownerRepo', { unique: true });
          }

          // sessions — независимые ветки чатов
          if (!db.objectStoreNames.contains('sessions')) {
            var sessionStore = db.createObjectStore('sessions', { keyPath: 'id' });
            sessionStore.createIndex('projectId', 'projectId', { unique: false });
            sessionStore.createIndex('roomId', 'roomId', { unique: false });
          }

          // receipts — журнал чеков
          if (!db.objectStoreNames.contains('receipts')) {
            var receiptStore = db.createObjectStore('receipts', { keyPath: 'id' });
            receiptStore.createIndex('projectId', 'projectId', { unique: false });
          }

          // Заполнение профиля по умолчанию
          var profileStore = event.target.result.transaction('profiles', 'readwrite').objectStore('profiles');
          profileStore.put({
            id: 'default',
            name: 'Пользователь',
            githubToken: '',
            platform: 'Capacitor',
            baseUrl: 'https://api.neurosmith.ai',
            apiKey: '',
            roles: {
              theorist: {
                id: 'gpt-4',
                gateway: 'default',
                apiKey: '',
                persona: 'Теоретик — структурирует, анализирует, выстраивает логику, формулирует концепции.'
              },
              technician: {
                id: 'gpt-4-turbo',
                gateway: 'default',
                apiKey: '',
                persona: 'Техник — реализует, пишет код, улучшает архитектуру, debug-ит решения.'
              },
              doctor: {
                id: 'gpt-4-all',
                gateway: 'default',
                apiKey: '',
                persona: 'Доктор — диагност, выявляет ошибки, предлагает оптимальные пути решения, анализирует логи.'
              },
              direct: {
                id: 'gpt-4-quick',
                gateway: 'default',
                apiKey: '',
                persona: 'Прямой — кратко, по делу, без лишней болтовни. Выполняет задачи мгновенно.'
              },
              router: {
                id: 'gpt-4-turbo',
                gateway: 'default',
                apiKey: '',
                persona: 'Маршрутизатор — анализирует контекст и перенаправляет задачу в наиболее подходящую комнату.'
              }
            },
            tariffs: {
              econom: {
                name: 'Эконом',
                model: 'gpt-3.5-turbo',
                inputPrice: 0.0001,
                outputPrice: 0.0002,
                multiplier: 1.0
              },
              expert: {
                name: 'Знаток',
                model: 'gpt-4',
                inputPrice: 0.003,
                outputPrice: 0.006,
                multiplier: 1.5
              },
              pro: {
                name: 'Профи',
                model: 'gpt-4-turbo',
                inputPrice: 0.01,
                outputPrice: 0.03,
                multiplier: 2.0
              },
              master: {
                name: 'Мастер',
                model: 'gpt-4-all',
                inputPrice: 0.03,
                outputPrice: 0.09,
                multiplier: 3.0
              }
            },
            aiPulsp: {
              foldThreshold: 100,
              overloadThreshold: 0.9
            }
          });
        };

        request.onsuccess = function(event) {
          self.db = event.target.result;
          self.initialized = true;
          console.log('IndexedDB initialized');
          resolve();
        };

        request.onerror = function(event) {
          console.error('IndexedDB error:', event.target.error);
          // Аварийный режим: показать карточку с ошибкой
          var errorBanner = document.createElement('div');
          errorBanner.id = 'db-error-banner';
          errorBanner.className = 'error-banner';
          errorBanner.innerHTML =
            '<div class="error-banner-header">' +
              '<span class="error-title">⚠️ Сбой локальной базы данных</span>' +
              '<button class="error-close" data-action="close">×</button>' +
            '</div>' +
            '<div class="error-details">' +
              '<p>Не удалось открыть IndexedDB. Это может быть связано с блокировкой браузером или повреждением базы.</p>' +
              '<div class="error-actions">' +
                '<button class="error-copy" data-action="export">📥 Экспортировать аварийный дамп</button>' +
                '<button class="error-rebuild" data-action="rebuild">🔄 Пересоздать чистую базу</button>' +
              '</div>' +
            '</div>';
          document.body.appendChild(errorBanner);

          errorBanner.querySelector('.error-close').onclick = function() {
            errorBanner.style.display = 'none';
          };

          errorBanner.querySelector('.error-copy').onclick = function() {
            if (self.db) {
              self.exportDB().then(function(data) {
                var jsonStr = JSON.stringify(data, null, 2);
                root.NET.copyToClipboard(jsonStr);
                root.__showToast('Дамп экспортирован в буфер обмена');
              });
            } else {
              root.__showToast('База недоступна для экспорта');
            }
          };

          errorBanner.querySelector('.error-rebuild').onclick = function() {
            indexedDB.deleteDatabase(DB_NAME).onsuccess = function() {
              location.reload();
            };
          };

          reject(new Error('IndexedDB initialization failed'));
        };
      });
    },
    getProfile: function() {
      var self = this;
      return new Promise(function(resolve, reject) {
        var tx = self.db.transaction('profiles', 'readonly');
        var store = tx.objectStore('profiles');
        var req = store.get('default');
        req.onsuccess = function() {
          if (req.result) {
            resolve(req.result);
          } else {
            resolve(null);
          }
        };
        req.onerror = function() {
          reject(req.error);
        };
      });
    },
    saveProfile: function(profile) {
      var self = this;
      return new Promise(function(resolve, reject) {
        var tx = self.db.transaction('profiles', 'readwrite');
        var store = tx.objectStore('profiles');
        var req = store.put(profile);
        req.onsuccess = function() {
          resolve();
        };
        req.onerror = function() {
          reject(req.error);
        };
      });
    },
    getProject: function(projectId) {
      var self = this;
      return new Promise(function(resolve, reject) {
        var tx = self.db.transaction('projects', 'readonly');
        var store = tx.objectStore('projects');
        var req = store.get(projectId);
        req.onsuccess = function() {
          resolve(req.result || null);
        };
        req.onerror = function() {
          reject(req.error);
        };
      });
    },
    saveProject: function(project) {
      var self = this;
      return new Promise(function(resolve, reject) {
        var tx = self.db.transaction('projects', 'readwrite');
        var store = tx.objectStore('projects');
        var req = store.put(project);
        req.onsuccess = function() {
          resolve();
        };
        req.onerror = function() {
          reject(req.error);
        };
      });
    },
    getSessionsByProject: function(projectId) {
      var self = this;
      return new Promise(function(resolve, reject) {
        var tx = self.db.transaction('sessions', 'readonly');
        var store = tx.objectStore('sessions');
        var index = store.index('projectId');
        var req = index.getAll(projectId);
        req.onsuccess = function() {
          resolve(req.result || []);
        };
        req.onerror = function() {
          reject(req.error);
        };
      });
    },
    saveSession: function(session) {
      var self = this;
      return new Promise(function(resolve, reject) {
        var tx = self.db.transaction('sessions', 'readwrite');
        var store = tx.objectStore('sessions');
        var req = store.put(session);
        req.onsuccess = function() {
          resolve();
        };
        req.onerror = function() {
          reject(req.error);
        };
      });
    },
    deleteSession: function(sessionId) {
      var self = this;
      return new Promise(function(resolve, reject) {
        var tx = self.db.transaction('sessions', 'readwrite');
        var store = tx.objectStore('sessions');
        var req = store.delete(sessionId);
        req.onsuccess = function() {
          resolve();
        };
        req.onerror = function() {
          reject(req.error);
        };
      });
    },
    addReceipt: function(receipt) {
      var self = this;
      return new Promise(function(resolve, reject) {
        var tx = self.db.transaction('receipts', 'readwrite');
        var store = tx.objectStore('receipts');
        var req = store.add(receipt);
        req.onsuccess = function() {
          resolve();
        };
        req.onerror = function() {
          reject(req.error);
        };
      });
    },
    getReceiptsByProject: function(projectId) {
      var self = this;
      return new Promise(function(resolve, reject) {
        var tx = self.db.transaction('receipts', 'readonly');
        var store = tx.objectStore('receipts');
        var index = store.index('projectId');
        var req = index.getAll(projectId);
        req.onsuccess = function() {
          resolve(req.result || []);
        };
        req.onerror = function() {
          reject(req.error);
        };
      });
    },
    clearStaleRunningStates: function() {
      // Очистка зависших статусов при старте — заглушка, реализуется в net.js
    },
    purgeProjectData: function(projectId) {
      var self = this;
      return new Promise(function(resolve, reject) {
        var tx = self.db.transaction(['sessions', 'receipts'], 'readwrite');
        var sessionStore = tx.objectStore('sessions');
        var receiptsStore = tx.objectStore('receipts');

        var sessionsReq = sessionStore.getAll();
        var receiptsReq = receiptsStore.getAll();

        var sessionsToDel = [];
        var receiptsToDel = [];

        sessionsReq.onsuccess = function() {
          sessionsReq.result.forEach(function(s) {
            if (s.projectId === projectId) sessionsToDel.push(s.id);
          });
        };

        receiptsReq.onsuccess = function() {
          receiptsReq.result.forEach(function(r) {
            if (r.projectId === projectId) receiptsToDel.push(r.id);
          });

          sessionsToDel.forEach(function(id) {
            sessionStore.delete(id);
          });

          receiptsToDel.forEach(function(id) {
            receiptsStore.delete(id);
          });

          tx.oncomplete = function() {
            resolve();
          };
        };

        sessionsReq.onerror = receiptsReq.onerror = function(e) {
          reject(e.target.error);
        };
      });
    },
    exportDB: function() {
      var self = this;
      return new Promise(function(resolve, reject) {
        var tx = self.db.transaction(STORES, 'readonly');
        var exportData = {};

        STORES.forEach(function(storeName) {
          exportData[storeName] = [];
          var store = tx.objectStore(storeName);
          var req = store.getAll();
          req.onsuccess = function() {
            exportData[storeName] = req.result;
          };
        });

        tx.oncomplete = function() {
          resolve(exportData);
        };
        tx.onerror = function(e) {
          reject(e.target.error);
        };
      });
    },
    importDB: function(data) {
      var self = this;
      return new Promise(function(resolve, reject) {
        var tx = self.db.transaction(STORES, 'readwrite');
        STORES.forEach(function(storeName) {
          var store = tx.objectStore(storeName);
          store.clear();
          data[storeName].forEach(function(item) {
            store.put(item);
          });
        });

        tx.oncomplete = function() {
          resolve();
        };
        tx.onerror = function(e) {
          reject(e.target.error);
        };
      });
    }
  };

  root.DBManager = DBManager;
})(window);