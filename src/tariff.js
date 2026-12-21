// === src/tariff.js ===
// Тарифные планы: Эконом, Знаток, Профи, Мастер

(function(root) {
  'use strict';

  var TariffManager = {
    tariffs: {
      econom: { name: 'Эконом', rate: 0.01, contextLimit: 50000, label: ' tariff-econom' },
      knowledge: { name: 'Знаток', rate: 0.02, contextLimit: 100000, label: ' tariff-knowledge' },
      pro: { name: 'Профи', rate: 0.05, contextLimit: 200000, label: ' tariff-pro' },
      master: { name: 'Мастер', rate: 0.1, contextLimit: 500000, label: ' tariff-master' }
    },
    currentTariff: 'master',
    contextUsage: 0,
    contextLimit: 100000,
    init: function() {
      var self = this;

      // Настройка тарифов
      document.querySelectorAll('.tariff-btn').forEach(function(btn) {
        btn.onclick = function() {
          var key = this.classList.contains('tariff-econom') ? 'econom' :
                    this.classList.contains('tariff-knowledge') ? 'knowledge' :
                    this.classList.contains('tariff-pro') ? 'pro' : 'master';
          self.setTariff(key);
        };
      });

      // Обновление текущего тарифа
      this.updateUI();
    },
    setTariff: function(tariffKey) {
      var tariff = this.tariffs[tariffKey];
      if (!tariff) return;

      this.currentTariff = tariffKey;
      this.contextLimit = tariff.contextLimit;

      // Переключение визуально
      document.querySelectorAll('.tariff-btn').forEach(function(btn) {
        btn.classList.remove('selected');
      });
      document.querySelector('.tariff-' + tariffKey).classList.add('selected');

      // Обновление UI
      this.updateUI();

      root.__showToast('Выбран тариф: ' + tariff.name);
    },
    updateUI: function() {
      var tariff = this.tariffs[this.currentTariff];
      var forecastElem = document.querySelector('.tariff-forecast');
      if (forecastElem) {
        forecastElem.textContent = '💰 Прогноз: ~' + tariff.rate.toFixed(2) + ' ₽/сессия';
      }

      this.__updateContextWarning();
    },
    __updateContextWarning: function() {
      var warning = document.querySelector('.context-warning');
      if (warning) {
        if (this.contextUsage > this.contextLimit * 0.9) {
          warning.style.display = 'inline-block';
        } else {
          warning.style.display = 'none';
        }
      }
    },
    addUsage: function(tokens) {
      this.contextUsage += tokens;
      this.__updateContextWarning();
    }
  };

  root.TariffManager = TariffManager;
})(window);