import { useEffect, useState } from "react";
import api from "../services/api";
import Sidebar from "./Sidebar";
import formatearFolio from "../utils/formatearFolio";
import DetallesObservaciones from "./DetallesObservaciones";
import { DollarSign, FileText, Filter, BedDouble, ShieldCheck, Calendar, Download, LogIn, LogOut } from 'lucide-react';

export default function AdminReportes() {
    const [nombreUsuario, setNombreUsuario] = useState('');
    const [isCollapsed, setIsCollapsed] = useState(false);

    // Estados del reporte y rango de fechas
    const [periodo, setPeriodo] = useState('dia');
    const [fechaInicio, setFechaInicio] = useState('');
    const [fechaFin, setFechaFin] = useState('');
    const [resumen, setResumen] = useState({ total_estancias: 0, check_ins: 0, check_outs: 0, ingresos_totales: 0 });
    const [detalle, setDetalle] = useState([]);
    const [loading, setLoading] = useState(false);
    const [exportando, setExportando] = useState(false);

    useEffect(() => {
        const usuarioGuardado = localStorage.getItem('usuario');
        if (usuarioGuardado) {
            const datos = JSON.parse(usuarioGuardado);
            setNombreUsuario(datos.nombre || datos.correo);
        }
        cargarReporte('dia');
    }, []);

    const cargarReporte = async (tipoPeriodo, inicio = '', fin = '') => {
        setPeriodo(tipoPeriodo);
        if (tipoPeriodo !== 'personalizado') {
            setFechaInicio('');
            setFechaFin('');
        }
        setLoading(true);
        try {
            let url = `/reportes/recepcion?periodo=${tipoPeriodo}`;
            if (tipoPeriodo === 'personalizado' && inicio && fin) {
                url = `/reportes/recepcion?periodo=personalizado&fecha_inicio=${inicio}&fecha_fin=${fin}`;
            }
            const res = await api.get(url);
            setResumen(res.data.resumen);
            setDetalle(res.data.detalle);
        } catch (error) {
            console.error("Error al cargar reportes:", error);
            alert("No se pudo obtener la información financiera");
        } finally {
            setLoading(false);
        }
    };

    const handleBuscarRango = () => {
        if (!fechaInicio || !fechaFin) {
            alert("Por favor seleccione ambas fechas (inicio y fin).");
            return;
        }
        if (fechaInicio > fechaFin) {
            alert("La fecha de inicio no puede ser posterior a la fecha fin.");
            return;
        }
        cargarReporte('personalizado', fechaInicio, fechaFin);
    };

    const exportarAExcel = async () => {
        if (detalle.length === 0) {
            alert("No hay datos financieros para exportar en este periodo.");
            return;
        }

        setExportando(true);
        try {
            const { default: exportarReporteExcel } = await import("../utils/exportarReporteExcel");
            await exportarReporteExcel({
                detalle,
                resumen,
                periodo,
                fechaInicio,
                fechaFin,
                nombreArchivo: `Reporte_Financiero_${periodo}_${new Date().toISOString().slice(0, 10)}.xlsx`,
            });
        } catch (error) {
            console.error('Error al generar el reporte de Excel:', error);
            alert('No se pudo generar el archivo de Excel.');
        } finally {
            setExportando(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-100 flex font-sans">
            <Sidebar isCollapsed={isCollapsed} setIsCollapsed={setIsCollapsed} />

            <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${isCollapsed ? 'ml-0 lg:ml-20' : 'ml-0 lg:ml-64'} pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0`}>
                <header className="bg-white text-black flex flex-wrap items-center justify-between min-h-16 h-auto px-4 sm:px-6 py-3 gap-3 border-b border-gray-200 shadow-sm">
                    <h1 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                        <ShieldCheck className="w-5 h-5 text-indigo-600" /> Reportes Financieros y Administrativos
                    </h1>
                    <span className="text-sm text-gray-600">Administrador: {nombreUsuario || "Admin"}</span>
                </header>

                <div className="p-8 flex flex-col gap-6">
                    <div className="bg-white p-4 sm:p-6 rounded-2xl border border-gray-200 shadow-sm flex flex-col gap-4">
                        <div className="flex items-center gap-2">
                            <Filter className="w-5 h-5 text-indigo-600 shrink-0" />
                            <h3 className="font-bold text-gray-800 text-sm">Corte Financiero por:</h3>
                        </div>

                        {/* Botones de Período (Hoy, Semana, Mes) */}
                        <div className="grid grid-cols-3 gap-2 w-full">
                            <button
                                onClick={() => cargarReporte('dia')}
                                className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer text-center ${periodo === 'dia' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                            >
                                Hoy
                            </button>
                            <button
                                onClick={() => cargarReporte('semana')}
                                className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer text-center ${periodo === 'semana' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                            >
                                Semana
                            </button>
                            <button
                                onClick={() => cargarReporte('mes')}
                                className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer text-center ${periodo === 'mes' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                            >
                                Mes
                            </button>
                        </div>

                        {/* Selector de Rango de Fechas (Apilado vertical en móviles) */}
                        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 bg-gray-50 border border-gray-200 p-3 rounded-2xl w-full">
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full">
                                <div className="flex items-center gap-2 w-full">
                                    <Calendar className="w-4 h-4 text-indigo-600 shrink-0 hidden sm:block" />
                                    <span className="font-bold text-gray-600 shrink-0 w-6">De:</span>
                                    <input
                                        type="date"
                                        value={fechaInicio}
                                        onChange={(e) => setFechaInicio(e.target.value)}
                                        className="w-full bg-white border border-gray-300 rounded-xl px-2.5 py-2 font-medium text-gray-700 outline-none focus:border-indigo-600 shadow-2xs text-xs"
                                    />
                                </div>
                                <div className="flex items-center gap-2 w-full">
                                    <span className="font-bold text-gray-600 shrink-0 w-6">A:</span>
                                    <input
                                        type="date"
                                        value={fechaFin}
                                        onChange={(e) => setFechaFin(e.target.value)}
                                        className="w-full bg-white border border-gray-300 rounded-xl px-2.5 py-2 font-medium text-gray-700 outline-none focus:border-indigo-600 shadow-2xs text-xs"
                                    />
                                </div>
                            </div>
                            <button
                                onClick={handleBuscarRango}
                                className="w-full lg:w-auto bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer shadow-2xs shrink-0"
                            >
                                Filtrar Rango
                            </button>
                        </div>

                        {/* Botón de Exportar a Excel */}
                        <button
                            onClick={exportarAExcel}
                            disabled={exportando || loading}
                            className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer disabled:cursor-wait shadow-sm"
                        >
                            <Download className="w-4 h-4" /> {exportando ? 'Generando archivo Excel...' : 'Exportar Reporte a Excel'}
                        </button>
                    </div>

                    {/* Tarjetas de Resumen */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
                            <div>
                                <p className="text-xs font-semibold text-gray-500 uppercase">Total Estancias del Periodo</p>
                                <p className="text-3xl font-black text-gray-900 mt-1">{resumen.total_estancias}</p>
                            </div>
                            <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center">
                                <BedDouble className="w-6 h-6" />
                            </div>
                        </div>

                        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
                            <div>
                                <p className="text-xs font-semibold text-gray-500 uppercase">Ingresos Totales Acumulados</p>
                                <p className="text-3xl font-black text-emerald-600 mt-1">${Number(resumen.ingresos_totales).toFixed(2)}</p>
                            </div>
                            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
                                <DollarSign className="w-6 h-6" />
                            </div>
                        </div>
                        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
                            <div>
                                <p className="text-xs font-semibold text-gray-500 uppercase">Check-ins del periodo</p>
                                <p className="text-3xl font-black text-blue-700 mt-1">{resumen.check_ins || 0}</p>
                            </div>
                            <div className="w-12 h-12 bg-blue-50 text-blue-700 rounded-2xl flex items-center justify-center">
                                <LogIn className="w-6 h-6" />
                            </div>
                        </div>
                        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
                            <div>
                                <p className="text-xs font-semibold text-gray-500 uppercase">Check-outs del periodo</p>
                                <p className="text-3xl font-black text-amber-600 mt-1">{resumen.check_outs || 0}</p>
                            </div>
                            <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center">
                                <LogOut className="w-6 h-6" />
                            </div>
                        </div>
                    </div>

                    {/* Tabla de Registros */}
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                        <div className="p-5 border-b border-gray-200 flex justify-between items-center">
                            <h3 className="font-bold text-gray-800 flex items-center gap-2">
                                <FileText className="w-4 h-4 text-indigo-600" /> Registro General de Ingresos por Estancia
                            </h3>
                            <span className="text-xs text-gray-500 font-medium">
                                {periodo === 'personalizado' ? `Rango: ${fechaInicio} al ${fechaFin}` : `Periodo: ${periodo.toUpperCase()}`}
                            </span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[920px] text-left border-collapse">
                                <thead>
                                    <tr className="bg-gray-50 text-gray-600 text-xs uppercase border-b border-gray-200">
                                        <th className="py-3 px-6">Folio</th>
                                        <th className="py-3 px-6">Habitación</th>
                                        <th className="py-3 px-6">Check-in</th>
                                        <th className="py-3 px-6">Check-out</th>
                                        <th className="py-3 px-6">Estado</th>
                                        <th className="py-3 px-6">Detalles</th>
                                        <th className="py-3 px-6 text-right">Monto de estancia</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200 text-sm">
                                    {loading ? (
                                        <tr><td colSpan="7" className="py-6 text-center text-gray-500">Cargando datos...</td></tr>
                                    ) : detalle.length > 0 ? (
                                        detalle.map((item) => (
                                            <tr key={item.id} className="hover:bg-gray-50">
                                                <td className="py-3 px-6 font-bold text-indigo-700">{formatearFolio(item.id)}</td>
                                                <td className="py-3 px-6 font-bold text-gray-800">Habitación {item.num_habitacion || 'N/D'}</td>
                                                <td className="py-3 px-6 text-xs text-gray-600">{new Date(item.created_at).toLocaleString('es-MX')}</td>
                                                <td className="py-3 px-6 text-xs text-gray-600">{item.fecha_checkout ? new Date(item.fecha_checkout).toLocaleString('es-MX') : 'En curso'}</td>
                                                <td className="py-3 px-6"><span className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200">{item.estado}</span></td>
                                                <td className="py-3 px-6">
                                                    <DetallesObservaciones
                                                        numeroHabitacion={item.num_habitacion}
                                                        observaciones={item.observaciones || item.vehiculo}
                                                    />
                                                </td>
                                                <td className="py-3 px-6 text-right font-bold text-emerald-600">
                                                    ${Number(Number(item.checkin_en_periodo) === 1 ? item.precio_cobrado || 0 : 0).toFixed(2)}
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr><td colSpan="7" className="py-8 text-center text-gray-400">No existen movimientos en este periodo.</td></tr>
                                    )}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-gray-50 border-t-2 border-gray-200 font-bold">
                                        <td colSpan="6" className="py-3 px-6 text-right text-gray-700">Total de ingresos del periodo</td>
                                        <td className="py-3 px-6 text-right text-emerald-700">${Number(resumen.ingresos_totales || 0).toFixed(2)}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}