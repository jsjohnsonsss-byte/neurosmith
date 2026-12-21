// === src/storage.js ===
// Адаптер Storage для сохранения/загрузки состояния проекта и чата

(function(root) {
  'use strict';

  var StorageManager = {
    storage: null,
    isCapacitor: false,
    init: function() {
      if (root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins.Storage) {
        this.storage = root.Capacitor.Plugins.Storage;
        this.isCapacitor = true;
        console.log('Storage: Capacitor Storage активен');
      } else {
        this.storage = new MemoryStorage();
        this.isCapacitor = false;
        console.log('Storage: Fallback MemoryStorage');
      }
    },
    get: function(key) {
      var self = this;
      return new Promise(function(resolve, reject) {
        if (self.isCapacitor) {
          self.storage.get({ key: key }).then(function(result) {
            resolve(result.value);
          }).catch(function(err) {
            reject(err);
          });
        } else {
          try {
            var value = self.storage.getItem(key);
            resolve(value ? JSON.parse(value) : null);
          } catch (err) {
            reject(err);
          }
        }
      });
    },
    set: function(key, value) {
      var self = this;
      return new Promise(function(resolve, reject) {
        if (self.isCapacitor) {
          self.storage.set({ key: key, value: JSON.stringify(value) }).then(function() {
            resolve();
          }).catch(function(err) {
            reject(err);
          });
        } else {
          try {
            self.storage.setItem(key, JSON.stringify(value));
            resolve();
          } catch (err) {
            reject(err);
          }
        }
      });
    },
    remove: function(key) {
      var self = this;
      return new Promise(function(resolve, reject) {
        if (self.isCapacitor) {
          self.storage.remove({ key: key }).then(function() {
            resolve();
          }).catch(function(err) {
            reject(err);
          });
        } else {
          try {
            self.storage.removeItem(key);
            resolve();
          } catch (err) {
            reject(err);
          }
        }
      });
    }
  };

  // Fallback MemoryStorage (в памяти, без localStorage)
  function MemoryStorage() {
    this.store = {};
  }

  MemoryStorage.prototype.getItem = function(key) {
    return this.store[key] || null;
  };

  MemoryStorage.prototype.setItem = function(key, value) {
    this.store[key] = value;
  };

  MemoryStorage.prototype.removeItem = function(key) {
    delete this.store[key];
  };

  MemoryStorage.prototype.clear = function() {
    this.store = {};
  };

  root.StorageManager = StorageManager;
})(window);