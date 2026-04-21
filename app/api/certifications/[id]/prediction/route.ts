import { NextRequest } from 'next/server'
import { getCertification } from '@/lib/db'
import { streamReadinessPrediction } from '@/lib/claude'

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const cert = getCertification(id)
  if (!cert) return new Response('Not found', { status: 404 })

  const totalTopics = cert.studyPlan?.topics.length ?? 0
  const completedTopics = Object.values(cert.topicProgress).filter(Boolean).length
  const completedPercent = totalTopics > 0 ? (completedTopics / totalTopics) * 100 : 0

  const avgScore =
    cert.testResults.length > 0
      ? cert.testResults.reduce((sum, r) => sum + (r.score / r.totalQuestions) * 100, 0) /
        cert.testResults.length
      : 0

  const recentScores = cert.testResults
    .slice(-5)
    .map(r => Math.round((r.score / r.totalQuestions) * 100))

  const stream = await streamReadinessPrediction(
    cert.name,
    completedPercent,
    avgScore,
    cert.studyHours,
    recentScores,
  )

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Transfer-Encoding': 'chunked',
      'X-Accel-Buffering': 'no',
    },
  })
}
