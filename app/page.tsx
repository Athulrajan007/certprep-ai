import Link from 'next/link'
import { getAllCertifications } from '@/lib/db'
import { Certification } from '@/lib/types'

function progressPercent(cert: Certification): number {
  const total = cert.studyPlan?.topics.length ?? 0
  if (total === 0) return 0
  const done = Object.values(cert.topicProgress).filter(Boolean).length
  return Math.round((done / total) * 100)
}

function avgScore(cert: Certification): number | null {
  if (cert.testResults.length === 0) return null
  const avg =
    cert.testResults.reduce((sum, r) => sum + (r.score / r.totalQuestions) * 100, 0) /
    cert.testResults.length
  return Math.round(avg)
}

function statusColor(status: Certification['status']) {
  if (status === 'completed') return 'bg-green-100 text-green-700'
  if (status === 'paused') return 'bg-amber-100 text-amber-700'
  return 'bg-indigo-100 text-indigo-700'
}

function importanceColor(pct: number) {
  if (pct >= 70) return 'bg-green-500'
  if (pct >= 40) return 'bg-amber-500'
  return 'bg-indigo-500'
}

export default function Dashboard() {
  const certs = getAllCertifications()

  if (certs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="text-6xl mb-6">🎯</div>
        <h1 className="text-3xl font-bold text-gray-900 mb-3">Start Your Certification Journey</h1>
        <p className="text-gray-500 mb-8 max-w-md">
          Add a certification to get an AI-generated study plan, practice tests, and personalized
          readiness predictions.
        </p>
        <Link
          href="/certifications/new"
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-8 py-3 rounded-xl transition-colors text-lg"
        >
          Add Your First Certification
        </Link>
      </div>
    )
  }

  const totalHours = certs.reduce((s, c) => s + c.studyHours, 0)
  const totalTests = certs.reduce((s, c) => s + c.testResults.length, 0)

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Certifications</h1>
          <p className="text-gray-500 mt-1">
            {certs.length} cert{certs.length !== 1 ? 's' : ''} · {totalHours}h studied ·{' '}
            {totalTests} tests taken
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {certs.map(cert => {
          const progress = progressPercent(cert)
          const score = avgScore(cert)
          return (
            <Link
              key={cert.id}
              href={`/certifications/${cert.id}`}
              className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md hover:border-indigo-200 transition-all group"
            >
              <div className="flex items-start justify-between mb-3">
                <h2 className="font-semibold text-gray-900 group-hover:text-indigo-600 transition-colors leading-tight pr-2">
                  {cert.name}
                </h2>
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${statusColor(cert.status)}`}
                >
                  {cert.status}
                </span>
              </div>

              {cert.studyPlan && (
                <p className="text-sm text-gray-500 mb-4 line-clamp-2">{cert.studyPlan.overview}</p>
              )}

              <div className="mb-3">
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-500">Topics completed</span>
                  <span className="font-medium text-gray-700">{progress}%</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${importanceColor(progress)}`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-4 text-sm text-gray-500">
                <span>⏱ {cert.studyHours}h studied</span>
                {score !== null && <span>📊 {score}% avg score</span>}
                {cert.studyPlan && (
                  <span>📚 {cert.studyPlan.topics.length} topics</span>
                )}
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
