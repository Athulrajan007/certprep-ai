import { NextRequest, NextResponse } from 'next/server'
import { getCertification } from '@/lib/db'
import { generateMockTest } from '@/lib/claude'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const cert = getCertification(id)
    if (!cert) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    const body = await request.json().catch(() => ({}))
    const numQuestions = body.numQuestions ?? 10

    const topics = cert.studyPlan?.topics.map(t => t.name) ?? [cert.name]
    const questions = await generateMockTest(cert.name, topics, numQuestions)

    return NextResponse.json({ questions })
  } catch (err) {
    console.error('Mock test generation error:', err)
    return NextResponse.json({ error: 'Failed to generate test' }, { status: 500 })
  }
}
