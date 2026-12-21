// === src/app.js ===
// Главный связующий контроллер с перехватом кнопки «Назад», диагностикой токенов GitHub,
// редактированием Паспорта проекта и защитой при старте.

(function(root) {
  'use strict';

  var App = {
    initialized: false,
    init: function() {
      var self = this;

      // Защита от дублирования
      if (this.initialized) return;
      this.initialized = true;

      // === Навешивание обработчиков кликов на все элементы интерфейса ===
      // В независимых try/catch для живости с первой миллисекунды

      // 1. 4 нижние вкладки
      try {
        document.querySelectorAll('.nav-item').forEach(function(btn) {
          btn.onclick = function() {
            self.switchView(this.dataset.view);
          };
        });
      } catch (e) {
        console.warn('Error attaching nav-item handlers:', e);
      }

      // 2. Меню ☰
      try {
        document.querySelector('.menu-btn').onclick = function() {
          self.toggleDrawer();
        };
      } catch (e) {
        console.warn('Error attaching menu-btn handler:', e);
      }

      // 3. Переключатель 4 комнат
      try {
        document.querySelectorAll('.chat-room-btn').forEach(function(btn) {
          btn.onclick = function() {
            self.switchRoom(this.dataset.room);
          };
        });
      } catch (e) {
        console.warn('Error attaching chat-room-btn handlers:', e);
      }

      // 4. Переключатель веток (main / dev)
      try {
        var branchSelect = document.querySelector('.branch-select');
        if (branchSelect) {
          branchSelect.onchange = function(e) {
            self.switchBranch(e.target.value);
          };
        }
        document.querySelector('.branch-action-btn').onclick = function() {
          self.branchAction();
        };
      } catch (e) {
        console.warn('Error attaching branch handlers:', e);
      }

      // 5. Кнопки шапки
      try {
        document.querySelector('.memory-btn').onclick = function() {
          self.openMemory();
        };
        document.querySelector('.codex-btn').onclick = function() {
          self.openCodex();
        };
        document.querySelector('.receipts-btn').onclick = function() {
          self.showReceipts();
        };
        document.querySelector('.xray-btn').onclick = function() {
          self.openXRay();
        };
        document.querySelector('.minds-btn').onclick = function() {
          if (root.SettingsUI) {
            root.SettingsUI.openMinds();
          }
        };
        document.querySelector('.cost-btn').onclick = function() {
          self.showReceipts();
        };
      } catch (e) {
        console.warn('Error attaching header button handlers:', e);
      }

      // === Перехват аппаратной кнопки «Назад» в Android ===
      if (root.NET && root.NET.registerBackHandler) {
        root.NET.registerBackHandler(function() {
          self.handleBackPress();
        });
      }

      // === Сброс зависших статусов запросов ===
      try {
        if (root.DBManager && root.DBManager.clearStaleRunningStates) {
          root.DBManager.clearStaleRunningStates();
        }
      } catch (e) {
        console.warn('Error clearing stale states:', e);
      }

      // === Проверка аварийного crash_slot ===
      try {
        if (root.AI && root.AI.crashSlot) {
          for (var room in root.AI.crashSlot) {
            var slot = root.AI.crashSlot[room];
            if (slot && slot.isTruncated) {
              root.__showToast('⚡ Обнаружен обрыв потока. Нажмите «Дописать с места обрыва».');
              break;
            }
          }
        }
      } catch (e) {
        console.warn('Error checking crash_slot:', e);
      }

      // === Проверка истёкших токенов GitHub ===
      try {
        if (root.GITHUB && root.DBManager) {
          root.DBManager.getProfile().then(function(profile) {
            if (profile && profile.githubToken) {
              root.GITHUB.auth(profile.githubToken);
              root.GITHUB.checkAccess('neurosmith', 'neurosmith').then(function(hasAccess) {
                if (!hasAccess) {
                  root.__showToast('🔑 Срок действия GitHub-токена истёк или не хватает прав — обновите токен в Умах и Ключах');
                }
              });
            }
          });
        }
      } catch (e) {
        console.warn('Error checking GitHub token:', e);
      }

      // === Глобальный перехват ошибок GitHub API 401/403 ===
      try {
        var originalFetch = root.fetch;
        if (originalFetch) {
          root.fetch = function(url, options) {
            return originalFetch(url, options).then(function(res) {
              if (res.status === 401 || res.status === 403) {
                root.__showFatalError('GitHub API Error', '🔑 Срок действия GitHub-токена истёк или не хватает прав — обновите токен в Умах и Ключах');
              }
              return res;
            });
          };
        }
      } catch (e) {
        console.warn('Error wrapping fetch:', e);
      }

      // === Онлайн-очередь сообщений ===
      try {
        window.addEventListener('online', function() {
          var queue = JSON.parse(localStorage.getItem('neurosmith_queue') || '[]');
          if (queue.length > 0) {
            var msg = queue.shift();
            localStorage.setItem('neurosmith_queue', JSON.stringify(queue));
            if (root.ChatUI && root.ChatUI.sendToTechnician) {
              root.ChatUI.sendToTechnician(msg.text);
            }
            root.__showToast('📤 Отправлено ' + queue.length + ' сообщений из очереди');
          }
        });
      } catch (e) {
        console.warn('Error attaching online listener:', e);
      }

      // === Фоновый наблюдатель сборок GitHub Actions ===
      this.startBuildWatcher();

      // === Запуск модулей ===
      try {
        if (root.DBManager) root.DBManager.init();
        if (root.Economy) root.Economy.init();
        if (root.Modals) root.Modals.init();
        if (root.ChatUI) {
          root.ChatUI.init();
          root.ChatUI.attachEventListeners();
        }
        if (root.Onboarding) root.Onboarding.init();
        if (root.SettingsUI) root.SettingsUI.init();
      } catch (e) {
        console.warn('Error initializing modules:', e);
      }

      // === Установка флагов готовности и очистка таймера ===
      window.neurosmithReady = true;
      if (window.bootWatchdog) {
        clearTimeout(window.bootWatchdog);
        window.bootWatchdog = null;
      }

      root.__showToast('NeuroSmith Studio инициализирован');
    },
    switchView: function(view) {
      document.querySelectorAll('.nav-item').forEach(function(btn) {
        btn.classList.remove('active');
        if (btn.dataset.view === view) {
          btn.classList.add('active');
        }
      });

      if (view === 'files') {
        if (root.Modals) root.Modals.openFilesManager();
      } else if (view === 'minds') {
        if (root.SettingsUI) root.SettingsUI.openMinds();
      } else if (view === 'projects') {
        if (root.Modals) root.Modals.openProjectsManager();
      } else {
        if (root.Modals) {
          root.Modals.openFilesManager();
        }
      }
    },
    toggleDrawer: function() {
      var drawer = document.getElementById('main-drawer');
      if (drawer) {
        drawer.classList.toggle('open');
      }
    },
    switchRoom: function(room) {
      if (root.ChatUI) {
        root.ChatUI.setRoom(room);
      }
      if (root.Modals) {
        if (typeof root.Modals.updateEvidencePanel === 'function') {
          root.Modals.updateEvidencePanel(room);
        }
      }
    },
    switchBranch: function(branch) {
      root.__showToast('Ветка: ' + branch);
    },
    branchAction: function() {
      if (confirm('Создать новую ветку или слить текущую?')) {
        if (root.GITHUB) {
          root.GITHUB.createBranch('neurosmith', 'neurosmith', 'dev', 'main').then(function() {
            root.__showToast('Ветка dev создана');
          });
        }
      } else {
        if (root.GITHUB) {
          root.GITHUB.mergeBranch('neurosmith', 'neurosmith', 'dev', 'main').then(function() {
            root.__showToast('Ветка dev слита в main');
          });
        }
      }
    },
    openMemory: function() {
      var modal = document.getElementById('memory-modal');
      if (modal) {
        modal.removeAttribute('hidden');
      }
    },
    openCodex: function() {
      var modal = document.getElementById('codex-modal');
      if (modal) {
        modal.removeAttribute('hidden');
      }
    },
    showReceipts: function() {
      var modal = document.getElementById('receipts-modal');
      if (modal) {
        modal.removeAttribute('hidden');
      }
    },
    openXRay: function() {
      var modal = document.getElementById('xray-modal');
      if (modal) {
        modal.removeAttribute('hidden');
      }
      if (root.XRayManager && !root.XRayManager.gameActive) {
        root.XRayManager.__startGameLoop();
      }
    },
    handleBackPress: function() {
      var drawer = document.getElementById('main-drawer');
      if (drawer && drawer.classList.contains('open')) {
        drawer.classList.remove('open');
        return true;
      }

      var modals = document.querySelectorAll('.modal-overlay:not([hidden])');
      if (modals.length > 0) {
        modals.forEach(function(m) {
          m.setAttribute('hidden', '');
        });
        return true;
      }

      if (root.XRayManager && root.XRayManager.gameActive) {
        root.XRayManager.stop();
        return true;
      }

      var memoryModal = document.getElementById('memory-modal');
      if (memoryModal && memoryModal.getAttribute('hidden') !== 'true') {
        memoryModal.setAttribute('hidden', '');
        return true;
      }

      // Выход из приложения
      if (confirm('Вы уверены, что хотите выйти?')) {
        if (root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins.App) {
          root.Capacitor.Plugins.App.exitApp();
        } else {
          alert('Выход из приложения');
        }
      }
      return true;
    },
    startBuildWatcher: function() {
      var self = this;
      var watcherId = setInterval(function() {
        if (document.visibilityState === 'visible') {
          if (root.GITHUB) {
            root.GITHUB.fetchFullFailureEvidence('neurosmith', 'neurosmith', '12345').then(function(logs) {
              if (logs.indexOf('error') !== -1 || logs.indexOf('fail') !== -1) {
                root.__showToast('⚠️ Сборка упала. Откройте Доктора для анализа.');
                // Автоматический переключ на Доктора
                var doctorBtn = document.querySelector('.chat-room-btn[data-room="doctor"]');
                if (doctorBtn) {
                  doctorBtn.click();
                }
              }
            });
          }
        }
      }, 30000);

      // Остановка при сворачивании
      document.addEventListener('visibilitychange', function() {
        if (document.visibilityState === 'hidden') {
          clearInterval(watcherId);
        } else {
          watcherId = setInterval(self.startBuildWatcher.bind(self), 30000);
        }
      });
    }
  };

  root.App = App;
  root.__initApp = function() {
    App.init();
  };
})(window);