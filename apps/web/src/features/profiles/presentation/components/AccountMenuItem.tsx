import { useId } from 'react';
import { Link } from '@tanstack/react-router';
import { AccountMenuIcon } from './AccountMenuIcon';

type Props =
  | {
      to: '/family/home' | '/me/medications' | '/account' | '/admin';
      params?: undefined;
      icon: 'home' | 'profile' | 'settings' | 'account-settings';
      label: string;
      description: string;
      onClose?: (() => void) | undefined;
      className?: string | undefined;
    }
  | {
      to: '/profiles/$profileId';
      params: { profileId: string };
      icon: 'home' | 'profile' | 'settings' | 'account-settings';
      label: string;
      description: string;
      onClose?: (() => void) | undefined;
      className?: string | undefined;
    };

export function AccountMenuItem({ to, params, icon, label, description, onClose, className }: Props) {
  const descriptionId = useId();
  return (
    <Link
      to={to}
      {...(params ? { params } : {})}
      onClick={onClose}
      className={className}
      aria-label={label}
      aria-describedby={descriptionId}
    >
      <AccountMenuIcon name={icon} />
      <span className="account-menu-item-copy">
        <strong>{label}</strong>
        <small id={descriptionId}>{description}</small>
      </span>
    </Link>
  );
}
