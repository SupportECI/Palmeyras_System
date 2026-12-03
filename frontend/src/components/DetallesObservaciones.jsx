import { useId, useState } from 'react';
import { BedDouble, X } from 'lucide-react';

export default function DetallesObservaciones({ numeroHabitacion, observaciones }) {
    const [abierto, setAbierto] = useState(false);
    const detalle = typeof observaciones === 'string' ? observaciones.trim() : '';
    const tituloId = useId();

    return (
        <>
            <button
                type="button"
                onClick={() => setAbierto(true)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
            >
                <BedDouble className="h-4 w-4" />
                Ver detalles de habitación
            </button>
            {abierto && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
                    onClick={() => setAbierto(false)}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={tituloId}
                        className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="mb-4 flex items-start justify-between gap-4">
                            <div>
                                <h2 id={tituloId} className="text-lg font-bold text-gray-900">
                                    Detalles de habitación
                                </h2>
                                <p className="mt-1 text-sm text-gray-500">
                                    Habitación {numeroHabitacion || 'N/D'}
                                </p>
                            </div>
                            <button
                                type="button"
                                aria-label="Cerrar detalles"
                                onClick={() => setAbierto(false)}
                                className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-800"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <div className="max-h-[60vh] overflow-y-auto rounded-xl border border-gray-200 bg-gray-50 p-4">
                            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500">
                                Observaciones
                            </h3>
                            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-800">
                                {detalle || 'Sin observaciones registradas.'}
                            </p>
                        </div>
                    </section>
                </div>
            )}
        </>
    );
}
