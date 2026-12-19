import { usePageMeta } from '../lib/pageMeta';
import { useMemo, useState } from 'react';
import { Alert, Badge, Card, Col, Container, Form, Row, Spinner } from 'react-bootstrap';
import PageHeader from '../components/PageHeader';
import FileDropzone from '../components/FileDropzone';
import QuoteForm from '../components/QuoteForm';
import { analyzeStl, estimate3dPrice, MATERIALS, QUALITIES, type Material, type Quality, type StlInfo } from '../lib/stl';
import { formatPrice } from '../lib/format';

const COLORS = ['Blanc', 'Noir', 'Gris', 'Rouge', 'Bleu', 'Vert', 'Jaune', 'Orange', 'Transparent', 'Or soie', 'Argent soie'];

export default function Print3DPage() {
  usePageMeta('Impression 3D sur mesure', 'Envoyez votre fichier STL et obtenez le prix de votre impression 3D en ligne : prototypes, figurines, pièces techniques. Livraison partout au Maroc.');
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<StlInfo | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [material, setMaterial] = useState<Material>('PLA');
  const [quality, setQuality] = useState<Quality>('standard');
  const [infill, setInfill] = useState(20);
  const [color, setColor] = useState('Blanc');
  const [qty, setQty] = useState(1);

  const onFile = async (files: File[]) => {
    const f = files[0];
    setError(null);
    setInfo(null);
    setFile(f);
    if (!f.name.toLowerCase().endsWith('.stl')) {
      setError('Estimation automatique disponible pour les fichiers .STL. Pour OBJ / 3MF / STEP, envoyez simplement la demande ci-dessous.');
      return;
    }
    setAnalyzing(true);
    try {
      setInfo(await analyzeStl(f));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAnalyzing(false);
    }
  };

  const est = useMemo(() => (info ? estimate3dPrice(info, material, infill, quality, qty) : null), [info, material, infill, quality, qty]);
  const tooBig = info && (info.size.x > 300 || info.size.y > 300 || info.size.z > 300);

  const specs = {
    matière: material,
    couleur: color,
    qualité: QUALITIES[quality].label,
    remplissage: `${infill}%`,
    ...(info
      ? {
          dimensions: `${info.size.x.toFixed(1)} × ${info.size.y.toFixed(1)} × ${info.size.z.toFixed(1)} mm`,
          volume: `${info.volumeCm3.toFixed(1)} cm³`,
        }
      : {}),
  };

  return (
    <>
      <PageHeader
        title="Impression 3D à la demande"
        subtitle="Déposez votre fichier STL, obtenez une estimation instantanée et recevez votre pièce partout au Maroc."
        crumbs={[{ label: 'Impression 3D' }]}
      />
      <Container>
        <Row className="g-4">
          <Col lg={7}>
            <Card className="border-0 shadow-sm mb-4">
              <Card.Body>
                <h5 className="fw-bold mb-3">1. Votre modèle 3D</h5>
                <FileDropzone
                  accept=".stl,.obj,.3mf,.step,.stp"
                  label={file ? `Fichier : ${file.name}` : 'Glissez votre fichier STL ici'}
                  hint="STL, OBJ, 3MF, STEP · 50 Mo max"
                  onFiles={onFile}
                />
                {analyzing && (
                  <div className="mt-3 text-muted">
                    <Spinner size="sm" animation="border" /> Analyse du modèle…
                  </div>
                )}
                {error && <Alert variant="info" className="mt-3 mb-0 small">{error}</Alert>}
                {info && (
                  <Row className="mt-3 g-2 text-center small">
                    <Col xs={4}>
                      <div className="bg-soft rounded-3 p-2">
                        <div className="text-muted">Dimensions</div>
                        <strong>
                          {info.size.x.toFixed(0)}×{info.size.y.toFixed(0)}×{info.size.z.toFixed(0)} mm
                        </strong>
                      </div>
                    </Col>
                    <Col xs={4}>
                      <div className="bg-soft rounded-3 p-2">
                        <div className="text-muted">Volume</div>
                        <strong>{info.volumeCm3.toFixed(1)} cm³</strong>
                      </div>
                    </Col>
                    <Col xs={4}>
                      <div className="bg-soft rounded-3 p-2">
                        <div className="text-muted">Triangles</div>
                        <strong>{info.triangles.toLocaleString('fr-FR')}</strong>
                      </div>
                    </Col>
                  </Row>
                )}
                {tooBig && (
                  <Alert variant="warning" className="mt-3 mb-0 small">
                    Le modèle dépasse 30 cm : il sera imprimé en plusieurs parties assemblées (devis personnalisé).
                  </Alert>
                )}
              </Card.Body>
            </Card>

            <Card className="border-0 shadow-sm mb-4">
              <Card.Body>
                <h5 className="fw-bold mb-3">2. Paramètres d’impression</h5>
                <Row className="g-3">
                  <Col md={6}>
                    <Form.Label>Matière</Form.Label>
                    <Form.Select value={material} onChange={(e) => setMaterial(e.target.value as Material)}>
                      {Object.entries(MATERIALS).map(([k, m]) => (
                        <option key={k} value={k}>
                          {m.label}
                        </option>
                      ))}
                    </Form.Select>
                  </Col>
                  <Col md={6}>
                    <Form.Label>Couleur</Form.Label>
                    <Form.Select value={color} onChange={(e) => setColor(e.target.value)}>
                      {COLORS.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </Form.Select>
                  </Col>
                  <Col md={6}>
                    <Form.Label>Qualité</Form.Label>
                    <Form.Select value={quality} onChange={(e) => setQuality(e.target.value as Quality)}>
                      {Object.entries(QUALITIES).map(([k, q]) => (
                        <option key={k} value={k}>
                          {q.label}
                        </option>
                      ))}
                    </Form.Select>
                  </Col>
                  <Col md={6}>
                    <Form.Label>Quantité</Form.Label>
                    <Form.Control type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} />
                  </Col>
                  {material !== 'Résine' && (
                    <Col md={12}>
                      <Form.Label>
                        Remplissage : <strong>{infill}%</strong>
                      </Form.Label>
                      <Form.Range min={10} max={100} step={5} value={infill} onChange={(e) => setInfill(Number(e.target.value))} />
                      <div className="d-flex justify-content-between small text-muted">
                        <span>Léger (déco)</span>
                        <span>Solide (pièce mécanique)</span>
                      </div>
                    </Col>
                  )}
                </Row>
              </Card.Body>
            </Card>
          </Col>

          <Col lg={5}>
            <Card className="border-0 shadow-sm mb-4 position-sticky" style={{ top: 130 }}>
              <Card.Body>
                <h5 className="fw-bold mb-3">3. Estimation & demande</h5>
                {est ? (
                  <div className="bg-soft rounded-4 p-3 mb-3 text-center">
                    <div className="small text-muted">Prix estimé</div>
                    <div className="price display-6">{formatPrice(est.total)}</div>
                    <div className="small text-muted">
                      {formatPrice(est.unit)} / pièce · ≈ {est.grams.toFixed(0)} g de {material}
                    </div>
                    {qty >= 10 && (
                      <Badge bg="success" className="mt-2">
                        Remise quantité appliquée
                      </Badge>
                    )}
                    <div className="small text-muted mt-2">
                      Estimation indicative : le prix final est confirmé par notre équipe après vérification du fichier.
                    </div>
                  </div>
                ) : (
                  <p className="text-muted small">Déposez un fichier STL pour obtenir une estimation instantanée.</p>
                )}
                <QuoteForm
                  key={file?.name ?? 'none'}
                  service="impression-3d"
                  lockService
                  presetFiles={file ? [file] : []}
                  specs={specs}
                  estimate={est?.total}
                  defaultQuantity={qty}
                  defaultDetails={file ? `Impression 3D de « ${file.name} » en ${material} ${color}.` : ''}
                  submitLabel="Demander mon devis 3D"
                />
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </>
  );
}
