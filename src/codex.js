// === src/codex.js ===
// Загрузка и отображение PROJECT_CODEX.md (эмитированного контента)

(function(root) {
  'use strict';

  var CodexManager = {
    codexContent: '',
    init: function() {
      var self = this;

      // Загрузка PROJECT_CODEX.md
      this.loadCodex().then(function(content) {
        self.codexContent = content;
        var body = document.getElementById('codex-body');
        if (body) {
          body.innerHTML = '<pre class="code-block">' + self.__escapeHtml(content) + '</pre>';
        }
        root.__showToast('📚 Книга проекта загружена');
      }).catch(function(err) {
        root.__showFatalError('Codex load error', String(err));
      });

      // Кнопка открытия
      document.querySelector('.codex-btn').onclick = function() {
        var modal = document.getElementById('codex-modal');
        if (modal) {
          modal.removeAttribute('hidden');
        }
      };
    },
    loadCodex: function() {
      // Эмуляция загрузки
      return new Promise(function(resolve, reject) {
        setTimeout(function() {
          resolve(
            '# PROJECT_CODEX.md\n\n' +
            '## Описание\n' +
            'Эталонная документация проекта NeuroSmith.\n\n' +
            '## Структура\n' +
            '- package.json: конфигурация проекта\n' +
            '- capacitor.config.json: настройки Capacitor\n' +
            '- build-apk.json: конфигурация сборки\n' +
            '- index.html: главная разметка\n' +
            '- styles.css: стили OLED-темы\n' +
            '- src/: системные модули\n\n' +
            '## Сборка APK\n' +
            'Следуйте инструкциям в build-apk.json → .github/workflows/build-apk.yml'
          );
        }, 500);
      });
    },
    __escapeHtml: function(text) {
      if (!text) return '';
      return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    },
    get: function() {
      return this.codexContent;
    }
  };

  root.CodexManager = CodexManager;
})(window);