import { fireEvent, render, screen } from '@testing-library/react'
import { PromptInstructionsEditor, type PromptInstructionsEditorProps } from './PromptInstructionsEditor'

const DEFAULT_TEXT = '## Rules\n1. Keep the intent.'
const FRAMING = 'FIXED FRAMING\n\n'
const LABEL = 'Instructions'

function editor(props: Pick<PromptInstructionsEditorProps, 'value' | 'onSave'> & { busy?: boolean }) {
  return (
    <PromptInstructionsEditor
      label={LABEL}
      defaultText={DEFAULT_TEXT}
      buildPreview={instructions => FRAMING + instructions}
      maxLength={4000}
      {...props}
    />
  )
}

function renderEditor(value = '') {
  const onSave = vi.fn()
  const view = render(editor({ value, onSave }))
  const rerender = (next: string, busy = false) => view.rerender(editor({ value: next, onSave, busy }))
  return { onSave, rerender, box: screen.getByLabelText(LABEL) as HTMLTextAreaElement }
}

const saveButton = () => screen.getByRole('button', { name: 'Save' })
const resetButton = () => screen.getByRole('button', { name: 'Reset to default' })
const preview = () => screen.getByText((_, el) => el?.tagName === 'PRE')

describe('PromptInstructionsEditor', () => {
  it('shows the built-in text while nothing is saved', () => {
    const { box } = renderEditor()
    expect(box.value).toBe(DEFAULT_TEXT)
    expect(saveButton()).toBeDisabled()
    expect(resetButton()).toBeDisabled()
  })

  it('saves edited text as written', () => {
    const { box, onSave } = renderEditor()
    fireEvent.change(box, { target: { value: 'One short paragraph.' } })
    fireEvent.click(saveButton())
    expect(onSave).toHaveBeenCalledWith('One short paragraph.')
  })

  it.each([
    ['the built-in text', DEFAULT_TEXT],
    ['blank text', '  \n'],
  ])('saves %s as empty, so the built-in text keeps applying', (_, text) => {
    const { box, onSave } = renderEditor('Custom rules.')
    fireEvent.change(box, { target: { value: text } })
    fireEvent.click(saveButton())
    expect(onSave).toHaveBeenCalledWith('')
  })

  it('resets only the box, and Save then stores empty', () => {
    const { box, onSave } = renderEditor('Custom rules.')
    fireEvent.click(resetButton())
    expect(box.value).toBe(DEFAULT_TEXT)
    expect(onSave).not.toHaveBeenCalled()
    fireEvent.click(saveButton())
    expect(onSave).toHaveBeenCalledWith('')
  })

  it('keeps Reset off while a save is in flight', () => {
    const { rerender } = renderEditor('Custom rules.')
    rerender('Custom rules.', true)
    expect(resetButton()).toBeDisabled()
  })

  it('keeps text typed while a save lands', () => {
    const { box, rerender } = renderEditor('Old rules.')
    fireEvent.change(box, { target: { value: 'Saved rules.' } })
    fireEvent.click(saveButton())
    fireEvent.change(box, { target: { value: 'Newer rules.' } })
    rerender('Saved rules.')
    expect(box.value).toBe('Newer rules.')
  })

  it('keeps an edit back to the old saved text while a save lands', () => {
    const { box, rerender } = renderEditor('Old rules.')
    fireEvent.change(box, { target: { value: 'Saved rules.' } })
    fireEvent.click(saveButton())
    fireEvent.change(box, { target: { value: 'Old rules.' } })
    rerender('Saved rules.')
    expect(box.value).toBe('Old rules.')
    expect(saveButton()).toBeEnabled()
  })

  it('takes its own save when it lands, then follows later saved values again', () => {
    const { box, rerender } = renderEditor('Old rules.')
    fireEvent.change(box, { target: { value: 'Saved rules.' } })
    fireEvent.click(saveButton())
    rerender('Saved rules.')
    expect(box.value).toBe('Saved rules.')
    expect(saveButton()).toBeDisabled()
    rerender('Rules from another window.')
    expect(box.value).toBe('Rules from another window.')
  })

  it('follows a new saved value while the box is unedited', () => {
    const { box, rerender } = renderEditor('Old rules.')
    rerender('Rules from another window.')
    expect(box.value).toBe('Rules from another window.')
  })

  it('previews the fixed framing with the instructions in the box', () => {
    const { box } = renderEditor()
    expect(preview().textContent).toBe(FRAMING + DEFAULT_TEXT)
    fireEvent.change(box, { target: { value: 'One short paragraph.' } })
    expect(preview().textContent).toBe(FRAMING + 'One short paragraph.')
  })
})
