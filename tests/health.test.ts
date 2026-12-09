import assert from 'node:assert/strict'
import test from 'node:test'
import { zipSync, Unzip, UnzipInflate } from 'fflate'
import { worth } from '../src/lib/capital.ts'
import { parseAutoExportCsv, parseAutoExportJson } from '../src/lib/health/autoexport.ts'
import { mergeHealthDays, syncHealthWeights } from '../src/lib/health/merge.ts'
import { createXmlFeeder, parseHealthXml } from '../src/lib/health/parse.ts'
import type { HealthDay } from '../src/types.ts'

const xml = `<?xml version="1.0"?>
<HealthData>
<Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="2026-12-08 09:00:00 +0300" endDate="2026-12-08 10:00:00 +0300" value="4000"/>
<Record type="HKQuantityTypeIdentifierStepCount" sourceName="Apple Watch" unit="count" startDate="2026-12-08 09:00:00 +0300" endDate="2026-12-08 18:00:00 +0300" value="3200"/>
<Record type="HKQuantityTypeIdentifierStepCount" sourceName="Apple Watch" unit="count" startDate="2026-12-08 18:00:00 +0300" endDate="2026-12-08 19:00:00 +0300" value="1800"/>
<Record type="HKQuantityTypeIdentifierHeartRate" sourceName="Apple Watch" unit="count/min" startDate="2026-12-08 12:00:00 +0300" endDate="2026-12-08 12:00:00 +0300" value="60"/>
<Record type="HKQuantityTypeIdentifierHeartRate" sourceName="Apple Watch" unit="count/min" startDate="2026-12-08 18:00:00 +0300" endDate="2026-12-08 18:00:00 +0300" value="100"/>
<Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="Apple Watch" unit="count/min" startDate="2026-12-08 08:00:00 +0300" endDate="2026-12-08 08:00:00 +0300" value="54"/>
<Record type="HKQuantityTypeIdentifierHeartRateVariabilitySDNN" sourceName="Apple Watch" unit="ms" startDate="2026-12-08 08:00:00 +0300" endDate="2026-12-08 08:00:00 +0300" value="42"/>
<Record type="HKQuantityTypeIdentifierDistanceWalkingRunning" sourceName="Apple Watch" unit="km" startDate="2026-12-08 09:00:00 +0300" endDate="2026-12-08 10:00:00 +0300" value="3.5"/>
<Record type="HKQuantityTypeIdentifierActiveEnergyBurned" sourceName="Apple Watch" unit="kcal" startDate="2026-12-08 09:00:00 +0300" endDate="2026-12-08 10:00:00 +0300" value="280"/>
<Record type="HKQuantityTypeIdentifierBasalEnergyBurned" sourceName="Apple Watch" unit="kcal" startDate="2026-12-08 00:00:00 +0300" endDate="2026-12-08 23:00:00 +0300" value="1700"/>
<Record type="HKQuantityTypeIdentifierAppleExerciseTime" sourceName="Apple Watch" unit="min" startDate="2026-12-08 09:00:00 +0300" endDate="2026-12-08 10:00:00 +0300" value="32"/>
<Record type="HKCategoryTypeIdentifierAppleStandHour" sourceName="Apple Watch" startDate="2026-12-08 09:00:00 +0300" endDate="2026-12-08 10:00:00 +0300" value="HKCategoryValueAppleStandHourStood"/>
<Record type="HKCategoryTypeIdentifierAppleStandHour" sourceName="Apple Watch" startDate="2026-12-08 10:00:00 +0300" endDate="2026-12-08 11:00:00 +0300" value="HKCategoryValueAppleStandHourStood"/>
<Record type="HKQuantityTypeIdentifierFlightsClimbed" sourceName="Apple Watch" unit="count" startDate="2026-12-08 09:00:00 +0300" endDate="2026-12-08 09:10:00 +0300" value="4"/>
<Record type="HKQuantityTypeIdentifierBodyMass" sourceName="Весы" unit="kg" startDate="2026-12-08 07:30:00 +0300" endDate="2026-12-08 07:30:00 +0300" value="83.6"/>
<Record type="HKQuantityTypeIdentifierBodyFatPercentage" sourceName="Весы" unit="%" startDate="2026-12-08 07:30:00 +0300" endDate="2026-12-08 07:30:00 +0300" value="18.4"/>
<Record type="HKQuantityTypeIdentifierBodyMassIndex" sourceName="Весы" unit="count" startDate="2026-12-08 07:30:00 +0300" endDate="2026-12-08 07:30:00 +0300" value="24.2"/>
<Record type="HKQuantityTypeIdentifierVO2Max" sourceName="Apple Watch" unit="ml/kg/min" startDate="2026-12-08 08:00:00 +0300" endDate="2026-12-08 08:00:00 +0300" value="44.5"/>
<Record type="HKQuantityTypeIdentifierRespiratoryRate" sourceName="Apple Watch" unit="count/min" startDate="2026-12-08 03:00:00 +0300" endDate="2026-12-08 03:00:00 +0300" value="14.2"/>
<Record type="HKQuantityTypeIdentifierOxygenSaturation" sourceName="Apple Watch" unit="%" startDate="2026-12-08 03:10:00 +0300" endDate="2026-12-08 03:10:00 +0300" value="0.97"/>
<Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Apple Watch" startDate="2026-12-07 23:10:00 +0300" endDate="2026-12-08 00:40:00 +0300" value="HKCategoryValueSleepAnalysisAsleepDeep"/>
<Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Apple Watch" startDate="2026-12-08 00:40:00 +0300" endDate="2026-12-08 02:10:00 +0300" value="HKCategoryValueSleepAnalysisAsleepREM"/>
<Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Apple Watch" startDate="2026-12-08 02:10:00 +0300" endDate="2026-12-08 06:10:00 +0300" value="HKCategoryValueSleepAnalysisAsleepCore"/>
<Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Apple Watch" startDate="2026-12-08 06:10:00 +0300" endDate="2026-12-08 06:30:00 +0300" value="HKCategoryValueSleepAnalysisAwake"/>
<Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Apple Watch" startDate="2026-12-07 23:00:00 +0300" endDate="2026-12-08 06:40:00 +0300" value="HKCategoryValueSleepAnalysisInBed"/>
<Workout workoutActivityType="HKWorkoutActivityTypeTraditionalStrengthTraining" duration="48" durationUnit="min" totalEnergyBurned="320" totalEnergyBurnedUnit="kcal" startDate="2026-12-08 08:02:00 +0300" endDate="2026-12-08 08:50:00 +0300">
<WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" average="128" minimum="92" maximum="154" unit="count/min"/>
</Workout>
</HealthData>`

