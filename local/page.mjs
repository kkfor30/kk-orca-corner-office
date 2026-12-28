import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {loadHouse,publicHouse,own} from './house.mjs'
const root=fileURLToPath(new URL('..',import.meta.url))
export const plain = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
/** `before` is markup of the build's own, never a setting. */
export function page(house=loadHouse(),remote=false) {
  const name=plain(house.title||house.plugin.name)
  const swap = (html, mark, text) => {
    if (html.split(mark).length !== 2) throw Error('src/index.html changed: ' + mark)
    return html.replace(mark, () => text)
  }
  let html = readFileSync(join(root, 'src/index.html'), 'utf8')
  html = swap(html, '<html lang="en">', house.language==='en' ? '<html lang="en">' : '<html lang="zh-CN">')
  html = swap(html, '<meta charset="utf-8" />', '<meta charset="utf-8" />\n    <base href="/src/" />')
  html = swap(html, '<title>Corner Office</title>', `<title>${name}</title>\n    <link rel="icon" type="image/webp" href="/${plain(house.icon)}" />`)
  html = swap(html, '<link rel="stylesheet" href="./office.css" />', '<link rel="stylesheet" href="./office.css" />\n    <link rel="stylesheet" href="/local/local.css" />')
  html = swap(html, 'alt="" />Corner Office', 'alt="" />' + name)
  html = swap(html, '<script src="./viewport.mjs"></script>', '<script type="application/json" id="tide-house">' + JSON.stringify({...publicHouse(house),remote}).replace(/</g,'\\u003c') + '</script>\n    <script src="./viewport.mjs"></script>')
  html = html.replace('../assets/store/icon.webp',()=>'/'+plain(house.icon))
  return swap(
    own?.decorate(html) ?? html,
    '<script type="module" src="./view.mjs"></script>',
    '<script type="module" src="/local/host.mjs"></script>\n    <script type="module" src="./view.mjs"></script>',
  )
}
