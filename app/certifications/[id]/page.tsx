'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Certification, MockQuestion, Topic } from '@/lib/types'

// ─── helpers ────────────────────────────────────────────────────────────────

function pct(n: number, total: number) {
  return total === 0 ? 0 : Math.round((n / total) * 100)
}

function importanceBadge(imp: Topic['importance']) {
  if (imp === 'high') return 'bg-red-100 text-red-700'
  if (imp === 'medium') return 'bg-amber-100 text-amber-700'
  return 'bg-gray-100 text-gray-600'
}

function resourceIcon(type: string) {
  const icons: Record<string, string> = {
    documentation: '📄',
    video: '🎬',
    book: '📖',
    course: '🎓',
    practice: '✏️',
  }
  return icons[type] ?? '🔗'
}

function difficultyColor(d: string) {
  if (d === 'hard') return 'text-red-600'
  if (d === 'medium') return 'text-amber-600'
  return 'text-green-600'
}

// ─── simple markdown renderer for prediction text ──────────────────────────

function RenderMarkdown({ text }: { text: string }) {
  const lines = text.split('\n')
  const elements: JSX.Element[] = []
  let key = 0

  for (const line of lines) {
    if (line.startsWith('## ')) {
      elements.push(<h2 key={key++} className="text-lg font-semibold text-gray-900 mt-6 mb-2">{line.slice(3)}</h2>)
    } else if (line.startsWith('# ')) {
      elements.push(<h1 key={key++} className="text-xl font-bold text-gray-900 mt-4 mb-2">{line.slice(2)}</h1>)
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      const content = line.slice(2).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      elements.push(
        <li key={key++} className="text-gray-700 leading-relaxed ml-4 list-disc"
          dangerouslySetInnerHTML={{ __html: content }} />,
      )
    } else if (line.trim() === '') {
      elements.push(<div key={key++} className="h-1" />)
    } else {
      const content = line.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      elements.push(
        <p key={key++} className="text-gray-700 leading-relaxed mb-1"
          dangerouslySetInnerHTML={{ __html: content }} />,
      )
    }
  }

  return <div>{elements}</div>
}

// ─── tab types ──────────────────────────────────────────────────────────────

type Tab = 'overview' | 'study' | 'test' | 'prediction'

// ─── main component ─────────────────────────────────────────────────────────

