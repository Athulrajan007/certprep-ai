'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

const POPULAR = [
  'AWS Solutions Architect Associate',
  'AWS Cloud Practitioner',
  'Google Cloud Professional Cloud Architect',
  'Microsoft Azure Fundamentals (AZ-900)',
  'CompTIA Security+',
  'Certified Kubernetes Administrator (CKA)',
  'HashiCorp Terraform Associate',
  'Google Associate Cloud Engineer',
]

export default function NewCertificationPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return

    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/certifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      })

      if (!res.ok) throw new Error('Failed to create certification')
      const cert = await res.json()
      router.push(`/certifications/${cert.id}`)
    } catch (err) {
      setError('Something went wrong. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="max-w-xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Add Certification</h1>
        <p className="text-gray-500 mt-1">
          Claude will generate a comprehensive study plan, including topics, resources, and exam
          info.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Certification Name
        </label>
        <input
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="e.g. AWS Solutions Architect Associate"
          className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent mb-4"
          disabled={loading}
          autoFocus
        />

        {error && <p className="text-red-500 text-sm mb-4">{error}</p>}

        <button
          type="submit"
          disabled={!name.trim() || loading}
          className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-medium py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              Generating study plan (15–30s)…
            </>
          ) : (
            'Create & Generate Study Plan'
          )}
        </button>
      </form>

      <div className="mt-6">
        <p className="text-sm font-medium text-gray-600 mb-3">Popular certifications:</p>
        <div className="flex flex-wrap gap-2">
          {POPULAR.map(c => (
            <button
              key={c}
              onClick={() => setName(c)}
              disabled={loading}
              className="text-xs bg-white border border-gray-200 hover:border-indigo-300 hover:text-indigo-600 px-3 py-1.5 rounded-full transition-colors"
            >
              {c}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