test('поток xml режет тег пополам и склеивает день', () => {
  const accDays: HealthDay[] = []
  let steps = 0
  const feeder = createXmlFeeder({
    onRecord: (attrs) => {
      if (attrs.type === 'HKQuantityTypeIdentifierStepCount') steps += Number(attrs.value)
    },
    onWorkout: () => {},
  })
  const cut = xml.indexOf('value="3200"')
  feeder.push(xml.slice(0, cut + 4))
  feeder.push(xml.slice(cut + 4))
  feeder.finish()
  assert.equal(steps, 4000 + 3200 + 1800)
  const parsed = parseHealthXml(xml)
  const day = parsed.days.find((item) => item.date === '2026-12-08')
  assert.ok(day)
  accDays.push(day)
  assert.equal(day.steps, 5000)
  assert.equal(day.hrMin, 60)
  assert.equal(day.hrMax, 100)
  assert.equal(day.hrAvg, 80)
  assert.equal(day.restingHr, 54)
  assert.equal(day.hrv, 42)
  assert.equal(day.distanceKm, 3.5)
  assert.equal(day.activeKcal, 280)
  assert.equal(day.basalKcal, 1700)
  assert.equal(day.exerciseMin, 32)
  assert.equal(day.standHours, 2)
  assert.equal(day.flights, 4)
  assert.equal(day.weightKg, 83.6)
  assert.equal(day.bodyFatPct, 18.4)
  assert.equal(day.bmi, 24.2)
  assert.equal(day.vo2, 44.5)
  assert.equal(day.respiratory, 14.2)
  assert.equal(day.spo2, 97)
  assert.equal(day.deepHours, 1.5)
  assert.equal(day.remHours, 1.5)
  assert.equal(day.coreHours, 4)
  assert.equal(day.awakeHours, 0.33)
  assert.equal(day.bedTime, '23:00')
  assert.equal(day.wakeTime, '06:40')
  assert.equal(day.sleepHours, 7)
  assert.equal(parsed.workouts.length, 1)
  assert.equal(parsed.workouts[0]?.type, 'Силовая')
  assert.equal(parsed.workouts[0]?.durationMin, 48)
  assert.equal(parsed.workouts[0]?.kcal, 320)
  assert.equal(parsed.workouts[0]?.avgHr, 128)
})

