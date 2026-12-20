import { Link } from 'react-router-dom';
import { useSettings } from '../../contexts/SettingsContext';

export default function Brand({ to = '/', word = 'SIGNAGES' }) {
  const { s } = useSettings();
  const logo = s('logo_url');
  return (
    <Link to={to} className="brand" aria-label="AJZ Signages home">
      {logo ? (
        <img className="brand-logo" src={logo} alt="AJZ Signages" width="120" height="40" />
      ) : (
        <>
          <span className="brand-mark">AJZ</span>
          <span className="brand-word">{word}</span>
        </>
      )}
    </Link>
  );
}
