import {createDb} from './src/db.js'
import {writeArchive} from './src/portable-archive.js'

const connection = new URL(process.env.DATABASE_URL)
const root = process.env.DDPHYS_VAULT
if (connection.protocol!=='postgresql:' || connection.hostname!=='127.0.0.1' || connection.port!=='55437' ||
    connection.username!=='ddphys_classroom' || connection.pathname!=='/ddphys_classroom' ||
    connection.search || connection.hash || root!=='C:\\ProgramData\\DDPHYS-Recovery') throw Error('Unexpected classroom configuration')
const pool=createDb(connection.href)
try{
  await writeArchive(root,pool)
}catch{
  console.error('Не удалось сохранить последнюю копию на втором диске. Данные остались в основной базе.')
  process.exitCode=1
}finally{
  await pool.end()
}
