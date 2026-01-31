import React, { useState, useEffect, useRef, useMemo } from 'react';

// --- INITIAL DATA ---
const INITIAL_FRIENDLY_DATA = [
  { name: "xxx", x: "0", y: "0" }
];

const INITIAL_ALLIANCE_DATA = [
  { id: 1, name: "xxx" }
];

// --- DEFAULT CONSTANTS ---
const DEFAULT_FRIENDLY_API_URL = "https://script.google.com/macros/s/AKfycbzDJG5SW5W_M6mr-bDJeGaCY8_s6s1Ql-eV4Y_MjCCxfLjy42R7rmOjDb1bgA9I8M3F/exec";
const DEFAULT_ALLIANCE_API_URL = "https://script.google.com/macros/s/AKfycbw5qAPe3W2ORazNWz2ebMuyzBJqRVPJ4SxpnjN-TjJSlak-8EumX1NmuEk2N7hiA9vBqg/exec";

// --- HELPER FUNCTIONS ---

const normalizeName = (name) => {
  if (!name) return "";
  return name
    .replace(/\[.*?\]/g, '') 
    .replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '') 
    .toLowerCase();
};

const parseCSVLine = (text) => {
  const re_valid = /^\s*(?:'[^'\\]*(?:\\[\S\s][^'\\]*)*'|"[^"\\]*(?:\\[\S\s][^"\\]*)*"|[^,'"\s\\]*(?:\s+[^,'"\s\\]+)*)\s*(?:,\s*(?:'[^'\\]*(?:\\[\S\s][^'\\]*)*'|"[^"\\]*(?:\\[\S\s][^"\\]*)*"|[^,'"\s\\]*(?:\s+[^,'"\s\\]+)*)\s*)*$/;
  const re_value = /(?!\s*$)\s*(?:'([^'\\]*(?:\\[\S\s][^'\\]*)*)'|"([^"\\]*(?:\\[\S\s][^"\\]*)*)"|([^,'"\s\\]*(?:\s+[^,'"\s\\]+)*))\s*(?:,|$)/g;
  
  if (!re_valid.test(text)) return null;
  
  const a = [];
  text.replace(re_value, function(m0, m1, m2, m3) {
      if (m1 !== undefined) a.push(m1.replace(/\\'/g, "'"));
      else if (m2 !== undefined) a.push(m2.replace(/\\"/g, '"'));
      else if (m3 !== undefined) a.push(m3);
      return '';
  });
  if (/,\s*$/.test(text)) a.push('');
  return a;
};

// --- SETTINGS MODAL ---
const SettingsModal = ({ isOpen, onClose, config, onSave }) => {
  const [friendlyUrl, setFriendlyUrl] = useState(config.friendlyUrl);
  const [allianceUrl, setAllianceUrl] = useState(config.allianceUrl);

  useEffect(() => {
    setFriendlyUrl(config.friendlyUrl);
    setAllianceUrl(config.allianceUrl);
  }, [config]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in">
        <div className="bg-gray-800 px-6 py-4 flex justify-between items-center">
          <h2 className="text-white font-bold text-lg">⚙️ Application Settings</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white">✕</button>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Friendly Bookmarks API URL</label>
            <input type="text" value={friendlyUrl} onChange={(e) => setFriendlyUrl(e.target.value)} className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none text-sm font-mono text-gray-600" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Alliance Members API URL</label>
            <input type="text" value={allianceUrl} onChange={(e) => setAllianceUrl(e.target.value)} className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none text-sm font-mono text-gray-600" />
          </div>
          <div className="bg-blue-50 p-3 rounded text-xs text-blue-700">ℹ️ Saved to browser storage.</div>
        </div>
        <div className="px-6 py-4 bg-gray-50 flex justify-end gap-3 border-t border-gray-200">
          <button onClick={() => { setFriendlyUrl(DEFAULT_FRIENDLY_API_URL); setAllianceUrl(DEFAULT_ALLIANCE_API_URL); }} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800">Reset Defaults</button>
          <button onClick={onClose} className="px-4 py-2 bg-white border border-gray-300 rounded hover:bg-gray-50 text-sm font-medium">Cancel</button>
          <button onClick={() => { onSave({ friendlyUrl, allianceUrl }); onClose(); }} className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 shadow-sm text-sm font-medium">Save & Refresh</button>
        </div>
      </div>
    </div>
  );
};

// --- MAP VISUALIZER ---
const MapVisualizer = ({ data, selectedId, onSelect }) => {
  const containerRef = useRef(null);
  const [zoom, setZoom] = useState(1.6); // DEFAULT ZOOM 160%

  // 1. Prepare Data & Calculate Bounds
  const { points, bounds } = useMemo(() => {
    const pts = data
      .filter(d => !isNaN(parseFloat(d.x)) && !isNaN(parseFloat(d.y)))
      .map(d => ({ ...d, x: parseFloat(d.x), y: parseFloat(d.y) }));

    if (pts.length === 0) return { points: [], bounds: null };

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    pts.forEach(p => {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    });

    const padding = 10;
    const width = Math.max(maxX - minX + (padding * 2), 50);
    const height = Math.max(maxY - minY + (padding * 2), 50);
    const startX = minX - padding;
    const startY = minY - padding;

    return { 
        points: pts, 
        bounds: { minX, maxX, minY, maxY, width, height, startX, startY }
    };
  }, [data]);

  // 2. Zoom Controls
  const handleZoom = (delta) => {
    setZoom(prev => Math.max(0.5, Math.min(5, prev + delta)));
  };

  const handleReset = () => {
    setZoom(1); // Reset zooms out to see everything (100%)
    if(containerRef.current) {
        containerRef.current.scrollLeft = 0;
        containerRef.current.scrollTop = 0;
    }
  };

  // 3. Auto-Scroll to Selected Item
  useEffect(() => {
    if (selectedId && points.length > 0 && bounds && containerRef.current) {
      const target = points.find(p => p.id === selectedId);
      if (target) {
        const relativeX = (target.x - bounds.startX) / bounds.width;
        const flippedY = bounds.minY + bounds.maxY - target.y;
        const relativeY = (flippedY - bounds.startY) / bounds.height;

        const container = containerRef.current;
        const scrollWidth = container.scrollWidth;
        const scrollHeight = container.scrollHeight;
        const clientWidth = container.clientWidth;
        const clientHeight = container.clientHeight;

        const scrollLeft = (scrollWidth * relativeX) - (clientWidth / 2);
        const scrollTop = (scrollHeight * relativeY) - (clientHeight / 2);

        container.scrollTo({
            left: scrollLeft,
            top: scrollTop,
            behavior: 'smooth'
        });
      }
    }
  }, [selectedId, points, bounds, zoom]); 

  if (!bounds) return <div className="w-full h-full bg-gray-900 flex items-center justify-center text-gray-500">No Data</div>;

  return (
    <div className="w-full h-full rounded-lg overflow-hidden border border-gray-700 relative group flex flex-col">
      <div className="absolute top-2 left-2 z-10 bg-black/60 text-white text-xs px-2 py-1 rounded backdrop-blur-sm pointer-events-none">
         Map View (Flipped Y)
      </div>
      <div className="absolute top-2 right-4 z-10 flex flex-col gap-1">
         <button onClick={() => handleZoom(0.2)} className="bg-white hover:bg-gray-200 text-gray-800 w-8 h-8 rounded shadow flex items-center justify-center font-bold text-lg" title="Zoom In">+</button>
         <button onClick={() => handleZoom(-0.2)} className="bg-white hover:bg-gray-200 text-gray-800 w-8 h-8 rounded shadow flex items-center justify-center font-bold text-lg" title="Zoom Out">-</button>
         <button onClick={handleReset} className="bg-white hover:bg-gray-200 text-gray-800 w-8 h-8 rounded shadow flex items-center justify-center font-bold text-lg" title="Reset View">⟲</button>
      </div>
      <div className="absolute bottom-2 left-2 z-10 bg-black/40 text-gray-300 text-[10px] px-2 py-1 rounded pointer-events-none">
        Zoom: {Math.round(zoom * 100)}%
      </div>
      <div ref={containerRef} className="flex-1 overflow-auto bg-gray-900 scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-gray-800">
          <div style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%`, minWidth: '100%', minHeight: '100%' }}>
            <svg viewBox={`${bounds.startX} ${bounds.startY} ${bounds.width} ${bounds.height}`} preserveAspectRatio="xMidYMid meet" className="w-full h-full">
                {points.map((point, idx) => {
                const isSelected = point.id === selectedId;
                const size = 2; 
                const flippedY = bounds.minY + bounds.maxY - point.y;
                const x = point.x - (size / 2);
                const y = flippedY - (size / 2);
                return (
                    <g key={`${point.id}-${idx}`} onClick={(e) => { e.stopPropagation(); onSelect(point.id); }} className="cursor-pointer hover:opacity-100">
                        <rect x={x} y={y} width={size} height={size} fill={isSelected ? "#FBBF24" : "#10B981"} stroke={isSelected ? "#FFFFFF" : "#064E3B"} strokeWidth={size * 0.05} rx={size * 0.1} opacity={0.9} />
                        <text x={point.x} y={flippedY} dominantBaseline="central" textAnchor="middle" fontSize={size * 0.5} fill={isSelected ? "black" : "white"} fontWeight="bold" pointerEvents="none">
                            {point.id !== '-' ? point.id : '?'}
                        </text>
                        <title>{`${point.name} (${point.x}, ${point.y})`}</title>
                    </g>
                );
                })}
            </svg>
          </div>
      </div>
    </div>
  );
};

// --- SHEET COMPONENT ---
const Sheet = ({ title, columns, data, onImport, emptyMessage, selectedId, onSelect }) => {
  const [filter, setFilter] = useState('');
  const fileInputRef = useRef(null);
  const rowRefs = useRef({});

  const filteredData = data.filter(row => 
    Object.values(row).some(val => 
      String(val).toLowerCase().includes(filter.toLowerCase())
    )
  );

  useEffect(() => {
    if (selectedId && rowRefs.current[selectedId]) {
      rowRefs.current[selectedId].scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    }
  }, [selectedId]);

  const downloadCSV = () => {
    const header = columns.map(c => c.label).join(',');
    const rows = filteredData.map(row => 
      columns.map(c => `"${row[c.key]}"`).join(',') 
    ).join('\n');
    const csvContent = "data:text/csv;charset=utf-8," + encodeURIComponent(header + "\n" + rows);
    const link = document.createElement("a");
    link.setAttribute("href", csvContent);
    link.setAttribute("download", `${title.replace(/ /g, "_")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImportClick = () => fileInputRef.current?.click();
  const handleFileChange = (e) => { e.target.files[0] && onImport && onImport(e.target.files[0]); e.target.value = null; };

  const renderEmptyState = () => {
    if (data.length === 0) return <div className="flex flex-col items-center justify-center gap-2"><span className="text-2xl">🎉</span><p className="font-medium text-gray-600">{emptyMessage || "No data available."}</p></div>;
    return <div className="flex flex-col items-center justify-center gap-2"><span className="text-2xl">🔍</span><p className="text-gray-500">No matching records found.</p></div>;
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      <div className="p-4 border-b border-gray-200 bg-gray-50">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full md:w-auto">
                <h2 className="text-lg font-semibold text-gray-700 flex items-center gap-2 shrink-0">
                  {title} <span className="inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-green-100 bg-green-600 rounded-full">{filteredData.length}</span>
                </h2>
                <div className="flex gap-2">
                     {onImport && (<><input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".csv" className="hidden" /><button onClick={handleImportClick} className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 text-white text-xs font-medium rounded-md hover:bg-blue-700 shadow-sm transition-all whitespace-nowrap" title="Import CSV">📤 Import</button></>)}
                    <button onClick={downloadCSV} className="flex items-center gap-1.5 px-3 py-2 bg-green-600 text-white text-xs font-medium rounded-md hover:bg-green-700 shadow-sm transition-all whitespace-nowrap" title="Export CSV">💾 Export</button>
                </div>
            </div>
            <div className="flex flex-col items-end w-full md:w-auto">
                <div className="relative w-full md:w-auto">
                    <span className="absolute left-3 top-2.5 text-gray-400">🔍</span>
                    <input type="text" placeholder="Search..." className="pl-9 pr-8 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 w-full md:w-64 transition-shadow" value={filter} onChange={(e) => setFilter(e.target.value)} />
                    {filter && (<button onClick={() => setFilter('')} className="absolute right-2 top-2 text-gray-400 hover:text-gray-600 focus:outline-none" title="Clear search">✕</button>)}
                </div>
                <span className="text-[10px] text-gray-400 mt-1 mr-1 italic whitespace-nowrap">Search is substring and case insensitive</span>
            </div>
        </div>
      </div>
      <div className="flex-1 overflow-auto">
        <table className="min-w-full divide-y divide-gray-200 relative">
          <thead className="bg-gray-100 sticky top-0 z-10 shadow-sm">
            <tr>{columns.map((col, idx) => (<th key={idx} className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider" style={{ width: col.width || 'auto' }}>{col.label}</th>))}</tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredData.length > 0 ? (filteredData.map((row, idx) => {
                const isSelected = row.id === selectedId;
                return (
                  <tr key={idx} ref={el => rowRefs.current[row.id] = el} onClick={() => onSelect && onSelect(row.id)} className={`transition-colors cursor-pointer border-l-4 ${isSelected ? 'bg-yellow-50 border-yellow-400' : 'hover:bg-green-50 border-transparent'}`}>
                    {columns.map((col, colIdx) => (<td key={colIdx} className="px-6 py-3 whitespace-nowrap text-sm text-gray-700">{row[col.key]}</td>))}
                  </tr>
                );
              })) : (<tr><td colSpan={columns.length} className="px-6 py-12 text-center text-gray-500">{renderEmptyState()}</td></tr>)}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// --- APP COMPONENT ---
export default function App() {
  const [activeTab, setActiveTab] = useState('friendly');
  const [friendlyData, setFriendlyData] = useState(INITIAL_FRIENDLY_DATA);
  const [allianceData, setAllianceData] = useState(INITIAL_ALLIANCE_DATA);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [logs, setLogs] = useState([]);
  const [showLogs, setShowLogs] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState(null);
  
  const [showSettings, setShowSettings] = useState(false);
  const [config, setConfig] = useState(() => {
    const saved = localStorage.getItem('alliance_manager_config');
    return saved ? JSON.parse(saved) : { friendlyUrl: DEFAULT_FRIENDLY_API_URL, allianceUrl: DEFAULT_ALLIANCE_API_URL };
  });

  const handleSaveConfig = (newConfig) => {
    setConfig(newConfig);
    localStorage.setItem('alliance_manager_config', JSON.stringify(newConfig));
    setTimeout(() => handleRefreshAll(newConfig), 100);
  };

  const addLog = (message, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [{ timestamp, message, type }, ...prev]); 
  };

  const allianceIdMap = useMemo(() => {
    const map = new Map();
    allianceData.forEach(member => { const norm = normalizeName(member.name); if (norm) map.set(norm, member.id); });
    return map;
  }, [allianceData]);

  const friendlyDisplayData = useMemo(() => {
    return friendlyData.map(item => { const norm = normalizeName(item.name); const masterId = allianceIdMap.has(norm) ? allianceIdMap.get(norm) : '-'; return { ...item, id: masterId }; });
  }, [friendlyData, allianceIdMap]);

  const missingData = useMemo(() => {
    const friendlySet = new Set(friendlyData.map(f => normalizeName(f.name)));
    return allianceData.filter(member => { const normalizedMember = normalizeName(member.name); if (!normalizedMember) return false; return !friendlySet.has(normalizedMember); }).map(member => ({ ...member, status: 'Missing Bookmark' }));
  }, [friendlyData, allianceData]);

  const parseFriendlyCSV = (text) => {
    const rows = text.split(/\r?\n/);
    let startIndex = 0;
    if (rows[0] && rows[0].toLowerCase().includes("name")) startIndex = 1;
    const newData = [];
    for (let i = startIndex; i < rows.length; i++) {
      const rowText = rows[i].trim(); if (!rowText) continue;
      const cols = parseCSVLine(rowText) || rowText.split(','); 
      if (cols && cols.length >= 3) { let name = cols[0].trim(); let x = cols[1].trim(); let y = cols[2].trim(); if (name && x && y) newData.push({ name, x, y }); }
    }
    return newData;
  };

  const parseAllianceCSV = (text) => {
    const rows = text.split(/\r?\n/);
    let startIndex = 0;
    if (rows[0] && rows[0].toLowerCase().includes("name")) startIndex = 1;
    const newData = [];
    for (let i = startIndex; i < rows.length; i++) {
      const rowText = rows[i].trim(); if (!rowText) continue;
      const cols = parseCSVLine(rowText) || rowText.split(','); 
      if (cols && cols.length >= 1) { let name = cols[0].trim(); if (name) newData.push({ name }); }
    }
    return newData.map((item, index) => ({ id: index + 1, ...item }));
  };

  const parseJSONData = (jsonData, sourceName) => {
    let dataArray = jsonData;
    if (jsonData.data && Array.isArray(jsonData.data)) dataArray = jsonData.data;
    if (!Array.isArray(dataArray)) { addLog(`⚠️ JSON from ${sourceName} is not an array`, 'warning'); return []; }
    const newData = [];
    for (let item of dataArray) {
      const name = item.name || item.Name || item.NAME; const x = item.x || item.X; const y = item.y || item.Y;
      if (name) { if (x !== undefined && y !== undefined) { newData.push({ name: String(name), x: String(x), y: String(y) }); } else { newData.push({ name: String(name) }); } }
    }
    return newData;
  };

  const fetchFriendlyData = async (currentConfig) => {
    try {
      addLog(`Fetching Friendly Bookmarks...`, 'info');
      const response = await fetch(currentConfig.friendlyUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const jsonData = await response.json();
      const newData = parseJSONData(jsonData, "Friendly Data");
      if (newData.length > 0) { setFriendlyData(newData); addLog(`✅ Friendly Bookmarks updated! (${newData.length} records)`, 'success'); return true; }
    } catch (error) { addLog(`❌ Friendly API failed: ${error.message}`, 'error'); }
    return false;
  };

  const fetchAllianceData = async (currentConfig) => {
     try {
        addLog(`Fetching Alliance List...`, 'info');
        const response = await fetch(currentConfig.allianceUrl);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const jsonData = await response.json();
        const rawData = parseJSONData(jsonData, "Alliance Data");
        if (rawData.length > 0) { const dataWithIds = rawData.map((item, index) => ({ id: index + 1, ...item })); setAllianceData(dataWithIds); addLog(`✅ Alliance List updated! (${dataWithIds.length} members)`, 'success'); return true; }
     } catch (error) { addLog(`❌ Alliance API failed: ${error.message}`, 'error'); }
     return false;
  };

  const handleRefreshAll = async (configOverride = null) => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    addLog("🔄 Starting data refresh...", 'info');
    const cfg = configOverride || config; 
    await Promise.all([ fetchFriendlyData(cfg), fetchAllianceData(cfg) ]);
    addLog("🏁 Refresh cycle complete.", 'info');
    setIsRefreshing(false);
  };

  useEffect(() => { handleRefreshAll(); }, []);

  const handleFriendlyImport = (f) => { const r = new FileReader(); r.onload = (e) => { try { const d = parseFriendlyCSV(e.target.result); if(d.length>0){setFriendlyData(d);addLog(`✅ Imported ${d.length} friendly`,'success');}else{addLog('⚠️ No valid rows','warning');}}catch(err){addLog(`❌ Error: ${err.message}`,'error');}}; r.readAsText(f); };
  const handleAllianceImport = (f) => { const r = new FileReader(); r.onload = (e) => { try { const d = parseAllianceCSV(e.target.result); if(d.length>0){setAllianceData(d);addLog(`✅ Imported ${d.length} alliance`,'success');}else{addLog('⚠️ No valid rows','warning');}}catch(err){addLog(`❌ Error: ${err.message}`,'error');}}; r.readAsText(f); };

  const tabs = [
    { id: 'friendly', label: 'Friendly Bookmarks', icon: '📍', count: friendlyData.length },
    { id: 'alliance', label: 'Alliance Members', icon: '🛡️', count: allianceData.length },
    { id: 'missing', label: 'Missing Bookmarks', icon: '⚠️', count: missingData.length },
  ];

  return (
    <div className="min-h-screen bg-gray-100 p-4 font-sans text-gray-900 flex flex-col">
      <SettingsModal isOpen={showSettings} onClose={() => setShowSettings(false)} config={config} onSave={handleSaveConfig} />
      <div className="max-w-6xl mx-auto w-full flex-1 flex flex-col h-[90vh]">
        <header className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-800 tracking-tight">Alliance Data Manager</h1>
            <p className="text-gray-500 text-sm mt-1">Data Source: Google Apps Script API</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setShowSettings(true)} className="flex items-center gap-2 px-3 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors" title="Settings">⚙️</button>
            <button onClick={() => handleRefreshAll()} disabled={isRefreshing} className={`flex items-center gap-2 px-4 py-2 text-white text-sm font-medium rounded-lg transition-all ${isRefreshing ? 'bg-purple-400 cursor-not-allowed' : 'bg-purple-600 hover:bg-purple-700 shadow-sm hover:shadow'}`}>
                <span className={isRefreshing ? 'animate-spin' : ''}>🔄</span>{isRefreshing ? 'Syncing...' : 'Refresh All Data'}
            </button>
            <button onClick={() => setShowLogs(!showLogs)} className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${showLogs ? 'bg-gray-800 text-white' : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'}`}>
                📋 {showLogs ? 'Hide Logs' : 'Show Logs'} {logs.length > 0 && <span className="ml-1 bg-gray-600 text-white text-xs px-1.5 rounded-full">{logs.length}</span>}
            </button>
          </div>
        </header>

        {showLogs && (
          <div className="mb-6 bg-gray-900 text-gray-100 rounded-lg shadow-xl overflow-hidden animate-fade-in-down">
            <div className="flex justify-between items-center p-3 border-b border-gray-700 bg-gray-800"><h3 className="font-bold text-xs uppercase tracking-wider text-gray-400">System Logs</h3><button onClick={() => setLogs([])} className="text-xs text-red-400 hover:text-red-300">Clear Logs</button></div>
            <div className="p-4 max-h-48 overflow-y-auto font-mono text-xs space-y-1.5 scrollbar-thin scrollbar-thumb-gray-600">
              {logs.length === 0 ? (<p className="text-gray-600 italic">No activity yet.</p>) : (logs.map((log, idx) => (<div key={idx} className="flex gap-2"><span className="text-gray-500 shrink-0">[{log.timestamp}]</span><span className={`${log.type === 'error' ? 'text-red-400' : log.type === 'success' ? 'text-green-400 font-semibold' : log.type === 'warning' ? 'text-yellow-400' : 'text-gray-300'}`}>{log.message}</span></div>)))}
            </div>
          </div>
        )}

        <div className="flex space-x-2 bg-gray-200/50 p-1.5 rounded-xl w-fit mb-4">
          {tabs.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg transition-all duration-200 ${activeTab === tab.id ? 'bg-white text-green-700 shadow-md transform scale-105' : 'text-gray-500 hover:text-gray-700 hover:bg-white/50'}`}>
              <span className="text-lg">{tab.icon}</span>{tab.label}<span className={`ml-1 text-xs px-1.5 py-0.5 rounded-md ${activeTab === tab.id ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-500'}`}>{tab.count}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100 p-1 flex flex-col">
          {activeTab === 'friendly' && (
            <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
                <div className="w-full md:w-1/3 h-64 md:h-full p-2 border-b md:border-b-0 md:border-r border-gray-200">
                    <MapVisualizer data={friendlyDisplayData} selectedId={selectedMemberId} onSelect={setSelectedMemberId}/>
                </div>
                <div className="w-full md:w-2/3 h-full overflow-hidden">
                    <Sheet title="Friendly Bookmarks" data={friendlyDisplayData} onImport={handleFriendlyImport} selectedId={selectedMemberId} onSelect={setSelectedMemberId} columns={[{ label: '#', key: 'id', width: '60px' }, { label: 'Name', key: 'name' }, { label: 'X', key: 'x', width: '100px' }, { label: 'Y', key: 'y', width: '100px' }]} />
                </div>
            </div>
          )}
          {activeTab === 'alliance' && (
            <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
                <div className="w-full md:w-1/3 h-64 md:h-full p-2 border-b md:border-b-0 md:border-r border-gray-200">
                    <MapVisualizer data={friendlyDisplayData} selectedId={selectedMemberId} onSelect={setSelectedMemberId}/>
                </div>
                <div className="w-full md:w-2/3 h-full overflow-hidden">
                    <Sheet title="Alliance Members" data={allianceData} onImport={handleAllianceImport} selectedId={selectedMemberId} onSelect={setSelectedMemberId} columns={[{ label: '#', key: 'id', width: '60px' }, { label: 'Member Name', key: 'name' }]} />
                </div>
            </div>
          )}
          {activeTab === 'missing' && (<Sheet title="Missing Bookmarks Analysis" data={missingData} emptyMessage="Great job! All alliance members have bookmarks." selectedId={selectedMemberId} onSelect={setSelectedMemberId} columns={[{ label: '#', key: 'id', width: '60px' }, { label: 'Missing Member Name', key: 'name' }, { label: 'Status', key: 'status', width: '200px' }]} />)}
        </div>
      </div>
    </div>
  );
}


