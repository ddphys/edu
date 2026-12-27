// Automatically load each type's View.jsx for students.
const modules = import.meta.glob('./*/View.jsx', { eager: true })

export const views = Object.fromEntries(Object.entries(modules).map(([path, m]) => [path.split('/')[1], m.default]))
