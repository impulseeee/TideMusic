// Standalone offline edition. Run with Node from the project root.
// This build stays in memory and leaves the regular PWA output untouched.
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises'
import { resolve, extname } from 'node:path'

const target = resolve('dist')
const mime = { '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg' }
const assets = {}
for (const dir of ['art', 'music']) {
  for (const name of (await readdir('public/' + dir)).sort()) {
    const type = mime[extname(name)]
    if (!type) continue
    const path = dir + '/' + name
    assets[path] = [type, await readFile('public/' + path, 'base64')]
  }
}

function dataUrl(path) {
  const [type, bytes] = assets[path]
  return 'data:' + type + ';base64,' + bytes
}

// The player needs seekable audio even when the browser has no network.
// Decode only requested files and reuse each object URL for the page's lifetime.
function embedded(files) {
  const urls = new Map()
  globalThis.tideFile = (url) => {
    const key = url.replace(/^\.?\//, '')
    if (urls.has(key)) return urls.get(key)
    if (!Object.hasOwn(files, key)) return url
    const [type, data] = files[key]
    const raw = atob(data)
    const bytes = new Uint8Array(raw.length)
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
    urls.set(key, URL.createObjectURL(new Blob([bytes], { type })))
    delete files[key]
    return urls.get(key)
  }
}

const transform = {
  name: 'tide-standalone',
  enforce: 'pre',
  transform(code, id) {
    if (id.endsWith('/src/registerSW.js')) return 'export {}'
    if (id.endsWith('/src/library.js')) {
      const next = code.replace(
        /export const art = [^\n]+/,
        "export const art = name => globalThis.tideFile('art/' + name + '.webp')",
      )
      if (next === code) throw new Error('Cannot locate cover art helper')
      return next
    }
    if (id.endsWith('/src/usePlayer.js')) {
      const next = code.replace(/media\.src\s*=\s*t\.src\b/, 'media.src = globalThis.tideFile(t.src)')
      if (next === code) throw new Error('Cannot locate audio source assignment')
      return next
    }
    if (id.endsWith('/src/Shell.jsx')) {
      return code.replace(
        /(src|srcSet)=["']\.?\/(art\/[\w.-]+)["']/g,
        (_, key, file) => key + '={globalThis.tideFile(' + JSON.stringify(file) + ')}',
      )
    }
    if (id.endsWith('/src/style.css')) {
      return code.replace(
        /url\(["']?(?:\.\.?\/)*(?:\/|public\/)?(art\/[\w.-]+)["']?\)/g,
        (_, file) => 'url(' + dataUrl(file) + ')',
      )
    }
  },
}

const [{ output }] = await build({
  configFile: false,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  plugins: [transform, react()],
  mode: 'portable',
  build: {
    write: false,
    copyPublicDir: false,
    cssCodeSplit: false,
    modulePreload: false,
    lib: { entry: resolve('src/main.jsx'), name: 'Tide', formats: ['iife'] },
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const scripts = output.filter((item) => item.type === 'chunk')
const styles = output.filter((item) => item.fileName.endsWith('.css'))
if (scripts.length !== 1 || styles.length !== 1)
  throw new Error('Expected one JavaScript and one CSS bundle')

// Use a classic script data URL to isolate raw app code from the HTML parser.
// The only interpolated JS values are serialized JSON with HTML '<' escaped.
const app = Buffer.from(scripts[0].code).toString('base64')
const files = JSON.stringify(assets).replaceAll('<', '\\u003c')
const setup = '(' + embedded.toString() + ')(' + files + ')'
const sheet = Buffer.from(styles[0].source).toString('base64')
const head = (await readFile('index.html', 'utf8'))
  .split('</head>')[0]
  .replace(/\s*<link\b[^>]*>/gi, '')
const html =
  head +
  `
    <link rel="icon" href="${dataUrl('art/icon192.png')}" />
    <link rel="stylesheet" href="data:text/css;charset=utf-8;base64,${sheet}" />
  </head>
  <body>
    <div id="root"></div>
    <script>${setup}</script>
    <script src="data:text/javascript;charset=utf-8;base64,${app}"></script>
  </body>
</html>
`
await mkdir(target, { recursive: true })
const file = resolve(target, 'TideMusic.html')
await writeFile(file, html)
console.log(file, (Buffer.byteLength(html) / 1048576).toFixed(1) + ' MiB')
