import { useLayoutEffect, useRef, useState } from 'react';

function getLabelPlacement(position) {
  switch (position) {
    case 'bottom center':
      return { dx: 0, dy: 26, textAnchor: 'middle' };
    case 'top right':
      return { dx: 16, dy: -12, textAnchor: 'start' };
    case 'bottom right':
      return { dx: 16, dy: 22, textAnchor: 'start' };
    case 'top left':
      return { dx: -16, dy: -12, textAnchor: 'end' };
    case 'bottom left':
      return { dx: -16, dy: 22, textAnchor: 'end' };
    case 'top center':
    default:
      return { dx: 0, dy: -22, textAnchor: 'middle' };
  }
}

function buildAxisTicks(axisLimit) {
  return Array.from({ length: 7 }, (_, index) => {
    const ratio = (index - 3) / 3;
    return ratio * axisLimit;
  });
}

function formatCoefficient(value) {
  return `${value >= 0 ? '+' : '-'}${Math.abs(value).toFixed(3)}`;
}

function computeClosestProjectionGuide(brand, attributes) {
  if (!brand || !attributes.length) {
    return null;
  }

  const brandVector = [brand.dim1, brand.dim2];
  let closestGuide = null;

  for (const attribute of attributes) {
    const attributeVector = [attribute.dim1, attribute.dim2];
    const attributeLengthSquared = attributeVector[0] ** 2 + attributeVector[1] ** 2;

    if (!attributeLengthSquared) {
      continue;
    }

    const scalar = (
      brandVector[0] * attributeVector[0] +
      brandVector[1] * attributeVector[1]
    ) / attributeLengthSquared;
    const foot = [attributeVector[0] * scalar, attributeVector[1] * scalar];
    const distance = (
      brandVector[0] * attributeVector[0] +
      brandVector[1] * attributeVector[1]
    ) / Math.sqrt(attributeLengthSquared);
    const absoluteDistance = Math.abs(distance);

    if (!closestGuide || absoluteDistance < closestGuide.absoluteDistance) {
      closestGuide = {
        attributeName: attribute.name,
        attributeVector,
        attributeScalar: scalar,
        foot,
        distance,
        absoluteDistance,
        brand: brandVector,
      };
    }
  }

  return closestGuide;
}

