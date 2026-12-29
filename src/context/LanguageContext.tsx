import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

export type AppLanguage = 'es' | 'en';

const STORAGE_KEY = 'codlink-language';

const TRANSLATIONS = {
  es: {
    // Navigation
    navFeed: 'Inicio',
    navArmeria: 'Armería',
    navEscuadra: 'Escuadras',
    navPrivados: 'Privados',
    navCreadores: 'Creadores',
    navAnuncios: 'Anuncios',
    navRefugio: 'Refugio',
    navFounder: 'Panel Fundador',
    mainNavAria: 'Navegación principal',
    mobileNavAria: 'Navegación inferior móvil',

    // TopBar & Menu
    menuTitle: 'Más en COD LINK',
    openMenuAria: 'Abrir menú de secciones y configuración',
    wheelShort: 'Ruleta',
    wheelFree: 'Gratis',
    connectedLabel: 'Conectados',
    connectedTitle: 'Ver jugadores conectados en tiempo real',
    searchPlayersAria: 'Buscar jugadores',
    searchPlayersTitle: 'Buscar jugador por Gamer Tag o ID de COD Mobile',
    notificationsLabel: 'Notificaciones',
    openRefugioAria: 'Abrir mi Refugio',
    creatorsEvents: 'Creadores y Eventos',
    officialAnnouncements: 'Anuncios Oficiales',
    freeWheelMenu: 'Ruleta Gratis (19:00)',
    myWallet: 'Mi Monedero',
    vipBenefitsActive: 'Beneficios VIP activos',
    vipPlanPrice: 'Plan VIP ($10/mes)',
    guideTutorial: 'Guía / Tutorial',
    updateApp: 'Actualizar app',
    updateNewVersion: 'Actualizar nueva versión',
    updating: 'Actualizando...',
    founderBadge: 'Fundador',
    settingsLabel: 'Configuración',
    languageLabel: 'Idioma',
    signOutLabel: 'Cerrar sesión',
    deleteAccountLabel: 'Eliminar cuenta',
    unlimitedShort: 'Ilimitado',

    // Refugio
    whereAmI: 'Dónde estoy: Refugio',
    unlimitedFounder: '∞ Ilimitado (Fundador)',
    tabSummary: 'Resumen',
    tabMedals: 'Medallas',
    tabGifts: 'Regalos',
    tabWeapons: 'Armas / Clases',
    tabSettings: 'Ajustes',
    editId: 'Editar ID',
    addId: 'Agregar ID',
    idOptionalUnset: 'ID opcional sin agregar',
    idPublicBadge: 'Público',
    idProtectedBadge: 'Protegido',
    idProtectedFull:
      'ID protegido (se comparte por privado al armar squad)',
    idOptionalNotAdded: 'ID opcional no agregado',
    idPlaceholderOptional: 'Ej. 6842-9910-4412 (opcional)',
    leaveEmpty: 'Dejar vacío',
    save: 'Guardar',
    cancel: 'Cancelar',
    showIdPublic: 'Mostrar mi ID públicamente',
    showIdPublicOnShort: 'Visible en tu perfil público.',
    showIdPublicOffShort:
      'Oculto por defecto (se muestra como ID protegido).',
    showIdPublicOnLong:
      'Activo · Otros operadores pueden ver tu ID de COD Mobile en tu perfil público.',
    showIdPublicOffLong:
      'Oculto por defecto · En tu perfil público verán: "ID protegido (se comparte por privado al armar squad)".',
    antiPhishingNote:
      'COD LINK nunca te pedirá correo ni contraseña de Activision. Tu ID es opcional.',
    optionalLabel: 'Opcional',
    activeRole: 'Rol activo:',
    genderLabel: 'Género:',
    undefinedGender: 'Sin definir',
    male: 'Hombre',
    female: 'Mujer',
    walletTitle: 'Monedero Link Coins',
    walletBtn: 'Monedero',
    membershipTitle: 'Membresía comunitaria',
    vipIncludedFounder: 'VIP incluido (Fundador)',
    vipActiveStatus: 'Estado VIP activo',
    standardOperator: 'Operador estándar',
    blockedUsersTitle: 'Usuarios bloqueados',
    antiToxicShield: 'Escudo Anti-Tóxicos',
    noBlockedUsers:
      'No tienes usuarios bloqueados. Si bloqueas o reportas a un usuario desde el chat o su perfil, sus mensajes y publicaciones quedarán ocultos aquí.',
    unblock: 'Desbloquear',
    editStatusAria: 'Editar estado',

    // Settings panel
    settingsEyebrow: 'Seguridad y Privacidad',
    settingsTitle: 'Configuración de cuenta',
    settingsSubtitle:
      'Administra tu idioma, datos de recuperación, contraseña, privacidad del ID y seguridad.',
    showcasePrivacyBtn: 'Privacidad de vitrinas',
    languageSectionTitle: 'Idioma de la interfaz',
    languageSectionDesc:
      'Cambia los textos principales de COD LINK entre Español e Inglés al instante.',
    operatorGenderTitle: 'Género de operador',
    operatorGenderDesc:
      'Define tu insignia de perfil y activa automáticamente el marco VIP correspondiente (azul neón o rosado/violeta).',
    selectedLabel: 'Seleccionado',
    chooseLabel: 'Elegir',
    genderSaved: 'Género actualizado y guardado en tu perfil de Supabase.',
    contactPrivacyTitle: 'Privacidad de contacto con otros jugadores',
    contactPrivacyDesc:
      'Controla si otros operadores pueden encontrarte para enviarte solicitudes y mensajes directos.',
    publicLabel: 'Público',
    publicDesc:
      'Visible para que otros jugadores te envíen solicitudes de amistad y mensajes directos.',
    privateLabel: 'Privado',
    privateDesc:
      'Oculta tu contacto directo e ID público, limitando mensajes y solicitudes a tus amigos.',
    activeLabel: 'Activo',
    recoveryTitle: 'Teléfono y contacto de recuperación',
    primaryEmailLabel: 'Correo principal:',
    noPrimaryEmail: 'Sin correo principal',
    phoneLabel: 'Número de teléfono',
    recoveryEmailLabel: 'Correo de recuperación adicional',
    saveRecoveryBtn: 'Guardar contacto de recuperación',
    recoverySaved: 'Datos de contacto y recuperación guardados correctamente.',
    changePasswordTitle: 'Cambiar contraseña',
    backupPasswordTitle: 'Establecer contraseña de respaldo',
    changePasswordDesc:
      'Actualiza tu contraseña de acceso sin cerrar tu sesión actual.',
    showLabel: 'Mostrar',
    hideLabel: 'Ocultar',
    currentPasswordLabel: 'Contraseña actual',
    newPasswordLabel: 'Nueva contraseña',
    confirmNewPasswordLabel: 'Confirmar nueva contraseña',
    updatePasswordBtn: 'Actualizar contraseña',
    updatingPasswordBtn: 'Actualizando...',
    passwordSaved: 'Contraseña actualizada y guardada en tu cuenta.',
    policySectionTitle: 'Política de Seguridad, Normas y Tutoriales',
    policySectionDescNoEmail:
      'Consulta las normas de seguridad, privacidad, tutoriales o administra tu sesión actual.',
    activeSessionPrefix: 'Sesión activa:',
    policySectionDescSuffix:
      'Consulta las normas, privacidad y tutoriales cuando lo necesites.',
    policyButtonLabel: 'Política de Seguridad, Normas y Tutoriales',
    viewAppTutorialBtn: 'Ver tutorial de la app',
    creatorGuideBtn: 'Guía del Creador',
    cleaningCacheBtn: 'Limpiando caché...',
    updateAppNewVersionBtn: 'Actualizar app (Nueva versión)',
    dangerZoneTitle: 'Zona de cuenta',
    dangerZoneDesc:
      'Eliminar tu cuenta es una acción permanente e irreversible que borra tu perfil y datos asociados.',
    supabaseSavedPrefix:
      'Cuenta, recuperación y privacidad guardadas en tiempo real en',

    // Modals: Sign Out & Delete Account
    signOutModalTitle: '¿Cerrar sesión?',
    signOutModalDesc:
      'Saldrás de tu cuenta en este dispositivo. Podrás volver a entrar cuando quieras con tu usuario, correo o Google.',
    signOutModalConfirm: 'Confirmar y salir',
    deleteStep1Title: 'Eliminar cuenta permanentemente',
    deleteStep1Desc:
      'Esta acción es irreversible. Perderás acceso a tu perfil, historial, medallas, regalos, chats y progreso en COD LINK.',
    deleteStep1Continue: 'Entiendo, continuar',
    deleteStep2Title: 'Confirmación final de eliminación',
    deleteStep2Desc:
      'Estás a punto de ejecutar la eliminación permanente de tu cuenta. No podrás recuperarla ni reactivarla después.',
    deleteStep2Check:
      'Confirmo que quiero eliminar mi cuenta de COD LINK de forma permanente.',
    deleteConfirmBtn: 'Eliminar cuenta definitivamente',
    deletingAccountBtn: 'Eliminando cuenta...',
    deleteErrorFallback:
      'No se pudo eliminar la cuenta en este momento. Inténtalo de nuevo más tarde.',

    // Safety & Privacy Policy Modal
    policyEyebrow: 'Normativa Oficial · COD LINK',
    policyTitle: 'Política de Seguridad y Privacidad + Normas y Tutoriales',
    policyCloseAria: 'Cerrar Política de Seguridad y Privacidad',
    policyZeroToleranceTitle: 'Tolerancia cero · Baneo inmediato',
    policyZeroToleranceBody:
      'Esta política aplica por igual a usuarios normales, miembros VIP y creadores verificados. Cualquier infracción grave conlleva la suspensión inmediata de la cuenta y el bloqueo de acceso al feed, chats, escuadras, Refugio, ruleta y compras.',
    policyS1Title: '1. Conductas prohibidas (baneo inmediato)',
    policyS1B1Title: 'Acoso, amenazas u hostigamiento:',
    policyS1B1Body:
      'insultos reiterados, discriminación, doxxing o intimidación hacia cualquier jugador en feed, privados o chats de escuadra.',
    policyS1B2Title: 'Suplantación de identidad:',
    policyS1B2Body:
      'hacerse pasar por el Director Fundador (Eddyboom28), moderadores, creadores oficiales u otros jugadores.',
    policyS1B3Title: 'Spam, estafas o fraudes:',
    policyS1B3Body:
      'envío masivo de enlaces maliciosos, publicidad engañosa, comprobantes falsos o intentos de robar cuentas/datos.',
    policyS1B4Title: 'Contenido prohibido o pornografía:',
    policyS1B4Body:
      'subir, compartir o enviar imágenes, videos, avatares o enlaces con pornografía, contenido sexual explícito, violencia extrema o material ilegal.',
    policyS2Title: '2. Igualdad de reglas para toda la comunidad',
    policyS2Body:
      'Tener una suscripción VIP activa, medallas coleccionables o la insignia de Creador Verificado no exime del cumplimiento de estas normas. Las sanciones se aplican con el mismo criterio en toda la plataforma.',
    policyS3Title: '3. Privacidad y protección de tu cuenta',
    policyS3B1Title: 'Saldos privados:',
    policyS3B1Body:
      'tu saldo de Link Coins nunca es visible para otros usuarios.',
    policyS3B2Title: 'ID de COD Mobile opcional y protegido:',
    policyS3B2Body:
      'tu ID es opcional, está oculto por defecto y COD LINK nunca te pedirá correo ni contraseña de Activision.',
    policyS3B3Title: 'Regalos y medallas protegidos:',
    policyS3B3Body:
      'los artículos exhibidos en tu vitrina no se pueden reenviar ni transferir a terceros.',
    policyS3B4Title: 'Notificaciones independientes:',
    policyS3B4Body:
      'eliminar alertas de tu bandeja nunca borra tu historial real de chats, regalos ni medallas.',
    policyS4Title: '4. Moderación, reportes y bloqueos',
    policyS4Body:
      'Puedes bloquear y reportar a cualquier usuario directamente desde su perfil o chat. El Director Fundador revisa los reportes y puede suspender cuentas o revocar beneficios VIP de inmediato para mantener una comunidad segura y competitiva.',
    policyFooterNotice:
      'Al usar COD LINK aceptas respetar esta Política de Seguridad y Privacidad.',
    policyViewTutorials: 'Ver tutoriales',
    policyAcceptBtn: 'Entendido / Aceptar',
    policyUnderstoodBtn: 'Entendido',
  },
  en: {
    // Navigation
    navFeed: 'Home',
    navArmeria: 'Armory',
    navEscuadra: 'Squads',
    navPrivados: 'Messages',
    navCreadores: 'Creators',
    navAnuncios: 'News',
    navRefugio: 'Shelter',
    navFounder: 'Founder Panel',
    mainNavAria: 'Main navigation',
    mobileNavAria: 'Mobile bottom navigation',

    // TopBar & Menu
    menuTitle: 'More in COD LINK',
    openMenuAria: 'Open sections and settings menu',
    wheelShort: 'Wheel',
    wheelFree: 'Free',
    connectedLabel: 'Online',
    connectedTitle: 'View players online in real time',
    searchPlayersAria: 'Search players',
    searchPlayersTitle: 'Search player by Gamer Tag or COD Mobile ID',
    notificationsLabel: 'Notifications',
    openRefugioAria: 'Open my Shelter',
    creatorsEvents: 'Creators & Events',
    officialAnnouncements: 'Official Announcements',
    freeWheelMenu: 'Free Wheel (7:00 PM)',
    myWallet: 'My Wallet',
    vipBenefitsActive: 'Active VIP benefits',
    vipPlanPrice: 'VIP Plan ($10/mo)',
    guideTutorial: 'Guide / Tutorial',
    updateApp: 'Update app',
    updateNewVersion: 'Update new version',
    updating: 'Updating...',
    founderBadge: 'Founder',
    settingsLabel: 'Settings',
    languageLabel: 'Language',
    signOutLabel: 'Sign out',
    deleteAccountLabel: 'Delete account',
    unlimitedShort: 'Unlimited',

    // Refugio
    whereAmI: 'Where I am: Shelter',
    unlimitedFounder: '∞ Unlimited (Founder)',
    tabSummary: 'Summary',
    tabMedals: 'Medals',
    tabGifts: 'Gifts',
    tabWeapons: 'Weapons / Loadouts',
    tabSettings: 'Settings',
    editId: 'Edit ID',
    addId: 'Add ID',
    idOptionalUnset: 'Optional ID not set',
    idPublicBadge: 'Public',
    idProtectedBadge: 'Protected',
    idProtectedFull: 'ID protected (shared privately when teaming up)',
    idOptionalNotAdded: 'Optional ID not added',
    idPlaceholderOptional: 'e.g. 6842-9910-4412 (optional)',
    leaveEmpty: 'Leave empty',
    save: 'Save',
    cancel: 'Cancel',
    showIdPublic: 'Show my ID publicly',
    showIdPublicOnShort: 'Visible on your public profile.',
    showIdPublicOffShort: 'Hidden by default (shown as protected ID).',
    showIdPublicOnLong:
      'Active · Other operators can see your COD Mobile ID on your public profile.',
    showIdPublicOffLong:
      'Hidden by default · Others see: "ID protected (shared privately when teaming up)".',
    antiPhishingNote:
      'COD LINK will never ask for your Activision email or password. Your ID is optional.',
    optionalLabel: 'Optional',
    activeRole: 'Active role:',
    genderLabel: 'Gender:',
    undefinedGender: 'Not set',
    male: 'Male',
    female: 'Female',
    walletTitle: 'Link Coins Wallet',
    walletBtn: 'Wallet',
    membershipTitle: 'Community membership',
    vipIncludedFounder: 'VIP included (Founder)',
    vipActiveStatus: 'VIP active',
    standardOperator: 'Standard operator',
    blockedUsersTitle: 'Blocked users',
    antiToxicShield: 'Anti-Toxic Shield',
    noBlockedUsers:
      'You have no blocked users. When you block or report someone from chat or their profile, their messages and posts are hidden here.',
    unblock: 'Unblock',
    editStatusAria: 'Edit status',

    // Settings panel
    settingsEyebrow: 'Security & Privacy',
    settingsTitle: 'Account settings',
    settingsSubtitle:
      'Manage your language, recovery info, password, ID privacy, and account safety.',
    showcasePrivacyBtn: 'Showcase privacy',
    languageSectionTitle: 'Interface language',
    languageSectionDesc:
      'Switch the main COD LINK interface between Spanish and English instantly.',
    operatorGenderTitle: 'Operator gender',
    operatorGenderDesc:
      'Sets your profile badge and automatically enables the matching VIP frame (neon blue or pink/violet).',
    selectedLabel: 'Selected',
    chooseLabel: 'Choose',
    genderSaved: 'Gender updated and saved to your Supabase profile.',
    contactPrivacyTitle: 'Player contact privacy',
    contactPrivacyDesc:
      'Control whether other operators can find you to send friend requests and direct messages.',
    publicLabel: 'Public',
    publicDesc:
      'Visible so other players can send you friend requests and direct messages.',
    privateLabel: 'Private',
    privateDesc:
      'Hides your direct contact and public ID, limiting messages and requests to friends.',
    activeLabel: 'Active',
    recoveryTitle: 'Phone & recovery contact',
    primaryEmailLabel: 'Primary email:',
    noPrimaryEmail: 'No primary email',
    phoneLabel: 'Phone number',
    recoveryEmailLabel: 'Additional recovery email',
    saveRecoveryBtn: 'Save recovery contact',
    recoverySaved: 'Contact and recovery details saved successfully.',
    changePasswordTitle: 'Change password',
    backupPasswordTitle: 'Set backup password',
    changePasswordDesc:
      'Update your login password without signing out of your current session.',
    showLabel: 'Show',
    hideLabel: 'Hide',
    currentPasswordLabel: 'Current password',
    newPasswordLabel: 'New password',
    confirmNewPasswordLabel: 'Confirm new password',
    updatePasswordBtn: 'Update password',
    updatingPasswordBtn: 'Updating...',
    passwordSaved: 'Password updated and saved to your account.',
    policySectionTitle: 'Safety Policy, Rules & Tutorials',
    policySectionDescNoEmail:
      'Review safety rules, privacy settings, tutorials, or manage your current session.',
    activeSessionPrefix: 'Active session:',
    policySectionDescSuffix:
      'Review rules, privacy, and tutorials whenever you need.',
    policyButtonLabel: 'Safety Policy, Rules & Tutorials',
    viewAppTutorialBtn: 'View app tutorial',
    creatorGuideBtn: 'Creator Guide',
    cleaningCacheBtn: 'Clearing cache...',
    updateAppNewVersionBtn: 'Update app (New version)',
    dangerZoneTitle: 'Account zone',
    dangerZoneDesc:
      'Deleting your account is permanent and irreversible. It removes your profile and associated data.',
    supabaseSavedPrefix:
      'Account, recovery, and privacy saved in real time on',

    // Modals: Sign Out & Delete Account
    signOutModalTitle: 'Sign out?',
    signOutModalDesc:
      'You will sign out on this device. You can log back in anytime with your username, email, or Google.',
    signOutModalConfirm: 'Confirm & sign out',
    deleteStep1Title: 'Permanently delete account',
    deleteStep1Desc:
      'This action is irreversible. You will lose access to your profile, history, medals, gifts, chats, and progress in COD LINK.',
    deleteStep1Continue: 'I understand, continue',
    deleteStep2Title: 'Final deletion confirmation',
    deleteStep2Desc:
      'You are about to permanently delete your account. It cannot be recovered or reactivated afterward.',
    deleteStep2Check:
      'I confirm that I want to permanently delete my COD LINK account.',
    deleteConfirmBtn: 'Delete account permanently',
    deletingAccountBtn: 'Deleting account...',
    deleteErrorFallback:
      'Could not delete the account right now. Please try again later.',

    // Safety & Privacy Policy Modal
    policyEyebrow: 'Official Rules · COD LINK',
    policyTitle: 'Safety & Privacy Policy + Rules & Tutorials',
    policyCloseAria: 'Close Safety & Privacy Policy',
    policyZeroToleranceTitle: 'Zero tolerance · Immediate ban',
    policyZeroToleranceBody:
      'This policy applies equally to regular users, VIP members, and verified creators. Any serious violation results in immediate account suspension and loss of access to the feed, chats, squads, Shelter, wheel, and store.',
    policyS1Title: '1. Prohibited conduct (immediate ban)',
    policyS1B1Title: 'Harassment, threats, or bullying:',
    policyS1B1Body:
      'repeated insults, discrimination, doxxing, or intimidation toward any player in the feed, DMs, or squad chats.',
    policyS1B2Title: 'Impersonation:',
    policyS1B2Body:
      'pretending to be the Founding Director (Eddyboom28), moderators, official creators, or other players.',
    policyS1B3Title: 'Spam, scams, or fraud:',
    policyS1B3Body:
      'mass sending of malicious links, deceptive ads, fake payment receipts, or attempts to steal accounts/data.',
    policyS1B4Title: 'Prohibited content or pornography:',
    policyS1B4Body:
      'uploading, sharing, or sending images, videos, avatars, or links with pornography, explicit sexual content, extreme violence, or illegal material.',
    policyS2Title: '2. Equal rules for the entire community',
    policyS2Body:
      'Having an active VIP subscription, collectible medals, or a Verified Creator badge does not exempt anyone from these rules. Penalties apply equally across the entire platform.',
    policyS3Title: '3. Account privacy & protection',
    policyS3B1Title: 'Private balances:',
    policyS3B1Body:
      'your Link Coins balance is never visible to other users.',
    policyS3B2Title: 'Optional & protected COD Mobile ID:',
    policyS3B2Body:
      'your ID is optional, hidden by default, and COD LINK will never ask for your Activision email or password.',
    policyS3B3Title: 'Protected gifts & medals:',
    policyS3B3Body:
      'items displayed in your showcase cannot be forwarded or transferred to third parties.',
    policyS3B4Title: 'Independent notifications:',
    policyS3B4Body:
      'clearing alerts from your inbox never deletes your actual chat, gift, or medal history.',
    policyS4Title: '4. Moderation, reports & blocks',
    policyS4Body:
      'You can block and report any user directly from their profile or chat. The Founding Director reviews reports and may suspend accounts or revoke VIP benefits immediately to keep the community safe and competitive.',
    policyFooterNotice:
      'By using COD LINK you agree to follow this Safety & Privacy Policy.',
    policyViewTutorials: 'View tutorials',
    policyAcceptBtn: 'Understood / Accept',
    policyUnderstoodBtn: 'Understood',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.es;

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readInitialLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'es';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'en' ? 'en' : 'es';
  } catch {
    return 'es';
  }
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [lang, setLangState] = useState<AppLanguage>(readInitialLanguage);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage failures
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: AppLanguage = prev === 'es' ? 'en' : 'es';
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore storage failures
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const t = useCallback(
    (key: TranslationKey): string =>
      TRANSLATIONS[lang][key] ?? TRANSLATIONS.es[key],
    [lang]
  );

  const value = useMemo(
    () => ({ lang, setLang, toggleLang, t }),
    [lang, setLang, toggleLang, t]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
