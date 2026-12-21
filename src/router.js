// === src/router.js ===
// Навигация между вкладками (Чат, Файлы, Умы и Ключи, Проекты)

(function(root) {
  'use strict';

  var Router = {
    views: ['chat', 'files', 'minds', 'projects'],
    currentView: 'chat',
    init: function() {
      var self = this;

      document.querySelectorAll('.nav-item').forEach(function(btn) {
        btn.onclick = function() {
          var view = this.dataset.view;
          if (view && self.views.indexOf(view) !== -1) {
            self.switchTo(view);
          }
        };
      });
    },
    switchTo: function(view) {
      var self = this;
      if (this.currentView === view) return;

      // Переключение кнопок
      document.querySelectorAll('.nav-item').forEach(function(btn) {
        btn.classList.remove('active');
        if (btn.dataset.view === view) {
          btn.classList.add('active');
        }
      });

      this.currentView = view;
      root.__showToast('Переключение на: ' + view);

      // Здесь можно добавить логику отображения контента для каждой вкладки
      this.__emitViewChanged(view);
    },
    __emitViewChanged: function(view) {
      if (root.document && root.document.createEvent) {
        var event = new CustomEvent('viewChanged', { detail: { view: view } });
        root.document.dispatchEvent(event);
      }
    }
  };

  root.Router = Router;
})(window);