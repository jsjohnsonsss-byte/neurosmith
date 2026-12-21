// === src/memory.js ===
// Управление памятью проекта: сохранение/загрузка состояния, очистка, экспорт/импорт

(function(root) {
  'use strict';

  var MemoryManager = {
    memoryKey: 'neurosmith_memory_v1',
    state: null,
    init: function() {
      var self = this;

      // Загрузка сохранённого состояния при инициализации
      this.load().then(function(data) {
        self.state = data || { lastSession: new Date().toISOString(), messages: [] };
      }).catch(function(err) {
        console.warn('Не удалось загрузить память:', err);
        self.state = { lastSession: new Date().toISOString(), messages: [] };
      });

      // Кнопки управления памятью
      document.querySelector('.memory-save-btn').onclick = function() {
        self.save();
      };

      document.querySelector('.memory-load-btn').onclick = function() {
        self.load().then(function(data) {
          if (data) {
            self.state = data;
            root.__showToast('📂 Память загружена');
          }
        }).catch(function(err) {
          root.__showFatalError('Load error', String(err));
        });
      };

      // Кнопка очистки памяти
      var clearBtn = document.querySelector('.memory-btn');
      if (clearBtn) {
        clearBtn.onclick = function() {
          self.clear();
        };
      }
    },
    save: function() {
      var self = this;
      var state = this.state || { lastSession: new Date().toISOString(), messages: [] };

      if (root.StorageManager) {
        root.StorageManager.set(this.memoryKey, state).then(function() {
          root.__showToast('💾 Память сохранена');
          self.__emitSave(state);
        }).catch(function(err) {
          root.__showFatalError('Save error', String(err));
        });
      }
    },
    load: function() {
      var self = this;
      if (root.StorageManager) {
        return root.StorageManager.get(this.memoryKey).then(function(data) {
          self.state = data || { lastSession: new Date().toISOString(), messages: [] };
          return self.state;
        });
      }
      return Promise.resolve(this.state || { lastSession: new Date().toISOString(), messages: [] });
    },
    clear: function() {
      this.state = { lastSession: new Date().toISOString(), messages: [] };
      if (root.StorageManager) {
        root.StorageManager.remove(this.memoryKey).then(function() {
          root.__showToast('🧹 Память очищена');
          self.__emitClear();
        }).catch(function(err) {
          root.__showFatalError('Clear error', String(err));
        });
      }
    },
    appendMessage: function(role, text) {
      if (!this.state) this.state = { lastSession: new Date().toISOString(), messages: [] };
      this.state.messages.push({
        role: role,
        text: text,
        timestamp: new Date().toISOString()
      });
    },
    export: function() {
      var jsonStr = JSON.stringify(this.state, null, 2);
      var blob = new Blob([jsonStr], { type: 'application/json' });
      var url = URL.createObjectURL(blob);

      var a = document.createElement('a');
      a.href = url;
      a.download = 'neurosmith-memory-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
    import: function(jsonStr) {
      try {
        var data = JSON.parse(jsonStr);
        this.state = data;
        root.__showToast('📂 Память импортирована');
        this.__emitImport(data);
      } catch (e) {
        root.__showFatalError('Import error', 'Invalid JSON: ' + e.message);
      }
    },
    __emitSave: function(state) {
      if (root.document && root.document.createEvent) {
        var event = new CustomEvent('memorySave', { detail: { state: state } });
        root.document.dispatchEvent(event);
      }
    },
    __emitClear: function() {
      if (root.document && root.document.createEvent) {
        var event = new CustomEvent('memoryClear', { detail: {} });
        root.document.dispatchEvent(event);
      }
    },
    __emitImport: function(data) {
      if (root.document && root.document.createEvent) {
        var event = new CustomEvent('memoryImport', { detail: { data: data } });
        root.document.dispatchEvent(event);
      }
    }
  };

  root.MemoryManager = MemoryManager;
})(window);