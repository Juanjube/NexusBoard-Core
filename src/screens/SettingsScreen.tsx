import React, { useState } from 'react';
import { UserProfile, ScreenId } from '../types';

interface SettingsScreenProps {
  user: UserProfile;
  onUpdateUser: (updated: UserProfile) => void;
  onNavigate: (screen: ScreenId) => void;
  onLogout?: () => void;
}

type SettingsTab = 'account' | 'region' | 'workspace';

interface LocalSettingsPrefs {
  timezone: string;
  dateFormat: string;
  weekStart: 'monday' | 'sunday' | 'saturday';
  twoFactorEnabled: boolean;
  realtimeSync: boolean;
  assignmentAlerts: boolean;
  keyboardShortcuts: boolean;
  density: 'comfortable' | 'compact';
}

const STORAGE_PREFS_KEY = 'nexusboard_settings_prefs_v1';

const DEFAULT_PREFS: LocalSettingsPrefs = {
  timezone: 'America/Bogota',
  dateFormat: '24h_dmy',
  weekStart: 'monday',
  twoFactorEnabled: true,
  realtimeSync: true,
  assignmentAlerts: true,
  keyboardShortcuts: true,
  density: 'comfortable',
};

function loadSavedPrefs(): LocalSettingsPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ user, onUpdateUser, onNavigate, onLogout }) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('account');

  // Saved baseline for dirty detection
  const [savedPrefs, setSavedPrefs] = useState<LocalSettingsPrefs>(() => loadSavedPrefs());

  // Account & Security state
  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(savedPrefs.twoFactorEnabled);

  // Language & Region state
  const [language, setLanguage] = useState<'es' | 'en'>(user.language || 'es');
  const [timezone, setTimezone] = useState(savedPrefs.timezone);
  const [dateFormat, setDateFormat] = useState(savedPrefs.dateFormat);
  const [weekStart, setWeekStart] = useState<'monday' | 'sunday' | 'saturday'>(savedPrefs.weekStart);

  // Workspace Preferences state
  const [realtimeSync, setRealtimeSync] = useState(savedPrefs.realtimeSync);
  const [assignmentAlerts, setAssignmentAlerts] = useState(savedPrefs.assignmentAlerts);
  const [keyboardShortcuts, setKeyboardShortcuts] = useState(savedPrefs.keyboardShortcuts);
  const [density, setDensity] = useState<'comfortable' | 'compact'>(savedPrefs.density);

  // Feedback state
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Validation & Dirty Checks
  const trimmedEmail = newEmail.trim();
  const isEmailEntered = trimmedEmail.length > 0;
  const isEmailValid = !isEmailEntered || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
  const hasEmailChange = isEmailEntered && trimmedEmail !== user.email;

  const hasAnyPasswordInput =
    currentPassword.length > 0 || newPassword.length > 0 || confirmPassword.length > 0;
  const passwordsMatch = newPassword === confirmPassword;
  const isPasswordValid =
    !hasAnyPasswordInput ||
    (currentPassword.trim().length > 0 && newPassword.length >= 8 && passwordsMatch);

  const hasAccountChanges =
    hasEmailChange || hasAnyPasswordInput || twoFactorEnabled !== savedPrefs.twoFactorEnabled;

  const hasRegionChanges =
    language !== (user.language || 'es') ||
    timezone !== savedPrefs.timezone ||
    dateFormat !== savedPrefs.dateFormat ||
    weekStart !== savedPrefs.weekStart;

  const hasWorkspaceChanges =
    realtimeSync !== savedPrefs.realtimeSync ||
    assignmentAlerts !== savedPrefs.assignmentAlerts ||
    keyboardShortcuts !== savedPrefs.keyboardShortcuts ||
    density !== savedPrefs.density;

  const isCurrentTabDirty =
    activeTab === 'account'
      ? hasAccountChanges
      : activeTab === 'region'
        ? hasRegionChanges
        : hasWorkspaceChanges;

  const canSave =
    isCurrentTabDirty &&
    (activeTab !== 'account' || (isEmailValid && isPasswordValid));

  const handleDiscard = () => {
    setErrorMessage('');
    setSuccessMessage('');
    if (activeTab === 'account') {
      setNewEmail('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTwoFactorEnabled(savedPrefs.twoFactorEnabled);
    } else if (activeTab === 'region') {
      setLanguage(user.language || 'es');
      setTimezone(savedPrefs.timezone);
      setDateFormat(savedPrefs.dateFormat);
      setWeekStart(savedPrefs.weekStart);
    } else {
      setRealtimeSync(savedPrefs.realtimeSync);
      setAssignmentAlerts(savedPrefs.assignmentAlerts);
      setKeyboardShortcuts(savedPrefs.keyboardShortcuts);
      setDensity(savedPrefs.density);
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage('');
    setErrorMessage('');

    if (activeTab === 'account') {
      if (isEmailEntered && !isEmailValid) {
        setErrorMessage('Ingresa un formato de correo electrónico válido.');
        return;
      }
      if (hasAnyPasswordInput && !isPasswordValid) {
        setErrorMessage('Verifica tu contraseña actual y asegúrate de que la nueva tenga al menos 8 caracteres y coincida.');
        return;
      }
    }

    const updatedPrefs: LocalSettingsPrefs = {
      timezone,
      dateFormat,
      weekStart,
      twoFactorEnabled,
      realtimeSync,
      assignmentAlerts,
      keyboardShortcuts,
      density,
    };

    try {
      window.localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(updatedPrefs));
    } catch {
      // Ignore storage errors
    }
    setSavedPrefs(updatedPrefs);

    onUpdateUser({
      ...user,
      email: hasEmailChange ? trimmedEmail : user.email,
      language,
    });

    if (activeTab === 'account') {
      setNewEmail('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }

    setSuccessMessage(
      activeTab === 'account'
        ? 'Cambios de cuenta y seguridad guardados correctamente.'
        : activeTab === 'region'
          ? 'Preferencias de idioma y región actualizadas.'
          : 'Preferencias del espacio guardadas.'
    );
    setTimeout(() => setSuccessMessage(''), 3500);
  };

  const selectClass =
    'w-full sm:w-72 bg-[#0b101b] text-slate-100 px-3.5 py-2 rounded-lg border border-white/10 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30 text-sm font-medium transition-colors';

  const inputClass =
    'w-full bg-[#0b101b] text-slate-100 placeholder:text-slate-500 px-3.5 py-2 rounded-lg border border-white/10 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30 text-sm transition-colors';

  const tabs: Array<{ id: SettingsTab; label: string; icon: string }> = [
    { id: 'account', label: 'Cuenta y Seguridad', icon: 'shield_person' },
    { id: 'region', label: 'Idioma y Región', icon: 'language' },
    { id: 'workspace', label: 'Preferencias del Espacio', icon: 'tune' },
  ];

  return (
    <div className="px-4 sm:px-6 py-6 sm:py-8 max-w-5xl mx-auto space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100">Configuración</h1>
          <p className="text-sm text-slate-400 mt-1">
            Administra tu cuenta, credenciales de seguridad, configuración regional y comportamiento del espacio de trabajo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="px-3.5 py-2 rounded-lg bg-[#121723] hover:bg-[#181f2e] text-slate-200 text-xs font-medium transition-colors border border-white/10 flex items-center gap-2 self-start sm:self-auto whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[16px] text-slate-400">arrow_back</span>
          <span>Volver al Perfil</span>
        </button>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-white/10 overflow-x-auto">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setSuccessMessage('');
                setErrorMessage('');
              }}
              className={`relative px-4 py-2.5 text-[13px] font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 border-b-2 -mb-px ${
                isActive
                  ? 'border-indigo-400 text-slate-100'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className={`material-symbols-outlined text-[17px] ${isActive ? 'text-indigo-400' : 'text-slate-500'}`}>
                {tab.icon}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Inline Feedback Banners */}
      {successMessage && (
        <div className="px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center gap-2.5">
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium flex items-center gap-2.5">
          <span className="material-symbols-outlined text-[18px]">error</span>
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* TAB 1: CUENTA Y SEGURIDAD */}
        {activeTab === 'account' && (
          <div className="bg-[#121723] border border-white/10 rounded-xl overflow-hidden">
            {/* Section Title */}
            <div className="px-4 sm:px-6 py-4 border-b border-white/10 bg-white/[0.02]">
              <h2 className="text-sm font-semibold text-slate-100">Cuenta y Seguridad</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Actualiza tu dirección de correo electrónico, contraseña y protección de sesión.
              </p>
            </div>

            <div className="divide-y divide-white/10">
              {/* Row: Correo actual */}
              <div className="px-4 sm:px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="md:w-5/12">
                  <div className="text-sm font-medium text-slate-100">Correo electrónico actual</div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Dirección principal vinculada a tu cuenta y notificaciones del equipo.
                  </p>
                </div>
                <div className="md:w-7/12 flex items-center justify-between gap-3 bg-[#0b101b] border border-white/10 rounded-lg px-3.5 py-2.5">
                  <span className="text-sm font-medium text-slate-100 truncate">{user.email}</span>
                  <span className="text-[11px] font-medium text-emerald-400 shrink-0">Verificado</span>
                </div>
              </div>

              {/* Row: Cambiar correo electrónico */}
              <div className="px-4 sm:px-6 py-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="md:w-5/12">
                  <label htmlFor="new-email-input" className="text-sm font-medium text-slate-100 block">
                    Cambiar correo electrónico
                  </label>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Ingresa una nueva dirección si deseas reemplazar tu correo actual.
                  </p>
                </div>
                <div className="md:w-7/12 space-y-1.5">
                  <input
                    id="new-email-input"
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="nuevo.correo@empresa.com"
                    autoComplete="email"
                    className={inputClass}
                  />
                  {isEmailEntered && !isEmailValid && (
                    <p className="text-[11px] text-rose-400">El formato del correo electrónico no es válido.</p>
                  )}
                </div>
              </div>

              {/* Row: Cambiar contraseña */}
              <div className="px-4 sm:px-6 py-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="md:w-5/12">
                  <div className="text-sm font-medium text-slate-100">Cambiar contraseña</div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Usa al menos 8 caracteres combinando letras, números y símbolos.
                  </p>
                </div>

                <div className="md:w-7/12 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="md:col-span-2 space-y-1.5">
                    <label htmlFor="current-password" className="text-xs font-medium text-slate-300 block">
                      Contraseña actual
                    </label>
                    <div className="relative">
                      <input
                        id="current-password"
                        type={showCurrentPwd ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Ingresa tu contraseña actual"
                        autoComplete="current-password"
                        className={`${inputClass} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPwd((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1"
                        aria-label={showCurrentPwd ? 'Ocultar contraseña actual' : 'Mostrar contraseña actual'}
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {showCurrentPwd ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="new-password" className="text-xs font-medium text-slate-300 block">
                      Nueva contraseña
                    </label>
                    <div className="relative">
                      <input
                        id="new-password"
                        type={showNewPwd ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Mínimo 8 caracteres"
                        autoComplete="new-password"
                        className={`${inputClass} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPwd((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1"
                        aria-label={showNewPwd ? 'Ocultar nueva contraseña' : 'Mostrar nueva contraseña'}
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {showNewPwd ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="confirm-password" className="text-xs font-medium text-slate-300 block">
                      Confirmar nueva contraseña
                    </label>
                    <div className="relative">
                      <input
                        id="confirm-password"
                        type={showConfirmPwd ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repite la contraseña"
                        autoComplete="new-password"
                        className={`${inputClass} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPwd((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1"
                        aria-label={showConfirmPwd ? 'Ocultar confirmación' : 'Mostrar confirmación'}
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {showConfirmPwd ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {hasAnyPasswordInput && newPassword.length > 0 && newPassword.length < 8 && (
                    <p className="md:col-span-2 text-[11px] text-amber-300">
                      La nueva contraseña debe tener al menos 8 caracteres.
                    </p>
                  )}
                  {hasAnyPasswordInput && confirmPassword.length > 0 && !passwordsMatch && (
                    <p className="md:col-span-2 text-[11px] text-rose-400">
                      Las contraseñas nuevas no coinciden.
                    </p>
                  )}
                </div>
              </div>

              {/* Row: Verificación en dos pasos */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="md:w-7/12">
                  <div className="text-sm font-medium text-slate-100">Verificación en dos pasos (2FA)</div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Solicita un segundo factor de autenticación al iniciar sesión desde dispositivos nuevos.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={twoFactorEnabled}
                  onClick={() => setTwoFactorEnabled((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors ${
                    twoFactorEnabled ? 'bg-indigo-500 border-indigo-400' : 'bg-[#0b101b] border-white/15'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                      twoFactorEnabled ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Row: Cerrar sesión */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/[0.015]">
                <div className="md:w-7/12">
                  <div className="text-sm font-medium text-slate-100">Sesión en este dispositivo</div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Cierra tu sesión activa en NexusBoard Core y regresa a la pantalla de acceso.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => (onLogout ? onLogout() : onNavigate('auth'))}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-semibold transition-colors flex items-center justify-center gap-2 self-start sm:self-auto whitespace-nowrap shrink-0"
                >
                  <span className="material-symbols-outlined text-[16px]">logout</span>
                  <span>Cerrar sesión</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: IDIOMA Y REGIÓN */}
        {activeTab === 'region' && (
          <div className="bg-[#121723] border border-white/10 rounded-xl overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-white/10 bg-white/[0.02]">
              <h2 className="text-sm font-semibold text-slate-100">Idioma y Región</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Configura el idioma de la interfaz y los formatos de calendario para tu zona horaria.
              </p>
            </div>

            <div className="divide-y divide-white/10">
              {/* Idioma */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <label htmlFor="select-language" className="text-sm font-medium text-slate-100 block">
                    Idioma de la interfaz
                  </label>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Idioma principal utilizado en menús, tableros y notificaciones.
                  </p>
                </div>
                <select
                  id="select-language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'es' | 'en')}
                  className={selectClass}
                >
                  <option value="es">Español (Latinoamérica)</option>
                  <option value="en">English (United States)</option>
                </select>
              </div>

              {/* Zona horaria */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <label htmlFor="select-timezone" className="text-sm font-medium text-slate-100 block">
                    Zona horaria
                  </label>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Referencia para recordatorios de tareas y eventos en Agenda.
                  </p>
                </div>
                <select
                  id="select-timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className={selectClass}
                >
                  <option value="America/Bogota">América/Bogotá (UTC-05:00)</option>
                  <option value="America/Mexico_City">América/Ciudad de México (UTC-06:00)</option>
                  <option value="America/Argentina/Buenos_Aires">América/Buenos Aires (UTC-03:00)</option>
                  <option value="America/New_York">América/Nueva York (UTC-05:00)</option>
                  <option value="Europe/Madrid">Europa/Madrid (UTC+01:00)</option>
                </select>
              </div>

              {/* Formato de fecha/hora */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <label htmlFor="select-dateformat" className="text-sm font-medium text-slate-100 block">
                    Formato de fecha y hora
                  </label>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Visualización en tarjetas Kanban, historial y calendario.
                  </p>
                </div>
                <select
                  id="select-dateformat"
                  value={dateFormat}
                  onChange={(e) => setDateFormat(e.target.value)}
                  className={selectClass}
                >
                  <option value="24h_dmy">24 horas · DD/MM/AAAA</option>
                  <option value="12h_dmy">12 horas (AM/PM) · DD/MM/AAAA</option>
                  <option value="24h_ymd">24 horas · AAAA-MM-DD (ISO)</option>
                </select>
              </div>

              {/* Primer día de la semana */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <label htmlFor="select-weekstart" className="text-sm font-medium text-slate-100 block">
                    Primer día de la semana
                  </label>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Define cómo se alinean las columnas semanales en Agenda & Sprints.
                  </p>
                </div>
                <select
                  id="select-weekstart"
                  value={weekStart}
                  onChange={(e) => setWeekStart(e.target.value as 'monday' | 'sunday' | 'saturday')}
                  className={selectClass}
                >
                  <option value="monday">Lunes</option>
                  <option value="sunday">Domingo</option>
                  <option value="saturday">Sábado</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: PREFERENCIAS DEL ESPACIO */}
        {activeTab === 'workspace' && (
          <div className="bg-[#121723] border border-white/10 rounded-xl overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-white/10 bg-white/[0.02]">
              <h2 className="text-sm font-semibold text-slate-100">Preferencias del Espacio</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Ajusta la sincronización colaborativa, alertas operativas y densidad visual.
              </p>
            </div>

            <div className="divide-y divide-white/10">
              {/* Sync en tiempo real */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-slate-100">Sincronización colaborativa en vivo</div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Propaga movimientos de tareas y cambios de estado al instante entre sesiones conectadas.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={realtimeSync}
                  onClick={() => setRealtimeSync((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors ${
                    realtimeSync ? 'bg-indigo-500 border-indigo-400' : 'bg-[#0b101b] border-white/15'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                      realtimeSync ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Alertas de asignación */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-slate-100">Alertas de revisión y entrega</div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Notifica cuando una tarea asignada a ti pase a Revisión o Completado.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={assignmentAlerts}
                  onClick={() => setAssignmentAlerts((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors ${
                    assignmentAlerts ? 'bg-indigo-500 border-indigo-400' : 'bg-[#0b101b] border-white/15'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                      assignmentAlerts ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Atajos globales */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-slate-100">Atajos de teclado del espacio</div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Habilita ⌘K, / y Shift+F para abrir comandos rápidos y Modo Focus.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={keyboardShortcuts}
                  onClick={() => setKeyboardShortcuts((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors ${
                    keyboardShortcuts ? 'bg-indigo-500 border-indigo-400' : 'bg-[#0b101b] border-white/15'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                      keyboardShortcuts ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Densidad */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <label htmlFor="select-density" className="text-sm font-medium text-slate-100 block">
                    Densidad de interfaz
                  </label>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Controla el espaciado entre filas de datos y tarjetas de tareas.
                  </p>
                </div>
                <select
                  id="select-density"
                  value={density}
                  onChange={(e) => setDensity(e.target.value as 'comfortable' | 'compact')}
                  className={selectClass}
                >
                  <option value="comfortable">Cómoda (Estándar)</option>
                  <option value="compact">Compacta (Alta densidad)</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <span className="text-xs text-slate-400">
            {isCurrentTabDirty
              ? 'Tienes cambios sin guardar en esta sección.'
              : 'Todas las preferencias de esta sección están guardadas.'}
          </span>

          <div className="flex items-center gap-2.5 self-end sm:self-auto">
            {isCurrentTabDirty && (
              <button
                type="button"
                onClick={handleDiscard}
                className="px-4 py-2 rounded-lg bg-[#121723] hover:bg-[#1a2132] text-slate-200 border border-white/10 text-xs font-medium transition-colors"
              >
                Descartar
              </button>
            )}
            <button
              type="submit"
              disabled={!canSave}
              className={`px-5 py-2 rounded-lg text-xs font-semibold transition-all ${
                canSave
                  ? 'bg-indigo-500 hover:bg-indigo-400 text-white shadow-sm active:scale-95'
                  : 'bg-white/[0.06] text-slate-500 border border-white/[0.06] cursor-not-allowed'
              }`}
            >
              Guardar cambios
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
