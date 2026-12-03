import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, BarChart3, Users, LogOut, Menu, ShieldCheck } from 'lucide-react';
import api from '../services/api';

export default function Sidebar({ isCollapsed, setIsCollapsed }) {
    const [rolUsuario, setRolUsuario] = useState('');
    const location = useLocation();

    useEffect(() => {
        const usuarioGuardado = localStorage.getItem('usuario');
        if (usuarioGuardado) {
            const parsedUser = JSON.parse(usuarioGuardado);
            setRolUsuario(parsedUser.rol ? parsedUser.rol.toLowerCase() : '');
        }
    }, []);

    const handleLogout = () => {
        api.post('/logout')
            .catch((error) => console.error('Error al cerrar la sesión en el servidor:', error))
            .finally(() => {
                localStorage.removeItem('usuario');
                window.location.replace('/');
            });
    };

    const obtenerRutaDashboard = () => {
        switch (rolUsuario) {
            case 'recepcion': return '/dashboard/recepcionista';
            case 'recamarista': return '/dashboard/recamarista';
            case 'supervisor': return '/dashboard/supervisor';
            case 'admin': return '/dashboard/administrador';
            case 'superadmin': return '/dashboard/superadmin';
            default: return '/dashboard';
        }
    };

    const obtenerRutaReportes = () => {
        switch (rolUsuario) {
            case 'recepcion': return '/dashboard/recepcionista/reportes';
            case 'supervisor': return '/dashboard/supervisor/reportes';
            case 'admin': return '/dashboard/administrador/reportes';
            case 'superadmin': return '/dashboard/administrador/reportes';
            default: return '/dashboard/reportes';
        }
    };

    return (
        <>
            {/* Movil */}
            <div className="lg:hidden fixed bottom-0 left-0 right-0 h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-white border-t border-gray-200 z-50 flex items-center justify-around px-1 shadow-lg">
                <Link
                    to={obtenerRutaDashboard()}
                    className={`flex-1 min-w-0 min-h-11 p-1 rounded-xl transition flex flex-col items-center justify-center gap-0.5 ${location.pathname === obtenerRutaDashboard() ? 'text-red-600 bg-red-50' : 'text-gray-500 hover:text-gray-900'}`}
                    title="Dashboard"
                >
                    <LayoutDashboard className="w-5 h-5" />
                    <span className="text-[9px] leading-3 font-medium">Inicio</span>
                </Link>

                {rolUsuario !== 'recamarista' && (
                    <Link
                        to={obtenerRutaReportes()}
                        className={`flex-1 min-w-0 min-h-11 p-1 rounded-xl transition flex flex-col items-center justify-center gap-0.5 ${location.pathname === obtenerRutaReportes() ? 'text-red-600 bg-red-50' : 'text-gray-500 hover:text-gray-900'}`}
                        title="Reportes"
                    >
                        <BarChart3 className="w-5 h-5" />
                        <span className="text-[9px] leading-3 font-medium">Reportes</span>
                    </Link>
                )}

                {rolUsuario === 'superadmin' && (
                    <Link
                        to="/dashboard/superadmin/usuarios"
                        className={`flex-1 min-w-0 min-h-11 p-1 rounded-xl transition flex flex-col items-center justify-center gap-0.5 ${location.pathname === '/dashboard/superadmin/usuarios' ? 'text-red-600 bg-red-50' : 'text-gray-500 hover:text-gray-900'}`}
                        title="Gestión de Usuarios"
                    >
                        <Users className="w-5 h-5" />
                        <span className="text-[9px] leading-3 font-medium">Usuarios</span>
                    </Link>
                )}

                {(rolUsuario === 'admin' || rolUsuario === 'superadmin' || rolUsuario === 'supervisor') && (
                    <Link
                        to="/dashboard/auditoria-limpiezas"
                        className={`flex-1 min-w-0 min-h-11 p-1 rounded-xl transition flex flex-col items-center justify-center gap-0.5 ${location.pathname === '/dashboard/auditoria-limpiezas' ? 'text-red-600 bg-red-50' : 'text-gray-500 hover:text-gray-900'}`}
                        title="Auditoría y Fotos"
                    >
                        <ShieldCheck className="w-5 h-5" />
                        <span className="text-[9px] leading-3 font-medium">Auditoría</span>
                    </Link>
                )}

                <button
                    onClick={handleLogout}
                    className="flex-1 min-w-0 min-h-11 p-1 rounded-xl transition flex flex-col items-center justify-center gap-0.5 text-red-600 hover:bg-red-50 cursor-pointer"
                    title="Cerrar Sesión"
                >
                    <LogOut className="w-5 h-5" />
                    <span className="text-[9px] leading-3 font-medium">Salir</span>
                </button>
            </div>


            {/* Desktop */}
            <aside className={`hidden lg:flex fixed top-0 left-0 h-screen bg-white border-r border-gray-200 transition-all duration-300 z-50 flex-col justify-between ${isCollapsed ? 'w-20' : 'w-64'}`}>
                <div>
                    <div className="flex items-center justify-between h-16 px-4 border-b border-gray-100">
                        {!isCollapsed && <span className="font-bold text-gray-800 text-lg">Hotel Conquistador</span>}
                        <button
                            onClick={() => setIsCollapsed(!isCollapsed)}
                            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 transition cursor-pointer mx-auto"
                        >
                            <Menu className='w-5 h-5' />
                        </button>
                    </div>

                    <nav className="p-4 space-y-2">
                        <Link
                            to={obtenerRutaDashboard()}
                            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition font-medium text-sm ${location.pathname === obtenerRutaDashboard() ? 'bg-red-50 text-red-600' : 'text-gray-600 hover:bg-gray-100'}`}
                        >
                            <LayoutDashboard className="w-5 h-5 shrink-0" />
                            {!isCollapsed && <span>Dashboard</span>}
                        </Link>

                        {rolUsuario !== 'recamarista' && (
                            <Link
                                to={obtenerRutaReportes()}
                                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition font-medium text-sm ${location.pathname === obtenerRutaReportes() ? 'bg-red-50 text-red-600' : 'text-gray-600 hover:bg-gray-100'}`}
                            >
                                <BarChart3 className="w-5 h-5 shrink-0" />
                                {!isCollapsed && <span>Reportes</span>}
                            </Link>
                        )}

                        {rolUsuario === 'superadmin' && (
                            <Link
                                to="/dashboard/superadmin/usuarios"
                                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition font-medium text-sm ${location.pathname === '/dashboard/superadmin/usuarios' ? 'bg-red-50 text-red-600' : 'text-gray-600 hover:bg-gray-100'}`}
                            >
                                <Users className="w-5 h-5 shrink-0" />
                                {!isCollapsed && <span>Gestión de Usuarios</span>}
                            </Link>
                        )}

                        {(rolUsuario === 'admin' || rolUsuario === 'superadmin' || rolUsuario === 'supervisor') && (
                            <Link
                                to="/dashboard/auditoria-limpiezas"
                                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition font-medium text-sm ${location.pathname === '/dashboard/auditoria-limpiezas' ? 'bg-red-50 text-red-600' : 'text-gray-600 hover:bg-gray-100'}`}
                            >
                                <ShieldCheck className="w-5 h-5 shrink-0" />
                                {!isCollapsed && <span>Auditoría y Fotos</span>}
                            </Link>
                        )}

                    </nav>
                </div>

                <div className="p-4 border-t border-gray-100">
                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-red-600 hover:bg-red-50 transition font-medium text-sm cursor-pointer"
                    >
                        <LogOut className="w-5 h-5 shrink-0" />
                        {!isCollapsed && <span>Cerrar Sesión</span>}
                    </button>
                </div>
            </aside>
        </>
    );
}