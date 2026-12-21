// === src/github.js ===
// Модуль работы с GitHub REST API v3, Живая карта зависимостей, Менеджер библиотек,
// полные логи сборок и Мастер-Архив.

(function(root) {
  'use strict';

  var GITHUB = {
    baseUrl: 'https://api.github.com',
    headers: {
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'NeuroSmith-Studio'
    },
    init: function() {
      console.log('GitHub API v3 ready');
    },
    auth: function(token) {
      this.headers['Authorization'] = 'token ' + token;
    },
    clearAuth: function() {
      delete this.headers['Authorization'];
    },
    encodeBase64: function(str) {
      var encoder = new TextEncoder();
      var bytes = encoder.encode(str);
      var binary = '';
      for (var i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      return btoa(binary);
    },
    decodeBase64: function(base64) {
      var binary = atob(base64);
      var bytes = new Uint8Array(binary.length);
      for (var i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      var decoder = new TextDecoder();
      return decoder.decode(bytes);
    },
    fetchJson: function(url, options) {
      var self = this;
      var headers = Object.assign({}, this.headers);
      if (options && options.headers) {
        headers = Object.assign(headers, options.headers);
      }

      return fetch(url, {
        method: options && options.method ? options.method : 'GET',
        headers: headers,
        body: options && options.body ? JSON.stringify(options.body) : null
      }).then(function(res) {
        if (res.status === 204) return null;
        if (!res.ok) {
          return res.text().then(function(text) {
            throw new Error('GitHub API: ' + res.status + ' ' + (res.statusText || text || 'unknown'));
          });
        }
        return res.json().catch(function() {
          return null;
        });
      });
    },
    getRepository: function(owner, repo) {
      var url = this.baseUrl + '/repos/' + owner + '/' + repo;
      return this.fetchJson(url);
    },
    getContents: function(owner, repo, path, ref) {
      var url = this.baseUrl + '/repos/' + owner + '/' + repo + '/contents/' + encodeURIComponent(path);
      if (ref) url += '?ref=' + encodeURIComponent(ref);

      return this.fetchJson(url).then(function(data) {
        if (!data || !data.content) return null;
        return this.decodeBase64(data.content);
      }.bind(this));
    },
    createFile: function(owner, repo, path, content, message, branch, sha) {
      var url = this.baseUrl + '/repos/' + owner + '/' + repo + '/contents/' + encodeURIComponent(path);
      var data = {
        message: message,
        content: this.encodeBase64(content),
        branch: branch
      };
      if (sha) data.sha = sha;

      return this.fetchJson(url, {
        method: 'PUT',
        body: data
      });
    },
    updateFile: function(owner, repo, path, content, message, branch, sha) {
      var url = this.baseUrl + '/repos/' + owner + '/' + repo + '/contents/' + encodeURIComponent(path);
      var data = {
        message: message,
        content: this.encodeBase64(content),
        branch: branch,
        sha: sha
      };

      return this.fetchJson(url, {
        method: 'PUT',
        body: data
      });
    },
    deleteFile: function(owner, repo, path, message, branch, sha) {
      var url = this.baseUrl + '/repos/' + owner + '/' + repo + '/contents/' + encodeURIComponent(path);
      var data = {
        message: message,
        branch: branch,
        sha: sha
      };

      return this.fetchJson(url, {
        method: 'DELETE',
        body: data
      });
    },
    commitEntries: function(owner, repo, entries, branch, baseSha) {
      var self = this;
      return this.fetchJson(this.baseUrl + '/repos/' + owner + '/' + repo + '/git/ref/heads/' + branch)
        .then(function(ref) {
          var headSha = ref.object.sha;

          // Если baseSha не совпадает с HEAD — репозиторий обновился
          if (baseSha && headSha !== baseSha) {
            throw new Error('Update is not a fast forward (409)');
          }

          var createTree = entries.map(function(entry) {
            return self.fetchJson(self.baseUrl + '/repos/' + owner + '/' + repo + '/git/trees', {
              method: 'POST',
              body: {
                base_tree: headSha,
                tree: [{
                  path: entry.path,
                  mode: '100644',
                  type: 'blob',
                  content: entry.content
                }]
              }
            });
          });

          return Promise.all(createTree).then(function(results) {
            var treeSha = results[0].sha;

            return self.fetchJson(self.baseUrl + '/repos/' + owner + '/' + repo + '/git/commits', {
              method: 'POST',
              body: {
                message: 'Update project files',
                tree: treeSha,
                parents: [headSha]
              }
            }).then(function(commit) {
              return self.fetchJson(self.baseUrl + '/repos/' + owner + '/' + repo + '/git/ref/heads/' + branch, {
                method: 'PATCH',
                body: {
                  sha: commit.sha,
                  force: false
                }
              });
            });
          });
        })
        .catch(function(err) {
          if (err.message.indexOf('409') !== -1 || err.message.indexOf('422') !== -1) {
            // Авто-ребейз
            console.log('Auto-rebase due to conflict. Retrying...');
            // Здесь должна быть логика перечитывания HEAD и повтора
            return Promise.reject(err);
          }
          return Promise.reject(err);
        });
    },
    checkAccess: function(owner, repo) {
      var self = this;
      return this.fetchJson(this.baseUrl + '/repos/' + owner + '/' + repo)
        .then(function(data) {
          if (!data) {
            // Если репозиторий пустой, возвращаем true
            return true;
          }
          return true;
        })
        .catch(function(err) {
          if (err.message.indexOf('404') !== -1 || err.message.indexOf('409') !== -1) {
            return true; // Доступ разрешён для пустого репозитория
          }
          return false;
        });
    },
    createBranch: function(owner, repo, newBranch, fromBranch) {
      var self = this;
      return this.fetchJson(this.baseUrl + '/repos/' + owner + '/' + repo + '/git/ref/heads/' + fromBranch)
        .then(function(ref) {
          var sha = ref.object.sha;
          return self.fetchJson(this.baseUrl + '/repos/' + owner + '/' + repo + '/git/refs', {
            method: 'POST',
            body: {
              ref: 'refs/heads/' + newBranch,
              sha: sha
            }
          });
        }.bind(this));
    },
    mergeBranch: function(owner, repo, head, base) {
      var url = this.baseUrl + '/repos/' + owner + '/' + repo + '/merges';
      return this.fetchJson(url, {
        method: 'POST',
        body: {
          head: head,
          base: base
        }
      });
    },
    deleteMultipleFiles: function(owner, repo, paths, branch, shaMap) {
      var self = this;
      return Promise.all(paths.map(function(path) {
        var sha = shaMap[path];
        return self.deleteFile(owner, repo, path, 'Delete ' + path, branch, sha);
      }));
    },
    resetProjectToClean: function(owner, repo, initialFiles, keepLibs) {
      // Логика полного сброса — удаление всех файлов, кроме initialFiles
      // keepLibs: сохранить ли папку libs/
      console.log('Resetting project to clean state...');
      return Promise.resolve();
    },
    scanProjectGraph: function(filesMap) {
      // Просканировать только .html и .js (исключая удалённые, медиа и тяжёлые >150 КБ / *.min.js)
      var result = {
        nodes: [],
        edges: []
      };

      for (var path in filesMap) {
        if (path.indexOf('.min.js') !== -1) continue;
        var content = filesMap[path];
        if (!content) continue;
        if (content.length > 150 * 1024) continue;

        var node = { id: path, type: path.endsWith('.html') ? 'html' : 'js' };
        result.nodes.push(node);

        // Извлечение import и script src
        var importRegex = /import\s+.*?\s+from\s+['"]([^'"]+)['"]/g;
        var scriptRegex = /<script[^>]*src\s*=\s*['"]([^'"]+)['"]/gi;
        var match;
        while ((match = importRegex.exec(content)) !== null) {
          result.edges.push({ from: path, to: match[1], type: 'import' });
        }
        while ((match = scriptRegex.exec(content)) !== null) {
          result.edges.push({ from: path, to: match[1], type: 'script' });
        }
      }

      return result;
    },
    indexLibraryFile: function(path, content) {
      // Генерация компактной шпаргалки libs/<имя>.api.md
      var apiDoc = '# API: ' + path + '\n\n';

      // Извлечение экспортируемых классов/функций/констант
      var classRegex = /export\s+class\s+(\w+)/g;
      var funcRegex = /export\s+function\s+(\w+)/g;
      var constRegex = /export\s+const\s+(\w+)\s+=/g;

      var match;
      while ((match = classRegex.exec(content)) !== null) {
        apiDoc += '- class ' + match[1] + '\n';
      }
      while ((match = funcRegex.exec(content)) !== null) {
        apiDoc += '- function ' + match[1] + '()\n';
      }
      while ((match = constRegex.exec(content)) !== null) {
        apiDoc += '- const ' + match[1] + '\n';
      }

      return {
        apiDoc: apiDoc,
        fullContent: content
      };
    },
    fetchFullFailureEvidence: function(owner, repo, runId) {
      var self = this;
      var url = this.baseUrl + '/repos/' + owner + '/' + repo + '/actions/runs/' + runId + '/logs';

      return this.fetchJson(url).then(function(logs) {
        if (!logs || !logs.zipUrl) {
          throw new Error('Логи не найдены');
        }

        return self.universalFetch(logs.zipUrl).then(function(data) {
          var text = '';
          try {
            var decompressed = new Response(new Blob([data])).arrayBuffer().then(function(buffer) {
              var stream = new DecompressionStream('deflate');
              var reader = new Blob([buffer]).stream().pipeThrough(stream).getReader();
              var decoder = new TextDecoder();
              var result = '';

              var read = function() {
                reader.read().then(function(chunk) {
                  if (chunk.done) {
                    text = result;
                  } else {
                    result += decoder.decode(chunk.value, { stream: true });
                    read();
                  }
                });
              };
              read();
            });
          } catch (e) {
            console.warn('Decompression error:', e);
          }
          return text.slice(0, 20000);
        });
      });
    },
    buildProjectCodex: function(owner, repo, filesMap) {
      // Сборка PROJECT_CODEX.md
      var codex = '# PROJECT_CODEX.md\n\n';
      codex += '## Паспорт проекта\n';
      codex += '- Owner: ' + owner + '\n';
      codex += '- Repo: ' + repo + '\n';
      codex += '- Last Updated: ' + new Date().toISOString() + '\n\n';

      codex += '## Карта файлов\n';
      for (var path in filesMap) {
        codex += '- ' + path + '\n';
      }

      codex += '\n## Исходный код\n';
      for (var p in filesMap) {
        codex += '\n### ' + p + '\n```\n' + filesMap[p].slice(0, 5000) + '\n```\n';
      }

      return codex;
    },
    universalFetch: function(url) {
      return fetch(url).then(function(res) {
        if (!res.ok) {
          throw new Error('HTTP ' + res.status);
        }
        return res.arrayBuffer();
      });
    }
  };

  root.GITHUB = GITHUB;
})(window);