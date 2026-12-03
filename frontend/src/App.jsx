import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Login from './components/Login';
import './App.css'
import SupervisorDashboard from './components/SupervisorDashboard';
import SupervisorReportes from './components/SupervisorReportes';
import NuevaReservacion from './components/NuevaReservacion';
import ListaReservaciones from './components/ListaReservaciones';
import RecepcionDashboard from './components/RecepcionDashborad';
import RecamaristaDashboard from './components/RecamaristaDashboard';
import AdminDashboard from './components/AdminDashboard';
import ProtectedRoute from './components/ProtectedRoute';
import GestionUsuarios from './components/GestionUsuarios';
import CancelarRenta from './components/CancelarRenta';
import RecepcionReportes from './components/RecepcionReportes';
import AdminReportes from './components/AdminReportes';
import AuditoriaLimpiezas from './components/AuditoriaLimpieza';
import useIdleTimeout from './utils/useIdleTimeout';

function ManejadorInactividad() {
    useIdleTimeout(5); 
    return null;
}

function App() {
  return (
    <BrowserRouter>

      <ManejadorInactividad />

      <Routes>
        <Route path="/" element={<Login />} />

        <Route path='/dashboard/supervisor'
          element={<ProtectedRoute rolPermitido='supervisor'>
            <SupervisorDashboard />
          </ProtectedRoute>} />

        <Route path='/dashboard/supervisor/reportes' element={
          <ProtectedRoute rolPermitido='supervisor'>
            <SupervisorReportes />
          </ProtectedRoute>} />

        <Route path='/dashboard/administrador/reportes' element={
          <ProtectedRoute rolPermitido={['admin', 'superadmin']}>
            <AdminReportes />
          </ProtectedRoute>} />

        <Route path='/dashboard/auditoria-limpiezas' element={
          <ProtectedRoute rolPermitido={['admin', 'superadmin', 'supervisor']}>
            <AuditoriaLimpiezas />
          </ProtectedRoute>
        }/>

        <Route path='/dashboard/recepcionista/reportes' element={
          <ProtectedRoute rolPermitido='recepcion'>
            <RecepcionReportes />
          </ProtectedRoute>
        }/>

        <Route path='/dashboard/reservaciones/nueva' element={
          <ProtectedRoute>
            <NuevaReservacion />
          </ProtectedRoute>}
        />

        <Route path='/dashboard/reservaciones/lista' element={
          <ProtectedRoute>
            <ListaReservaciones />
          </ProtectedRoute>} />

        <Route path='/dashboard/recepcionista' element={
          <ProtectedRoute rolPermitido='recepcion'>
            <RecepcionDashboard />
          </ProtectedRoute>} />

        <Route path='/dashboard/recamarista' element={
          <ProtectedRoute rolPermitido='recamarista'>
            <RecamaristaDashboard />
          </ProtectedRoute>} />

        <Route path='/dashboard/administrador' element={
          <ProtectedRoute rolPermitido={['admin', 'superadmin']}>
            <AdminDashboard />
          </ProtectedRoute>} />

        <Route path='/dashboard/superadmin' element={
          <ProtectedRoute rolPermitido='superadmin'>
            <AdminDashboard />
          </ProtectedRoute>} />
        
        <Route path='/dashboard/superadmin/usuarios' element={
          <ProtectedRoute rolPermitido='superadmin'>
            <GestionUsuarios />
          </ProtectedRoute>
        }/>

        <Route path='/dashboard/cancelar-renta' element={<CancelarRenta />}/>
      </Routes>
    </BrowserRouter>
  )
}

export default App