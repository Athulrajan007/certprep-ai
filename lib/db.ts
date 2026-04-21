import fs from 'fs'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'
import { Certification, TestResult } from './types'

const DATA_DIR = path.join(process.cwd(), 'data')
const DB_FILE = path.join(DATA_DIR, 'certifications.json')

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
  if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, '[]', 'utf-8')
}

function readDB(): Certification[] {
  ensureDataDir()
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'))
}

function writeDB(data: Certification[]) {
  ensureDataDir()
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8')
}

export function getAllCertifications(): Certification[] {
  return readDB()
}

export function getCertification(id: string): Certification | null {
  return readDB().find(c => c.id === id) ?? null
}

export function createCertification(name: string): Certification {
  const certs = readDB()
  const cert: Certification = {
    id: uuidv4(),
    name,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    studyPlan: null,
    testResults: [],
    studyHours: 0,
    topicProgress: {},
    status: 'active',
  }
  certs.push(cert)
  writeDB(certs)
  return cert
}

export function updateCertification(id: string, updates: Partial<Certification>): Certification | null {
  const certs = readDB()
  const idx = certs.findIndex(c => c.id === id)
  if (idx === -1) return null
  certs[idx] = { ...certs[idx], ...updates, updatedAt: new Date().toISOString() }
  writeDB(certs)
  return certs[idx]
}

export function addTestResult(certId: string, result: Omit<TestResult, 'id' | 'date'>): TestResult | null {
  const certs = readDB()
  const cert = certs.find(c => c.id === certId)
  if (!cert) return null
  const newResult: TestResult = {
    ...result,
    id: uuidv4(),
    date: new Date().toISOString(),
  }
  cert.testResults.push(newResult)
  cert.updatedAt = new Date().toISOString()
  writeDB(certs)
  return newResult
}
