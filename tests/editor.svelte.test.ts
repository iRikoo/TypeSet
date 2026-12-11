import { beforeEach, describe, expect, it } from 'vitest'
import {
  addEdit, replaceEdits, canRedo, canUndo, editor, redo, removeEdit, resetEditor, undo, updateEdit,
} from '../src/lib/edit/editor.svelte'

const text = () => ({
  type: 'addText' as const, page: 0, rect: { x: 1, y: 2, w: 3, h: 4 }, text: 'Hi',
  size: 12, color: [0, 0, 0] as [number, number, number], font: 'Helvetica' as const,
})

describe('editor store', () => {
  beforeEach(() => resetEditor('a.pdf', new Uint8Array([1])))

  it('adds, updates and removes', () => {
    const id = addEdit(text())
    expect(editor.edits).toHaveLength(1)
    expect(editor.edits[0].id).toBe(id)
    updateEdit(id, { text: 'Bye' } as never)
    expect((editor.edits[0] as { text: string }).text).toBe('Bye')
    removeEdit(id)
    expect(editor.edits).toHaveLength(0)
  })

  it('undoes and redoes', () => {
    addEdit(text()); addEdit(text())
    undo()
    expect(editor.edits).toHaveLength(1)
    redo()
    expect(editor.edits).toHaveLength(2)
  })

  it('clears redo after a new edit', () => {
    addEdit(text()); addEdit(text()); undo()
    expect(canRedo()).toBe(true)
    addEdit(text())
    expect(canRedo()).toBe(false)
  })

  it('caps history at 100 steps', () => {
    for (let i = 0; i < 101; i++) addEdit(text())
    for (let i = 0; i < 101; i++) undo()
    expect(editor.edits).toHaveLength(1)
  })

  it('replaces edits in one undo step', () => {
    const a = addEdit(text())
    const ids = replaceEdits([a], [text(), text()])
    expect(editor.edits.map((e) => e.id)).toEqual(ids)
    undo()
    expect(editor.edits.map((e) => e.id)).toEqual([a])
  })

  it('reset empties edits and history', () => {
    addEdit(text())
    resetEditor('b.pdf', new Uint8Array([2]))
    expect(editor.edits).toHaveLength(0)
    expect(canUndo()).toBe(false)
    expect(editor.fileName).toBe('b.pdf')
  })
})
