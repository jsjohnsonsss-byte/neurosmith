// === src/receipts.js ===
// Журнал чеков: логирование расходов при отправке запросов

(function(root) {
  'use strict';

  var ReceiptManager = {
    receipts: [],
    totalCost: 0,
    init: function() {
      var self = this;

      // Кнопка открытия
      document.querySelector('.receipts-btn').onclick = function() {
        self.show();
      };

      // Кнопка сохранения
      document.querySelector('.memory-save-btn').onclick = function() {
        self.saveState();
      };

      // Кнопка загрузки
      document.querySelector('.memory-load-btn').onclick = function() {
        self.loadState();
      };
    },
    log: function(amount, description) {
      var receipt = {
        time: new Date().toISOString(),
        amount: amount,
        description: description
      };
      this.receipts.push(receipt);
      this.totalCost += amount;

      // Обновление UI
      this.updateUI();

      // Экспорт CSV при каждом логе (опционально)
      this.exportCSV();
    },
    updateUI: function() {
      var tbody = document.querySelector('.receipts-table tbody');
      if (!tbody) return;

      // Очистка и перезапись
      tbody.innerHTML = '';
      this.receipts.slice(-10).forEach(function(receipt) {
        var tr = document.createElement('tr');
        tr.innerHTML = '<td>' + receipt.time.slice(0, 19).replace('T', ' ') + '</td>' +
                       '<td>' + receipt.amount.toFixed(2) + ' ₽</td>' +
                       '<td>' + receipt.description + '</td>';
        tbody.appendChild(tr);
      });

      var costBtn = document.querySelector('.cost-btn');
      if (costBtn) {
        costBtn.textContent = '💰 ' + this.totalCost.toFixed(2) + ' ₽';
      }
    },
    show: function() {
      var modal = document.getElementById('receipts-modal');
      if (modal) {
        modal.removeAttribute('hidden');
      }
    },
    saveState: function() {
      if (root.StorageManager) {
        root.StorageManager.set('neurosmith_receipts', this.receipts).then(function() {
          root.__showToast('💾 Состояние сохранено');
        }).catch(function(err) {
          root.__showFatalError('Save error', String(err));
        });
      }
    },
    loadState: function() {
      if (root.StorageManager) {
        root.StorageManager.get('neurosmith_receipts').then(function(data) {
          if (data) {
            this.receipts = data;
            this.totalCost = this.receipts.reduce(function(sum, r) {
              return sum + r.amount;
            }, 0);
            this.updateUI();
            root.__showToast('📂 Состояние загружено');
          }
        }.bind(this)).catch(function(err) {
          root.__showFatalError('Load error', String(err));
        });
      }
    },
    exportCSV: function() {
      if (!this.receipts.length) return;

      var csv = 'Time,Amount,Description\n';
      this.receipts.forEach(function(r) {
        csv += r.time + ',' + r.amount.toFixed(2) + ',' + r.description + '\n';
      });

      var blob = new Blob([csv], { type: 'text/csv' });
      var url = URL.createObjectURL(blob);

      // Создание ссылки для скачивания (эмуляция)
      var a = document.createElement('a');
      a.href = url;
      a.download = 'neurosmith-chek-' + new Date().toISOString().slice(0, 10) + '.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  root.ReceiptManager = ReceiptManager;
})(window);