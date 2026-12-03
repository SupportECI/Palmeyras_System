import conquistador from '../assets/logo.svg';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Eye, EyeOff } from 'lucide-react';

export default function Login() {
    const navigate = useNavigate();

    /* Estados para correo y contraseña  */
    const [correo, setCorreo] = useState(() => localStorage.getItem('correoRecordado') || "");
    const [recordarCorreo, setRecordarCorreo] = useState(() => Boolean(localStorage.getItem('correoRecordado')));
    const [password, setPassword] = useState("");
    const [mostrarPassword, setMostrarPassword] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    // Función para sanitizar el correo
    const handleCorreoChange = (e) => {
        const valor = e.target.value;
        const limpio = valor.replace(/[^a-zA-Z0-9@._-]/g, '');
        setCorreo(limpio);
    };

    // Función para sanitizar la contraseña
    const handlePasswordChange = (e) => {
        const valor = e.target.value;
        setPassword(valor);
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setError("");

        // Validación previa en frontend
        const correoTrim = correo.trim().toLowerCase();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(correoTrim)) {
            setError("Por favor ingrese un correo electrónico válido.");
            return;
        }

        if (password.length < 4) {
            setError("La contraseña no es válida.");
            return;
        }

        setLoading(true);

        try {
            const response = await api.post('/login', {
                correo: correoTrim,
                password: password
            });

            const { usuario } = response.data;

            localStorage.setItem('usuario', JSON.stringify(usuario));
            if (recordarCorreo) {
                localStorage.setItem('correoRecordado', correoTrim);
            } else {
                localStorage.removeItem('correoRecordado');
            }

            const rol = usuario.rol ? usuario.rol.toLowerCase() : '';

            switch (rol) {
                case 'recepcion':
                    navigate('/dashboard/recepcionista');
                    break;
                case 'recamarista':
                    navigate('/dashboard/recamarista');
                    break;
                case 'supervisor':
                    navigate('/dashboard/supervisor');
                    break;
                case 'admin':
                    navigate('/dashboard/administrador');
                    break;
                case 'superadmin':
                    navigate('/dashboard/superadmin');
                    break;
                default:
                    setError('Rol no encontrado o no autorizado');
            }
        } catch (error) {
            if (error.response?.status === 401) {
                setError('Correo o contraseña incorrectos');
            } else if (error.response?.status === 400) {
                setError(error.response.data.message);
            } else {
                setError('Ocurrió un error, intente de nuevo');
            }
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen min-h-dvh lg:h-screen w-full flex overflow-hidden bg-white">
            {/* Imagen lateral */}
            <div className="hidden lg:flex lg:w-1/2 xl:w-3/5 h-full bg-gray-900/95 overflow-hidden items-center justify-center">
                <img src={conquistador} alt="conquistador" className="w-90 h-90" />
            </div>

            <div className="w-full lg:w-1/2 xl:w-2/5 min-h-screen min-h-dvh lg:h-full flex flex-col items-center justify-center px-4 sm:px-10 md:px-16 py-8 lg:py-12 overflow-y-auto">
                <form action="" autoComplete="on" onSubmit={handleLogin} className="w-full max-w-md flex flex-col items-center justify-center my-auto">
                    <h2 className="text-3xl sm:text-4xl text-gray-900 font-medium text-center">Inicia Sesión</h2>
                    <p className="text-sm text-gray-500/90 mt-2 text-center">Bienvenido de vuelta</p>

                    <div className="flex items-center w-full bg-transparent border border-gray-300/60 h-12 rounded-full overflow-hidden pl-5 gap-2 mt-9">
                        <svg width="15" height="11" viewBox='0 0 16 11' fill='none' xmlns='http://www.w3.org/2000/svg'>
                            <path fillRule="evenodd" clipRule="evenodd" d="M0 .55.571 0H15.43l.57.55v9.9l-.571.55H.57L0 10.45zm1.143 1.138V9.9h13.714V1.69l-6.503 4.8h-.697zM13.749 1.1H2.25L8 5.356z" fill="#6B7280" />
                        </svg>
                        <input
                            type="email"
                            name="username"
                            autoComplete="username"
                            placeholder='Email'
                            value={correo}
                            onChange={handleCorreoChange}
                            className='bg-transparent text-gray-700 outline-none placeholder:text-gray-400 text-xs sm:text-sm w-full h-full pr-5'
                            required
                        />
                    </div>

                    <div className='flex items-center mt-4 w-full bg-transparent border border-gray-300/60 h-12 rounded-full overflow-hidden pl-5 pr-3 gap-2'>
                        <svg width="12" height="16" viewBox='0 0 13 17' fill='none' xmlns='http://www.w3.org/2000/svg'>
                            <path d="M13 8.5c0-.938-.729-1.7-1.625-1.7h-.812V4.25C10.563 1.907 8.74 0 6.5 0S2.438 1.907 2.438 4.25V6.8h-.813C.729 6.8 0 7.562 0 8.5v6.8c0 .938.729 1.7 1.625 1.7h9.75c.896 0 1.625-.762 1.625-1.7zM4.063 4.25c0-1.406 1.093-2.55 2.437-2.55s2.438 1.144 2.438 2.55V6.8H4.061z" fill="#6B7280" />
                        </svg>
                        <input
                            type={mostrarPassword ? 'text' : 'password'}
                            name="password"
                            autoComplete="current-password"
                            placeholder='Contraseña'
                            value={password}
                            onChange={handlePasswordChange}
                            className='bg-transparent text-gray-700 placeholder:text-gray-400 outline-none text-xs sm:text-sm w-full h-full'
                            required
                        />
                        <button
                            type="button"
                            onClick={() => setMostrarPassword((visible) => !visible)}
                            className="shrink-0 p-1 text-gray-500 hover:text-gray-800 cursor-pointer"
                            aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                            title={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        >
                            {mostrarPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                    </div>

                    <div className="w-full mt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <label htmlFor="recordar-correo" className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                            <input
                                id="recordar-correo"
                                type="checkbox"
                                checked={recordarCorreo}
                                onChange={(e) => setRecordarCorreo(e.target.checked)}
                                className="w-4 h-4 accent-red-600 cursor-pointer"
                            />
                            Recordar mi correo
                        </label>
                        <span className="text-xs text-gray-500">
                            El navegador puede ofrecer guardar la contraseña.
                        </span>
                    </div>

                    {error && (
                        <p className='text-red-600 text-sm mt-4 text-center' role="alert">{error}</p>
                    )}

                    <button type='submit' className='mt-6 w-full h-12 rounded-full text-white bg-[#FF0000] hover:opacity-90 transition-opacity cursor-pointer font-medium text-sm'>
                        {loading ? 'Ingresando...' : 'Ingresar'}
                    </button>
                </form>
            </div>
        </div>
    )
}