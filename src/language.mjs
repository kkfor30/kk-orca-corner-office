// Which language the office speaks. Orca's own unless somebody picked one.
export const LANGS = ['auto', 'zh', 'en']
export function spoken(choice, locale) {
  return choice === 'zh' || choice === 'en' ? choice : /^zh/i.test(locale || '') ? 'zh' : 'en'
}
/** One phrase in the language the page speaks right now. */
export const tr = (cn, en) => (globalThis.document?.documentElement.lang.startsWith('zh') === false ? en : cn)
/** Run now, and again whenever somebody picks another language. Returns the way out. */
export function spokenBy(fn) {
  fn()
  addEventListener('tide:language', fn)
  return () => removeEventListener('tide:language', fn)
}
/** The few words the worker says itself. */
export const notes = {
  zh: {
    status: (busy, asks) => busy + ' 人在忙 · ' + asks + ' 件等你',
    lost: '没有找到 Orca 命令行，请从右侧边栏打开 Orca 面板。',
  },
  en: {
    status: (busy, asks) => busy + ' busy · ' + asks + (asks === 1 ? ' needs you' : ' need you'),
    lost: 'Orca CLI unavailable. Open the Orca panel from the right sidebar.',
  },
}