export function TwoDMap({
  brands,
  attributes,
  respondents,
  activeTab,
  pcaComponents,
  brandLabelPositions,
  attributeLabelPositions,
  selectedBrandName,
  selectedRespondentId,
  onBrandSelect,
  onRespondentSelect,
}) {
  const containerRef = useRef(null);
  const tooltipRef = useRef(null);
  const [hoveredItem, setHoveredItem] = useState(null);
  const [tooltipSize, setTooltipSize] = useState({ width: 320, height: 190 });

  const canvasWidth = 1320;
  const canvasHeight = 860;
  const margin = { top: 24, right: 20, bottom: 78, left: 68 };
  const plotWidth = canvasWidth - margin.left - margin.right;
  const plotHeight = canvasHeight - margin.top - margin.bottom;

  const allValues = [
    ...brands.flatMap((item) => [item.dim1, item.dim2]),
    ...attributes.flatMap((item) => [item.dim1, item.dim2]),
    ...respondents.flatMap((item) => [item.dim1, item.dim2]),
  ];
  const axisLimit = Math.max(1, ...allValues.map((value) => Math.abs(value))) * 1.15;
  const axisTicks = buildAxisTicks(axisLimit);
  const centerX = margin.left + plotWidth / 2;
  const centerY = margin.top + plotHeight / 2;
  const selectedBrand = brands.find((brand) => brand.name === selectedBrandName) ?? null;
  const closestProjectionGuide = computeClosestProjectionGuide(selectedBrand, attributes);

  const projectX = (value) =>
    margin.left + ((value + axisLimit) / (axisLimit * 2)) * plotWidth;
  const projectY = (value) =>
    margin.top + ((axisLimit - value) / (axisLimit * 2)) * plotHeight;

  const showTooltip = (event, payload) => {
    const bounds = containerRef.current?.getBoundingClientRect();
    if (!bounds) {
      return;
    }

    setHoveredItem({
      ...payload,
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    });
  };

  const moveTooltip = (event) => {
    setHoveredItem((current) => {
      if (!current) {
        return current;
      }

      const bounds = containerRef.current?.getBoundingClientRect();
      if (!bounds) {
        return current;
      }

      return {
        ...current,
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
      };
    });
  };

  useLayoutEffect(() => {
    if (!hoveredItem || !tooltipRef.current) {
      return;
    }

    setTooltipSize({
      width: tooltipRef.current.offsetWidth || 320,
      height: tooltipRef.current.offsetHeight || 190,
    });
  }, [hoveredItem]);

  const tooltipLeft = hoveredItem
    ? Math.max(
        16,
        Math.min(
          hoveredItem.x + 18,
          (containerRef.current?.clientWidth ?? 0) - tooltipSize.width - 16
        )
      )
    : 0;
  const tooltipTop = hoveredItem
    ? (() => {
        const containerHeight = containerRef.current?.clientHeight ?? 0;
        const preferredBelow = hoveredItem.y + 18;
        const preferredAbove = hoveredItem.y - tooltipSize.height - 18;

        if (preferredBelow + tooltipSize.height <= containerHeight - 16) {
          return Math.max(16, preferredBelow);
        }

        return Math.max(16, preferredAbove);
      })()
    : 0;

  const buildComponentFormula = (componentIndex) => {
    const component = pcaComponents?.[componentIndex];
    if (!component) {
      return (
        <div className="two-d-map__formula">
          <p className="two-d-map__formula-intro">
            PCA coefficients are not available for this map payload yet.
          </p>
        </div>
      );
    }

    return (
      <div className="two-d-map__formula">
        <p className="two-d-map__formula-intro">
          {component.name} is the centered linear combination of the original attributes:
        </p>
        <div className="two-d-map__formula-list">
          {component.terms.map((term) => (
            <div key={`${component.name}-${term.attribute}`} className="two-d-map__formula-row">
              <span className="two-d-map__formula-coefficient">
                {formatCoefficient(term.coefficient)}
              </span>
              <span className="two-d-map__formula-multiply">x</span>
              <span className="two-d-map__formula-attribute">{term.attribute}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div
      ref={containerRef}
      className="two-d-map"
      onMouseLeave={() => setHoveredItem(null)}
    >
      <svg
        viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
        className="two-d-map__svg"
        aria-label={`${activeTab === 'jsm' ? 'Joint Space' : 'Perceptual'} 2D map`}
      >
        <defs>
          <marker
            id="attribute-arrowhead"
            markerWidth="8"
            markerHeight="8"
            refX="6.5"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 Z" fill="#8be9fd" />
          </marker>
          <marker
            id="attribute-arrowhead-highlight"
            markerWidth="8"
            markerHeight="8"
            refX="6.5"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 Z" fill="#c4b5fd" />
          </marker>
          <marker
            id="respondent-arrowhead"
            markerWidth="6"
            markerHeight="6"
            refX="5"
            refY="3"
            orient="auto"
          >
            <path d="M0,0 L6,3 L0,6 Z" fill="#f1fa8c" />
          </marker>
        </defs>

        <rect
          x={margin.left}
          y={margin.top}
          width={plotWidth}
          height={plotHeight}
          rx="20"
          className="two-d-map__plot-surface"
        />

        {axisTicks.map((tick) => {
          const x = projectX(tick);
          const y = projectY(tick);
          const isCenter = Math.abs(tick) < axisLimit * 0.01;

          return (
            <g key={`grid-${tick}`}>
              <line
                x1={margin.left}
                x2={margin.left + plotWidth}
                y1={y}
                y2={y}
                className={isCenter ? 'two-d-map__axis-line' : 'two-d-map__grid-line'}
              />
              <line
                x1={x}
                x2={x}
                y1={margin.top}
                y2={margin.top + plotHeight}
                className={isCenter ? 'two-d-map__axis-line' : 'two-d-map__grid-line'}
              />
            </g>
          );
        })}

        <text
          x={margin.left + plotWidth / 2}
          y={canvasHeight - 18}
          className="two-d-map__axis-title two-d-map__axis-title--interactive"
          textAnchor="middle"
          onMouseEnter={(event) =>
            showTooltip(event, {
              key: 'axis-pc1',
              eyebrow: 'PCA Formula',
              title: 'Dimension 1 (PC1)',
              body: buildComponentFormula(0),
              accentClassName: 'two-d-map__tooltip-eyebrow--formula',
            })
          }
          onMouseMove={moveTooltip}
        >
          Dimension 1
        </text>
        <text
          x="30"
          y={margin.top + plotHeight / 2}
          className="two-d-map__axis-title two-d-map__axis-title--interactive"
          textAnchor="middle"
          transform={`rotate(-90 30 ${margin.top + plotHeight / 2})`}
          onMouseEnter={(event) =>
            showTooltip(event, {
              key: 'axis-pc2',
              eyebrow: 'PCA Formula',
              title: 'Dimension 2 (PC2)',
              body: buildComponentFormula(1),
              accentClassName: 'two-d-map__tooltip-eyebrow--formula',
            })
          }
          onMouseMove={moveTooltip}
        >
          Dimension 2
        </text>

        {attributes.map((attribute, index) => {
          const x = projectX(attribute.dim1);
          const y = projectY(attribute.dim2);
          const placement = getLabelPlacement(attributeLabelPositions[index]);
          const isProjectionTarget = closestProjectionGuide?.attributeName === attribute.name;

          return (
            <g
              key={`attribute-${attribute.name}`}
              className={`two-d-map__series-group two-d-map__series-group--attribute ${isProjectionTarget ? 'two-d-map__series-group--attribute-target' : ''}`}
              onMouseEnter={(event) =>
                showTooltip(event, {
                  key: `attribute-${attribute.name}`,
                  eyebrow: 'Attribute',
                  title: attribute.name,
                  insight: attribute.insight,
                  accentClassName: 'two-d-map__tooltip-eyebrow--attribute',
                })
              }
              onMouseMove={moveTooltip}
            >
              <line
                x1={centerX}
                y1={centerY}
                x2={x}
                y2={y}
                className="two-d-map__hit-line"
              />
              <line
                x1={centerX}
                y1={centerY}
                x2={x}
                y2={y}
                markerEnd={isProjectionTarget ? 'url(#attribute-arrowhead-highlight)' : 'url(#attribute-arrowhead)'}
                className={isProjectionTarget ? 'two-d-map__attribute-line two-d-map__attribute-line--target' : 'two-d-map__attribute-line'}
              />
              <text
                x={x + placement.dx}
                y={y + placement.dy}
                textAnchor={placement.textAnchor}
                className={isProjectionTarget ? 'two-d-map__attribute-label two-d-map__attribute-label--highlight' : 'two-d-map__attribute-label'}
              >
                {attribute.name}
              </text>
            </g>
          );
        })}

        {closestProjectionGuide && (() => {
          const footX = projectX(closestProjectionGuide.foot[0]);
          const footY = projectY(closestProjectionGuide.foot[1]);
          const brandX = projectX(closestProjectionGuide.brand[0]);
          const brandY = projectY(closestProjectionGuide.brand[1]);
          const attributeEndX = projectX(closestProjectionGuide.attributeVector[0]);
          const attributeEndY = projectY(closestProjectionGuide.attributeVector[1]);
          const needsExtension =
            closestProjectionGuide.attributeScalar < 0 || closestProjectionGuide.attributeScalar > 1;
          const extensionStartX = closestProjectionGuide.attributeScalar > 1 ? attributeEndX : centerX;
          const extensionStartY = closestProjectionGuide.attributeScalar > 1 ? attributeEndY : centerY;

          return (
            <g className="two-d-map__projection-guide">
              {needsExtension && (
                <line
                  x1={extensionStartX}
                  y1={extensionStartY}
                  x2={footX}
                  y2={footY}
                  className="two-d-map__projection-extension"
                />
              )}
              <line
                x1={centerX}
                y1={centerY}
                x2={footX}
                y2={footY}
                className="two-d-map__projection-distance"
              />
              <circle
                cx={centerX}
                cy={centerY}
                r="6.2"
                className="two-d-map__projection-center"
              />
              <line
                x1={brandX}
                y1={brandY}
                x2={footX}
                y2={footY}
                className="two-d-map__projection-drop"
              />
              <circle
                cx={footX}
                cy={footY}
                r="5.5"
                className="two-d-map__projection-foot"
              />
            </g>
          );
        })()}

        {activeTab === 'jsm' &&
          respondents.map((respondent, index) => {
            const x = projectX(respondent.dim1);
            const y = projectY(respondent.dim2);
            const respondentKey = `respondent-${respondent.id}`;
            const isHovered = hoveredItem?.key === respondentKey;
            const isSelected = selectedRespondentId === respondent.id;

            return (
              <g
                key={respondentKey}
                className={`two-d-map__series-group two-d-map__series-group--respondent ${isSelected ? 'two-d-map__series-group--respondent-selected' : ''}`}
                onMouseEnter={(event) =>
                  showTooltip(event, {
                    key: respondentKey,
                    eyebrow: 'Respondent',
                    title: `Respondent ${respondent.id}`,
                    insight: respondent.insight,
                    accentClassName: 'two-d-map__tooltip-eyebrow--respondent',
                  })
                }
                onMouseMove={moveTooltip}
                onClick={() => onRespondentSelect?.(respondent.id)}
              >
                <line
                  x1={centerX}
                  y1={centerY}
                  x2={x}
                  y2={y}
                  className="two-d-map__hit-line"
                />
                <line
                  x1={centerX}
                  y1={centerY}
                  x2={x}
                  y2={y}
                  markerEnd="url(#respondent-arrowhead)"
                  className="two-d-map__respondent-line"
                />
                <circle
                  cx={x}
                  cy={y}
                  r={isSelected || isHovered ? 4 : 2.2}
                  className="two-d-map__respondent-point"
                />
              </g>
            );
          })}

        {brands.map((brand, index) => {
          const x = projectX(brand.dim1);
          const y = projectY(brand.dim2);
          const placement = getLabelPlacement(brandLabelPositions[index]);
          const brandKey = `brand-${brand.name}`;
          const isSelected = selectedBrandName === brand.name;

          return (
            <g
              key={brandKey}
              className={`two-d-map__series-group two-d-map__series-group--brand ${isSelected ? 'two-d-map__series-group--brand-selected' : ''}`}
              onMouseEnter={(event) =>
                showTooltip(event, {
                  key: brandKey,
                  eyebrow: 'Brand',
                  title: brand.name,
                  insight: brand.insight,
                  accentClassName: 'two-d-map__tooltip-eyebrow--brand',
                })
              }
              onMouseMove={moveTooltip}
              onClick={() => onBrandSelect?.(brand.name)}
            >
              <circle cx={x} cy={y} r="18" className="two-d-map__brand-hit" />
              <circle
                cx={x}
                cy={y}
                r={isSelected ? 14 : 12.5}
                className="two-d-map__brand-dot"
              />
              <text
                x={x + placement.dx}
                y={y + placement.dy}
                textAnchor={placement.textAnchor}
                className="two-d-map__brand-label"
              >
                {brand.name}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredItem && (
        <div
          ref={tooltipRef}
          className="two-d-map__tooltip"
          style={{
            left: `${tooltipLeft}px`,
            top: `${tooltipTop}px`,
          }}
        >
          <div className={`two-d-map__tooltip-eyebrow ${hoveredItem.accentClassName || ''}`}>
            {hoveredItem.eyebrow}
          </div>
          <div className="two-d-map__tooltip-title">{hoveredItem.title}</div>
          {hoveredItem.body ? (
            <div className="two-d-map__tooltip-body">{hoveredItem.body}</div>
          ) : (
            <div
              className="two-d-map__tooltip-body"
              dangerouslySetInnerHTML={{ __html: hoveredItem.insight }}
            />
          )}
        </div>
      )}
    </div>
  );
}
