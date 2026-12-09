import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Shell } from './components/Shell.tsx'
import { BoardPage } from './pages/BoardPage.tsx'
import { BlogPage } from './pages/BlogPage.tsx'
import { GoalsCascadePage } from './pages/GoalsCascadePage.tsx'
import { HabitsPage } from './pages/HabitsPage.tsx'
import { ReflectionPage } from './pages/ReflectionPage.tsx'
import { ReviewPage } from './pages/ReviewPage.tsx'
import { TimePage } from './pages/TimePage.tsx'
import { WhyPage } from './pages/WhyPage.tsx'
import { CalendarPage } from './pages/CalendarPage.tsx'
import { FinancePage } from './pages/FinancePage.tsx'
import { HealthPage } from './pages/HealthPage.tsx'
import { MorePage } from './pages/MorePage.tsx'
import { SettingsPage } from './pages/SettingsPage.tsx'
import { StatsPage } from './pages/StatsPage.tsx'
import { TodayPage } from './pages/TodayPage.tsx'
import { WheelPage } from './pages/WheelPage.tsx'
import { WorkoutsPage } from './pages/WorkoutsPage.tsx'
import { StoreProvider, useApp } from './store.tsx'

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<TodayPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/board" element={<BoardPage />} />
            <Route path="/workouts" element={<SportGate />} />
            <Route path="/more" element={<MorePage />} />
            <Route path="/growth" element={<HabitsPage />} />
            <Route path="/growth/goals" element={<GoalsCascadePage />} />
            <Route path="/growth/reflect" element={<ReflectionPage />} />
            <Route path="/growth/blog" element={<BlogPage />} />
            <Route path="/growth/review" element={<ReviewPage />} />
            <Route path="/growth/time" element={<TimePage />} />
            <Route path="/growth/why" element={<WhyPage />} />
            <Route path="/wheel" element={<WheelPage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/finance" element={<FinancePage />} />
            <Route path="/health" element={<HealthPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </StoreProvider>
  )
}

/** Раздел «Спорт» скрыт по умолчанию; данные тренировок остаются в хранилище. */
function SportGate() {
  const { state } = useApp()
  return state.settings.showSport ? <WorkoutsPage /> : <Navigate to="/settings" replace />
}
