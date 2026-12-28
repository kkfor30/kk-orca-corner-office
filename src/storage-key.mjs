// The pre-paint script sets this for both the sidebar and browser documents.
export const storageKey = key => (globalThis.document?.documentElement?.dataset?.storagePrefix ?? '') + key
