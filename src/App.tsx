import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { Portao } from './auth/Portao'
import { Configuracoes } from './pages/Configuracoes'
import { Financeiro } from './pages/Financeiro'
import { Agenda, Inicio, Pacientes, Relatorios } from './pages/Paginas'

const router = createBrowserRouter([
  {
    element: <Portao />,
    children: [
      { path: '/', element: <Inicio /> },
      { path: '/agenda', element: <Agenda /> },
      { path: '/pacientes', element: <Pacientes /> },
      { path: '/financeiro', element: <Financeiro /> },
      { path: '/relatorios', element: <Relatorios /> },
      { path: '/configuracoes', element: <Configuracoes /> },
      { path: '*', element: <Inicio /> },
    ],
  },
])

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  )
}
