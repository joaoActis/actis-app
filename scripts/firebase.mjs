// Roda o Firebase CLI garantindo o Java 21 (necessário para os emuladores),
// mesmo que um Java mais antigo apareça antes no PATH.
// Uso: node scripts/firebase.mjs <argumentos do firebase>
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import path from 'node:path'

const env = { ...process.env }
let javaHome = env.JAVA_HOME
if (!javaHome || !existsSync(path.join(javaHome, 'bin'))) {
  const base = 'C:\\Program Files\\Microsoft'
  const jdk = existsSync(base) && readdirSync(base).find((d) => d.startsWith('jdk-21'))
  if (jdk) javaHome = path.join(base, jdk)
}
if (javaHome) {
  env.JAVA_HOME = javaHome
  env.PATH = `${path.join(javaHome, 'bin')}${path.delimiter}${env.PATH}`
}

// No Windows, o Java falha ao criar conexões internas quando a pasta temporária
// tem acentos (ex.: "João"). Usamos uma pasta temporária sem acentos.
if (process.platform === 'win32' && !env.JAVA_TOOL_OPTIONS) {
  const tmp = 'C:\\Users\\Public\\fisio-java-tmp'
  mkdirSync(tmp, { recursive: true })
  env.JAVA_TOOL_OPTIONS = `-Djdk.net.unixdomain.tmpdir=${tmp}`
}

const args = process.argv.slice(2)
// Ao ligar os emuladores para uso manual, guarda os dados de teste ao desligar
// e recarrega na próxima vez (pasta .emuladores, fora do Git).
if (args[0] === 'emulators:start') {
  args.push('--export-on-exit=.emuladores')
  if (existsSync('.emuladores/firebase-export-metadata.json')) args.push('--import=.emuladores')
}

const comando = ['firebase', ...args.map((a) => (/\s/.test(a) ? `"${a}"` : a))].join(' ')
const filho = spawn(comando, { env, stdio: 'inherit', shell: true })
filho.on('exit', (codigo) => process.exit(codigo ?? 1))
