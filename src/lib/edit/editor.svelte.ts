import type { DistributiveOmit, Edit } from '../types'

export type Tool = 'select' | 'fixText' | 'addText' | 'sign' | 'erase'

const HISTORY_CAP = 100

export const editor = $state<{
  tool: Tool
  page: number
  edits: Edit[]
  selectedId: string | null
  fileName: string
  original: Uint8Array | null
}>({ tool: 'select', page: 0, edits: [], selectedId: null, fileName: '', original: null })

const history = $state<{ past: Edit[][]; future: Edit[][] }>({ past: [], future: [] })

let counter = 0
const newId = () => `e${Date.now().toString(36)}${(counter++).toString(36)}`

function snapshot(): Edit[] {
  return structuredClone($state.snapshot(editor.edits)) as Edit[]
}

function commit(next: Edit[]) {
  history.past.push(snapshot())
  if (history.past.length > HISTORY_CAP) history.past.shift()
  history.future = []
  editor.edits = next
}

export function addEdit(e: DistributiveOmit<Edit, 'id'>): string {
  const id = newId()
  commit([...snapshot(), { ...e, id } as Edit])
  return id
}

/** Remove and add edits as one undo step (e.g. retyping a multi-line selection). Returns the new ids. */
export function replaceEdits(removeIds: string[], add: DistributiveOmit<Edit, 'id'>[]): string[] {
  const ids = add.map(() => newId())
  const drop = new Set(removeIds)
  commit([...snapshot().filter((e) => !drop.has(e.id)), ...add.map((e, i) => ({ ...e, id: ids[i] }) as Edit)])
  if (editor.selectedId && drop.has(editor.selectedId)) editor.selectedId = null
  return ids
}

export function updateEdit(id: string, patch: Partial<Edit>): void {
  commit(snapshot().map((e) => (e.id === id ? ({ ...e, ...patch, id } as Edit) : e)))
}

export function removeEdit(id: string): void {
  commit(snapshot().filter((e) => e.id !== id))
  if (editor.selectedId === id) editor.selectedId = null
}

export function undo(): void {
  const prev = history.past.pop()
  if (!prev) return
  history.future.push(snapshot())
  editor.edits = prev
  if (editor.selectedId && !prev.some((e) => e.id === editor.selectedId)) editor.selectedId = null
}

export function redo(): void {
  const next = history.future.pop()
  if (!next) return
  history.past.push(snapshot())
  editor.edits = next
}

export const canUndo = () => history.past.length > 0
export const canRedo = () => history.future.length > 0

export function resetEditor(fileName: string, original: Uint8Array): void {
  editor.tool = 'select'
  editor.page = 0
  editor.edits = []
  editor.selectedId = null
  editor.fileName = fileName
  editor.original = original
  history.past = []
  history.future = []
}
