import { Landmark } from 'lucide-react';
import { Link } from 'react-router';
import { paths } from '../app/paths';

export function Brand() {
  return (
    <Link to={paths.home} className="brand">
      <span className="brand-mark">
        <Landmark size={21} aria-hidden="true" />
      </span>
      <span className="grid gap-1">
        <span>Qaryati</span>
        <span className="brand-caption">Palestinian Heritage Archive</span>
      </span>
    </Link>
  );
}
