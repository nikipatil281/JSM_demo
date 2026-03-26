import { useState, useRef } from 'react';
import { UploadCloud, FileJson } from 'lucide-react';

export function UploadSection({ onGenerate, isLoading, title1, title2, btnTitle }) {
  const [percFile, setPercFile] = useState(null);
  const [prefFile, setPrefFile] = useState(null);
  const percInputRef = useRef(null);
  const prefInputRef = useRef(null);

  const handleDrop = (e, type) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && (file.type === 'text/csv' || file.name.endsWith('.csv'))) {
      if (type === 'perc') setPercFile(file);
      else setPrefFile(file);
    }
  };

  return (
    <div className="upload-shell">
      <div className="upload-grid">
        <div 
          className={`drop-zone ${percFile ? 'active' : ''}`}
          onClick={() => percInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => handleDrop(e, 'perc')}
        >
          {percFile ? <FileJson /> : <UploadCloud />}
          <p>{percFile ? 'File 1 Ready' : (title1 || 'Drop Perceptual CSV Here')}</p>
          {percFile && <span className="file-name">{percFile.name}</span>}
          <input 
            type="file" 
            accept=".csv" 
            hidden 
            ref={percInputRef}
            onChange={(e) => setPercFile(e.target.files[0])}
          />
        </div>

        <div 
          className={`drop-zone ${prefFile ? 'active' : ''}`}
          onClick={() => prefInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => handleDrop(e, 'pref')}
        >
          {prefFile ? <FileJson /> : <UploadCloud />}
          <p>{prefFile ? 'File 2 Ready' : (title2 || 'Drop Preference CSV Here')}</p>
          {prefFile && <span className="file-name">{prefFile.name}</span>}
          <input 
            type="file" 
            accept=".csv" 
            hidden 
            ref={prefInputRef}
            onChange={(e) => setPrefFile(e.target.files[0])}
          />
        </div>
      </div>

      <div className="upload-actions">
        <button 
          className="btn-primary" 
          disabled={!percFile || !prefFile || isLoading}
          onClick={() => onGenerate(percFile, prefFile)}
        >
          {isLoading ? 'Processing...' : (btnTitle || 'Generate Maps')}
        </button>
      </div>
    </div>
  );
}
