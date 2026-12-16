/**
 * Loads lbdluxecms/.env (Polar tokens, PAYLOAD_SECRET, DB url) into
 * process.env. Node 21+ exposes loadEnvFile natively — importing this module
 * first keeps the script runnable as plain `tsx` without NODE_OPTIONS tricks.
 */
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const envFile = path.resolve(here, '..', '..', '.env')

if (existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile(envFile)
  } catch {
    // fall back to whatever env the shell already provided
  }
}
