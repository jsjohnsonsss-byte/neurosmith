// === src/settings-ui.js ===
// «Конструктор Умов», шаблоны площадок, свободные числовые поля без сброса и «Генеральная уборка».

(function(root) {
  'use strict';

  var SettingsUI = {
    roleKeys: ['theorist', 'technician', 'doctor', 'direct'],
    tariffKeys: ['econom', 'expert', 'pro', 'master'],
    init: function() {
      var self = this;

      // Слушатель клика по кнопке «Конструктор Умов и Пульт»
      document.querySelector('.minds-btn').onclick = function() {
        self.openMinds();
      };

      // Шаблоны площадок
      this.setupAreaTemplates();

      // Свободные числовые поля
      this.setupNumericFields();

      // Сервисная кнопка очистки
      var clearBtn = document.createElement('button');
      clearBtn.textContent = '🧹 Генеральная уборка';
      clearBtn.className = 'action-btn clear-cache-btn';
      document.querySelector('.action-row').appendChild(clearBtn);
      clearBtn.onclick = function() {
        self.clearCache();
      };

      // Экспорт/Импорт базы
      var exportBtn = document.createElement('button');
      exportBtn.textContent = '📤 Экспорт JSON';
      exportBtn.className = 'action-btn export-btn';
      document.querySelector('.action-row').appendChild(exportBtn);
      exportBtn.onclick = function() {
        self.exportDB();
      };

      var importInput = document.createElement('input');
      importInput.type = 'file';
      importInput.accept = '.json';
      importInput.style.display = 'none';
      document.body.appendChild(importInput);

      var importBtn = document.createElement('button');
      importBtn.textContent = '📥 Импорт JSON';
      importBtn.className = 'action-btn import-btn';
      document.querySelector('.action-row').appendChild(importBtn);
      importBtn.onclick = function() {
        importInput.click();
      };
      importInput.onchange = function() {
        self.importDB(importInput.files[0]);
      };
    },
    openMinds: function() {
      var modal = document.getElementById('minds-modal');
      if (!modal) {
        // Создаём модальное окно динамически
        var overlay = document.createElement('div');
        overlay.id = 'minds-modal';
        overlay.className = 'modal-overlay';
        overlay.innerHTML =
          '<div class="modal-content">' +
            '<header><h2>🧠 Конструктор Умов и Пульт</h2><button class="modal-close">✕</button></header>' +
            '<div class="modal-body">' +
              '<h3>Образ мышления специалистов</h3>' +
              this.renderRoleEditors() +
              '<h3>Шаблоны площадок и тарифов</h3>' +
              this.renderAreaTemplates() +
              '<h3>Настройки Пульта</h3>' +
              this.renderPulspSettings() +
            '</div>' +
            '<footer>' +
              '<button class="modal-btn modal-btn-primary">💾 Сохранить</button>' +
            '</footer>' +
          '</div>';
        document.body.appendChild(overlay);

        document.querySelector('#minds-modal .modal-close').onclick = function() {
          this.closest('.modal-overlay').setAttribute('hidden', '');
        };
        document.querySelector('#minds-modal .modal-btn-primary').onclick = function() {
          self.saveMinds();
          this.closest('.modal-overlay').setAttribute('hidden', '');
        };
      }
      modal = document.getElementById('minds-modal');
      if (modal) modal.removeAttribute('hidden');
    },
    renderRoleEditors: function() {
      var html = '';
      var roles = {
        theorist: 'Теоретик — структурирует, анализирует, выстраивает логику',
        technician: 'Техник — реализует, пишет код, улучшает архитектуру',
        doctor: 'Доктор — диагност, выявляет ошибки, анализирует логи',
        direct: 'Директ — кратко, по делу, без лишней болтовни'
      };

      var quickPresets = {
        architect: 'Вы — Архитектор Android APK. Фокус на гибридные решения через Capacitor, проверенные паттерны, минимизация зависимостей.',
        gameDesigner: 'Вы — Геймдизайнер. Акцент на интерактивность, плавность, UX и производительность Canvas.',
        accountant: 'Вы — Счетовод и аудитор бюджета. Следите за расходами, прогнозами и лимитами токенов.',
        debugger: 'Вы — Инженер-отладчик. Расследуете ошибки, анализируете логи, предлагаете исправления.',
        strictCoder: 'Вы — Строгий кодер. Максимальная производительность, строгая типизация и чистота кода.'
      };

      for (var i = 0; i < this.roleKeys.length; i++) {
        var key = this.roleKeys[i];
        var label = roles[key] || key;
        html += '<div class="role-editor">' +
          '<label>' + label + '</label>' +
          '<textarea class="persona-editor" data-role="' + key + '" rows="3"></textarea>' +
          '<div class="quick-presets">' +
            '<button class="preset-btn" data-role="' + key + '" data-preset="architect">Архитектор</button>' +
            '<button class="preset-btn" data-role="' + key + '" data-preset="gameDesigner">Геймдизайнер</button>' +
            '<button class="preset-btn" data-role="' + key + '" data-preset="accountant">Счетовод</button>' +
            '<button class="preset-btn" data-role="' + key + '" data-preset="debugger">Отладчик</button>' +
            '<button class="preset-btn" data-role="' + key + '" data-preset="strictCoder">Строгий кодер</button>' +
          '</div>' +
          '</div>';
      }
      return html;
    },
    renderAreaTemplates: function() {
      var html = '<div class="area-template">' +
        '<label>Площадка</label>' +
        '<select class="area-select">' +
          '<option value="aitunnel">AITUNNEL (https://aitunnel.ru)</option>' +
          '<option value="polza">Polza AI</option>' +
          '<option value="proxyapi">ProxyAPI</option>' +
          '<option value="openrouter">OpenRouter</option>' +
          '<option value="google">Google AI Studio</option>' +
          '<option value="custom">Custom</option>' +
        '</select>' +
        '<input type="text" class="area-url" placeholder="Base URL (для Custom)">' +
        '<input type="text" class="api-key" placeholder="API-ключ или GitHub Token">' +
        '</div>';
      return html;
    },
    renderPulspSettings: function() {
      return '<div class="pulsp-settings">' +
        '<div class="setting-row">' +
          '<label>Max Tokens</label>' +
          '<input type="number" class="numeric-input" data-key="maxTokens" value="4096">' +
        '</div>' +
        '<div class="setting-row">' +
          '<label>Температура</label>' +
          '<input type="number" class="numeric-input" data-key="temperature" value="0.7" step="0.1">' +
        '</div>' +
        '<div class="setting-row">' +
          '<label>Глубина памяти чата</label>' +
          '<input type="number" class="numeric-input" data-key="chatDepth" value="20">' +
        '</div>' +
        '<div class="setting-row">' +
          '<label>Порог сворачивания слов</label>' +
          '<input type="number" class="numeric-input" data-key="foldThreshold" value="80">' +
        '</div>' +
        '<div class="setting-row">' +
          '<label>Порог перегруза контекста</label>' +
          '<input type="number" class="numeric-input" data-key="overloadThreshold" value="0.9">' +
        '</div>' +
        '<div class="setting-row">' +
          '<label>Тумблер: Нативный HTTP</label>' +
          '<input type="checkbox" class="toggle-input" data-key="nativeHttp">' +
        '</div>' +
        '<div class="setting-row">' +
          '<label>Тумблер: Автосохранение</label>' +
          '<input type="checkbox" class="toggle-input" data-key="autosave" checked>' +
        '</div>' +
        '<div class="setting-row">' +
          '<label>Тумблер: Проверка синтаксиса</label>' +
          '<input type="checkbox" class="toggle-input" data-key="validateSyntax" checked>' +
        '</div>' +
        '</div>';
    },
    setupAreaTemplates: function() {
      var self = this;
      var areaSelect = document.querySelector('.area-select');

      if (areaSelect) {
        areaSelect.onchange = function() {
          var value = this.value;
          var urlInput = document.querySelector('.area-url');
          var keyInput = document.querySelector('.api-key');

          if (value === 'aitunnel') {
            urlInput.value = 'https://api.aitunnel.ru/v1';
            keyInput.value = '';
          } else if (value === 'polza') {
            urlInput.value = 'https://api.polza.ai/v1';
            keyInput.value = '';
          } else if (value === 'proxyapi') {
            urlInput.value = 'https://proxyapi.neurosmith.ai/v1';
            keyInput.value = '';
          } else if (value === 'openrouter') {
            urlInput.value = 'https://openrouter.ai/api/v1';
            keyInput.value = '';
          } else if (value === 'google') {
            urlInput.value = 'https://generativelanguage.googleapis.com/v1beta';
            keyInput.value = '';
          } else {
            urlInput.value = '';
            keyInput.value = '';
          }
        };
      }
    },
    setupNumericFields: function() {
      var self = this;
      document.querySelectorAll('.numeric-input').forEach(function(input) {
        input.addEventListener('blur', function() {
          self.savePulspSetting(this.dataset.key, parseFloat(this.value));
        });
      });
    },
    savePulspSetting: function(key, value) {
      if (root.DBManager) {
        root.DBManager.getProfile().then(function(profile) {
          if (!profile.aiPulsp) profile.aiPulsp = {};
          profile.aiPulsp[key] = value;
          root.DBManager.saveProfile(profile);
        });
      }
    },
    saveMinds: function() {
      var profiles = {};
      var profile = { roles: {}, tariffs: {}, aiPulsp: {} };

      // Сохранение персон
      document.querySelectorAll('.persona-editor').forEach(function(editor) {
        var role = editor.dataset.role;
        profile.roles[role] = profile.roles[role] || {};
        profile.roles[role].persona = editor.value;
      });

      // Сохранение тарифов (эмитация)
      profile.tariffs.econom = { name: 'Эконом', model: 'gpt-3.5-turbo', inputPrice: 0.0001, outputPrice: 0.0002, multiplier: 1.0 };
      profile.tariffs.expert = { name: 'Знаток', model: 'gpt-4', inputPrice: 0.003, outputPrice: 0.006, multiplier: 1.5 };
      profile.tariffs.pro = { name: 'Профи', model: 'gpt-4-turbo', inputPrice: 0.01, outputPrice: 0.03, multiplier: 2.0 };
      profile.tariffs.master = { name: 'Мастер', model: 'gpt-4-all', inputPrice: 0.03, outputPrice: 0.09, multiplier: 3.0 };

      // Сохранение переключателей
      document.querySelectorAll('.toggle-input').forEach(function(toggle) {
        profile.aiPulsp[toggle.dataset.key] = toggle.checked;
      });

      if (root.DBManager) {
        root.DBManager.saveProfile(profile);
        root.__showToast('Умы и Пульт сохранены');
      }
    },
    clearCache: function() {
      // Очистка зависших потоков и crash_slot
      if (root.NET && root.NET.clearStaleRunningStates) {
        root.NET.clearStaleRunningStates();
      }
      localStorage.removeItem('neurosmith_draft_theorist');
      localStorage.removeItem('neurosmith_draft_technician');
      localStorage.removeItem('neurosmith_draft_doctor');
      localStorage.removeItem('neurosmith_draft_direct');
      localStorage.removeItem('neurosmith_queue');
      if (root.Economy) root.Economy.resetUsage();
      root.__showToast('Временный кэш и зависшие состояния очищены');
    },
    exportDB: function() {
      if (root.DBManager) {
        root.DBManager.exportDB().then(function(data) {
          var jsonStr = JSON.stringify(data, null, 2);
          if (root.NET && root.NET.exportFileReliably) {
            root.NET.exportFileReliably('neurosmith-db-export.json', jsonStr, 'application/json');
          }
        });
      }
    },
    importDB: function(file) {
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function(e) {
        try {
          var data = JSON.parse(e.target.result);
          if (root.DBManager) {
            root.DBManager.importDB(data);
            root.__showToast('База импортирована');
          }
        } catch (err) {
          root.__showFatalError('Import error', 'Invalid JSON: ' + err.message);
        }
      };
      reader.readAsText(file);
    }
  };

  root.SettingsUI = SettingsUI;
})(window);