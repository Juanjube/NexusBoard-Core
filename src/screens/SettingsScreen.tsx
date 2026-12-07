import React, { useState } from 'react';
import { UserProfile, ScreenId } from '../types';
import { useTheme, ThemePreference } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import { Badge, Button, Input, Select, Tabs } from '../components/ui';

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

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  user,
  onUpdateUser,
  onNavigate,
  onLogout,
}) => {
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();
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
    showToast('Cambios descartados.', 'info');
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();

    if (activeTab === 'account') {
      if (isEmailEntered && !isEmailValid) {
        showToast('Ingresa un formato de correo electrónico válido.', 'danger');
        return;
      }
      if (hasAnyPasswordInput && !isPasswordValid) {
        showToast(
          'Verifica tu contraseña actual y asegúrate de que la nueva tenga al menos 8 caracteres y coincida.',
          'danger'
        );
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

    showToast(
      activeTab === 'account'
        ? 'Cambios de cuenta y seguridad guardados correctamente.'
        : activeTab === 'region'
          ? 'Preferencias de idioma y región actualizadas.'
          : 'Preferencias del espacio guardadas.',
      'success'
    );
  };

  const themeOptions: Array<{
    id: ThemePreference;
    label: string;
    icon: string;
    desc: string;
  }> = [
    { id: 'dark', label: 'Oscuro', icon: 'dark_mode', desc: 'Deep Focus' },
    { id: 'light', label: 'Claro', icon: 'light_mode', desc: 'Alta claridad' },
    { id: 'system', label: 'Sistema', icon: 'contrast', desc: 'Automático' },
  ];

  return (
    <div className="px-4 sm:px-6 py-6 sm:py-8 max-w-5xl mx-auto space-y-6 pb-24 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-outline-variant/25">
        <div>
          <h1 className="nx-h1 text-on-surface">Configuración</h1>
          <p className="nx-body text-outline mt-1">
            Administra tu cuenta, credenciales de seguridad, tema visual y comportamiento del espacio de trabajo.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          icon="arrow_back"
          onClick={() => onNavigate('profile')}
          className="self-start sm:self-auto"
        >
          Volver al Perfil
        </Button>
      </div>

      {/* Sub-navigation Tabs */}
      <Tabs
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as SettingsTab)}
        items={[
          { id: 'account', label: 'Cuenta y Seguridad', icon: 'shield_person' },
          { id: 'region', label: 'Idioma y Región', icon: 'language' },
          { id: 'workspace', label: 'Preferencias del Espacio', icon: 'tune' },
        ]}
      />

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* TAB 1: CUENTA Y SEGURIDAD */}
        {activeTab === 'account' && (
          <div className="bg-surface-container-low border border-outline-variant/30 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-4 sm:px-6 py-4 border-b border-outline-variant/25 bg-surface-container/50">
              <h2 className="nx-h3 text-on-surface">Cuenta y Seguridad</h2>
              <p className="nx-caption text-outline mt-0.5">
                Actualiza tu dirección de correo electrónico, contraseña y protección de sesión.
              </p>
            </div>

            <div className="divide-y divide-outline-variant/20">
              {/* Row: Correo actual */}
              <div className="px-4 sm:px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="md:w-5/12">
                  <div className="text-sm font-medium text-on-surface">Correo electrónico actual</div>
                  <p className="text-xs text-outline mt-0.5">
                    Dirección principal vinculada a tu cuenta y notificaciones del equipo.
                  </p>
                </div>
                <div className="md:w-7/12 flex items-center justify-between gap-3 bg-surface-container-lowest border border-outline-variant/35 rounded-xl px-3.5 py-2.5 min-h-[44px]">
                  <span className="text-sm font-medium text-on-surface truncate">{user.email}</span>
                  <Badge variant="success">Verificado</Badge>
                </div>
              </div>

              {/* Row: Cambiar correo electrónico */}
              <div className="px-4 sm:px-6 py-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="md:w-5/12">
                  <label htmlFor="new-email-input" className="text-sm font-medium text-on-surface block">
                    Cambiar correo electrónico
                  </label>
                  <p className="text-xs text-outline mt-0.5">
                    Ingresa una nueva dirección si deseas reemplazar tu correo actual.
                  </p>
                </div>
                <div className="md:w-7/12">
                  <Input
                    id="new-email-input"
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="nuevo.correo@empresa.com"
                    autoComplete="email"
                    error={
                      isEmailEntered && !isEmailValid
                        ? 'El formato del correo electrónico no es válido.'
                        : undefined
                    }
                  />
                </div>
              </div>

              {/* Row: Cambiar contraseña */}
              <div className="px-4 sm:px-6 py-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="md:w-5/12">
                  <div className="text-sm font-medium text-on-surface">Cambiar contraseña</div>
                  <p className="text-xs text-outline mt-0.5">
                    Usa al menos 8 caracteres combinando letras, números y símbolos.
                  </p>
                </div>

                <div className="md:w-7/12 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="md:col-span-2">
                    <Input
                      id="current-password"
                      label="Contraseña actual"
                      type={showCurrentPwd ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Ingresa tu contraseña actual"
                      autoComplete="current-password"
                      rightSlot={
                        <button
                          type="button"
                          onClick={() => setShowCurrentPwd((v) => !v)}
                          className="text-outline hover:text-on-surface p-1.5 cursor-pointer"
                          aria-label={showCurrentPwd ? 'Ocultar contraseña actual' : 'Mostrar contraseña actual'}
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {showCurrentPwd ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      }
                    />
                  </div>

                  <Input
                    id="new-password"
                    label="Nueva contraseña"
                    type={showNewPwd ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    autoComplete="new-password"
                    error={
                      hasAnyPasswordInput && newPassword.length > 0 && newPassword.length < 8
                        ? 'Mínimo 8 caracteres.'
                        : undefined
                    }
                    rightSlot={
                      <button
                        type="button"
                        onClick={() => setShowNewPwd((v) => !v)}
                        className="text-outline hover:text-on-surface p-1.5 cursor-pointer"
                        aria-label={showNewPwd ? 'Ocultar nueva contraseña' : 'Mostrar nueva contraseña'}
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {showNewPwd ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    }
                  />

                  <Input
                    id="confirm-password"
                    label="Confirmar nueva contraseña"
                    type={showConfirmPwd ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repite la contraseña"
                    autoComplete="new-password"
                    error={
                      hasAnyPasswordInput && confirmPassword.length > 0 && !passwordsMatch
                        ? 'Las contraseñas no coinciden.'
                        : undefined
                    }
                    rightSlot={
                      <button
                        type="button"
                        onClick={() => setShowConfirmPwd((v) => !v)}
                        className="text-outline hover:text-on-surface p-1.5 cursor-pointer"
                        aria-label={showConfirmPwd ? 'Ocultar confirmación' : 'Mostrar confirmación'}
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {showConfirmPwd ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    }
                  />
                </div>
              </div>

              {/* Row: Verificación en dos pasos */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="md:w-7/12">
                  <div className="text-sm font-medium text-on-surface">Verificación en dos pasos (2FA)</div>
                  <p className="text-xs text-outline mt-0.5">
                    Solicita un segundo factor de autenticación al iniciar sesión desde dispositivos nuevos.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={twoFactorEnabled}
                  aria-label="Activar verificación en dos pasos"
                  onClick={() => setTwoFactorEnabled((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors ${
                    twoFactorEnabled
                      ? 'bg-primary border-primary'
                      : 'bg-surface-container-highest border-outline-variant/50'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-[1px] ${
                      twoFactorEnabled ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Row: Cerrar sesión */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-container/40">
                <div className="md:w-7/12">
                  <div className="text-sm font-medium text-on-surface">Sesión en este dispositivo</div>
                  <p className="text-xs text-outline mt-0.5">
                    Cierra tu sesión activa en NexusBoard Core y regresa a la pantalla de acceso.
                  </p>
                </div>
                <Button
                  variant="danger"
                  icon="logout"
                  onClick={() => (onLogout ? onLogout() : onNavigate('auth'))}
                  className="self-start sm:self-auto"
                >
                  Cerrar sesión
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: IDIOMA Y REGIÓN */}
        {activeTab === 'region' && (
          <div className="bg-surface-container-low border border-outline-variant/30 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-4 sm:px-6 py-4 border-b border-outline-variant/25 bg-surface-container/50">
              <h2 className="nx-h3 text-on-surface">Idioma y Región</h2>
              <p className="nx-caption text-outline mt-0.5">
                Configura el idioma de la interfaz y los formatos de calendario para tu zona horaria.
              </p>
            </div>

            <div className="divide-y divide-outline-variant/20">
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <label htmlFor="select-language" className="text-sm font-medium text-on-surface block">
                    Idioma de la interfaz
                  </label>
                  <p className="text-xs text-outline mt-0.5">
                    Idioma principal utilizado en menús, tableros y notificaciones.
                  </p>
                </div>
                <div className="w-full sm:w-72">
                  <Select
                    id="select-language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as 'es' | 'en')}
                    options={[
                      { value: 'es', label: 'Español (Latinoamérica)' },
                      { value: 'en', label: 'English (United States)' },
                    ]}
                  />
                </div>
              </div>

              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <label htmlFor="select-timezone" className="text-sm font-medium text-on-surface block">
                    Zona horaria
                  </label>
                  <p className="text-xs text-outline mt-0.5">
                    Referencia para recordatorios de tareas y eventos en Agenda.
                  </p>
                </div>
                <div className="w-full sm:w-72">
                  <Select
                    id="select-timezone"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    options={[
                      { value: 'America/Bogota', label: 'América/Bogotá (UTC-05:00)' },
                      { value: 'America/Mexico_City', label: 'América/Ciudad de México (UTC-06:00)' },
                      { value: 'America/Argentina/Buenos_Aires', label: 'América/Buenos Aires (UTC-03:00)' },
                      { value: 'America/New_York', label: 'América/Nueva York (UTC-05:00)' },
                      { value: 'Europe/Madrid', label: 'Europa/Madrid (UTC+01:00)' },
                    ]}
                  />
                </div>
              </div>

              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <label htmlFor="select-dateformat" className="text-sm font-medium text-on-surface block">
                    Formato de fecha y hora
                  </label>
                  <p className="text-xs text-outline mt-0.5">
                    Visualización en tarjetas Kanban, historial y calendario.
                  </p>
                </div>
                <div className="w-full sm:w-72">
                  <Select
                    id="select-dateformat"
                    value={dateFormat}
                    onChange={(e) => setDateFormat(e.target.value)}
                    options={[
                      { value: '24h_dmy', label: '24 horas · DD/MM/AAAA' },
                      { value: '12h_dmy', label: '12 horas (AM/PM) · DD/MM/AAAA' },
                      { value: '24h_ymd', label: '24 horas · AAAA-MM-DD (ISO)' },
                    ]}
                  />
                </div>
              </div>

              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <label htmlFor="select-weekstart" className="text-sm font-medium text-on-surface block">
                    Primer día de la semana
                  </label>
                  <p className="text-xs text-outline mt-0.5">
                    Define cómo se alinean las columnas semanales en Agenda & Sprints.
                  </p>
                </div>
                <div className="w-full sm:w-72">
                  <Select
                    id="select-weekstart"
                    value={weekStart}
                    onChange={(e) => setWeekStart(e.target.value as 'monday' | 'sunday' | 'saturday')}
                    options={[
                      { value: 'monday', label: 'Lunes' },
                      { value: 'sunday', label: 'Domingo' },
                      { value: 'saturday', label: 'Sábado' },
                    ]}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: PREFERENCIAS DEL ESPACIO */}
        {activeTab === 'workspace' && (
          <div className="bg-surface-container-low border border-outline-variant/30 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-4 sm:px-6 py-4 border-b border-outline-variant/25 bg-surface-container/50">
              <h2 className="nx-h3 text-on-surface">Preferencias del Espacio</h2>
              <p className="nx-caption text-outline mt-0.5">
                Personaliza el tema visual, la sincronización colaborativa y la densidad de la interfaz.
              </p>
            </div>

            <div className="divide-y divide-outline-variant/20">
              {/* Theme Switcher: Claro / Oscuro / Sistema */}
              <div className="px-4 sm:px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-on-surface">Apariencia y Tema</div>
                  <p className="text-xs text-outline mt-0.5">
                    Alterna entre tema Claro, Oscuro o sincronización automática con tu sistema operativo.
                  </p>
                </div>
                <div
                  role="radiogroup"
                  aria-label="Seleccionar tema de interfaz"
                  className="grid grid-cols-3 gap-2 w-full lg:w-auto"
                >
                  {themeOptions.map((opt) => {
                    const isSelected = theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => {
                          setTheme(opt.id);
                          showToast(`Tema cambiado a: ${opt.label}`, 'info');
                        }}
                        className={`min-h-[48px] px-3 py-2 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-primary-container/70 text-on-primary-container border-primary shadow-sm'
                            : 'bg-surface-container-lowest hover:bg-surface-container text-on-surface-variant border-outline-variant/35'
                        }`}
                      >
                        <span
                          className={`material-symbols-outlined text-[18px] shrink-0 ${
                            isSelected ? 'text-primary' : 'text-outline'
                          }`}
                          aria-hidden="true"
                        >
                          {opt.icon}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{opt.label}</div>
                          <div className="text-[11px] opacity-80 truncate hidden sm:block">
                            {opt.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sync en tiempo real */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-on-surface">Sincronización colaborativa en vivo</div>
                  <p className="text-xs text-outline mt-0.5">
                    Propaga movimientos de tareas y cambios de estado al instante entre sesiones conectadas.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={realtimeSync}
                  aria-label="Sincronización colaborativa en vivo"
                  onClick={() => setRealtimeSync((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors ${
                    realtimeSync
                      ? 'bg-primary border-primary'
                      : 'bg-surface-container-highest border-outline-variant/50'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-[1px] ${
                      realtimeSync ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Alertas de asignación */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-on-surface">Alertas de revisión y entrega</div>
                  <p className="text-xs text-outline mt-0.5">
                    Notifica cuando una tarea asignada a ti pase a Revisión o Completado.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={assignmentAlerts}
                  aria-label="Alertas de revisión y entrega"
                  onClick={() => setAssignmentAlerts((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors ${
                    assignmentAlerts
                      ? 'bg-primary border-primary'
                      : 'bg-surface-container-highest border-outline-variant/50'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-[1px] ${
                      assignmentAlerts ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Atajos globales */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-on-surface">Atajos de teclado del espacio</div>
                  <p className="text-xs text-outline mt-0.5">
                    Habilita ⌘K, / y Shift+F para abrir comandos rápidos y Modo Focus.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={keyboardShortcuts}
                  aria-label="Atajos de teclado del espacio"
                  onClick={() => setKeyboardShortcuts((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors ${
                    keyboardShortcuts
                      ? 'bg-primary border-primary'
                      : 'bg-surface-container-highest border-outline-variant/50'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-[1px] ${
                      keyboardShortcuts ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Densidad */}
              <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <label htmlFor="select-density" className="text-sm font-medium text-on-surface block">
                    Densidad de interfaz
                  </label>
                  <p className="text-xs text-outline mt-0.5">
                    Controla el espaciado entre filas de datos y tarjetas de tareas.
                  </p>
                </div>
                <div className="w-full sm:w-72">
                  <Select
                    id="select-density"
                    value={density}
                    onChange={(e) => setDensity(e.target.value as 'comfortable' | 'compact')}
                    options={[
                      { value: 'comfortable', label: 'Cómoda (Estándar)' },
                      { value: 'compact', label: 'Compacta (Alta densidad)' },
                    ]}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <span className="text-xs text-outline">
            {isCurrentTabDirty
              ? 'Tienes cambios sin guardar en esta sección.'
              : 'Todas las preferencias de esta sección están guardadas.'}
          </span>

          <div className="flex items-center gap-2.5 self-end sm:self-auto">
            {isCurrentTabDirty && (
              <Button variant="secondary" onClick={handleDiscard}>
                Descartar
              </Button>
            )}
            <Button type="submit" variant="primary" disabled={!canSave} icon="save">
              Guardar cambios
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
};
