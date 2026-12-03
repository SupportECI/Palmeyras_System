import ExcelJS from 'exceljs';
import formatearFolio from './formatearFolio.js';

const COLORES = {
    navy: '17365D',
    blue: '4472C4',
    teal: '00A6A6',
    green: '00A36C',
    amber: 'F4B183',
    red: 'D9534F',
    paleBlue: 'D9EAF7',
    paleGreen: 'DDEBF7',
    paleGray: 'F3F6FA',
    white: 'FFFFFF',
    gray: '64748B',
};

const esEventoDelPeriodo = (renta, tipo) => Number(
    tipo === 'checkin' ? renta.checkin_en_periodo : renta.checkout_en_periodo
) === 1;

const convertirFecha = (valor) => {
    if (!valor) return null;
    const fecha = valor instanceof Date ? valor : new Date(valor);
    return Number.isNaN(fecha.getTime()) ? null : fecha;
};

const obtenerFechaISO = (valor) => {
    if (!valor) return '';
    if (valor instanceof Date) return valor.toISOString().slice(0, 10);
    return String(valor).slice(0, 10);
};

const crearGraficaIngresos = (detalle) => {
    const ingresosPorDia = new Map();
    detalle.forEach((renta) => {
        if (!esEventoDelPeriodo(renta, 'checkin')) return;
        const fecha = obtenerFechaISO(renta.created_at);
        if (fecha) ingresosPorDia.set(fecha, (ingresosPorDia.get(fecha) || 0) + Number(renta.precio_cobrado || 0));
    });

    const datos = [...ingresosPorDia.entries()].sort(([fechaA], [fechaB]) => fechaA.localeCompare(fechaB));
    const canvas = document.createElement('canvas');
    canvas.width = 1000;
    canvas.height = 520;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No fue posible crear la gráfica de ingresos.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#17365D';
    ctx.font = 'bold 26px Arial';
    ctx.fillText('Ingresos por día', 36, 44);

    const left = 78;
    const top = 88;
    const width = 870;
    const height = 340;
    const maximo = Math.max(1, ...datos.map(([, total]) => total));
    const marcas = 4;

    ctx.font = '14px Arial';
    for (let marca = 0; marca <= marcas; marca += 1) {
        const y = top + height - (height * marca / marcas);
        ctx.strokeStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(left + width, y);
        ctx.stroke();
        ctx.fillStyle = '#64748B';
        ctx.textAlign = 'right';
        ctx.fillText(`$${(maximo * marca / marcas).toFixed(0)}`, left - 12, y + 5);
    }

    if (datos.length === 0) {
        ctx.fillStyle = '#64748B';
        ctx.textAlign = 'center';
        ctx.font = '18px Arial';
        ctx.fillText('Sin check-ins en el periodo', left + width / 2, top + height / 2);
    } else {
        const paso = width / datos.length;
        const anchoBarra = Math.max(4, paso * 0.62);
        const intervaloEtiqueta = Math.max(1, Math.ceil(datos.length / 14));
        datos.forEach(([fecha, total], indice) => {
            const barra = Math.max(2, (total / maximo) * height);
            const x = left + indice * paso + (paso - anchoBarra) / 2;
            const y = top + height - barra;
            ctx.fillStyle = '#4472C4';
            ctx.fillRect(x, y, anchoBarra, barra);
            if (indice % intervaloEtiqueta === 0 || indice === datos.length - 1) {
                ctx.save();
                ctx.translate(x + anchoBarra / 2, top + height + 24);
                ctx.rotate(-Math.PI / 5);
                ctx.fillStyle = '#475569';
                ctx.textAlign = 'right';
                ctx.font = '12px Arial';
                ctx.fillText(fecha.slice(5), 0, 0);
                ctx.restore();
            }
        });
    }

    return canvas.toDataURL('image/png').split(',')[1];
};

