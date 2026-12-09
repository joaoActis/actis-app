import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { Portao } from './auth/Portao'
import { IdiomaProvider } from './i18n'
import { AbaAvaliacoes } from './pages/avaliacoes/AbaAvaliacoes'
import { FormAvaliacao } from './pages/avaliacoes/FormAvaliacao'
import { Biblioteca } from './pages/biblioteca/Biblioteca'
import { Equipe } from './pages/equipe/Equipe'
import { Configuracoes } from './pages/Configuracoes'
import { Financeiro } from './pages/financeiro/Financeiro'
import { Agenda } from './pages/agenda/Agenda'
import { PaginaSessao } from './pages/agenda/PaginaSessao'
import { Inicio } from './pages/Inicio'
import { Relatorios } from './pages/Paginas'
import { AbaEvolucoes, AbaPlanejamento } from './pages/pacientes/AbasSessoes'
import { AbaCarga, AbaDor } from './pages/pacientes/AbasMonitoramento'
import { FormPaciente } from './pages/pacientes/FormPaciente'
import { ListaPacientes } from './pages/pacientes/ListaPacientes'
import { AbaFinanceiroPaciente } from './pages/pacientes/AbaFinanceiro'
import { AbaResumo, PerfilPaciente } from './pages/pacientes/PerfilPaciente'

const router = createBrowserRouter([
  {
    element: <Portao />,
    children: [
      { path: '/', element: <Inicio /> },
      { path: '/agenda', element: <Agenda /> },
      { path: '/agenda/sessoes/:sessaoId', element: <PaginaSessao /> },
      { path: '/pacientes', element: <ListaPacientes /> },
      { path: '/pacientes/novo', element: <FormPaciente /> },
      { path: '/pacientes/:pacienteId/editar', element: <FormPaciente /> },
      {
        path: '/pacientes/:pacienteId',
        element: <PerfilPaciente />,
        children: [
          { index: true, element: <AbaResumo /> },
          { path: 'avaliacoes', element: <AbaAvaliacoes /> },
          { path: 'avaliacoes/nova', element: <FormAvaliacao /> },
          { path: 'avaliacoes/:avaliacaoId', element: <FormAvaliacao /> },
          { path: 'planejamento', element: <AbaPlanejamento /> },
          { path: 'evolucoes', element: <AbaEvolucoes /> },
          { path: 'dor', element: <AbaDor /> },
          { path: 'carga', element: <AbaCarga /> },
          { path: 'dor-carga', element: <Navigate to="../dor" replace /> },
          { path: 'financeiro', element: <AbaFinanceiroPaciente /> },
        ],
      },
      { path: '/biblioteca', element: <Biblioteca /> },
      { path: '/equipe', element: <Equipe /> },
      { path: '/financeiro', element: <Financeiro /> },
      { path: '/relatorios', element: <Relatorios /> },
      { path: '/configuracoes', element: <Configuracoes /> },
      { path: '*', element: <Inicio /> },
    ],
  },
])

export default function App() {
  return (
    <IdiomaProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </IdiomaProvider>
  )
}
