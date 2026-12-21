// === src/chat-ui.js ===
// Единый движок чатов для всех 4 комнат, живой потоковый вывод (SSE), сворачивание длинных сообщений и мобильный UX.

(function(root) {
  'use strict';

  var ChatUI = {
    wordThreshold: 80,
    currentRoom: 'theorist',
    messageCount: 0,
    currentTariff: 'master',
    init: function() {
      var self = this;

      // Установка порога сворачивания из Пульта
      if (root.DBManager) {
        root.DBManager.getProfile().then(function(profile) {
          if (profile && profile.aiPulsp && profile.aiPulsp.foldThreshold) {
            self.wordThreshold = profile.aiPulsp.foldThreshold;
          }
        });
      }

      // Установка текущей комнаты
      document.querySelectorAll('.chat-room-btn').forEach(function(btn) {
        btn.onclick = function() {
          var room = this.dataset.room;
          if (room) {
            self.setRoom(room);
          }
        };
      });

      // Кнопка «+ Новый чат»
      document.querySelector('.new-chat-btn').onclick = function() {
        self.newChat();
      };

      // Кнопка «Сжать чат 🧹»
      var compressBtn = document.createElement('button');
      compressBtn.textContent = '🧹 Сжать чат';
      compressBtn.className = 'action-btn compress-btn';
      document.querySelector('.chat-controls').appendChild(compressBtn);
      compressBtn.onclick = function() {
        self.compressChat();
      };

      // Кнопка «В очередь (офлайн)»
      var queueBtn = document.createElement('button');
      queueBtn.textContent = '📤 В очередь (офлайн)';
      queueBtn.className = 'action-btn queue-btn';
      document.querySelector('.action-row').appendChild(queueBtn);
      queueBtn.onclick = function() {
        self.queueOffline();
      };

      // Мобильная эргономика ввода
      var input = document.getElementById('user-input');
      input.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          self.sendMessage();
        }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          self.sendMessage();
        }
      });

      // Автосохранение черновика
      input.addEventListener('input', function() {
        self.saveDraft(input.value);
      });

      // VisualViewport
      if (root.visualViewport) {
        root.visualViewport.addEventListener('resize', function() {
          self.handleKeyboardOpen();
        });
      }

      // Инициализация потока от AI
      if (root.AI) {
        root.AI.init();
      }

      // Добавление обработчика на кнопку переключения ветки
      document.querySelector('.branch-action-btn').onclick = function() {
        self.clearFilesFromContext();
        root.__showToast('Корзина контекста очищена при переключении ветки');
      };
    },
    clearFilesFromContext: function() {
      var container = document.querySelector('.file-chips');
      if (container) {
        container.innerHTML = '';
      }
    },
    setRoom: function(room) {
      this.currentRoom = room;
      if (root.ChatManager) {
        root.ChatManager.setRoom(room);
      }

      // Обновление кнопок под сообщениями
      document.querySelectorAll('.message-btn').forEach(function(btn) {
        btn.dataset.room = room;
      });
    },
    newChat: function() {
      if (root.AI) {
        root.AI.clearHistory();
      }
      this.clearMessages();
      root.__showToast('Новый чат открыт');
    },
    clearMessages: function() {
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
    compressChat: function() {
      var stream = document.querySelector('.message-stream');
      var messages = stream.querySelectorAll('.message, .ai-message');
      var keepCount = 4; // Сохраняем последние 4 сообщения
      var total = messages.length;

      if (total > keepCount) {
        var toRemove = total - keepCount;
        for (var i = 0; i < toRemove; i++) {
          if (messages[i]) stream.removeChild(messages[i]);
        }
        root.__showToast('Чат сжат: удалено ' + toRemove + ' сообщений');
      } else {
        root.__showToast('Чат слишком короткий для сжатия');
      }
    },
    queueOffline: function() {
      var input = document.getElementById('user-input');
      var text = input.value.trim();
      if (!text) {
        root.__showToast('Введите сообщение для очереди');
        return;
      }
      // Эмуляция добавления в очередь
      var queue = JSON.parse(localStorage.getItem('neurosmith_queue') || '[]');
      queue.push({ room: this.currentRoom, text: text, timestamp: Date.now() });
      localStorage.setItem('neurosmith_queue', JSON.stringify(queue));
      input.value = '';
      root.__showToast('Сообщение в очереди (офлайн)');
    },
    saveDraft: function(text) {
      localStorage.setItem('neurosmith_draft_' + this.currentRoom, text);
    },
    loadDraft: function() {
      var input = document.getElementById('user-input');
      var draft = localStorage.getItem('neurosmith_draft_' + this.currentRoom);
      if (draft) input.value = draft;
    },
    handleKeyboardOpen: function() {
      var input = document.getElementById('user-input');
      if (input) input.focus();
    },
    sendMessage: function() {
      var input = document.getElementById('user-input');
      var text = input.value.trim();
      if (!text) {
        root.__showToast('Введите сообщение');
        return;
      }

      // Сохраняем сообщение в историю
      if (root.AI) {
        root.AI.history.push({ room: this.currentRoom, role: 'user', content: text });
      }

      // Добавляем в ленту
      this.appendMessage('user', text);
      input.value = '';
      this.saveDraft('');

      // Отправляем в AI
      if (root.AI) {
        var files = this.getFilesFromContext();
        root.AI.send(text, files, {
          onData: function(chunk) {
            this.processChunk(chunk);
          }.bind(this),
          onComplete: function(fullText) {
            if (root.AI) {
              root.AI.history.push({ room: this.currentRoom, role: 'assistant', content: fullText });
            }
            this.finalizeMessage(fullText);
          }.bind(this),
          onError: function(err) {
            this.appendMessage('error', 'Ошибка: ' + err);
          }.bind(this)
        });
      }
    },
    appendMessage: function(role, content) {
      var stream = document.querySelector('.message-stream');
      var msgEl = document.createElement('div');
      msgEl.className = 'message ' + role;
      msgEl.dataset.id = ++this.messageCount;
      msgEl.dataset.room = this.currentRoom;
      msgEl.innerHTML = '<div class="message-content">' + this.escapeHtml(content) + '</div>';
      stream.appendChild(msgEl);
      stream.scrollTop = stream.scrollHeight;
    },
    processChunk: function(chunk) {
      var stream = document.querySelector('.message-stream');
      var lastMsg = stream.lastElementChild;
      var isTruncated = false;

      // Если последнее сообщение не 'assistant', создаем новое
      if (!lastMsg || lastMsg.dataset.role !== 'assistant') {
        lastMsg = document.createElement('div');
        lastMsg.className = 'message ai-message';
        lastMsg.dataset.id = ++this.messageCount;
        lastMsg.dataset.room = this.currentRoom;
        lastMsg.dataset.isTruncated = 'false';
        lastMsg.innerHTML = '<div class="message-content"></div>';
        stream.appendChild(lastMsg);
        isTruncated = true;
      }

      // Добавляем чанк
      var contentEl = lastMsg.querySelector('.message-content');
      contentEl.innerHTML += this.escapeHtml(chunk);

      // Сворачивание по словам
      var content = contentEl.textContent || '';
      var words = content.split(/\s+/);
      if (words.length >= this.wordThreshold) {
        contentEl.dataset.isTruncated = 'true';
        var shortText = words.slice(0, this.wordThreshold).join(' ') + '...';
        contentEl.innerHTML = this.escapeHtml(shortText) +
          '<button class="show-full-btn">📖 Показать полностью (' + this.wordThreshold + ' слов)</button>';
        contentEl.dataset.original = this.escapeHtml(content);
      } else {
        contentEl.dataset.isTruncated = 'false';
      }

      stream.scrollTop = stream.scrollHeight;
    },
    finalizeMessage: function(fullText) {
      var stream = document.querySelector('.message-stream');
      var lastMsg = stream.lastElementChild;
      if (!lastMsg || lastMsg.dataset.role === 'user') return;

      var contentEl = lastMsg.querySelector('.message-content');
      contentEl.dataset.isTruncated = 'false';
      contentEl.innerHTML = this.escapeHtml(fullText);

      // Добавляем кнопки управления
      contentEl.innerHTML += this.getMessageButtons(lastMsg.dataset.id);
      this.updateFileCards(lastMsg.dataset.id, fullText);
      this.makeFileLinksClickable(lastMsg.dataset.id, fullText);
    },
    getMessageButtons: function(msgId) {
      var btns = [
        '<button class="action-btn message-btn" data-msg="' + msgId + '" data-action="tech">', '➔ В ввод Технику',
        '</button><button class="action-btn message-btn" data-msg="' + msgId + '" data-action="memory">', '📝 Записать в память (.md)',
        '</button><button class="action-btn message-btn" data-msg="' + msgId + '" data-action="retry">', '🔄 Повторить',
        '</button><button class="action-btn message-btn" data-msg="' + msgId + '" data-action="continue">', '⚡ Дописать с места обрыва'
      ].join('');

      return '<div class="message-actions">' + btns + '</div>';
    },
    updateFileCards: function(msgId, content) {
      // Эмуляция парсинга файлов из ответа
      var files = root.Parser.extractAllFiles(content);
      if (files.length > 0) {
        var stream = document.querySelector('.message-stream');
        var msg = stream.querySelector('[data-id="' + msgId + '"]');
        if (msg) {
          var fileCard = document.createElement('div');
          fileCard.className = 'file-card';
          fileCard.innerHTML = '<h4>Изменённые файлы (' + files.length + ')</h4><ul></ul>';
          files.forEach(function(f) {
            fileCard.querySelector('ul').innerHTML += '<li><span class="file-chip">' + f.path + '</span></li>';
          });
          msg.appendChild(fileCard);
        }
      }
    },
    makeFileLinksClickable: function(msgId, content) {
      // Извлечение имен файлов из ответа Доктора (например, game.js, entities.js)
      var fileNames = content.match(/\b([a-zA-Z0-9_-]+\.(js|html|css))\b/g);
      if (!fileNames) return;

      var stream = document.querySelector('.message-stream');
      var msg = stream.querySelector('[data-id="' + msgId + '"]');
      if (!msg) return;

      var contentEl = msg.querySelector('.message-content');
      if (!contentEl) return;

      fileNames.forEach(function(filename) {
        var span = document.createElement('span');
        span.className = 'clickable-file-chip';
        span.textContent = filename;
        span.onclick = function() {
          root.__showToast('Открытие файла: ' + filename);
          if (root.Modals) {
            root.Modals.viewFile(filename);
          }
        };
        contentEl.innerHTML = contentEl.innerHTML.replace(filename, span.outerHTML);
      });
    },
    getFilesFromContext: function() {
      // Получение файлов из «Корзины контекста»
      var chips = document.querySelectorAll('.file-chip');
      var files = [];
      chips.forEach(function(chip) {
        var path = chip.dataset.file;
        files.push({ path: path, lang: 'text', content: '', isNew: false });
      });
      return files;
    },
    escapeHtml: function(text) {
      if (!text) return '';
      return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>');
    },
    unescapeHtml: function(text) {
      var div = document.createElement('div');
      div.innerHTML = text;
      return div.textContent || div.innerText || '';
    },
    attachEventListeners: function() {
      // Обработчики кнопок под сообщениями
      var self = this;
      document.addEventListener('click', function(e) {
        var btn = e.target.closest('.message-btn');
        if (!btn) return;

        var msgId = btn.dataset.msg;
        var action = btn.dataset.action;
        var msg = document.querySelector('[data-id="' + msgId + '"]');

        if (action === 'tech') {
          var content = msg ? self.unescapeHtml(msg.querySelector('.message-content').innerHTML) : '';
          self.sendToTechnician(content);
        } else if (action === 'memory') {
          self.addToMemory(msgId);
        } else if (action === 'retry') {
          self.retryMessage(msgId);
        } else if (action === 'continue') {
          root.AI.continueLastTruncated();
        }
      });
    },
    sendToTechnician: function(content) {
      // Переключение на Техника и вставка в поле
      var techBtn = document.querySelector('.chat-room-btn[data-room="technician"]');
      if (techBtn) {
        techBtn.click();
      }
      var input = document.getElementById('user-input');
      if (input) {
        input.value = '=== ТЗ ДЛЯ ТЕХНИКА ===\n\n' + content;
      }
    },
    addToMemory: function(msgId) {
      var msg = document.querySelector('[data-id="' + msgId + '"]');
      if (!msg) return;

      var content = msg.querySelector('.message-content');
      var text = content ? content.textContent : '';
      var devlog = localStorage.getItem('neurosmith_devlog') || '';
      var entry = '\n## ' + new Date().toISOString() + '\n' + text;
      localStorage.setItem('neurosmith_devlog', devlog + entry);
      root.__showToast('Записано в память (DEVLOG.md)');
    },
    retryMessage: function(msgId) {
      var stream = document.querySelector('.message-stream');
      var msg = stream.querySelector('[data-id="' + msgId + '"]');
      if (!msg) return;

      var prevUser = msg.previousElementSibling;
      if (prevUser && prevUser.dataset.role === 'user') {
        var text = this.unescapeHtml(prevUser.querySelector('.message-content').innerHTML);
        this.clearMessages();
        this.appendMessage('user', text);
        this.sendMessage();
      }
    }
  };

  // Регистрация обработчиков
  root.ChatUI = ChatUI;
})(window);