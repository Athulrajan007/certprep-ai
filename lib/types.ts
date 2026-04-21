export interface Certification {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  studyPlan: StudyPlan | null
  testResults: TestResult[]
  studyHours: number
  topicProgress: Record<string, boolean>
  status: 'active' | 'completed' | 'paused'
  targetExamDate?: string
}

export interface StudyPlan {
  overview: string
  difficulty: string
  estimatedWeeks: number
  topics: Topic[]
  resources: Resource[]
  examInfo: ExamInfo
}

export interface Topic {
  id: string
  name: string
  description: string
  importance: 'high' | 'medium' | 'low'
  estimatedHours: number
  subtopics: string[]
}

export interface Resource {
  title: string
  type: 'documentation' | 'video' | 'book' | 'course' | 'practice'
  description: string
  url?: string
  isFree: boolean
}

export interface ExamInfo {
  provider: string
  examCode?: string
  duration: string
  passingScore: string
  registrationUrl?: string
  cost: string
  format: string
  prerequisites: string[]
  validityPeriod: string
}

export interface TestResult {
  id: string
  date: string
  score: number
  totalQuestions: number
  timeTaken: number
  topicScores: Record<string, number>
}

export interface MockQuestion {
  id: string
  question: string
  options: string[]
  correctIndex: number
  explanation: string
  topic: string
  difficulty: 'easy' | 'medium' | 'hard'
}
