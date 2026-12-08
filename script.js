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

function showToast(message) {
  const toast = $('toast')
  toast.textContent = message
  toast.classList.add('show')
  setTimeout(() => toast.classList.remove('show'), 2200)
}

$('convertButton').addEventListener('click', convert)
$('amount').addEventListener('keydown', event => { if (event.key === 'Enter') convert() })
from.addEventListener('change', () => { updateNames(); convert() })
to.addEventListener('change', () => { updateNames(); convert() })
$('swapButton').addEventListener('click', () => {
  const previous = from.value
  from.value = to.value
  to.value = previous
  updateNames()
  convert()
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

