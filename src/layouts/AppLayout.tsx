import clsx from 'clsx'
import { NavLink, Outlet } from 'react-router-dom'
import { NOME_PRODUTO } from '../config/produto'
import { ITENS_NAV } from './navegacao'

function Marca() {
  return (
    <div className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="size-8" />
      <span className="text-base font-semibold tracking-tight">{NOME_PRODUTO}</span>
    </div>
  )
}

export function AppLayout() {
  return (
    <div className="flex h-full">
      {/* Menu lateral: tablet deitado e computador */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="px-5 py-5">
          <Marca />
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 px-3" aria-label="Principal">
          {ITENS_NAV.map(({ para, rotulo, icone: Icone }) => (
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
              <Icone className="size-[18px]" aria-hidden />
              {rotulo}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-200 px-5 py-4 text-xs text-slate-500">Versão de desenvolvimento</div>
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
          aria-label="Principal"
        >
          {ITENS_NAV.filter((i) => i.noCelular).map(({ para, rotulo, icone: Icone }) => (
            <NavLink
              key={para}
              to={para}
              end={para === '/'}
              className={({ isActive }) =>
                clsx(
                  'flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium',
                  isActive ? 'text-brand' : 'text-slate-500',
                )
              }
            >
              <Icone className="size-5" aria-hidden />
              {rotulo}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}
