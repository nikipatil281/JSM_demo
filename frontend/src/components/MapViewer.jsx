import { useState, useEffect } from 'react';
import { ConjointViewer } from './ConjointViewer';
import { ThreeFiberMap } from './ThreeFiberMap';
import { TwoDMap } from './TwoDMap';

function stabilizeCoordinate(value, epsilon = 1e-10) {
  return Math.abs(value) < epsilon ? 0 : value;
}

function coordinateKey(x, y, precision = 6) {
  return `${stabilizeCoordinate(x).toFixed(precision)}:${stabilizeCoordinate(y).toFixed(precision)}`;
}

function buildLabelPositions(items, primaryPosition, secondaryPosition) {
  const counts = new Map();

  return items.map((item) => {
    const key = coordinateKey(item.dim1, item.dim2);
    const overlapIndex = counts.get(key) || 0;
    counts.set(key, overlapIndex + 1);
    return overlapIndex % 2 === 0 ? primaryPosition : secondaryPosition;
  });
}

function vectorMagnitude(values) {
  return Math.sqrt(values.reduce((sum, value) => sum + value * value, 0));
}

function computeSignedAttributeDistance(brand, attribute, use3D) {
  const brandVector = use3D
    ? [brand.dim1, brand.dim2, brand.dim3]
    : [brand.dim1, brand.dim2];
  const attributeVector = use3D
    ? [attribute.dim1, attribute.dim2, attribute.dim3]
    : [attribute.dim1, attribute.dim2];
  const attributeLength = vectorMagnitude(attributeVector);

  if (!attributeLength) {
    return 0;
  }

  const dotProduct = brandVector.reduce(
    (sum, value, index) => sum + value * attributeVector[index],
    0
  );

  return dotProduct / attributeLength;
}

function findClosestProjectedAttributeName(brand, attributes, use3D) {
  if (!brand || !attributes.length) {
    return null;
  }

  let closestAttributeName = null;
  let closestAbsoluteDistance = Infinity;

  for (const attribute of attributes) {
    const distance = computeSignedAttributeDistance(brand, attribute, use3D);
    const absoluteDistance = Math.abs(distance);

    if (absoluteDistance < closestAbsoluteDistance) {
      closestAbsoluteDistance = absoluteDistance;
      closestAttributeName = attribute.name;
    }
  }

  return closestAttributeName;
}

function computeAngleDegreesBetweenVectors(firstVector, secondVector) {
  const firstLength = vectorMagnitude(firstVector);
  const secondLength = vectorMagnitude(secondVector);

  if (!firstLength || !secondLength) {
    return null;
  }

  const dotProduct = firstVector.reduce(
    (sum, value, index) => sum + value * secondVector[index],
    0
  );
  const cosine = Math.min(1, Math.max(-1, dotProduct / (firstLength * secondLength)));

  return (Math.acos(cosine) * 180) / Math.PI;
}

