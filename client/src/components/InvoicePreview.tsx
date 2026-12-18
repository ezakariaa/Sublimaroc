import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from 'react-bootstrap';
import { useMeta } from '../context/MetaContext';
import { buildInvoicePdf, invoiceFileName } from '../lib/invoice';
import type { Order } from '../lib/types';

/** Aperçu de la facture PDF d'une commande, avec téléchargement et impression */
export function InvoicePreview({ order, onHide }: { order: Order | null; onHide: () => void }) {
  const meta = useMeta();
  const frame = useRef<HTMLIFrameElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  // Les navigateurs mobiles n'affichent pas les PDF dans une page : on propose de l'ouvrir
  const inline = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px) and (pointer: fine)').matches,
    [],
  );

  useEffect(() => {
    if (!order) return;
    const u = URL.createObjectURL(buildInvoicePdf(order, meta.whatsapp));
    setUrl(u);
    return () => {
      URL.revokeObjectURL(u);
      setUrl(null);
    };
  }, [order, meta.whatsapp]);

  const print = () => {
    try {
      frame.current?.contentWindow?.print();
    } catch {
      if (url) window.open(url, '_blank');
    }
  };

  return (
    <Modal show={!!order} onHide={onHide} size="xl" centered className="invoice-modal" scrollable>
      <Modal.Header closeButton className="invoice-head">
        <div className="invoice-head-icon">
          <i className="bi bi-file-earmark-pdf" />
        </div>
        <div>
          <div className="invoice-eyebrow">Aperçu de la facture</div>
          <Modal.Title as="h2" className="invoice-title">
            Facture n° {order?.number}
          </Modal.Title>
        </div>
      </Modal.Header>
      <Modal.Body className="invoice-body">
        {url && inline ? (
          <iframe ref={frame} src={`${url}#view=FitH`} title={`Facture ${order?.number}`} className="invoice-frame" />
        ) : (
          <div className="invoice-mobile">
            <i className="bi bi-file-earmark-pdf" />
            <p>Votre facture est prête. Ouvrez-la ou téléchargez-la pour la consulter.</p>
          </div>
        )}
      </Modal.Body>
      <Modal.Footer className="invoice-foot">
        {url && (
          <>
            <a className="espace-btn espace-btn-ghost" href={url} target="_blank" rel="noreferrer">
              <i className="bi bi-box-arrow-up-right" /> Ouvrir
            </a>
            {inline && (
              <button type="button" className="espace-btn espace-btn-ghost" onClick={print}>
                <i className="bi bi-printer" /> Imprimer
              </button>
            )}
            <a className="espace-btn espace-btn-primary" href={url} download={order ? invoiceFileName(order) : 'facture.pdf'}>
              <i className="bi bi-download" /> Télécharger le PDF
            </a>
          </>
        )}
      </Modal.Footer>
    </Modal>
  );
}
