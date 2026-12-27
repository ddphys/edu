import { startClassroom } from './src/classroom.js'

const server = await startClassroom({ databaseUrl: process.env.DATABASE_URL, port: Number(process.env.PORT || 4317), afterRestore: process.env.DDPHYS_AFTER_RESTORE === '1',
  backup: process.env.DDPHYS_VAULT ? {root:process.env.DDPHYS_VAULT} : null })
console.log('Локальный класс ddphys ·', server.base)
for (const signal of ['SIGINT','SIGTERM']) process.once(signal, async () => {
  await server.close()
  process.exit(0)
})