export function MapViewer({
  data,
  defaultTab = 'jsm',
  defaultIs3D = true,
  showTabs = true,
  showConjointTab = true,
  showModeToggle = true,
}) {
  const attributeCount = data.attribute_names?.length ?? data.attributes?.length ?? 0;
  const canUse3D = attributeCount > 2;
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [is3D, setIs3D] = useState(defaultIs3D && canUse3D);
  const [Plot, setPlot] = useState(null);
  const [selectedBrandName, setSelectedBrandName] = useState(null);
  const [selectedRespondentId, setSelectedRespondentId] = useState(null);

  useEffect(() => {
    if (!canUse3D && is3D) {
      setIs3D(false);
    }
  }, [canUse3D, is3D]);

  useEffect(() => {
    if (Plot || (activeTab !== 'radial' && activeTab !== 'conjoint')) {
      return;
    }

    import('react-plotly.js')
      .then((module) => {
        const PlotComponent = module.default?.default || module.default || module;
        setPlot(() => PlotComponent);
      })
      .catch((err) => {
        console.error("Plotly failed to load:", err);
      });
  }, [Plot, activeTab]);

  const use3DProjection = canUse3D && is3D;
  const projectionKey = use3DProjection ? '3d' : '2d';
  const projectionData = data.projections?.[projectionKey] ?? data;
  const {
    brands = [],
    attributes = [],
    respondents = [],
    variance_explained = [],
    pca_components = [],
  } = projectionData;
  const normalizedBrands = brands.map((brand) => ({
    ...brand,
    dim1: stabilizeCoordinate(brand.dim1),
    dim2: stabilizeCoordinate(brand.dim2),
    dim3: stabilizeCoordinate(brand.dim3),
  }));
  const normalizedAttributes = attributes.map((attribute) => ({
    ...attribute,
    dim1: stabilizeCoordinate(attribute.dim1),
    dim2: stabilizeCoordinate(attribute.dim2),
    dim3: stabilizeCoordinate(attribute.dim3),
  }));
  const normalizedRespondents = respondents.map((respondent) => ({
    ...respondent,
    dim1: stabilizeCoordinate(respondent.dim1),
    dim2: stabilizeCoordinate(respondent.dim2),
    dim3: stabilizeCoordinate(respondent.dim3),
  }));
  const brandLabelPositions = buildLabelPositions(
    normalizedBrands,
    'top center',
    'bottom center'
  );
  const attributeLabelPositions = buildLabelPositions(
    normalizedAttributes,
    'top right',
    'bottom right'
  );
  const { raw_perceptual, attribute_names, conjoint_insights } = data;
  const displayedComponentCount = use3DProjection ? 3 : 2;
  const totalVariance = (
    variance_explained
      .slice(0, displayedComponentCount)
      .reduce((sum, value) => sum + value, 0) * 100
  ).toFixed(1);
  const is3DMapView = use3DProjection && activeTab !== 'radial' && activeTab !== 'conjoint';
  const mapTitle = activeTab === 'radial'
    ? 'Brand Attributes Radial Map'
    : is3DMapView
      ? activeTab === 'jsm'
        ? '3D Joint Space Map'
        : '3D Perceptual Map'
      : activeTab === 'jsm'
        ? '2D Joint Space Map'
        : '2D Perceptual Map';
  const showSidePanel = activeTab === 'perceptual' || activeTab === 'jsm';
  const interactionHint = activeTab === 'perceptual'
    ? is3DMapView
      ? 'Click a brand in the map to update the projection table.'
      : 'Click a brand in the map to update the projection table. Hover Dimension 1 and Dimension 2 to see the PCA formulas.'
    : activeTab === 'jsm'
      ? is3DMapView
        ? 'Click brands and respondent vectors in the map to update the side tables.'
        : 'Click brands and respondent vectors in the map to update the side tables. Hover Dimension 1 and Dimension 2 to see the PCA formulas.'
      : '';
  const selectedBrand = normalizedBrands.find((brand) => brand.name === selectedBrandName) ?? null;
  const selectedRespondent = normalizedRespondents.find(
    (respondent) => respondent.id === selectedRespondentId
  ) ?? null;
  const closestProjectedAttributeName = findClosestProjectedAttributeName(
    selectedBrand,
    normalizedAttributes,
    is3DMapView
  );
  const attributeDistanceRows = normalizedAttributes.map((attribute) => ({
    name: attribute.name,
    distance: selectedBrand
      ? computeSignedAttributeDistance(selectedBrand, attribute, is3DMapView)
      : null,
    isClosestProjection: attribute.name === closestProjectedAttributeName,
  }));
  const respondentAngleRows = normalizedAttributes.map((attribute) => {
    if (!selectedRespondent) {
      return { name: attribute.name, angle: null };
    }

    const respondentVector = is3DMapView
      ? [selectedRespondent.dim1, selectedRespondent.dim2, selectedRespondent.dim3]
      : [selectedRespondent.dim1, selectedRespondent.dim2];
    const attributeVector = is3DMapView
      ? [attribute.dim1, attribute.dim2, attribute.dim3]
      : [attribute.dim1, attribute.dim2];

    return {
      name: attribute.name,
      angle: computeAngleDegreesBetweenVectors(respondentVector, attributeVector),
    };
  });

  useEffect(() => {
    if (activeTab !== 'perceptual' && activeTab !== 'jsm') {
      setSelectedBrandName(null);
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'jsm') {
      setSelectedRespondentId(null);
    }
  }, [activeTab]);

  useEffect(() => {
    if (selectedBrandName && !normalizedBrands.some((brand) => brand.name === selectedBrandName)) {
      setSelectedBrandName(null);
    }
  }, [normalizedBrands, selectedBrandName]);

  useEffect(() => {
    if (
      selectedRespondentId &&
      !normalizedRespondents.some((respondent) => respondent.id === selectedRespondentId)
    ) {
      setSelectedRespondentId(null);
    }
  }, [normalizedRespondents, selectedRespondentId]);

  if (!Plot && (activeTab === 'radial' || activeTab === 'conjoint')) {
    return (
      <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
        <h3 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>Loading Visualization Engine...</h3>
        <p>Plotly is processing your mapping dependencies smoothly.</p>
      </div>
    );
  }

  let UNUSED_PLOT_DATA = [];
  let layout = {
    autosize: true,
    height: 720,
    margin: { l: 48, r: 24, t: 24, b: 48 },
    paper_bgcolor: 'transparent',
    font: { family: 'Manrope', color: '#f8f8f2' },
    showlegend: true,
    legend: { font: { family: 'Manrope', size: 13, color: '#f8f8f2' }, orientation: 'h', y: -0.12 }
  };

  if (activeTab === 'radial') {
    const radialTraces = raw_perceptual ? raw_perceptual.map(b => ({
      type: 'scatterpolar',
      r: b.scores.concat(b.scores[0]), 
      theta: attribute_names.concat(attribute_names[0]),
      fill: 'toself',
      name: b.brand,
      hovertemplate: `<b>${b.brand}</b><br>%{theta}: %{r:.1f}<extra></extra>`
    })) : [];
    
    UNUSED_PLOT_DATA = radialTraces;
    layout.polar = {
      radialaxis: { visible: true, gridcolor: '#44475a', linecolor: '#6272a4' },
      angularaxis: { tickfont: { size: 14, color: '#f8f8f2' }, gridcolor: '#44475a', linecolor: '#6272a4' },
      bgcolor: 'rgba(0,0,0,0)'
    };
    
  }

  const renderDistanceTable = () => (
    <aside
      className="map-side-panel"
      style={{
        minHeight: is3DMapView ? '920px' : '760px',
      }}
    >
      <div className="map-side-panel__block">
        <div style={{ color: '#8be9fd', fontSize: '0.76rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
          Attribute Projection
        </div>
        <div style={{ color: '#f8fafc', fontSize: '1.05rem', fontWeight: 700 }}>
          {selectedBrand ? selectedBrand.name : 'Select a brand'}
        </div>
        {activeTab === 'perceptual' && (
          <p style={{ color: '#94a3b8', fontSize: '0.9rem', lineHeight: 1.55, margin: '0.45rem 0 0 0' }}>
            Each distance shows how far the selected brand projects onto an attribute direction from the center. Positive values mean the brand lies in the same direction as the attribute arrow, while negative values mean it falls on the opposite side of that attribute axis.
          </p>
        )}
      </div>

      <div className="map-side-panel__table">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', padding: '0.8rem 0.95rem', background: 'rgba(30, 41, 59, 0.72)', color: '#e2e8f0', fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          <span>Attribute</span>
          <span style={{ textAlign: 'right' }}>Distance</span>
        </div>

        {attributeDistanceRows.map((row) => (
          <div
            key={row.name}
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 110px',
              padding: '0.78rem 0.95rem',
              borderTop: '1px solid rgba(148, 163, 184, 0.12)',
              background: row.isClosestProjection ? 'rgba(196, 181, 253, 0.1)' : 'transparent',
              color: row.isClosestProjection ? '#f8fafc' : '#dbe4f0',
              fontSize: '0.92rem',
            }}
          >
            <span>{row.name}</span>
            <span style={{ textAlign: 'right', color: row.distance == null ? '#64748b' : row.isClosestProjection ? '#c4b5fd' : '#f8fafc', fontVariantNumeric: 'tabular-nums', fontWeight: row.isClosestProjection ? 700 : 500 }}>
              {row.distance == null ? '--' : row.distance.toFixed(3)}
            </span>
          </div>
        ))}
      </div>

      {activeTab === 'jsm' && (
        <>
          <div className="map-side-panel__block">
            <div style={{ color: '#f1fa8c', fontSize: '0.76rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
              Respondent Angles
            </div>
            <div style={{ color: '#f8fafc', fontSize: '1.05rem', fontWeight: 700 }}>
              {selectedRespondent ? `Respondent ${selectedRespondent.id}` : 'Select a respondent'}
            </div>
            <p style={{ color: '#94a3b8', fontSize: '0.9rem', lineHeight: 1.55, margin: '0.45rem 0 0 0' }}>
              Each angle shows how closely the selected respondent vector aligns with an attribute vector. Smaller angles mean stronger alignment with that attribute direction, while larger angles mean the respondent is pointing away from it.
            </p>
          </div>

          <div className="map-side-panel__table">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', padding: '0.8rem 0.95rem', background: 'rgba(30, 41, 59, 0.72)', color: '#e2e8f0', fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              <span>Attribute</span>
              <span style={{ textAlign: 'right' }}>Angle</span>
            </div>

            {respondentAngleRows.map((row) => (
              <div
                key={`respondent-angle-${row.name}`}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 110px',
                  padding: '0.78rem 0.95rem',
                  borderTop: '1px solid rgba(148, 163, 184, 0.12)',
                  color: '#dbe4f0',
                  fontSize: '0.92rem',
                }}
              >
                <span>{row.name}</span>
                <span style={{ textAlign: 'right', color: row.angle == null ? '#64748b' : '#f8fafc', fontVariantNumeric: 'tabular-nums' }}>
                  {row.angle == null ? '--' : `${row.angle.toFixed(1)}°`}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </aside>
  );

  const mapMinHeight = activeTab === 'conjoint' ? 'auto' : is3DMapView ? '920px' : '760px';
  const handleBrandSelection = (brandName) => {
    setSelectedBrandName((current) => (current === brandName ? null : brandName));
  };
  const renderVisualization = () => {
    if (activeTab === 'conjoint' && conjoint_insights) {
      return <ConjointViewer data={conjoint_insights} />;
    }

    if (is3DMapView) {
      return (
        <ThreeFiberMap
          brands={brands}
          attributes={attributes}
          respondents={respondents}
          activeTab={activeTab}
          pcaComponents={pca_components}
          onBrandSelect={activeTab === 'perceptual' || activeTab === 'jsm' ? setSelectedBrandName : undefined}
          onRespondentSelect={activeTab === 'jsm' ? setSelectedRespondentId : undefined}
        />
      );
    }

    return (
      <TwoDMap
        brands={normalizedBrands}
        attributes={normalizedAttributes}
        respondents={activeTab === 'jsm' ? normalizedRespondents : []}
        activeTab={activeTab}
        pcaComponents={pca_components}
        brandLabelPositions={brandLabelPositions}
        attributeLabelPositions={attributeLabelPositions}
        selectedBrandName={selectedBrandName}
        selectedRespondentId={selectedRespondentId}
        onBrandSelect={activeTab === 'perceptual' || activeTab === 'jsm' ? handleBrandSelection : undefined}
        onRespondentSelect={activeTab === 'jsm' ? setSelectedRespondentId : undefined}
      />
    );
  };

  return (
    <div className="map-viewer-shell" style={{ padding: '0 2rem 2rem 2rem', paddingTop: '1.4rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', gap: '1rem', flexWrap: 'wrap' }}>
        {showTabs ? (
          <div className="tabs" style={{ margin: 0 }}>
            <button className={`tab-btn ${activeTab === 'perceptual' ? 'active' : ''}`} onClick={() => setActiveTab('perceptual')}>
              Perceptual Map
            </button>
            <button className={`tab-btn ${activeTab === 'jsm' ? 'active' : ''}`} onClick={() => setActiveTab('jsm')}>
              Joint Space Map
            </button>
            <button className={`tab-btn ${activeTab === 'radial' ? 'active' : ''}`} onClick={() => setActiveTab('radial')}>
              Radial Map
            </button>
            {showConjointTab && (
              <button className={`tab-btn ${activeTab === 'conjoint' ? 'active' : ''}`} onClick={() => setActiveTab('conjoint')} style={{
                  borderLeft: '1px solid rgba(255,255,255,0.2)', marginLeft: '10px', paddingLeft: '20px'
                }}>
                Conjoint Analytics
              </button>
            )}
          </div>
        ) : (
          <div />
        )}
      </div>
      
      <div
        className="map-container fade-in"
        style={{
          height: 'auto',
          minHeight: mapMinHeight,
        }}
      >
        {activeTab !== 'conjoint' && (
          <div className="map-header">
            <div className="map-header__copy">
              <div className="map-header__eyebrow">
                {activeTab === 'jsm' ? 'Preference Space' : activeTab === 'radial' ? 'Attribute Surface' : 'Perception Space'}
              </div>
              <h3>{mapTitle}</h3>
              {(activeTab === 'perceptual' || activeTab === 'jsm') && (
                <p className="map-header__hint">{interactionHint}</p>
              )}
            </div>
            {showModeToggle && canUse3D && activeTab !== 'radial' && (
              <button
                className="map-mode-button"
                onClick={() => setIs3D(!is3D)}
              >
                {is3D ? 'Switch to 2D Mode' : 'Switch to 3D Mode'}
              </button>
            )}
          </div>
        )}

        {showSidePanel ? (
          <div className={`map-stage ${is3DMapView ? 'map-stage--3d' : 'map-stage--2d'}`}>
            <div className="map-stage__main" style={{ minHeight: mapMinHeight, height: mapMinHeight }}>
              {renderVisualization()}
            </div>
            {renderDistanceTable()}
          </div>
        ) : (
          renderVisualization()
        )}
      </div>

      {activeTab !== 'conjoint' && activeTab !== 'radial' && (
        <div className="map-variance-note" style={{ textAlign: 'center', marginTop: '1rem', color: 'var(--success-color)', fontWeight: 'bold' }}>
            * Variance Explained by Displayed PCA Dimensions: {totalVariance}%
        </div>
      )}
    </div>
  );
}
