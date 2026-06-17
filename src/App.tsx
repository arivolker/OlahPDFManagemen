import React, { useState, useRef } from "react";
import { 
  Layers, 
  Minimize2, 
  FileText, 
  Lock, 
  Unlock,
  CloudUpload, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  File, 
  AlertCircle, 
  CheckCircle, 
  Download, 
  RefreshCw,
  Loader2,
  LockKeyhole,
  Info,
  Copy,
  Check,
  FileDown
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface UploadedFile {
  id: string;
  file: File;
  name: string;
  size: number;
}

type TabType = "merge" | "compress" | "extract" | "protect";

export default function App() {
  // Navigation / Tabs State
  const [activeTab, setActiveTab] = useState<TabType>("merge");

  // Files State
  const [mergeFiles, setMergeFiles] = useState<UploadedFile[]>([]);
  const [compressFile, setCompressFile] = useState<UploadedFile | null>(null);
  const [extractFile, setExtractFile] = useState<UploadedFile | null>(null);
  const [protectFile, setProtectFile] = useState<UploadedFile | null>(null);

  // Settings states
  const [compressionLevel, setCompressionLevel] = useState<"low" | "medium" | "high">("medium");
  const [pageRange, setPageRange] = useState<string>("1-2");
  const [password, setPassword] = useState<string>("");
  const [passwordStrength, setPasswordStrength] = useState<"low" | "medium" | "strong">("medium");
  const [allowPrinting, setAllowPrinting] = useState<boolean>(false);
  const [allowCopy, setAllowCopy] = useState<boolean>(false);
  const [allowModify, setAllowModify] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);

  // Extracted Text states
  const [extractedText, setExtractedText] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);

  // Drag and drop UI highlights
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Processing, Loading, Results, and Errors states
  const [status, setStatus] = useState<"idle" | "processing" | "success" | "error">("idle");
  const [loadingStep, setLoadingStep] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [successInfo, setSuccessInfo] = useState<{
    originalSize: number;
    newSize: number;
    isFallback: boolean;
    remoteError: string | null;
    fileName: string;
    pdfBase64: string;
    message: string;
  } | null>(null);

  // File Inputs references
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Helper: Format bytes to humand readable size
  const formatBytes = (bytes: number, decimals = 2) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
  };

  // Drag-and-drop Handlers for File Selection
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const processIncomingFiles = (selectedFiles: FileList) => {
    const validFiles: UploadedFile[] = [];

    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];
      if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
        validFiles.push({
          id: Math.random().toString(36).substring(2, 9),
          file,
          name: file.name,
          size: file.size,
        });
      }
    }

    if (validFiles.length === 0) {
      alert("Format berkas harus PDF!");
      return;
    }

    if (activeTab === "merge") {
      setMergeFiles((prev) => [...prev, ...validFiles]);
    } else if (activeTab === "compress") {
      setCompressFile(validFiles[0]);
    } else if (activeTab === "extract") {
      setExtractFile(validFiles[0]);
    } else if (activeTab === "protect") {
      setProtectFile(validFiles[0]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processIncomingFiles(e.dataTransfer.files);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processIncomingFiles(e.target.files);
    }
  };

  const triggerFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // File Removal Handlers
  const handleRemoveMergeFile = (id: string) => {
    setMergeFiles((prev) => prev.filter((file) => file.id !== id));
  };

  // Reorder Merge List handers (Up/Down)
  const handleMoveFile = (index: number, direction: "up" | "down") => {
    if (direction === "up" && index === 0) return;
    if (direction === "down" && index === mergeFiles.length - 1) return;

    const targetIndex = direction === "up" ? index - 1 : index + 1;
    const reordered = [...mergeFiles];
    const [movedItem] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, movedItem);
    setMergeFiles(reordered);
  };

  // Helper to trigger API request to proxy server
  const sendPdfRequest = async (url: string, formData: FormData) => {
    setStatus("processing");
    setLoadingStep("Menghubungi server PDF...");

    try {
      // Send processing request
      const response = await fetch(url, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Gagal memproses file PDF Anda.");
      }

      const data = await response.json();
      return data;
    } catch (err: any) {
      console.error("API Request Error:", err);
      throw err;
    }
  };

  // Process triggers
  const handleProcessMerge = async () => {
    if (mergeFiles.length < 2) return;

    const formData = new FormData();
    // Add custom processing path of file orders
    const orderString = mergeFiles.map((f) => f.name).join(", ");
    formData.append("reorderPattern", orderString);

    mergeFiles.forEach((item) => {
      formData.append("files", item.file);
    });

    try {
      setLoadingStep("Mengunggah dan menggabungkan berkas PDF...");
      const result = await sendPdfRequest("/api/pdf/merge", formData);
      setSuccessInfo(result);
      setStatus("success");
    } catch (err: any) {
      setErrorMessage(err.message || "Gagal memproses PDF Merge.");
      setStatus("error");
    }
  };

  const handleProcessCompress = async () => {
    if (!compressFile) return;

    const formData = new FormData();
    formData.append("file", compressFile.file);
    formData.append("level", compressionLevel);

    try {
      setLoadingStep(`Mengompres berkas PDF (Level: ${compressionLevel.toUpperCase()})...`);
      const result = await sendPdfRequest("/api/pdf/compress", formData);
      setSuccessInfo(result);
      setStatus("success");
    } catch (err: any) {
      setErrorMessage(err.message || "Gagal mengompres PDF.");
      setStatus("error");
    }
  };

  const handleProcessExtract = async () => {
    if (!extractFile) return;

    const formData = new FormData();
    formData.append("file", extractFile.file);

    try {
      setIsExtracting(true);
      setExtractedText("");
      setErrorMessage("");

      const response = await fetch("/api/pdf/extract", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Gagal memproses file PDF Anda.");
      }

      const result = await response.json();
      setExtractedText(result.text || "Tidak ada teks yang terdeteksi di dokumen PDF ini.");
      setSuccessInfo(result);
    } catch (err: any) {
      console.error("API Request Error:", err);
      setErrorMessage(err.message || "Gagal memproses PDF.");
      setExtractedText(`[GAGAL EKSTRAKSI] ${err.message || "Terjadi kesalahan koneksi atau timeout pada server."}\n\nSilakan coba lagi beberapa saat lagi.`);
    } finally {
      setIsExtracting(false);
    }
  };

  const handleProcessProtect = async () => {
    if (!protectFile || !password) return;

    // Mapping: strong = 1, medium = 2, low = 3
    const levelVal = passwordStrength === "strong" ? "1" : passwordStrength === "medium" ? "2" : "3";

    const formData = new FormData();
    formData.append("file", protectFile.file);
    formData.append("passwordproteksi", password);
    formData.append("level", levelVal);
    formData.append("allowprinting", String(allowPrinting));
    formData.append("allowcopy", String(allowCopy));
    formData.append("allowmodify", String(allowModify));

    try {
      setStatus("processing");
      setLoadingStep("Sedang menghubungi server & memproteksi file PDF...");
      const result = await sendPdfRequest("/api/pdf/protect", formData);
      setSuccessInfo(result);
      setStatus("success");
    } catch (err: any) {
      setErrorMessage(err.message || "Gagal memproteksi PDF.");
      setStatus("error");
    }
  };

  // Helper to trigger direct client side binary download of processing result
  const triggerDownloadResult = () => {
    if (!successInfo || !successInfo.pdfBase64) return;

    try {
      const base64 = successInfo.pdfBase64;
      const bin = window.atob(base64);
      const len = bin.length;
      const arr = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        arr[i] = bin.charCodeAt(i);
      }
      const blob = new Blob([arr], { type: "application/pdf" });
      const downloadUrl = URL.createObjectURL(blob);
      
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = successInfo.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);
    } catch (e: any) {
      alert("Gagal mengunduh berkas: " + e.message);
    }
  };

  // Clean form state to do new processes
  const [isCopying, setIsCopying] = useState<boolean>(false); // Just in case we need extra copy feedback state
  const handleReset = () => {
    setStatus("idle");
    setSuccessInfo(null);
    setErrorMessage("");
    setCopied(false);
    if (activeTab === "compress") setCompressFile(null);
    else if (activeTab === "extract") {
      setExtractFile(null);
      setExtractedText("");
    }
    else if (activeTab === "protect") {
      setProtectFile(null);
      setPassword("");
      setPasswordStrength("medium");
      setAllowPrinting(false);
      setAllowCopy(false);
      setAllowModify(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col justify-between font-sans antialiased">
      {/* Invisible HTML File input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileInputChange}
        className="hidden"
        multiple={activeTab === "merge"}
        accept=".pdf"
      />

      {/* Main Container Area */}
      <div className="max-w-4xl w-full mx-auto px-4 py-8 lg:py-12 flex-grow flex flex-col justify-center">
        
        {/* Top Branding Pill */}
        <div className="flex justify-center mb-5">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-sky-100 shadow-xs">
            <span className="p-1 rounded-full bg-sky-50 text-sky-600 block">
              <Layers className="h-3.5 w-3.5" />
            </span>
            <span className="text-xs font-semibold text-sky-950 tracking-wide font-sans">
              PDF Manipulation Client
            </span>
          </div>
        </div>

        {/* Title and Header Banner block */}
        <div className="text-center mb-8 max-w-2xl mx-auto">
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-sky-950 mb-3">
            Olah PDF dengan mudah
          </h1>
          <p className="text-sm md:text-base text-slate-500 leading-relaxed font-sans">
            Gabungkan, kompres, atau ekstrak isi PDF Anda. Setiap fitur terpisah pada tab masing-masing dan diproses di server melalui API.
          </p>
        </div>

        {/* Tab Selection Capsule Switcher */}
        <div className="flex justify-center mb-8">
          <div className="inline-flex items-center bg-white/85 p-1 rounded-2xl border border-sky-100 shadow-md max-w-full overflow-x-auto no-scrollbar scroll-smooth">
            <button
              id="tab-merge"
              onClick={() => { setActiveTab("merge"); handleReset(); }}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs md:text-sm font-semibold transition duration-250 shrink-0 ${
                activeTab === "merge"
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-sky-600 hover:bg-sky-50/40"
              }`}
            >
              <Layers className="h-4 w-4" />
              <span>Merge PDF</span>
            </button>

            <button
              id="tab-compress"
              onClick={() => { setActiveTab("compress"); handleReset(); }}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs md:text-sm font-semibold transition duration-250 shrink-0 ${
                activeTab === "compress"
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-sky-600 hover:bg-sky-50/40"
              }`}
            >
              <Minimize2 className="h-4 w-4" />
              <span>Compress PDF</span>
            </button>

            <button
              id="tab-extract"
              onClick={() => { setActiveTab("extract"); handleReset(); }}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs md:text-sm font-semibold transition duration-250 shrink-0 ${
                activeTab === "extract"
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-sky-600 hover:bg-sky-50/40"
              }`}
            >
              <FileText className="h-4 w-4" />
              <span>Extract isi PDF</span>
            </button>

            <button
              id="tab-protect"
              onClick={() => { setActiveTab("protect"); handleReset(); }}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs md:text-sm font-semibold transition duration-250 shrink-0 ${
                activeTab === "protect"
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-sky-600 hover:bg-sky-50/40"
              }`}
            >
              <Lock className="h-4 w-4" />
              <span>Protect PDF</span>
            </button>
          </div>
        </div>

        {/* Dynamic Card Container for Active PDF action */}
        <div className={`bg-white border border-sky-100 rounded-3xl p-6 md:p-8 shadow-xl w-full mx-auto transition-all duration-300 ${activeTab === "extract" ? "max-w-5xl" : "max-w-3xl"}`}>
          
          <AnimatePresence mode="wait">
            
            {/* 1. Normal Workspace state */}
            {status === "idle" && (
              <motion.div
                key={`${activeTab}-workspace`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                
                {activeTab === "extract" ? (
                  /* --------------------- SPECIAL SPLIT-SCREEN LAYOUT FOR EXTRACT TAB --------------------- */
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
                    
                    {/* Left Panel: Upload Zone & Metadata (Span 5) */}
                    <div className="md:col-span-5 flex flex-col justify-between space-y-6">
                      <div className="space-y-6">
                        {/* Title banner */}
                        <div className="flex gap-4 items-start">
                          <div className="p-3.5 rounded-2xl bg-sky-50 text-sky-600 block">
                            <FileText className="h-6 w-6" />
                          </div>
                          <div>
                            <h2 className="text-lg font-bold text-sky-950">Extract isi PDF</h2>
                            <p className="text-slate-400 text-xs mt-1 leading-relaxed">
                              Unggah berkas PDF tunggal Anda untuk mengambil semua teks mentahnya secara instan.
                            </p>
                          </div>
                        </div>

                        {/* Interactive Drop area / selector */}
                        {!extractFile ? (
                          <div
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            onClick={triggerFileInput}
                            className={`border-dashed border-2 rounded-2xl p-6 md:p-8 cursor-pointer flex flex-col items-center justify-center transition duration-200 min-h-[220px] ${
                              isDragging
                                ? "border-sky-500 bg-sky-50/50"
                                : "border-sky-200 bg-white hover:bg-sky-50/20"
                            }`}
                          >
                            <CloudUpload className="h-10 w-10 text-sky-500 mb-3 animate-bounce" />
                            <p className="text-slate-700 font-semibold text-center text-xs md:text-sm">
                              Tarik & lepas file PDF di sini
                            </p>
                            <p className="text-slate-400 text-[11px] mt-1 text-center font-normal">
                              atau klik untuk memilih file PDF
                            </p>
                            <span className="mt-3 px-2 py-0.5 rounded text-slate-400 text-[10px] font-mono bg-slate-50 border border-slate-100 uppercase tracking-wide">
                              Format: PDF saja
                            </span>
                          </div>
                        ) : (
                          <div className="p-4 rounded-2xl bg-sky-50/40 border border-sky-100/30 space-y-4">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <File className="h-8 w-8 text-sky-600 shrink-0" />
                                <div className="min-w-0 flex-grow">
                                  <p className="text-xs font-semibold text-slate-800 line-clamp-1" title={extractFile.name}>
                                    {extractFile.name}
                                  </p>
                                  <p className="text-[10px] text-slate-400 mt-0.5 font-mono">
                                    {formatBytes(extractFile.size)}
                                  </p>
                                </div>
                              </div>
                              <button
                                onClick={() => setExtractFile(null)}
                                className="p-1 rounded-full text-slate-400 hover:text-red-400 transition cursor-pointer"
                                title="Hapus berkas"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100 text-[11px] text-emerald-800 leading-relaxed font-semibold">
                              ✓ Berkas berhasil diunggah dan terdeteksi. Tekan tombol "Proses Extract" untuk mulai mengambil teks.
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Main process button */}
                      <div className="pt-2">
                        <button
                          onClick={handleProcessExtract}
                          disabled={!extractFile || isExtracting}
                          className={`w-full py-3.5 rounded-2xl font-bold transition text-sm flex items-center justify-center gap-2 shadow-xs ${
                            extractFile && !isExtracting
                              ? "bg-sky-600 hover:bg-sky-700 text-white cursor-pointer active:scale-99"
                              : "bg-slate-100 text-slate-400 cursor-not-allowed"
                          }`}
                        >
                          {isExtracting ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>Mengekstrak Teks...</span>
                            </>
                          ) : (
                            <>
                              <FileText className="h-4 w-4" />
                              <span>Proses Extract</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Right Panel: Extracted Rich Text Editor & Reader (Span 7) */}
                    <div className="md:col-span-7 flex flex-col bg-slate-50 border border-slate-100 rounded-2xl p-4 md:p-5 min-h-[350px] justify-between">
                      
                      {/* Rich Text Toolbar */}
                      <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                        <span className="text-xs font-bold text-sky-950 uppercase tracking-wider flex items-center gap-2 font-sans">
                          <span className={`h-2.5 w-2.5 rounded-full ${isExtracting ? "bg-amber-500 animate-ping" : extractedText ? "bg-emerald-500" : "bg-slate-300"}`} />
                          Rich Text Extractor
                        </span>

                        {extractedText && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(extractedText);
                                setCopied(true);
                                setTimeout(() => setCopied(false), 2500);
                              }}
                              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                              title="Salin hasil ke clipboard"
                            >
                              {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                              <span>{copied ? "Tersalin!" : "Salin"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const blob = new Blob([extractedText], { type: "text/plain;charset=utf-8" });
                                const url = URL.createObjectURL(blob);
                                const link = document.createElement("a");
                                link.href = url;
                                link.download = `extracted_text_${extractFile ? extractFile.name.replace(".pdf", "") : "hasil"}.txt`;
                                link.click();
                                URL.revokeObjectURL(url);
                              }}
                              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                              title="Download hasil sebagai .txt"
                            >
                              <FileDown className="h-3 w-3" />
                              <span>Unduh .txt</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Content Area */}
                      <div className="flex-grow my-4 flex flex-col justify-center">
                        {isExtracting ? (
                          <div className="text-center py-12 px-6 flex flex-col items-center justify-center space-y-4">
                            <Loader2 className="h-10 w-10 text-sky-600 animate-spin" />
                            <div className="space-y-1">
                              <h4 className="text-xs font-bold text-sky-950">Mengekstrak Dokumen...</h4>
                              <p className="text-[11px] text-slate-400 max-w-[240px] mx-auto leading-relaxed">
                                Mohon tunggu sebentar, kami sedang memproses isi berkas PDF Anda dan merubahnya menjadi format teks yang dapat diedit.
                              </p>
                            </div>
                          </div>
                        ) : extractedText ? (
                          <textarea
                            value={extractedText}
                            onChange={(e) => setExtractedText(e.target.value)}
                            className="w-full flex-grow p-4 bg-white border border-slate-200/60 rounded-xl text-xs md:text-sm text-slate-700 font-mono focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 overflow-y-auto leading-relaxed h-[280px] md:h-[340px] resize-none"
                            placeholder="Edit atau ubah hasil ekstraksi teks langsung di sini..."
                          />
                        ) : (
                          <div className="text-center py-12 px-4 flex flex-col items-center">
                            <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                              <FileText className="h-6 w-6" />
                            </div>
                            <h4 className="text-xs font-bold text-slate-600">Hasil Teks Kosong</h4>
                            <p className="text-[11px] text-slate-400 mt-1.5 max-w-[220px] mx-auto text-center leading-normal">
                              Teks yang diekstrak akan muncul secara interaktif di panel ini setelah Anda menyelesaikan proses unggah berkas PDF.
                            </p>
                          </div>
                        )}
                      </div>

                      {extractedText && !isExtracting && (
                        <div className="pt-2 border-t border-slate-200/60 flex justify-between text-[10px] text-slate-400 font-mono mt-2">
                          <span>Estimasi: {extractedText.split(/\s+/).filter(Boolean).length} Kata</span>
                          <span>Jumlah Karakter: {extractedText.length}</span>
                        </div>
                      )}
                    </div>

                  </div>
                ) : (
                  /* --------------------- STANDARD SECTIONS FOR MERGE, COMPRESS, PROTECT --------------------- */
                  <>
                    {/* Panel Title banner description */}
                    <div className="flex gap-4 items-start">
                      <div className="p-3.5 rounded-2xl bg-sky-50 text-sky-600 block">
                        {activeTab === "merge" && <Layers className="h-6 w-6" />}
                        {activeTab === "compress" && <Minimize2 className="h-6 w-6" />}
                        {activeTab === "protect" && <Lock className="h-6 w-6" />}
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-sky-950 capitalize">
                          {activeTab === "merge" && "Merge PDF"}
                          {activeTab === "compress" && "Compress PDF"}
                          {activeTab === "protect" && "Protect PDF Baru"}
                        </h2>
                        <p className="text-slate-400 text-sm mt-1">
                          {activeTab === "merge" && "Gabungkan beberapa PDF jadi satu file."}
                          {activeTab === "compress" && "Kurangi ukuran file PDF dengan visual kompresi dinamis."}
                          {activeTab === "protect" && "Semprotkan enkripsi pelindung kata sandi pada file PDF sensitif."}
                        </p>
                      </div>
                    </div>

                    {/* Dropzone Container Panel */}
                    <div
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      onClick={triggerFileInput}
                      className={`border-dashed border-2 rounded-2xl p-8 md:p-12 cursor-pointer flex flex-col items-center justify-center transition duration-200 ${
                        isDragging
                          ? "border-sky-500 bg-sky-50/50"
                          : "border-sky-200 bg-white hover:bg-sky-50/20"
                      }`}
                    >
                      <CloudUpload className="h-12 w-12 text-sky-500 mb-4 animate-bounce" />
                      <p className="text-slate-700 font-semibold text-center text-sm md:text-base">
                        Tarik & lepas file PDF di sini
                      </p>
                      <p className="text-slate-400 text-xs md:text-sm mt-1 text-center font-normal">
                        {activeTab === "merge"
                          ? "atau klik untuk memilih beberapa file PDF sekaligus"
                          : "atau klik untuk memilih satu file PDF"}
                      </p>
                      <span className="mt-3 px-3 py-1 rounded-md text-slate-400 text-[11px] font-mono bg-slate-50 border border-slate-100 uppercase tracking-wider">
                        Format: PDF saja (Maks 30MB)
                      </span>
                    </div>

                    {/* Listing PDFs / File indicators context depending on active Tab */}
                    
                    {/* Active Section: Merge File List with Drag controls / position ordering */}
                    {activeTab === "merge" && mergeFiles.length > 0 && (
                      <div className="space-y-3">
                        <div className="flex justify-between items-center px-1">
                          <span className="text-sm font-semibold text-sky-950">
                            Berkas terpilih ({mergeFiles.length})
                          </span>
                          <button 
                            onClick={() => setMergeFiles([])}
                            className="text-xs font-semibold text-red-500 hover:text-red-600 transition"
                          >
                            Hapus Semua
                          </button>
                        </div>
                        
                        <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl max-h-60 overflow-y-auto bg-slate-50/50 p-2 space-y-1.5 shadow-inner">
                          {mergeFiles.map((file, idx) => (
                            <div 
                              key={file.id} 
                              className="flex items-center justify-between p-3 bg-white border border-slate-100 rounded-xl shadow-xs transition hover:border-sky-100 group"
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-grow">
                                <span className="text-xs font-semibold bg-sky-50 text-sky-600 h-6 w-6 rounded-full flex items-center justify-center font-mono">
                                  {idx + 1}
                                </span>
                                <div className="min-w-0 flex-grow">
                                  <p className="text-sm font-medium text-slate-800 truncate" title={file.name}>
                                    {file.name}
                                  </p>
                                  <p className="text-xs text-slate-400 mt-0.5">
                                    {formatBytes(file.size)}
                                  </p>
                                </div>
                              </div>
                              
                              <div className="flex items-center gap-1.5 ml-3">
                                {/* Reorder control keys */}
                                <button
                                  type="button"
                                  onClick={() => handleMoveFile(idx, "up")}
                                  disabled={idx === 0}
                                  className={`p-1.5 rounded-lg border border-slate-100 hover:bg-slate-50 transition cursor-pointer text-slate-500 ${
                                    idx === 0 ? "opacity-30 cursor-not-allowed" : ""
                                  }`}
                                  title="Pindahkan ke atas"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveFile(idx, "down")}
                                  disabled={idx === mergeFiles.length - 1}
                                  className={`p-1.5 rounded-lg border border-slate-100 hover:bg-slate-50 transition cursor-pointer text-slate-500 ${
                                    idx === mergeFiles.length - 1 ? "opacity-30 cursor-not-allowed" : ""
                                  }`}
                                  title="Pindahkan ke bawah"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                
                                {/* Delete single Item */}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveMergeFile(file.id)}
                                  className="p-1.5 rounded-lg border border-red-50 hover:bg-red-50 hover:text-red-500 text-slate-400 transition ml-1 cursor-pointer"
                                  title="Hapus berkas"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Active Section: Compress Form and Slider */}
                    {activeTab === "compress" && compressFile && (
                      <div className="space-y-4 p-4 rounded-2xl bg-sky-50/40 border border-sky-100/30">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <File className="h-8 w-8 text-sky-600" />
                            <div>
                              <p className="text-sm font-semibold text-slate-800 line-clamp-1">
                                {compressFile.name}
                              </p>
                              <p className="text-xs text-slate-400 mt-0.5">
                                {formatBytes(compressFile.size)}
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() => setCompressFile(null)}
                            className="p-1 rounded-full text-slate-400 hover:text-red-400 transition cursor-pointer"
                          >
                            <Trash2 className="h-5 w-5" />
                          </button>
                        </div>

                        {/* Quality Slide controls */}
                        <div className="pt-2 border-t border-slate-100/50">
                          <label className="text-xs font-semibold text-sky-950 uppercase tracking-wider block mb-3">
                            Tingkat Kompresi: {compressionLevel === "low" ? "Rendah (Kualitas Maksimal)" : compressionLevel === "medium" ? "Sedang (Seimbang)" : "Tinggi (Ukuran Minimal)"}
                          </label>
                          
                          {/* Beautiful Dynamic Level Grid Slider */}
                          <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100/80 rounded-xl relative">
                            <button
                              type="button"
                              onClick={() => setCompressionLevel("low")}
                              className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                compressionLevel === "low"
                                  ? "bg-white text-sky-600 shadow-xs"
                                  : "text-slate-500 hover:text-slate-800"
                              }`}
                            >
                              Low (Low)
                            </button>
                            <button
                              type="button"
                              onClick={() => setCompressionLevel("medium")}
                              className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                compressionLevel === "medium"
                                  ? "bg-white text-sky-600 shadow-xs"
                                  : "text-slate-500 hover:text-slate-800"
                              }`}
                            >
                              Medium (Med)
                            </button>
                            <button
                              type="button"
                              onClick={() => setCompressionLevel("high")}
                              className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                compressionLevel === "high"
                                  ? "bg-white text-sky-600 shadow-xs"
                                  : "text-slate-500 hover:text-slate-800"
                              }`}
                            >
                              High (Max)
                            </button>
                          </div>

                          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400 px-1">
                            <span>Penyusutan perkiraan: ~15%</span>
                            <span>~35%</span>
                            <span>~60%</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Active Section: Protect Passwords Form */}
                    {activeTab === "protect" && protectFile && (
                      <div className="space-y-4 p-4 rounded-2xl bg-sky-50/40 border border-sky-100/30">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <File className="h-8 w-8 text-sky-600" />
                            <div>
                              <p className="text-sm font-semibold text-slate-800 line-clamp-1" title={protectFile.name}>
                                {protectFile.name}
                              </p>
                              <p className="text-xs text-slate-400 mt-0.5">
                                {formatBytes(protectFile.size)}
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() => setProtectFile(null)}
                            className="p-1 rounded-full text-slate-400 hover:text-red-400 transition cursor-pointer animate-fade-in"
                            title="Hapus berkas"
                          >
                            <Trash2 className="h-5 w-5" />
                          </button>
                        </div>

                        <div className="pt-2 border-t border-slate-100/50 space-y-4">
                          {/* Password Input */}
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-sky-950 uppercase tracking-wider block">
                              Password PDF
                            </label>
                            <input
                              type={showPassword ? "text" : "password"}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="Masukkan kata sandi baru"
                              className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-700 font-mono"
                            />
                            <div className="flex items-center justify-between px-1">
                              <label className="inline-flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={showPassword}
                                  onChange={() => setShowPassword(!showPassword)}
                                  className="h-4 w-4 text-sky-600 border-slate-200 rounded focus:ring-sky-500 focus:ring-0 cursor-pointer"
                                />
                                <span className="text-xs font-medium text-slate-600">Tampilkan Sandi</span>
                              </label>
                            </div>
                          </div>

                          {/* Level / Strength Slider */}
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-sky-950 uppercase tracking-wider block">
                              Level Password: {passwordStrength === "low" ? "Rendah (Low - 40-bit RC4)" : passwordStrength === "medium" ? "Sedang (Medium - 128-bit AES)" : "Kuat (Strong - 256-bit AES)"}
                            </label>

                            <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100/80 rounded-xl relative">
                              <button
                                type="button"
                                onClick={() => setPasswordStrength("low")}
                                className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                  passwordStrength === "low"
                                    ? "bg-white text-sky-600 shadow-xs"
                                    : "text-slate-500 hover:text-slate-800"
                                }`}
                              >
                                Low
                              </button>
                              <button
                                type="button"
                                onClick={() => setPasswordStrength("medium")}
                                className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                  passwordStrength === "medium"
                                    ? "bg-white text-sky-600 shadow-xs"
                                    : "text-slate-500 hover:text-slate-800"
                                }`}
                              >
                                Medium
                              </button>
                              <button
                                type="button"
                                onClick={() => setPasswordStrength("strong")}
                                className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                  passwordStrength === "strong"
                                    ? "bg-white text-sky-600 shadow-xs"
                                    : "text-slate-500 hover:text-slate-800"
                                }`}
                              >
                                Strong
                              </button>
                            </div>

                            <span className="text-[11px] text-slate-400 font-sans block mt-1 px-1 opacity-70">
                              * Strong tidak di support untuk engine PDF lawas
                            </span>
                          </div>

                          {/* Three Security Permissions Checkboxes */}
                          <div className="pt-2 border-t border-slate-100/50 space-y-2.5">
                            <label className="text-xs font-semibold text-sky-950 uppercase tracking-wider block mb-1">
                              Izin Penggunaan PDF (Hak Akses)
                            </label>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <label className="flex items-center gap-3 p-3 bg-white border border-slate-100 rounded-xl hover:bg-slate-50 transition cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={allowPrinting}
                                  onChange={(e) => setAllowPrinting(e.target.checked)}
                                  className="h-4.5 w-4.5 text-sky-600 border-slate-200 rounded focus:ring-sky-500 cursor-pointer"
                                />
                                <span className="text-xs font-medium text-slate-700">Allow Printing</span>
                              </label>

                              <label className="flex items-center gap-3 p-3 bg-white border border-slate-100 rounded-xl hover:bg-slate-50 transition cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={allowCopy}
                                  onChange={(e) => setAllowCopy(e.target.checked)}
                                  className="h-4.5 w-4.5 text-sky-600 border-slate-200 rounded focus:ring-sky-500 cursor-pointer"
                                />
                                <span className="text-xs font-medium text-slate-700">Allow Copy</span>
                              </label>

                              <label className="flex items-center gap-3 p-3 bg-white border border-slate-100 rounded-xl hover:bg-slate-50 transition cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={allowModify}
                                  onChange={(e) => setAllowModify(e.target.checked)}
                                  className="h-4.5 w-4.5 text-sky-600 border-slate-200 rounded focus:ring-sky-500 cursor-pointer"
                                />
                                <span className="text-xs font-medium text-slate-700">Allow Modify</span>
                              </label>
                            </div>
                          </div>

                        </div>
                      </div>
                    )}

                    {/* Primary Execute Button */}
                    <div>
                      {activeTab === "merge" && (
                        <button
                          onClick={handleProcessMerge}
                          disabled={mergeFiles.length < 2}
                          className={`w-full py-3.5 rounded-2xl font-semibold transition text-sm flex items-center justify-center gap-2 shadow-xs ${
                            mergeFiles.length >= 2
                              ? "bg-sky-600 hover:bg-sky-700 text-white cursor-pointer active:scale-99"
                              : "bg-slate-200 text-slate-400 cursor-not-allowed"
                          }`}
                        >
                          <Layers className="h-4 w-4" />
                          <span>Proses Merge</span>
                        </button>
                      )}

                      {activeTab === "compress" && (
                        <button
                          onClick={handleProcessCompress}
                          disabled={!compressFile}
                          className={`w-full py-3.5 rounded-2xl font-semibold transition text-sm flex items-center justify-center gap-2 shadow-xs ${
                            compressFile
                              ? "bg-sky-600 hover:bg-sky-700 text-white cursor-pointer active:scale-99"
                              : "bg-slate-200 text-slate-400 cursor-not-allowed"
                          }`}
                        >
                          <Minimize2 className="h-4 w-4" />
                          <span>Kompres PDF</span>
                        </button>
                      )}

                      {activeTab === "protect" && (
                        <button
                          onClick={handleProcessProtect}
                          disabled={!protectFile || !password}
                          className={`w-full py-3.5 rounded-2xl font-semibold transition text-sm flex items-center justify-center gap-2 shadow-xs ${
                            protectFile && password
                              ? "bg-sky-600 hover:bg-sky-700 text-white cursor-pointer active:scale-99"
                              : "bg-slate-200 text-slate-400 cursor-not-allowed"
                          }`}
                        >
                          <Lock className="h-4 w-4" />
                          <span>Proteksi PDF</span>
                        </button>
                      )}
                    </div>
                  </>
                )}

              </motion.div>
            )}

            {/* 2. Loading Processing State */}
            {status === "processing" && (
              <motion.div
                key="loading-panel"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="py-12 flex flex-col items-center justify-center text-center space-y-5"
              >
                <div className="relative flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full bg-sky-100/50 animate-ping h-16 w-16 opacity-75"></div>
                  <Loader2 className="h-16 w-16 text-sky-600 animate-spin relative z-10" />
                </div>
                
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-sky-950 font-sans">Sedang Memproses PDF</h3>
                  <p className="text-slate-400 text-sm">{loadingStep}</p>
                </div>

                <div className="p-3.5 rounded-xl bg-orange-50 border border-orange-100 max-w-md">
                  <p className="text-xs text-orange-700 text-left leading-relaxed">
                    <strong>Catatan:</strong> Jika koneksi ke server utama (bsite.net) lambat atau sedang offline, sistem Express otomatis mengalihkan tugas secara cerdas ke mesin internal cadangan lokal untuk efisiensi instan.
                  </p>
                </div>
              </motion.div>
            )}

            {/* 3. Success Result state */}
            {status === "success" && successInfo && (
              <motion.div
                key="success-panel"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="space-y-6"
              >
                <div className="flex flex-col items-center text-center pb-4 border-b border-slate-100">
                  <CheckCircle className="h-14 w-14 text-emerald-500 mb-3 animate-pulse" />
                  <h3 className="text-2xl font-bold text-sky-950 font-sans">Pemrosesan Selesai!</h3>
                  <p className="text-slate-400 text-sm mt-1">Berkas PDF Anda telah berhasil dimanipulasi dengan sukses.</p>
                </div>

                {/* File size stats card */}
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl text-center">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest block">UKURAN AWAL</span>
                    <span className="text-lg font-bold text-slate-700 block mt-1">
                      {formatBytes(successInfo.originalSize)}
                    </span>
                  </div>

                  <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl text-center">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest block">UKURAN BARU</span>
                    <span className="text-lg font-bold text-sky-700 block mt-1">
                      {formatBytes(successInfo.newSize)}
                    </span>
                  </div>

                  <div className="col-span-2 md:col-span-1 bg-emerald-50 border border-emerald-100/30 p-4 rounded-2xl text-center flex flex-col justify-center">
                    <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-widest block font-sans">PENYUSUTAN / PERUBAHAN</span>
                    <span className="text-xl font-black text-emerald-600 block mt-1">
                      {successInfo.newSize < successInfo.originalSize
                        ? `-${Math.round((1 - successInfo.newSize / successInfo.originalSize) * 100)}%`
                        : `${Math.round((successInfo.newSize / successInfo.originalSize) * 100)}%`}
                    </span>
                  </div>
                </div>

                {/* Connection Status notification box */}
                <div className={`p-4 rounded-2xl flex gap-3 text-left ${
                  successInfo.isFallback 
                    ? "bg-amber-50 border border-amber-100 text-amber-800" 
                    : "bg-sky-50 border border-sky-100 text-sky-950"
                }`}>
                  <Info className={`h-5 w-5 shrink-0 mt-0.5 ${successInfo.isFallback ? "text-amber-600" : "text-sky-600"}`} />
                  <div>
                    <h5 className="text-sm font-bold">
                      {successInfo.isFallback 
                        ? "Server Utama Mengalami Kendala (Lokal Digunakan)" 
                        : "Koneksi Berhasil Ke Server Utama"}
                    </h5>
                    <p className="text-xs mt-1 leading-relaxed opacity-90 font-sans">
                      {successInfo.message}
                    </p>
                    {successInfo.isFallback && successInfo.remoteError && (
                      <p className="text-[10px] bg-amber-100 px-2 py-1 rounded-md mt-2 font-mono break-all inline-block">
                        Detail Error: {successInfo.remoteError}
                      </p>
                    )}
                  </div>
                </div>

                {/* Download and reset buttons block */}
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    onClick={triggerDownloadResult}
                    className="flex-grow py-3.5 px-6 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold transition text-sm flex items-center justify-center gap-2 cursor-pointer shadow-md active:scale-99"
                  >
                    <Download className="h-5 w-5" />
                    <span>Download Result PDF</span>
                  </button>

                  <button
                    onClick={handleReset}
                    className="py-3.5 px-6 rounded-2xl border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-slate-800 font-semibold transition text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>Lakukan Proses Baru</span>
                  </button>
                </div>

              </motion.div>
            )}

            {/* 4. Error state */}
            {status === "error" && (
              <motion.div
                key="error-panel"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="space-y-5 text-center py-6"
              >
                <div className="flex flex-col items-center">
                  <AlertCircle className="h-14 w-14 text-red-500 mb-3 animate-pulse" />
                  <h3 className="text-xl font-bold text-red-950 font-sans">Ups, Terjadi Masalah</h3>
                  <p className="text-slate-400 text-sm mt-1">Kami mengalami kendala saat memproses berkas PDF Anda.</p>
                </div>

                <div className="p-4 rounded-2xl bg-red-50 border border-red-100 text-red-800 text-left max-w-md mx-auto">
                  <p className="text-xs font-mono font-bold uppercase tracking-wider text-red-700">Pesan Kesalahan:</p>
                  <p className="text-sm mt-1 leading-relaxed font-sans">{errorMessage}</p>
                </div>

                <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
                  <button
                    onClick={handleReset}
                    className="py-2.5 px-5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold transition text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>Coba Lagi / Setel Ulang</span>
                  </button>
                </div>
              </motion.div>
            )}

          </AnimatePresence>

        </div>

      </div>

      {/* Styled Footer block mirroring standard credit lines */}
      <footer className="py-6 border-t border-slate-100 bg-white/50 text-center">
        <p className="text-slate-400 text-[11px] uppercase tracking-widest font-semibold">
          Diproses di server melalui API - PDF Manipulation Client
        </p>
      </footer>
    </div>
  );
}
