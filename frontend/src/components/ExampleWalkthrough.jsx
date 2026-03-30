import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronsDown } from 'lucide-react';
import { MapViewer } from './MapViewer';

const HERO_PARALLAX_LAYERS = [
  { name: 'glow', speed: 0.08 },
  { name: 'grid', speed: 0.12 },
  { name: 'orbit', speed: 0.18 },
  { name: 'points', speed: 0.24 },
  { name: 'ridge-back', speed: 0.32 },
  { name: 'ridge-front', speed: 0.46 },
];

function parseCsv(text) {
  return text
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(',').map((cell) => cell.trim()));
}

function DataTable({ title, rows, description }) {
  if (!rows.length) return null;

  const [headers, ...body] = rows;

  return (
    <article className="example-table-card">
      <h3>{title}</h3>
      <div className="table-shell">
        <table className="data-table">
          <thead>
            <tr>
              {headers.map((header) => (
                <th key={header}>{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.map((row, rowIndex) => (
              <tr key={`${title}-${rowIndex}`}>
                {row.map((cell, cellIndex) => (
                  <td key={`${title}-${rowIndex}-${cellIndex}`}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>{description}</p>
    </article>
  );
}

function RevealSection({ className = '', children }) {
  const sectionRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2, rootMargin: '0px 0px -10% 0px' }
    );

    observer.observe(node);

    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      className={`scroll-section ${isVisible ? 'is-visible' : ''} ${className}`.trim()}
    >
      {children}
    </section>
  );
}

export function ExampleWalkthrough({
  example,
  onUseCustomFramework,
  onUseSameAttributes,
  onNextExample,
  onPreviousExample,
}) {
  const [perceptualRows, setPerceptualRows] = useState([]);
  const [preferenceRows, setPreferenceRows] = useState([]);
  const [exampleData, setExampleData] = useState(null);
  const [exampleError, setExampleError] = useState(null);
  const heroStageRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    async function loadExample() {
      try {
        setExampleError(null);
        setExampleData(null);
        setPerceptualRows([]);
        setPreferenceRows([]);

        const [perceptualResponse, preferenceResponse, mapResponse] = await Promise.all([
          fetch(`/examples/${example.filePrefix}-perceptual.csv`),
          fetch(`/examples/${example.filePrefix}-preference.csv`),
          fetch(`/examples/${example.filePrefix}-map.json`),
        ]);

        if (!perceptualResponse.ok || !preferenceResponse.ok || !mapResponse.ok) {
          throw new Error('Unable to load the example walkthrough.');
        }

        const [perceptualText, preferenceText, mapJson] = await Promise.all([
          perceptualResponse.text(),
          preferenceResponse.text(),
          mapResponse.json(),
        ]);

        if (!isMounted) return;

        setPerceptualRows(parseCsv(perceptualText));
        setPreferenceRows(parseCsv(preferenceText));
        setExampleData(mapJson);
      } catch (error) {
        if (isMounted) {
          setExampleError(error.message);
        }
      }
    }

    loadExample();

    return () => {
      isMounted = false;
    };
  }, [example]);

  useEffect(() => {
    const stage = heroStageRef.current;
    if (!stage) {
      return undefined;
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const layers = Array.from(stage.querySelectorAll('.example-parallax-layer'));
    let frameId = 0;

    const syncParallax = () => {
      frameId = 0;

      if (mediaQuery.matches) {
        layers.forEach((layer) => {
          layer.style.setProperty('--parallax-shift', '0px');
        });
        return;
      }

      const rect = stage.getBoundingClientRect();
      const travel = Math.max(0, -rect.top);

      layers.forEach((layer) => {
        const speed = Number(layer.dataset.speed || 0);
        layer.style.setProperty('--parallax-shift', `${travel * speed}px`);
      });
    };

    const requestSync = () => {
      if (frameId) {
        return;
      }

      frameId = window.requestAnimationFrame(syncParallax);
    };

    syncParallax();
    window.addEventListener('scroll', requestSync, { passive: true });
    window.addEventListener('resize', requestSync);
    mediaQuery.addEventListener?.('change', requestSync);

    return () => {
      window.removeEventListener('scroll', requestSync);
      window.removeEventListener('resize', requestSync);
      mediaQuery.removeEventListener?.('change', requestSync);

      if (frameId) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, []);

  const switchExampleAction = onNextExample
    ? {
        label: example.switchActionLabel,
        text: example.switchActionText,
        onClick: onNextExample,
        icon: <ArrowRight size={16} />,
        reverse: false,
      }
    : onPreviousExample
      ? {
          label: example.switchActionLabel,
          text: example.switchActionText,
          onClick: onPreviousExample,
          icon: <ArrowLeft size={16} />,
          reverse: true,
        }
      : null;

  return (
    <section className="example-page">
      <div ref={heroStageRef} className="example-page-backdrop" aria-hidden="true">
        {HERO_PARALLAX_LAYERS.map((layer) => (
          <div
            key={layer.name}
            className={`example-parallax-layer example-parallax-layer--${layer.name}`}
            data-speed={layer.speed}
          />
        ))}

        <div className="example-parallax-noise" />
      </div>

      <RevealSection className="example-hero-section">
        <div className="example-hero-shell">
          <div className="example-parallax-content example-hero-grid">
            <div className="landing-copy example-copy">
              <div className="example-dataset-chip">
                <span className="eyebrow">{example.heroEyebrow}</span>
                <div className="example-dataset-chip__details">
                  <strong>{example.datasetName}</strong>
                  <span>
                    Example {example.pageNumber} of {example.totalPages} · {example.datasetContext}
                  </span>
                </div>
              </div>
              <h2>{example.heroTitle}</h2>
              <p>{example.heroDescription}</p>
            </div>

            <div className="example-steps">
              <div className="step-card">
                <span className="step-number">1</span>
                <div>
                  <h3>Perceptual data</h3>
                  <p>
                    This table describes how each brand scores on the attributes included in the
                    study. Those values define how the brands are positioned relative to one
                    another.
                  </p>
                </div>
              </div>

              <div className="step-card">
                <span className="step-number">2</span>
                <div>
                  <h3>Preference data</h3>
                  <p>
                    This table captures how different respondents rated each brand. These ratings
                    are what allow the app to infer preference directions in the joint space.
                  </p>
                </div>
              </div>

              <div className="step-card">
                <span className="step-number">3</span>
                <div>
                  <h3>Visual outputs</h3>
                  <p>
                    The same two files are transformed into a perceptual map and a Joint Space
                    Map, so the user can see both the brand landscape and the preference vectors
                    together.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="scroll-cue" aria-hidden="true">
            <span className="scroll-cue__label">Scroll to continue</span>
            <div className="scroll-cue__icon">
              <ChevronsDown size={24} />
            </div>
          </div>
        </div>
      </RevealSection>

      <RevealSection className="example-data-section">
        <section className="visual-card story-visual-card example-map-layout">
          <div className="visual-copy">
            <h3>Input Data</h3>
            <p>
              These are the two source tables used to generate the worked-example perceptual map
              and Joint Space Map below.
            </p>
          </div>

          <div className="example-story-layout example-story-layout--tables">
            <div className="example-table-grid">
              <DataTable
                title="Perceptual CSV"
                rows={perceptualRows}
                description="Each row is an attribute and each column shows the score for a brand. These values define how the brands are positioned relative to each other."
              />
              <DataTable
                title="Preference CSV"
                rows={preferenceRows}
                description="Each row is a respondent and each column is that person's rating for a brand. These ratings are used to estimate preference directions on the map."
              />
            </div>
          </div>
        </section>
      </RevealSection>

      {exampleError && <div className="error-msg">Example load error: {exampleError}</div>}

      {exampleData && (
        <div className="example-visuals">
          <RevealSection className="example-map-section">
            <section className="visual-card story-visual-card example-map-layout">
              <div className="visual-copy">
                <h3>Perceptual Map</h3>
                <p>
                  This view focuses on how the brands relate to one another based on the
                  attribute structure alone. Nearby brands feel more similar in the market.
                </p>
              </div>
              <div className="glass-panel visual-map">
                <MapViewer
                  data={exampleData}
                  defaultTab="perceptual"
                  defaultIs3D={false}
                  showTabs={false}
                  showConjointTab={false}
                />
              </div>
            </section>
          </RevealSection>

          <RevealSection className="example-map-section example-map-section-alt">
            <section className="visual-card story-visual-card example-map-layout">
              <div className="visual-copy">
                <h3>Joint Space Map</h3>
                <p>
                  This view adds respondent preference vectors, helping the user see which
                  regions of the map different people are naturally pulled toward.
                </p>
              </div>
              <div className="glass-panel visual-map">
                <MapViewer
                  data={exampleData}
                  defaultTab="jsm"
                  defaultIs3D={false}
                  showTabs={false}
                  showConjointTab={false}
                />
              </div>
            </section>
          </RevealSection>
        </div>
      )}

      {!exampleData && !exampleError && (
        <RevealSection className="example-loading-section">
          <div className="glass-panel" style={{ textAlign: 'center' }}>
            <p>Loading the example dataset and maps...</p>
          </div>
        </RevealSection>
      )}

      {switchExampleAction && (
        <RevealSection className="example-switch-section">
          <div className="glass-panel example-switch-panel">
            <div className="example-switch-copy">
              <span className="choice-kicker">Browse Examples</span>
              <h3>{switchExampleAction.label}</h3>
              <p>{switchExampleAction.text}</p>
            </div>
            <button
              type="button"
              className={`btn-primary example-switch-button ${switchExampleAction.reverse ? 'is-reverse' : ''}`}
              onClick={switchExampleAction.onClick}
            >
              {switchExampleAction.reverse && switchExampleAction.icon}
              <span>{switchExampleAction.label}</span>
              {!switchExampleAction.reverse && switchExampleAction.icon}
            </button>
          </div>
        </RevealSection>
      )}

      <RevealSection className="example-cta-section">
        <div className="example-cta-row example-story-layout example-story-layout--cta">
          <div className="choice-grid">
            <button className="choice-card choice-card-primary" onClick={onUseSameAttributes}>
              <span className="choice-kicker">Option 1</span>
              <h3>Same Attributes, New Data</h3>
              <p>
                Keep the example’s attribute structure, but upload your own dataset values into
                that same setup.
              </p>
            </button>

            <button className="choice-card" onClick={onUseCustomFramework}>
              <span className="choice-kicker">Option 2</span>
              <h3>New Attributes</h3>
              <p>
                Use your own attributes and your own variables. This path is for building a fresh
                framework from scratch.
              </p>
            </button>
          </div>
        </div>
      </RevealSection>
    </section>
  );
}
