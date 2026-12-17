import { Link, type LinkProps } from 'react-router-dom';

interface Props extends LinkProps {
  variant?: string;
  size?: 'sm' | 'lg';
}

/** Lien de navigation stylé comme un bouton Bootstrap */
export default function LinkButton({ variant = 'primary', size, className = '', ...rest }: Props) {
  return <Link className={`btn btn-${variant} ${size ? `btn-${size}` : ''} ${className}`.trim()} {...rest} />;
}
