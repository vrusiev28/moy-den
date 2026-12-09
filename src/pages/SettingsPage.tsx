import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { normalize } from '../db.ts'
import { parseNum } from '../lib/format.ts'
import { useApp } from '../store.tsx'
import type { ThemeChoice } from '../types.ts'
import { Button, Field, Segmented, Sheet } from '../components/ui.tsx'

export function SettingsPage() {
  const app = useApp()
  const fileRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [askWipe, setAskWipe] = useState(false)
  const [name, setName] = useState(app.state.profile.name)
  const [start, setStart] = useState(String(app.state.profile.startWeight))

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(app.state, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `moy-den-${app.today}.json`
    link.click()
    URL.revokeObjectURL(url)
    setMessage('Файл сохранён. В нём есть и финансы — держите его у себя.')
  }

  const importJson = async (file: File) => {
    try {
      const parsed = normalize(JSON.parse(await file.text()))
      if (!parsed) {
        setMessage('Это не файл «Моего дня».')
        return
      }
      app.replaceState(parsed)
      setName(parsed.profile.name)
      setStart(String(parsed.profile.startWeight))
      setMessage('Данные заменены копией из файла.')
    } catch {
      setMessage('Не удалось прочитать файл.')
    }
  }

  return (
    <div data-screen="settings">
      <Link to="/more" className="text-sm text-muted">← Ещё</Link>
      <h1 className="mt-2 font-display text-2xl">Настройки</h1>
      <p className="mt-1 text-sm text-muted">Часовой пояс: Москва, UTC+3. Всё хранится только в этом браузере.</p>

      <section className="mt-4">
        <div className="mb-2 text-sm font-semibold">Тема</div>
        <Segmented<ThemeChoice>
          value={app.state.theme}
          onChange={app.setTheme}
          options={[
            { id: 'system', label: 'Система' },
            { id: 'light', label: 'Светлая' },
            { id: 'dark', label: 'Тёмная' },
          ]}
        />
      </section>

      <section className="mt-5">
        <Field label="Как к вам обращаться">
          <input
            className="field"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => app.setName(name)}
          />
        </Field>
        <Field label="Стартовый вес, кг">
          <input
            className="field"
            inputMode="decimal"
            value={start}
            onChange={(event) => setStart(event.target.value)}
            onBlur={() => {
              const value = parseNum(start)
              if (value === null || value <= 0) return
              app.setStartWeight(value)
            }}
          />
        </Field>
      </section>

      <section className="mt-2 space-y-2">
        <Button onClick={exportJson}>Экспорт JSON</Button>
        <Button tone="ghost" onClick={() => fileRef.current?.click()}>Импорт JSON</Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void importJson(file)
            event.target.value = ''
          }}
        />
        {app.hasSeed ? <Button tone="ghost" onClick={() => setAskWipe(true)}>Убрать примеры</Button> : null}
        <p className="text-xs text-muted" data-save-status>
          {app.saveFailed
            ? 'Не удалось сохранить данные на устройстве. Сделайте экспорт JSON.'
            : app.savedAt
              ? `Сохранено на этом устройстве в ${new Date(app.savedAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`
              : 'Данные хранятся на этом устройстве.'}
        </p>
        {message ? <p className="text-sm text-muted">{message}</p> : null}
      </section>

      <Link to="/finance" className="mt-6 flex items-center gap-3 rounded-3xl border border-line bg-paper2 px-4 py-4">
        <span className="grid size-10 place-items-center rounded-2xl bg-paper">
          <Lock size={18} />
        </span>
        <span>
          <span className="block font-semibold">Финансы</span>
          <span className="block text-sm text-muted">Скрытый раздел. Открывается PIN-кодом. Суммы спрятаны, пока не нажмёте глаз.</span>
        </span>
      </Link>
      <p className="mt-2 text-xs text-muted">Можно и так: удерживайте название «Мой день» вверху экрана.</p>

      <section className="mt-6 rounded-3xl border border-line px-4 py-4 text-sm text-muted">
        <div className="font-semibold text-ink">На экран «Домой» iPhone</div>
        <p className="mt-1">Откройте страницу в Safari, нажмите «Поделиться» и выберите «На экран Домой». Приложение откроется отдельно, без адресной строки. Интернет нужен только для первой загрузки.</p>
      </section>

      <Sheet open={askWipe} title="Убрать примеры?" onClose={() => setAskWipe(false)}>
        <p className="mb-4 text-sm text-muted">
          Удалятся примерные задачи, журнал тренировок, вес, здоровье, заметки, имущество и денежные операции. Расписание зала, фонды и сферы останутся.
        </p>
        <Button
          onClick={() => {
            app.removeExamples()
            setAskWipe(false)
            setMessage('Примеры убраны.')
          }}
        >
          Убрать примеры
        </Button>
      </Sheet>
    </div>
  )
}
