import React, { useState } from 'react';
import { UploadSection } from './components/UploadSection';
import { MapViewer } from './components/MapViewer';
import { ExampleWalkthrough } from './components/ExampleWalkthrough';
import { CustomStudio } from './components/CustomStudio';
import { Activity, ArrowLeft, FileSpreadsheet } from 'lucide-react';
import './index.css';

const EXAMPLE_PAGES = [
  {
    id: 'officestore',
    pageNumber: 1,
    totalPages: 2,
    datasetName: 'OfficeStore',
    datasetContext: 'Retail supply brands',
    filePrefix: 'officestore',
    heroEyebrow: 'Worked Example 1',
    heroTitle: 'See one complete Joint Space Map workflow first',
    heroDescription:
      'This page uses the ready-made OfficeStore sample dataset. We start with the two CSV inputs, show what each one means, and then preview the perceptual map and Joint Space Map generated from that same data.',
    switchActionLabel: 'Next Example',
    switchActionText: 'Go to the Compact SUV example',
  },
  {
    id: 'compact-suv',
    pageNumber: 2,
    totalPages: 2,
    datasetName: 'Compact SUV',
    datasetContext: 'Automotive brand comparison',
    filePrefix: 'compact-suv',
    heroEyebrow: 'Worked Example 2',
    heroTitle: 'Now compare the same workflow on a different market',
    heroDescription:
      'This page uses the ready-made Compact SUV sample dataset. The same two-input workflow is applied to a different category so you can see how Joint Space Maps adapt across brands, attributes, and respondent preferences.',
    switchActionLabel: 'Back To First Example',
    switchActionText: 'Return to the OfficeStore example',
  },
];

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("Rendering error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="error-msg" style={{padding: '2rem', background: '#300', borderRadius: '12px'}}>
          <h3>Frontend Crash Prevented</h3>
          <p>{this.state.error.toString()}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  const query = new URLSearchParams(window.location.search);
  const initialSessionId = query.get('session') || '';
  const [screen, setScreen] = useState(() => {
    return query.get('session') ? 'custom-studio' : 'landing';
  });
  const [activeExampleIndex, setActiveExampleIndex] = useState(0);
  const [userRole, setUserRole] = useState(initialSessionId ? 'responder' : null);
  const [mapData, setMapData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const studioMode = userRole === 'respondant' ? 'professor' : 'student';
  const activeExample = EXAMPLE_PAGES[activeExampleIndex];

  const handleExampleChange = (nextIndex) => {
    setActiveExampleIndex(nextIndex);
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleGenerateMap = async (perceptualFile, preferenceFile) => {
    setIsLoading(true);
    setError(null);
    setMapData(null);

    const formData = new FormData();
    formData.append('perceptual_file', perceptualFile);
    formData.append('preference_file', preferenceFile);

    try {
      const response = await fetch('http://localhost:8000/api/map', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.detail || 'Failed to generate map.');
      }

      const data = await response.json();
      setMapData(data.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="app-container">
      {screen === 'landing' ? (
        <section className="landing-panel landing-screen landing-stage">
          <div className="landing-stage-glow landing-stage-glow-a" aria-hidden="true" />
          <div className="landing-stage-glow landing-stage-glow-b" aria-hidden="true" />
          <div className="landing-stage-grid">
            <div className="landing-copy">
              <span className="eyebrow">Understand The Map Before You Build One</span>
              <h1 className="landing-title">Joint Space Map Studio</h1>
              <p>
                Joint Space Map Studio helps turn brand perception scores and consumer preference
                ratings into a visual story. Before entering the workspace, here is the simple
                idea behind the methods used in the app.
              </p>
            </div>

            <div className="info-grid">
              <article className="info-card">
                <h3>What is a perceptual map?</h3>
                <p>
                  A perceptual map shows how customers mentally place brands relative to each
                  other. If two brands appear close together, people tend to see them as similar.
                  If they are far apart, they feel meaningfully different in the market.
                </p>
              </article>

              <article className="info-card">
                <h3>What is a JSM?</h3>
                <p>
                  A Joint Space Map adds consumer preference direction to a perceptual map. It
                  shows not only where brands sit, but also how respondent preference vectors
                  point toward the kinds of offerings people are most likely to choose.
                </p>
              </article>

              <article className="info-card">
                <h3>What is PCA?</h3>
                <p>
                  PCA, or Principal Component Analysis, is a dimensionality reduction method. In
                  this app it compresses many brand attributes into a smaller number of dimensions
                  so the market can be visualized clearly in 2D or 3D without losing the main
                  patterns in the data.
                </p>
              </article>
            </div>
          </div>

          <div className="landing-role-picker landing-role-section">
            <div className="landing-role-section__copy">
              <div className="landing-role-picker__title">I am a...</div>
              <p>Choose your role before entering the studio.</p>
            </div>
            <div className="landing-role-grid">
              <button
                type="button"
                className={`landing-role-card ${userRole === 'responder' ? 'active' : ''}`}
                onClick={() => setUserRole('responder')}
              >
                <span className="landing-role-card__eyebrow">Option 1</span>
                <strong>Responder</strong>
                <span>Join a published questionnaire and submit ratings.</span>
              </button>
              <button
                type="button"
                className={`landing-role-card ${userRole === 'respondant' ? 'active' : ''}`}
                onClick={() => setUserRole('respondant')}
              >
                <span className="landing-role-card__eyebrow">Option 2</span>
                <strong>Respondant</strong>
                <span>Build and publish a questionnaire for others to complete.</span>
              </button>
            </div>
          </div>

          <button
            className="btn-primary landing-cta"
            onClick={() => setScreen('example')}
            disabled={!userRole}
          >
            Enter JSM Studio
          </button>
        </section>
      ) : screen === 'example' ? (
        <ExampleWalkthrough
          example={activeExample}
          onUseCustomFramework={() => setScreen('custom-studio')}
          onUseSameAttributes={() => setScreen('studio')}
          onNextExample={
            activeExampleIndex < EXAMPLE_PAGES.length - 1
              ? () => handleExampleChange(activeExampleIndex + 1)
              : null
          }
          onPreviousExample={
            activeExampleIndex > 0
              ? () => handleExampleChange(activeExampleIndex - 1)
              : null
          }
        />
      ) : screen === 'custom-studio' ? (
        <CustomStudio
          initialSessionId={initialSessionId}
          initialMode={studioMode}
          onBack={() => {
            window.history.replaceState({}, '', window.location.pathname);
            setScreen('example');
          }}
        />
      ) : (
        <>
          <div className="glass-panel workspace-shell">
            <div className="custom-header workspace-header">
              <div className="header workspace-copy">
                <span className="eyebrow">Upload Workspace</span>
                <h1 className="workspace-title">Joint Space Map Studio</h1>
                <div className="workspace-intro">
                  <p className="workspace-intro__lead">
                    Upload your perceptual and preference CSVs to generate brand positioning maps,
                    plain-English market inferences, and conjoint bundling regressions.
                  </p>
                  <div className="workspace-format-note">
                    <FileSpreadsheet size={18} />
                    <p>
                      <strong>Format requirement:</strong> Both files must match the worked example exactly.
                    </p>
                  </div>
                </div>
              </div>

              <button className="btn-primary custom-back" onClick={() => setScreen('example')}>
                <ArrowLeft size={16} />
                Back to Example
              </button>
            </div>

            <UploadSection onGenerate={handleGenerateMap} isLoading={isLoading} />

            {error && (
              <div className="error-msg" style={{ marginTop: '2rem' }}>
                Error: {error}
              </div>
            )}
          </div>

          {isLoading && (
            <div className="glass-panel" style={{ textAlign: 'center' }}>
              <Activity className="animate-pulse" style={{ width: 48, height: 48, color: 'var(--accent-color)' }} />
              <p style={{ marginTop: '1rem' }}>Computing Multidimensional Space Geometries and OLS Utility Models...</p>
            </div>
          )}

          {mapData && (
            <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
              <ErrorBoundary>
                <MapViewer data={mapData} />
              </ErrorBoundary>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default App;
