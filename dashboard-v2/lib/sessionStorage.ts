// Shared session storage for API endpoints
import { SessionRecord } from '@/types/session'

// Simple in-memory storage for demo
export const sessions = new Map<string, SessionRecord>()

// Helper functions
export function getSession(sessionId: string): SessionRecord | undefined {
  return sessions.get(sessionId)
}

export function setSession(sessionId: string, session: SessionRecord): void {
  sessions.set(sessionId, session)
}

export function getAllSessions(): SessionRecord[] {
  return Array.from(sessions.values())
}

export function deleteSession(sessionId: string): boolean {
  return sessions.delete(sessionId)
}
