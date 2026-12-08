const API = 'https://api.frankfurter.dev/v2/rates'
const currencies = [
  { code: 'KGS', name: 'Киргизский сом', flag: '🇰🇬' },
  { code: 'USD', name: 'Доллар США', flag: '🇺🇸' },
  { code: 'EUR', name: 'Евро', flag: '🇪🇺' },
  { code: 'RUB', name: 'Российский рубль', flag: '🇷🇺' },
  { code: 'GBP', name: 'Фунт стерлингов', flag: '🇬🇧' },
  { code: 'CNY', name: 'Китайский юань', flag: '🇨🇳' },
  { code: 'JPY', name: 'Японская иена', flag: '🇯🇵' }
]
const $ = id => document.getElementById(id)
const from = $('fromCurrency')
const to = $('toCurrency')
let rateCache = {}
let latestResult = ''

function fillCurrencies() {
  const options = currencies.map(currency => `<option value="${currency.code}">${currency.code}</option>`).join('')
  from.innerHTML = options
  to.innerHTML = options
  from.value = 'USD'
  to.value = 'KGS'
  updateNames()
}

function updateNames() {
  $('fromName').textContent = currencies.find(item => item.code === from.value)?.name || from.value
  $('toName').textContent = currencies.find(item => item.code === to.value)?.name || to.value
}

async function getRate(base, quote) {
  if (base === quote) return { rate: 1, date: new Date().toISOString().slice(0, 10) }
  const key = `${base}-${quote}`
  if (rateCache[key]) return rateCache[key]
  const params = new URLSearchParams({ base, quotes: quote })
  const response = await fetch(`${API}?${params}`)
  if (!response.ok) throw new Error('API временно недоступно')
  const rates = await response.json()
  if (!rates.length) throw new Error('Курс для выбранной пары пока недоступен')
  rateCache[key] = { rate: rates[0].rate, date: rates[0].date }
  return rateCache[key]
}

function formatNumber(value) {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(value)
}

async function convert() {
  const amount = Number($('amount').value)
  if (!Number.isFinite(amount) || amount < 0) {
    $('status').textContent = 'Введите сумму от нуля.'
    return
  }
  $('status').textContent = ''
  $('result').textContent = '…'
  try {
    const quote = await getRate(from.value, to.value)
    const converted = amount * quote.rate
    latestResult = `${formatNumber(converted)} ${to.value}`
    $('result').textContent = formatNumber(converted)
    $('rateText').textContent = `1 ${from.value} = ${formatNumber(quote.rate)} ${to.value}`
    $('rateDate').textContent = `Дата курса: ${quote.date}`
  } catch (error) {
    $('result').textContent = '—'
    $('status').textContent = `${error.message}. Проверьте интернет или выберите другую валюту.`
    $('rateText').textContent = 'Не удалось обновить курс'
  }
}

async function loadQuickRates() {
  const grid = $('rateGrid')
  const targets = ['USD', 'EUR', 'RUB', 'CNY']
  try {
    const data = await Promise.all(targets.map(code => getRate(code, 'KGS')))
    grid.innerHTML = targets.map((code, index) => {
      const currency = currencies.find(item => item.code === code)
      return `<article class="rate-tile"><div class="rate-top"><span class="rate-code">${code} <span class="rate-flag">${currency.flag}</span></span><span>↗</span></div><div class="rate-value">${formatNumber(data[index].rate)} сом</div><div class="rate-caption">за 1 ${code}</div></article>`
    }).join('')
  } catch {
    grid.innerHTML = '<div class="loading">Курсы пока недоступны. Попробуйте обновить страницу позже.</div>'
  }
}

let historyRequestId = 0
let historyPoints = []
let historyHover = -1

function formatChartNumber(value) {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 4 }).format(value)
}

function chartDate(date) {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(new Date(date + 'T12:00:00Z'))
}

