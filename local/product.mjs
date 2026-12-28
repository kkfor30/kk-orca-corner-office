// Shared display name and public identifiers. A new title or repository must not change saved plugin data.
export const author = 'kkfor30'
export const copyright = 'Copyright (c) 2026 ' + author
export const previewPort = 8933
export const name = 'Corner Office'
export const repository = 'kkfor30/kk-orca-corner-office'
export const figureSource = 'https://github.com/'+repository
export const pluginId = 'kk-corner-office'
if (pluginId.startsWith('orca-')) throw Error('Plugin IDs beginning with orca- are reserved by Orca')
