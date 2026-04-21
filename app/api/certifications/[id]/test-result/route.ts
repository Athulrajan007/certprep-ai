import { NextRequest, NextResponse } from 'next/server'
import { getCertification, addTestResult } from '@/lib/db'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const cert = getCertification(id)
    if (!cert) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    const { score, totalQuestions, timeTaken, topicScores } = await request.json()

    const result = addTestResult(id, {
      score,
      totalQuestions,
      timeTaken,
      topicScores: topicScores ?? {},
    })

    return NextResponse.json({ result })
  } catch (err) {
    return NextResponse.json({ error: 'Failed to save result' }, { status: 500 })
  }
}
