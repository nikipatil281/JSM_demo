import { Suspense, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { Billboard, Line, OrbitControls, Text } from '@react-three/drei';

function normalizePoint(point, scale) {
  return [point.dim1 / scale, point.dim2 / scale, point.dim3 / scale];
}

function coordinateKey(position, precision = 6) {
  return position.map((value) => value.toFixed(precision)).join(':');
}

function buildLabelPlacements(items, scale) {
  const counts = new Map();

  return items.map((item) => {
    const key = coordinateKey(normalizePoint(item, scale));
    const overlapIndex = counts.get(key) || 0;
    counts.set(key, overlapIndex + 1);
    return overlapIndex % 2 === 0 ? 'top' : 'bottom';
  });
}

function formatCoefficient(value) {
  return `${value >= 0 ? '+' : '-'}${Math.abs(value).toFixed(3)}`;
}

function FormulaCard({ component }) {
  if (!component) {
    return <p style={{ margin: 0 }}>PCA coefficients are not available for this map payload yet.</p>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
      <p style={{ margin: 0, color: '#dbe4f0', lineHeight: 1.5 }}>
        {component.name} is the centered linear combination of the original attributes:
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
        {component.terms.map((term) => (
          <div
            key={`${component.name}-${term.attribute}`}
            style={{
              display: 'grid',
              gridTemplateColumns: '64px 18px minmax(0, 1fr)',
              gap: '0.4rem',
              alignItems: 'baseline',
              fontSize: '0.88rem',
            }}
          >
            <span style={{ color: '#f8fafc', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              {formatCoefficient(term.coefficient)}
            </span>
            <span style={{ color: '#94a3b8' }}>x</span>
            <span style={{ color: '#c4b5fd' }}>{term.attribute}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SceneLabel({ position, color, children, fontSize = 0.2, onSelect }) {
  return (
    <Billboard position={position}>
      <Text
        color={color}
        fontSize={fontSize}
        anchorX="center"
        anchorY="middle"
        outlineColor="#020617"
        outlineWidth={0.03}
        onClick={(event) => {
          event.stopPropagation();
          onSelect?.();
        }}
      >
        {children}
      </Text>
    </Billboard>
  );
}

function PCAAxisLabels({ onAxisSelect }) {
  return (
    <group>
      <SceneLabel position={[6.2, 0, 0]} color="#dbeafe" fontSize={0.24} onSelect={() => onAxisSelect?.(0)}>
        PC1
      </SceneLabel>
      <SceneLabel position={[0, 6.2, 0]} color="#dbeafe" fontSize={0.24} onSelect={() => onAxisSelect?.(1)}>
        PC2
      </SceneLabel>
      <SceneLabel position={[0, 0, 6.2]} color="#dbeafe" fontSize={0.24} onSelect={() => onAxisSelect?.(2)}>
        PC3
      </SceneLabel>
    </group>
  );
}

function ArrowVector({
  point,
  scale,
  color,
  label,
  thickness = 2.5,
  showLabel = true,
  onSelect,
  labelPlacement = 'top',
}) {
  const end = new THREE.Vector3(...normalizePoint(point, scale));
  const direction = end.clone().normalize();
  const length = end.length();
  const headLength = Math.min(0.34, Math.max(0.18, length * 0.14));
  const shaftEnd = end.clone().addScaledVector(direction, -headLength * 0.55);
  const headPosition = end.clone().addScaledVector(direction, -headLength * 0.5);
  const labelPosition = end.clone().addScaledVector(direction, 0.45);
  labelPosition.y += labelPlacement === 'top' ? 0.18 : -0.18;

  const quaternion = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction
  );

  return (
    <group>
      <Line
        points={[[0, 0, 0], shaftEnd.toArray()]}
        color={color}
        lineWidth={thickness}
        onClick={(event) => {
          event.stopPropagation();
          onSelect?.();
        }}
      />
      <mesh
        position={headPosition.toArray()}
        quaternion={quaternion}
        onClick={(event) => {
          event.stopPropagation();
          onSelect?.();
        }}
      >
        <coneGeometry args={[0.085, headLength, 18]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.28} />
      </mesh>
      {showLabel && (
        <SceneLabel position={labelPosition.toArray()} color={color} fontSize={0.18} onSelect={onSelect}>
          {label}
        </SceneLabel>
      )}
    </group>
  );
}

function BrandPoint({ brand, scale, onSelect, labelPlacement = 'top' }) {
  const position = new THREE.Vector3(...normalizePoint(brand, scale));
  const labelPosition = position.clone();
  labelPosition.y += labelPlacement === 'top' ? 0.42 : -0.42;

  return (
    <group>
      <mesh
        position={position.toArray()}
        onClick={(event) => {
          event.stopPropagation();
          onSelect?.();
        }}
      >
        <sphereGeometry args={[0.24, 28, 28]} />
        <meshStandardMaterial color="#ff79c6" emissive="#ff79c6" emissiveIntensity={0.5} />
      </mesh>
      <mesh position={position.toArray()}>
        <sphereGeometry args={[0.34, 24, 24]} />
        <meshBasicMaterial color="#ff79c6" transparent opacity={0.12} />
      </mesh>
      <SceneLabel position={labelPosition.toArray()} color="#ffd8ef" fontSize={0.17} onSelect={onSelect}>
        {brand.name}
      </SceneLabel>
    </group>
  );
}

function ChartPlanes() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[14, 14]} />
        <meshBasicMaterial color="#10233c" transparent opacity={0.32} side={THREE.FrontSide} />
      </mesh>
      <gridHelper
        args={[14, 12, '#274060', '#13243a']}
        position={[0, 0, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material-transparent
        material-opacity={0.42}
      />
      <gridHelper
        args={[14, 12, '#274060', '#13243a']}
        position={[0, 0, 0]}
        rotation={[0, 0, Math.PI / 2]}
        material-transparent
        material-opacity={0.42}
      />
    </group>
  );
}

export function ThreeFiberMap({
  brands,
  attributes,
  respondents,
  activeTab,
  pcaComponents,
  onBrandSelect,
  onRespondentSelect,
}) {
  const [selectedItem, setSelectedItem] = useState(null);
  const values = [
    ...brands.flatMap((item) => [item.dim1, item.dim2, item.dim3]),
    ...attributes.flatMap((item) => [item.dim1, item.dim2, item.dim3]),
    ...respondents.flatMap((item) => [item.dim1, item.dim2, item.dim3]),
  ];

  const maxAbs = Math.max(1, ...values.map((value) => Math.abs(value)));
  const scale = maxAbs / 4.75;
  const brandLabelPlacements = buildLabelPlacements(brands, scale);
  const attributeLabelPlacements = buildLabelPlacements(attributes, scale);
  const respondentLabelPlacements = buildLabelPlacements(respondents, scale);

  return (
    <div style={{ position: 'relative', width: '100%', height: '920px', minHeight: '920px' }}>
      <div
        style={{
          position: 'absolute',
          top: 18,
          left: 18,
          zIndex: 2,
          display: 'flex',
          gap: '1rem',
          flexWrap: 'wrap',
          padding: '0.75rem 1rem',
          borderRadius: '14px',
          background: 'rgba(6, 10, 18, 0.7)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          backdropFilter: 'blur(8px)',
        }}
      >
        <span style={{ color: '#ffd8ef', fontSize: '0.84rem', fontWeight: 700 }}>Pink: Brands</span>
        <span style={{ color: '#8be9fd', fontSize: '0.84rem', fontWeight: 700 }}>Blue: Attributes</span>
        {activeTab === 'jsm' && (
          <span style={{ color: '#f1fa8c', fontSize: '0.84rem', fontWeight: 700 }}>Yellow: Respondents</span>
        )}
      </div>

      <div
        style={{
          position: 'absolute',
          right: 18,
          bottom: 18,
          zIndex: 2,
          padding: '0.65rem 0.9rem',
          borderRadius: '12px',
          background: 'rgba(6, 10, 18, 0.72)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          color: '#cbd5e1',
          fontSize: '0.88rem',
          backdropFilter: 'blur(8px)',
        }}
      >
        Click arrowheads, labels, or brand points to see more information.
        <br />
        Click PC1, PC2, or PC3 to view each PCA formula.
      </div>

      {selectedItem && (
        <div
          style={{
            position: 'absolute',
            top: 18,
            right: 18,
            zIndex: 3,
            width: 'min(360px, calc(100% - 36px))',
            padding: '1rem 1.1rem',
            borderRadius: '16px',
            background: 'rgba(6, 10, 18, 0.82)',
            border: `1px solid ${selectedItem.borderColor}`,
            boxShadow: '0 18px 40px rgba(0, 0, 0, 0.35)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.65rem' }}>
            <div>
              <div style={{ color: selectedItem.borderColor, fontSize: '0.78rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                {selectedItem.kind}
              </div>
              <div style={{ color: '#f8fafc', fontSize: '1.1rem', fontWeight: 700 }}>
                {selectedItem.title}
              </div>
            </div>
            <button
              onClick={() => setSelectedItem(null)}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#94a3b8',
                fontSize: '1.1rem',
                cursor: 'pointer',
                lineHeight: 1,
              }}
            >
              x
            </button>
          </div>

          <div
            style={{ color: '#dbe4f0', fontSize: '0.92rem', lineHeight: 1.6 }}
          >
            {selectedItem.body ? (
              selectedItem.body
            ) : (
              <div dangerouslySetInnerHTML={{ __html: selectedItem.insight }} />
            )}
          </div>
        </div>
      )}

      <Canvas
        style={{ width: '100%', height: '920px', display: 'block' }}
        camera={{ position: [7.5, 6.5, 7.5], fov: 44 }}
        onPointerMissed={() => setSelectedItem(null)}
      >
        <Suspense fallback={null}>
          <color attach="background" args={['#08111f']} />
          <fog attach="fog" args={['#08111f', 9, 22]} />
          <ambientLight intensity={0.95} />
          <directionalLight position={[8, 10, 6]} intensity={1.4} />
          <pointLight position={[-5, -2, 5]} intensity={0.7} color="#60a5fa" />

          <ChartPlanes />
          <gridHelper
            args={[14, 12, '#274060', '#13243a']}
            material-transparent
            material-opacity={0.42}
          />
          <axesHelper args={[5.5]} />
          <PCAAxisLabels
            onAxisSelect={(componentIndex) =>
              setSelectedItem({
                kind: 'PCA Formula',
                title: `PC${componentIndex + 1}`,
                body: <FormulaCard component={pcaComponents?.[componentIndex]} />,
                borderColor: '#c4b5fd',
              })
            }
          />

        {brands.map((brand, index) => (
          <BrandPoint
            key={brand.name}
            brand={brand}
            scale={scale}
            labelPlacement={brandLabelPlacements[index]}
            onSelect={() => {
              onBrandSelect?.(brand.name);
              setSelectedItem({
                kind: 'Brand',
                title: brand.name,
                insight: brand.insight,
                borderColor: '#ffd8ef',
              });
            }}
          />
          ))}

        {attributes.map((attribute, index) => (
          <ArrowVector
            key={attribute.name}
            point={attribute}
            scale={scale}
            color="#8be9fd"
            label={attribute.name}
            thickness={3}
            labelPlacement={attributeLabelPlacements[index]}
            onSelect={() =>
              setSelectedItem({
                kind: 'Attribute',
                  title: attribute.name,
                  insight: attribute.insight,
                  borderColor: '#8be9fd',
                })
              }
            />
          ))}

          {activeTab === 'jsm' &&
          respondents.map((respondent, index) => (
            <ArrowVector
              key={respondent.id}
              point={respondent}
              scale={scale}
              color="#f1fa8c"
              label={`R${respondent.id}`}
              thickness={1.8}
              showLabel={false}
              labelPlacement={respondentLabelPlacements[index]}
              onSelect={() => {
                onRespondentSelect?.(respondent.id);
                setSelectedItem({
                  kind: 'Respondent',
                  title: `Respondent ${respondent.id}`,
                  insight: respondent.insight,
                  borderColor: '#f1fa8c',
                });
              }}
            />
          ))}

          <OrbitControls
            enablePan
            enableZoom
            target={[0, 0, 0]}
            minDistance={4}
            maxDistance={18}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
