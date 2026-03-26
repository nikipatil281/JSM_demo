import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  Plus,
  RefreshCcw,
  SendHorizontal,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { MapViewer } from './MapViewer';


const API_BASE = 'http://localhost:8000';
const RATING_VALUES = Array.from({ length: 10 }, (_, index) => index + 1);
const BLANK_TEMPLATE_FILENAME = 'questionnaire-template.csv';
const BLANK_TEMPLATE_CONTENT = [
  'Attributes,Brand A,Brand B,Brand C',
  'Attribute 1,,,',
  'Attribute 2,,,',
  'Attribute 3,,,',
].join('\n');
const OVERALL_DESCRIPTORS = [
  'Extremely poor overall',
  'Very poor overall',
  'Poor overall',
  'Below average overall',
  'Slightly below average overall',
  'Slightly above average overall',
  'Good overall',
  'Very good overall',
  'Excellent overall',
  'Outstanding overall',
];
const ATTRIBUTE_DESCRIPTORS = [
  'Extremely low on',
  'Very low on',
  'Low on',
  'Below average on',
  'Slightly below average on',
  'Slightly above average on',
  'Good on',
  'Very good on',
  'Excellent on',
  'Outstanding on',
];


function sanitizeSessionId(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}


function buildOverallScaleLabels(brand) {
  return OVERALL_DESCRIPTORS.map((label) => `${label} ${brand}`);
}


function buildAttributeScaleLabels(attribute) {
  return ATTRIBUTE_DESCRIPTORS.map((label) => `${label} ${attribute}`);
}


function createEmptyRatings(session) {
  const nextAttributeRatings = {};
  const nextOverallRatings = {};

  for (const brand of session.brands) {
    nextOverallRatings[brand] = null;
    nextAttributeRatings[brand] = {};

    for (const attribute of session.attributes) {
      nextAttributeRatings[brand][attribute] = null;
    }
  }

  return { nextOverallRatings, nextAttributeRatings };
}


function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}


