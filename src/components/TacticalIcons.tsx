import React from 'react';
import { MessageCircle, Shield, Users } from 'lucide-react';

export type TacticalIconName =
  | 'reticle'
  | 'armory'
  | 'squad'
  | 'messages'
  | 'refugio';

/**
 * Mapa opcional para reemplazar cualquiera de los íconos tácticos por archivos
 * PNG/SVG propios en `/public/icons/` sin tocar los componentes de navegación.
 * Ejemplo futuro:
 *   reticle: '/icons/mira-tactica.png',
 *   armory: '/icons/armeria-rifles.svg',
 */
export const TACTICAL_ICON_OVERRIDES: Partial<Record<TacticalIconName, string>> =
  {};

export interface TacticalIconProps {
  className?: string;
  strokeWidth?: number;
  'aria-hidden'?: boolean;
}

const DEFAULT_STROKE = 1.85;

function renderOverride(name: TacticalIconName, className?: string) {
  const src = TACTICAL_ICON_OVERRIDES[name];
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`object-contain select-none ${className ?? 'w-5 h-5'}`}
    />
  );
}

/**
 * Mira / retícula táctica para el botón Buscar en la cabecera superior.
 */
export const TacticalReticleIcon: React.FC<TacticalIconProps> = ({
  className = 'w-4 h-4',
  strokeWidth = DEFAULT_STROKE,
  'aria-hidden': ariaHidden = true,
}) => {
  const override = renderOverride('reticle', className);
  if (override) return override;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={ariaHidden}
      className={className}
    >
      <circle cx="12" cy="12" r="7.2" />
      <path d="M12 2.4v3.4" />
      <path d="M12 18.2v3.4" />
      <path d="M2.4 12h3.4" />
      <path d="M18.2 12h3.4" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
};

/**
 * Ícono de rifles tácticos cruzados para Armería en la barra de navegación.
 */
export const TacticalArmoryIcon: React.FC<TacticalIconProps> = ({
  className = 'w-5 h-5',
  strokeWidth = DEFAULT_STROKE,
  'aria-hidden': ariaHidden = true,
}) => {
  const override = renderOverride('armory', className);
  if (override) return override;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={ariaHidden}
      className={className}
    >
      {/* Rifle izquierdo -> derecho */}
      <path d="M3.5 19.2 6.4 16.3" />
      <path d="M5.2 15.1 14.8 5.5" />
      <path d="M14.8 5.5 18.6 3.5" />
      <path d="M10.8 9.5 12.1 12.1" />
      <path d="M8.5 11.8 9.9 13.2" />
      <path d="M13.6 4.4 15.1 5.9" />
      {/* Rifle derecho -> izquierdo */}
      <path d="M20.5 19.2 17.6 16.3" />
      <path d="M18.8 15.1 9.2 5.5" />
      <path d="M9.2 5.5 5.4 3.5" />
      <path d="M13.2 9.5 11.9 12.1" />
      <path d="M15.5 11.8 14.1 13.2" />
      <path d="M10.4 4.4 8.9 5.9" />
    </svg>
  );
};

/**
 * Ícono armonizado para Escuadras.
 */
export const TacticalSquadIcon: React.FC<TacticalIconProps> = ({
  className = 'w-5 h-5',
  strokeWidth = DEFAULT_STROKE,
  'aria-hidden': ariaHidden = true,
}) => {
  const override = renderOverride('squad', className);
  if (override) return override;

  return (
    <Users
      className={className}
      strokeWidth={strokeWidth}
      aria-hidden={ariaHidden}
    />
  );
};

/**
 * Ícono armonizado para Mensajes Privados.
 */
export const TacticalMessagesIcon: React.FC<TacticalIconProps> = ({
  className = 'w-5 h-5',
  strokeWidth = DEFAULT_STROKE,
  'aria-hidden': ariaHidden = true,
}) => {
  const override = renderOverride('messages', className);
  if (override) return override;

  return (
    <MessageCircle
      className={className}
      strokeWidth={strokeWidth}
      aria-hidden={ariaHidden}
    />
  );
};

/**
 * Ícono armonizado para Refugio.
 */
export const TacticalRefugioIcon: React.FC<TacticalIconProps> = ({
  className = 'w-5 h-5',
  strokeWidth = DEFAULT_STROKE,
  'aria-hidden': ariaHidden = true,
}) => {
  const override = renderOverride('refugio', className);
  if (override) return override;

  return (
    <Shield
      className={className}
      strokeWidth={strokeWidth}
      aria-hidden={ariaHidden}
    />
  );
};

const ICON_COMPONENTS: Record<TacticalIconName, React.FC<TacticalIconProps>> = {
  reticle: TacticalReticleIcon,
  armory: TacticalArmoryIcon,
  squad: TacticalSquadIcon,
  messages: TacticalMessagesIcon,
  refugio: TacticalRefugioIcon,
};

export const TacticalIcon: React.FC<
  TacticalIconProps & { name: TacticalIconName }
> = ({ name, ...props }) => {
  const Component = ICON_COMPONENTS[name];
  return <Component {...props} />;
};
