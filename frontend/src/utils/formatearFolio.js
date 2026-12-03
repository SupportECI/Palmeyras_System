export default function formatearFolio(rentaId) {
    const id = String(rentaId ?? '').trim();

    if (!/^[1-9]\d*$/.test(id)) {
        throw new Error('No se recibió un identificador de renta válido para el folio.');
    }

    return `CLS-${id.padStart(4, '0')}`;
}
