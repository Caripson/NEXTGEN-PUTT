import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/** Content address the static product. The bootstrap lives in both HTML
 * heads so it can also repair an entry document whose old module is gone.
 * No server code, identifier, persistent storage or service worker. */
function bootstrap(version: string, base: string) {
  return `<meta name="ng-build" content="${version}" />
    <script>
      (function () {
        var initial = new URL(location.href);
        var retry = /[?&]ngv=[a-f0-9]{16}$/.exec(initial.search);
        if (retry) {
          initial.search = initial.search.slice(0, retry.index);
          history.replaceState(history.state, "", initial);
          return;
        }
        var check = new AbortController();
        function protect() { check.abort(); }
        var timer = setTimeout(protect, 5000);
        var events = ["pointerdown", "keydown", "input", "wheel", "pagehide"];
        events.forEach(function (name) { addEventListener(name, protect, {capture:true, passive:true}); });
        var current = document.querySelector('meta[name="ng-build"]').content;
        var endpoint = ${JSON.stringify(base + 'version.json')} + "?v=" + Math.floor(Date.now()/60000);
        fetch(endpoint, {signal:check.signal,cache:"no-store",mode:"same-origin",redirect:"error",referrerPolicy:"no-referrer"})
          .then(function (response) { if (response.ok) return response.json(); })
          .then(function (release) {
            var next = release && release.version;
            if (typeof next !== "string" || !/^[a-f0-9]{16}$/.test(next) || next === current) return;
            if (check.signal.aborted || initial.href !== location.href || document.hidden) return;
            var root = document.getElementById("root");
            if (root && root.childElementCount && !root.querySelector(".home, .launch, .splash")) return;
            initial.search += (initial.search ? "&" : "?") + "ngv=" + next;
            location.replace(initial.href);
          }).catch(function () {}).finally(function () {
            clearTimeout(timer);
            events.forEach(function (name) { removeEventListener(name, protect, true); });
          });
      })();
    </script>`
}

export function buildVersion(): Plugin {
  let base = '/'
  return {
    name: 'ngputt-build-version',
    apply: 'build',
    configResolved(config) {
      base = config.base
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const hash = createHash('sha256')
        for (const name of Object.keys(bundle).sort()) {
          const item = bundle[name]
          hash.update(name).update(item.type === 'chunk' ? item.code : item.source)
        }
        for (const dir of ['public/holes', 'public/examples']) {
          for (const name of readdirSync(dir)
            .filter((p) => p.endsWith('.json'))
            .sort()) {
            hash.update(name).update(readFileSync(join(dir, name)))
          }
        }
        const version = hash.update(bootstrap('', base)).digest('hex').slice(0, 16)
        for (const name of ['index.html', 'play/index.html']) {
          const item = bundle[name]
          if (!item || item.type !== 'asset' || typeof item.source !== 'string')
            this.error('Missing static entry ' + name)
          item.source = item.source.replace(
            /<meta charset="UTF-8"\s*\/?>/i,
            (tag) => tag + '\n    ' + bootstrap(version, base),
          )
        }
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          source: JSON.stringify({ version }) + '\n',
        })
      },
    },
  }
}
