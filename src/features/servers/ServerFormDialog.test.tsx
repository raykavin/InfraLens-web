import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Button } from '@/components/ui/button'
import { fail, mockApi, ok, renderWithProviders } from '@/test/utils'
import { ServerFormDialog } from './ServerFormDialog'

const emptyCredentials = ok({ data: [], total: 0, page: 1, per_page: 100, total_pages: 0, has_next: false, has_prev: false })

describe('ServerFormDialog', () => {
  it('shows backend field errors next to the fields', async () => {
    mockApi({
      'POST /credentials/search': () => emptyCredentials,
      'POST /servers': () => fail(400, [{ code: 'invalid_field', message: 'Host inválido', details: { field: 'host' } }]),
    })
    const user = userEvent.setup()
    renderWithProviders(<ServerFormDialog trigger={<Button>Novo</Button>} />)

    await user.click(screen.getByRole('button', { name: 'Novo' }))
    await user.type(screen.getByLabelText('Nome'), 'web-01')
    await user.type(screen.getByLabelText('Host ou IP'), 'bad host')
    await user.type(screen.getByLabelText(/Usuário de monitoramento/), 'monitor')
    expect(screen.getByLabelText('Porta SSH')).toHaveValue(4412)
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    const host = screen.getByLabelText('Host ou IP')
    expect(await screen.findByText('Host inválido')).toBeInTheDocument()
    expect(host).toHaveAttribute('aria-invalid', 'true')
    expect(host).toHaveAccessibleDescription('Host inválido')
  })

  it('submits once while the request is pending and sends parsed tags', async () => {
    let release: () => void = () => {}
    const bodies: unknown[] = []
    mockApi({
      'POST /credentials/search': () => emptyCredentials,
      'POST /servers': (body) => {
        bodies.push(body)
        return new Promise((resolve) => {
          release = () => resolve(ok({ id: 1 }))
        })
      },
    })
    const user = userEvent.setup()
    renderWithProviders(<ServerFormDialog trigger={<Button>Novo</Button>} />)

    await user.click(screen.getByRole('button', { name: 'Novo' }))
    await user.type(screen.getByLabelText('Nome'), 'web-01')
    await user.type(screen.getByLabelText('Host ou IP'), '10.0.0.5')
    await user.type(screen.getByLabelText(/Usuário de monitoramento/), 'monitor')
    await user.type(screen.getByLabelText('Tags'), 'prod, db ,')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    const saving = await screen.findByRole('button', { name: 'Salvando…' })
    expect(saving).toBeDisabled()
    await user.click(saving)
    expect(bodies).toHaveLength(1)
    expect(bodies[0]).toMatchObject({ name: 'web-01', host: '10.0.0.5', port: 4412, tags: ['prod', 'db'], credential_id: null })
    release()
  })
})
