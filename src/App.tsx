import React, { useCallback, useMemo, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  Box,
  Layers,
  Maximize2,
  Sun,
  Moon,
  Sparkles,
  Grid,
  Eye,
  Columns3,
  Search,
  Shuffle,
  Home,
  Play,
  Calculator,
  Download,
  FileText,
  BoxSelect,
  Smartphone,
  Tv,
  Zap,
  X,
  Volume2,
  VolumeX,
  Palette,
} from 'lucide-react';
import { PANEL_PROFILES, PanelProfileId } from './pvcProfiles';
import {
  ALL_FINISHES,
  CATALOGUE_FILMS,
  FinishPreset,
  PROCEDURAL_FINISHES,
} from './textureGenerator';
import {
  AnimationMode,
  CameraPreset,
  ExportBgMode,
  LightMode,
  MixPattern,
  PanelViewer3D,
  PvcBaseColor,
  ThemeMode,
  ViewMode,
} from './components/PanelViewer3D';

const ITEMS_PER_PAGE = 15;

const STUDIO_BG_PRESETS: { id: string; label: string; color: string | null }[] = [
  { id: 'auto', label: 'Auto (Theme)', color: null },
  { id: 'white', label: 'Studio White', color: '#ffffff' },
  { id: 'warm-cream', label: 'Warm Cream', color: '#f5f0e8' },
  { id: 'concrete', label: 'Soft Concrete', color: '#cbd5e1' },
  { id: 'slate', label: 'Studio Slate', color: '#334155' },
  { id: 'charcoal', label: 'Charcoal', color: '#18181b' },
  { id: 'obsidian', label: 'Obsidian', color: '#0b0f17' },
  { id: 'navy', label: 'Midnight Navy', color: '#0f172a' },
  { id: 'forest', label: 'Deep Sage', color: '#14261c' },
  { id: 'espresso', label: 'Warm Espresso', color: '#291d1a' },
];

function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes('youtu.be')) {
      const id = url.pathname.replace(/^\//, '').split('/')[0];
      return id || null;
    }
    const v = url.searchParams.get('v');
    if (v) return v;
    const parts = url.pathname.split('/').filter(Boolean);
    const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts');
    if (embedIdx !== -1 && parts[embedIdx + 1]) return parts[embedIdx + 1];
  } catch {
    const match = trimmed.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([a-zA-Z0-9_-]{11})/);
    if (match) return match[1];
  }
  return null;
}

