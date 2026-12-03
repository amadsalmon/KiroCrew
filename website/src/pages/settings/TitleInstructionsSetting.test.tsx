import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'

const { patchConfigMock, titlePromptMock } = vi.hoisted(() => ({
  patchConfigMock: vi.fn(() => Promise.resolve({})),
  titlePromptMock: vi.fn(),
}))

vi.mock('../../api/client', () => ({
  api: {
    kirocrewConfig: () => Promise.resolve({ dashboard: { title_instructions: '' } }),
    titlePrompt: titlePromptMock,
    patchConfig: patchConfigMock,
  },
}))

import { TitleInstructionsSetting } from './TitleInstructionsSetting'

const LABEL = 'Title Instructions'
const LOAD_ERROR = 'Failed to load the title instructions'
const REFRESH_ERROR = 'The full prompt and the Title Model’s unset option could not be refreshed, so they may be out of date.'

const TITLE_PROMPT = {
  default_instructions: 'A short title.',
  max_chars: 1000,
  prompts: [
    { before: 'FIRST TITLE\n', after: '\nreply SKIP' },
    { before: 'REFRESH\n', after: '\nreply KEEP' },
  ],
  inherited_model: '',
}

beforeEach(() => {
  titlePromptMock.mockReset()
  titlePromptMock.mockResolvedValue(TITLE_PROMPT)
})

function renderSetting() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <TitleInstructionsSetting />
    </QueryClientProvider>
  )
  return qc
}

async function box() {
  return (await screen.findByLabelText(LABEL)) as HTMLTextAreaElement
}

describe('TitleInstructionsSetting', () => {
  it('previews the edited style inside both the first-title and the refresh prompt', async () => {
    renderSetting()
    const input = await box()
    expect(input.value).toBe('A short title.')
    fireEvent.change(input, { target: { value: 'Lead with the repo.' } })
    const preview = screen.getByText((_, el) => el?.tagName === 'PRE')
    expect(preview.textContent).toBe(
      'FIRST TITLE\nLead with the repo.\nreply SKIP\n\n\nREFRESH\nLead with the repo.\nreply KEEP'
    )
  })

  it('saves the style to dashboard.title_instructions', async () => {
    renderSetting()
    const input = await box()
    await waitFor(() => expect(input).toBeEnabled())
    fireEvent.change(input, { target: { value: 'Lead with the repo.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(patchConfigMock).toHaveBeenCalledWith('dashboard.title_instructions', 'Lead with the repo.')
    )
  })

  it('shows only the error when the first load fails', async () => {
    titlePromptMock.mockRejectedValue(new Error('down'))
    renderSetting()
    expect(await screen.findByText(LOAD_ERROR)).toBeInTheDocument()
    expect(screen.queryByLabelText(LABEL)).toBeNull()
  })

  it('keeps the typed draft when a later re-fetch fails', async () => {
    const qc = renderSetting()
    const input = await box()
    fireEvent.change(input, { target: { value: 'Lead with the repo.' } })
    titlePromptMock.mockRejectedValue(new Error('down'))
    await act(() => qc.invalidateQueries({ queryKey: ['title-prompt'] }))
    expect(await screen.findByText(REFRESH_ERROR)).toBeInTheDocument()
    expect(screen.queryByText(LOAD_ERROR)).toBeNull()
    expect((await box()).value).toBe('Lead with the repo.')
  })
})