const crearGraficaEstados = (detalle) => {
    const estados = new Map();
    detalle.forEach(({ estado }) => {
        const nombre = estado || 'SIN ESTADO';
        estados.set(nombre, (estados.get(nombre) || 0) + 1);
    });

    const datos = [...estados.entries()];
    const paleta = ['#00A36C', '#4472C4', '#F4B183', '#D9534F', '#8E7CC3', '#00A6A6'];
    const canvas = document.createElement('canvas');
    canvas.width = 760;
    canvas.height = 520;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No fue posible crear la gráfica de estados.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#17365D';
    ctx.font = 'bold 26px Arial';
    ctx.fillText('Estancias por estado', 32, 44);

    const total = datos.reduce((suma, [, cantidad]) => suma + cantidad, 0);
    const centroX = 220;
    const centroY = 280;
    const radio = 150;
    let inicio = -Math.PI / 2;

    if (total === 0) {
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(centroX, centroY, radio, 0, Math.PI * 2);
        ctx.fill();
    } else {
        datos.forEach(([, cantidad], indice) => {
            const fin = inicio + (cantidad / total) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(centroX, centroY);
            ctx.arc(centroX, centroY, radio, inicio, fin);
            ctx.closePath();
            ctx.fillStyle = paleta[indice % paleta.length];
            ctx.fill();
            inicio = fin;
        });
    }

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(centroX, centroY, 88, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#17365D';
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px Arial';
    ctx.fillText(String(total), centroX, centroY + 10);
    ctx.font = '15px Arial';
    ctx.fillText('estancias', centroX, centroY + 36);

    ctx.textAlign = 'left';
    ctx.font = '16px Arial';
    datos.forEach(([nombre, cantidad], indice) => {
        const y = 190 + indice * 42;
        ctx.fillStyle = paleta[indice % paleta.length];
        ctx.fillRect(430, y - 15, 20, 20);
        ctx.fillStyle = '#334155';
        ctx.fillText(`${nombre}: ${cantidad}`, 464, y);
    });

    return canvas.toDataURL('image/png').split(',')[1];
};

const estilizarTitulo = (hoja, rango, titulo) => {
    hoja.mergeCells(rango);
    const celda = hoja.getCell(rango.split(':')[0]);
    celda.value = titulo;
    celda.font = { name: 'Aptos Display', size: 18, bold: true, color: { argb: COLORES.white } };
    celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORES.navy } };
    celda.alignment = { vertical: 'middle', horizontal: 'left' };
    const [inicio, fin] = rango.split(':');
    const fila = hoja.getCell(inicio).row;
    for (let columna = hoja.getCell(inicio).col; columna <= hoja.getCell(fin).col; columna += 1) {
        hoja.getCell(fila, columna).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORES.navy } };
    }
    hoja.getRow(fila).height = 36;
};

const crearTarjeta = (hoja, rangoTitulo, rangoValor, etiqueta, valor, color, formato) => {
    hoja.mergeCells(rangoTitulo);
    hoja.mergeCells(rangoValor);
    const titulo = hoja.getCell(rangoTitulo.split(':')[0]);
    titulo.value = etiqueta.toUpperCase();
    titulo.font = { bold: true, size: 10, color: { argb: COLORES.white } };
    titulo.alignment = { vertical: 'middle', horizontal: 'center' };
    const celdaValor = hoja.getCell(rangoValor.split(':')[0]);
    celdaValor.value = valor;
    celdaValor.font = { bold: true, size: 19, color: { argb: color } };
    celdaValor.alignment = { vertical: 'middle', horizontal: 'center' };
    if (formato) celdaValor.numFmt = formato;

    [rangoTitulo, rangoValor].forEach((rango, indice) => {
        const [inicio, fin] = rango.split(':');
        const celdaInicio = hoja.getCell(inicio);
        const celdaFin = hoja.getCell(fin);
        for (let fila = celdaInicio.row; fila <= celdaFin.row; fila += 1) {
            for (let columna = celdaInicio.col; columna <= celdaFin.col; columna += 1) {
                hoja.getCell(fila, columna).fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: indice === 0 ? color : COLORES.paleGray },
                };
            }
        }
    });
};

const crearTabla = (hoja, opciones) => {
    hoja.addTable({
        ...opciones,
        headerRow: true,
        totalsRow: true,
        style: { theme: 'TableStyleMedium2', showRowStripes: true },
    });
    hoja.views = [{ state: 'frozen', ySplit: 4 }];
};

