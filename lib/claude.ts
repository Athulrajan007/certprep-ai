import Anthropic from '@anthropic-ai/sdk'
import { StudyPlan, MockQuestion } from './types'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

function extractJSON(text: string): unknown {
  const cleaned = text.replace(/^```(?:json)?\n?/m, '').replace(/\n?```$/m, '').trim()
  return JSON.parse(cleaned)
}

export async function generateStudyPlan(certificationName: string): Promise<StudyPlan> {
  const response = await client.messages.create({
    model: 'claude-opus-4-7',
    max_tokens: 8000,
    thinking: { type: 'adaptive' },
    system: [
      {
        type: 'text',
        text: 'You are an expert certification preparation assistant with deep knowledge of IT, cloud, security, and professional certifications. You create accurate, comprehensive study plans tailored to each certification.',
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [
      {
        role: 'user',
        content: `Create a comprehensive study plan for the "${certificationName}" certification.

Return ONLY a JSON object with this exact structure (no markdown, no extra text):
{
  "overview": "2-3 sentence description of what this cert validates and who it's for",
  "difficulty": "Beginner|Intermediate|Advanced|Expert",
  "estimatedWeeks": <number 4-24>,
  "topics": [
    {
      "id": "topic_1",
      "name": "Topic Name",
      "description": "1-2 sentence description of this topic area",
      "importance": "high|medium|low",
      "estimatedHours": <number>,
      "subtopics": ["Subtopic 1", "Subtopic 2", "Subtopic 3"]
    }
  ],
  "resources": [
    {
      "title": "Resource Title",
      "type": "documentation|video|book|course|practice",
      "description": "Brief description of this resource",
      "url": "https://example.com or null if unknown",
      "isFree": true|false
    }
  ],
  "examInfo": {
    "provider": "Exam provider name (e.g. AWS, Microsoft, CompTIA)",
    "examCode": "EXAM-CODE or null",
    "duration": "X hours Y minutes",
    "passingScore": "X% or X/Y",
    "registrationUrl": "https://... or null",
    "cost": "$XXX USD",
    "format": "Multiple choice, scenario-based, etc.",
    "prerequisites": ["Prerequisite 1", "Prerequisite 2"],
    "validityPeriod": "X years or does not expire"
  }
}

Include 6-12 topics and 5-8 resources. Be accurate for well-known certifications.`,
      },
    ],
  })

  const textBlock = response.content.find(b => b.type === 'text')
  if (!textBlock || textBlock.type !== 'text') throw new Error('No text response from Claude')
  return extractJSON(textBlock.text) as StudyPlan
}

export async function generateMockTest(
  certificationName: string,
  topics: string[],
  numQuestions = 10,
): Promise<MockQuestion[]> {
  const topicList = topics.slice(0, 8).join(', ')

  const response = await client.messages.create({
    model: 'claude-opus-4-7',
    max_tokens: 6000,
    system: [
      {
        type: 'text',
        text: 'You are an expert at creating realistic certification exam practice questions. Your questions mirror the actual exam format, difficulty, and style. You include detailed explanations for every answer.',
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [
      {
        role: 'user',
        content: `Create ${numQuestions} realistic practice questions for the "${certificationName}" certification.
Cover these topic areas: ${topicList}.

Return ONLY a JSON array (no markdown, no extra text):
[
  {
    "id": "q_1",
    "question": "Full question text here, possibly with a scenario?",
    "options": ["Option A text", "Option B text", "Option C text", "Option D text"],
    "correctIndex": 0,
    "explanation": "Detailed explanation of why the correct answer is right and why others are wrong",
    "topic": "Exact topic name from the list above",
    "difficulty": "easy|medium|hard"
  }
]

Mix difficulties: ~20% easy, ~50% medium, ~30% hard. Use scenario-based questions where appropriate.`,
      },
    ],
  })

  const textBlock = response.content.find(b => b.type === 'text')
  if (!textBlock || textBlock.type !== 'text') throw new Error('No text response from Claude')
  return extractJSON(textBlock.text) as MockQuestion[]
}

export async function streamReadinessPrediction(
  certificationName: string,
  completedPercent: number,
  averageScore: number,
  totalStudyHours: number,
  recentScores: number[],
): Promise<ReadableStream<Uint8Array>> {
  const scoresTrend =
    recentScores.length >= 2
      ? recentScores[recentScores.length - 1] > recentScores[0]
        ? 'improving'
        : recentScores[recentScores.length - 1] < recentScores[0]
          ? 'declining'
          : 'stable'
      : 'not enough data'

  const encoder = new TextEncoder()

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const stream = client.messages.stream({
          model: 'claude-opus-4-7',
          max_tokens: 2000,
          thinking: { type: 'adaptive' },
          system: 'You are an expert certification coach who gives precise, data-driven readiness assessments. You are honest about gaps while being motivating. Use markdown formatting with headers and bullet points.',
          messages: [
            {
              role: 'user',
              content: `Analyze this student's readiness for the "${certificationName}" certification:

**Progress Data:**
- Topics completed: ${completedPercent.toFixed(1)}%
- Average mock test score: ${averageScore > 0 ? averageScore.toFixed(1) + '%' : 'No tests taken yet'}
- Total study hours logged: ${totalStudyHours}
- Recent test scores: ${recentScores.length > 0 ? recentScores.map(s => s + '%').join(' → ') : 'None yet'}
- Score trend: ${scoresTrend}

Provide a detailed assessment with these sections:

## Overall Readiness Score
Give a score out of 100 with a brief justification.

## Recommended Exam Date
Based on current progress, recommend a specific timeframe (e.g., "In approximately 3-4 weeks") and explain why.

## Current Strengths
What is going well in their preparation?

## Key Gaps to Address
What needs the most work before the exam?

## 2-Week Action Plan
Specific, prioritized steps to maximize exam readiness.

## Success Probability
If they took the exam today vs after completing the action plan.`,
            },
          ],
        })

        for await (const event of stream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            controller.enqueue(encoder.encode(event.delta.text))
          }
        }
      } finally {
        controller.close()
      }
    },
  })
}
