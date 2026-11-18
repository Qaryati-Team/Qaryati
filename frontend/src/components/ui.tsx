import type { ComponentProps, ReactNode } from 'react';
import {
  ChevronRight,
  CircleAlert,
  GraduationCap,
  Info,
  LockKeyhole,
} from 'lucide-react';
import { Link } from 'react-router';

type ButtonVariant = 'primary' | 'secondary' | 'quiet';

const buttonStyles: Record<ButtonVariant, string> = {
  primary: 'button button-primary',
  secondary: 'button button-secondary',
  quiet: 'button button-quiet',
};

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ComponentProps<'button'> & { variant?: ButtonVariant }) {
  return (
    <button
      type={type}
      className={`${buttonStyles[variant]} ${className}`}
      {...props}
    />
  );
}

export function ButtonLink({
  variant = 'primary',
  className = '',
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return (
    <Link className={`${buttonStyles[variant]} ${className}`} {...props} />
  );
}

export function Container({ className = '', ...props }: ComponentProps<'div'>) {
  return <div className={`page-container ${className}`} {...props} />;
}

export function Card({ className = '', ...props }: ComponentProps<'div'>) {
  return <div className={`card ${className}`} {...props} />;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="eyebrow">{children}</p>;
}

export function PageTitle({ children }: { children: string }) {
  return <title>{`${children} · Qaryati`}</title>;
}

export function IconTile({ children }: { children: ReactNode }) {
  return (
    <span className="icon-tile" aria-hidden="true">
      {children}
    </span>
  );
}

export function Notice({
  tone = 'info',
  title,
  children,
  id,
}: {
  tone?: 'info' | 'restricted' | 'error';
  title: string;
  children: ReactNode;
  id?: string;
}) {
  const Icon = { info: Info, restricted: LockKeyhole, error: CircleAlert }[
    tone
  ];
  return (
    <div
      id={id}
      className={`notice notice-${tone}`}
      role={tone === 'error' ? 'alert' : undefined}
    >
      <Icon size={19} aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        <div className="notice-copy">{children}</div>
      </div>
    </div>
  );
}

export type Crumb = { label: string; to: string };

export function Breadcrumbs({
  ancestors,
  current,
}: {
  ancestors: readonly Crumb[];
  current: string;
}) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="breadcrumbs">
        {ancestors.map(({ label, to }) => (
          <li key={to}>
            <Link to={to}>{label}</Link>
            <ChevronRight size={14} aria-hidden="true" />
          </li>
        ))}
        <li aria-current="page">{current}</li>
      </ol>
    </nav>
  );
}

export function SandboxBanner() {
  return (
    <p className="sandbox-banner">
      <GraduationCap size={19} aria-hidden="true" />
      <span>
        <strong>University Educational Sandbox</strong> · Demonstration Project
      </span>
    </p>
  );
}
