import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { Financeiro } from './pages/Financeiro'
import { Agenda, Configuracoes, Inicio, Pacientes, Relatorios } from './pages/Paginas'

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <Inicio /> },
      { path: '/agenda', element: <Agenda /> },
      { path: '/pacientes', element: <Pacientes /> },
      { path: '/financeiro', element: <Financeiro /> },
      { path: '/relatorios', element: <Relatorios /> },
      { path: '/configuracoes', element: <Configuracoes /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
