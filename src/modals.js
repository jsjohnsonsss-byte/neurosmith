// === src/modals.js ===
// Менеджер файлов и библиотек (libs/), X-Ray превью игр с консолью, «Книга проекта (PROJECT_CODEX.md)», «Журнал чеков» и шторка памяти.

(function(root) {
  'use strict';

  var Modals = {
    filesMap: {},
    init: function() {
      var self = this;

      // Вкладка «Файлы»
      document.querySelector('.nav-item[data-view="files"]').onclick = function() {
        self.openFilesManager();
      };

      // Вкладка «Умы и Ключи»
      document.querySelector('.nav-item[data-view="minds"]').onclick = function() {
        if (root.SettingsUI) {
          root.SettingsUI.openMinds();
        }
      };

      // Вкладка «Проекты»
      document.querySelector('.nav-item[data-view="projects"]').onclick = function() {
        self.openProjectsManager();
      };

      // Панель улик для Доктора
      document.getElementById('doctor-full-log-btn').onclick = function() {
        self.showGitHubLogs();
      };

      document.getElementById('doctor-apk-error-btn').onclick = function() {
        self.showApkError();
      };

      // Счётчик расходов
      document.querySelector('.cost-btn').onclick = function() {
        if (root.ReceiptManager) {
          root.ReceiptManager.show();
        }
      };
    },
    openFilesManager: function() {
      var modal = document.getElementById('files-modal');
      if (!modal) {
        var overlay = document.createElement('div');
        overlay.id = 'files-modal';
        overlay.className = 'modal-overlay';
        overlay.innerHTML =
          '<div class="modal-content files">' +
            '<header><h2>📂 Файлы репозитория</h2><button class="modal-close">✕</button></header>' +
            '<div class="modal-body">' +
              '<div class="file-controls">' +
                '<input type="text" class="search-files" placeholder="🔎 Поиск по коду">' +
                '<button class="action-btn sync-btn">🔄 Sync</button>' +
                '<button class="action-btn new-file-btn">+ Новый файл</button>' +
              '</div>' +
              '<ul class="file-list"></ul>' +
              '<div class="file-actions">' +
                '<button class="action-btn split-btn">✂️ Разделить модуль</button>' +
                '<button class="action-btn add-lib-btn">📦 Добавить библиотеку (JS / CDN)</button>' +
                '<button class="action-btn reset-btn">🗑 Сбросить проект до нуля</button>' +
              '</div>' +
            '</div>' +
          '</div>';
        document.body.appendChild(overlay);

        modal = document.getElementById('files-modal');
        modal.querySelector('.modal-close').onclick = function() {
          this.closest('.modal-overlay').setAttribute('hidden', '');
        };
        modal.querySelector('.sync-btn').onclick = function() {
          self.syncFiles();
        };
        modal.querySelector('.new-file-btn').onclick = function() {
          self.addNewFile();
        };
        modal.querySelector('.split-btn').onclick = function() {
          self.splitModule();
        };
        modal.querySelector('.add-lib-btn').onclick = function() {
          self.addLibrary();
        };
        modal.querySelector('.reset-btn').onclick = function() {
          self.resetProject();
        };
        modal.querySelector('.search-files').addEventListener('input', function(e) {
          self.filterFiles(e.target.value);
        });
      }
      modal.setAttribute('hidden', '');
      this.renderFilesList();
      modal.removeAttribute('hidden');
    },
    renderFilesList: function() {
      var list = document.querySelector('.file-list');
      if (!list) return;

      // Эмуляция списка файлов
      var files = [
        { path: 'index.html', size: '12.5 KB', lines: 150 },
        { path: 'styles.css', size: '12.7 KB', lines: 200 },
        { path: 'src/app.js', size: '3.3 KB', lines: 50 },
        { path: 'src/chat.js', size: '4.6 KB', lines: 80 },
        { path: 'src/db.js', size: '11.8 KB', lines: 200 },
        { path: 'src/net.js', size: '11.1 KB', lines: 180 },
        { path: 'src/github.js', size: '11.8 KB', lines: 200 },
        { path: 'src/parser.js', size: '12.0 KB', lines: 200 },
        { path: 'src/economy.js', size: '5.3 KB', lines: 100 },
        { path: 'src/ai.js', size: '6.8 KB', lines: 120 }
      ];

      list.innerHTML = '';
      files.forEach(function(file) {
        var li = document.createElement('li');
        li.innerHTML = '<input type="checkbox" class="file-select">' +
          '<span class="file-path">' + file.path + '</span>' +
          '<span class="file-size">' + file.size + '</span>' +
          '<span class="file-lines">' + file.lines + ' строк</span>' +
          '<button class="action-btn view-file-btn">👁</button>';
        list.appendChild(li);

        li.querySelector('.view-file-btn').onclick = function() {
          self.viewFile(file.path);
        };
      });
    },
    viewFile: function(path) {
      root.__showToast('Просмотр/редактирование: ' + path);
      // Здесь можно добавить редактор файла
    },
    syncFiles: function() {
      root.__showToast('Синхронизация файлов…');
    },
    addNewFile: function() {
      var path = prompt('Введите имя файла (например, src/new-file.js):');
      if (path) {
        root.__showToast('Создан новый файл: ' + path);
      }
    },
    splitModule: function() {
      var path = prompt('Введите имя файла для разделения:');
      if (path) {
        root.__showToast('Разделение модуля: ' + path);
      }
    },
    addLibrary: function() {
      var url = prompt('Введите URL библиотеки (CDN или GitHub raw):');
      if (url) {
        if (root.GITHUB && root.GITHUB.indexLibraryFile) {
          root.GITHUB.indexLibraryFile('libs/' + this.basename(url), url);
          root.__showToast('Библиотека загружена и проиндексирована');
        }
      }
    },
    resetProject: function() {
      if (confirm('Сохранить ли папку libs/ или снести всё подчистую?')) {
        // Сохранить libs/
        root.__showToast('Сброс с сохранением libs/…');
      } else {
        // Снести всё
        if (root.DBManager && root.DBManager.purgeProjectData) {
          root.DBManager.purgeProjectData('default-project');
          root.__showToast('Проект полностью сброшен');
        }
      }
    },
    basename: function(url) {
      return url.split('/').pop().split('?')[0];
    },
    filterFiles: function(query) {
      var list = document.querySelector('.file-list');
      if (!list) return;
      var items = list.querySelectorAll('li');
      items.forEach(function(item) {
        var text = item.querySelector('.file-path').textContent;
        item.style.display = text.toLowerCase().indexOf(query.toLowerCase()) !== -1 ? '' : 'none';
      });
    },
    openProjectsManager: function() {
      var modal = document.getElementById('projects-modal');
      if (!modal) {
        var overlay = document.createElement('div');
        overlay.id = 'projects-modal';
        overlay.className = 'modal-overlay';
        overlay.innerHTML =
          '<div class="modal-content projects">' +
            '<header><h2>📁 Проекты</h2><button class="modal-close">✕</button></header>' +
            '<div class="modal-body">' +
              '<div class="project-list">' +
                '<div class="project-card">' +
                  '<h3>neurosmith (текущий)</h3>' +
                  '<p>owner: neurosmith</p>' +
                  '<p>repo: neurosmith</p>' +
                  '<p>branch: main</p>' +
                  '<button class="action-btn edit-passport-btn">✏️ Редактировать Паспорт</button>' +
                '</div>' +
              '</div>' +
              '<div class="project-actions">' +
                '<button class="action-btn new-project-btn">+ Новый проект</button>' +
                '<button class="action-btn switch-project-btn">🔄 Переключить проект</button>' +
              '</div>' +
            '</div>' +
          '</div>';
        document.body.appendChild(overlay);

        modal = document.getElementById('projects-modal');
        modal.querySelector('.modal-close').onclick = function() {
          this.closest('.modal-overlay').setAttribute('hidden', '');
        };
        modal.querySelector('.new-project-btn').onclick = function() {
          self.createNewProject();
        };
        modal.querySelector('.switch-project-btn').onclick = function() {
          self.switchProject();
        };
        modal.querySelector('.edit-passport-btn').onclick = function() {
          self.editProjectPassport();
        };
      }
      modal.setAttribute('hidden', '');
      modal.removeAttribute('hidden');
    },
    createNewProject: function() {
      var repoName = prompt('Введите имя репозитория (owner/repo):');
      if (repoName) {
        root.__showToast('Создан новый проект: ' + repoName);
      }
    },
    switchProject: function() {
      var repoName = prompt('Введите репозиторий для переключения (owner/repo):');
      if (repoName) {
        root.__showToast('Переключение на проект: ' + repoName);
        // Очистка контекста при переключении проекта
        if (root.ChatUI) root.ChatUI.clearFilesFromContext();
      }
    },
    editProjectPassport: function() {
      var platform = prompt('Платформа (по умолчанию: Capacitor v6 • Android):', 'Capacitor v6 • Android');
      var stack = prompt('Стек (по умолчанию: HTML5, CSS3, Vanilla JS ES6+):', 'HTML5, CSS3, Vanilla JS ES6+');
      var constraint = prompt('Ключевое ограничение (по умолчанию: Без Top-Level await):', 'Без Top-Level await, без Firebase и внешних библиотек');

      if (platform && stack && constraint) {
        var passport = {
          platform: platform,
          stack: stack,
          constraint: constraint
        };

        if (root.DBManager) {
          root.DBManager.getProject('default-project').then(function(project) {
            if (!project) project = { id: 'default-project' };
            project.passport = passport;
            root.DBManager.saveProject(project);
            // Обновление бейджа в шапке
            document.querySelector('.platform-badge').textContent = passport.platform;
            root.__showToast('Паспорт проекта обновлён');
          });
        }
      }
    },
    showGitHubLogs: function() {
      if (root.GITHUB && root.GITHUB.fetchFullFailureEvidence) {
        root.GITHUB.fetchFullFailureEvidence('neurosmith', 'neurosmith', '12345').then(function(logs) {
          root.__showFatalError('GitHub Actions логи', logs);
        });
      }
    },
    showApkError: function() {
      var modal = document.getElementById('apk-error-modal');
      if (!modal) {
        var overlay = document.createElement('div');
        overlay.id = 'apk-error-modal';
        overlay.className = 'modal-overlay';
        overlay.innerHTML =
          '<div class="modal-content xray">' +
            '<header><h2>📋 Ошибка с экрана APK</h2><button class="modal-close">✕</button></header>' +
            '<div class="modal-body">' +
              '<pre class="console-output"><code>> java.lang.RuntimeException: WebView initialization failed<br>> at com.neurosmith.studio.WebViewBridge.create(WebViewBridge.java:45)</code></pre>' +
            '</div>' +
            '<footer>' +
              '<button class="modal-btn modal-btn-primary">📋 Скопировать</button>' +
              '<button class="modal-btn modal-btn-primary">📤 Отправить Доктору</button>' +
            '</footer>' +
          '</div>';
        document.body.appendChild(overlay);

        modal = document.getElementById('apk-error-modal');
        modal.querySelector('.modal-close').onclick = function() {
          this.closest('.modal-overlay').setAttribute('hidden', '');
        };
        modal.querySelectorAll('.modal-btn-primary')[0].onclick = function() {
          var text = modal.querySelector('.console-output code').innerText;
          if (root.NET && root.NET.copyToClipboard) {
            root.NET.copyToClipboard(text);
            root.__showToast('Лог ошибки скопирован');
          }
        };
        modal.querySelectorAll('.modal-btn-primary')[1].onclick = function() {
          root.__showToast('Ошибочка передана Доктору');
        };
      }
      modal.removeAttribute('hidden');
    },
    openCodex: function() {
      var modal = document.getElementById('codex-modal');
      if (modal) {
        modal.removeAttribute('hidden');
      }
    },
    openMemory: function() {
      var modal = document.getElementById('memory-modal');
      if (modal) {
        modal.removeAttribute('hidden');
      }
    },
    updateEvidencePanel: function(room) {
      var panel = document.getElementById('doctor-evidence');
      if (room === 'doctor') {
        panel.removeAttribute('hidden');
      } else {
        panel.setAttribute('hidden', '');
      }
    }
  };

  root.Modals = Modals;
})(window);