import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { SettingField, Settings, SettingsRequest } from '@/api/types'
import { fail, mockApi, ok, renderWithProviders, sessionAs } from '@/test/utils'
import { SettingsForm } from './SettingsForm'
import { SettingsPage } from './SettingsPage'

const field = (key: string, unit: SettingField['unit'], inherited: number, override: number | null = null): SettingField => ({
  key,
  unit,
  per_server: key.startsWith('alerts.') && !key.includes('hysteresis'),
  value: override ?? inherited,
  inherited,
  override,
})

const settings: Settings = {
  fields: [
    field('monitoring.collect_interval', 'seconds', 60),
    field('alerts.cpu.warning', 'percent', 85),
    field('alerts.cpu.critical', 'percent', 95),
    field('retention.metrics', 'seconds', 2592000, 604800), // 7 days instead of the file's 30
  ],
  updated_at: '2026-12-01T10:00:00Z',
  updated_by: 'Bruno',
}

function setup(put: (body: SettingsRequest) => ReturnType<typeof ok> | ReturnType<typeof fail>, profile: 'admin' | 'operator' = 'admin') {
  const puts: SettingsRequest[] = []
  mockApi({
    'GET /auth/session': () => ok(sessionAs(profile)),
    'GET /settings': () => ok(settings),
    'PUT /settings': (body) => {
      puts.push(body as SettingsRequest)
      return put(body as SettingsRequest)
    },
  })
  renderWithProviders(<SettingsPage />, '/settings')
  return { puts, user: userEvent.setup() }
}