function ScaleLegend({ labels, value, onChange }) {
  return (
    <div className="scale-legend">
      {labels.map((label, index) => (
        <button
          key={`${label}-${index}`}
          type="button"
          className={`scale-pill scale-pill-button ${value === index + 1 ? 'selected' : ''}`}
          onClick={() => onChange(index + 1)}
        >
          <strong>{index + 1}</strong>
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}


function QuestionCard({ title, hint, labels, value, onChange }) {
  return (
    <article className="question-card">
      <div className="question-card-header">
        <div>
          <h4>{title}</h4>
          <p>{hint}</p>
        </div>
        <span className="question-chip">{value ? `Selected: ${value}` : 'Choose 1-10'}</span>
      </div>
      <ScaleLegend labels={labels} value={value} onChange={onChange} />
    </article>
  );
}


export function CustomStudio({ onBack, initialSessionId = '', initialMode = null }) {
  const resolvedInitialMode = initialSessionId ? 'student' : initialMode || 'professor';
  const [mode, setMode] = useState(resolvedInitialMode);
  const [professorView, setProfessorView] = useState('source');
  const [title, setTitle] = useState('Brand Evaluation Questionnaire');
  const [overallQuestion, setOverallQuestion] = useState(
    'How would you rate this company or brand overall?'
  );
  const [brands, setBrands] = useState(['']);
  const [attributes, setAttributes] = useState(['']);
  const [sourceMethod, setSourceMethod] = useState('');
  const [templateFile, setTemplateFile] = useState(null);
  const [templateError, setTemplateError] = useState('');
  const [templateStatus, setTemplateStatus] = useState('');
  const [isParsingTemplate, setIsParsingTemplate] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [publishStatus, setPublishStatus] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishedSession, setPublishedSession] = useState(null);
  const [sessionResults, setSessionResults] = useState(null);
  const [resultsError, setResultsError] = useState('');
  const [isRefreshingResults, setIsRefreshingResults] = useState(false);
  const [joinCode, setJoinCode] = useState(sanitizeSessionId(initialSessionId));
  const [lookupError, setLookupError] = useState('');
  const [isLoadingSession, setIsLoadingSession] = useState(false);
  const [activeSession, setActiveSession] = useState(null);
  const [respondentName, setRespondentName] = useState('');
  const [overallRatings, setOverallRatings] = useState({});
  const [attributeRatings, setAttributeRatings] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitStatus, setSubmitStatus] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const [studentBrandIndex, setStudentBrandIndex] = useState(0);
  const templateInputRef = useRef(null);

  useEffect(() => {
    if (!initialSessionId) {
      return;
    }

    loadSession(initialSessionId);
  }, [initialSessionId]);

  useEffect(() => {
    if (initialSessionId || !initialMode) {
      return;
    }

    setMode(initialMode);
  }, [initialMode, initialSessionId]);

  async function loadSession(sessionIdInput) {
    const sessionId = sanitizeSessionId(sessionIdInput);
    if (sessionId.length !== 4) {
      setLookupError('Enter a valid 4-character session ID.');
      return;
    }

    setIsLoadingSession(true);
    setLookupError('');
    setSubmitError('');
    setSubmitStatus('');

    try {
      const response = await fetch(`${API_BASE}/api/custom-sessions/${sessionId}`);
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.detail || 'Unable to load that questionnaire.');
      }

      const session = payload.session;
      const { nextOverallRatings, nextAttributeRatings } = createEmptyRatings(session);
      setJoinCode(session.session_id);
      setActiveSession(session);
      setOverallRatings(nextOverallRatings);
      setAttributeRatings(nextAttributeRatings);
      setStudentBrandIndex(0);
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}?session=${session.session_id}`
      );
    } catch (error) {
      setActiveSession(null);
      setLookupError(error.message);
    } finally {
      setIsLoadingSession(false);
    }
  }

  async function loadResults(sessionIdInput) {
    const sessionId = sanitizeSessionId(sessionIdInput);
    setIsRefreshingResults(true);
    setResultsError('');

    try {
      const response = await fetch(`${API_BASE}/api/custom-sessions/${sessionId}/results`);
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.detail || 'Unable to load live results.');
      }

      setSessionResults(payload);
      setPublishedSession(payload.session);
    } catch (error) {
      setResultsError(error.message);
    } finally {
      setIsRefreshingResults(false);
    }
  }

  async function handlePublish() {
    const cleanedBrands = brands.map((item) => item.trim()).filter(Boolean);
    const cleanedAttributes = attributes.map((item) => item.trim()).filter(Boolean);

    setIsPublishing(true);
    setPublishError('');
    setPublishStatus('');

    try {
      const response = await fetch(`${API_BASE}/api/custom-sessions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title,
          overall_question: overallQuestion,
          brands: cleanedBrands,
          attributes: cleanedAttributes,
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.detail || 'Unable to publish the questionnaire.');
      }

      setPublishedSession(payload.session);
      setSessionResults({
        session: payload.session,
        response_count: payload.session.response_count,
        map_data: null,
        exports: null,
      });
      setPublishStatus('Questionnaire published. Students can now join with the session ID.');
      setMode('professor');
      setProfessorView('session');
      await loadResults(payload.session.session_id);
    } catch (error) {
      setPublishError(error.message);
    } finally {
      setIsPublishing(false);
    }
  }

  async function handleSubmitResponse() {
    if (!activeSession) {
      return;
    }

    for (const brand of activeSession.brands) {
      if (!overallRatings[brand]) {
        setSubmitError(`Please rate ${brand} overall before submitting.`);
        return;
      }

      for (const attribute of activeSession.attributes) {
        if (!attributeRatings[brand]?.[attribute]) {
          setSubmitError(`Please rate ${brand} on ${attribute} before submitting.`);
          return;
        }
      }
    }

    setIsSubmitting(true);
    setSubmitError('');
    setSubmitStatus('');

    try {
      const response = await fetch(
        `${API_BASE}/api/custom-sessions/${activeSession.session_id}/responses`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            respondent_name: respondentName,
            overall_ratings: overallRatings,
            attribute_ratings: attributeRatings,
          }),
        }
      );

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.detail || 'Unable to submit your ratings.');
      }

      const { nextOverallRatings, nextAttributeRatings } = createEmptyRatings(activeSession);
      setOverallRatings(nextOverallRatings);
      setAttributeRatings(nextAttributeRatings);
      setRespondentName('');
      setSubmitStatus(
        `Thanks. Your response was submitted successfully. Total responses: ${payload.submission.response_count}.`
      );
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function copyShareLink() {
    if (!publishedSession) {
      return;
    }

    const shareLink = `${window.location.origin}${window.location.pathname}?session=${publishedSession.session_id}`;

    try {
      await navigator.clipboard.writeText(shareLink);
      setCopyStatus('Share link copied.');
      window.setTimeout(() => setCopyStatus(''), 2000);
    } catch {
      setCopyStatus('Copy failed. Please copy the link manually.');
    }
  }

  function updateListItem(setter, index, value) {
    setter((current) => current.map((item, itemIndex) => (itemIndex === index ? value : item)));
  }

  function addListItem(setter) {
    setter((current) => [...current, '']);
  }

  function removeListItem(setter, index) {
    setter((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }

  function updateOverallRating(brand, rating) {
    setOverallRatings((current) => ({ ...current, [brand]: rating }));
  }

  function updateAttributeRating(brand, attribute, rating) {
    setAttributeRatings((current) => ({
      ...current,
      [brand]: {
        ...current[brand],
        [attribute]: rating,
      },
    }));
  }

  const shareLink = publishedSession
    ? `${window.location.origin}${window.location.pathname}?session=${publishedSession.session_id}`
    : '';
  const cleanedBrands = brands.map((item) => item.trim()).filter(Boolean);
  const cleanedAttributes = attributes.map((item) => item.trim()).filter(Boolean);
  const hasImportedStructure = cleanedBrands.length >= 2 && cleanedAttributes.length >= 2;
  const canOpenBuilder = sourceMethod === 'manual' || (sourceMethod === 'upload' && hasImportedStructure);
  const promptCount = cleanedBrands.length * (cleanedAttributes.length + 1);
  const activeBrand = activeSession?.brands?.[studentBrandIndex] || null;
  const isRoleLocked = Boolean(initialSessionId || initialMode);
  const isProfessorMode = mode === 'professor';

  function applyImportedStructure(nextBrands, nextAttributes) {
    setBrands(nextBrands.length ? nextBrands : ['']);
    setAttributes(nextAttributes.length ? nextAttributes : ['']);
  }

  function handleTemplateFileSelect(file) {
    setTemplateFile(file || null);
    setTemplateError('');
    setTemplateStatus('');
  }

  function handleTemplateDrop(event) {
    event.preventDefault();
    handleTemplateFileSelect(event.dataTransfer.files?.[0] || null);
  }

  function handleManualStart() {
    setSourceMethod('manual');
    setTemplateError('');
    setTemplateStatus('');
  }

  async function handleTemplateImport() {
    if (!templateFile) {
      setTemplateError('Choose a CSV or Excel template before importing.');
      return;
    }

    setIsParsingTemplate(true);
    setTemplateError('');
    setTemplateStatus('');

    try {
      const formData = new FormData();
      formData.append('template_file', templateFile);

      const response = await fetch(`${API_BASE}/api/custom-sessions/template`, {
        method: 'POST',
        body: formData,
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.detail || 'Unable to import that template.');
      }

      applyImportedStructure(payload.brands || [], payload.attributes || []);
      setSourceMethod('upload');
      setTemplateStatus(
        `Imported ${payload.brands.length} brands and ${payload.attributes.length} attributes from ${templateFile.name}.`
      );
      setProfessorView('builder');
    } catch (error) {
      setTemplateError(error.message);
    } finally {
      setIsParsingTemplate(false);
    }
  }

  function isBrandComplete(brand) {
    if (!brand || !activeSession) {
      return false;
    }

    if (!overallRatings[brand]) {
      return false;
    }

    return activeSession.attributes.every((attribute) => Boolean(attributeRatings[brand]?.[attribute]));
  }

  function getBrandAnsweredCount(brand) {
    if (!brand || !activeSession) {
      return 0;
    }

    let answered = overallRatings[brand] ? 1 : 0;
    for (const attribute of activeSession.attributes) {
      if (attributeRatings[brand]?.[attribute]) {
        answered += 1;
      }
    }
    return answered;
  }

  return (
    <section className="custom-studio-page">
      <div className="landing-panel custom-studio-shell">
        <div className="custom-header">
          <div className="landing-copy custom-copy">
            <span className="eyebrow">New Attributes And Variables</span>
            <h2>
              {isProfessorMode
                ? 'Build a professor-led questionnaire and publish it to students'
                : 'Join a published questionnaire and submit your ratings'}
            </h2>
            <p>
              {isProfessorMode
                ? 'Professors can define the companies or brands, choose the attributes to be rated, publish a 4-character session ID, and then collect student responses directly into a ready-to-analyze JSM dataset.'
                : 'Responders can enter a published 4-character session ID, complete the questionnaire brand by brand, and send their ratings back into the live JSM workflow.'}
            </p>
          </div>

          <button className="btn-primary custom-back" onClick={onBack}>
            <ArrowLeft size={16} />
            Back to Example
          </button>
        </div>

        {!isRoleLocked && (
          <div className="studio-mode-toggle">
            <button
              className={`tab-btn ${mode === 'professor' ? 'active' : ''}`}
              onClick={() => setMode('professor')}
            >
              Professor Builder
            </button>
            <button
              className={`tab-btn ${mode === 'student' ? 'active' : ''}`}
              onClick={() => setMode('student')}
            >
              Student Questionnaire
            </button>
          </div>
        )}

        {mode === 'professor' ? (
          <>
            <div className="section-toggle-row">
              <button
                className={`tab-btn ${professorView === 'source' ? 'active' : ''}`}
                onClick={() => setProfessorView('source')}
              >
                Setup Source
              </button>
              {canOpenBuilder && (
                <>
                  <button
                    className={`tab-btn ${professorView === 'builder' ? 'active' : ''}`}
                    onClick={() => setProfessorView('builder')}
                  >
                    Build
                  </button>
                  <button
                    className={`tab-btn ${professorView === 'preview' ? 'active' : ''}`}
                    onClick={() => setProfessorView('preview')}
                  >
                    Preview
                  </button>
                </>
              )}
              {publishedSession && (
                <>
                  <button
                    className={`tab-btn ${professorView === 'session' ? 'active' : ''}`}
                    onClick={() => setProfessorView('session')}
                  >
                    Published Session
                  </button>
                  <button
                    className={`tab-btn ${professorView === 'results' ? 'active' : ''}`}
                    onClick={() => setProfessorView('results')}
                  >
                    Live Results
                  </button>
                </>
              )}
            </div>

            {publishedSession && (
              <article className="editor-card">
                <div className="summary-strip">
                  <div className="summary-stat">
                    <strong>{publishedSession.session_id}</strong>
                    <span>Session ID</span>
                  </div>
                  <div className="summary-stat">
                    <strong>{sessionResults?.response_count ?? publishedSession.response_count}</strong>
                    <span>Responses</span>
                  </div>
                  <div className="summary-stat">
                    <strong>{publishedSession.brands.length}</strong>
                    <span>Brands</span>
                  </div>
                  <div className="summary-stat">
                    <strong>{publishedSession.attributes.length}</strong>
                    <span>Attributes</span>
                  </div>
                </div>
              </article>
            )}

            {professorView === 'source' && (
              <article className="editor-card">
                <div className="section-heading">
                  <h3>Choose How To Set Up The Questionnaire</h3>
                  <p>
                    Start by either importing a blank perceptual-style template in the worked-example
                    format or entering the brands and attributes manually.
                  </p>
                </div>

                <div className="choice-grid source-option-grid">
                  <button
                    type="button"
                    className={`choice-card ${sourceMethod === 'upload' ? 'active' : ''}`}
                    onClick={() => {
                      setSourceMethod('upload');
                      setTemplateError('');
                      setTemplateStatus('');
                    }}
                  >
                    <span className="choice-kicker">Option 1</span>
                    <h3>Upload CSV / Excel</h3>
                    <p>
                      Use the same structure as the worked example: first column for attributes and
                      top-row headers for brands or companies.
                    </p>
                  </button>

                  <button
                    type="button"
                    className={`choice-card ${sourceMethod === 'manual' ? 'active' : ''}`}
                    onClick={handleManualStart}
                  >
                    <span className="choice-kicker">Option 2</span>
                    <h3>Enter Manually</h3>
                    <p>
                      Skip the file upload and define the questionnaire structure directly in the
                      builder.
                    </p>
                  </button>
                </div>

                {sourceMethod === 'upload' && (
                  <div className="source-upload-panel">
                    <p className="source-flow-note">
                      Keep the score cells empty if you only want to define the questionnaire
                      structure. We only read the brand headers and attribute names from the file.
                    </p>

                    <div className="source-template-actions">
                      <button
                        type="button"
                        className="tab-btn"
                        onClick={() =>
                          downloadTextFile(BLANK_TEMPLATE_FILENAME, BLANK_TEMPLATE_CONTENT)
                        }
                      >
                        <Download size={16} />
                        Download Blank Template
                      </button>

                      <a
                        className="tab-btn source-template-link"
                        href="/examples/officestore-perceptual.csv"
                        download
                      >
                        <Download size={16} />
                        Worked Example CSV
                      </a>
                    </div>

                    <div
                      className={`drop-zone source-drop-zone ${templateFile ? 'active' : ''}`}
                      onClick={() => templateInputRef.current?.click()}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={handleTemplateDrop}
                    >
                      <UploadCloud />
                      <p>{templateFile ? 'Template ready to import' : 'Drop template CSV or XLSX here'}</p>
                      <span className="file-name">
                        {templateFile ? templateFile.name : 'Accepted: .csv, .xlsx'}
                      </span>
                      <input
                        type="file"
                        accept=".csv,.xlsx"
                        hidden
                        ref={templateInputRef}
                        onChange={(event) => handleTemplateFileSelect(event.target.files?.[0] || null)}
                      />
                    </div>

                    <div className="builder-actions source-builder-actions">
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={handleTemplateImport}
                        disabled={!templateFile || isParsingTemplate}
                      >
                        {isParsingTemplate ? 'Importing...' : 'Import Template'}
                      </button>
                      <p>
                        After import, you can still review and edit the brands and attributes in the
                        Build step before publishing.
                      </p>
                    </div>
                  </div>
                )}

                {sourceMethod === 'manual' && (
                  <div className="empty-state-card">
                    <CheckCircle2 size={18} />
                    <p>
                      Manual entry is selected. Continue to Build to add your companies, brands, and
                      attributes directly.
                    </p>
                  </div>
                )}

                {templateError && <div className="error-msg">{templateError}</div>}
                {templateStatus && <div className="success-msg">{templateStatus}</div>}
              </article>
            )}

            {professorView === 'builder' && (
              <article className="editor-card">
                <div className="section-heading">
                  <h3>Questionnaire Setup</h3>
                  <p>
                    {sourceMethod === 'upload'
                      ? 'Review the imported structure, adjust anything you need, and then publish the questionnaire.'
                      : 'Define the prompt, the brands, and the attributes students should rate.'}
                  </p>
                </div>

                {sourceMethod === 'upload' && templateStatus && (
                  <div className="success-msg source-import-summary">{templateStatus}</div>
                )}

                <label className="field-block">
                  <span>Questionnaire title</span>
                  <input
                    type="text"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Brand Evaluation Questionnaire"
                  />
                </label>

                <label className="field-block">
                  <span>Overall brand question</span>
                  <textarea
                    value={overallQuestion}
                    onChange={(event) => setOverallQuestion(event.target.value)}
                    rows={3}
                  />
                </label>

                <div className="list-builder-grid">
                  <div className="list-builder-card">
                    <div className="list-builder-header">
                      <div>
                        <h4>Companies / Brands</h4>
                        <p>Add each company or brand students should evaluate.</p>
                      </div>
                      <button type="button" className="icon-btn" onClick={() => addListItem(setBrands)}>
                        <Plus size={16} />
                      </button>
                    </div>

                    <div className="list-builder-body">
                      {brands.map((brand, index) => (
                        <div key={`brand-${index}`} className="list-row">
                          <input
                            type="text"
                            value={brand}
                            placeholder={`Brand ${index + 1}`}
                            onChange={(event) => updateListItem(setBrands, index, event.target.value)}
                          />
                          <button
                            type="button"
                            className="icon-btn danger"
                            onClick={() => removeListItem(setBrands, index)}
                            disabled={brands.length === 1}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="list-builder-card">
                    <div className="list-builder-header">
                      <div>
                        <h4>Attributes</h4>
                        <p>These become the perceptual dimensions students rate for each brand.</p>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => addListItem(setAttributes)}
                      >
                        <Plus size={16} />
                      </button>
                    </div>

                    <div className="list-builder-body">
                      {attributes.map((attribute, index) => (
                        <div key={`attribute-${index}`} className="list-row">
                          <input
                            type="text"
                            value={attribute}
                            placeholder={`Attribute ${index + 1}`}
                            onChange={(event) =>
                              updateListItem(setAttributes, index, event.target.value)
                            }
                          />
                          <button
                            type="button"
                            className="icon-btn danger"
                            onClick={() => removeListItem(setAttributes, index)}
                            disabled={attributes.length === 1}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="builder-actions">
                  <button className="btn-primary" onClick={handlePublish} disabled={isPublishing}>
                    {isPublishing ? 'Publishing...' : 'Publish Questionnaire'}
                  </button>
                  <p>
                    Students will first rate each brand overall, then rate every attribute for
                    every brand on a 1 to 10 scale.
                  </p>
                </div>

                {publishError && <div className="error-msg">{publishError}</div>}
                {publishStatus && <div className="success-msg">{publishStatus}</div>}
              </article>
            )}

            {professorView === 'preview' && (
              <article className="editor-card">
                <div className="section-heading">
                  <h3>Questionnaire Preview</h3>
                  <p>This is the structure students will see after entering the session ID.</p>
                </div>

                <div className="preview-summary">
                  <div className="summary-stat">
                    <strong>{cleanedBrands.length}</strong>
                    <span>Brands</span>
                  </div>
                  <div className="summary-stat">
                    <strong>{cleanedAttributes.length}</strong>
                    <span>Attributes</span>
                  </div>
                  <div className="summary-stat">
                    <strong>{promptCount}</strong>
                    <span>Rating prompts</span>
                  </div>
                </div>

                <div className="preview-list">
                  {cleanedBrands.length ? cleanedBrands.map((brand) => (
                    <div key={brand} className="preview-brand-card">
                      <h4>{brand}</h4>
                      <p>{overallQuestion}</p>
                      <div className="preview-chip-row">
                        {cleanedAttributes.map((attribute) => (
                          <span key={`${brand}-${attribute}`} className="preview-chip">
                            {attribute}
                          </span>
                        ))}
                      </div>
                    </div>
                  )) : (
                    <div className="empty-state-card">
                      <SlidersHorizontal size={18} />
                      <p>Add at least one brand and one attribute to preview the questionnaire structure.</p>
                    </div>
                  )}
                </div>
              </article>
            )}

            {professorView === 'session' && (
              <article className="editor-card">
                <div className="section-heading">
                  <h3>Published Session</h3>
                  <p>Share the code or direct link with students after publishing.</p>
                </div>

                {publishedSession ? (
                  <div className="published-session-card">
                    <div className="published-session-overview">
                      <div className="published-session-copy">
                        <span className="question-chip">Live Session</span>
                        <div className="published-session-heading">
                          <h4>{publishedSession.title}</h4>
                          <p>Share the student link below or ask students to join with the session ID.</p>
                        </div>
                      </div>
                      <div className="session-id-badge">
                        <span>Session ID</span>
                        <strong>{publishedSession.session_id}</strong>
                      </div>
                    </div>

                    <div className="share-link-block">
                      <div className="share-link-header">
                        <div>
                          <label>Shareable student link</label>
                          <p className="micro-copy">
                            Send this link directly to students so the questionnaire opens instantly.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="tab-btn share-link-copy"
                          onClick={copyShareLink}
                        >
                          <Copy size={16} />
                          Copy Link
                        </button>
                      </div>
                      <div className="share-link-row">
                        <input type="text" value={shareLink} readOnly />
                      </div>
                      {copyStatus && <p className="micro-copy share-link-status">{copyStatus}</p>}
                    </div>

                    <div className="session-actions published-session-actions">
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => {
                          setProfessorView('results');
                          loadResults(publishedSession.session_id);
                        }}
                        disabled={isRefreshingResults}
                      >
                        <RefreshCcw size={16} />
                        {isRefreshingResults ? 'Refreshing...' : 'Open Live Results'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="empty-state-card">
                    <SlidersHorizontal size={18} />
                    <p>No session has been published yet. Build the questionnaire first, then publish it to generate the session code.</p>
                  </div>
                )}
              </article>
            )}

            {professorView === 'results' && (
              <article className="editor-card">
                <div className="section-heading">
                  <h3>Live Results</h3>
                  <p>Refresh responses, export the generated CSVs, and review the map output.</p>
                </div>

                {publishedSession ? (
                  <>
                    <div className="session-actions">
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => loadResults(publishedSession.session_id)}
                        disabled={isRefreshingResults}
                      >
                        <RefreshCcw size={16} />
                        {isRefreshingResults ? 'Refreshing...' : 'Refresh Results'}
                      </button>

                      {sessionResults?.exports && (
                        <>
                          <button
                            type="button"
                            className="tab-btn"
                            onClick={() =>
                              downloadTextFile(
                                `${publishedSession.session_id}-perceptual.csv`,
                                sessionResults.exports.perceptual_csv
                              )
                            }
                          >
                            <Download size={16} />
                            Perceptual CSV
                          </button>
                          <button
                            type="button"
                            className="tab-btn"
                            onClick={() =>
                              downloadTextFile(
                                `${publishedSession.session_id}-preference.csv`,
                                sessionResults.exports.preference_csv
                              )
                            }
                          >
                            <Download size={16} />
                            Preference CSV
                          </button>
                        </>
                      )}
                    </div>

                    {resultsError && <div className="error-msg">{resultsError}</div>}

                    {sessionResults?.map_data ? (
                      <div className="published-map-shell">
                        <div className="glass-panel visual-map">
                          <MapViewer data={sessionResults.map_data} defaultIs3D={false} />
                        </div>
                      </div>
                    ) : (
                      <div className="empty-state-card">
                        <CheckCircle2 size={18} />
                        <p>The questionnaire is published. Once at least one student submits, the perceptual map and Joint Space Map will appear here.</p>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="empty-state-card">
                    <SlidersHorizontal size={18} />
                    <p>No session is available yet. Publish a questionnaire first to unlock live results.</p>
                  </div>
                )}
              </article>
            )}
          </>
        ) : (
          <>
            <article className="editor-card">
              <div className="section-heading">
                <h3>Join With Session ID</h3>
                <p>
                  Enter the 4-character code provided by the professor to open the published
                  questionnaire.
                </p>
              </div>

              <div className="join-row">
                <input
                  type="text"
                  value={joinCode}
                  className="session-code-input"
                  placeholder="A1B2"
                  maxLength={4}
                  onChange={(event) => setJoinCode(sanitizeSessionId(event.target.value))}
                />
                <button
                  className="btn-primary"
                  onClick={() => loadSession(joinCode)}
                  disabled={isLoadingSession}
                >
                  {isLoadingSession ? 'Loading...' : 'Open Questionnaire'}
                </button>
              </div>

              {lookupError && <div className="error-msg">{lookupError}</div>}
            </article>

            {activeSession && activeBrand && (
              <article className="editor-card questionnaire-card">
                <div className="questionnaire-banner">
                  <div>
                    <span className="question-chip">Session {activeSession.session_id}</span>
                    <h3>{activeSession.title}</h3>
                    <p>Work through one brand at a time, then submit when all brand tabs are complete.</p>
                  </div>
                  <div className="summary-stat subtle">
                    <strong>{activeSession.response_count}</strong>
                    <span>Responses so far</span>
                  </div>
                </div>

                <label className="field-block">
                  <span>Your name or roll number (optional)</span>
                  <input
                    type="text"
                    value={respondentName}
                    onChange={(event) => setRespondentName(event.target.value)}
                    placeholder="Student 12"
                  />
                </label>

                <div className="student-brand-nav">
                  {activeSession.brands.map((brand, index) => (
                    <button
                      key={`student-brand-${brand}`}
                      type="button"
                      className={`brand-nav-pill ${index === studentBrandIndex ? 'active' : ''} ${isBrandComplete(brand) ? 'complete' : ''}`}
                      onClick={() => setStudentBrandIndex(index)}
                    >
                      <span>{index + 1}</span>
                      {brand}
                    </button>
                  ))}
                </div>

                <div className="questionnaire-progress">
                  <span>Brand {studentBrandIndex + 1} of {activeSession.brands.length}</span>
                  <span>{getBrandAnsweredCount(activeBrand)} of {activeSession.attributes.length + 1} answers completed for {activeBrand}</span>
                </div>

                <div className="brand-question-block">
                  <div className="brand-question-header">
                    <h3>{activeBrand}</h3>
                    <p>Overall rating first, then the brand’s attribute ratings.</p>
                  </div>

                  <QuestionCard
                    title={`Overall rating for ${activeBrand}`}
                    hint={`${activeSession.overall_question} 1 means the weakest overall evaluation and 10 means the strongest overall evaluation.`}
                    labels={buildOverallScaleLabels(activeBrand)}
                    value={overallRatings[activeBrand]}
                    onChange={(rating) => updateOverallRating(activeBrand, rating)}
                  />

                  {activeSession.attributes.map((attribute) => (
                    <QuestionCard
                      key={`${activeBrand}-${attribute}`}
                      title={`How would you rate ${activeBrand} on ${attribute}?`}
                      hint={`Use the 1 to 10 scale to judge ${activeBrand} specifically on ${attribute}.`}
                      labels={buildAttributeScaleLabels(attribute)}
                      value={attributeRatings[activeBrand]?.[attribute]}
                      onChange={(rating) => updateAttributeRating(activeBrand, attribute, rating)}
                    />
                  ))}
                </div>

                <div className="questionnaire-footer">
                  <button
                    type="button"
                    className="tab-btn"
                    onClick={() => setStudentBrandIndex((current) => Math.max(0, current - 1))}
                    disabled={studentBrandIndex === 0}
                  >
                    Previous Brand
                  </button>
                  <button
                    type="button"
                    className="tab-btn"
                    onClick={() =>
                      setStudentBrandIndex((current) =>
                        Math.min(activeSession.brands.length - 1, current + 1)
                      )
                    }
                    disabled={studentBrandIndex === activeSession.brands.length - 1}
                  >
                    Next Brand
                  </button>
                  <button
                    className="btn-primary"
                    onClick={handleSubmitResponse}
                    disabled={isSubmitting}
                  >
                    <SendHorizontal size={16} />
                    {isSubmitting ? 'Submitting...' : 'Submit Ratings'}
                  </button>
                </div>

                {submitError && <div className="error-msg">{submitError}</div>}
                {submitStatus && <div className="success-msg">{submitStatus}</div>}
              </article>
            )}
          </>
        )}
      </div>
    </section>
  );
}
