// === src/chat.js ===
// Чат, комнаты, поток SSE через fetch с ReadableStream

(function(root) {
  'use strict';

  var ChatManager = {
    rooms: ['theorist', 'technician', 'doctor', 'direct'],
    currentRoom: 'theorist',
    branches: ['main', 'dev'],
    currentBranch: 'main',
    streamController: null,
    messages: [],
    init: function() {
      var self = this;

      // Установка комнат
      document.querySelectorAll('.chat-room-btn').forEach(function(btn) {
        btn.onclick = function() {
          var room = this.dataset.room;
          if (room && self.rooms.indexOf(room) !== -1) {
            self.setRoom(room);
          }
        };
      });

      // Дополнительные кнопки чата
      document.querySelector('.new-chat-btn').onclick = function() {
        self.newChat();
      };

      document.querySelector('.clear-chat-btn').onclick = function() {
        self.clearChat();
      };

      document.querySelector('.cost-btn').onclick = function() {
        if (root.ReceiptManager) {
          root.ReceiptManager.show();
        }
      };

      // Эмуляция потока SSE
      this.__setupSSE();
    },
    setRoom: function(room) {
      var self = this;
      this.currentRoom = room;

      document.querySelectorAll('.chat-room-btn').forEach(function(btn) {
        btn.classList.remove('active');
        if (btn.dataset.room === room) {
          btn.classList.add('active');
        }
      });

      this.__updateEvidencePanel();

      root.__showToast('Комната: ' + this.__getRoomName(room));
      this.__emitRoomChanged(room);
    },
    __getRoomName: function(room) {
      var map = {
        theorist: 'Теоретик',
        technician: 'Техник',
        doctor: 'Доктор',
        direct: 'Прямой'
      };
      return map[room] || room;
    },
    __updateEvidencePanel: function() {
      var panel = document.getElementById('doctor-evidence');
      if (this.currentRoom === 'doctor') {
        panel.removeAttribute('hidden');
      } else {
        panel.setAttribute('hidden', '');
      }
    },
    __setupSSE: function() {
      var self = this;
      var sseIndicator = document.querySelector('.sse-indicator');

      if (!root.Capacitor || !root.Capacitor.Http) {
        sseIndicator.textContent = '📡 SSE: 🔴 ( CapacitorHttp отсутствует)';
        return;
      }

      // Эмуляция потока через Capacitor.Http
      this.streamController = {
        stop: function() {
          console.log('SSE остановлен');
          sseIndicator.textContent = '📡 SSE: ⚪';
          sseIndicator.style.color = '#F59E0B';
        }
      };

      sseIndicator.textContent = '📡 SSE: 🟢';
      sseIndicator.style.color = '#10B981';

      // Эмуляция получения сообщений
      var eventSource = setInterval(function() {
        var msg = {
          id: Date.now(),
          text: 'Потоковое событие: ' + new Date().toISOString(),
          room: self.currentRoom
        };
        self.__handleStreamMessage(msg);
      }, 5000);

      this.streamController.stop = function() {
        clearInterval(eventSource);
        self.__setupSSE(); // Перезапуск
      };
    },
    __handleStreamMessage: function(msg) {
      // Добавить сообщение в чат
      var stream = document.querySelector('.message-stream');
      var msgEl = document.createElement('div');
      msgEl.className = 'message system';
      msgEl.style.cssText = 'background-color: #1a1e28; padding: 8px 12px; border-radius: 8px; margin: 4px 0; font-size: 13px; color: #9ca3af;';
      msgEl.textContent = '> ' + msg.text;
      stream.appendChild(msgEl);
      stream.scrollTop = stream.scrollHeight;
    },
    newChat: function() {
      this.clearChat();
      root.__showToast('Новый чат открыт');
      this.__emitNewChat();
    },
    clearChat: function() {
      var stream = document.querySelector('.message-stream');
      var welcome = stream.querySelector('.welcome-card');
      if (welcome) {
        while (stream.firstChild !== welcome) {
          stream.removeChild(stream.firstChild);
        }
      } else {
        stream.innerHTML = '';
      }
    },
    __emitRoomChanged: function(room) {
      if (root.document && root.document.createEvent) {
        var event = new CustomEvent('roomChanged', { detail: { room: room } });
        root.document.dispatchEvent(event);
      }
    },
    __emitNewChat: function() {
      if (root.document && root.document.createEvent) {
        var event = new CustomEvent('newChat', { detail: {} });
        root.document.dispatchEvent(event);
      }
    }
  };

  root.ChatManager = ChatManager;
})(window);