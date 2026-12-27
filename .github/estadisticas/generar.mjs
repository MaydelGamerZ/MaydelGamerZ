// Dibuja img/estadisticas.svg con los datos públicos del perfil.
// Se ejecuta cada día con GitHub Actions.
import { readFileSync, writeFileSync } from 'node:fs'
const usuario = process.env.USUARIO
const consulta = `query($u:String!){user(login:$u){
  repositories(privacy:PUBLIC,ownerAffiliations:OWNER,isFork:false){totalCount}
  contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`
const r = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'content-type': 'application/json' },
  body: JSON.stringify({ query: consulta, variables: { u: usuario } }),
})
const j = await r.json()
if (!j.data?.user) throw new Error(JSON.stringify(j.errors || j))
const cal = j.data.user.contributionsCollection.contributionCalendar
const dias = cal.weeks.flatMap((s) => s.contributionDays)

let racha = 0, mejor = 0
for (const d of dias) { racha = d.contributionCount ? racha + 1 : 0; mejor = Math.max(mejor, racha) }
const activos = dias.filter((d) => d.contributionCount).length

const nombres = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const meses = new Map()
for (const d of dias) { const k = d.date.slice(0, 7); meses.set(k, (meses.get(k) || 0) + d.contributionCount) }
const porMes = [...meses].slice(-12).map(([k, v]) => [nombres[+k.slice(5) - 1], v])
const semana = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map((n) => [n, 0])
for (const d of dias) semana[(new Date(d.date + 'T12:00:00Z').getUTCDay() + 6) % 7][1] += d.contributionCount

const num = (n) => n.toLocaleString('es-MX')
const fuente = readFileSync(new URL('./archivo.woff2', import.meta.url)).toString('base64')
const barras = (datos, x, ancho, base, alto) => {
  const max = Math.max(1, ...datos.map((d) => d[1])), paso = ancho / datos.length, w = Math.min(38, paso * 0.62)
  return datos.map(([n, v], i) => {
    const cx = x + paso * (i + 0.5), h = v ? Math.max(4, (v / max) * alto) : 0, y = base - h, q = Math.min(4, h)
    const barra = h ? `<path class="b" style="animation-delay:${i * 45}ms;transform-origin:0 ${base}px" fill="${v === max ? '#E7B550' : '#5B93F0'}" d="M${cx - w / 2} ${base}V${y + q}q0-${q} ${q}-${q}h${w - 2 * q}q${q} 0 ${q} ${q}V${base}z"/>` : ''
    return `${barra}<text class="e" x="${cx}" y="${base + 28}" text-anchor="middle">${n}</text><text class="v" x="${cx}" y="${y - 10}" text-anchor="middle">${num(v)}</text>`
  }).join('')
}
const cifras = [[num(cal.totalContributions), 'contribuciones en un año'], [num(activos), 'días con actividad'], [num(mejor), mejor === 1 ? 'día seguido, mi mejor racha' : 'días seguidos, mejor racha'], [num(j.data.user.repositories.totalCount), 'repositorios públicos']]
const fecha = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Mazatlan' }).format(new Date())
const resumen = cifras.map((c) => c.join(' ')).join(', ')

writeFileSync('img/estadisticas.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 620" role="img" aria-label="Actividad en GitHub: ${resumen}">
<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${fuente}) format('woff2');font-weight:100 900;font-stretch:62% 125%}
text{font-family:A,Arial,sans-serif;fill:#fff}.n{font-size:62px;font-weight:750;font-stretch:112%}.l{font-size:21px;fill:#C7D6F0}.t{font-size:25px;font-weight:650}.e{font-size:19px;fill:#C7D6F0}.v{font-size:18px;font-weight:600}
.b{animation:s .7s cubic-bezier(.2,.8,.2,1) both}@keyframes s{from{transform:scaleY(0)}}@media(prefers-reduced-motion:reduce){.b{animation:none}}</style>
<rect width="1280" height="620" rx="22" fill="#071A3D"/>
${cifras.map(([a, b], i) => `<text class="n" x="${56 + i * 300}" y="108">${a}</text><text class="l" x="${56 + i * 300}" y="142">${b}</text>`).join('')}
<path stroke="#2B4A80" d="M56 186H1224"/>
<text class="t" x="56" y="238">Contribuciones por mes</text>${barras(porMes, 44, 720, 536, 220)}
<text class="t" x="816" y="238">Por día de la semana</text>${barras(semana, 804, 432, 536, 220)}
<path stroke="#4066A8" d="M56 536.5H752M816 536.5H1224"/>
<text class="e" x="56" y="597">Actualizado el ${fecha}. En dorado, el valor más alto. Solo cuenta el trabajo público.</text>
</svg>`)
console.log(resumen, porMes, semana)
