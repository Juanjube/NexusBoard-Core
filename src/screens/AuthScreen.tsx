import React, { useState } from 'react';
import { UserProfile } from '../types';

interface AuthScreenProps {
  onLoginSuccess: (user: UserProfile) => void;
  onNavigate: (screen: any) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onLoginSuccess, onNavigate }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('juan.martinez@nexusboard.io');
  const [password, setPassword] = useState('********');
  const [username, setUsername] = useState('Juan Martínez');
  const [teamRole, setTeamRole] = useState('Líder de Sesión & Arquitecto Principal');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const mockUser: UserProfile = {
      username: username.trim() || 'Juan Martínez',
      email: email.trim() || 'juan@nexusboard.io',
      avatarUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuD6wziO5qELSfTqQiU2W2hSCazNFp_zLZvKiNim7cYcZERuveuD5oeQ8tdzlemRoTChrhTnJZ-4MycE9HED8APHEb97fbgKxBYvGj0MUoLA8KUfzlXr2BVDwjWhS5kA-YKxkm3bf7yWVF39KaZa8yD7D7kzLoKoMCxx61JR6wMZOvW8Dbtzu9Roz4IY48VXYgpxla_TaLuleFElC3Q93f9VLobxSOSM8T5vO37VPa9pp-8G707WEBD0aA',
      avatarLetter: 'JM',
      avatarColor: '#3B82F6',
      teamRole: teamRole.trim() || 'Líder de Sesión',
      teamName: 'Core Product Lab',
      language: 'es',
      stats: {
        tasksCompleted: 42,
        boardsCreated: 14,
        upcomingEvents: 8,
        focusHours: '128h',
      },
    };
    onLoginSuccess(mockUser);
    onNavigate('dashboard');
  };

  const handleDemoLogin = () => {
    const demoUser: UserProfile = {
      username: 'Juan Martínez',
      email: 'juan.martinez@nexusboard.io',
      avatarUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuD6wziO5qELSfTqQiU2W2hSCazNFp_zLZvKiNim7cYcZERuveuD5oeQ8tdzlemRoTChrhTnJZ-4MycE9HED8APHEb97fbgKxBYvGj0MUoLA8KUfzlXr2BVDwjWhS5kA-YKxkm3bf7yWVF39KaZa8yD7D7kzLoKoMCxx61JR6wMZOvW8Dbtzu9Roz4IY48VXYgpxla_TaLuleFElC3Q93f9VLobxSOSM8T5vO37VPa9pp-8G707WEBD0aA',
      avatarLetter: 'JM',
      avatarColor: '#3B82F6',
      teamRole: 'Líder de Sesión',
      teamName: 'Core Product Lab',
      language: 'es',
      stats: { tasksCompleted: 42, boardsCreated: 14, upcomingEvents: 8, focusHours: '128h' },
    };
    onLoginSuccess(demoUser);
    onNavigate('dashboard');
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background glow effects */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-tertiary/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-md bg-surface-container-low border border-outline-variant/30 rounded-2xl shadow-2xl p-8 flex flex-col gap-6 relative z-10 animate-fade-in">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center shadow-[0_0_20px_rgba(192,193,255,0.5)]">
            <span className="material-symbols-outlined text-surface text-[26px]">hub</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-on-surface">NexusBoard PRO</h1>
          <p className="text-xs text-outline">
            {isRegister ? 'Crea tu cuenta de equipo y comienza a colaborar' : 'Inicia sesión en tu espacio de trabajo colaborativo'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase text-outline font-semibold">Nombre de Usuario</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Juan Martínez"
                className="w-full bg-surface-container-lowest text-on-surface px-3.5 py-2.5 rounded-xl border border-outline-variant/30 focus:border-primary outline-none text-sm"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase text-outline font-semibold">Correo Electrónico</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              className="w-full bg-surface-container-lowest text-on-surface px-3.5 py-2.5 rounded-xl border border-outline-variant/30 focus:border-primary outline-none text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase text-outline font-semibold">Contraseña</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-surface-container-lowest text-on-surface px-3.5 py-2.5 rounded-xl border border-outline-variant/30 focus:border-primary outline-none text-sm"
            />
          </div>

          {isRegister && (
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase text-outline font-semibold">Rol en el Equipo</label>
              <input
                type="text"
                value={teamRole}
                onChange={(e) => setTeamRole(e.target.value)}
                placeholder="ej. Diseñador Senior / Desarrollador"
                className="w-full bg-surface-container-lowest text-on-surface px-3.5 py-2.5 rounded-xl border border-outline-variant/30 focus:border-primary outline-none text-sm"
              />
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-primary text-on-primary font-semibold text-sm hover:opacity-95 transition-all shadow-lg shadow-primary/25 mt-2"
          >
            {isRegister ? 'Registrar Cuenta & Iniciar' : 'Iniciar Sesión'}
          </button>
        </form>

        <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant/20">
          <button
            type="button"
            onClick={handleDemoLogin}
            className="w-full py-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-medium transition-all border border-outline-variant/20 flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-[16px] text-primary">bolt</span>
            <span>Entrar Rápido (Modo Demo Cowork)</span>
          </button>

          <div className="flex items-center justify-center gap-1 text-xs text-outline pt-2">
            <span>{isRegister ? '¿Ya tienes una cuenta?' : '¿No tienes cuenta?'}</span>
            <button
              type="button"
              onClick={() => setIsRegister(!isRegister)}
              className="text-primary font-semibold hover:underline"
            >
              {isRegister ? 'Inicia sesión' : 'Regístrate aquí'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
