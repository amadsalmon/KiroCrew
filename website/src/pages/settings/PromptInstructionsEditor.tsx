/**
 * A Settings row that edits the instructions part of a model prompt.
 *
 * The text box shows the saved instructions, or the built-in ones while none are
 * saved, so the user always edits real text. Saving stores `''` when the text is
 * the built-in one (or blank), so an unedited setting keeps following the
 * built-in text as it changes. Reset to default only puts the built-in text back
 * in the box; Save commits it like any other edit. "See the full prompt" shows the
 * whole prompt with the text box's instructions in place, the fixed parts included.
 */
import { useId, useState } from 'react'
import { SettingsField } from '../../components/settings'
import { Btn } from '../../components/ui'
import { i18nT } from '../../i18n/t'

export interface PromptInstructionsEditorProps {
  label: string
  hint?: string
  /** The saved instructions; `''` means the built-in ones. */
  value: string
  /** The built-in instructions. */
  defaultText: string
  /** The whole prompt with `instructions` in place, for the read-only view. */
  buildPreview: (instructions: string) => string
  /** Stores the instructions; `''` restores the built-in ones. */
  onSave: (value: string) => void
  maxLength: number
  disabled?: boolean
  /** A save is in flight. */
  busy?: boolean
  /** Backend config key this row writes. */
  configKey?: string
}

/** What to store for `text`: `''` when it says nothing the built-in text does not. */
function storedValue(text: string, defaultText: string): string {
  return text === defaultText || !text.trim() ? '' : text
}

export function PromptInstructionsEditor({
  label, hint, value, defaultText, buildPreview, onSave, maxLength, disabled, busy, configKey,
}: PromptInstructionsEditorProps) {
  const controlId = useId()
  const shown = value || defaultText
  const [draft, setDraft] = useState(shown)
  const [syncedShown, setSyncedShown] = useState(shown)
  // True once the user changes the box, until the box takes a saved value again.
  const [edited, setEdited] = useState(false)
  // What the box shows once the save the user last started lands; null after
  // any later edit, so that save landing no longer counts as taking the box.
  const [submittedShown, setSubmittedShown] = useState<string | null>(null)
  // A new saved value replaces the box only while the user has not edited it,
  // or when it is the text of their own save with nothing typed since. A save
  // landing, or another window's save, never overwrites what the user typed.
  if (shown !== syncedShown) {
    setSyncedShown(shown)
    if (!edited || shown === submittedShown) {
      setDraft(shown)
      setEdited(false)
      setSubmittedShown(null)
    }
  }

  const stored = storedValue(draft, defaultText)
  const edit = (text: string) => {
    setDraft(text)
    setEdited(true)
    setSubmittedShown(null)
  }
  const save = () => {
    setSubmittedShown(stored || defaultText)
    onSave(stored)
  }

  return (
    <SettingsField label={label} hint={hint} configKey={configKey} controlId={controlId}>
      <textarea
        id={controlId}
        value={draft}
        onChange={e => edit(e.target.value)}
        maxLength={maxLength}
        aria-label={label}
        disabled={disabled}
        rows={12}
        spellCheck={false}
        className="w-full rounded border border-border bg-bg px-2 py-1 font-mono text-[12px] text-text focus-visible:border-accent focus:outline-hidden resize-y flex-none"
      />
      <div className="flex items-center gap-2">
        <Btn primary onClick={save} disabled={disabled || stored === value} busy={busy}>
          {i18nT('pages.settings.promptInstructionsEditor.save')}
        </Btn>
        <Btn onClick={() => edit(defaultText)} disabled={disabled || busy || draft === defaultText}>
          {i18nT('pages.settings.promptInstructionsEditor.reset_to_default')}
        </Btn>
      </div>
      <details className="text-[12px]">
        <summary className="cursor-pointer text-accent hover:underline w-fit">
          {i18nT('pages.settings.promptInstructionsEditor.see_the_full_prompt')}
        </summary>
        <pre className="mt-2 p-2.5 bg-card rounded-md border border-border max-h-80 overflow-y-auto whitespace-pre-wrap break-words font-mono text-text">
          {buildPreview(stored ? draft : defaultText)}
        </pre>
      </details>
    </SettingsField>
  )
}
