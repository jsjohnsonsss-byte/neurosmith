// === src/net.js ===
// Гибридный сетевой адаптер, потоковый стриминг (SSE), фоновая живучесть Android и тройной нативный экспорт.

(function(root) {
  'use strict';

  var NET = {
    wakeLock: null,
    requestGen: 0,
    silenceTimer: null,
    isSSE: false,
    currentAbortController: null,
    init: function() {
      var self = this;

      // Поддержка WakeLock
      if ('wakeLock' in navigator) {
        navigator.wakeLock.request('screen').then(function(lock) {
          self.wakeLock = lock;
          console.log('WakeLock: acquired');
          lock.onrelease = function() {
            console.log('WakeLock: released');
          };
        }).catch(function(err) {
          console.warn('WakeLock: ' + err.name + ' — ' + err.message);
        });
      }

      // Обработка visibilitychange (фон/форт)
      document.addEventListener('visibilitychange', function() {
        if (document.visibilityState === 'visible') {
          self.__onAppVisible();
        } else {
          self.__onAppHidden();
        }
      });

      // Регистрация обработчика аппаратной кнопки "Назад"
      if (root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins.App) {
        root.Capacitor.Plugins.App.addListener('backButton', function() {
          if (self.__handleBackPress()) {
            return; // Обработано
          }
          root.Capacitor.Plugins.App.removeAllListeners(); // Повторная попытка — выйти
        });
      }
    },
    streamChatCompletion: function(url, options, callbacks) {
      var self = this;
      var generation = ++this.requestGen;
      var abortController = new AbortController();
      this.currentAbortController = abortController;

      var isNative = root.Capacitor && root.Capacitor.isNativePlatform();
      var preferNative = options.nativeHttp || false;

      // Проверка CORS и выключатель nativeHttp
      var useFetch = (!isNative || !preferNative) && this.__canFetch(url);

      if (useFetch) {
        this.__fetchStream(url, options, callbacks, generation, abortController);
      } else {
        this.__nativeStream(url, options, callbacks, generation, abortController);
      }

      return {
        abort: function() {
          abortController.abort();
        }
      };
    },
    __fetchStream: function(url, options, callbacks, generation, abortController) {
      var self = this;
      var headers = {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + (options.apiKey || '')
      };
      var body = JSON.stringify({
        messages: options.messages,
        model: options.model,
        stream: true
      });

      var request = new Request(url, {
        method: 'POST',
        headers: headers,
        body: body,
        signal: abortController.signal
      });

      fetch(request)
        .then(function(response) {
          if (!response.ok) {
            throw new Error('HTTP ' + response.status);
          }

          if (!response.body) {
            throw new Error('ReadableStream не поддерживается');
          }

          self.isSSE = true;
          self.silenceTimer = self.__startSilenceTimer();

          var reader = response.body.getReader();
          var decoder = new TextDecoder();
          var buffer = '';
          var fullResponse = '';

          var read = function() {
            reader.read().then(function(result) {
              if (result.done) {
                self.isSSE = false;
                if (self.silenceTimer) {
                  clearTimeout(self.silenceTimer);
                  self.silenceTimer = null;
                }
                callbacks.onComplete(fullResponse);
                return;
              }

              var chunk = decoder.decode(result.value, { stream: true });
              buffer += chunk;
              var lines = buffer.split('\n');
              buffer = lines.pop();

              lines.forEach(function(line) {
                if (!line) return;
                line = line.trim();
                if (line === 'data: [DONE]') return;

                if (line.startsWith('data: ')) {
                  var data = line.slice(6);
                  try {
                    var json = JSON.parse(data);
                    var content = json.choices[0]?.delta?.content || '';
                    fullResponse += content;
                    callbacks.onData(content);
                  } catch (e) {
                    // Игнорируем некорректные фрагменты
                  }
                }
              });
            }).catch(function(e) {
              if (e.name !== 'AbortError') {
                callbacks.onError(e.message);
              }
            });
          };

          read();
        })
        .catch(function(e) {
          if (e.name !== 'AbortError') {
            callbacks.onError(e.message);
          }
        });
    },
    __nativeStream: function(url, options, callbacks, generation, abortController) {
      // Фоллбэк через Capacitor.Http (без реального стриминга — с полным ответом)
      var self = this;
      var cap = root.Capacitor;
      if (!cap || !cap.Plugins || !cap.Plugins.Http) {
        callbacks.onError('CapacitorHttp недоступен');
        return;
      }

      cap.Plugins.Http.request({
        url: url,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        data: {
          messages: options.messages,
          model: options.model
        }
      }).then(function(res) {
        var text = res.data || '';
        callbacks.onData(text);
        callbacks.onComplete(text);
      }).catch(function(err) {
        callbacks.onError(err.message);
      });
    },
    __startSilenceTimer: function() {
      return setTimeout(function() {
        console.warn('SSE замолчал более 25 секунд — сброс.');
        if (this.currentAbortController) {
          this.currentAbortController.abort();
        }
      }.bind(this), 25000);
    },
    __onAppVisible: function() {
      // При возврате из фона — сброс таймера молчания
      if (this.isSSE && this.silenceTimer) {
        clearTimeout(this.silenceTimer);
        this.silenceTimer = this.__startSilenceTimer();
      }
    },
    __onAppHidden: function() {
      if (this.silenceTimer) {
        clearTimeout(this.silenceTimer);
        this.silenceTimer = null;
      }
    },
    __handleBackPress: function() {
      // Эмуляция обработки — в реальном приложении нужно уточнение
      if (confirm('Вы уверены, что хотите выйти?')) {
        return false;
      }
      return true;
    },
    __canFetch: function(url) {
      // Проверка поддержки fetch и ReadableStream
      if (typeof fetch !== 'function' || !('ReadableStream' in window)) {
        return false;
      }
      // Проверка CORS через заглушку — в реальном приложении нужен HEAD-запрос
      return true;
    },
    universalFetch: function(url, options) {
      var self = this;
      var timeout = options.timeout || 180000;
      var retries = options.retries || 3;

      var doFetch = function(attempt) {
        return new Promise(function(resolve, reject) {
          var controller = new AbortController();
          var timeoutId = setTimeout(function() {
            controller.abort();
            reject(new Error('Request timeout'));
          }, timeout);

          fetch(url, {
            method: options.method || 'GET',
            headers: options.headers || {},
            body: options.body || null,
            signal: controller.signal
          }).then(function(res) {
            clearTimeout(timeoutId);
            if (res.ok) {
              resolve(res);
            } else if (res.status >= 429 || res.status >= 500) {
              if (attempt < retries) {
                setTimeout(function() {
                  doFetch(attempt + 1).then(resolve).catch(reject);
                }, 1000 * (attempt + 1));
              } else {
                reject(new Error('Max retries exceeded'));
              }
            } else {
              reject(new Error('HTTP ' + res.status));
            }
          }).catch(reject);
        });
      };

      return doFetch(1).then(function(res) {
        return res.arraybuffer().then(function(data) {
          return new Uint8Array(data);
        });
      });
    },
    exportFileReliably: function(filename, content, mimeType) {
      var self = this;
      var blob = new Blob([content], { type: mimeType });
      var file = new File([blob], filename, { type: mimeType });

      // 1) Нативный Capacitor.Filesystem
      if (root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins.Filesystem) {
        root.Capacitor.Plugins.Filesystem.writeFile({
          path: filename,
          data: content,
          directory: 'Documents',
          directoryId: 'NeuroSmith'
        }).then(function(res) {
          root.__showToast('Файл сохранён: ' + res.uri);
          return;
        }).catch(function(err) {
          console.warn('Filesystem write error:', err);
        });
      }

      // 2) navigator.share
      if (navigator.share) {
        navigator.share({
          title: filename,
          text: filename,
          files: [file]
        }).catch(function(err) {
          console.warn('Share error:', err);
        });
      }

      // 3) Фоллбэк — download
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
    redactSecrets: function(text) {
      // Маскировка токенов и ключей
      return text
        .replace(/Bearer [a-zA-Z0-9_-]+/g, 'Bearer ***')
        .replace(/api_key=["'][^"']+["']/g, 'api_key="***"')
        .replace(/github_token=["'][^"']+["']/g, 'github_token="***"');
    },
    copyToClipboard: function(text) {
      var self = this;
      var doc = document;

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(function(err) {
          console.warn('clipboard writeText error:', err);
          self.__fallbackCopy(text);
        });
      } else {
        self.__fallbackCopy(text);
      }
    },
    __fallbackCopy: function(text) {
      var doc = document;
      var textarea = doc.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      doc.body.appendChild(textarea);
      textarea.select();
      try {
        doc.execCommand('copy');
      } catch (err) {
        console.warn('execCommand copy error:', err);
      }
      doc.body.removeChild(textarea);
    },
    registerBackHandler: function(handler) {
      if (root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins.App) {
        root.Capacitor.Plugins.App.addListener('backButton', handler);
      } else {
        document.addEventListener('backbutton', handler);
      }
    }
  };

  root.NET = NET;
})(window);