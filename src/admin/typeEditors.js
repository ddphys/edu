// Discover task editor forms from each type's Editor.jsx.
const modules = import.meta.glob('../types/*/Editor.jsx', { eager: true })

export const typeEditors = Object.fromEntries(Object.entries(modules).map(([path, m]) => [path.split('/')[2], m.default]))
