// === src/parser.js ===
// Глобальный мульти-парсер ответов, Pre-commit валидатор синтаксиса, Secret Guard,
// проверка связей, порядок библиотек и дифф ±.

(function(root) {
  'use strict';

  var Parser = {
    // === Глобальный поиск всех файлов в ответе ===
    extractAllFiles: function(text) {
      var files = [];
      var lines = text.split('\n');
      var i = 0;

      while (i < lines.length) {
        var line = lines[i];

        // 4 кавычки: ````lang:path
        if (line.startsWith('````')) {
          var info = line.substring(4).trim();
          var match = info.match(/(\w+)?\s*:\s*(.+)/);
          var lang = match ? match[1] || 'text' : 'text';
          var path = match ? match[2].trim() : 'unnamed.txt';

          var contentLines = [];
          i++;
          while (i < lines.length && !lines[i].startsWith('````')) {
            contentLines.push(lines[i]);
            i++;
          }
          files.push({ path: path, lang: lang, content: contentLines.join('\n'), isTruncated: false });
          i++;
          continue;
        }

        // 3 кавычки: ```lang:path или с комментарием // file: path / <!-- file: path -->
        if (line.startsWith('```')) {
          var info = line.substring(3).trim();
          var lang = info.split(':')[0].trim() || 'text';
          var pathPart = info.split(':')[1] || '';

          if (pathPart.trim() === '' && i + 1 < lines.length) {
            // Попытка найти путь в следующей строке как комментарий
            var nextLine = lines[i + 1].trim();
            if (nextLine.startsWith('// file: ')) {
              pathPart = nextLine.substring(9).trim();
            } else if (nextLine.startsWith('<!-- file: ')) {
              pathPart = nextLine.substring(11).replace('-->', '').trim();
            }
          }

          var path = pathPart.trim();
          if (!path) path = 'unnamed.txt';

          var contentLines = [];
          i++;
          while (i < lines.length && !lines[i].startsWith('```')) {
            contentLines.push(lines[i]);
            i++;
          }
          files.push({ path: path, lang: lang, content: contentLines.join('\n'), isTruncated: false });
          i++;
          continue;
        }

        // XML-теги <file path="...">
        var xmlMatch = line.match(/<file\s+path=["']([^"']+)["']\s*>/i);
        if (xmlMatch) {
          var path = xmlMatch[1];
          var contentLines = [];
          i++;
          while (i < lines.length && !lines[i].match(/<\/file\s*>/i)) {
            contentLines.push(lines[i]);
            i++;
          }
          files.push({ path: path, lang: 'xml', content: contentLines.join('\n'), isTruncated: false });
          i++;
          continue;
        }

        i++;
      }

      return files;
    },

    // === Извлечение структурированных блоков передачи ===
    extractSections: function(text) {
      var sections = {};
      var patterns = {
        'TZ': /=== ТЗ ДЛЯ ТЕХНИКА ===([\s\S]*?)(?====|$)/,
        'RECIPE': /=== РЕЦЕПТ ДЛЯ ТЕХНИКА ===([\s\S]*?)(?====|$)/,
        'SUMMARY': /([\s\S]*?)(?==== ТЗ ДЛЯ ТЕХНИКА ===|=== РЕЦЕПТ ДЛЯ ТЕХНИКА ===|$)/
      };

      if (patterns['TZ'].test(text)) {
        sections.tz = text.match(patterns['TZ'])[1].trim();
      }
      if (patterns['RECIPE'].test(text)) {
        sections.recipe = text.match(patterns['RECIPE'])[1].trim();
      }
      if (patterns['SUMMARY'].test(text)) {
        sections.summary = text.match(patterns['SUMMARY'])[1].trim();
      }

      return sections;
    },

    // === Парсинг Паспорта и исходников из PROJECT_CODEX.md ===
    parseCodex: function(codexContent) {
      var passport = {
        platform: '',
        stack: '',
        constraint: ''
      };
      var files = {};
      var lines = codexContent.split('\n');

      var parsingFiles = false;
      var currentPath = '';
      var currentContent = [];

      for (var i = 0; i < lines.length; i++) {
        var line = lines[i];

        if (line.startsWith('- Platform: ')) {
          passport.platform = line.substring(12).trim();
        } else if (line.startsWith('- Stack: ')) {
          passport.stack = line.substring(9).trim();
        } else if (line.startsWith('- Constraint: ')) {
          passport.constraint = line.substring(14).trim();
        } else if (line.startsWith('## Исходный код')) {
          parsingFiles = true;
        } else if (parsingFiles) {
          var fileHeader = line.match(/^### (.+)$/);
          if (fileHeader) {
            if (currentPath) {
              files[currentPath] = currentContent.join('\n');
            }
            currentPath = fileHeader[1];
            currentContent = [];
          } else if (line.startsWith('```')) {
            continue;
          } else if (line.startsWith('```') === false && line !== '' && currentPath) {
            currentContent.push(line);
          }
        }
      }

      if (currentPath) {
        files[currentPath] = currentContent.join('\n');
      }

      return { passport: passport, files: files };
    },

    // === Бесшовная склейка оборванных файлов ===
    mergeTruncatedFiles: function(newFiles, existingFiles) {
      var merged = [];
      var existingMap = {};

      existingFiles.forEach(function(f) {
        existingMap[f.path] = f;
      });

      newFiles.forEach(function(newFile) {
        var existing = existingMap[newFile.path];
        if (existing && existing.isTruncated) {
          var oldLines = existing.content.split('\n');
          var newLines = newFile.content.split('\n');
          var overlap = 0;

          for (var i = 0; i < oldLines.length && i < newLines.length; i++) {
            if (oldLines[oldLines.length - 1 - i] === newLines[i]) {
              overlap++;
            } else {
              break;
            }
          }

          var mergedContent = existing.content + '\n' + newLines.slice(overlap).join('\n');
          merged.push({ path: newFile.path, lang: newFile.lang, content: mergedContent, isTruncated: newFile.isTruncated });
        } else {
          merged.push(newFile);
        }
      });

      return merged;
    },

    // === Pre-commit валидатор синтаксиса ===
    validateFilesSyntax: function(files) {
      var errors = [];

      files.forEach(function(f) {
        var path = f.path;
        var content = f.content;

        if (path.endsWith('.json')) {
          try {
            JSON.parse(content);
          } catch (e) {
            errors.push({ file: path, line: 1, message: 'JSON parse error: ' + e.message });
          }
        } else if (path.endsWith('.js')) {
          try {
            // Безопасная замена import/export
            var safeCode = content.replace(/import\s+.*?from\s+["'][^"']+["']/g, '// import removed')
                                  .replace(/export\s+default\s+function/g, 'function')
                                  .replace(/export\s+function/g, 'function')
                                  .replace(/export\s+const/g, 'const')
                                  .replace(/export\s+let/g, 'let')
                                  .replace(/export\s+var/g, 'var')
                                  .replace(/export\s+class/g, 'class');
            new Function(safeCode);
          } catch (e) {
            var lineMatch = e.message.match(/line (\d+)/);
            var line = lineMatch ? parseInt(lineMatch[1]) : 1;
            errors.push({ file: path, line: line, message: 'JS syntax error: ' + e.message });
          }
        }
      });

      return errors;
    },

    // === Проверка связей и порядка библиотек ===
    validateImportsAndLinks: function(files, allRepoPaths) {
      var errors = [];
      var warnings = [];

      files.forEach(function(f) {
        var path = f.path;
        var content = f.content;
        var repoPaths = new Set(allRepoPaths);

        // Проверка import
        var importRegex = /import\s+.*?\s+from\s+['"]([^'"]+)['"]/g;
        var match;
        while ((match = importRegex.exec(content)) !== null) {
          var importedPath = match[1];
          if (!repoPaths.has(importedPath)) {
            errors.push({ file: path, message: 'Imported file not found: ' + importedPath });
          }
        }

        // Проверка <script src="...">
        var scriptRegex = /<script[^>]*src\s*=\s*["']([^"']+)["']/gi;
        while ((match = scriptRegex.exec(content)) !== null) {
          var srcPath = match[1];
          if (!repoPaths.has(srcPath)) {
            errors.push({ file: path, message: 'Script src not found: ' + srcPath });
          }
        }

        // Проверка порядка библиотек (libs/ должно быть выше)
        if (path === 'index.html') {
          var lines = content.split('\n');
          var libsLineIndex = -1;
          var appLineIndex = -1;

          for (var i = 0; i < lines.length; i++) {
            if (lines[i].indexOf('src="libs/') !== -1) {
              libsLineIndex = i;
            } else if (lines[i].indexOf('.js"') !== -1 && lines[i].indexOf('libs/') === -1) {
              if (appLineIndex === -1) appLineIndex = i;
            }
          }

          if (libsLineIndex !== -1 && appLineIndex !== -1 && libsLineIndex > appLineIndex) {
            warnings.push({ file: path, message: 'Библиотеки в index.html подключены ниже прикладных модулей' });
          }
        }
      });

      return { errors: errors, warnings: warnings };
    },

    // === Защита от утечки ключей ===
    scanForSecrets: function(files) {
      var patterns = [
        { regex: /sk-[a-zA-Z0-9]{20,}/g, type: 'OpenAI API key' },
        { regex: /ghp_[a-zA-Z0-9]{36}/g, type: 'GitHub PAT' },
        { regex: /github_pat_[a-zA-Z0-9_]{22,}/g, type: 'GitHub PAT' },
        { regex: /AIza[a-zA-Z0-9_-]{35}/g, type: 'Google API key' }
      ];

      var found = [];

      files.forEach(function(f) {
        var content = f.content;
        patterns.forEach(function(p) {
          var match;
          while ((match = p.regex.exec(content)) !== null) {
            found.push({
              file: f.path,
              type: p.type,
              match: match[0].substring(0, 8) + '***'
            });
          }
        });
      });

      return found;
    },

    // === Генератор компактного диффа ===
    computeLineDiff: function(oldText, newText) {
      var oldLines = oldText.split('\n');
      var newLines = newText.split('\n');
      var diff = [];

      var i = 0, j = 0;
      while (i < oldLines.length || j < newLines.length) {
        if (i < oldLines.length && j < newLines.length && oldLines[i] === newLines[j]) {
          diff.push({ type: 'same', line: oldLines[i] });
          i++; j++;
        } else if (j < newLines.length && (i >= oldLines.length || oldLines[i] !== newLines[j])) {
          diff.push({ type: 'add', line: newLines[j] });
          j++;
        } else if (i < oldLines.length) {
          diff.push({ type: 'remove', line: oldLines[i] });
          i++;
        }
      }

      return diff;
    },

    // === Контрольный чек-лист ТЗ ===
    verifyTaskChecklist: function(userPrompt, files) {
      var checklist = [];
      var prompt = userPrompt.toLowerCase();

      // Ищем упоминания в userPrompt
      var mentionedNames = [];
      var fileNames = files.map(function(f) { return f.path.toLowerCase(); });

      files.forEach(function(f) {
        var name = f.path.toLowerCase();
        if (prompt.indexOf(name) !== -1) {
          mentionedNames.push(f.path);
        }
      });

      if (mentionedNames.length > 0) {
        checklist.push({ type: 'info', text: 'Найдены упомянутые файлы: ' + mentionedNames.join(', ') });
      }

      // Проверка изменений
      var changedFiles = files.filter(function(f) { return !f.isNew; });
      if (changedFiles.length > 0) {
        checklist.push({ type: 'warning', text: 'Изменено файлов: ' + changedFiles.length });
      }

      return checklist;
    }
  };

  root.Parser = Parser;
})(window);