describe('Configurações gerais', () => {
  it('saves what changed with the version it was based on, keeping the other overrides', async () => {
    const { puts, user } = setup(() => ok({ ...settings, updated_at: '2026-12-01T11:00:00Z' }))
    const interval = await screen.findByLabelText('Intervalo de coleta')
    expect(screen.getByLabelText('Métricas')).toHaveValue(7)

    await user.clear(interval)
    await user.type(interval, '120')
    expect(screen.getByText('1 alteração não salva.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() => expect(puts).toHaveLength(1))
    expect(puts[0]).toEqual({
      overrides: {
        'monitoring.collect_interval': 120,
        'alerts.cpu.warning': null,
        'alerts.cpu.critical': null,
        'retention.metrics': 604800,
      },
      expected_updated_at: '2026-12-01T10:00:00Z',
    })
    expect(await screen.findByText('Nenhuma alteração.')).toBeInTheDocument()
  })

  it('turns a flag off with a switch and saves it as 0', async () => {
    const save = vi.fn(async () => undefined)
    const user = userEvent.setup()
    render(
      <SettingsForm
        settings={{ fields: [field('docker.alerts.unhealthy', 'flag', 1)], updated_at: '2026-12-01T10:00:00Z', updated_by: 'Bruno' }}
        inherited="padrão do arquivo"
        own="Alterado"
        canEdit
        save={save}
      />,
    )
    const flag = screen.getByRole('switch', { name: 'Alertar quando o health check falhar' })
    expect(flag).toBeChecked()
    expect(screen.getByText(/Padrão do arquivo: ligado/)).toBeInTheDocument()

    await user.click(flag)
    expect(flag).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith({ overrides: { 'docker.alerts.unhealthy': 0 }, expected_updated_at: '2026-12-01T10:00:00Z' }),
    )
  })

  describe('SSH connection of the collections', () => {
    const connection = (maxAge: number | null = null): Settings => ({
      fields: [
        field('monitoring.persistent_connections', 'flag', 0),
        field('monitoring.collect_interval', 'seconds', 60),
        field('monitoring.connect_timeout', 'seconds', 10),
        field('monitoring.command_timeout', 'seconds', 20),
        field('monitoring.keepalive_interval', 'seconds', 15),
        field('monitoring.connection_max_age', 'seconds', 3600, maxAge),
      ],
      updated_at: '2026-12-01T10:00:00Z',
      updated_by: 'Bruno',
    })
    const renderForm = (s: Settings) => {
      const save = vi.fn(async () => undefined)
      render(<SettingsForm settings={s} inherited="padrão do arquivo" own="Alterado" canEdit save={save} />)
      return { save, user: userEvent.setup() }
    }
    const mode = () => screen.getByRole('group', { name: 'Conexão SSH das coletas' })

    it('chooses the persistent connection and edits its parameters, shown only then', async () => {
      const { save, user } = renderForm(connection())
      expect(within(mode()).getByRole('button', { name: 'Uma por coleta' })).toHaveAttribute('aria-pressed', 'true')
      expect(mode()).toHaveAccessibleDescription(expect.stringContaining('Cada coleta abre uma conexão'))
      expect(screen.getByLabelText('Intervalo de coleta')).toHaveAccessibleDescription(expect.stringContaining('soma dos tempos limite'))
      expect(screen.queryByLabelText('Verificar a conexão aberta a cada')).not.toBeInTheDocument()
      expect(screen.queryByLabelText('Renovar a conexão a cada')).not.toBeInTheDocument()

      await user.click(within(mode()).getByRole('button', { name: 'Persistente' }))
      expect(mode()).toHaveAccessibleDescription(expect.stringContaining('mantém uma conexão aberta'))
      expect(screen.getByLabelText('Intervalo de coleta')).toHaveAccessibleDescription(expect.stringContaining('Maior que o tempo limite de comando'))
      expect(screen.getByLabelText('Renovar a conexão a cada')).toHaveValue(60)
      const keepalive = screen.getByLabelText('Verificar a conexão aberta a cada')
      await user.clear(keepalive)
      await user.type(keepalive, '30')
      await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

      await waitFor(() =>
        expect(save).toHaveBeenCalledWith({
          overrides: {
            'monitoring.persistent_connections': 1,
            'monitoring.collect_interval': null,
            'monitoring.connect_timeout': null,
            'monitoring.command_timeout': null,
            'monitoring.keepalive_interval': 30,
            'monitoring.connection_max_age': null,
          },
          expected_updated_at: '2026-12-01T10:00:00Z',
        }),
      )
    })

    it('leaves the hidden parameters as they are when the mode goes back', async () => {
      const { save, user } = renderForm(connection(7200))
      await user.click(within(mode()).getByRole('button', { name: 'Persistente' }))
      const keepalive = screen.getByLabelText('Verificar a conexão aberta a cada')
      await user.clear(keepalive)
      await user.type(keepalive, '1') // out of bounds, then hidden: neither checked nor saved
      await user.click(within(mode()).getByRole('button', { name: 'Uma por coleta' }))
      expect(screen.getByText('Nenhuma alteração.')).toBeInTheDocument()

      const interval = screen.getByLabelText('Intervalo de coleta')
      await user.clear(interval)
      await user.type(interval, '30')
      await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
      await waitFor(() =>
        expect(save).toHaveBeenCalledWith({
          overrides: {
            'monitoring.persistent_connections': null,
            'monitoring.collect_interval': 30,
            'monitoring.connect_timeout': null,
            'monitoring.command_timeout': null,
            'monitoring.keepalive_interval': null,
            'monitoring.connection_max_age': 7200,
          },
          expected_updated_at: '2026-12-01T10:00:00Z',
        }),
      )
    })
  })

  it('checks bounds before saving and points to the field', async () => {
    const { puts, user } = setup(() => ok(settings))
    const interval = await screen.findByLabelText('Intervalo de coleta')
    await user.clear(interval)
    await user.type(interval, '4')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(interval).toHaveAttribute('aria-invalid', 'true')
    expect(interval).toHaveAccessibleDescription(expect.stringContaining('Use de 5 a 86.400 s'))
    await waitFor(() => expect(interval).toHaveFocus())
    expect(puts).toHaveLength(0)
  })

  it('shows the API’s field errors in Portuguese next to the field', async () => {
    const { user } = setup(() =>
      fail(400, [{ code: 'invalid_field', message: 'must be below the critical level', details: { field: 'alerts.cpu.warning' } }]),
    )
    const warning = await screen.findByLabelText('CPU: alerta')
    await user.clear(warning)
    await user.type(warning, '97')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(await screen.findByText('Deve ser menor que o nível crítico')).toBeInTheDocument()
    expect(warning).toHaveAttribute('aria-invalid', 'true')
  })

  it('refuses to undo a change saved by someone else and lets the user start over', async () => {
    const { user } = setup(() => fail(409, [{ code: 'ERR_SETTINGS_CHANGED', message: 'changed' }]))
    const interval = await screen.findByLabelText('Intervalo de coleta')
    await user.clear(interval)
    await user.type(interval, '120')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('Alterado por outra pessoa enquanto você editava')).toBeInTheDocument()
    expect(interval).toHaveValue(120) // the edit is kept
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled()
    await user.click(within(alert).getByRole('button', { name: 'Descartar minhas alterações' }))
    expect(interval).toHaveValue(60)
  })

  it('restores the file default of a field', async () => {
    const { puts, user } = setup(() => ok(settings))
    await user.click(await screen.findByRole('button', { name: 'Usar o padrão do arquivo em Métricas' }))
    expect(screen.getByLabelText('Métricas')).toHaveValue(30)
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(puts[0]?.overrides['retention.metrics']).toBeNull())
  })

  it('shows operators the values without letting them change', async () => {
    setup(() => ok(settings), 'operator')
    expect(await screen.findByLabelText('Intervalo de coleta')).toHaveAttribute('readonly')
    expect(screen.queryByRole('button', { name: 'Salvar alterações' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Auditoria' })).not.toBeInTheDocument()
  })
})

describe('SettingsForm', () => {
  const recorder = () => {
    const saved: SettingsRequest[] = []
    return { saved, save: async (req: SettingsRequest) => void saved.push(req) }
  }

  describe('server exceptions', () => {
    const server: Settings = {
      fields: [
        field('alerts.cpu.warning', 'percent', 85),
        field('alerts.cpu.critical', 'percent', 95),
        field('alerts.disk.warning', 'percent', 90, 90), // an exception that now equals the global value
        field('alerts.disk.critical', 'percent', 95, 95),
      ],
      updated_at: '2026-12-01T10:00:00Z',
      updated_by: 'Bruno',
    }

    it('saves an edited level with its pair and keeps the untouched exceptions', async () => {
      const { saved, save } = recorder()
      const user = userEvent.setup()
      render(<SettingsForm settings={server} inherited="valor global" own="Exceção" canEdit pairs save={save} />)
      const warning = screen.getByLabelText('CPU: alerta')
      await user.clear(warning)
      await user.type(warning, '70')
      await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

      await waitFor(() => expect(saved).toHaveLength(1))
      expect(saved[0].overrides).toEqual({
        'alerts.cpu.warning': 70,
        'alerts.cpu.critical': 95,
        'alerts.disk.warning': 90,
        'alerts.disk.critical': 95,
      })
    })

    it('removes a whole pair, even one equal to the global values', async () => {
      const { saved, save } = recorder()
      const user = userEvent.setup()
      render(<SettingsForm settings={server} inherited="valor global" own="Exceção" canEdit pairs save={save} />)
      await user.click(screen.getAllByRole('button', { name: 'Usar o valor global em Disco (alerta e crítico)' })[0])
      expect(screen.getByText('2 alterações não salvas.')).toBeInTheDocument()
      await waitFor(() => expect(screen.getByLabelText('Disco: alerta')).toHaveFocus()) // moved on the next frame
      await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

      await waitFor(() => expect(saved).toHaveLength(1))
      expect(saved[0].overrides).toEqual({
        'alerts.cpu.warning': null,
        'alerts.cpu.critical': null,
        'alerts.disk.warning': null,
        'alerts.disk.critical': null,
      })
    })
  })

  it('shows saved values that are not in use, so a save can fix them', () => {
    const stored = { ...field('monitoring.collect_interval', 'seconds', 60, 25), value: 60 } // refused at startup
    render(<SettingsForm settings={{ fields: [stored], updated_at: '2026-12-01T10:00:00Z', updated_by: 'Bruno', problem: 'collect_interval: refused at startup' }} inherited="padrão do arquivo" own="Alterado" canEdit save={async () => {}} />)
    expect(screen.getByLabelText('Intervalo de coleta')).toHaveValue(25)
  })

  it('asks the API to refuse the first save of a scope if someone else saved first', async () => {
    const { saved, save } = recorder()
    const user = userEvent.setup()
    render(<SettingsForm settings={{ fields: [field('alerts.cpu.warning', 'percent', 85), field('alerts.cpu.critical', 'percent', 95)], updated_at: null, updated_by: '' }} inherited="valor global" own="Exceção" canEdit pairs save={save} />)
    await user.clear(screen.getByLabelText('CPU: alerta'))
    await user.type(screen.getByLabelText('CPU: alerta'), '80')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(saved[0]?.expected_updated_at).toBe('0001-01-01T00:00:00Z'))
  })

  it('sends one request however many times Save is pressed', async () => {
    let calls = 0
    const user = userEvent.setup()
    render(<SettingsForm settings={settings} inherited="padrão do arquivo" own="Alterado" canEdit save={() => (calls++, new Promise(() => {}))} />)
    await user.clear(screen.getByLabelText('Intervalo de coleta'))
    await user.type(screen.getByLabelText('Intervalo de coleta'), '120')
    const button = screen.getByRole('button', { name: 'Salvar alterações' })
    await user.click(button)
    await user.click(screen.getByRole('button', { name: 'Salvando…' }))
    await user.keyboard('{Enter}')
    expect(calls).toBe(1)
  })

  it('warns, without saving, when someone else saved while the user was editing', async () => {
    const user = userEvent.setup()
    const props = { inherited: 'padrão do arquivo', own: 'Alterado', canEdit: true, save: async () => {} }
    const view = render(<SettingsForm settings={settings} {...props} />)
    await user.clear(screen.getByLabelText('Intervalo de coleta'))
    await user.type(screen.getByLabelText('Intervalo de coleta'), '120')

    view.rerender(<SettingsForm settings={{ ...settings, updated_at: '2026-12-01T11:00:00Z', updated_by: 'Carla' }} {...props} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Carla salvou')
    expect(screen.getByLabelText('Intervalo de coleta')).toHaveValue(120)
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled()
  })
})