export default function CertificationPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()

  const [cert, setCert] = useState<Certification | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<Tab>('overview')

  // study hours logging
  const [hoursInput, setHoursInput] = useState('')
  const [savingHours, setSavingHours] = useState(false)

  // target date
  const [targetDate, setTargetDate] = useState('')
  const [savingDate, setSavingDate] = useState(false)

  // mock test
  const [testLoading, setTestLoading] = useState(false)
  const [questions, setQuestions] = useState<MockQuestion[] | null>(null)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [submitted, setSubmitted] = useState(false)
  const [startTime, setStartTime] = useState<number>(0)
  const [savingResult, setSavingResult] = useState(false)

  // prediction
  const [predicting, setPredicting] = useState(false)
  const [predictionText, setPredictionText] = useState('')
  const predRef = useRef<HTMLDivElement>(null)

  // regenerate
  const [regenerating, setRegenerating] = useState(false)

  // load cert
  const loadCert = useCallback(async () => {
    try {
      const res = await fetch(`/api/certifications/${id}`)
      if (!res.ok) { router.push('/'); return }
      const data: Certification = await res.json()
      setCert(data)
      setTargetDate(data.targetExamDate ?? '')
    } finally {
      setLoading(false)
    }
  }, [id, router])

  useEffect(() => { loadCert() }, [loadCert])

  // api helper
  async function callAction(action: string, extra: object = {}) {
    const res = await fetch(`/api/certifications/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...extra }),
    })
    if (!res.ok) throw new Error('Action failed')
    return res.json() as Promise<Certification>
  }

  // toggle topic
  async function toggleTopic(topicId: string) {
    const updated = await callAction('toggleTopic', { topicId })
    setCert(updated)
  }

  // log hours
  async function logHours() {
    const h = parseFloat(hoursInput)
    if (!h || h <= 0) return
    setSavingHours(true)
    try {
      const updated = await callAction('addStudyHours', { hours: h })
      setCert(updated)
      setHoursInput('')
    } finally {
      setSavingHours(false)
    }
  }

  // set target date
  async function saveTargetDate() {
    setSavingDate(true)
    try {
      const updated = await callAction('setTargetDate', { targetExamDate: targetDate })
      setCert(updated)
    } finally {
      setSavingDate(false)
    }
  }

  // regenerate study plan
  async function regenerateStudyPlan() {
    setRegenerating(true)
    try {
      const updated = await callAction('regenerateStudyPlan')
      setCert(updated)
    } catch {
      alert('Failed to regenerate. Try again.')
    } finally {
      setRegenerating(false)
    }
  }

  // generate mock test
  async function generateTest() {
    setTestLoading(true)
    setQuestions(null)
    setAnswers({})
    setSubmitted(false)
    try {
      const res = await fetch(`/api/certifications/${id}/mock-test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ numQuestions: 10 }),
      })
      const data = await res.json()
      setQuestions(data.questions)
      setStartTime(Date.now())
    } catch {
      alert('Failed to generate test. Try again.')
    } finally {
      setTestLoading(false)
    }
  }

  // submit test
  async function submitTest() {
    if (!questions) return
    const correct = questions.filter(q => answers[q.id] === q.correctIndex).length
    const timeTaken = Math.round((Date.now() - startTime) / 60000)
    const topicScores: Record<string, number> = {}
    for (const q of questions) {
      topicScores[q.topic] = (topicScores[q.topic] ?? 0) + (answers[q.id] === q.correctIndex ? 1 : 0)
    }

    setSubmitted(true)
    setSavingResult(true)
    try {
      await fetch(`/api/certifications/${id}/test-result`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          score: correct,
          totalQuestions: questions.length,
          timeTaken,
          topicScores,
        }),
      })
      await loadCert()
    } finally {
      setSavingResult(false)
    }
  }

  // get prediction (streaming)
  async function getPrediction() {
    setPredicting(true)
    setPredictionText('')
    try {
      const res = await fetch(`/api/certifications/${id}/prediction`)
      if (!res.body) return
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let full = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        full += decoder.decode(value, { stream: true })
        setPredictionText(full)
        predRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
      }
    } finally {
      setPredicting(false)
    }
  }

  // ─── derived stats ─────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <svg className="animate-spin h-8 w-8 text-indigo-500" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
        </svg>
      </div>
    )
  }

  if (!cert) return null

  const totalTopics = cert.studyPlan?.topics.length ?? 0
  const completedTopics = Object.values(cert.topicProgress).filter(Boolean).length
  const progressPct = pct(completedTopics, totalTopics)
  const avgScoreVal =
    cert.testResults.length > 0
      ? Math.round(
          cert.testResults.reduce((s, r) => s + (r.score / r.totalQuestions) * 100, 0) /
          cert.testResults.length,
        )
      : null
  const lastScore =
    cert.testResults.length > 0
      ? Math.round(
          (cert.testResults[cert.testResults.length - 1].score /
            cert.testResults[cert.testResults.length - 1].totalQuestions) *
            100,
        )
      : null

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'overview', label: 'Overview', icon: '📊' },
    { id: 'study', label: 'Study Plan', icon: '📚' },
    { id: 'test', label: 'Mock Tests', icon: '✏️' },
    { id: 'prediction', label: 'Prediction', icon: '🔮' },
  ]

  // ─── render ────────────────────────────────────────────────────────────────

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <button onClick={() => router.push('/')} className="text-sm text-gray-500 hover:text-gray-700 mb-3 flex items-center gap-1">
          ← Back
        </button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{cert.name}</h1>
            {cert.studyPlan && (
              <p className="text-gray-500 mt-1 text-sm">
                {cert.studyPlan.difficulty} · ~{cert.studyPlan.estimatedWeeks} weeks ·{' '}
                {cert.studyPlan.examInfo.provider}
              </p>
            )}
          </div>
          {!cert.studyPlan && (
            <button
              onClick={regenerateStudyPlan}
              disabled={regenerating}
              className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-sm font-medium px-4 py-2 rounded-lg transition-colors flex items-center gap-2"
            >
              {regenerating ? (
                <>
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  Generating…
                </>
              ) : (
                '✨ Generate Study Plan'
              )}
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 mb-6 overflow-x-auto">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all flex-1 justify-center ${
              activeTab === tab.id
                ? 'bg-white shadow-sm text-indigo-600'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            <span>{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* ── OVERVIEW TAB ──────────────────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Topics Done', value: `${completedTopics}/${totalTopics}`, sub: `${progressPct}%` },
              { label: 'Study Hours', value: cert.studyHours, sub: 'logged' },
              { label: 'Tests Taken', value: cert.testResults.length, sub: 'total' },
              { label: 'Avg Score', value: avgScoreVal !== null ? `${avgScoreVal}%` : '—', sub: lastScore !== null ? `Last: ${lastScore}%` : 'no tests yet' },
            ].map(s => (
              <div key={s.label} className="bg-white rounded-xl border border-gray-200 p-4 text-center">
                <div className="text-2xl font-bold text-gray-900">{s.value}</div>
                <div className="text-sm text-gray-500 mt-0.5">{s.label}</div>
                <div className="text-xs text-indigo-500 mt-0.5">{s.sub}</div>
              </div>
            ))}
          </div>

          {/* Progress bar */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex justify-between text-sm mb-2">
              <span className="font-medium text-gray-700">Overall Progress</span>
              <span className="text-gray-500">{progressPct}%</span>
            </div>
            <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Log study hours */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="font-semibold text-gray-900 mb-3">Log Study Session</h3>
            <div className="flex gap-3">
              <input
                type="number"
                min="0.25"
                step="0.25"
                value={hoursInput}
                onChange={e => setHoursInput(e.target.value)}
                placeholder="Hours (e.g. 1.5)"
                className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                onClick={logHours}
                disabled={savingHours || !hoursInput}
                className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
              >
                {savingHours ? 'Saving…' : 'Log Hours'}
              </button>
            </div>
          </div>

          {/* Target exam date */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="font-semibold text-gray-900 mb-3">Target Exam Date</h3>
            <div className="flex gap-3">
              <input
                type="date"
                value={targetDate}
                onChange={e => setTargetDate(e.target.value)}
                className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                onClick={saveTargetDate}
                disabled={savingDate}
                className="bg-gray-700 hover:bg-gray-800 disabled:bg-gray-400 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
              >
                {savingDate ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>

          {/* Test history */}
          {cert.testResults.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-3">Test History</h3>
              <div className="space-y-2">
                {cert.testResults
                  .slice()
                  .reverse()
                  .slice(0, 5)
                  .map((r, i) => {
                    const s = Math.round((r.score / r.totalQuestions) * 100)
                    return (
                      <div key={r.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                        <div className="text-sm">
                          <span className="text-gray-600">
                            {new Date(r.date).toLocaleDateString()}
                          </span>
                          <span className="text-gray-400 ml-2">{r.timeTaken}min</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${s >= 70 ? 'bg-green-500' : s >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                              style={{ width: `${s}%` }}
                            />
                          </div>
                          <span className={`text-sm font-semibold ${s >= 70 ? 'text-green-600' : s >= 50 ? 'text-amber-600' : 'text-red-600'}`}>
                            {s}%
                          </span>
                        </div>
                      </div>
                    )
                  })}
              </div>
            </div>
          )}

          {/* Exam registration info */}
          {cert.studyPlan?.examInfo && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-3">Exam Registration</h3>
              <div className="grid grid-cols-2 gap-3 text-sm mb-4">
                {[
                  ['Provider', cert.studyPlan.examInfo.provider],
                  ['Exam Code', cert.studyPlan.examInfo.examCode ?? 'N/A'],
                  ['Cost', cert.studyPlan.examInfo.cost],
                  ['Duration', cert.studyPlan.examInfo.duration],
                  ['Passing Score', cert.studyPlan.examInfo.passingScore],
                  ['Validity', cert.studyPlan.examInfo.validityPeriod],
                ].map(([k, v]) => (
                  <div key={k}>
                    <span className="text-gray-500">{k}: </span>
                    <span className="font-medium text-gray-800">{v}</span>
                  </div>
                ))}
              </div>
              {cert.studyPlan.examInfo.registrationUrl && (
                <a
                  href={cert.studyPlan.examInfo.registrationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
                >
                  Register for Exam →
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── STUDY PLAN TAB ────────────────────────────────────────────────── */}
      {activeTab === 'study' && (
        <div className="space-y-5">
          {!cert.studyPlan ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <div className="text-4xl mb-3">📋</div>
              <p className="text-gray-600 mb-4">No study plan yet.</p>
              <button
                onClick={regenerateStudyPlan}
                disabled={regenerating}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-5 py-2 rounded-lg transition-colors"
              >
                {regenerating ? 'Generating (20-30s)…' : 'Generate Study Plan'}
              </button>
            </div>
          ) : (
            <>
              {/* Overview */}
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <p className="text-gray-700 leading-relaxed">{cert.studyPlan.overview}</p>
                <div className="flex flex-wrap gap-3 mt-4 text-sm">
                  <span className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full">
                    {cert.studyPlan.difficulty}
                  </span>
                  <span className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full">
                    ~{cert.studyPlan.estimatedWeeks} weeks
                  </span>
                  <span className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full">
                    {cert.studyPlan.topics.reduce((s, t) => s + t.estimatedHours, 0)}h total
                  </span>
                </div>
              </div>

              {/* Topics checklist */}
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-gray-900">
                    Topics ({completedTopics}/{totalTopics} completed)
                  </h3>
                  <div className="text-sm text-indigo-600 font-medium">{progressPct}%</div>
                </div>
                <div className="space-y-2">
                  {cert.studyPlan.topics.map(topic => {
                    const done = !!cert.topicProgress[topic.id]
                    return (
                      <div
                        key={topic.id}
                        onClick={() => toggleTopic(topic.id)}
                        className={`flex items-start gap-3 p-3 rounded-lg cursor-pointer transition-all ${
                          done ? 'bg-green-50 border border-green-200' : 'bg-gray-50 hover:bg-gray-100 border border-transparent'
                        }`}
                      >
                        <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
                          done ? 'bg-green-500 border-green-500' : 'border-gray-300'
                        }`}>
                          {done && <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`font-medium text-sm ${done ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                              {topic.name}
                            </span>
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${importanceBadge(topic.importance)}`}>
                              {topic.importance}
                            </span>
                            <span className="text-xs text-gray-400">{topic.estimatedHours}h</span>
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{topic.description}</p>
                          {topic.subtopics.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {topic.subtopics.map(s => (
                                <span key={s} className="text-xs bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded-full">
                                  {s}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Resources */}
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <h3 className="font-semibold text-gray-900 mb-4">Study Resources</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {cert.studyPlan.resources.map((r, i) => (
                    <div key={i} className="border border-gray-200 rounded-lg p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <span className="text-lg">{resourceIcon(r.type)}</span>
                          <div>
                            {r.url ? (
                              <a
                                href={r.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm font-medium text-indigo-600 hover:underline"
                              >
                                {r.title}
                              </a>
                            ) : (
                              <span className="text-sm font-medium text-gray-800">{r.title}</span>
                            )}
                            <p className="text-xs text-gray-500 mt-0.5">{r.description}</p>
                          </div>
                        </div>
                        <span className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${r.isFree ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                          {r.isFree ? 'Free' : 'Paid'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── MOCK TEST TAB ─────────────────────────────────────────────────── */}
      {activeTab === 'test' && (
        <div>
          {!questions && !testLoading && (
            <div className="text-center py-10">
              <div className="text-5xl mb-4">✏️</div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Ready for a Practice Test?</h3>
              <p className="text-gray-500 mb-6 max-w-sm mx-auto">
                Claude will generate 10 realistic exam-style questions covering the full topic range.
              </p>
              <button
                onClick={generateTest}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-8 py-3 rounded-xl transition-colors"
              >
                Generate 10-Question Test
              </button>
            </div>
          )}

          {testLoading && (
            <div className="text-center py-16">
              <svg className="animate-spin h-10 w-10 text-indigo-500 mx-auto mb-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              <p className="text-gray-500">Generating exam-style questions…</p>
            </div>
          )}

          {questions && (
            <div className="space-y-5">
              {/* Score banner (after submit) */}
              {submitted && (() => {
                const correct = questions.filter(q => answers[q.id] === q.correctIndex).length
                const scorePct = pct(correct, questions.length)
                return (
                  <div className={`rounded-xl p-5 text-center ${scorePct >= 70 ? 'bg-green-50 border border-green-200' : 'bg-amber-50 border border-amber-200'}`}>
                    <div className="text-3xl font-bold mb-1">{scorePct}%</div>
                    <div className="text-sm text-gray-600">
                      {correct}/{questions.length} correct ·{' '}
                      {scorePct >= 80 ? '🎉 Excellent!' : scorePct >= 70 ? '✅ Passing score' : '📚 Keep studying'}
                    </div>
                    <button
                      onClick={generateTest}
                      className="mt-3 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-5 py-2 rounded-lg transition-colors"
                    >
                      Take Another Test
                    </button>
                  </div>
                )
              })()}

              {/* Questions */}
              {questions.map((q, qi) => {
                const selected = answers[q.id]
                const isCorrect = selected === q.correctIndex
                return (
                  <div
                    key={q.id}
                    className={`bg-white rounded-xl border p-5 ${
                      submitted
                        ? isCorrect
                          ? 'border-green-200'
                          : selected !== undefined
                            ? 'border-red-200'
                            : 'border-gray-200'
                        : 'border-gray-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <p className="font-medium text-gray-900 leading-relaxed">
                        <span className="text-gray-400 mr-2">Q{qi + 1}.</span>
                        {q.question}
                      </p>
                      <span className={`text-xs flex-shrink-0 ${difficultyColor(q.difficulty)}`}>
                        {q.difficulty}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {q.options.map((opt, oi) => {
                        let cls = 'border-gray-200 text-gray-700 hover:border-indigo-300'
                        if (!submitted) {
                          if (selected === oi) cls = 'border-indigo-500 bg-indigo-50 text-indigo-700'
                        } else {
                          if (oi === q.correctIndex) cls = 'border-green-500 bg-green-50 text-green-800'
                          else if (selected === oi) cls = 'border-red-400 bg-red-50 text-red-700'
                          else cls = 'border-gray-200 text-gray-400'
                        }
                        return (
                          <button
                            key={oi}
                            onClick={() => !submitted && setAnswers(a => ({ ...a, [q.id]: oi }))}
                            disabled={submitted}
                            className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-all ${cls}`}
                          >
                            <span className="font-medium mr-2">{['A', 'B', 'C', 'D'][oi]}.</span>
                            {opt}
                          </button>
                        )
                      })}
                    </div>

                    {submitted && (
                      <div className="mt-3 p-3 bg-blue-50 rounded-lg text-sm text-blue-800">
                        <span className="font-medium">Explanation: </span>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                )
              })}

              {!submitted && (
                <button
                  onClick={submitTest}
                  disabled={Object.keys(answers).length < questions.length || savingResult}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-medium py-3 rounded-xl transition-colors"
                >
                  {savingResult ? 'Saving…' : `Submit Test (${Object.keys(answers).length}/${questions.length} answered)`}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── PREDICTION TAB ────────────────────────────────────────────────── */}
      {activeTab === 'prediction' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="font-semibold text-gray-900 mb-1">AI Exam Readiness Prediction</h3>
            <p className="text-sm text-gray-500 mb-4">
              Claude analyzes your topic completion, test scores, and study hours to give a
              personalized readiness assessment and recommended exam date.
            </p>

            <div className="grid grid-cols-3 gap-3 mb-5 text-center text-sm">
              <div className="bg-gray-50 rounded-lg p-3">
                <div className="text-xl font-bold text-gray-800">{progressPct}%</div>
                <div className="text-gray-500">Topics done</div>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <div className="text-xl font-bold text-gray-800">{avgScoreVal !== null ? `${avgScoreVal}%` : '—'}</div>
                <div className="text-gray-500">Avg score</div>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <div className="text-xl font-bold text-gray-800">{cert.studyHours}h</div>
                <div className="text-gray-500">Study hours</div>
              </div>
            </div>

            <button
              onClick={getPrediction}
              disabled={predicting}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-medium px-6 py-2.5 rounded-lg transition-colors flex items-center gap-2"
            >
              {predicting ? (
                <>
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  Analyzing…
                </>
              ) : predictionText ? (
                '🔄 Re-run Prediction'
              ) : (
                '🔮 Get AI Prediction'
              )}
            </button>
          </div>

          {predictionText && (
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <RenderMarkdown text={predictionText} />
              <div ref={predRef} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
