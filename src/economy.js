// === src/economy.js ===
// Валютный калькулятор, 4 кастомных тарифа, «Корзина контекста», датчик перегруза и Журнал чеков.

(function(root) {
  'use strict';

  var Economy = {
    currency: 'RUB',
    rates: { RUB: 1, USD: 95, EUR: 102 },
    tariffs: {
      econom: { name: 'Эконом', model: 'gpt-3.5-turbo', inputPrice: 0.0001, outputPrice: 0.0002, multiplier: 1.0 },
      expert: { name: 'Знаток', model: 'gpt-4', inputPrice: 0.003, outputPrice: 0.006, multiplier: 1.5 },
      pro: { name: 'Профи', model: 'gpt-4-turbo', inputPrice: 0.01, outputPrice: 0.03, multiplier: 2.0 },
      master: { name: 'Мастер', model: 'gpt-4-all', inputPrice: 0.03, outputPrice: 0.09, multiplier: 3.0 }
    },
    selectedTariff: 'master',
    contextLimit: 20000,
    contextUsage: 0,
    receipts: [],
    init: function() {
      var self = this;

      // Настройка валюты по умолчанию
      this.currency = 'RUB';

      // Слушатели изменения тарифа
      document.querySelectorAll('.tariff-btn').forEach(function(btn) {
        btn.onclick = function() {
          var tariffKey = this.classList.contains('tariff-econom') ? 'econom' :
                          this.classList.contains('tariff-knowledge') ? 'expert' :
                          this.classList.contains('tariff-pro') ? 'pro' : 'master';
          self.setTariff(tariffKey);
        };
      });

      // Инициализация из Storage
      this.loadState().then(function() {
        self.updateUI();
      });
    },
    setCurrency: function(curr) {
      if (['RUB', 'USD', 'EUR'].indexOf(curr) !== -1) {
        this.currency = curr;
        this.updateUI();
      }
    },
    setTariff: function(key) {
      this.selectedTariff = key;
      this.contextLimit = this.tariffs[key].contextLimit || 20000;
      this.saveState();
      this.updateUI();
    },
    estimateFileWeight: function(fileText, tariffKey) {
      var tariff = this.tariffs[tariffKey];
      if (!tariff) tariff = this.tariffs[this.selectedTariff];

      // Примерная оценка: 1 токен ≈ 4 символа
      var tokens = Math.ceil(fileText.length / 4);
      var cost = (tokens * (tariff.inputPrice + tariff.outputPrice)) / 1000000 * tariff.multiplier;

      return {
        tokens: tokens,
        cost: cost,
        costFormatted: cost.toFixed(4) + ' ' + this.currency
      };
    },
    calculateTotalCost: function() {
      var tariff = this.tariffs[this.selectedTariff];
      var promptTokens = this.contextUsage;
      var outputTokens = Math.ceil(promptTokens * 0.3); // Прогноз выхода
      var totalTokens = promptTokens + outputTokens;
      var cost = (totalTokens * (tariff.inputPrice + tariff.outputPrice)) / 1000000 * tariff.multiplier;

      return {
        promptTokens: promptTokens,
        outputTokens: outputTokens,
        totalTokens: totalTokens,
        cost: cost,
        costFormatted: cost.toFixed(4) + ' ' + this.currency
      };
    },
    updateUsage: function(tokens) {
      this.contextUsage += tokens;
      this.__updateOverloadIndicator();
    },
    resetUsage: function() {
      this.contextUsage = 0;
      this.__updateOverloadIndicator();
    },
    __updateOverloadIndicator: function() {
      var warning = document.querySelector('.context-warning');
      if (warning) {
        if (this.contextUsage > this.contextLimit * 0.9) {
          warning.style.display = 'inline-block';
          warning.textContent = '⚠️ перегрузка';
        } else {
          warning.style.display = 'none';
        }
      }
    },
    addReceipt: function(room, model, promptTokens, outputTokens, cost) {
      var receipt = {
        time: new Date().toISOString(),
        room: room,
        model: model,
        promptTokens: promptTokens,
        outputTokens: outputTokens,
        cost: cost,
        currency: this.currency
      };
      this.receipts.push(receipt);
      if (root.ReceiptManager) {
        root.ReceiptManager.log(cost, '[' + room + '] ' + model + ', ' + promptTokens + '+' + outputTokens + ' токенов');
      }
    },
    loadState: function() {
      var self = this;
      return new Promise(function(resolve) {
        if (root.StorageManager) {
          root.StorageManager.get('neurosmith_economy').then(function(data) {
            if (data) {
              self.tariffs = data.tariffs || self.tariffs;
              self.selectedTariff = data.selectedTariff || self.selectedTariff;
              self.currency = data.currency || self.currency;
            }
            resolve();
          }).catch(function() {
            resolve();
          });
        } else {
          resolve();
        }
      });
    },
    saveState: function() {
      if (root.StorageManager) {
        root.StorageManager.set('neurosmith_economy', {
          tariffs: this.tariffs,
          selectedTariff: this.selectedTariff,
          currency: this.currency
        });
      }
    },
    updateUI: function() {
      var tariff = this.tariffs[this.selectedTariff];
      var forecastElem = document.querySelector('.tariff-forecast');
      if (forecastElem) {
        forecastElem.textContent = '💰 Прогноз: ~' + tariff.multiplier.toFixed(1) + 'x за ' + tariff.name;
      }
      this.__updateOverloadIndicator();
    },
    getReceipts: function() {
      return this.receipts;
    }
  };

  root.Economy = Economy;
})(window);