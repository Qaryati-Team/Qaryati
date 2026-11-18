import { TreeDeciduous } from 'lucide-react';
import { Link } from 'react-router';
import { paths } from '../app/paths';

export function Brand() {
  return (
    <Link to={paths.home} className="brand" aria-label="Qaryati home">
      <span className="brand-mark">
        <TreeDeciduous size={21} aria-hidden="true" />
      </span>
      <span>Qaryati</span>
    </Link>
  );
}
