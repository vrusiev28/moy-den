import { Unzip, UnzipInflate, UnzipPassThrough } from 'fflate'
import { parseAutoExportCsv, parseAutoExportJson } from '../lib/health/autoexport.ts'
import { HealthAccumulator, createXmlFeeder } from '../lib/health/parse.ts'
import { addMonths } from '../lib/dates.ts'

type Request = { file: File; months: number | null }

self.onmessage = (event: MessageEvent<Request>) => {
  void run(event.data).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Не удалось прочитать файл'
    self.postMessage({ type: 'error', message })
  })
}

async function run({ file, months }: Request): Promise<void> {
  const today = new Date()
  const iso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' }).format(today)
  const cutoff = months == null ? null : addMonths(iso, -months)
  const name = file.name.toLowerCase()
  if (name.endsWith('.zip') || file.type.includes('zip')) {
    const result = await readZip(file, cutoff)
    self.postMessage({ type: 'done', ...result })
    return
  }
  const head = await file.slice(0, 400).text()
  if (name.endsWith('.xml') || head.includes('<HealthData') || head.includes('<Record ')) {
    const result = await readXml(file, cutoff)
    self.postMessage({ type: 'done', ...result })
    return
  }
  if (name.endsWith('.json') || head.trim().startsWith('{') || head.trim().startsWith('[')) {
    const parsed = parseAutoExportJson(JSON.parse(await file.text()), cutoff)
    self.postMessage({ type: 'done', ...parsed })
    return
  }
  const parsed = parseAutoExportCsv(await file.text(), file.name, cutoff)
  if (parsed.days.length === 0 && parsed.workouts.length === 0) {
    self.postMessage({ type: 'error', message: 'В файле не нашлось знакомых показателей. Нужен экспорт Apple Health или Health Auto Export.' })
    return
  }
  self.postMessage({ type: 'done', ...parsed })
}

async function readXml(file: File, cutoff: string | null): Promise<{ days: ReturnType<HealthAccumulator['finish']>['days']; workouts: ReturnType<HealthAccumulator['finish']>['workouts'] }> {
  const acc = new HealthAccumulator(cutoff)
  const feeder = createXmlFeeder({
    onRecord: (attrs) => {
      acc.addRecord(attrs)
      if (acc.records % 20000 === 0) self.postMessage({ type: 'progress', records: acc.records })
    },
    onWorkout: (attrs, inner) => acc.addWorkout(attrs, inner),
  })
  const reader = file.stream().getReader()
  const decoder = new TextDecoder('utf-8')
  while (true) {
    const { done, value } = await reader.read()
        feeder.push(decoder.decode(value ?? new Uint8Array(), { stream: !done }))
    if (done) break
  }
  feeder.finish()
  return acc.finish()
}

function readZip(file: File, cutoff: string | null): Promise<{ days: ReturnType<HealthAccumulator['finish']>['days']; workouts: ReturnType<HealthAccumulator['finish']>['workouts'] }> {
  const acc = new HealthAccumulator(cutoff)
  const feeder = createXmlFeeder({
    onRecord: (attrs) => {
      acc.addRecord(attrs)
      if (acc.records % 20000 === 0) self.postMessage({ type: 'progress', records: acc.records })
    },
    onWorkout: (attrs, inner) => acc.addWorkout(attrs, inner),
  })
  const decoder = new TextDecoder('utf-8')
  let found = false
  return new Promise((resolve, reject) => {
    const unzip = new Unzip()
    unzip.register(UnzipInflate)
    unzip.register(UnzipPassThrough)
    unzip.onfile = (entry) => {
      if (!entry.name.endsWith('export.xml')) {
        entry.ondata = () => {}
        entry.terminate()
        return
      }
      found = true
      entry.ondata = (error, data, final) => {
        if (error) {
          reject(error instanceof Error ? error : new Error('Архив повреждён'))
          return
        }
        feeder.push(decoder.decode(data, { stream: !final }))
        if (final) {
          feeder.finish()
          resolve(acc.finish())
        }
      }
      entry.start()
    }
    const reader = file.stream().getReader()
    const pump = async () => {
      while (true) {
        const { done, value } = await reader.read()
        unzip.push(value ?? new Uint8Array(), done)
        if (done) break
      }
      if (!found) reject(new Error('В архиве нет apple_health_export/export.xml'))
    }
    pump().catch(reject)
  })
}
