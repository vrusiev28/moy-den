import { useState } from 'react'
import { Lightbulb, Trash2 } from 'lucide-react'
import { GrowthTabs } from '../components/GrowthTabs.tsx'
import { StreakRing } from '../components/StreakRing.tsx'
import { habitCount, habitStreak, newId, periodLength, toggleDay } from '../lib/growth.ts'
import { formatShort } from '../lib/format.ts'
import { useAutosave } from '../lib/useAutosave.ts'
import { useApp } from '../store.tsx'
import type { IdeaStatus } from '../types.ts'

const STATUSES: { id: IdeaStatus; label: string }[] = [
  { id: 'idea', label: 'Идея' },
  { id: 'shot', label: 'Снято' },
  { id: 'published', label: 'Опубликовано' },
]
const NEXT: Record<IdeaStatus, IdeaStatus> = { idea: 'shot', shot: 'published', published: 'idea' }

export function BlogPage() {
  const { state, today, mutate } = useApp()
  const [draft, setDraft] = useState('')
  const [improve, setImprove] = useState(state.blog.improve)
  const [filter, setFilter] = useState<IdeaStatus | 'all'>('all')
  useAutosave(improve, state.blog.improve, (next) => mutate((s) => ({ ...s, blog: { ...s.blog, improve: next } })))
  const habit = state.habits.find((item) => item.id === 'habit-video')
  const streak = habit ? habitStreak(habit, today) : 0
  const posted = habit?.days.includes(today) ?? false
  const ideas = state.blog.ideas.filter((idea) => filter === 'all' || idea.status === filter)
  const counts = (status: IdeaStatus) => state.blog.ideas.filter((idea) => idea.status === status).length

  const addIdea = () => {
    const text = draft.trim()
    if (!text) return
    mutate((s) => ({ ...s, blog: { ...s.blog, ideas: [{ id: newId('idea'), text, status: 'idea', createdAt: today }, ...s.blog.ideas] } }))
    setDraft('')
  }

  return (
    <div data-screen="blog">
      <h1 className="t-title mb-4">Рост</h1>
      <GrowthTabs />
      <h2 className="t-h2">Блог и видео</h2>
      <div data-sphere="biz" className="mt-3 flex items-center gap-4 rounded-card bg-surface p-5 shadow-card">
        {habit ? <StreakRing days={habitCount(habit)} goal={periodLength(habit)} sphere="biz" lit={streak > 0} hop={posted} /> : null}
        <div className="min-w-0 flex-1">
          <div className="t-cap text-ink2">Видео подряд</div>
          <div className="t-num-xl" data-blog-streak>{streak}</div>
          {habit ? <div className="t-cap text-ink2">{habitCount(habit)} из {periodLength(habit)} дней периода</div> : null}
        </div>
        {habit ? (
          <button
            type="button"
            aria-pressed={posted}
            onClick={() => mutate((s) => ({ ...s, habits: s.habits.map((item) => (item.id === habit.id ? { ...item, days: toggleDay(item.days, today) } : item)) }))}
            className={`t-cap h-11 rounded-full px-4 font-bold ${posted ? 'bg-bg2 text-ink2' : 'bg-accent text-on-accent'}`}
          >
            {posted ? 'Видео вышло' : 'Видео вышло сегодня'}
          </button>
        ) : null}
      </div>

      <div className="mt-3 rounded-card bg-surface p-5 shadow-card">
        <div className="flex items-center gap-2">
          <Lightbulb size={18} className="text-accent" />
          <h3 className="t-card">Банк идей</h3>
        </div>
        <div className="mt-3 flex gap-2">
          <input
            className="field flex-1 py-2"
            aria-label="Новая идея для видео"
            placeholder="Тема для видео"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') addIdea()
            }}
          />
          <button type="button" onClick={addIdea} disabled={!draft.trim()} className="t-small min-h-11 rounded-2xl bg-accent px-4 font-bold text-on-accent disabled:opacity-40">
            Записать идею
          </button>
        </div>
        <div className="no-scrollbar -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1">
          <button type="button" onClick={() => setFilter('all')} className={`t-cap min-h-11 shrink-0 rounded-full px-3 font-bold ${filter === 'all' ? 'bg-ink text-bg' : 'bg-bg2 text-ink2'}`}>Все · {state.blog.ideas.length}</button>
          {STATUSES.map((status) => (
            <button key={status.id} type="button" onClick={() => setFilter(status.id)} className={`t-cap min-h-11 shrink-0 rounded-full px-3 font-bold ${filter === status.id ? 'bg-ink text-bg' : 'bg-bg2 text-ink2'}`}>
              {status.label} · {counts(status.id)}
            </button>
          ))}
        </div>
        <ul className="mt-2">
          {ideas.length === 0 ? <li className="t-small py-3 text-ink2">Пока пусто. Записывайте темы, как только они приходят в голову.</li> : null}
          {ideas.map((idea) => (
            <li key={idea.id} data-idea={idea.status} className="flex items-center gap-3 border-t border-line/70 py-2 first:border-t-0">
              <div className="min-w-0 flex-1">
                <div className={`t-card ${idea.status === 'published' ? 'text-ink3' : ''}`}>{idea.text}</div>
                <div className="t-cap text-ink2">{formatShort(idea.createdAt)}</div>
              </div>
              <button
                type="button"
                aria-label={`Статус «${idea.text}»: ${STATUSES.find((s) => s.id === idea.status)?.label}. Сменить`}
                onClick={() => mutate((s) => ({ ...s, blog: { ...s.blog, ideas: s.blog.ideas.map((item) => (item.id === idea.id ? { ...item, status: NEXT[item.status] } : item)) } }))}
                className={`t-cap min-h-11 shrink-0 rounded-full px-3 font-bold ${idea.status === 'idea' ? 'bg-accent-soft text-accent' : idea.status === 'shot' ? 'bg-biz-tint text-biz-ink' : 'bg-fin-tint text-fin-ink'}`}
              >
                {STATUSES.find((s) => s.id === idea.status)?.label}
              </button>
              <button type="button" aria-label={`Удалить идею: ${idea.text}`} onClick={() => mutate((s) => ({ ...s, blog: { ...s.blog, ideas: s.blog.ideas.filter((item) => item.id !== idea.id) } }))} className="-mr-2 grid size-11 place-items-center text-ink3">
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-3 rounded-card bg-surface p-5 shadow-card">
        <h3 className="t-card">Что улучшить</h3>
        <p className="t-small mt-1 text-ink2">Заметка по последним видео: подача, свет, звук, заголовки.</p>
        <textarea
          className="field mt-2 min-h-24"
          aria-label="Что улучшить в видео"
          value={improve}
          onChange={(event) => setImprove(event.target.value)}
        />
      </div>
    </div>
  )
}
