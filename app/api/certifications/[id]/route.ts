import { NextRequest, NextResponse } from 'next/server'
import { getCertification, updateCertification } from '@/lib/db'
import { generateStudyPlan } from '@/lib/claude'

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const cert = getCertification(id)
  if (!cert) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(cert)
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const cert = getCertification(id)
    if (!cert) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    const body = await request.json()
    const { action } = body

    if (action === 'toggleTopic') {
      const { topicId } = body
      const topicProgress = { ...cert.topicProgress, [topicId]: !cert.topicProgress[topicId] }
      const updated = updateCertification(id, { topicProgress })
      return NextResponse.json(updated)
    }

    if (action === 'addStudyHours') {
      const { hours } = body
      const studyHours = cert.studyHours + Number(hours)
      const updated = updateCertification(id, { studyHours })
      return NextResponse.json(updated)
    }

    if (action === 'setTargetDate') {
      const { targetExamDate } = body
      const updated = updateCertification(id, { targetExamDate })
      return NextResponse.json(updated)
    }

    if (action === 'setStatus') {
      const { status } = body
      const updated = updateCertification(id, { status })
      return NextResponse.json(updated)
    }

    if (action === 'regenerateStudyPlan') {
      const studyPlan = await generateStudyPlan(cert.name)
      const updated = updateCertification(id, { studyPlan })
      return NextResponse.json(updated)
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  } catch (err) {
    return NextResponse.json({ error: 'Update failed' }, { status: 500 })
  }
}