export default async function exportarReporteExcel({ detalle, resumen, periodo, fechaInicio, fechaFin, nombreArchivo }) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Hotel Conquistador';
    workbook.subject = 'Reporte financiero y de estancias';
    workbook.title = 'Reporte financiero y administrativo';
    workbook.created = new Date();
    workbook.modified = new Date();

    const totalEstancias = Number(resumen.total_estancias || 0);
    const checkIns = Number(resumen.check_ins ?? detalle.filter(item => esEventoDelPeriodo(item, 'checkin')).length);
    const checkOuts = Number(resumen.check_outs ?? detalle.filter(item => esEventoDelPeriodo(item, 'checkout')).length);
    const ingresosTotales = Number(resumen.ingresos_totales || 0);
    const estanciasActivas = detalle.filter(item => item.estado === 'ACTIVA').length;
    const periodoTexto = periodo === 'personalizado'
        ? `Del ${fechaInicio || 'N/D'} al ${fechaFin || 'N/D'}`
        : ({ dia: 'Hoy', semana: 'Esta semana', mes: 'Este mes' }[periodo] || periodo);
    const numeroFormato = '"$"#,##0.00;[Red]("$"#,##0.00)';

    const resumenSheet = workbook.addWorksheet('Resumen', {
        properties: { tabColor: COLORES.blue },
        views: [{ state: 'frozen', ySplit: 2 }],
    });
    for (let col = 1; col <= 10; col += 1) resumenSheet.getColumn(col).width = 15;
    estilizarTitulo(resumenSheet, 'A1:J1', 'REPORTE FINANCIERO Y DE ESTANCIAS');
    resumenSheet.mergeCells('A2:J2');
    resumenSheet.getCell('A2').value = `${periodoTexto}  |  Generado: ${new Date().toLocaleString('es-MX')}`;
    resumenSheet.getCell('A2').font = { italic: true, color: { argb: COLORES.gray }, size: 11 };

    crearTarjeta(resumenSheet, 'A4:B4', 'A5:B6', 'Ingresos del periodo', ingresosTotales, COLORES.green, numeroFormato);
    crearTarjeta(resumenSheet, 'C4:D4', 'C5:D6', 'Estancias iniciadas', totalEstancias, COLORES.blue, '#,##0');
    crearTarjeta(resumenSheet, 'E4:F4', 'E5:F6', 'Check-ins', checkIns, COLORES.teal, '#,##0');
    crearTarjeta(resumenSheet, 'G4:H4', 'G5:H6', 'Check-outs', checkOuts, COLORES.amber, '#,##0');
    crearTarjeta(resumenSheet, 'I4:J4', 'I5:J6', 'Estancias activas', estanciasActivas, COLORES.navy, '#,##0');

    resumenSheet.mergeCells('A8:J8');
    resumenSheet.getCell('A8').value = 'Indicadores del periodo';
    resumenSheet.getCell('A8').font = { bold: true, size: 12, color: { argb: COLORES.navy } };

    const graficaIngresos = workbook.addImage({ base64: crearGraficaIngresos(detalle), extension: 'png' });
    const graficaEstados = workbook.addImage({ base64: crearGraficaEstados(detalle), extension: 'png' });
    resumenSheet.addImage(graficaIngresos, { tl: { col: 0, row: 9 }, ext: { width: 660, height: 340 } });
    resumenSheet.addImage(graficaEstados, { tl: { col: 5, row: 9 }, ext: { width: 500, height: 340 } });
    resumenSheet.mergeCells('A28:J28');
    resumenSheet.getCell('A28').value = 'Criterio de ingresos: el monto se contabiliza en la fecha del check-in; los check-outs se muestran como movimiento operativo.';
    resumenSheet.getCell('A28').font = { italic: true, size: 10, color: { argb: COLORES.gray } };
    resumenSheet.getCell('A28').alignment = { wrapText: true, vertical: 'middle' };
    resumenSheet.getRow(28).height = 30;

    const estanciasSheet = workbook.addWorksheet('Estancias', {
        properties: { tabColor: COLORES.teal },
    });
    [14, 18, 22, 22, 18, 18, 42].forEach((ancho, indice) => {
        estanciasSheet.getColumn(indice + 1).width = ancho;
    });
    estilizarTitulo(estanciasSheet, 'A1:G1', 'DESGLOSE DE ESTANCIAS');
    estanciasSheet.mergeCells('A2:G2');
    estanciasSheet.getCell('A2').value = periodoTexto;
    estanciasSheet.getCell('A2').font = { italic: true, color: { argb: COLORES.gray } };

    const filasEstancias = detalle.map((renta) => [
        formatearFolio(renta.id),
        renta.num_habitacion ? `Habitación ${renta.num_habitacion}` : 'N/D',
        convertirFecha(renta.created_at),
        convertirFecha(renta.fecha_checkout),
        renta.estado || 'N/D',
        Number(renta.precio_cobrado || 0),
        renta.observaciones || renta.vehiculo || '',
    ]);

    crearTabla(estanciasSheet, {
        name: 'DetalleEstancias',
        ref: 'A4',
        columns: [
            { name: 'Folio', totalsRowLabel: 'TOTAL GENERAL' },
            { name: 'Habitación' },
            { name: 'Check-in' },
            { name: 'Check-out' },
            { name: 'Estado' },
            { name: 'Monto de estancia', totalsRowFunction: 'sum' },
            { name: 'Observaciones' },
        ],
        rows: filasEstancias,
    });
    estanciasSheet.getColumn(3).numFmt = 'dd/mm/yyyy hh:mm';
    estanciasSheet.getColumn(4).numFmt = 'dd/mm/yyyy hh:mm';
    estanciasSheet.getColumn(6).numFmt = numeroFormato;
    estanciasSheet.getColumn(7).alignment = { vertical: 'top', wrapText: true };

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nombreArchivo;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}
