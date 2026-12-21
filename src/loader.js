// === src/loader.js ===
(function() {
  // === Watchdog для старта (защита от зависаний) ===
  var bootTimeout = setTimeout(function() {
    if (!window.__bootFinished) {
      window.__showFatalError('Boot watchdog timeout', 'Приложение не инициализировалось за 5 секунд. Проверьте подключение модулей.');
    }
  }, 5000);

  // === Система модулей (без Top-Level await) ===
  var modules = {};
  var modulePromises = {};
  var moduleQueue = [];

  function registerModule(id, factory) {
    if (modules[id]) return modules[id];
    if (modulePromises[id]) return modulePromises[id];

    var promise = new Promise(function(resolve, reject) {
      try {
        var exports = factory();
        modules[id] = exports;
        resolve(exports);
        modulePromises[id] = exports;
      } catch (err) {
        reject(err);
      }
    });
    modulePromises[id] = promise;
    return promise;
  }

  function requireModule(id) {
    return modules[id];
  }

  // === Загрузчик модулей через тег script ===
  var scripts = document.querySelectorAll('script[type="module"]');
  var pendingScripts = scripts.length;

  function onScriptLoaded() {
    pendingScripts--;
    if (pendingScripts === 0) {
      initApp();
    }
  }

  scripts.forEach(function(script) {
    script.addEventListener('load', onScriptLoaded);
    script.addEventListener('error', function() {
      window.__showFatalError('Module load error', 'Не удалось загрузить модуль: ' + script.src);
    });
  });

  // === Инициализация приложения ===
  function initApp() {
    if (window.__bootFinished) return;
    window.__bootFinished = true;
    clearTimeout(bootTimeout);

    // === Обработка DOMContentLoaded ===
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', setupApp);
    } else {
      setupApp();
    }
  }

  function setupApp() {
    // === Настройка кнопок ===
    document.querySelector('.menu-btn').onclick = toggleDrawer;
    document.querySelectorAll('.chat-room-btn').forEach(function(btn) {
      btn.onclick = function() {
        document.querySelectorAll('.chat-room-btn').forEach(function(b) {
          b.classList.remove('active');
        });
        btn.classList.add('active');
        updateEvidencePanel(btn.dataset.room);
      };
    });
    document.querySelector('.clear-chat-btn').onclick = clearChat;
    document.querySelector('.new-chat-btn').onclick = newChat;

    // === Улики для доктора ===
    document.getElementById('doctor-full-log-btn').onclick = function() {
      fetchLogsGitHub().then(function(data) {
        showConsoleLog(data);
      }).catch(function(err) {
        window.__showFatalError('Ошибка логов', String(err));
      });
    };
    document.getElementById('doctor-apk-error-btn').onclick = function() {
      showApkErrorModal();
    };

    // === Мастер-путеводитель ===
    document.querySelector('.guide-btn').onclick = openGuide;
    document.querySelectorAll('.modal-close').forEach(function(btn) {
      btn.onclick = function() {
        this.closest('.modal-overlay').setAttribute('hidden', '');
      };
    });
    document.querySelectorAll('.modal-btn-primary').forEach(function(btn) {
      btn.onclick = function() {
        this.closest('.modal-overlay').setAttribute('hidden', '');
      };
    });

    // === Файлы, чеки и память ===
    document.querySelector('.add-files-btn').onclick = selectFiles;
    document.querySelector('.cost-btn').onclick = showReceipts;
    document.querySelector('.memory-btn').onclick = openMemory;
    document.querySelector('.codex-btn').onclick = openCodex;
    document.querySelector('.receipts-btn').onclick = showReceipts;
    document.querySelector('.minds-btn').onclick = openMinds;
    document.querySelector('.xray-btn').onclick = openXRay;

    // === Отправка сообщения ===
    var sendBtn = document.getElementById('send-btn');
    var input = document.getElementById('user-input');
    sendBtn.onclick = sendMessage;
    input.addEventListener('keydown', function(e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });

    // === Навигация ===
    document.querySelectorAll('.nav-item').forEach(function(item) {
      item.onclick = function() {
        document.querySelectorAll('.nav-item').forEach(function(nav) {
          nav.classList.remove('active');
        });
        this.classList.add('active');
        showContent(this.dataset.view);
      };
    });

    // === Таймер и SSE ===
    var timerElem = document.querySelector('.live-timer');
    var sseInd = document.querySelector('.sse-indicator');
    var startTime = Date.now();
    setInterval(function() {
      var ms = Date.now() - startTime;
      var sec = Math.floor(ms / 1000);
      var mins = Math.floor(sec / 60);
      var hrs = Math.floor(mins / 60);
      timerElem.textContent = pad(hrs) + ':' + pad(mins % 60) + ':' + pad(sec % 60);
    }, 1000);

    // === Эмуляция SSE ===
    if (window.Cordova || window.Capacitor) {
      sseInd.textContent = '📡 SSE: ⚪';
      sseInd.style.color = '#F59E0B';
    } else {
      sseInd.textContent = '📡 SSE: 🔴 (нет WebView)';
    }

    // === Авто-дописывание ===
    document.querySelector('.auto-complete-btn').onclick = autoComplete;

    // === Адаптация под Capacitor ===
    if (window.Capacitor) {
      var Platform = requireModule('Platform');
      if (Platform && Platform.isAndroid) {
        document.querySelector('.platform-badge').textContent = 'Capacitor v6 • Android';
      }
    }

    window.__showToast('NeuroSmith Studio загружен');
  }

  // === Вспомогательные функции ===
  function toggleDrawer() {
    document.getElementById('main-drawer').classList.toggle('open');
  }

  function updateEvidencePanel(room) {
    var panel = document.getElementById('doctor-evidence');
    if (room === 'doctor') {
      panel.removeAttribute('hidden');
    } else {
      panel.setAttribute('hidden', '');
    }
  }

  function clearChat() {
    var stream = document.querySelector('.message-stream');
    var welcome = stream.querySelector('.welcome-card');
    if (welcome) {
      while (stream.firstChild !== welcome) {
        stream.removeChild(stream.firstChild);
      }
    } else {
      stream.innerHTML = '';
    }
    window.__showToast('Чат очищен');
  }

  function newChat() {
    clearChat();
    window.__showToast('Новый чат открыт');
  }

  function fetchLogsGitHub() {
    // Эмуляция получения логов GitHub
    return Promise.resolve('> 2025-12-21 13:20:00 INFO: Build started\n> 2025-12-21 13:20:02 INFO: npm install ok\n> 2025-12-21 13:20:05 INFO: Android sync complete');
  }

  function showConsoleLog(log) {
    var pre = document.querySelector('.console-output pre');
    if (pre) {
      pre.innerHTML = log.replace(/\n/g, '<br>');
    }
    openXRay();
  }

  function showApkErrorModal() {
    // Эмуляция ошибки APK
    var title = 'APK ошибка';
    var details = '> java.lang.RuntimeException: WebView initialization failed\n> at com.neurosmith.studio.WebViewBridge.create(WebViewBridge.java:45)';
    window.__showFatalError(title, details);
  }

  function openGuide() {
    document.getElementById('guide-modal').removeAttribute('hidden');
  }

  function selectFiles() {
    window.__showToast('Выбор файлов: откройте модуль "Файлы"');
  }

  function showReceipts() {
    document.getElementById('receipts-modal').removeAttribute('hidden');
  }

  function openMemory() {
    document.getElementById('memory-modal').removeAttribute('hidden');
  }

  function openCodex() {
    document.getElementById('codex-modal').removeAttribute('hidden');
  }

  function openMinds() {
    window.__showToast('Модуль "Умы и Ключи" — доступен в профильной версии');
  }

  function openXRay() {
    document.getElementById('xray-modal').removeAttribute('hidden');
  }

  function sendMessage() {
    var input = document.getElementById('user-input');
    var text = input.value.trim();
    if (!text) {
      window.__showToast('Введите сообщение');
      return;
    }
    input.value = '';
    // Эмуляция отправки
    appendMessage('user', text);
    window.__showToast('Сообщение отправлено');
  }

  function appendMessage(role, text) {
    var stream = document.querySelector('.message-stream');
    var msg = document.createElement('div');
    msg.className = 'message ' + role;
    msg.style.cssText = 'background-color: var(--surface-alt); padding: 12px; border-radius: 8px; margin: 8px 0; border: 1px solid var(--border);';
    msg.textContent = text;
    stream.appendChild(msg);
    stream.scrollTop = stream.scrollHeight;
  }

  function showContent(view) {
    window.__showToast('Переключение на: ' + view);
    // Здесь можно добавить реальную логику переключения вкладок
  }

  function autoComplete() {
    window.__showToast('Дописывание: не реализовано в этой версии');
  }

  function pad(n) {
    return n < 10 ? '0' + n : n;
  }

  // === Регистрация вспомогательных модулей ===
  registerModule('Platform', function() {
    return {
      isAndroid: typeof Capacitor !== 'undefined' && Capacitor.getPlatform() === 'android'
    };
  });

  registerModule('Storage', function() {
    return {
      save: function(key, data) {
        console.log('Save:', key, data);
      },
      load: function(key) {
        console.log('Load:', key);
        return null;
      }
    };
  });

  // === Старт загрузки (свёртка не срабатывает, только на реальной сборке) ===
  var cap = window.Capacitor;
  if (cap) {
    cap.Plugins.Storage.get({ key: 'neurosmith_last_session' }).then(function(data) {
      console.log('Last session:', data);
    });
  }
})();