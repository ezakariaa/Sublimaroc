import type { ReactNode } from 'react';
import { Breadcrumb, Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';

interface Props {
  title: string;
  subtitle?: ReactNode;
  crumbs?: { label: string; to?: string }[];
}

export default function PageHeader({ title, subtitle, crumbs = [] }: Props) {
  return (
    <div className="page-header py-4 mb-4">
      <Container>
        <Breadcrumb className="small mb-1">
          <Breadcrumb.Item linkAs={Link} linkProps={{ to: '/' }}>
            Accueil
          </Breadcrumb.Item>
          {crumbs.map((c) =>
            c.to ? (
              <Breadcrumb.Item key={c.label} linkAs={Link} linkProps={{ to: c.to }}>
                {c.label}
              </Breadcrumb.Item>
            ) : (
              <Breadcrumb.Item key={c.label} active>
                {c.label}
              </Breadcrumb.Item>
            ),
          )}
        </Breadcrumb>
        <h1 className="h2 fw-bold mb-1">{title}</h1>
        {subtitle && <p className="text-muted mb-0">{subtitle}</p>}
      </Container>
    </div>
  );
}