function drawRateChart() {
  const canvas = $('rateChart')
  if (!canvas) return
  const box = canvas.getBoundingClientRect()
  const width = Math.max(300, box.width)
  const height = Math.max(190, box.height)
  const scale = window.devicePixelRatio || 1
  canvas.width = width * scale
  canvas.height = height * scale
  const context = canvas.getContext('2d')
  context.scale(scale, scale)
  context.clearRect(0, 0, width, height)
  if (!historyPoints.length) return
  const pad = { left: 54, right: 14, top: 16, bottom: 32 }
  const chartWidth = width - pad.left - pad.right
  const chartHeight = height - pad.top - pad.bottom
  const values = historyPoints.map(point => point.rate)
  let min = Math.min(...values)
  let max = Math.max(...values)
  if (min === max) {
    min *= 0.995
    max *= 1.005
  }
  const extra = (max - min) * 0.12
  min -= extra
  max += extra
  const yFor = value => pad.top + (max - value) / (max - min) * chartHeight
  const xFor = index => pad.left + index / Math.max(historyPoints.length - 1, 1) * chartWidth
  context.font = '10px DM Sans, sans-serif'
  context.textAlign = 'right'
  context.textBaseline = 'middle'
  for (let i = 0; i <= 4; i++) {
    const y = pad.top + i / 4 * chartHeight
    const value = max - i / 4 * (max - min)
    context.strokeStyle = document.body.classList.contains('dark') ? '#334238' : '#e7eae2'
    context.lineWidth = 1
    context.beginPath()
    context.moveTo(pad.left, y)
    context.lineTo(width - pad.right, y)
    context.stroke()
    context.fillStyle = getComputedStyle(document.body).getPropertyValue('--muted').trim()
    context.fillText(formatChartNumber(value), pad.left - 9, y)
  }
  context.beginPath()
  historyPoints.forEach((point, index) => {
    const x = xFor(index)
    const y = yFor(point.rate)
    if (index === 0) context.moveTo(x, y)
    else context.lineTo(x, y)
  })
  const lineColor = document.body.classList.contains('dark') ? '#c8e75e' : '#809b39'
  context.strokeStyle = lineColor
  context.lineWidth = 2.5
  context.lineJoin = 'round'
  context.lineCap = 'round'
  context.stroke()
  const fill = context.createLinearGradient(0, pad.top, 0, pad.top + chartHeight)
  fill.addColorStop(0, document.body.classList.contains('dark') ? '#c8e75e30' : '#9cbc4230')
  fill.addColorStop(1, document.body.classList.contains('dark') ? '#c8e75e00' : '#9cbc4200')
  context.lineTo(xFor(historyPoints.length - 1), pad.top + chartHeight)
  context.lineTo(xFor(0), pad.top + chartHeight)
  context.closePath()
  context.fillStyle = fill
  context.fill()
  const labelIndexes = [...new Set([0, Math.floor((historyPoints.length - 1) / 2), historyPoints.length - 1])]
  context.textAlign = 'center'
  context.textBaseline = 'top'
  context.fillStyle = getComputedStyle(document.body).getPropertyValue('--muted').trim()
  labelIndexes.forEach(index => context.fillText(chartDate(historyPoints[index].date), xFor(index), height - pad.bottom + 10))
  if (historyHover >= 0 && historyPoints[historyHover]) {
    const point = historyPoints[historyHover]
    const x = xFor(historyHover)
    const y = yFor(point.rate)
    context.beginPath()
    context.moveTo(x, pad.top)
    context.lineTo(x, pad.top + chartHeight)
    context.strokeStyle = lineColor + '80'
    context.lineWidth = 1
    context.stroke()
    context.beginPath()
    context.arc(x, y, 5, 0, Math.PI * 2)
    context.fillStyle = lineColor
    context.fill()
    canvas.title = chartDate(point.date) + ': 1 ' + from.value + ' = ' + formatChartNumber(point.rate) + ' ' + to.value
  }
}

async function loadRateHistory() {
  const requestId = ++historyRequestId
  const days = Number(document.querySelector('.range-button.active')?.dataset.range || 90)
  const end = new Date()
  const start = new Date()
  start.setUTCDate(start.getUTCDate() - days)
  const params = new URLSearchParams({
    base: from.value,
    quotes: to.value,
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10)
  })
  $('chartPair').textContent = from.value + ' → ' + to.value
  $('chartChange').textContent = 'Загружаем динамику…'
  $('chartStatus').textContent = 'Получаем исторические данные Frankfurter API…'
  historyPoints = []
  historyHover = -1
  drawRateChart()
  if (from.value === to.value) {
    historyPoints = [{ date: end.toISOString().slice(0, 10), rate: 1 }]
    $('chartChange').textContent = '1 ' + from.value + ' = 1 ' + to.value
    $('chartStatus').textContent = 'Для одинаковых валют курс всегда равен 1.'
    drawRateChart()
    return
  }
  try {
    const response = await fetch(API + '?' + params)
    if (!response.ok) throw new Error('Не удалось загрузить историю курса')
    const data = await response.json()
    if (requestId !== historyRequestId) return
    historyPoints = data.filter(item => Number.isFinite(item.rate)).sort((a, b) => a.date.localeCompare(b.date))
    if (!historyPoints.length) throw new Error('За этот период данных нет')
    const first = historyPoints[0].rate
    const last = historyPoints[historyPoints.length - 1].rate
    const change = first ? (last - first) / first * 100 : 0
    const sign = change > 0 ? '+' : ''
    $('chartChange').textContent = sign + formatChartNumber(change) + '% за период'
    $('chartStatus').textContent = historyPoints.length + ' наблюдений. Frankfurter публикует справочные курсы по датам доступных источников.'
    drawRateChart()
  } catch (error) {
    if (requestId !== historyRequestId) return
    historyPoints = []
    $('chartChange').textContent = 'Данные недоступны'
    $('chartStatus').textContent = error.message + '. Попробуйте другой период или повторите позже.'
    drawRateChart()
  }
}

function showToast(message) {
  const toast = $('toast')
  toast.textContent = message
  toast.classList.add('show')
  setTimeout(() => toast.classList.remove('show'), 2200)
}

$('convertButton').addEventListener('click', convert)
$('amount').addEventListener('keydown', event => { if (event.key === 'Enter') convert() })
from.addEventListener('change', () => { updateNames(); convert(); loadRateHistory() })
to.addEventListener('change', () => { updateNames(); convert(); loadRateHistory() })
$('swapButton').addEventListener('click', () => {
  const previous = from.value
  from.value = to.value
  to.value = previous
  updateNames()
  convert()
  loadRateHistory()
})
$('copyButton').addEventListener('click', async () => {
  if (!latestResult) return showToast('Сначала выполните конвертацию.')
  try {
    await navigator.clipboard.writeText(latestResult)
    showToast('Результат скопирован.')
  } catch {
    showToast(latestResult)
  }
})
$('themeToggle').addEventListener('click', () => {
  document.body.classList.toggle('dark')
  const theme = document.body.classList.contains('dark') ? 'dark' : 'light'
  $('themeToggle').textContent = theme === 'dark' ? '☀' : '☾'
  localStorage.setItem('currency-theme', theme)
})
if (localStorage.getItem('currency-theme') === 'dark') {
  document.body.classList.add('dark')
  $('themeToggle').textContent = '☀'
}

fillCurrencies()
convert()
loadQuickRates()
loadRateHistory()
document.querySelectorAll('.range-button').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.range-button').forEach(item => item.classList.remove('active'))
    button.classList.add('active')
    loadRateHistory()
  })
})
window.addEventListener('resize', drawRateChart)

