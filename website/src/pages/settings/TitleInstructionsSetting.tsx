/**
 * Settings ▸ Chat ▸ Sessions ▸ Title Instructions (`dashboard.title_instructions`).
 *
 * The built-in instructions, both title prompts around them and the length cap come
 * from the gateway, so the browser holds no copy of the prompt. The titler reads
 * the setting on every call, so a save applies to the next title.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import ErrorNotice from '../../components/ErrorNotice'
import { i18nT } from '../../i18n/t'
import { type KirocrewConfigShape, TITLE_INSTRUCTIONS_PATH } from './chatPanelOptions'
import { PromptInstructionsEditor } from './PromptInstructionsEditor'

/** Blank lines between the first-title prompt and the refresh prompt in the preview. */
const PROMPT_SEPARATOR = '\n\n\n'

export function TitleInstructionsSetting() {
  const qc = useQueryClient()
  const config = useQuery<KirocrewConfigShape>({
    queryKey: ['kirocrewConfig'],
    queryFn: () => api.kirocrewConfig(),
  })
  const prompt = useQuery({
    queryKey: ['title-prompt'],
    queryFn: () => api.titlePrompt(),
  })
  const save = useMutation({
    mutationFn: (value: string) => api.patchConfig(TITLE_INSTRUCTIONS_PATH, value),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['kirocrewConfig'] }),
  })

  // Only a first load with nothing cached replaces the editor. A failed re-read
  // keeps it mounted with its draft, since the built-in text and the cap do not
  // change while the gateway runs; the notice below says the full prompt (which
  // follows the UI language) and the Title Model's unset option may be out of date.
  if (!prompt.data) {
    return prompt.isError ? (
      <ErrorNotice
        variant="inline"
        message={i18nT('pages.settings.chatPanel.failed_to_load_title_instructions')}
        askAgent
      />
    ) : null
  }
  const { prompts, default_instructions: defaultInstructions, max_chars: maxChars } = prompt.data
  return (
    <>
      <PromptInstructionsEditor
        label={i18nT('pages.settings.chatPanel.title_instructions')}
        hint={i18nT('pages.settings.chatPanel.title_instructions_hint')}
        value={config.data?.dashboard?.title_instructions ?? ''}
        defaultText={defaultInstructions}
        buildPreview={instructions => prompts.map(p => p.before + instructions + p.after).join(PROMPT_SEPARATOR)}
        onSave={value => save.mutate(value)}
        maxLength={maxChars}
        disabled={!config.data}
        busy={save.isPending}
        configKey="dashboard.title_instructions"
      />
      {/* No hand-off on either notice: the edited text may be an unsaved draft
          in the box, and leaving the page to ask the agent would discard it. */}
      <ErrorNotice
        variant="inline"
        message={prompt.isError ? i18nT('pages.settings.chatPanel.title_prompt_refresh_failed') : null}
      />
      <ErrorNotice
        variant="inline"
        message={save.isError ? i18nT('pages.settings.chatPanel.failed_to_save_title_instructions') : null}
      />
    </>
  )
}