export function App() {
  const [profileId, setProfileId] = useState<PanelProfileId>('fluted');
  const [slotFinishes, setSlotFinishes] = useState<[string, string, string]>([
    CATALOGUE_FILMS[0]?.id ?? 'walnut',
    CATALOGUE_FILMS[12]?.id ?? 'marble',
    CATALOGUE_FILMS[25]?.id ?? 'gold',
  ]);
  const [activeSlot, setActiveSlot] = useState<0 | 1 | 2>(0);
  const [mixPattern, setMixPattern] = useState<MixPattern>('single');

  const [pvcBaseColor, setPvcBaseColor] = useState<PvcBaseColor>('white');
  const [lengthMm, setLengthMm] = useState<number>(220);
  const [viewMode, setViewMode] = useState<ViewMode>('single');
  const [lightMode, setLightMode] = useState<LightMode>('showroom');
  const [themeMode, setThemeMode] = useState<ThemeMode>('white');
  const [sceneBgColor, setSceneBgColor] = useState<string | null>(null);
  const [showGround, setShowGround] = useState<boolean>(true);
  const [animationMode, setAnimationMode] = useState<AnimationMode>('none');
  const [ledEnabled, setLedEnabled] = useState<boolean>(false);
  const [showTvProps, setShowTvProps] = useState<boolean>(true);
  const [wireframe, setWireframe] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');
  const [cameraTrigger, setCameraTrigger] = useState<number>(0);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(0);

  // Estimator & Quote state
  const [shopName, setShopName] = useState<string>('PVC & WPC Decor Studio');
  const [wallWidthFt, setWallWidthFt] = useState<number>(10);
  const [wallHeightFt, setWallHeightFt] = useState<number>(9.5);
  const [ratePerPanel, setRatePerPanel] = useState<number>(650);

  const [exportBgMode, setExportBgMode] = useState<ExportBgMode>('transparent');
  const [customExportColor, setCustomExportColor] = useState<string>('#f1f5f9');

  const [arGlbUrl, setArGlbUrl] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<string | null>(null);

  const [tvVideoId, setTvVideoId] = useState<string>('SjGiu3HRCkI');
  const [tvMuted, setTvMuted] = useState<boolean>(true);
  const [tvModalOpen, setTvModalOpen] = useState<boolean>(false);
  const [tvUrlInput, setTvUrlInput] = useState<string>(
    'https://youtu.be/SjGiu3HRCkI?si=cqfYHwCTPiuOXMKT'
  );
  const [tvUrlError, setTvUrlError] = useState<string>('');

  const captureRef = useRef<((bgColor: string | null) => string | null) | null>(
    null
  );
  const glbExportRef = useRef<(() => Promise<Blob | null>) | null>(null);
  const batchRenderRef = useRef<
    | ((
        films: FinishPreset[],
        onProgress?: (done: number, total: number) => void
      ) => Promise<{ name: string; dataUrl: string }[]>)
    | null
  >(null);

  const registerCapture = useCallback(
    (fn: (bgColor: string | null) => string | null) => {
      captureRef.current = fn;
    },
    []
  );

  const registerGlbExport = useCallback(
    (fn: () => Promise<Blob | null>) => {
      glbExportRef.current = fn;
    },
    []
  );

  const registerBatchRender = useCallback(
    (
      fn: (
        films: FinishPreset[],
        onProgress?: (done: number, total: number) => void
      ) => Promise<{ name: string; dataUrl: string }[]>
    ) => {
      batchRenderRef.current = fn;
    },
    []
  );

  const activeProfile = PANEL_PROFILES[profileId];

  const resolvedFinishes = useMemo<[FinishPreset, FinishPreset, FinishPreset]>(
    () => [
      ALL_FINISHES.find((f) => f.id === slotFinishes[0]) ?? ALL_FINISHES[0],
      ALL_FINISHES.find((f) => f.id === slotFinishes[1]) ?? ALL_FINISHES[0],
      ALL_FINISHES.find((f) => f.id === slotFinishes[2]) ?? ALL_FINISHES[0],
    ],
    [slotFinishes]
  );

  // Estimator calculations
  const wallSqFt = Math.max(1, wallWidthFt * wallHeightFt);
  const panelWidthFt = activeProfile.widthMm / 304.8;
  const panelsHorizontal = Math.ceil(wallWidthFt / panelWidthFt);
  const panelsWithWaste = Math.ceil(panelsHorizontal * 1.1);
  const estimatedCost = panelsWithWaste * ratePerPanel;

  const handleDownload3DRender = () => {
    const bg =
      exportBgMode === 'transparent'
        ? null
        : exportBgMode === 'white'
          ? '#ffffff'
          : exportBgMode === 'dark'
            ? '#0b0f17'
            : customExportColor;
    const dataUrl = captureRef.current?.(bg);
    if (!dataUrl) return;
    const link = document.createElement('a');
    const safeName = `${profileId}-${resolvedFinishes[0].name}-${exportBgMode}`
      .replace(/[^a-z0-9-_]+/gi, '_')
      .toLowerCase();
    link.download = `pvc-3d-${safeName}.png`;
    link.href = dataUrl;
    link.click();
  };

  const handleDownloadGlb = async () => {
    const blob = await glbExportRef.current?.();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `pvc-3d-${profileId}.glb`;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const handleApplyTvUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractYouTubeId(tvUrlInput);
    if (!id) {
      setTvUrlError('Valid YouTube URL ya 11-character Video ID daalein.');
      return;
    }
    setTvVideoId(id);
    setTvMuted(false);
    setTvUrlError('');
    setTvModalOpen(false);
  };

  const handleOpenArPreview = async () => {
    const blob = await glbExportRef.current?.();
    if (!blob) return;
    if (arGlbUrl) URL.revokeObjectURL(arGlbUrl);
    setArGlbUrl(URL.createObjectURL(blob));
  };

  const handleDownloadQuotePdf = () => {
    const previewImg = captureRef.current?.('#ffffff');
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 28, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text(shopName || 'PVC & WPC Decor Studio', 14, 14);
    doc.setFontSize(10);
    doc.setTextColor(203, 213, 225);
    doc.text('3D Wall Design & Material Estimation Quote', 14, 21);

    if (previewImg) {
      doc.addImage(previewImg, 'PNG', 14, 34, 182, 102);
    }

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(13);
    doc.text('Selected Design Specifications', 14, 148);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, 151, 196, 151);

    doc.setFontSize(10.5);
    const rows: [string, string][] = [
      ['Mould Profile', `${activeProfile.name} (${activeProfile.widthMm} x ${activeProfile.thicknessMm} mm)`],
      ['Core Material', `${activeProfile.coreType} (${pvcBaseColor.toUpperCase()} PVC)`],
      ['Locking System', activeProfile.lockingSystem],
      ['Film A (Primary)', resolvedFinishes[0].name],
      ...(mixPattern !== 'single' ? [['Film B (Secondary)', resolvedFinishes[1].name] as [string, string]] : []),
      ...(mixPattern === 'center3' ? [['Film C (Center Accent)', resolvedFinishes[2].name] as [string, string]] : []),
      ['LED Strip Profiles', ledEnabled ? 'Included (Warm 3000K)' : 'Not Included'],
      ['Wall Dimensions', `${wallWidthFt} ft x ${wallHeightFt} ft (${wallSqFt.toFixed(1)} sq.ft)`],
      ['Panels Required', `${panelsHorizontal} pcs (+10% wastage: ${panelsWithWaste} pcs)`],
      ['Rate per Panel', `Rs. ${ratePerPanel.toLocaleString('en-IN')}`],
      ['Estimated Material Total', `Rs. ${estimatedCost.toLocaleString('en-IN')}`],
    ];

    let y = 160;
    rows.forEach(([label, value]) => {
      doc.setFont('helvetica', 'bold');
      doc.text(label, 14, y);
      doc.setFont('helvetica', 'normal');
      doc.text(value, 80, y);
      y += 9;
    });

    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('Generated by PVC & WPC 3D Studio • Ready for WhatsApp Sharing', 14, 284);

    doc.save(`pvc-quote-${profileId}.pdf`);
  };

  const buildCataloguePdf = (
    renders: { name: string; dataUrl: string }[],
    mouldName: string,
    mouldSpecs: string
  ) => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    // Luxury Cover Page
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 297, 'F');
    doc.setFillColor(217, 119, 6);
    doc.rect(18, 42, 36, 3, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(30);
    doc.text(shopName || 'PVC & WPC Decor Studio', 18, 60);

    doc.setFontSize(18);
    doc.setTextColor(251, 191, 36);
    doc.text(`${mouldName} — 3D Design Catalogue`, 18, 74);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11.5);
    doc.setTextColor(203, 213, 225);
    doc.text(
      `${renders.length} Exclusive 3D Panel Designs  •  ${mouldSpecs}`,
      18,
      86
    );

    if (renders[0]) {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(35, 104, 140, 152, 4, 4, 'F');
      doc.addImage(renders[0].dataUrl, 'JPEG', 40, 109, 130, 136);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(`Featured: ${renders[0].name}`, 105, 251, { align: 'center' });
    }

    doc.setTextColor(148, 163, 184);
    doc.setFontSize(9.5);
    doc.text('Premium 3D Architectural Wall & Ceiling Collection', 105, 280, {
      align: 'center',
    });

    // 4-per-page crisp architectural grid
    const perPage = 4;
    const totalPagesCount = Math.ceil(renders.length / perPage);

    for (let p = 0; p < totalPagesCount; p++) {
      doc.addPage();
      doc.setFillColor(248, 250, 252);
      doc.rect(0, 0, 210, 297, 'F');

      // Header bar
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 210, 18, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(`${mouldName} (${mouldSpecs})`, 14, 11.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(251, 191, 36);
      doc.text(`Page ${p + 1} of ${totalPagesCount}`, 196, 11.5, {
        align: 'right',
      });

      const slice = renders.slice(p * perPage, (p + 1) * perPage);
      slice.forEach((item, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const cardX = 14 + col * 94;
        const cardY = 26 + row * 128;
        const cardW = 88;
        const cardH = 120;

        // White card with subtle border
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(cardX, cardY, cardW, cardH, 3, 3, 'FD');

        // Angled 3D panel image
        doc.addImage(item.dataUrl, 'JPEG', cardX + 4, cardY + 4, cardW - 8, 96);

        // Footer badge inside card
        doc.setFillColor(248, 250, 252);
        doc.rect(cardX + 1, cardY + 102, cardW - 2, 16, 'F');
        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.text(item.name, cardX + 6, cardY + 111);
        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.text(mouldName, cardX + cardW - 6, cardY + 111, {
          align: 'right',
        });
      });
    }

    return doc;
  };

  const handleGenerate100Catalogue = async () => {
    if (!batchRenderRef.current || batchProgress) return;
    const films = CATALOGUE_FILMS.slice(0, 100);
    setBatchProgress(`Rendering 0 / ${films.length}...`);
    const renders = await batchRenderRef.current(films, (done, total) => {
      setBatchProgress(`Rendering ${done} / ${total}...`);
    });
    setBatchProgress('Building PDF...');
    const doc = buildCataloguePdf(
      renders,
      activeProfile.name,
      `${activeProfile.widthMm} × ${activeProfile.thicknessMm} mm`
    );
    doc.save(`${profileId}-100-designs-catalogue.pdf`);
    setBatchProgress(null);
  };

  // Expose helper for automated batch export script
  React.useEffect(() => {
    (window as unknown as Record<string, unknown>).__runBatch100 = async () => {
      if (!batchRenderRef.current) return null;
      const films = CATALOGUE_FILMS.slice(0, 100);
      const renders = await batchRenderRef.current(films);
      const doc = buildCataloguePdf(
        renders,
        activeProfile.name,
        `${activeProfile.widthMm} × ${activeProfile.thicknessMm} mm`
      );
      const pdfBase64 = doc.output('datauristring');
      return { renders, pdfBase64 };
    };
  }, [activeProfile]);

  const assignFinishToActiveSlot = (id: string) => {
    setSlotFinishes((prev) => {
      const next: [string, string, string] = [...prev] as [string, string, string];
      next[activeSlot] = id;
      return next;
    });
  };

  const filteredFilms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return CATALOGUE_FILMS;
    return CATALOGUE_FILMS.filter((f) => f.name.toLowerCase().includes(q));
  }, [searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredFilms.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleFilms = filteredFilms.slice(
    safePage * ITEMS_PER_PAGE,
    (safePage + 1) * ITEMS_PER_PAGE
  );

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setPage(0);
  };

  const pickRandomFilm = () => {
    if (filteredFilms.length === 0) return;
    const idx = Math.floor(Math.random() * filteredFilms.length);
    assignFinishToActiveSlot(filteredFilms[idx].id);
    setPage(Math.floor(idx / ITEMS_PER_PAGE));
  };

  const selectCamera = (preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraTrigger((n) => n + 1);
  };

  const handleViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    if (mode === 'room' && mixPattern === 'single') {
      setMixPattern('center3');
    }
  };

  return (
    <div
      className="studio-layout"
      data-theme={themeMode === 'dark' ? 'dark' : 'light'}
    >
      <aside className="sidebar">
        <div className="brand-header">
          <div className="brand-left">
            <div className="brand-icon">
              <Columns3 size={19} />
            </div>
            <div>
              <div className="brand-title">PVC & WPC 3D Studio</div>
              <div className="brand-sub">
                8 Moulds • {CATALOGUE_FILMS.length} Film Designs
              </div>
            </div>
          </div>

          <button
            className="theme-toggle-btn"
            onClick={() =>
              setThemeMode((m) => (m === 'white' ? 'dark' : 'white'))
            }
            title="Switch White / Dark Mode"
          >
            {themeMode === 'white' ? <Moon size={13} /> : <Sun size={13} />}
            {themeMode === 'white' ? 'Dark' : 'White'}
          </button>
        </div>

        {/* 8 Mould Profiles */}
        <div className="section">
          <div className="section-label">
            <span>Panel Mould Profile</span>
            <span>8 Moulds</span>
          </div>
          <div className="profile-grid">
            {(Object.keys(PANEL_PROFILES) as PanelProfileId[]).map((id) => {
              const p = PANEL_PROFILES[id];
              return (
                <button
                  key={id}
                  className={`profile-card ${profileId === id ? 'active' : ''}`}
                  onClick={() => setProfileId(id)}
                >
                  <div className="profile-name">{p.name}</div>
                  <div className="profile-dim">
                    {p.widthMm} × {p.thicknessMm} mm
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* View Mode + Room Wall */}
        <div className="section">
          <div className="section-label">
            <span>Scene & Wall Mode</span>
          </div>
          <div className="pill-row-2">
            <button
              className={`pill-btn ${viewMode === 'single' ? 'active' : ''}`}
              onClick={() => handleViewMode('single')}
            >
              <Box size={13} /> Single Sample
            </button>
            <button
              className={`pill-btn ${viewMode === 'room' ? 'active' : ''}`}
              onClick={() => handleViewMode('room')}
            >
              <Home size={13} /> Room Wall
            </button>
            <button
              className={`pill-btn ${viewMode === 'wall' ? 'active' : ''}`}
              onClick={() => handleViewMode('wall')}
            >
              <Layers size={13} /> 5-Panel Row
            </button>
            <button
              className={`pill-btn ${viewMode === 'exploded' ? 'active' : ''}`}
              onClick={() => handleViewMode('exploded')}
            >
              <Maximize2 size={13} /> Exploded Joint
            </button>
          </div>

          <div className="pill-row-2" style={{ marginTop: 7 }}>
            <button
              className={`pill-btn ${ledEnabled ? 'active' : ''}`}
              onClick={() => {
                setLedEnabled((v) => !v);
                if (viewMode === 'single') setViewMode('room');
              }}
            >
              <Zap size={12} /> LED Strips {ledEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              className={`pill-btn ${showTvProps ? 'active' : ''}`}
              onClick={() => {
                setShowTvProps((v) => !v);
                if (viewMode !== 'room') setViewMode('room');
              }}
            >
              <Tv size={12} /> TV Unit {showTvProps ? 'ON' : 'OFF'}
            </button>
          </div>
          {viewMode === 'room' && showTvProps && (
            <div className="pill-row-2" style={{ marginTop: 7 }}>
              <button
                className={`pill-btn ${!tvMuted ? 'active' : ''}`}
                onClick={() => setTvMuted((m) => !m)}
              >
                {tvMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                {tvMuted ? 'Unmute TV' : 'TV Sound ON'}
              </button>
              <button
                className="pill-btn"
                onClick={() => {
                  setTvUrlError('');
                  setTvModalOpen(true);
                }}
              >
                <Tv size={12} /> Change TV Video
              </button>
            </div>
          )}
        </div>

        {/* 2-3 Color / Film Mix Designer */}
        <div className="section">
          <div className="section-label">
            <span>2–3 Color Wall Mix</span>
            <span>Customer Designer</span>
          </div>
          <div className="pill-row">
            <button
              className={`pill-btn ${mixPattern === 'single' ? 'active' : ''}`}
              onClick={() => {
                setMixPattern('single');
                setActiveSlot(0);
              }}
            >
              1 Color
            </button>
            <button
              className={`pill-btn ${mixPattern === 'alt2' ? 'active' : ''}`}
              onClick={() => {
                setMixPattern('alt2');
                if (viewMode === 'single') setViewMode('room');
              }}
            >
              2-Color Alt
            </button>
            <button
              className={`pill-btn ${mixPattern === 'center3' ? 'active' : ''}`}
              onClick={() => {
                setMixPattern('center3');
                if (viewMode === 'single') setViewMode('room');
              }}
            >
              3-Color Mix
            </button>
          </div>

          <div className="slot-row">
            {([0, 1, 2] as const).map((idx) => {
              const f = resolvedFinishes[idx];
              const disabled =
                (mixPattern === 'single' && idx > 0) ||
                (mixPattern === 'alt2' && idx > 1);
              return (
                <button
                  key={idx}
                  disabled={disabled}
                  className={`slot-btn ${activeSlot === idx ? 'active' : ''}`}
                  style={{ opacity: disabled ? 0.4 : 1 }}
                  onClick={() => setActiveSlot(idx)}
                >
                  {f.imageUrl ? (
                    <img className="slot-thumb" src={f.imageUrl} alt={f.name} />
                  ) : (
                    <span
                      className="slot-thumb"
                      style={{ background: f.previewCss }}
                    />
                  )}
                  <div style={{ overflow: 'hidden' }}>
                    <div style={{ fontWeight: 700, fontSize: 10 }}>
                      Film {idx === 0 ? 'A' : idx === 1 ? 'B' : 'C'}
                    </div>
                    <div className="swatch-label">{f.name}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Studio Animations */}
        <div className="section">
          <div className="section-label">
            <span>
              <Play size={11} style={{ display: 'inline', marginRight: 4 }} />
              Studio Animations
            </span>
          </div>
          <div className="pill-row">
            {(
              [
                ['none', 'Off'],
                ['turntable', 'Turntable'],
                ['slide-in', 'Lock-In'],
                ['wave', 'Wave'],
                ['breathe', 'Joint Demo'],
                ['spot-sweep', 'Spot Sweep'],
              ] as [AnimationMode, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                className={`pill-btn ${animationMode === mode ? 'active' : ''}`}
                onClick={() => setAnimationMode(mode)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Panel Core Color */}
        <div className="section">
          <div className="section-label">
            <span>Panel Core Color (Back/Sides)</span>
          </div>
          <div className="pill-row-2">
            <button
              className={`pill-btn ${pvcBaseColor === 'white' ? 'active' : ''}`}
              onClick={() => setPvcBaseColor('white')}
            >
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: '50%',
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                }}
              />
              Pure White PVC
            </button>
            <button
              className={`pill-btn ${pvcBaseColor === 'black' ? 'active' : ''}`}
              onClick={() => setPvcBaseColor('black')}
            >
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: '50%',
                  background: '#111827',
                  border: '1px solid #475569',
                }}
              />
              Pure Black PVC
            </button>
          </div>
        </div>

        {/* Catalogue Film Designs */}
        <div className="section">
          <div className="section-label">
            <span>
              Assign to Film {activeSlot === 0 ? 'A' : activeSlot === 1 ? 'B' : 'C'}
            </span>
            <span>{filteredFilms.length} Films</span>
          </div>

          <div className="search-row">
            <div className="search-input-wrap">
              <Search size={13} className="search-icon" />
              <input
                type="text"
                className="search-input"
                placeholder="Search code (e.g. HW 1741)..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
              />
            </div>
            <button
              className="random-btn"
              onClick={pickRandomFilm}
              title="Pick Random Film Design"
            >
              <Shuffle size={12} /> Random
            </button>
          </div>

          <div className="swatch-grid">
            {visibleFilms.map((f) => (
              <button
                key={f.id}
                className={`swatch-btn ${
                  slotFinishes[activeSlot] === f.id ? 'active' : ''
                }`}
                onClick={() => assignFinishToActiveSlot(f.id)}
                title={f.name}
              >
                <img
                  className="swatch-preview"
                  src={f.imageUrl}
                  alt={f.name}
                  loading="lazy"
                />
                <div className="swatch-label">{f.name}</div>
              </button>
            ))}
          </div>

          <div className="pager-row">
            <button
              className="pager-btn"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Prev
            </button>
            <span>
              Page {safePage + 1} / {totalPages}
            </span>
            <button
              className="pager-btn"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            >
              Next
            </button>
          </div>
        </div>

        {/* Plain / Wood Finishes */}
        <div className="section">
          <div className="section-label">
            <span>Wood, Marble & Metallic</span>
            <span>6 Presets</span>
          </div>
          <div className="swatch-grid">
            {PROCEDURAL_FINISHES.map((f) => (
              <button
                key={f.id}
                className={`swatch-btn ${
                  slotFinishes[activeSlot] === f.id ? 'active' : ''
                }`}
                onClick={() => assignFinishToActiveSlot(f.id)}
              >
                <div
                  className="swatch-preview"
                  style={{ background: f.previewCss, height: 28 }}
                />
                <div className="swatch-label">{f.name}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Sample Size & Lighting */}
        <div className="section">
          <div className="section-label">
            <span>Sample Length</span>
          </div>
          <div className="slider-row">
            <input
              type="range"
              min={150}
              max={600}
              step={10}
              value={lengthMm}
              onChange={(e) => setLengthMm(Number(e.target.value))}
            />
            <span className="slider-val">{lengthMm} mm</span>
          </div>

          <div className="section-label" style={{ marginTop: 12 }}>
            <span>Lighting & Wireframe</span>
          </div>
          <div className="pill-row">
            <button
              className={`pill-btn ${lightMode === 'showroom' ? 'active' : ''}`}
              onClick={() => setLightMode('showroom')}
            >
              <Sun size={12} /> Studio
            </button>
            <button
              className={`pill-btn ${lightMode === 'warm' ? 'active' : ''}`}
              onClick={() => setLightMode('warm')}
            >
              <Sparkles size={12} /> Warm
            </button>
            <button
              className={`pill-btn ${lightMode === 'dramatic' ? 'active' : ''}`}
              onClick={() => setLightMode('dramatic')}
            >
              <Eye size={12} /> Spot
            </button>
          </div>
          <button
            className={`pill-btn ${wireframe ? 'active' : ''}`}
            style={{ width: '100%', marginTop: 6 }}
            onClick={() => setWireframe((v) => !v)}
          >
            <Grid size={12} /> Wireframe / Mesh View
          </button>
        </div>

        {/* 3D Studio Background & Ground Mode */}
        <div className="section">
          <div className="section-label">
            <span>
              <Palette size={11} style={{ display: 'inline', marginRight: 4 }} />
              3D Studio Backdrop
            </span>
            <span>{sceneBgColor ? sceneBgColor.toUpperCase() : 'Auto'}</span>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 6,
              alignItems: 'center',
              marginBottom: 10,
            }}
          >
            {STUDIO_BG_PRESETS.map((preset) => {
              const isSelected = sceneBgColor === preset.color;
              return (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.label}
                  onClick={() => setSceneBgColor(preset.color)}
                  style={{
                    width: preset.color === null ? 'auto' : 24,
                    height: 24,
                    padding: preset.color === null ? '0 8px' : 0,
                    borderRadius: 6,
                    border: isSelected
                      ? '2px solid var(--accent)'
                      : '1px solid var(--border)',
                    background:
                      preset.color === null
                        ? 'var(--bg-card)'
                        : preset.color,
                    color: 'var(--text-primary)',
                    fontSize: 10.5,
                    fontWeight: isSelected ? 700 : 500,
                    cursor: 'pointer',
                    boxShadow: isSelected
                      ? '0 0 0 2px var(--accent-soft)'
                      : 'none',
                  }}
                >
                  {preset.color === null ? 'Auto' : ''}
                </button>
              );
            })}
            <label
              title="Pick any custom 3D studio background color"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                height: 24,
                padding: '0 7px',
                borderRadius: 6,
                border: '1px solid var(--border)',
                background: 'var(--bg-card)',
                color: 'var(--text-primary)',
                fontSize: 10.5,
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              <input
                type="color"
                value={
                  sceneBgColor ??
                  (themeMode === 'dark' ? '#0b0f17' : '#ffffff')
                }
                onChange={(e) => setSceneBgColor(e.target.value)}
                style={{
                  width: 15,
                  height: 15,
                  border: 'none',
                  background: 'transparent',
                  padding: 0,
                  cursor: 'pointer',
                }}
              />
              Custom
            </label>
          </div>

          <div className="section-label" style={{ marginTop: 4 }}>
            <span>Floor / Ground Grid</span>
          </div>
          <div className="pill-row-2">
            <button
              className={`pill-btn ${showGround ? 'active' : ''}`}
              onClick={() => setShowGround(true)}
            >
              <Grid size={12} /> Ground ON
            </button>
            <button
              className={`pill-btn ${!showGround ? 'active' : ''}`}
              onClick={() => setShowGround(false)}
            >
              <Sparkles size={12} /> Clean Studio
            </button>
          </div>
        </div>

        {/* Customer Wall Estimator & PDF Quote */}
        <div className="section" style={{ borderBottom: 'none' }}>
          <div className="section-label">
            <span>
              <Calculator size={11} style={{ display: 'inline', marginRight: 4 }} />
              Customer Quote & Estimator
            </span>
          </div>
          <div className="est-field" style={{ marginBottom: 8 }}>
            <label>Showroom / Shop Name</label>
            <input
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
            />
          </div>
          <div className="est-inputs">
            <div className="est-field">
              <label>Wall Width (ft)</label>
              <input
                type="number"
                min={2}
                max={100}
                step={0.5}
                value={wallWidthFt}
                onChange={(e) => setWallWidthFt(Math.max(1, Number(e.target.value)))}
              />
            </div>
            <div className="est-field">
              <label>Wall Height (ft)</label>
              <input
                type="number"
                min={2}
                max={30}
                step={0.5}
                value={wallHeightFt}
                onChange={(e) => setWallHeightFt(Math.max(1, Number(e.target.value)))}
              />
            </div>
          </div>
          <div className="est-field" style={{ marginBottom: 10 }}>
            <label>Rate per Panel (₹)</label>
            <input
              type="number"
              min={50}
              max={10000}
              step={25}
              value={ratePerPanel}
              onChange={(e) => setRatePerPanel(Math.max(0, Number(e.target.value)))}
            />
          </div>
          <div className="spec-box">
            <div>
              <div className="spec-item-label">Wall Area</div>
              <div className="spec-item-val">{wallSqFt.toFixed(1)} sq.ft</div>
            </div>
            <div>
              <div className="spec-item-label">Panels Needed</div>
              <div className="spec-item-val">
                {panelsHorizontal} (+10%: {panelsWithWaste})
              </div>
            </div>
            <div>
              <div className="spec-item-label">Estimated Cost</div>
              <div className="spec-item-val">
                ₹{estimatedCost.toLocaleString('en-IN')}
              </div>
            </div>
            <div>
              <div className="spec-item-label">Joint Type</div>
              <div className="spec-item-val">{activeProfile.lockingSystem}</div>
            </div>
          </div>

          <button
            className="pill-btn active"
            style={{ width: '100%', marginTop: 10, padding: '9px 10px' }}
            onClick={handleDownloadQuotePdf}
          >
            <FileText size={14} /> Download Customer Quote PDF
          </button>

          <button
            className="pill-btn"
            style={{ width: '100%', marginTop: 7, padding: '9px 10px' }}
            disabled={Boolean(batchProgress)}
            onClick={handleGenerate100Catalogue}
          >
            <Download size={14} />{' '}
            {batchProgress || 'Generate 100-Design Catalogue PDF'}
          </button>
        </div>
      </aside>

      <main className="viewport">
        <div className="hud-top">
          <div className="hud-badge">
            <span className="hud-dot" />
            <div>
              <div style={{ fontWeight: 600 }}>{activeProfile.name}</div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                {mixPattern === 'single'
                  ? `Film: ${resolvedFinishes[0].name}`
                  : mixPattern === 'alt2'
                    ? `Mix: ${resolvedFinishes[0].name} + ${resolvedFinishes[1].name}`
                    : `3-Mix: ${resolvedFinishes[0].name} / ${resolvedFinishes[1].name} / ${resolvedFinishes[2].name}`}
              </div>
            </div>
          </div>

          <div className="hud-right">
            <div className="camera-bar">
              {(['iso', 'front', 'top', 'side'] as CameraPreset[]).map((preset) => (
                <button
                  key={preset}
                  className={`cam-btn ${cameraPreset === preset ? 'active' : ''}`}
                  onClick={() => selectCamera(preset)}
                >
                  {preset === 'iso'
                    ? '3D Iso'
                    : preset === 'front'
                      ? 'Front'
                      : preset === 'top'
                        ? 'Cross-Section'
                        : 'Joint Side'}
                </button>
              ))}
            </div>

            <div className="camera-bar" style={{ alignItems: 'center' }}>
              <select
                value={exportBgMode}
                onChange={(e) => setExportBgMode(e.target.value as ExportBgMode)}
                title="Choose background for downloaded 3D PNG"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-primary)',
                  fontSize: 11.5,
                  fontWeight: 500,
                  padding: '4px 6px',
                  cursor: 'pointer',
                  outline: 'none',
                }}
              >
                <option value="transparent" style={{ color: '#0f172a' }}>
                  No BG (PNG)
                </option>
                <option value="white" style={{ color: '#0f172a' }}>
                  White BG
                </option>
                <option value="dark" style={{ color: '#0f172a' }}>
                  Dark BG
                </option>
                <option value="custom" style={{ color: '#0f172a' }}>
                  Custom BG
                </option>
              </select>
              {exportBgMode === 'custom' && (
                <input
                  type="color"
                  value={customExportColor}
                  onChange={(e) => setCustomExportColor(e.target.value)}
                  title="Pick Custom Export Background Color"
                  style={{
                    width: 24,
                    height: 22,
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                />
              )}
              <button
                className="cam-btn active"
                onClick={handleDownload3DRender}
                title="Download 2400px Ultra-HD 3D Render (PNG)"
              >
                <Download size={13} /> HD Image
              </button>
              {viewMode === 'room' && showTvProps && (
                <button
                  className={`cam-btn ${!tvMuted ? 'active' : ''}`}
                  onClick={() => setTvMuted((m) => !m)}
                  title="Mute / Unmute 3D TV Audio"
                >
                  {tvMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  {tvMuted ? 'Unmute TV' : 'Sound ON'}
                </button>
              )}
              <button
                className="cam-btn"
                onClick={handleDownloadGlb}
                title="Export 3D Model (.GLB) for Blender / SketchUp"
              >
                <BoxSelect size={13} /> .GLB
              </button>
              <button
                className="cam-btn"
                onClick={handleOpenArPreview}
                title="Preview 3D Panel in Mobile AR / Model-Viewer"
              >
                <Smartphone size={13} /> AR
              </button>
              <button
                className={`cam-btn ${!showGround ? 'active' : ''}`}
                onClick={() => setShowGround((g) => !g)}
                title={
                  showGround
                    ? 'Hide Ground Grid (Clean Studio Mode)'
                    : 'Show Ground Grid'
                }
              >
                <Grid size={13} /> {showGround ? 'Floor ON' : 'No Floor'}
              </button>
              <label
                className="cam-btn"
                title="Change 3D Studio Background Color"
                style={{ cursor: 'pointer', gap: 5 }}
              >
                <input
                  type="color"
                  value={
                    sceneBgColor ??
                    (themeMode === 'dark' ? '#0b0f17' : '#ffffff')
                  }
                  onChange={(e) => setSceneBgColor(e.target.value)}
                  style={{
                    width: 16,
                    height: 16,
                    border: 'none',
                    background: 'transparent',
                    padding: 0,
                    cursor: 'pointer',
                  }}
                />
                BG
              </label>
              <button
                className="cam-btn"
                onClick={() =>
                  setThemeMode((m) => (m === 'white' ? 'dark' : 'white'))
                }
                title="Toggle White / Dark Showroom Background"
              >
                {themeMode === 'white' ? <Moon size={13} /> : <Sun size={13} />}
              </button>
            </div>
          </div>
        </div>

        <PanelViewer3D
          profileId={profileId}
          finishes={resolvedFinishes}
          mixPattern={mixPattern}
          pvcBaseColor={pvcBaseColor}
          lengthMm={lengthMm}
          viewMode={viewMode}
          lightMode={lightMode}
          themeMode={themeMode}
          sceneBgColor={sceneBgColor}
          showGround={showGround}
          animationMode={animationMode}
          ledEnabled={ledEnabled}
          showTvProps={showTvProps}
          tvVideoId={tvVideoId}
          tvMuted={tvMuted}
          onTvDoubleClick={() => {
            setTvUrlError('');
            setTvModalOpen(true);
          }}
          wireframe={wireframe}
          cameraPreset={cameraPreset}
          cameraTrigger={cameraTrigger}
          onRegisterCapture={registerCapture}
          onRegisterGlbExport={registerGlbExport}
          onRegisterBatchRender={registerBatchRender}
        />

        <div className="hud-bottom">
          {viewMode === 'room' && showTvProps
            ? 'Double-click on 3D TV to change YouTube Song/Video • Left-drag: Rotate 360° • Scroll: Zoom'
            : 'Left-drag: Rotate 360° • Scroll: Zoom • Try "Room Wall" to watch YouTube on 3D TV!'}
        </div>

        {/* YouTube TV URL Change Modal (Double-click TV) */}
        {tvModalOpen && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.72)',
              backdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 60,
              padding: 20,
            }}
          >
            <form
              onSubmit={handleApplyTvUrl}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 14,
                width: 'min(440px, 95vw)',
                padding: 18,
                boxShadow: '0 20px 50px rgba(0,0,0,0.3)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 10,
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 7 }}>
                  <Tv size={16} /> Play YouTube Video on 3D TV
                </div>
                <button
                  type="button"
                  className="cam-btn"
                  onClick={() => setTvModalOpen(false)}
                >
                  <X size={15} />
                </button>
              </div>
              <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 10 }}>
                Koi bhi YouTube song ya video link paste karein:
              </p>
              <input
                type="text"
                autoFocus
                className="search-input"
                style={{ paddingLeft: 10, marginBottom: 8 }}
                placeholder="https://youtu.be/... or https://youtube.com/watch?v=..."
                value={tvUrlInput}
                onChange={(e) => setTvUrlInput(e.target.value)}
              />
              {tvUrlError && (
                <div style={{ fontSize: 11.5, color: '#ef4444', marginBottom: 8 }}>
                  {tvUrlError}
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button
                  type="button"
                  className="pager-btn"
                  onClick={() => setTvModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="pill-btn active" style={{ padding: '6px 14px' }}>
                  Play on TV
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Mobile AR / Model-Viewer Modal */}
        {arGlbUrl && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.72)',
              backdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 50,
              padding: 20,
            }}
          >
            <div
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 14,
                width: 'min(680px, 95vw)',
                height: 'min(520px, 85vh)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  padding: '12px 16px',
                  borderBottom: '1px solid var(--border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                  AR & 3D Preview ({activeProfile.name})
                </div>
                <button
                  className="cam-btn"
                  onClick={() => {
                    URL.revokeObjectURL(arGlbUrl);
                    setArGlbUrl(null);
                  }}
                >
                  <X size={15} /> Close
                </button>
              </div>
              <div style={{ flex: 1, position: 'relative' }}>
                {React.createElement('model-viewer', {
                  src: arGlbUrl,
                  alt: activeProfile.name,
                  ar: true,
                  'ar-modes': 'webxr scene-viewer quick-look',
                  'camera-controls': true,
                  'auto-rotate': true,
                  'shadow-intensity': '0.8',
                  style: { width: '100%', height: '100%', background: '#ffffff' },
                })}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
