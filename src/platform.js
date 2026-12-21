// === src/platform.js ===
// Платформо-специфичная логика Capacitor

(function(root) {
  'use strict';

  var PlatformManager = {
    platform: 'web',
    version: 'N/A',
    isNative: false,
    isAndroid: false,
    isIOS: false,
    init: function() {
      var cap = root.Capacitor;
      if (cap) {
        this.platform = cap.getPlatform ? cap.getPlatform() : 'web';
        this.version = cap.version ? cap.version() : 'N/A';
        this.isNative = cap.isNativePlatform ? cap.isNativePlatform() : false;
        this.isAndroid = this.platform === 'android';
        this.isIOS = this.platform === 'ios';
      }

      console.log('Platform: ' + this.platform + ', version: ' + this.version + ', native: ' + this.isNative);
      console.log('Device: Android=' + this.isAndroid + ', iOS=' + this.isIOS);

      // Настройка UI на основе платформы
      if (this.isAndroid) {
        // Android-специфичные настройки
      } else if (this.isIOS) {
        // iOS-специфичные настройки
      }
    },
    getCapabilities: function() {
      return {
        platform: this.platform,
        version: this.version,
        isNative: this.isNative,
        isAndroid: this.isAndroid,
        isIOS: this.isIOS
      };
    },
    showInfo: function() {
      var caps = this.getCapabilities();
      var msg = 'Platform: ' + caps.platform + '\nVersion: ' + caps.version + '\nNative: ' + caps.isNative + '\nAndroid: ' + caps.isAndroid + '\niOS: ' + caps.isIOS;
      alert(msg);
    }
  };

  root.PlatformManager = PlatformManager;
})(window);