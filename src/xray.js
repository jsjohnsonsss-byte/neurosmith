// === src/xray.js ===
// X-Ray превью с Canvas (отображение простой игры)

(function(root) {
  'use strict';

  var XRayManager = {
    canvas: null,
    ctx: null,
    gameActive: false,
    init: function() {
      var self = this;

      // Инициализация Canvas
      var xrayModal = document.getElementById('xray-modal');
      if (xrayModal) {
        xrayModal.querySelector('.game-preview-area').innerHTML = '<canvas id="xray-canvas" width="300" height="200"></canvas>';
        self.canvas = document.getElementById('xray-canvas');
        if (self.canvas) {
          self.ctx = self.canvas.getContext('2d');
        }
      }

      // Открытие X-Ray
      document.querySelector('.xray-btn').onclick = function() {
        self.show();
      };

      // Очистка консоли
      xrayModal.querySelector('.console-output pre').innerHTML = '> X-Ray режим активирован<br>> Canvas инициализирован';
    },
    show: function() {
      var modal = document.getElementById('xray-modal');
      if (modal) {
        modal.removeAttribute('hidden');
        this.__startGameLoop();
      }
    },
    __startGameLoop: function() {
      if (!this.ctx || this.gameActive) return;
      this.gameActive = true;

      var x = 0;
      var y = 50;
      var vx = 2;
      var vy = 1;

      var loop = function() {
        if (!this.gameActive) return;

        var ctx = this.ctx;
        var w = this.canvas.width;
        var h = this.canvas.height;

        // Очистка
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, h);

        // Игрок
        ctx.fillStyle = '#6366F1';
        ctx.fillRect(x, y, 20, 20);

        // Платформа
        ctx.fillStyle = '#10B981';
        ctx.fillRect(0, h - 20, w, 20);

        // Физика
        x += vx;
        y += vy;

        if (x <= 0 || x + 20 >= w) vx = -vx;
        if (y <= 0) vy = -vy;
        if (y + 20 >= h - 20) vy = -1;

        // Текст
        ctx.fillStyle = '#E6E8F0';
        ctx.font = '12px monospace';
        ctx.fillText('X-Ray Game Loop: FPS ~60', 10, 15);
        ctx.fillText('x: ' + x + ', y: ' + y, 10, 30);

        if (this.gameActive) {
          requestAnimationFrame(loop.bind(this));
        }
      }.bind(this);

      requestAnimationFrame(loop);
    },
    stop: function() {
      this.gameActive = false;
    },
    log: function(msg) {
      var consoleEl = document.querySelector('.console-output pre');
      if (consoleEl) {
        consoleEl.innerHTML += '> ' + msg + '<br>';
        consoleEl.scrollTop = consoleEl.scrollHeight;
      }
    }
  };

  root.XRayManager = XRayManager;
})(window);