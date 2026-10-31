import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import Layout from './components/Layout'
import { Loading } from './components/ui'
import Login from './pages/Login'
import EsqueciSenha from './pages/EsqueciSenha'
import RedefinirSenha from './pages/RedefinirSenha'
import Inicio from './pages/Inicio'
import Semana from './pages/Semana'
import Treinos from './pages/Treinos'
import Exercicios from './pages/Exercicios'
import Evolucao from './pages/Evolucao'
import Midia from './pages/Midia'
import Perfil from './pages/Perfil'
import Usuarios from './pages/Usuarios'

function Protected({ children }) {
  const { session, loading } = useAuth()
  if (loading) return <Loading full />
  if (!session) return <Navigate to="/login" replace />
  return children
}

function PublicOnly({ children }) {
  const { session, loading } = useAuth()
  if (loading) return <Loading full />
  if (session) return <Navigate to="/" replace />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
      <Route path="/esqueci-senha" element={<PublicOnly><EsqueciSenha /></PublicOnly>} />
      <Route path="/redefinir-senha" element={<RedefinirSenha />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<Inicio />} />
        <Route path="semana" element={<Semana />} />
        <Route path="treinos" element={<Treinos />} />
        <Route path="exercicios" element={<Exercicios />} />
        <Route path="evolucao" element={<Evolucao />} />
        <Route path="midia" element={<Midia />} />
        <Route path="perfil" element={<Perfil />} />
        <Route path="usuarios" element={<Usuarios />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
