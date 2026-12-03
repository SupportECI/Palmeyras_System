const express = require('express');
require('dotenv').config();
const mysql = require('mysql2/promise');
const cors = require('cors');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const path = require('path');

const app = express();
app.use(express.json({ limit: '10mb' })); 
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use(cors({
    origin: [
        'http://localhost:5173', 
        'http://localhost:3000', 
        'https://syspal.eurocentrodeidiomas.com'
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

const rutaFrontend = '/home/u305085050/domains/syspal.eurocentrodeidiomas.com/public_html';
app.use(express.static(rutaFrontend));

// Conexión a la base de datos mediante pool
const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'hotel_palmeyras',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

const sesiones = new Map();
const DURACION_SESION_MS = 12 * 60 * 60 * 1000;
const NOMBRE_COOKIE_SESION = 'hotel_session';
const atributosCookie = `Path=/; HttpOnly; SameSite=Lax${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;

function obtenerTokenSesion(req) {
    const cookie = req.headers.cookie || '';
    const sesion = cookie.split(';').map(parte => parte.trim()).find(parte => parte.startsWith(`${NOMBRE_COOKIE_SESION}=`));
    return sesion ? sesion.slice(NOMBRE_COOKIE_SESION.length + 1) : null;
}

async function requireAuth(req, res, next) {
    const token = obtenerTokenSesion(req);
    const sesion = token && sesiones.get(token);

    if (!sesion || sesion.expiraEn <= Date.now()) {
        if (token) sesiones.delete(token);
        return res.status(401).json({ success: false, message: 'La sesión no es válida o expiró.' });
    }

    try {
        const [usuarios] = await db.query('SELECT id, rol FROM usuarios WHERE id = ?', [sesion.usuarioId]);
        if (usuarios.length === 0) {
            sesiones.delete(token);
            return res.status(401).json({ success: false, message: 'La cuenta ya no está disponible.' });
        }

        req.usuario = {
            id: usuarios[0].id,
            rol: String(usuarios[0].rol).toLowerCase()
        };
        next();
    } catch (err) {
        console.error('Error al validar la sesión:', err);
        return res.status(500).json({ success: false, message: 'No se pudo validar la sesión.' });
    }
}

function requireRoles(...rolesPermitidos) {
    return (req, res, next) => {
        if (!req.usuario || !rolesPermitidos.includes(req.usuario.rol)) {
            return res.status(403).json({ success: false, message: 'No tiene permisos para realizar esta acción.' });
        }
        next();
    };
}

// Verificamos que el Pool responda correctamente al arrancar
async function verificarConexion() {
    try {
        const connection = await db.getConnection();
        console.log("Conectado exitosamente a la base de datos de Hotel Palmeyras.");
        connection.release();
    } catch (err) {
        console.error("Error al conectar a la base de datos:", err);
    }
}
verificarConexion();

app.post('/api/login', async (req, res) => {
    try {
        const { correo, password } = req.body;
        const correoFinal = correo;

        if (!correoFinal || !password) {
            return res.status(400).json({ success: false, message: "Correo y contraseña requeridos" });
        }

        // Buscamos al usuario por correo (ajusta 'correo' o 'email' según tu columna en MySQL)
        const [rows] = await db.query("SELECT * FROM usuarios WHERE correo = ?", [correoFinal]);
        
        if (rows.length === 0) {
            return res.status(401).json({ success: false, message: "Usuario no encontrado" });
        }

        const usuario = rows[0];

        // Comparamos la contraseña escrita con la encriptada en la base de datos
        const passwordMatch = await bcrypt.compare(password, usuario.password);

        if (!passwordMatch) {
            return res.status(401).json({ success: false, message: "Contraseña incorrecta" });
        }

        const token = crypto.randomBytes(32).toString('base64url');
        for (const [tokenExistente, sesion] of sesiones) {
            if (sesion.expiraEn <= Date.now()) sesiones.delete(tokenExistente);
        }
        sesiones.set(token, {
            usuarioId: usuario.id,
            expiraEn: Date.now() + DURACION_SESION_MS
        });
        res.setHeader('Set-Cookie', `${NOMBRE_COOKIE_SESION}=${encodeURIComponent(token)}; ${atributosCookie}; Max-Age=${DURACION_SESION_MS / 1000}`);

        // Si todo es correcto, devolvemos el usuario y su rol
        return res.status(200).json({
            success: true,
            message: "Login exitoso",
            usuario: {
                id: usuario.id,
                nombre: usuario.nombre,
                correo: usuario.correo,
                rol: usuario.rol
            }
        });

    } catch (err) {
        console.error("Error en el login:", err);
        return res.status(500).json({ success: false, message: "Error en el servidor: " + err.message });
    }
});

app.post('/api/logout', (req, res) => {
    const token = obtenerTokenSesion(req);
    if (token) sesiones.delete(token);
    res.setHeader('Set-Cookie', `${NOMBRE_COOKIE_SESION}=; ${atributosCookie}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`);
    return res.status(200).json({ success: true, message: 'Sesión cerrada correctamente.' });
});

app.use('/api', requireAuth);

// Obtener habitaciones y evaluar de forma automática el bloqueo de 2 horas antes de una reserva
app.get('/api/habitaciones', async (req, res) => {
    try {
        const sql = `
            SELECT h.*, 
                   (SELECT UNIX_TIMESTAMP(MAX(rt.created_at)) * 1000
                      FROM rentas rt
                      WHERE rt.habitacion_id = h.id AND rt.estado = 'ACTIVA') AS inicio_renta_ms
            FROM habitaciones h
            ORDER BY CAST(h.num_habitacion AS UNSIGNED) ASC
        `;
        const [habitaciones] = await db.query(sql);
        return res.status(200).json({ success: true, habitaciones });
    } catch (err) {
        console.error("Error al obtener habitaciones:", err);
        return res.status(500).json({ success: false, message: 'Error al obtener habitaciones' });
    }
});

// Crear habitación (Admin / Supervisor)
app.post('/api/habitaciones', requireRoles('superadmin'), async (req, res) => {
    try {
        const { num_habitacion, tipo, precio_base, estado } = req.body;
        const sql = "INSERT INTO habitaciones (num_habitacion, tipo, precio_base, estado) VALUES (?, ?, ?, ?)";
        const [result] = await db.query(sql, [num_habitacion, tipo, precio_base, estado || 'LIBRE_LIMPIA']);
        res.status(201).json({ success: true, message: 'Habitación creada con éxito', id: result.insertId });
    } catch (err) {
        return res.status(500).json({ success: false, message: 'Error al registrar habitación' });
    }
});

// Eliminar habitación (Exclusivo Administrador)
app.delete('/api/habitaciones/:id', requireRoles('superadmin'), async (req, res) => {
    try {
        const { id } = req.params;
        const sql = "DELETE FROM habitaciones WHERE id = ?";
        await db.query(sql, [id]);
        res.status(200).json({ success: true, message: 'Habitación eliminada correctamente' });
    } catch (err) {
        return res.status(500).json({ success: false, message: 'No se puede eliminar, tiene registros asociados.' });
    }
});

// Cambiar estado operativo (Supervisor: Mantenimiento o Limpieza Semanal)
app.put('/api/habitaciones/:id/estado-operativo', requireRoles('supervisor', 'admin', 'superadmin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { estado, motivo } = req.body;

        const sql = "UPDATE habitaciones SET estado = ?, motivo_mantenimiento = ? WHERE id = ?";
        await db.query(sql, [estado, motivo || null, id]);

        return res.status(200).json({ success: true, message: "Estado operativo actualizado" });
    } catch (err) {
        console.error("Error al actualizar estado operativo:", err);
        return res.status(500).json({ success: false, message: "Error en el servidor" });
    }
});

// Actualizar estado genérico (para cambios manuales permitidos)
app.put('/api/habitaciones/:id/estado', requireRoles('admin', 'supervisor', 'superadmin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { estado } = req.body;

        // Validamos que el estado recibido sea uno de los permitidos en la base de datos
        const estadosPermitidos = ['LIBRE_LIMPIA', 'LIBRE_SUCIA', 'OCUPADA', 'RESERVADA', 'MANTENIMIENTO', 'LIMPIEZA_SEMANAL'];
        
        if (!estadosPermitidos.includes(estado)) {
            return res.status(400).json({ success: false, message: "Estado de habitación no válido" });
        }

        const sql = "UPDATE habitaciones SET estado = ? WHERE id = ?";
        await db.query(sql, [estado, id]);

        return res.status(200).json({ success: true, message: "Estado actualizado correctamente" });
    } catch (err) {
        console.error("Error al actualizar estado:", err);
        return res.status(500).json({ success: false, message: "Error en el servidor: " + err.message });
    }
});

app.post('/api/rentas/check-in', requireRoles('recepcion', 'admin', 'superadmin'), async (req, res) => {
    try {
        const habitacion_id = req.body.habitacion_id || req.body.habitacionId;
        const precio_cobrado = req.body.precio_cobrado || req.body.precioCobrado;
        const vehiculo = req.body.vehiculo;

        if (!habitacion_id || !precio_cobrado) {
            return res.status(400).json({ success: false, message: 'Faltan datos obligatorios.' });
        }

        const clienteIdDefault = 1;
        const sqlRenta = "INSERT INTO rentas (habitacion_id, cliente_id, precio_cobrado, estado, vehiculo, created_at) VALUES (?, ?, ?, 'ACTIVA', ?, NOW())";
        const [renta] = await db.query(sqlRenta, [habitacion_id, clienteIdDefault, precio_cobrado, vehiculo]);

        const sqlHab = "UPDATE habitaciones SET estado = 'OCUPADA' WHERE id = ?";
        await db.query(sqlHab, [habitacion_id]);

        return res.status(201).json({
            success: true,
            message: 'Check-in realizado con éxito',
            renta_id: renta.insertId
        });
    } catch (err) {
        console.error("Error SQL Renta:", err);
        return res.status(500).json({ success: false, message: 'Error SQL Renta: ' + err.message });
    }
});

app.put('/api/habitaciones/:id/checkout', requireRoles('recepcion', 'admin', 'superadmin'), async (req, res) => {
    try {
        const { id } = req.params;
        const sqlCerrarRenta = "UPDATE rentas SET estado = 'FINALIZADA', fecha_checkout = NOW() WHERE habitacion_id = ? AND estado = 'ACTIVA'";
        await db.query(sqlCerrarRenta, [id]);

        const sqlHab = "UPDATE habitaciones SET estado = 'LIBRE_SUCIA' WHERE id = ?";
        await db.query(sqlHab, [id]);

        return res.status(200).json({ success: true, message: 'Check-out procesado con éxito. Habitación marcada como sucia.' });
    } catch (err) {
        console.error("Error al hacer Check-out:", err);
        return res.status(500).json({ success: false, message: 'Error al procesar el Check-out.' });
    }
});

//Editar habitación (Admin)
app.put('/api/habitaciones/:id', requireRoles('superadmin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { num_habitacion, tipo, precio_base } = req.body;
        
        await db.query(
            "UPDATE habitaciones SET num_habitacion = ?, tipo = ?, precio_base = ? WHERE id = ?",
            [num_habitacion, tipo, precio_base, id]
        );
        
        res.json({ success: true, message: "Habitación actualizada correctamente" });
    } catch (error) {
        console.error("Error al actualizar habitación:", error);
        res.status(500).json({ error: error.message });
    }
});

// COMPLETAR LIMPIEZA Y GUARDAR FOTO BASE64 EN LA TABLA
app.post('/api/habitaciones/:id/completar-limpieza', requireRoles('recamarista', 'supervisor', 'admin', 'superadmin'), async (req, res) => {
    try {
        const { id: habitacion_id } = req.params;
        const { tipo_limpieza, recamarista_id, checks, foto_base64 } = req.body;

        if (!foto_base64) {
            return res.status(400).json({ success: false, message: 'La fotografía de evidencia es obligatoria.' });
        }

        const checksParseados = typeof checks === 'string' ? checks : JSON.stringify(checks);

        await db.query(
            `INSERT INTO historial_limpiezas (habitacion_id, recamarista_id, tipo_limpieza, checks_realizados, ruta_foto) VALUES (?, ?, ?, ?, ?)`,
            [habitacion_id, recamarista_id, tipo_limpieza, checksParseados, foto_base64]
        );

        await db.query(`UPDATE habitaciones SET estado = 'LIBRE_LIMPIA' WHERE id = ?`, [habitacion_id]);

        res.status(200).json({ success: true, message: 'Limpieza registrada y habitación liberada con éxito.' });
    } catch (error) {
        console.error("Error al registrar limpieza:", error);
        res.status(500).json({ success: false, message: 'Error interno en el servidor' });
    }
});

// ENDPOINT PARA RENOVAR RENTA (OTRAS 4 HORAS)
app.post('/api/rentas/renovar', requireRoles('recepcion', 'admin', 'superadmin'), async (req, res) => {
    try {
        const { habitacion_id, precio_cobrado } = req.body;

        if (!habitacion_id || !precio_cobrado) {
            return res.status(400).json({ success: false, message: 'Faltan datos obligatorios.' });
        }

        // 1. Finalizar la renta anterior (para que el reporte marque que esa primera etapa terminó)
        const sqlCerrarRenta = "UPDATE rentas SET estado = 'FINALIZADA', fecha_checkout = NOW() WHERE habitacion_id = ? AND estado = 'ACTIVA'";
        await db.query(sqlCerrarRenta, [habitacion_id]);

        // 2. Insertar una nueva renta que comenzará a contar desde este instante
        const clienteIdDefault = 1;
        const sqlNuevaRenta = "INSERT INTO rentas (habitacion_id, cliente_id, precio_cobrado, estado, created_at) VALUES (?, ?, ?, 'ACTIVA', NOW())";
        const [renta] = await db.query(sqlNuevaRenta, [habitacion_id, clienteIdDefault, precio_cobrado]);

        // Nota: No actualizamos el estado de la habitación porque ya está en 'OCUPADA'

        return res.status(201).json({
            success: true,
            message: 'Estancia renovada con éxito',
            renta_id: renta.insertId
        });
    } catch (err) {
        console.error("Error al renovar renta:", err);
        return res.status(500).json({ success: false, message: 'Error interno al renovar.' });
    }
});

// CONSULTAR HISTORIAL Y FOTOGRAFÍAS PARA ADMINISTRADOR Y SUPERVISOR
app.get('/api/habitaciones/:id/historial-limpiezas', requireRoles('supervisor', 'admin', 'superadmin'), async (req, res) => {
    try {
        const { id } = req.params;
        const [historial] = await db.query(
            `SELECT hl.*, u.nombre as recamarista_nombre 
             FROM historial_limpiezas hl 
             LEFT JOIN usuarios u ON hl.recamarista_id = u.id 
             WHERE hl.habitacion_id = ? 
             ORDER BY hl.fecha_hora DESC`,
            [id]
        );

        const historialFormateado = historial.map(item => {
            let foto = item.ruta_foto;
            
            // Si la cadena existe pero no incluye el encabezado data:image, se lo anteponemos
            if (foto && !foto.startsWith('data:image')) {
                foto = `data:image/jpeg;base64,${foto}`;
            }

            return {
                ...item,
                foto_url: foto
            };
        });

        res.status(200).json({ success: true, historial: historialFormateado });
    } catch (error) {
        console.error("Error al obtener historial:", error);
        res.status(500).json({ success: false, message: 'Error al obtener el historial.' });
    }
});

app.post('/api/reservaciones', requireRoles('recepcion', 'supervisor', 'admin', 'superadmin'), async (req, res) => {
    try {
        const {
            habitacion_id,
            nombre_cliente, nombre,
            direccion_cliente, direccion,
            telefono_cliente, telefono,
            fecha_reservacion,
            hora_reservacion
        } = req.body;

        const clienteNombre = nombre_cliente || nombre;
        const clienteDireccion = direccion_cliente || direccion || 'Sin dirección';
        const clienteTelefono = telefono_cliente || telefono || null;

        if (!habitacion_id || !clienteNombre || !fecha_reservacion || !hora_reservacion) {
            return res.status(400).json({ success: false, message: 'Faltan datos obligatorios para la reservación.' });
        }

        const sqlVerificarConflicto = `
            SELECT r.id, r.created_at, h.estado 
            FROM rentas r 
            JOIN habitaciones h ON r.habitacion_id = h.id 
            WHERE r.habitacion_id = ? AND r.estado = 'ACTIVA'
        `;

        const [rentasActivas] = await db.query(sqlVerificarConflicto, [habitacion_id]);

        if (rentasActivas.length > 0) {
            const rentaActual = rentasActivas[0];
            const horaInicioRenta = new Date(rentaActual.created_at);
            const finEstanciaYLimpiezaMinutos = (horaInicioRenta.getHours() * 60 + horaInicioRenta.getMinutes()) + (4 * 60) + 30;

            const [hReq, mReq] = hora_reservacion.split(':').map(Number);
            const horaReservacionMinutos = hReq * 60 + mReq;

            const hoy = new Date().toISOString().split('T')[0];
            if (fecha_reservacion === hoy && horaReservacionMinutos < finEstanciaYLimpiezaMinutos) {
                const horaLibreH = Math.floor(finEstanciaYLimpiezaMinutos / 60);
                const horaLibreM = finEstanciaYLimpiezaMinutos % 60;
                const horaFormateada = `${String(horaLibreH).padStart(2, '0')}:${String(horaLibreM).padStart(2, '0')}`;

                return res.status(400).json({
                    success: false,
                    message: `No se puede reservar. La habitación está ocupada y se liberará aproximadamente a las ${horaFormateada} hrs.`
                });
            }
        }

        const sqlCliente = "INSERT INTO clientes (nombre_completo, direccion, telefono) VALUES (?, ?, ?)";
        const [clienteRes] = await db.query(sqlCliente, [clienteNombre, clienteDireccion, clienteTelefono]);
        const clienteId = clienteRes.insertId;

        const sqlReserva = "INSERT INTO reservaciones (habitacion_id, cliente_id, fecha_reservacion, hora_reservacion, estado) VALUES (?, ?, ?, ?, 'PENDIENTE')";
        const [reservaRes] = await db.query(sqlReserva, [habitacion_id, clienteId, fecha_reservacion, hora_reservacion]);

        res.status(201).json({
            success: true,
            message: 'Reservación creada con éxito',
            reservacion_id: reservaRes.insertId
        });
    } catch (err) {
        console.error("Error al procesar reservación:", err);
        return res.status(500).json({ success: false, message: 'Error en el servidor al registrar la reservación' });
    }
});

app.put('/api/reservas/cancelar/:id', requireRoles('recepcion', 'admin', 'superadmin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { motivo_cancelacion } = req.body;

        const sql = "UPDATE reservaciones SET estado = 'CANCELADA', motivo_cancelacion = ? WHERE id = ?";
        await db.query(sql, [motivo_cancelacion || 'Cancelado por recepción', id]);

        res.status(200).json({ success: true, message: 'Reservación cancelada correctamente' });
    } catch (err) {
        console.error("Error al cancelar reservación:", err);
        return res.status(500).json({ success: false, message: 'No se pudo cancelar la reservación' });
    }
});

app.get('/api/usuarios', requireRoles('superadmin'), async (req, res) => {
    try {
        const [results] = await db.query("SELECT id, nombre, correo, rol FROM usuarios ORDER BY id ASC");
        res.status(200).json({ success: true, usuarios: results });
    } catch (err) {
        console.error("Error al consultar usuarios:", err);
        return res.status(500).json({ success: false, message: 'Error al obtener usuarios' });
    }
});

app.post('/api/usuarios', requireRoles('superadmin'), async (req, res) => {
    try {
        const { nombre, correo, password, rol } = req.body;
        const correoFinal = correo;
        const rolesPermitidos = ['recepcion', 'recamarista', 'supervisor', 'admin', 'superadmin'];

        if (!nombre || !correoFinal || !password || !rol) {
            return res.status(400).json({ success: false, message: "Todos los campos son obligatorios" });
        }
        if (!rolesPermitidos.includes(String(rol).toLowerCase())) {
            return res.status(400).json({ success: false, message: "El rol seleccionado no es válido" });
        }
        if (String(password).length < 8) {
            return res.status(400).json({ success: false, message: "La contraseña debe tener al menos 8 caracteres" });
        }

        // Encriptar contraseña
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const sql = "INSERT INTO usuarios (nombre, correo, password, rol) VALUES (?, ?, ?, ?)";
        await db.query(sql, [nombre, correoFinal, hashedPassword, String(rol).toLowerCase()]);

        return res.status(201).json({ success: true, message: "Usuario registrado con éxito" });
    } catch (err) {
        console.error("Error al registrar usuario:", err);
        return res.status(500).json({ success: false, message: "Error en el servidor: " + err.message });
    }
});

// Actualizar un usuario existente (Administrador del Sistema)
app.put('/api/usuarios/:id', requireRoles('superadmin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { nombre, correo, rol, password } = req.body;
        const correoFinal = correo; 
        const rolFinal = String(rol || '').toLowerCase();
        const rolesPermitidos = ['recepcion', 'recamarista', 'supervisor', 'admin', 'superadmin'];

        if (!nombre || !correoFinal || !rolesPermitidos.includes(rolFinal)) {
            return res.status(400).json({ success: false, message: "Los datos del usuario o su rol no son válidos" });
        }
        if (password && String(password).length < 8) {
            return res.status(400).json({ success: false, message: "La contraseña debe tener al menos 8 caracteres" });
        }

        const [usuariosObjetivo] = await db.query('SELECT id, rol FROM usuarios WHERE id = ?', [id]);
        if (usuariosObjetivo.length === 0) {
            return res.status(404).json({ success: false, message: "No se encontró el usuario" });
        }
        const usuarioObjetivo = usuariosObjetivo[0];
        const rolAnterior = String(usuarioObjetivo.rol).toLowerCase();

        if (String(usuarioObjetivo.id) === String(req.usuario.id) && rolFinal !== 'superadmin') {
            return res.status(400).json({ success: false, message: "No puede quitarse sus propios privilegios de superadministrador" });
        }
        if (rolAnterior === 'superadmin' && rolFinal !== 'superadmin') {
            const [superAdministradores] = await db.query("SELECT COUNT(*) AS total FROM usuarios WHERE LOWER(rol) = 'superadmin'");
            if (Number(superAdministradores[0].total) <= 1) {
                return res.status(409).json({ success: false, message: "Debe existir al menos un superadministrador activo" });
            }
        }

        // Si se proporciona una contraseña nueva, la encriptamos. Si no, actualizamos solo los datos.
        if (password && password.trim() !== '') {
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);
            
            const sql = "UPDATE usuarios SET nombre = ?, correo = ?, rol = ?, password = ? WHERE id = ?";
            await db.query(sql, [nombre, correoFinal, rolFinal, hashedPassword, id]);
            const tokenActual = obtenerTokenSesion(req);
            for (const [token, sesion] of sesiones) {
                if (String(sesion.usuarioId) === String(id) && token !== tokenActual) sesiones.delete(token);
            }
        } else {
            const sql = "UPDATE usuarios SET nombre = ?, correo = ?, rol = ? WHERE id = ?";
            await db.query(sql, [nombre, correoFinal, rolFinal, id]);
        }

        return res.status(200).json({ success: true, message: "Usuario actualizado correctamente" });
    } catch (err) {
        console.error("Error al actualizar usuario:", err);
        return res.status(500).json({ success: false, message: "Error en el servidor al actualizar" });
    }
});

app.delete('/api/usuarios/:id', requireRoles('superadmin'), async (req, res) => {
    try {
        const { id } = req.params;
        if (String(id) === String(req.usuario.id)) {
            return res.status(400).json({ success: false, message: "No puede eliminar la cuenta superadministradora con la que inició sesión" });
        }

        const [usuariosObjetivo] = await db.query('SELECT id, rol FROM usuarios WHERE id = ?', [id]);
        if (usuariosObjetivo.length === 0) {
            return res.status(404).json({ success: false, message: "No se encontró el usuario" });
        }
        if (String(usuariosObjetivo[0].rol).toLowerCase() === 'superadmin') {
            const [superAdministradores] = await db.query("SELECT COUNT(*) AS total FROM usuarios WHERE LOWER(rol) = 'superadmin'");
            if (Number(superAdministradores[0].total) <= 1) {
                return res.status(409).json({ success: false, message: "Debe existir al menos un superadministrador activo" });
            }
        }
        await db.query("DELETE FROM usuarios WHERE id = ?", [id]);
        for (const [token, sesion] of sesiones) {
            if (String(sesion.usuarioId) === String(id)) sesiones.delete(token);
        }
        res.status(200).json({ success: true, message: 'Usuario eliminado correctamente' });
    } catch (err) {
        console.error("Error al eliminar usuario:", err);
        return res.status(500).json({ success: false, message: 'No se pudo eliminar el usuario' });
    }
});

app.put('/api/habitaciones/:id/limpiar', requireRoles('recamarista', 'supervisor', 'admin', 'superadmin'), async (req, res) => {
    try {
        const { id } = req.params;
        const sql = "UPDATE habitaciones SET estado = 'LIBRE_LIMPIA' WHERE id = ?";
        await db.query(sql, [id]);

        res.status(200).json({ success: true, message: 'Habitación limpia y disponible de nuevo.' });
    } catch (err) {
        console.error("Error al marcar habitación como limpia:", err);
        return res.status(500).json({ success: false, message: 'No se pudo actualizar el estado de limpieza.' });
    }
});

app.get('/api/reportes/recepcion', requireRoles('recepcion', 'supervisor', 'admin', 'superadmin'), async (req, res) => {
    try {
        const { periodo, fecha_inicio, fecha_fin } = req.query;

        const periodosPermitidos = ['dia', 'semana', 'mes', 'personalizado'];
        if (!periodosPermitidos.includes(periodo)) {
            return res.status(400).json({ success: false, message: 'El periodo solicitado no es válido.' });
        }

        let condicionCheckin = '1 = 1';
        let condicionCheckout = '1 = 1';
        let parametrosCheckin = [];
        let parametrosCheckout = [];

        if (periodo === 'personalizado') {
            if (!fecha_inicio || !fecha_fin || fecha_inicio > fecha_fin) {
                return res.status(400).json({ success: false, message: 'El rango de fechas no es válido.' });
            }
            condicionCheckin = 'DATE(r.created_at) BETWEEN ? AND ?';
            condicionCheckout = 'DATE(r.fecha_checkout) BETWEEN ? AND ?';
            parametrosCheckin = [fecha_inicio, fecha_fin];
            parametrosCheckout = [fecha_inicio, fecha_fin];
        } else if (periodo === 'dia') {
            condicionCheckin = 'DATE(r.created_at) = CURDATE()';
            condicionCheckout = 'DATE(r.fecha_checkout) = CURDATE()';
        } else if (periodo === 'semana') {
            condicionCheckin = 'YEARWEEK(r.created_at, 1) = YEARWEEK(CURDATE(), 1)';
            condicionCheckout = 'YEARWEEK(r.fecha_checkout, 1) = YEARWEEK(CURDATE(), 1)';
        } else if (periodo === 'mes') {
            condicionCheckin = 'MONTH(r.created_at) = MONTH(CURDATE()) AND YEAR(r.created_at) = YEAR(CURDATE())';
            condicionCheckout = 'MONTH(r.fecha_checkout) = MONTH(CURDATE()) AND YEAR(r.fecha_checkout) = YEAR(CURDATE())';
        }

        const query = `
            SELECT r.*, h.num_habitacion,
                   CASE WHEN ${condicionCheckin} THEN 1 ELSE 0 END AS checkin_en_periodo,
                   CASE WHEN ${condicionCheckout} THEN 1 ELSE 0 END AS checkout_en_periodo
            FROM rentas r
            LEFT JOIN habitaciones h ON r.habitacion_id = h.id
            WHERE (${condicionCheckin}) OR (${condicionCheckout})
            ORDER BY r.created_at DESC
        `;
        const params = [
            ...parametrosCheckin,
            ...parametrosCheckout,
            ...parametrosCheckin,
            ...parametrosCheckout
        ];
        const [detalle] = await db.query(query, params);

        const check_ins = detalle.filter(item => Number(item.checkin_en_periodo) === 1).length;
        const check_outs = detalle.filter(item => Number(item.checkout_en_periodo) === 1).length;
        const ingresos_totales = detalle.reduce(
            (total, item) => total + (Number(item.checkin_en_periodo) === 1 ? Number(item.precio_cobrado || 0) : 0),
            0
        );
        
        res.json({
            resumen: {
                total_estancias: check_ins,
                check_ins,
                check_outs,
                ingresos_totales
            },
            detalle
        });
    } catch (err) {
        console.error("Error en reporte:", err);
        res.status(500).json({ error: err.message });
    }
});

// ENDPOINT PARA OBTENER EL HISTORIAL GENERAL DE LIMPIEZAS (AUDITORÍA)
app.get('/api/limpiezas/historial', requireRoles('supervisor', 'admin', 'superadmin'), async (req, res) => {
    try {
        const sqlHistorial = `
            SELECT hl.*, h.num_habitacion, u.nombre as recamarista_nombre 
            FROM historial_limpiezas hl
            JOIN habitaciones h ON hl.habitacion_id = h.id
            LEFT JOIN usuarios u ON hl.recamarista_id = u.id
            ORDER BY hl.fecha_hora DESC
        `;
        const [rows] = await db.query(sqlHistorial);
        return res.status(200).json({ success: true, limpiezas: rows });
    } catch (err) {
        console.error("Error al obtener historial de limpiezas:", err);
        return res.status(500).json({ success: false, message: 'Error interno al cargar el historial.' });
    }
});

app.use((req, res) => {
    res.sendFile(path.join(rutaFrontend, 'index.html'));
});

// Iniciar servidor en puerto 4000
const puerto = Number(process.env.PORT) || 4000;
app.listen(puerto, () => {
    console.log(`Servidor backend corriendo en el puerto ${puerto}.`);
});