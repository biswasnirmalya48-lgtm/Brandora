import { Link } from 'react-router-dom';
import { Icon } from './Icon';

/** One clear next step at the end of a page. */
export function NextLink({ to, label }: { to: string; label: string }) {
  return (
    <div className="next-link">
      <div className="container">
        <Link to={to} className="next-link__link">
          <span className="next-link__kicker">Next</span>
          <span className="next-link__label">
            {label} <Icon name="arrowRight" size={22} />
          </span>
        </Link>
      </div>
    </div>
  );
}
