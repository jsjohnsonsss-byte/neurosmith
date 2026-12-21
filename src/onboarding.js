// === src/onboarding.js ===
// Полноэкранный «Мастер старта (Учитель-путеводитель)».

(function(root) {
  'use strict';

  var Onboarding = {
    step: 0,
    maxSteps: 5,
    projectData: {
      owner: '',
      repo: '',
      branch: 'main',
      keyId: 'default'
    },
    init: function() {
      var self = this;

      // Кнопка запуска Мастера
      document.querySelector('.guide-btn').onclick = function() {
        self.startMaster();
      };

      // Первая кнопка в боковом меню
      var firstMenuItem = document.querySelector('.drawer-content ul li');
      if (firstMenuItem) {
        firstMenuItem.onclick = function() {
          self.startMaster();
        };
      }
    },
    startMaster: function() {
      var self = this;
      var overlay = document.createElement('div');
      overlay.id = 'master-modal';
      overlay.className = 'modal-overlay';
      overlay.style.paddingTop = 'env(safe-area-inset-top)';
      overlay.style.paddingBottom = 'env(safe-area-inset-bottom)';

      overlay.innerHTML =
        '<div class="modal-content master">' +
          '<header>' +
            '<h2>🚀 Мастер старта (Учитель-путеводитель)</h2>' +
            '<button class="modal-close">✕</button>' +
          '</header>' +
          '<div class="modal-body">' +
            '<div class="step-indicator">' +
              '<span class="step-dot active" data-step="0">1</span>' +
              '<span class="step-dot" data-step="1">2</span>' +
              '<span class="step-dot" data-step="2">3</span>' +
              '<span class="step-dot" data-step="3">4</span>' +
              '<span class="step-dot" data-step="4">5</span>' +
            '</div>' +
            '<div class="step-content"></div>' +
          '</div>' +
          '<footer>' +
            '<button class="modal-btn prev-btn" disabled>← Назад</button>' +
            '<button class="modal-btn skip-btn">Пропустить</button>' +
            '<button class="modal-btn next-btn">Далее →</button>' +
          '</footer>' +
        '</div>';

      document.body.appendChild(overlay);

      var modal = document.getElementById('master-modal');
      var stepContent = modal.querySelector('.step-content');
      var prevBtn = modal.querySelector('.prev-btn');
      var skipBtn = modal.querySelector('.skip-btn');
      var nextBtn = modal.querySelector('.next-btn');
      var closeBtn = modal.querySelector('.modal-close');

      closeBtn.onclick = function() {
        modal.setAttribute('hidden', '');
      };

      prevBtn.onclick = function() {
        self.prevStep();
      };

      skipBtn.onclick = function() {
        self.finishMaster();
      };

      nextBtn.onclick = function() {
        self.nextStep();
      };

      this.renderStep(0, stepContent);
      this.updateStepUI(modal);
    },
    renderStep: function(step, container) {
      var steps = [
        {
          title: 'Добро пожаловать',
          content: 'Этот Мастер поможет настроить ваше первое мобильное приложение NeuroSmith на базе Capacitor v6. Пройдите 5 шагов для полной настройки.',
          hint: '📖 Подсказка учителя: Этот Мастер руководит вами шаг за шагом, чтобы вы ничего не пропустили и настроили всё правильно с первого раза.'
        },
        {
          title: 'Настройка шлюза ИИ',
          content: 'Выберите площадку и укажите API-ключ. Рекомендуется AITUNNEL или Polza AI для оптимального баланса цены и качества.',
          hint: '📖 Подсказка учителя: Бесплатные токены есть у AITUNNEL и Polza AI. Введите ключ — он сохранится в профиле и никогда не слетает.',
          fields: [
            { label: 'Площадка', type: 'select', key: 'area', options: ['aitunnel', 'polza', 'proxyapi', 'openrouter', 'google', 'custom'], default: 'aitunnel' },
            { label: 'Base URL', type: 'text', key: 'baseUrl', placeholder: 'https://api.aitunnel.ru/v1', default: 'https://api.aitunnel.ru/v1' },
            { label: 'API-ключ', type: 'password', key: 'apiKey', placeholder: 'sk-...', default: 'sk-***' },
            { label: 'Пинг шлюза', type: 'action', key: 'ping' }
          ]
        },
        {
          title: 'Подключение к GitHub',
          content: 'Укажите GitHub-токен и репозиторий. Он будет использоваться для хранения исходников проекта, версионирования и автоматических сборок APK.',
          hint: '📖 Подсказка учителя: Для GitHub нужен токен с правами repo и workflow. Создайте его в settings → Developer settings → Personal access tokens.',
          fields: [
            { label: 'GitHub Token', type: 'text', key: 'githubToken', placeholder: 'ghp_...' },
            { label: 'Owner', type: 'text', key: 'owner', placeholder: 'neurosmith' },
            { label: 'Repo', type: 'text', key: 'repo', placeholder: 'neurosmith' }
          ]
        },
        {
          title: 'Инициализация памяти',
          content: 'Создаются стартовые файлы: ARCHITECTURE.md, DEVLOG.md, .ai-rules.md.',
          hint: '📖 Подсказка учителя: Это служебные файлы проекта. ARCHITECTURE.md хранит карту зависимостей, DEVLOG.md — историю решений, .ai-rules.md — локальные правила для ИИ.',
          action: 'init-files'
        },
        {
          title: 'Паспорт проекта',
          content: 'Мини-интервью идеи + Паспорт проекта. Выберите целевую платформу и укажите ограничения.',
          hint: '📖 Подсказка учителя: Паспорт нужен для того, чтобы Теоретик и Техник всегда знали, под какую платформу пишут — Android APK, Веб-игра, Telegram-бот или что-то своё.',
          fields: [
            { label: 'Целевая платформа', type: 'select', key: 'platform', options: ['Android APK (Capacitor)', 'Веб-приложение / Игра', 'Telegram-бот', 'Свой стек'], default: 'Android APK (Capacitor)' },
            { label: 'Стек', type: 'text', key: 'stack', default: 'HTML5, CSS3, Vanilla JS ES6+' },
            { label: 'Ключевое ограничение', type: 'text', key: 'constraint', default: 'Без Top-Level await, без Firebase и внешних библиотек' }
          ]
        }
      ];

      var step = steps[step];
      var html = '<h3>' + step.title + '</h3><p>' + step.content + '</p><div class="step-hint">' + step.hint + '</div>';

      if (step.fields) {
        html += '<div class="onboarding-form">';
        step.fields.forEach(function(field) {
          if (field.type === 'select') {
            html += '<div class="form-group">' +
              '<label>' + field.label + '</label>' +
              '<select class="onboarding-input" data-key="' + field.key + '">' +
                field.options.map(function(opt) {
                  return '<option value="' + opt + '"' + (field.default === opt ? ' selected' : '') + '>' + opt + '</option>';
                }).join('') +
              '</select>' +
              '</div>';
          } else if (field.type === 'action' && field.key === 'ping') {
            html += '<div class="form-group">' +
              '<button class="action-btn ping-btn">🚀 Пинг шлюза</button>' +
              '<span class="ping-status"></span>' +
              '</div>';
          } else {
            html += '<div class="form-group">' +
              '<label>' + field.label + '</label>' +
              '<input type="' + field.type + '" class="onboarding-input" data-key="' + field.key + '" placeholder="' + (field.placeholder || '') + '" value="' + (field.default || '') + '">' +
              '</div>';
          }
        });
        html += '</div>';
      }

      container.innerHTML = html;

      // Обработчики полей
      if (step.fields) {
        step.fields.forEach(function(field) {
          if (field.type === 'action' && field.key === 'ping') {
            var pingBtn = container.querySelector('.ping-btn');
            var pingStatus = container.querySelector('.ping-status');
            if (pingBtn && pingStatus) {
              pingBtn.onclick = function() {
                var baseUrl = container.querySelector('[data-key="baseUrl"]').value;
                var apiKey = container.querySelector('[data-key="apiKey"]').value;
                if (!baseUrl) {
                  pingStatus.textContent = '❌ Не указан Base URL';
                  return;
                }
                // Эмуляция пинга
                pingStatus.textContent = '⏳ Проверка...';
                setTimeout(function() {
                  if (apiKey) {
                    pingStatus.textContent = '✅ Шлюз отвечает (симуляция)';
                  } else {
                    pingStatus.textContent = '⚠️ Введите API-ключ для реального пинга';
                  }
                }, 1000);
              };
            }
          }
        });

        var saveButton = document.createElement('button');
        saveButton.className = 'modal-btn save-btn';
        saveButton.textContent = '💾 Сохранить';
        container.appendChild(saveButton);
        saveButton.onclick = function() {
          var data = {};
          container.querySelectorAll('.onboarding-input').forEach(function(input) {
            var val = input.value.trim();
            // Автоподстановка модели при пустом поле
            if (input.dataset.key === 'model' && !val) val = 'deepseek-v4.1-flash-1017';
            data[input.dataset.key] = val;
          });
          this.saveStepData(step, data);
        }.bind(this);
      }

      // Финальный шаг
      if (step.action === 'init-files') {
        var initButton = document.createElement('button');
        initButton.className = 'modal-btn modal-btn-primary';
        initButton.textContent = '🚀 Инициализировать';
        container.appendChild(initButton);
        initButton.onclick = function() {
          this.initFiles(step, container);
        }.bind(this);
      } else if (step.action === 'finish') {
        var finishButton = document.createElement('button');
        finishButton.className = 'modal-btn modal-btn-primary';
        finishButton.textContent = '🚀 Запустить проект';
        container.appendChild(finishButton);
        finishButton.onclick = function() {
          this.finishMaster();
        }.bind(this);
      }
    },
    saveStepData: function(step, data) {
      if (step.title === 'Настройка шлюза ИИ') {
        this.projectData.area = data.area || 'aitunnel';
        this.projectData.baseUrl = data.baseUrl || 'https://api.aitunnel.ru/v1';
        this.projectData.apiKey = data.apiKey || '';
      } else if (step.title === 'Подключение к GitHub') {
        this.projectData.githubToken = data.githubToken || '';
        this.projectData.owner = data.owner || 'neurosmith';
        this.projectData.repo = data.repo || 'neurosmith';
      } else if (step.title === 'Паспорт проекта') {
        this.projectData.passport = {
          platform: data.platform || 'Capacitor v6 • Android',
          stack: data.stack || 'HTML5, CSS3, Vanilla JS ES6+',
          constraint: data.constraint || 'Без Top-Level await, без Firebase и внешних библиотек'
        };
      }

      if (root.DBManager) {
        root.DBManager.getProfile().then(function(profile) {
          if (!profile) profile = { id: 'default' };
          if (this.projectData.area) profile.area = this.projectData.area;
          if (this.projectData.baseUrl) profile.baseUrl = this.projectData.baseUrl;
          if (this.projectData.apiKey) profile.apiKey = this.projectData.apiKey;
          if (this.projectData.githubToken) profile.githubToken = this.projectData.githubToken;
          if (this.projectData.owner) profile.owner = this.projectData.owner;
          if (this.projectData.repo) profile.repo = this.projectData.repo;
          if (this.projectData.passport) {
            if (!profile.projects) profile.projects = {};
            if (!profile.projects.default) profile.projects.default = {};
            profile.projects.default.passport = this.projectData.passport;
          }
          root.DBManager.saveProfile(profile);
        }.bind(this));
      }
    },
    initFiles: function(step, container) {
      // Создание стартовых файлов
      var files = {
        'ARCHITECTURE.md': '# Архитектура проекта\n\n---\n',
        'DEVLOG.md': '# Дневник разработки\n\n---\n',
        '.ai-rules.md': '# Правила для AI\n\n---\n'
      };

      if (root.GITHUB && this.projectData.owner && this.projectData.repo && this.projectData.githubToken) {
        root.GITHUB.auth(this.projectData.githubToken);
        var entries = Object.keys(files).map(function(path) {
          return { path: path, content: files[path] };
        });
        root.GITHUB.commitEntries(this.projectData.owner, this.projectData.repo, entries, 'main', null).then(function() {
          container.innerHTML += '<p>✅ Стартовые файлы созданы в репозитории.</p>';
        }).catch(function(err) {
          container.innerHTML += '<p>⚠️ Не удалось создать файлы: ' + err.message + '</p>';
        });
      } else {
        container.innerHTML += '<p>⚠️ Для создания файлов укажите GitHub-токен на предыдущем шаге.</p>';
      }
    },
    nextStep: function() {
      if (this.step < this.maxSteps) {
        this.step++;
        var modal = document.getElementById('master-modal');
        if (modal) {
          var stepContent = modal.querySelector('.step-content');
          this.renderStep(this.step, stepContent);
          this.updateStepUI(modal);
        }
      }
    },
    prevStep: function() {
      if (this.step > 0) {
        this.step--;
        var modal = document.getElementById('master-modal');
        if (modal) {
          var stepContent = modal.querySelector('.step-content');
          this.renderStep(this.step, stepContent);
          this.updateStepUI(modal);
        }
      }
    },
    updateStepUI: function(modal) {
      var dots = modal.querySelectorAll('.step-dot');
      dots.forEach(function(dot, idx) {
        dot.classList.toggle('active', idx === this.step);
      }.bind(this));

      var prevBtn = modal.querySelector('.prev-btn');
      var nextBtn = modal.querySelector('.next-btn');

      prevBtn.disabled = this.step === 0;
      nextBtn.textContent = this.step === this.maxSteps ? 'Готово' : 'Далее →';
    },
    finishMaster: function() {
      var modal = document.getElementById('master-modal');
      if (modal) {
        modal.setAttribute('hidden', '');
      }
      root.__showToast('Мастер завершён. Проект готов к работе.');
    }
  };

  root.Onboarding = Onboarding;
})(window);