// === src/ai.js ===
// Мульти-ролевой AI-шлюз с «Конструктором Умов», Паспортом проекта, шпаргалками библиотек и потоковым приёмом.

(function(root) {
  'use strict';

  var AI = {
    rooms: ['theorist', 'technician', 'doctor', 'direct'],
    currentRoom: 'theorist',
    history: [],
    crashSlot: {},
    init: function() {
      var self = this;

      // Загрузка профиля и настроек
      if (root.DBManager) {
        root.DBManager.init().then(function() {
          root.DBManager.getProfile().then(function(profile) {
            if (profile && profile.roles) {
              self.roles = profile.roles;
            }
            if (profile && profile.tariffs) {
              self.tariffs = profile.tariffs;
            }
          });
        });
      }

      // Слушатели переключения комнат
      document.querySelectorAll('.chat-room-btn').forEach(function(btn) {
        btn.onclick = function() {
          var room = this.dataset.room;
          if (room && self.rooms.indexOf(room) !== -1) {
            self.setRoom(room);
          }
        };
      });

      // Кнопка «⚡ Дописать с места обрыва»
      document.querySelector('.auto-complete-btn').onclick = function() {
        self.continueLastTruncated();
      };
    },
    setRoom: function(room) {
      this.currentRoom = room;
      if (root.ChatManager) {
        root.ChatManager.setRoom(room);
      }
    },
    getRolePersona: function() {
      var room = this.currentRoom;
      var role = this.roles ? this.roles[room] : null;
      if (role) {
        return role.persona || role;
      }
      return '';
    },
    getProjectPassport: function() {
      // Эмуляция получения Паспорта
      var passport = {
        platform: 'Capacitor v6 • Android',
        stack: 'HTML5, CSS3, Vanilla JS ES6+',
        constraint: 'Без Top-Level await, без Firebase и внешних библиотек'
      };
      return passport;
    },
    getLibraryDocs: function() {
      // Загрузка шпаргалок libs/*.api.md (эмитировано)
      return {
        'libs/model-v1.api.md': '# API: model-v1\n-export class ModelV1 {}\n',
        'libs/utils.api.md': '# API: utils\n-export function debounce() {}\n'
      };
    },
    generatePrompt: function(userText, files) {
      var persona = this.getRolePersona();
      var passport = this.getProjectPassport();
      var libraryDocs = this.getLibraryDocs();

      var systemPrompt =
        'Ты — AI-ассистент в мобильной студии разработки NeuroSmith.\n\n' +
        'Твоя Системная Роль: ' + persona + '\n\n' +
        'Паспорт проекта:\n' +
        '- Платформа: ' + passport.platform + '\n' +
        '- Стек: ' + passport.stack + '\n' +
        '- Ключевое ограничение: ' + passport.constraint + '\n\n' +
        'Доступные шпаргалки библиотек (никогда не вставляй тяжёлые исходники):\n' +
        Object.keys(libraryDocs).map(function(k) { return libraryDocs[k]; }).join('\n\n') +
        '\n\n' +
        'Технический формат вывода:\n' +
        '1. Блоки кода: ```lang:path\n...\n```\n' +
        '2. XML-теги: <file path="...">...</file>\n' +
        '3. Обязательно: если модель обрывается на середине блока, ставь флаг isTruncated: true.\n';

      var messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userText }
      ];

      // Прикреплённые файлы
      if (files && files.length > 0) {
        files.forEach(function(f) {
          messages.push({ role: 'user', content: 'Файл: ' + f.path + '\n```' + f.lang + '\n' + f.content + '\n```' });
        });
      }

      // История ветки (по комнате)
      var history = this.history.filter(function(m) { return m.room === this.currentRoom; }.bind(this));
      history.forEach(function(h) {
        messages.push({ role: h.role === 'user' ? 'user' : 'assistant', content: h.content });
      });

      return { systemPrompt: systemPrompt, messages: messages };
    },
    send: function(userText, files, callbacks) {
      var self = this;
      var promptData = this.generatePrompt(userText, files);

      // Определение модели по тарифу и комнате
      var tariff = this.tariffs ? this.tariffs[self.currentRoom] || this.tariffs.master : { model: 'gpt-4' };
      var model = tariff.model || 'gpt-4';

      // Подготовка options
      var options = {
        messages: promptData.messages,
        model: model,
        apiKey: '', // В реальном приложении брать из профиля
        nativeHttp: false // Использовать fetch
      };

      // Проверка на “thinking” модели (без temperature)
      var thinkingModels = ['flash-1017', 'r1', 'reasoner', 'o1', 'o3', 'thinking'];
      var isThinking = thinkingModels.some(function(m) { return model.indexOf(m) !== -1; });

      // Сброс crash_slot при новом запросе
      this.crashSlot[this.currentRoom] = {
        lastLines: [],
        isTruncated: false,
        content: ''
      };

      // Отправка через NET.streamChatCompletion
      if (root.NET && root.NET.streamChatCompletion) {
        var url = 'https://api.neurosmith.ai/v1/chat/completions';
        var abortCtrl = root.NET.streamChatCompletion(url, options, {
          onData: function(chunk) {
            self.crashSlot[self.currentRoom].content += chunk;
            callbacks.onData(chunk);
          },
          onComplete: function(fullText) {
            // Сохранение полного ответа
            self.history.push({ room: self.currentRoom, role: 'assistant', content: fullText });
            callbacks.onComplete(fullText);
          },
          onError: function(err) {
            callbacks.onError(err);
          }
        });

        return { abort: function() { abortCtrl.abort(); } };
      }

      return null;
    },
    continueLastTruncated: function() {
      var room = this.currentRoom;
      var slot = this.crashSlot[room];
      if (!slot || !slot.isTruncated) {
        root.__showToast('Нечего дописывать — последний запрос завершён');
        return;
      }

      var lastLines = slot.content.split('\n').slice(-35).join('\n');
      var prompt = 'Продолжи строго со следующей строки без повторений:\n' + lastLines;

      this.send(prompt, [], {
        onData: function(chunk) {
          root.__showToast('Дописывание: ' + chunk.length + ' символов');
        },
        onComplete: function(fullText) {
          root.__showToast('Дописывание завершено');
        },
        onError: function(err) {
          root.__showFatalError('Dopis error', String(err));
        }
      });
    },
    clearHistory: function() {
      this.history = [];
      this.crashSlot = {};
    },
    isThinkingModel: function(model) {
      var thinkingModels = ['flash-1017', 'r1', 'reasoner', 'o1', 'o3', 'thinking'];
      return thinkingModels.some(function(m) { return model.indexOf(m) !== -1; });
    }
  };

  root.AI = AI;
})(window);