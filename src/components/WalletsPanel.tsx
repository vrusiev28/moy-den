import { useState } from 'react'
import { formatMoney, parseNum } from '../lib/format.ts'
import {
  COINS,
  KIND_LABELS,
  KIND_ORDER,
  coinUsd,
  formatWalletAmount,
  usdRub,
  walletBalance,
  walletHasPrice,
  walletIsUsed,
  walletRub,
  walletsByKind,
} from '../lib/wallets.ts'
import { useApp } from '../store.tsx'
import type { Currency, Wallet, WalletKind } from '../types.ts'
import { Button, Field, Sheet } from './ui.tsx'

function stamp(iso: string | null): string {
  if (!iso) return 'ещё не загружался'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export function WalletsPanel({ hidden }: { hidden: boolean }) {
  const { state, ratesBusy } = useApp()
  const [editing, setEditing] = useState<Wallet | 'new' | null>(null)
  const [ratesOpen, setRatesOpen] = useState(false)
  const rate = usdRub(state.rates)
  const groups = walletsByKind(state.wallets)
  const sourceLabel = rate.source === 'manual' ? 'вручную' : rate.source === 'cbr' ? 'ЦБ' : 'ориентир, нет данных'

  return (
    <section className="mt-6" data-block="wallets">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="t-h2">Кошельки</h2>
        <button type="button" className="text-sm font-semibold text-accent" onClick={() => setEditing('new')}>
          Добавить
        </button>
      </div>
      <button type="button" onClick={() => setRatesOpen(true)} className="mb-3 flex w-full items-center justify-between rounded-2xl border border-line px-3 py-2 text-left text-sm">
        <span>
          Доллар: <b>{new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(rate.value)} ₽</b> <span className="text-muted">({sourceLabel})</span>
          <span className="block text-xs text-muted">
            Курсы {ratesBusy ? 'обновляются…' : `обновлены: ${stamp(state.rates.usdRubAt)}`}
          </span>
        </span>
        <span className="text-xs font-semibold text-accent">Курсы</span>
      </button>
      <div className="space-y-3">
        {groups.map((group) => {
          const sum = group.items.reduce((total, wallet) => total + walletRub(wallet, state.txs, state.rates), 0)
          return (
            <div key={group.kind}>
              <div className="mb-1 flex items-center justify-between text-xs font-medium text-muted">
                <span>{KIND_LABELS[group.kind]}</span>
                <span>{formatMoney(sum, hidden)}</span>
              </div>
              <div className="space-y-2">
                {group.items.map((wallet) => {
                  const amount = walletBalance(wallet, state.txs)
                  const priced = walletHasPrice(wallet, state.rates)
                  return (
                    <button
                      key={wallet.id}
                      type="button"
                      data-wallet={wallet.id}
                      onClick={() => setEditing(wallet)}
                      className="block w-full rounded-inner bg-surface shadow-card px-4 py-3 text-left"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-medium">{wallet.name}{wallet.seed ? <span className="ml-1 text-xs text-muted">· пример</span> : null}</span>
                        <span>{formatMoney(walletRub(wallet, state.txs, state.rates), hidden)}</span>
                      </div>
                      {wallet.currency === 'USD' || wallet.kind === 'crypto' ? (
                        <div className="mt-0.5 text-xs text-muted">{hidden ? '•••••' : formatWalletAmount(wallet, amount)}</div>
                      ) : null}
                      {!priced ? <div className="mt-0.5 text-xs text-bad">Нет цены монеты. Откройте «Курсы» и введите вручную.</div> : null}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
      <WalletSheet editing={editing} onClose={() => setEditing(null)} />
      <RatesSheet open={ratesOpen} onClose={() => setRatesOpen(false)} />
    </section>
  )
}

function WalletSheet({ editing, onClose }: { editing: Wallet | 'new' | null; onClose: () => void }) {
  return (
    <Sheet open={editing !== null} title={editing === 'new' ? 'Новый кошелёк' : 'Кошелёк'} onClose={onClose}>
      {editing ? <WalletForm key={editing === 'new' ? 'new' : editing.id} wallet={editing === 'new' ? null : editing} onClose={onClose} /> : null}
    </Sheet>
  )
}

function WalletForm({ wallet, onClose }: { wallet: Wallet | null; onClose: () => void }) {
  const { state, saveWallet, deleteWallet, setWalletBalance } = useApp()
  const [kind, setKind] = useState<WalletKind>(wallet?.kind ?? 'crypto')
  const [coin, setCoin] = useState(wallet?.coin ?? 'BTC')
  const [name, setName] = useState(wallet?.name ?? '')
  const [currency, setCurrency] = useState<Currency>(wallet?.currency ?? 'RUB')
  const [amount, setAmount] = useState(wallet ? String(walletBalance(wallet, state.txs)) : '')
  const [error, setError] = useState('')

  const save = () => {
    const value = parseNum(amount === '' ? '0' : amount)
    if (value === null || value < 0) {
      setError('Введите остаток числом.')
      return
    }
    const coinInfo = COINS.find((item) => item.symbol === coin)
    const finalName = kind === 'crypto' ? `${coinInfo?.name ?? coin}` : name.trim()
    if (!finalName) {
      setError('Введите название.')
      return
    }
    if (wallet) {
      saveWallet({ ...wallet, kind, name: finalName, currency: kind === 'crypto' ? 'USD' : currency, coin: kind === 'crypto' ? coin : undefined })
      setWalletBalance(wallet.id, value)
    } else {
      saveWallet({
        id: crypto.randomUUID(),
        kind,
        name: finalName,
        currency: kind === 'crypto' ? 'USD' : currency,
        coin: kind === 'crypto' ? coin : undefined,
        balance: value,
      })
    }
    onClose()
  }

  return (
    <div>
      {!wallet ? (
        <Field label="Тип">
          <div className="flex flex-wrap gap-1.5">
            {[...KIND_ORDER].reverse().map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setKind(item)}
                className={`min-h-11 rounded-full border px-3.5 py-1.5 text-sm ${kind === item ? 'border-ink bg-ink text-paper' : 'border-line'}`}
              >
                {KIND_LABELS[item]}
              </button>
            ))}
          </div>
        </Field>
      ) : null}
      {kind === 'crypto' ? (
        <Field label="Монета">
          <select className="field" value={coin} onChange={(event) => setCoin(event.target.value)}>
            {COINS.map((item) => (
              <option key={item.symbol} value={item.symbol}>{item.symbol} — {item.name}</option>
            ))}
          </select>
        </Field>
      ) : (
        <>
          <Field label="Название">
            <input className="field" value={name} onChange={(event) => setName(event.target.value)} placeholder={kind === 'forex' ? 'Например, счёт у брокера' : 'Название кошелька'} />
          </Field>
          <Field label="Валюта">
            <div className="flex gap-2">
              {(['RUB', 'USD'] as const).map((item) => (
                <button key={item} type="button" onClick={() => setCurrency(item)} className={`min-h-11 rounded-full border px-4 py-1.5 text-sm ${currency === item ? 'border-ink bg-ink text-paper' : 'border-line'}`}>
                  {item === 'RUB' ? 'Рубли ₽' : 'Доллары $'}
                </button>
              ))}
            </div>
          </Field>
        </>
      )}
      <Field label={kind === 'crypto' ? `Количество, ${coin}` : currency === 'USD' ? 'Остаток, $' : 'Остаток, ₽'}>
        <input className="field" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0" />
      </Field>
      {wallet && walletIsUsed(state.txs, wallet.id) ? <p className="mb-2 text-xs text-muted">Остаток учитывает операции, привязанные к этому кошельку.</p> : null}
      {error ? <p className="mb-2 text-sm text-bad">{error}</p> : null}
      <div className="flex gap-2">
        <Button onClick={save}>Сохранить</Button>
        {wallet ? (
          <Button
            tone="danger"
            onClick={() => {
              if (walletIsUsed(state.txs, wallet.id)) {
                setError('К кошельку привязаны операции. Сначала удалите их.')
                return
              }
              deleteWallet(wallet.id)
              onClose()
            }}
          >
            Удалить
          </Button>
        ) : null}
      </div>
    </div>
  )
}

function RatesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, refreshRates, ratesBusy, setRates } = useApp()
  const [message, setMessage] = useState('')
  const [manual, setManual] = useState(state.rates.manualUsdRub ? String(state.rates.manualUsdRub) : '')
  const held = [...new Set(state.wallets.filter((wallet) => wallet.kind === 'crypto').map((wallet) => wallet.coin ?? ''))].filter(Boolean)
  const rate = usdRub(state.rates)

  const refresh = () => {
    setMessage('Загружаю…')
    void refreshRates(true).then((result) => {
      setMessage(
        result === 'ok'
          ? 'Курсы обновлены.'
          : result === 'partial'
            ? 'Обновился только один источник. Для второго остались сохранённые значения.'
            : result === 'offline'
              ? 'Нет интернета. Используются сохранённые и ручные курсы.'
              : 'Не получилось загрузить. Используются сохранённые и ручные курсы.',
      )
    })
  }

  return (
    <Sheet open={open} title="Курсы валют" onClose={onClose}>
      <p className="text-sm text-muted">
        Доллар берётся с сайта Банка России, цены монет — из открытого API CoinGecko. Ключи не нужны. Последние значения хранятся на устройстве, поэтому всё считается и без интернета.
      </p>
      <div className="mt-3 rounded-2xl border border-line p-3 text-sm">
        <div>
          Доллар сейчас: <b>{new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 4 }).format(rate.value)} ₽</b>{' '}
          <span className="text-muted">({rate.source === 'manual' ? 'вручную' : rate.source === 'cbr' ? 'ЦБ' : 'ориентир'})</span>
        </div>
        <div className="mt-1 text-xs text-muted">ЦБ: {state.rates.usdRub ? `${state.rates.usdRub} ₽, ${stamp(state.rates.usdRubAt)}` : 'нет данных'}</div>
        <div className="text-xs text-muted">Монеты: {Object.keys(state.rates.coins).length ? `${Object.keys(state.rates.coins).length} цен, ${stamp(state.rates.coinsAt)}` : 'нет данных'}</div>
      </div>
      <div className="mt-3">
        <Button onClick={refresh} disabled={ratesBusy}>{ratesBusy ? 'Загружаю…' : 'Обновить курсы'}</Button>
        {message ? <p className="mt-2 text-sm text-muted">{message}</p> : null}
      </div>
      <Field label="Свой курс доллара, ₽ (пусто — брать у ЦБ)">
        <input
          className="field"
          inputMode="decimal"
          value={manual}
          placeholder="например, 80,5"
          onChange={(event) => setManual(event.target.value)}
          onBlur={() => {
            const value = manual.trim() ? parseNum(manual) : null
            setRates({ manualUsdRub: value && value > 0 ? value : null })
          }}
        />
      </Field>
      {held.length > 0 ? (
        <div className="mt-2">
          <div className="mb-1 text-xs font-medium text-muted">Цены монет, $ (пусто — из сети)</div>
          <div className="space-y-2">
            {held.map((symbol) => {
              const price = coinUsd(state.rates, symbol)
              return (
                <label key={symbol} className="flex items-center justify-between gap-3 text-sm">
                  <span>
                    {symbol}
                    <span className="ml-2 text-xs text-muted">{price ? `${price.value} (${price.source === 'manual' ? 'вручную' : price.source === 'cache' ? 'из сети' : 'стейблкоин'})` : 'нет цены'}</span>
                  </span>
                  <input
                    className="field px-2 py-2 text-right" style={{ width: "7.5rem" }}
                    inputMode="decimal"
                    defaultValue={state.rates.manualCoins[symbol] ?? ''}
                    onBlur={(event) => {
                      const value = event.target.value.trim() ? parseNum(event.target.value) : null
                      const next = { ...state.rates.manualCoins }
                      if (value && value > 0) next[symbol] = value
                      else delete next[symbol]
                      setRates({ manualCoins: next })
                    }}
                  />
                </label>
              )
            })}
          </div>
        </div>
      ) : null}
    </Sheet>
  )
}
