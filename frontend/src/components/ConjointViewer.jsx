import { useState, useEffect } from 'react';

export function ConjointViewer({ data }) {
  const [Plot, setPlot] = useState(null);

  useEffect(() => {
    import('react-plotly.js')
      .then((module) => {
        const PlotComponent = module.default?.default || module.default || module;
        setPlot(() => PlotComponent);
      })
      .catch((err) => console.error("Plotly load err:", err));
  }, []);

  if (!Plot) return <div style={{padding: '4rem', textAlign: 'center', color: '#9ca3af'}}>Loading Conjoint Engine...</div>;

  const {
    part_worth_utilities,
    relative_importance,
    model_r2_accuracy,
    has_signal = true,
    message = '',
  } = data;
  
  // 1. BAR CHART: Part-Worth Utilities
  const features = Object.keys(part_worth_utilities).filter(k => k !== 'Baseline_Intercept');
  const utils = features.map(k => part_worth_utilities[k]);
  
  const barColor = utils.map(v => v >= 0 ? '#10b981' : '#ef4444');

  // Generate Plain English Inferences for Bar Chart
  const barInsights = features.map(f => {
    // Features look like "Reliable_Medium" or "Innovative_High" due to pd.get_dummies
    const parts = f.split('_');
    const attr = parts[0] || 'attribute';
    const level = parts.slice(1).join('_') || 'this level';
    const u = part_worth_utilities[f];
    const absU = Math.abs(u).toFixed(2);
    
    if (u > 0.5) return `Upgrading a product's <b>${attr}</b> from the Baseline level up to <b>'${level}'</b> will natively add a massive ${absU} points of pure preference utility to a consumer's likelihood to buy your product.`;
    if (u > 0) return `Upgrading a product's <b>${attr}</b> from the Baseline level up to <b>'${level}'</b> will natively add ${absU} points of pure preference utility to a consumer's likelihood to buy your product.`;
    if (u < -0.5) return `Equipping a product with <b>'${level}' ${attr}</b> instead of the Baseline will severely damage consumer preference, stripping a massive ${absU} points of utility from their likelihood to buy.`;
    if (u < 0) return `Equipping a product with <b>'${level}' ${attr}</b> instead of the Baseline will hurt consumer preference, stripping ${absU} points of utility from their likelihood to buy.`;
    return `Changing a product's <b>${attr}</b> to <b>'${level}'</b> has almost zero effect on overall consumer preference compared to the baseline level.`;
  });

  const barTrace = {
    x: utils,
    y: features,
    type: 'bar',
    orientation: 'h',
    marker: { color: barColor },
    text: utils.map(v => v.toFixed(2)),
    textposition: 'auto',
    customdata: barInsights,
    hovertemplate: '<b>Feature Level:</b> %{y}<br><br>%{customdata}<extra></extra>'
  };

  const barLayout = {
    title: { text: 'Part-Worth Utilities (Market Desirability)', font: { family: 'Inter', size: 24, color: '#f8f8f2' } },
    xaxis: { title: 'Utility Value (+ is Good, - is Bad)', gridcolor: '#374151', tickfont: { color: '#9ca3af' }, zerolinecolor: '#f8f8f2' },
    yaxis: { tickfont: { color: '#f8f8f2', size: 14 } },
    plot_bgcolor: 'rgba(20, 25, 35, 0.4)',
    paper_bgcolor: 'transparent',
    font: { family: 'Inter' },
    height: 600,
    margin: { l: 200 }
  };

  // 2. PIE CHART: Relative Importance
  const impKeys = Object.keys(relative_importance);
  const impVals = impKeys.map(k => relative_importance[k]);

  // Generate Plain English Inferences for Pie Chart
  const pieInsights = impKeys.map(attr => {
    const pct = relative_importance[attr].toFixed(1);
    const score = relative_importance[attr];
    
    if (score > 25) {
        return `<b>Primary Driver:</b><br><b>${attr}</b> drives a massive ${pct}% of the consumer's ultimate purchasing decision.<br>Changes to this specific attribute will drastically alter your real-world market share!`;
    } else if (score > 10) {
        return `<b>Secondary Driver:</b><br><b>${attr}</b> drives ${pct}% of the consumer's purchasing decision.<br>It is an active consideration factor, but not the absolute definitive dealbreaker.`;
    } else {
        return `<b>Minor Factor:</b><br><b>${attr}</b> only drives ${pct}% of the purchasing decision.<br>Consumers value other features significantly more when choosing a product bundle.`;
    }
  });

  const pieTrace = {
    values: impVals,
    labels: impKeys,
    type: 'pie',
    hole: 0.45,
    textinfo: 'label+percent',
    hoverinfo: 'label+percent',
    customdata: pieInsights,
    hovertemplate: '<br>%{customdata}<extra></extra>',
    marker: { colors: ['#6366f1', '#ec4899', '#a855f7', '#10b981', '#f59e0b', '#3b82f6', '#14b8a6'] }
  };

  const pieLayout = {
    title: { text: 'Relative Importance of Attributes', font: { family: 'Inter', size: 24, color: '#f8f8f2' } },
    paper_bgcolor: 'transparent',
    font: { family: 'Inter', color: '#f8f8f2' },
    height: 550,
    showlegend: true,
    legend: { orientation: 'h', y: -0.1 }
  };

  return (
    <div style={{ padding: '0 2rem 2rem 2rem' }}>
      <div style={{ textAlign: 'center', marginBottom: '2rem' }} className="fade-in">
        <h2 style={{ fontSize: '2.5rem', color: '#f3f4f6', marginBottom: '0.5rem' }}>Conjoint Analysis Insights</h2>
        <p style={{ color: '#9ca3af', fontSize: '1.2rem' }}>
          Prediction Model Confidence Accuracy (R²): <strong style={{ color: '#10b981' }}>{(model_r2_accuracy * 100).toFixed(1)}%</strong>
        </p>
      </div>

      {!has_signal && (
        <div className="error-msg fade-in" style={{ marginBottom: '1.5rem' }}>
          {message || 'Conjoint analysis does not have enough variation to estimate feature utilities yet.'}
        </div>
      )}
      
      {has_signal ? (
        <>
          <div className="map-container fade-in" style={{ marginBottom: '3rem', height: 'auto', padding: '1rem', background: 'rgba(17, 24, 39, 0.5)' }}>
            <Plot data={[barTrace]} layout={barLayout} useResizeHandler={true} style={{ width: '100%' }} config={{ responsive: true, displayModeBar: false }} />
          </div>

          <div className="map-container fade-in" style={{ height: 'auto', padding: '1rem', background: 'rgba(17, 24, 39, 0.5)' }}>
            <Plot data={[pieTrace]} layout={pieLayout} useResizeHandler={true} style={{ width: '100%' }} config={{ responsive: true, displayModeBar: false }} />
          </div>
        </>
      ) : (
        <div className="map-container fade-in" style={{ height: 'auto', padding: '2rem', background: 'rgba(17, 24, 39, 0.5)', color: '#9ca3af', lineHeight: 1.7 }}>
          The perceptual map and Joint Space Map are still available. Conjoint charts will appear automatically once the submitted ratings produce meaningful variation across attribute levels.
        </div>
      )}
    </div>
  );
}
