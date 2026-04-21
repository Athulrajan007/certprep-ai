import { NextRequest, NextResponse } from 'next/server'
import { getAllCertifications, createCertification, updateCertification } from '@/lib/db'
import { generateStudyPlan } from '@/lib/claude'

export async function GET() {
  try {
    const certs = getAllCertifications()
    return NextResponse.json(certs)
  } catch (err) {
    return NextResponse.json({ error: 'Failed to load certifications' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { name } = await request.json()
    if (!name?.trim()) {
      return NextResponse.json({ error: 'Certification name is required' }, { status: 400 })
    }

    const cert = createCertification(name.trim())

    // Generate study plan with Claude (may take 15-30s)
    try {
      const studyPlan = await generateStudyPlan(name.trim())
      const updated = updateCertification(cert.id, { studyPlan })
      return NextResponse.json(updated)
    } catch (aiErr) {
      console.error('Study plan generation failed:', aiErr)
      // Return cert without study plan — user can retry from the detail page
      return NextResponse.json(cert)
    }
  } catch (err) {
    return NextResponse.json({ error: 'Failed to create certification' }, { status: 500 })
  }
}
