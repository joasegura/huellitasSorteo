'use client';

import { useState, useEffect } from 'react';

const TOTAL = parseInt(process.env.NEXT_PUBLIC_TOTAL_NUMBERS) || 1100;
const PRICE = parseInt(process.env.NEXT_PUBLIC_TICKET_PRICE) || 1000;

export default function Home() {
  const [taken, setTaken] = useState(new Set());
  const [selected, setSelected] = useState([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [successDetails, setSuccessDetails] = useState(null);
  const [error, setError] = useState(null);
  const [comprobanteFile, setComprobanteFile] = useState(null);
  const [comprobantePreview, setComprobantePreview] = useState(null);

  const compressImage = (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          
          const MAX_DIM = 1000;
          if (width > height) {
            if (width > MAX_DIM) {
              height = Math.round((height * MAX_DIM) / width);
              width = MAX_DIM;
            }
          } else {
            if (height > MAX_DIM) {
              width = Math.round((width * MAX_DIM) / height);
              height = MAX_DIM;
            }
          }
          
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          
          const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
          resolve(dataUrl);
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setError('El comprobante es demasiado grande. El tamaño máximo es 5MB.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      setComprobanteFile(file);
      const compressedDataUrl = await compressImage(file);
      setComprobantePreview(compressedDataUrl);
    } catch (err) {
      console.error(err);
      setError('Error al procesar la imagen del comprobante. Intenta con otra.');
    } finally {
      setLoading(false);
    }
  };

  const fmt = (n) => new Intl.NumberFormat('es-AR').format(n);

  // Cargar números reservados desde Google Sheets al montar el componente
  useEffect(() => {
    async function loadTickets() {
      try {
        const res = await fetch('/api/tickets');
        const data = await res.json();
        if (data.success) {
          setTaken(new Set(data.taken));
        } else {
          console.error('Error al obtener números:', data.error);
          setError('No se pudieron cargar los números reservados. Intenta recargar la página.');
        }
      } catch (e) {
        console.error(e);
        setError('Error de conexión al cargar los números ocupados.');
      } finally {
        setFetchLoading(false);
      }
    }
    loadTickets();
  }, []);

  const toggleNumber = (num) => {
    if (taken.has(num)) return;
    
    // Limpiamos mensajes anteriores al interactuar
    setError(null);
    setSuccessDetails(null);

    setSelected((prev) => {
      if (prev.includes(num)) {
        return prev.filter((n) => n !== num);
      } else {
        return [...prev, num];
      }
    });
  };

  const clearSelected = () => {
    setSelected([]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nombre.trim() || !telefono.trim() || selected.length === 0) return;

    setLoading(true);
    setError(null);
    setSuccessDetails(null);

    let filePayload = {};
    if (comprobanteFile && comprobantePreview) {
      const base64Data = comprobantePreview.split(',')[1];
      filePayload = {
        fileData: base64Data,
        fileName: comprobanteFile.name,
        fileMimeType: comprobanteFile.type,
      };
    }

    try {
      const res = await fetch('/api/reserve', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nombre: nombre.trim(),
          telefono: telefono.trim(),
          numeros: selected,
          ...filePayload,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        // Marcamos los números como reservados localmente de inmediato
        setTaken((prev) => {
          const next = new Set(prev);
          selected.forEach((n) => next.add(n));
          return next;
        });

        // Mostramos mensaje de éxito
        setSuccessDetails({
          nombre: nombre.trim(),
          telefono: telefono.trim(),
          numeros: [...selected].sort((a, b) => a - b),
        });

        // Limpiamos selección y formulario
        setSelected([]);
        setNombre('');
        setTelefono('');
        setComprobanteFile(null);
        setComprobantePreview(null);

        // Hacemos scroll suave al mensaje de éxito
        setTimeout(() => {
          const successBox = document.getElementById('success-txt');
          if (successBox) {
            successBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 100);
      } else {
        setError(data.error || 'Ocurrió un error al procesar tu reserva.');
        
        // Si los números ya estaban reservados, recargamos el listado
        if (data.code === 'NUMBERS_TAKEN') {
          const refreshRes = await fetch('/api/tickets');
          const refreshData = await refreshRes.json();
          if (refreshData.success) {
            setTaken(new Set(refreshData.taken));
          }
        }
      }
    } catch (err) {
      console.error(err);
      setError('Error de red. Por favor verifica tu conexión a internet e intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  // Construir los botones de la grilla aplicando los filtros activos
  const gridButtons = [];
  for (let i = 1; i <= TOTAL; i++) {
    const isTaken = taken.has(i);
    const isSelected = selected.includes(i);

    let show = true;
    if (search) {
      show = String(i).includes(search.trim());
    } else if (filter === 'free') {
      show = !isTaken && !isSelected;
    } else if (filter === 'taken') {
      show = isTaken;
    }

    if (show) {
      gridButtons.push(
        <button
          key={i}
          type="button"
          className={`nb ${isSelected ? 'sel' : isTaken ? 'taken' : 'free'}`}
          disabled={isTaken}
          onClick={() => toggleNumber(i)}
          title={`Número ${i} - ${isTaken ? 'Reservado' : isSelected ? 'Seleccionado' : 'Libre'}`}
        >
          {i}
        </button>
      );
    }
  }

  return (
    <>
      <header className="hero">
        <div className="hero-img-wrap">
          <img src="/hero.jpg" alt="Sorteo Huellitas Banner" />
          <div className="hero-overlay"></div>
          <div className="hero-content">
            <span className="hero-tag">🐾 Sorteo benéfico</span>
            <h1>Ayudá a los perros de <span>Huellitas</span></h1>
            <p className="hero-sub">Cada número que comprás va directo al cuidado del refugio: alimento, veterinaria y amor.</p>
          </div>
        </div>
      </header>

      <section className="prize-feature">
        <div className="prize-photo">
          <img src="/prize.jpg" alt="Gran Premio" />
        </div>
        <div className="prize-detail">
          <div className="pd-label">Gran Premio</div>
          <div className="pd-name">Orden de Compra por $50.000 + Canasta de Regalos</div>
          <div className="pd-price">Valor de la rifa: ${fmt(PRICE)}</div>
        </div>
      </section>

      <section className="stats">
        <div className="stat">
          <div className="stat-n">
            {fetchLoading ? '...' : fmt(TOTAL - taken.size - selected.length)}
          </div>
          <div className="stat-l">Libres</div>
        </div>
        <div className="stat">
          <div className="stat-n">
            {fetchLoading ? '...' : fmt(taken.size)}
          </div>
          <div className="stat-l">Reservados</div>
        </div>
        <div className="stat">
          <div className="stat-n">{fmt(selected.length)}</div>
          <div className="stat-l">Seleccionados</div>
        </div>
      </section>

      <main className="main">
        <div className="how">
          <div className="section-title">¿Cómo participar?</div>
          <div className="how-steps">
            <div className="how-step">
              <div className="step-num">1</div>
              <div className="step-txt">Elegí tus números en la grilla</div>
            </div>
            <div className="how-step">
              <div className="step-num">2</div>
              <div className="step-txt">Completá tus datos de contacto</div>
            </div>
            <div className="how-step">
              <div className="step-num">3</div>
              <div className="step-txt">Reservá y pagá por WhatsApp</div>
            </div>
          </div>
        </div>

        <div className="grid-controls">
          <div className="filter-grp">
            <button
              type="button"
              className={`filt ${filter === 'all' ? 'on' : ''}`}
              onClick={() => {
                setFilter('all');
                setSearch('');
              }}
            >
              Todos
            </button>
            <button
              type="button"
              className={`filt ${filter === 'free' ? 'on' : ''}`}
              onClick={() => {
                setFilter('free');
                setSearch('');
              }}
            >
              Libres
            </button>
            <button
              type="button"
              className={`filt ${filter === 'taken' ? 'on' : ''}`}
              onClick={() => {
                setFilter('taken');
                setSearch('');
              }}
            >
              Reservados
            </button>
          </div>
          <div className="search-wrap">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="text"
              placeholder="Buscar nº..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setFilter('all');
              }}
            />
          </div>
        </div>

        <div className="legend">
          <div className="leg">
            <div className="leg-dot ld-a"></div>Libre
          </div>
          <div className="leg">
            <div className="leg-dot ld-t"></div>Reservado
          </div>
          <div className="leg">
            <div className="leg-dot ld-s"></div>Seleccionado
          </div>
        </div>

        <div className="grid-wrap">
          <div className="num-grid">
            {fetchLoading ? (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '20px', color: 'var(--gray)' }}>
                Cargando grilla de números...
              </div>
            ) : gridButtons.length > 0 ? (
              gridButtons
            ) : (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '20px', color: 'var(--gray)' }}>
                No se encontraron números con este filtro.
              </div>
            )}
          </div>
        </div>

        <div className="sel-card">
          <div className="sel-head">
            <div className="sel-head-title">Números seleccionados</div>
            {selected.length > 0 && (
              <button type="button" className="btn-clear" onClick={clearSelected}>
                Vaciar selección
              </button>
            )}
          </div>
          <div className="sel-body">
            <div className="chips">
              {selected.length === 0 ? (
                <span className="empty-txt">Hacé clic en los números de la grilla para elegirlos...</span>
              ) : (
                [...selected]
                  .sort((a, b) => a - b)
                  .map((n) => (
                    <div key={n} className="chip">
                      #{n}
                      <span className="chip-x" onClick={() => toggleNumber(n)}>
                        &times;
                      </span>
                    </div>
                  ))
              )}
            </div>

            <div className="total-row">
              <div className="total-lbl">Total a pagar</div>
              <div className="total-val">${fmt(selected.length * PRICE)}</div>
            </div>

            {selected.length > 0 && process.env.NEXT_PUBLIC_MERCADOPAGO_URL && (
              <div style={{ marginBottom: '20px', textAlign: 'center' }}>
                <a
                  href={process.env.NEXT_PUBLIC_MERCADOPAGO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cta"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: '#009EE3', // MercadoPago blue
                    textDecoration: 'none',
                    fontWeight: 'bold',
                    marginBottom: '8px'
                  }}
                >
                  Pagar con Mercado Pago
                </a>
                <div style={{ fontSize: '11px', color: 'var(--gray)', fontWeight: '600', marginTop: '6px' }}>
                  Una vez realizado el pago, subí la captura del comprobante abajo para confirmar.
                </div>
              </div>
            )}

            <div className="form-sep">
              <form onSubmit={handleSubmit}>
                <div className="form-row">
                  <div className="fg">
                    <label htmlFor="f-nombre">Tu Nombre</label>
                    <input
                      id="f-nombre"
                      type="text"
                      required
                      placeholder="Ej: Juan Pérez"
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                    />
                  </div>
                  <div className="fg">
                    <label htmlFor="f-tel">WhatsApp</label>
                    <input
                      id="f-tel"
                      type="tel"
                      required
                      placeholder="Ej: 11 1234 5678"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                    />
                  </div>

                  {/* File Upload Dropzone */}
                  <div className="fg" style={{ gridColumn: '1 / -1', marginTop: '8px' }}>
                    <label style={{ marginBottom: '4px' }}>Comprobante de Pago (Captura de pantalla)</label>
                    <div 
                      style={{
                        border: '2px dashed var(--gray-lt)',
                        borderRadius: '10px',
                        padding: '16px',
                        textAlign: 'center',
                        cursor: 'pointer',
                        background: 'var(--sand)',
                        position: 'relative',
                        transition: 'border-color 0.15s'
                      }}
                      onClick={() => document.getElementById('comprobante-input').click()}
                    >
                      <input
                        id="comprobante-input"
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={handleFileChange}
                      />
                      {comprobantePreview ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                          <img 
                            src={comprobantePreview} 
                            alt="Vista previa comprobante" 
                            style={{ maxHeight: '150px', borderRadius: '8px', border: '1px solid var(--gray-lt)' }} 
                          />
                          <span style={{ fontSize: '12px', color: 'var(--honey2)', fontWeight: 'bold' }}>
                            Cambiar archivo: {comprobanteFile?.name}
                          </span>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--gray)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: '4px' }}>
                            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                            <circle cx="8.5" cy="8.5" r="1.5"></circle>
                            <polyline points="21 15 16 10 5 21"></polyline>
                          </svg>
                          <span style={{ fontSize: '13px', color: 'var(--gray)', fontWeight: '600' }}>
                            Hacé clic acá para subir tu comprobante
                          </span>
                          <span style={{ fontSize: '11px', color: 'var(--gray)' }}>
                            Formatos aceptados: JPG, PNG (Max. 5MB)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {error && (
                  <div className="error-box">
                    <p>{error}</p>
                  </div>
                )}

                {successDetails && (
                  <div className="success-box" id="success">
                    <div className="paw-big">🐾</div>
                    <h3>¡Reserva enviada!</h3>
                    <p id="success-txt">
                      ¡Gracias por tu ayuda, <strong>{successDetails.nombre}</strong>!
                      Tus números <strong>{successDetails.numeros.map((n) => `#${n}`).join(', ')}</strong>{' '}
                      {successDetails.numeros.length > 1 ? 'están pre-reservados' : 'está pre-reservado'}.
                      Te contactaremos al <strong>{successDetails.telefono}</strong> para coordinar el pago.
                    </p>
                  </div>
                )}

                <button
                  type="submit"
                  className={`cta ${loading ? 'loading' : ''}`}
                  disabled={loading || selected.length === 0 || !comprobanteFile}
                >
                  {loading
                    ? 'Enviando...'
                    : selected.length === 0
                    ? 'Seleccioná un número para continuar'
                    : !comprobanteFile
                    ? 'Subí el comprobante para continuar'
                    : `Reservar ${selected.length} número${selected.length > 1 ? 's' : ''} · $${fmt(selected.length * PRICE)}`}
                </button>
              </form>
              <div className="cta-note">
                * Al hacer clic en reservar, tus números quedarán guardados en nuestra hoja de cálculo de Google y nos comunicaremos con vos por WhatsApp para finalizar el pago.
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="footer">
        <div className="paw-row">🐾 🐾 🐾</div>
        <p>
          Organiza <strong>Huellitas Refugio Canino</strong>
          <br />
          Todo lo recaudado va directo al cuidado de los perros.
        </p>
      </footer>
    </>
  );
}
