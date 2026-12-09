import clsx from 'clsx'
import { LogOut } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { sair } from '../auth/autenticacao'
import { useUsuario } from '../auth/AuthProvider'
import { useClinica } from '../clinica/ClinicaProvider'
import { MarcaProduto } from '../components/MarcaProduto'
import { visualPersonalizado } from '../config/produto'
import { useFechamentoAutomatico } from '../financeiro/fechamentoAutomatico'
import { useT } from '../i18n'
import { EM_SIMULACAO } from '../lib/firebase'
import { ITENS_NAV } from './navegacao'

/** Topo do menu: marca do app (Essencial) ou logo e nome da clínica (Personalizado). */
function Marca() {
  const { clinica } = useClinica()
  if (visualPersonalizado(clinica)) {
    return (
      <div className="flex min-w-0 items-center gap-2.5">
        {clinica.logoUrl ? (
          <span className="flex h-9 max-w-28 shrink-0 items-center rounded-lg px-1.5">
            <img src={clinica.logoUrl} alt="" className="max-h-7 max-w-full object-contain" />
          </span>
        ) : (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand text-sm font-semibold text-on-brand" aria-hidden>
            {clinica.nome.trim().charAt(0).toUpperCase()}
          </span>
        )}
        <span className="truncate text-base font-semibold tracking-tight text-slate-900">{clinica.nome}</span>
      </div>
    )
  }
  return (
    <div className="min-w-0">
      <MarcaProduto />
      <div className="mt-1 truncate pl-[42px] text-xs text-slate-500">{clinica.nome}</div>
    </div>
  )
}

function Rodape() {
  const usuario = useUsuario()
  const t = useT()
  return (
    <div className="flex items-center gap-2 border-t border-slate-200 px-4 py-3">
      <div className="min-w-0 flex-1 text-xs">
        <div className="truncate font-medium text-slate-800">{usuario.displayName ?? usuario.email}</div>
        <div className="truncate text-slate-500">{EM_SIMULACAO ? t.comum.modoTeste : usuario.email}</div>
      </div>
      <button onClick={() => sair()} title={t.comum.acoes.sair} aria-label={t.comum.acoes.sair} className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
        <LogOut className="size-4" />
      </button>
    </div>
  )
}

export function AppLayout() {
  useFechamentoAutomatico()
  const t = useT()
  const { membro } = useClinica()
  const itens = ITENS_NAV.filter((i) => !i.soDono || membro.papel === 'dono')
  return (
    <div className="flex h-full">
      {/* Menu lateral: tablet deitado e computador */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="px-5 py-5">
          <Marca />
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 px-3" aria-label={t.comum.nav.principal}>
          {itens.map(({ para, chave, icone: Icone }) => (
            <NavLink
              key={para}
              to={para}
              end={para === '/'}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive ? 'bg-brand-soft text-brand-strong' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icone className={clsx('size-[18px]', isActive ? 'text-brand-texto' : 'text-slate-400')} aria-hidden />
                  {t.comum.nav[chave]}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <Rodape />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topo: celular e tablet em pé */}
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <Marca />
        </header>

        <main className="flex-1 overflow-y-auto pb-24 lg:pb-0">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <Outlet />
          </div>
        </main>

        {/* Barra inferior: celular e tablet em pé */}
        <nav
          className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
          aria-label={t.comum.nav.principal}
        >
          {itens.filter((i) => i.noCelular).map(({ para, chave, icone: Icone }) => (
            <NavLink
              key={para}
              to={para}
              end={para === '/'}
              className={({ isActive }) =>
                clsx('flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium', isActive ? 'text-brand-texto' : 'text-slate-500')
              }
            >
              <Icone className="size-5" aria-hidden />
              {t.comum.nav[chave]}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}
