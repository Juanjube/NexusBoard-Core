import React, { useState } from 'react';
import { ScreenId, UserProfile } from '../types';
import { Button, Input } from '../components/ui';

interface AuthScreenProps {
  onLoginSuccess: (user: UserProfile) => void;
  onNavigate: (screen: ScreenId) => void;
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
      avatarUrl:
        'https://lh3.googleusercontent.com/aida-public/AB6AXuD6wziO5qELSfTqQiU2W2hSCazNFp_zLZvKiNim7cYcZERuveuD5oeQ8tdzlemRoTChrhTnJZ-4MycE9HED8APHEb97fbgKxBYvGj0MUoLA8KUfzlXr2BVDwjWhS5kA-YKxkm3bf7yWVF39KaZa8yD7D7kzLoKoMCxx61JR6wMZOvW8Dbtzu9Roz4IY48VXYgpxla_TaLuleFElC3Q93f9VLobxSOSM8T5vO37VPa9pp-8G707WEBD0aA',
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
      avatarUrl:
        'https://lh3.googleusercontent.com/aida-public/AB6AXuD6wziO5qELSfTqQiU2W2hSCazNFp_zLZvKiNim7cYcZERuveuD5oeQ8tdzlemRoTChrhTnJZ-4MycE9HED8APHEb97fbgKxBYvGj0MUoLA8KUfzlXr2BVDwjWhS5kA-YKxkm3bf7yWVF39KaZa8yD7D7kzLoKoMCxx61JR6wMZOvW8Dbtzu9Roz4IY48VXYgpxla_TaLuleFElC3Q93f9VLobxSOSM8T5vO37VPa9pp-8G707WEBD0aA',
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
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-tertiary/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md bg-surface-container-low border border-outline-variant/35 rounded-2xl shadow-2xl p-6 sm:p-8 flex flex-col gap-6 relative z-10 animate-fade-in">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center shadow-lg shadow-primary/30">
            <span className="material-symbols-outlined text-on-primary text-[26px]" aria-hidden="true">
              hub
            </span>
          </div>
          <h1 className="nx-h2 text-on-surface">NexusBoard Core</h1>
          <p className="nx-caption text-outline">
            {isRegister
              ? 'Crea tu cuenta de equipo y comienza a colaborar'
              : 'Inicia sesión en tu espacio de trabajo colaborativo'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <Input
              id="auth-username"
              label="Nombre de Usuario"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Juan Martínez"
            />
          )}

          <Input
            id="auth-email"
            label="Correo Electrónico"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@correo.com"
            autoComplete="email"
          />

          <Input
            id="auth-password"
            label="Contraseña"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
          />

          {isRegister && (
            <Input
              id="auth-role"
              label="Rol en el Equipo"
              type="text"
              value={teamRole}
              onChange={(e) => setTeamRole(e.target.value)}
              placeholder="ej. Diseñador Senior / Desarrollador"
            />
          )}

          <Button type="submit" variant="primary" size="lg" className="w-full mt-2">
            {isRegister ? 'Registrar Cuenta & Iniciar' : 'Iniciar Sesión'}
          </Button>
        </form>

        <div className="flex flex-col gap-2 pt-3 border-t border-outline-variant/25">
          <Button
            variant="secondary"
            icon="bolt"
            onClick={handleDemoLogin}
            className="w-full"
          >
            Entrar Rápido (Modo Demo Cowork)
          </Button>

          <div className="flex items-center justify-center gap-1.5 text-xs text-outline pt-2">
            <span>{isRegister ? '¿Ya tienes una cuenta?' : '¿No tienes cuenta?'}</span>
            <button
              type="button"
              onClick={() => setIsRegister(!isRegister)}
              className="text-primary font-semibold hover:underline min-h-[36px] px-1 cursor-pointer"
            >
              {isRegister ? 'Inicia sesión' : 'Regístrate aquí'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
