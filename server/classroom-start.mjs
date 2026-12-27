import { startClassroom } from './src/classroom.js'

const server = await startClassroom({ databaseUrl: process.env.DATABASE_URL, port: Number(process.env.PORT || 4317) })
console.log('Локальный класс ddphys ·', server.base)
for (const signal of ['SIGINT','SIGTERM']) process.once(signal, async () => {
  await server.close()
  process.exit(0)
})