test('zip с export.xml читается', async () => {
  const packed = zipSync({ 'apple_health_export/export.xml': new TextEncoder().encode(xml) })
  const text = await new Promise<string>((resolve, reject) => {
    let out = ''
    const decoder = new TextDecoder()
    const unzip = new Unzip()
    unzip.register(UnzipInflate)
    unzip.onfile = (file) => {
      if (!file.name.endsWith('export.xml')) {
        file.ondata = () => {}
        file.terminate()
        return
      }
      file.ondata = (error, data, final) => {
        if (error) reject(error instanceof Error ? error : new Error('zip'))
        else {
          out += decoder.decode(data, { stream: !final })
          if (final) resolve(out)
        }
      }
      file.start()
    }
    unzip.push(packed, true)
  })
  const parsed = parseHealthXml(text)
  assert.equal(parsed.days.find((day) => day.date === '2026-12-08')?.steps, 5000)
})

test('Health Auto Export JSON и CSV', () => {
  const json = parseAutoExportJson({
    data: {
      metrics: [
        {
          name: 'step_count',
          units: 'count',
          data: [
            { qty: 2000, date: '2026-12-07 10:00:00 +0300' },
            { qty: 3000, date: '2026-12-07 18:00:00 +0300' },
          ],
        },
        {
          name: 'heart_rate',
          units: 'count/min',
          data: [{ date: '2026-12-07 12:00:00 +0300', Min: 58, Avg: 72, Max: 110 }],
        },
        {
          name: 'resting_heart_rate',
          units: 'count/min',
          data: [{ qty: 55, date: '2026-12-07 08:00:00 +0300' }],
        },
        {
          name: 'sleep_analysis',
          units: 'hr',
          data: [
            {
              date: '2026-12-07 00:00:00 +0300',
              totalSleep: 7.2,
              deep: 1.4,
              rem: 1.6,
              core: 4.2,
              awake: 0.3,
              inBed: 8,
              sleepStart: '2026-12-06 23:20:00 +0300',
              sleepEnd: '2026-12-07 07:05:00 +0300',
            },
          ],
        },
      ],
      workouts: [
        {
          id: 'run-1',
          name: 'Running',
          start: '2026-12-07 07:30:00 +0300',
          end: '2026-12-07 08:05:00 +0300',
          duration: 2100,
          activeEnergy: [{ qty: 280 }],
          heartRateData: [{ qty: 140 }, { qty: 150 }],
        },
      ],
    },
  })
  const day = json.days.find((item) => item.date === '2026-12-07')
  assert.ok(day)
  assert.equal(day.steps, 5000)
  assert.equal(day.hrAvg, 72)
  assert.equal(day.hrMin, 58)
  assert.equal(day.restingHr, 55)
  assert.equal(day.sleepHours, 7.2)
  assert.equal(day.deepHours, 1.4)
  assert.equal(day.bedTime, '23:20')
  assert.equal(day.wakeTime, '07:05')
  assert.equal(json.workouts[0]?.type, 'Бег')
  assert.equal(json.workouts[0]?.durationMin, 35)
  assert.equal(json.workouts[0]?.kcal, 280)
  assert.equal(json.workouts[0]?.avgHr, 145)

  const csv = parseAutoExportCsv('Date,Qty\n2026-12-07 00:00:00 +0300,8421\n', 'step_count.csv')
  assert.equal(csv.days[0]?.steps, 8421)
})

test('повторный импорт не удваивает день и не затирает ручной вес', () => {
  const first = parseHealthXml(xml).days
  const again = mergeHealthDays(first, parseHealthXml(xml).days.map((day) => ({ ...day, steps: 5100 })))
  const day = again.find((item) => item.date === '2026-12-08')
  assert.equal(day?.steps, 5100)
  assert.equal(again.filter((item) => item.date === '2026-12-08').length, 1)
  const weights = syncHealthWeights(
    [{ id: 'hand', date: '2026-12-08', kg: 84, source: 'manual' }],
    again,
  )
  assert.equal(weights.filter((item) => item.date === '2026-12-08').length, 1)
  assert.equal(weights[0]?.kg, 84)
  assert.equal(weights[0]?.source, 'manual')
})

test('общий капитал: фонды плюс имущество минус долги', () => {
  const result = worth(500_000, [
    { id: '1', side: 'asset', category: 'property', name: 'Квартира', amount: 1_000_000, note: '' },
    { id: '2', side: 'liability', category: 'mortgage', name: 'Ипотека', amount: 400_000, note: '' },
  ])
  assert.equal(result.net, 1_100_000)
  assert.equal(result.assets, 1_500_000)
})
