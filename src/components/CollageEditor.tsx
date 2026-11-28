
"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { 
  ChevronLeft, 
  Settings2,
  Plus,
  Trash2,
  PlusCircle,
  Check,
  ChevronDown,
  Palette,
  Square,
  RectangleVertical,
  Instagram,
  Download,
  Loader2,
  GripVertical,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Type,
  ImageIcon,
  X,
  Maximize2,
  LayoutGrid,
  Info,
  AlertTriangle,
  Pencil,
  Move,
  Layers,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Maximize
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { 
  Sheet, 
  SheetContent, 
  SheetHeader,
  SheetTitle,
  SheetDescription
} from "@/components/ui/sheet";
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription
} from "@/components/ui/dialog";
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { 
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Language, translations } from "@/lib/translations";
import { LanguageSelector } from "./LanguageSelector";
import { ThemeToggle } from "./ThemeToggle";
import logo from "@/app/icono.png";
import { cn } from "@/lib/utils";

interface CollageImage {
  id: string;
  url: string;
  sectionId: number;
  crop: { x: number; y: number; width: number; height: number };
  file: File;
  aspectRatio: number; 
  order: number;
}

interface HeaderColumn {
  id: string;
  type: 'text' | 'image';
  content: string; 
  align: 'left' | 'center' | 'right';
  weight: number;
}

interface CellLayout {
  x: number;
  y: number;
  w: number;
  h: number;
}

const ASPECT_RATIOS = [
  { id: '1:1', label: 'square', icon: Square, ratio: 1 },
  { id: '4:5', label: 'portrait45', icon: RectangleVertical, ratio: 4/5 },
  { id: '9:16', label: 'story916', icon: Instagram, ratio: 9/16 }
];

const COLORS = [
  '#ffffff', '#000000', '#f8fafc', '#fee2e2', '#fef3c7', '#ecfdf5', '#eff6ff', '#f5f3ff', '#fdf2f8'
];

const GRADIENTS = [
  { name: 'None', value: 'none' },
  { name: 'Sunrise', value: 'linear-gradient(to bottom, #ff9a9e 0%, #fecfef 100%)' },
  { name: 'Ocean', value: 'linear-gradient(to top, #30cfd0 0%, #330867 100%)' },
  { name: 'Forest', value: 'linear-gradient(to right, #11998e, #38ef7d)' },
  { name: 'Luxury', value: 'linear-gradient(135deg, #232526 0%, #414345 100%)' }
];

const PX_PER_CM_PREVIEW = 20; 
const BASE_EXPORT_WIDTH = 1920;

type EditMode = 'none' | 'adjust' | 'move-image' | 'move-section';

function getMosaicLayout(count: number, sectionRatio: number): CellLayout[] {
  if (count <= 1) return [{ x: 0, y: 0, w: 100, h: 100 }];
  
  let bestCols = 1;
  let bestRows = count;
  let minAspectDiff = Infinity;

  for (let c = 1; c <= count; c++) {
    const r = Math.ceil(count / c);
    const cellW = 100 / c;
    const cellH = 100 / r;
    const cellRatio = (sectionRatio * cellW) / cellH;
    const diff = Math.abs(Math.log(cellRatio / 1)); 
    if (diff < minAspectDiff) {
      minAspectDiff = diff;
      bestCols = c;
      bestRows = r;
    }
  }

  const cellW = 100 / bestCols;
  const cellH = 100 / bestRows;
  const layouts: CellLayout[] = [];
  for (let i = 0; i < count; i++) {
    layouts.push({ 
      x: (i % bestCols) * cellW, 
      y: Math.floor(i / bestCols) * cellH, 
      w: cellW, 
      h: cellH 
    });
  }
  return layouts;
}

export default function CollageEditor() {
  const [mounted, setMounted] = useState(false);
  const [lang, setLang] = useState<Language>('es');
  const t = translations[lang];
  const { toast } = useToast();
  const router = useRouter();
  const previewRef = useRef<HTMLDivElement>(null);

  const [showConfig, setShowConfig] = useState(true);
  const [aspectRatio, setAspectRatio] = useState(ASPECT_RATIOS[0]);
  const [hasHeader, setHasHeader] = useState(false);
  const [numSections, setNumSections] = useState(1);
  const [editMode, setEditMode] = useState<EditMode>('none');
  
  const [headerHeight, setHeaderHeight] = useState(12);
  const [headerColumns, setHeaderColumns] = useState<HeaderColumn[]>([]);
  const [sectionSplits, setSectionSplits] = useState<number[]>(new Array(10).fill(50)); 
  const [images, setImages] = useState<CollageImage[]>([]);
  const [activeSection, setActiveSection] = useState(1);
  const [spacing, setSpacing] = useState(0.1); 
  const [bgColor, setBgColor] = useState('#ffffff');
  const [activeGradient, setActiveGradient] = useState('none');
  
  const [adjustingImageId, setAdjustingImageId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [isDraggingSplitter, setIsDraggingSplitter] = useState<number | null>(null);
  const [isDraggingHeaderColSplitter, setIsDraggingHeaderColSplitter] = useState<number | null>(null);
  const [isDraggingHeaderHeightSplitter, setIsDraggingHeaderHeightSplitter] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);

  // Drag states for images and crop
  const [draggingImageId, setDraggingImageId] = useState<string | null>(null);
  const [isDraggingCrop, setIsDraggingCrop] = useState(false);
  const [cropDragType, setCropDragType] = useState<'move' | 'nw' | 'ne' | 'sw' | 'se' | null>(null);
  const [dragStartPos, setDragStartPos] = useState({ x: 0, y: 0 });
  const [initialCrop, setInitialCrop] = useState({ x: 0, y: 0, width: 0, height: 0 });

  useEffect(() => {
    setMounted(true);
    const savedLang = localStorage.getItem('pref-lang') as Language;
    if (savedLang === 'en' || savedLang === 'es') setLang(savedLang);
  }, []);

  useEffect(() => {
    if (isMenuOpen) {
      window.history.pushState({ menuOpen: true }, '');
    }
    const handlePopState = (e: PopStateEvent) => {
      if (isMenuOpen) setIsMenuOpen(false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isMenuOpen]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (images.length > 0 || (hasHeader && headerColumns.some(c => c.content))) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [images, hasHeader, headerColumns]);

  const handleHomeClick = () => {
    if (images.length > 0 || (hasHeader && headerColumns.some(c => c.content))) {
      setShowExitConfirm(true);
    } else {
      router.push('/');
    }
  };

  const startProject = () => {
    setShowConfig(false);
    if (hasHeader && headerColumns.length === 0) {
      setHeaderColumns([
        { id: Math.random().toString(36).substring(2, 9), type: 'text', content: 'TITULO COLLAGE', align: 'center', weight: 100 }
      ]);
    }
  };

  const handleAddImages = async (e: React.ChangeEvent<HTMLInputElement>, sectionId: number) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    const sectionImages = images.filter(img => img.sectionId === sectionId);
    let nextOrder = sectionImages.length > 0 ? Math.max(...sectionImages.map(i => i.order)) + 1 : 0;

    const newImgs: CollageImage[] = await Promise.all(files.map(async file => {
      const url = URL.createObjectURL(file);
      const img = new window.Image();
      img.src = url;
      await new Promise(r => img.onload = r);
      return {
        id: Math.random().toString(36).substring(2, 9),
        url, file, sectionId, 
        crop: { x: 0, y: 0, width: 100, height: 100 },
        aspectRatio: img.width / img.height,
        order: nextOrder++
      };
    }));
    setImages(prev => [...prev, ...newImgs]);
    setActiveSection(sectionId);
    e.target.value = '';
  };

  const updateImageCrop = (id: string, updates: Partial<CollageImage['crop']>) => {
    setImages(prev => prev.map(img => img.id === id ? { ...img, crop: { ...img.crop, ...updates } } : img));
  };

  const autoFillSection = (sectionId: number, layouts: CellLayout[], sectionW: number, sectionH: number) => {
    const sectionImages = images.filter(img => img.sectionId === sectionId).sort((a,b) => a.order - b.order);
    const updatedImages = images.map(img => {
      if (img.sectionId !== sectionId) return img;
      const idx = sectionImages.findIndex(si => si.id === img.id);
      if (idx === -1) return img;
      const layout = layouts[idx];
      const cellRatio = ((layout.w / 100) * sectionW) / ((layout.h / 100) * sectionH);
      
      let newW = 100;
      let newH = 100;
      let newX = 0;
      let newY = 0;

      if (img.aspectRatio > cellRatio) {
        newW = (cellRatio / img.aspectRatio) * 100;
        newX = (100 - newW) / 2;
      } else {
        newH = (img.aspectRatio / cellRatio) * 100;
        newY = (100 - newH) / 2;
      }

      return { ...img, crop: { x: newX, y: newY, width: newW, height: newH } };
    });
    setImages(updatedImages);
  };

  const sectionsLayout = useMemo(() => {
    const layout = [];
    const baseTop = hasHeader ? headerHeight : 0;
    const availableH = 100 - baseTop;
    if (numSections === 1) {
      layout.push({ id: 1, top: baseTop, height: availableH });
    } else {
      let currentTop = baseTop;
      const totalShares = sectionSplits.slice(0, numSections).reduce((a, b) => a + b, 0);
      for (let i = 0; i < numSections; i++) {
        const share = sectionSplits[i] || 50;
        const hPercent = (share / totalShares) * availableH;
        layout.push({ id: i + 1, top: currentTop, height: hPercent });
        currentTop += hPercent;
      }
    }
    return layout;
  }, [hasHeader, headerHeight, numSections, sectionSplits]);

  const handleGlobalMouseMove = (e: React.MouseEvent) => {
    if (!previewRef.current) return;
    const rect = previewRef.current.getBoundingClientRect();
    
    if (isDraggingCrop && adjustingImageId) {
      const container = document.getElementById('crop-container')?.getBoundingClientRect();
      if (!container) return;
      
      const dx = ((e.clientX - dragStartPos.x) / container.width) * 100;
      const dy = ((e.clientY - dragStartPos.y) / container.height) * 100;
      
      let next = { ...initialCrop };
      if (cropDragType === 'move') {
        next.x = Math.min(Math.max(0, initialCrop.x + dx), 100 - initialCrop.width);
        next.y = Math.min(Math.max(0, initialCrop.y + dy), 100 - initialCrop.height);
      } else if (cropDragType) {
        if (cropDragType.includes('n')) {
          const newY = Math.max(0, Math.min(initialCrop.y + dy, initialCrop.y + initialCrop.height - 5));
          next.height = initialCrop.height - (newY - initialCrop.y); next.y = newY;
        }
        if (cropDragType.includes('s')) next.height = Math.max(5, Math.min(initialCrop.height + dy, 100 - initialCrop.y));
        if (cropDragType.includes('w')) {
          const newX = Math.max(0, Math.min(initialCrop.x + dx, initialCrop.x + initialCrop.width - 5));
          next.width = initialCrop.width - (newX - initialCrop.x); next.x = newX;
        }
        if (cropDragType.includes('e')) next.width = Math.max(5, Math.min(initialCrop.width + dx, 100 - initialCrop.x));
      }
      updateImageCrop(adjustingImageId, next);
      return;
    }

    if (isDraggingHeaderHeightSplitter) {
      const mouseY = e.clientY - rect.top;
      const mouseYPercent = Math.max(5, Math.min(40, (mouseY / rect.height) * 100));
      setHeaderHeight(mouseYPercent);
      return;
    }
    if (isDraggingSplitter !== null) {
      const mouseY = e.clientY - rect.top;
      const mouseYPercent = (mouseY / rect.height) * 100;
      const baseTop = hasHeader ? headerHeight : 0;
      if (mouseYPercent <= baseTop || mouseYPercent >= 100) return;
      const h1_start = sectionsLayout[isDraggingSplitter].top;
      const h2_end = sectionsLayout[isDraggingSplitter + 1].top + sectionsLayout[isDraggingSplitter + 1].height;
      const totalSplitAreaH = h2_end - h1_start;
      const dragPosInArea = mouseYPercent - h1_start;
      const ratio = Math.max(0.1, Math.min(0.9, dragPosInArea / totalSplitAreaH));
      const pairTotalShare = sectionSplits[isDraggingSplitter] + sectionSplits[isDraggingSplitter + 1];
      const newSplits = [...sectionSplits];
      newSplits[isDraggingSplitter] = pairTotalShare * ratio;
      newSplits[isDraggingSplitter + 1] = pairTotalShare * (1 - ratio);
      setSectionSplits(newSplits);
      return;
    }
    if (isDraggingHeaderColSplitter !== null) {
      const mouseX = e.clientX - rect.left;
      const mouseXPercent = (mouseX / rect.width) * 100;
      const col1 = headerColumns[isDraggingHeaderColSplitter];
      const col2 = headerColumns[isDraggingHeaderColSplitter + 1];
      let col1Start = 0;
      for (let i = 0; i < isDraggingHeaderColSplitter; i++) col1Start += headerColumns[i].weight;
      const totalWeightPair = col1.weight + col2.weight;
      const dragPosInPair = mouseXPercent - col1Start;
      const ratio = Math.max(0.1, Math.min(0.9, dragPosInPair / totalWeightPair));
      const newCols = [...headerColumns];
      newCols[isDraggingHeaderColSplitter].weight = totalWeightPair * ratio;
      newCols[isDraggingHeaderColSplitter + 1].weight = totalWeightPair * (1 - ratio);
      setHeaderColumns(newCols);
      return;
    }
  };

  const handleGlobalMouseUp = () => {
    setIsDraggingSplitter(null);
    setIsDraggingHeaderColSplitter(null);
    setIsDraggingHeaderHeightSplitter(false);
    setIsDraggingCrop(false);
    setCropDragType(null);
  };

  const moveSection = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= numSections) return;

    // Swap splits
    const newSplits = [...sectionSplits];
    const tempSplit = newSplits[index];
    newSplits[index] = newSplits[targetIdx];
    newSplits[targetIdx] = tempSplit;
    setSectionSplits(newSplits);

    // Swap image section assignments
    const idA = index + 1;
    const idB = targetIdx + 1;
    setImages(prev => prev.map(img => {
      if (img.sectionId === idA) return { ...img, sectionId: idB };
      if (img.sectionId === idB) return { ...img, sectionId: idA };
      return img;
    }));
  };

  const handleImageDragStart = (e: React.DragEvent, id: string) => {
    if (editMode !== 'move-image') return;
    setDraggingImageId(id);
    e.dataTransfer.setData('text/plain', id);
  };

  const handleImageDrop = (e: React.DragEvent, targetSectionId: number) => {
    if (editMode !== 'move-image' || !draggingImageId) return;
    e.preventDefault();
    
    setImages(prev => prev.map(img => {
      if (img.id === draggingImageId) {
        return { ...img, sectionId: targetSectionId, order: Date.now() }; 
      }
      return img;
    }));
    setDraggingImageId(null);
  };

  const handleExport = async () => {
    if (images.length === 0 && !hasHeader) return;
    setIsExporting(true);
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const baseW = BASE_EXPORT_WIDTH; 
      const baseH = baseW / aspectRatio.ratio;
      canvas.width = baseW;
      canvas.height = baseH;
      const scale = baseW / 450; 
      const pad = (spacing * PX_PER_CM_PREVIEW) * scale;
      
      if (activeGradient !== 'none') {
        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        if (activeGradient.includes('#ff9a9e')) { grad.addColorStop(0, '#ff9a9e'); grad.addColorStop(1, '#fecfef'); }
        else if (activeGradient.includes('#30cfd0')) { grad.addColorStop(0, '#30cfd0'); grad.addColorStop(1, '#330867'); }
        else if (activeGradient.includes('#11998e')) { grad.addColorStop(0, '#11998e'); grad.addColorStop(1, '#38ef7d'); }
        else if (activeGradient.includes('#232526')) { grad.addColorStop(0, '#232526'); grad.addColorStop(1, '#414345'); }
        ctx.fillStyle = grad;
      } else { ctx.fillStyle = bgColor; }
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (hasHeader) {
        const hHeight = (headerHeight / 100) * canvas.height;
        let currentX = 0;
        for (const col of headerColumns) {
          const colW = (col.weight / 100) * canvas.width;
          const centerX = currentX + (colW / 2);
          const leftX = currentX + (20 * scale);
          const rightX = currentX + colW - (20 * scale);
          const drawX = col.align === 'left' ? leftX : col.align === 'right' ? rightX : centerX;
          if (col.type === 'text' && col.content) {
            ctx.fillStyle = (bgColor === '#000000' || activeGradient.includes('#232526')) ? 'white' : 'black';
            ctx.font = `bold ${32 * scale}px sans-serif`;
            ctx.textAlign = col.align;
            ctx.textBaseline = 'middle';
            ctx.fillText(col.content.toUpperCase(), drawX, hHeight / 2);
          } else if (col.type === 'image' && col.content) {
            const hImg = new window.Image();
            hImg.src = col.content;
            await new Promise(r => hImg.onload = r);
            const maxH = hHeight * 0.7;
            const aspect = hImg.width / hImg.height;
            const drawH = Math.min(maxH, colW / aspect);
            const drawW = drawH * aspect;
            const imgX = col.align === 'left' ? leftX : col.align === 'right' ? rightX - drawW : centerX - (drawW / 2);
            ctx.drawImage(hImg, imgX, (hHeight - drawH) / 2, drawW, drawH);
          }
          currentX += colW;
        }
      }

      for (const section of sectionsLayout) {
        const sImgs = images.filter(img => img.sectionId === section.id).sort((a,b) => a.order - b.order);
        if (sImgs.length === 0) continue;
        const sTop = (section.top / 100) * canvas.height;
        const sHeight = (section.height / 100) * canvas.height;
        const sWidth = canvas.width;
        const sRatio = sWidth / sHeight;
        const mosaic = getMosaicLayout(sImgs.length, sRatio);
        for (let i = 0; i < sImgs.length; i++) {
          const imgData = sImgs[i];
          const layout = mosaic[i];
          const cellX = (layout.x / 100) * sWidth + pad;
          const cellY = sTop + (layout.y / 100) * sHeight + pad;
          const cellW = (layout.w / 100) * sWidth - (pad * 2);
          const cellH = (layout.h / 100) * sHeight - (pad * 2);
          
          const img = new window.Image();
          img.src = imgData.url;
          await new Promise(r => img.onload = r);
          
          ctx.save();
          ctx.beginPath();
          ctx.rect(cellX, cellY, cellW, cellH);
          ctx.clip();

          const sx = (imgData.crop.x / 100) * img.width;
          const sy = (imgData.crop.y / 100) * img.height;
          const sw = (imgData.crop.width / 100) * img.width;
          const sh = (imgData.crop.height / 100) * img.height;

          ctx.drawImage(img, sx, sy, sw, sh, cellX, cellY, cellW, cellH);
          ctx.restore();
        }
      }
      const link = document.createElement('a');
      link.download = `CollageRapido_${Date.now()}.jpg`;
      link.href = canvas.toDataURL('image/jpeg', 0.95);
      link.click();
    } catch (e) { console.error(e); } 
    finally { setIsExporting(false); }
  };

  const renderSidebarControls = () => (
    <div className="space-y-6 p-4">
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Square className="h-4 w-4 text-primary" />
          <h2 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t.format}</h2>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {ASPECT_RATIOS.map(item => (
            <Button 
              key={item.id} variant={aspectRatio.id === item.id ? 'default' : 'outline'} className="h-14 flex-col gap-1 rounded-xl shadow-sm" onClick={() => setAspectRatio(item)}>
              <item.icon className="h-4 w-4" />
              <span className="text-[8px] font-black uppercase">{t[item.label as keyof typeof t]}</span>
            </Button>
          ))}
        </div>
      </div>
      <Separator />
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2"><AlignLeft className="h-4 w-4 text-primary" /><h2 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t.header}</h2></div>
          <Switch checked={hasHeader} onCheckedChange={setHasHeader} />
        </div>
        {hasHeader && (
          <div className="space-y-3 bg-muted/50 p-3 rounded-xl shadow-inner border border-border/50">
             <div className="space-y-1"><Label className="text-[9px] font-black uppercase text-muted-foreground">Altura Cabecera</Label><Slider value={[headerHeight]} onValueChange={v => setHeaderHeight(v[0])} min={5} max={40} /></div>
             {headerColumns.map((col) => (
                <div key={col.id} className="p-2 bg-background rounded-lg border border-border shadow-sm space-y-2 relative group">
                   <button onClick={() => setHeaderColumns(prev => prev.filter(c => c.id !== col.id))} className="absolute -top-1 -right-1 w-4 h-4 bg-destructive text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"><X className="h-2 w-2"/></button>
                   <div className="flex items-center justify-between gap-2">
                      <div className="flex gap-1 bg-muted p-0.5 rounded-md">
                        <Button size="icon" variant={col.type === 'text' ? 'default' : 'ghost'} className="h-6 w-6 rounded-sm" onClick={() => setHeaderColumns(prev => prev.map(c => c.id === col.id ? {...c, type: 'text', content: 'TEXTO'} : c))}><Type className="h-3 w-3"/></Button>
                        <Button size="icon" variant={col.type === 'image' ? 'default' : 'ghost'} className="h-6 w-6 rounded-sm" onClick={() => setHeaderColumns(prev => prev.map(c => c.id === col.id ? {...c, type: 'image', content: ''} : c))}><ImageIcon className="h-3 w-3"/></Button>
                      </div>
                      <div className="flex gap-1">
                        <Button size="icon" variant={col.align === 'left' ? 'secondary' : 'ghost'} className="h-5 w-5" onClick={() => setHeaderColumns(prev => prev.map(c => c.id === col.id ? {...c, align: 'left'} : c))}><AlignLeft className="h-2.5 w-2.5"/></Button>
                        <Button size="icon" variant={col.align === 'center' ? 'secondary' : 'ghost'} className="h-5 w-5" onClick={() => setHeaderColumns(prev => prev.map(c => c.id === col.id ? {...c, align: 'center'} : c))}><AlignCenter className="h-2.5 w-2.5"/></Button>
                        <Button size="icon" variant={col.align === 'right' ? 'secondary' : 'ghost'} className="h-5 w-5" onClick={() => setHeaderColumns(prev => prev.map(c => c.id === col.id ? {...c, align: 'right'} : c))}><AlignRight className="h-2.5 w-2.5"/></Button>
                      </div>
                   </div>
                   {col.type === 'text' ? (
                     <Input placeholder="Texto..." value={col.content} onChange={e => setHeaderColumns(prev => prev.map(c => c.id === col.id ? {...c, content: e.target.value} : c))} className="h-7 text-[10px] font-bold" />
                   ) : (
                     <div className="space-y-2">
                       {col.content ? (
                         <div className="relative w-full aspect-video rounded border overflow-hidden bg-muted shadow-inner"><img src={col.content} className="w-full h-full object-contain" alt="H" /><button className="absolute top-1 right-1 h-5 w-5 bg-destructive text-white rounded-full flex items-center justify-center shadow-md" onClick={() => setHeaderColumns(prev => prev.map(c => c.id === col.id ? {...c, content: ''} : c))}><X className="h-3 w-3"/></button></div>
                       ) : (
                         <Button variant="outline" className="w-full h-7 text-[9px] font-black border-dashed rounded-lg shadow-sm" onClick={() => document.getElementById(`header-img-${col.id}`)?.click()}>Subir Logo</Button>
                       )}
                       <input type="file" id={`header-img-${col.id}`} accept="image/*" className="hidden" onChange={(e) => {
                         const file = e.target.files?.[0];
                         if (file) setHeaderColumns(prev => prev.map(c => c.id === col.id ? {...c, content: URL.createObjectURL(file)} : c));
                       }} />
                     </div>
                   )}
                </div>
             ))}
             <Button variant="outline" className="w-full h-8 text-[9px] font-black border-dashed gap-1 rounded-xl shadow-sm" onClick={() => setHeaderColumns(prev => [...prev, { id: Math.random().toString(36).substring(2,9), type: 'text', content: 'Nuevo', align: 'center', weight: 100 / (prev.length + 1) }])}><Plus className="h-3 w-3" />Añadir Columna</Button>
          </div>
        )}
      </div>
      <Separator />
      <div className="space-y-4">
        <div className="flex items-center gap-2"><GripVertical className="h-4 w-4 text-primary" /><h2 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t.sections}</h2></div>
        <Select value={numSections.toString()} onValueChange={v => setNumSections(parseInt(v))}>
          <SelectTrigger className="h-10 font-bold rounded-xl bg-card border-2 shadow-sm"><SelectValue /></SelectTrigger>
          <SelectContent className="z-[1001]">{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <SelectItem key={n} value={n.toString()} className="font-bold">{n} Secciones</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <Separator />
      <div className="space-y-4">
        <div className="flex items-center gap-2"><Palette className="h-4 w-4 text-primary" /><h2 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t.background}</h2></div>
        <div className="flex flex-wrap gap-2">
          {COLORS.map(c => (
            <button key={c} className={cn("w-6 h-6 rounded-full border border-border shadow-sm transition-all active:scale-90", bgColor === c && "ring-2 ring-primary")} style={{ backgroundColor: c }} onClick={() => { setBgColor(c); setActiveGradient('none'); }} />
          ))}
        </div>
        <Select value={activeGradient} onValueChange={setActiveGradient}>
          <SelectTrigger className="h-10 font-bold rounded-xl bg-card border-2 shadow-sm"><SelectValue placeholder="Degradados" /></SelectTrigger>
          <SelectContent className="z-[1001]">{GRADIENTS.map(g => <SelectItem key={g.name} value={g.value} className="font-bold">{g.name}</SelectItem>)}</SelectContent>
        </Select>
        <div className="space-y-2 pt-2">
          <div className="flex justify-between"><Label className="text-[9px] font-black uppercase text-muted-foreground">{t.spacing}</Label><span className="text-[10px] font-bold">{spacing} cm</span></div>
          <Slider value={[spacing]} onValueChange={v => setSpacing(v[0])} min={0} max={1} step={0.05} />
        </div>
      </div>
      <Separator />
      <Collapsible open={isInfoOpen} onOpenChange={setIsInfoOpen}>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="w-full flex items-center justify-between p-4 bg-primary/5 hover:bg-primary/10 rounded-xl transition-all shadow-sm">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-primary" />
              <span className="text-[10px] font-black uppercase tracking-widest text-primary">{isInfoOpen ? t.closeInfo : t.learnMore}</span>
            </div>
            <ChevronDown className={cn("h-4 w-4 text-primary transition-transform", isInfoOpen ? "rotate-180" : "rotate-0")} />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-4 pt-4 text-left">
          <div className="space-y-1">
            <h3 className="text-[10px] font-black text-foreground uppercase">{t.collageSeoTitle}</h3>
            <p className="text-[10px] text-muted-foreground font-medium leading-tight">{t.collageSeoIntro}</p>
          </div>
          <div className="grid gap-2">
            <div className="p-2 bg-muted/50 border rounded-lg shadow-inner"><p className="text-[9px] text-muted-foreground leading-tight">{t.collageSeoFeature1}</p></div>
            <div className="p-2 bg-muted/50 border rounded-lg shadow-inner"><p className="text-[9px] text-muted-foreground leading-tight">{t.collageSeoFeature2}</p></div>
            <div className="p-2 bg-muted/50 border rounded-lg shadow-inner"><p className="text-[9px] text-muted-foreground leading-tight">{t.collageSeoFeature3}</p></div>
            <div className="p-2 bg-muted/50 border rounded-lg shadow-inner"><p className="text-[9px] text-muted-foreground leading-tight">{t.collageSeoFeature4}</p></div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );

  const renderModeToolbar = () => (
    <div className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-md border-t-2 border-border p-3 px-6 flex items-center justify-between z-[100] shadow-[0_-10px_40px_-10px_rgba(0,0,0,0.15)]">
      <div className="flex-1 flex justify-center gap-2 md:gap-8">
        <Button 
          variant={editMode === 'adjust' ? 'default' : 'ghost'} 
          className="flex-col h-14 w-20 md:w-32 gap-1 rounded-2xl transition-all shadow-sm active:scale-95"
          onClick={() => setEditMode(editMode === 'adjust' ? 'none' : 'adjust')}
        >
          <Pencil className="h-5 w-5" />
          <span className="text-[8px] font-black uppercase tracking-tighter">Ajustar</span>
        </Button>
        <Button 
          variant={editMode === 'move-image' ? 'default' : 'ghost'} 
          className="flex-col h-14 w-20 md:w-32 gap-1 rounded-2xl transition-all shadow-sm active:scale-95"
          onClick={() => setEditMode(editMode === 'move-image' ? 'none' : 'move-image')}
        >
          <Move className="h-5 w-5" />
          <span className="text-[8px] font-black uppercase tracking-tighter">Mover</span>
        </Button>
        <Button 
          variant={editMode === 'move-section' ? 'default' : 'ghost'} 
          className="flex-col h-14 w-20 md:w-32 gap-1 rounded-2xl transition-all shadow-sm active:scale-95"
          onClick={() => setEditMode(editMode === 'move-section' ? 'none' : 'move-section')}
        >
          <Layers className="h-5 w-5" />
          <span className="text-[8px] font-black uppercase tracking-tighter">Orden</span>
        </Button>
      </div>
      <div className="flex gap-2">
        <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
          <Button size="icon" className="h-14 w-14 rounded-full bg-slate-800 text-white hover:bg-slate-900 shadow-2xl border-2 border-white/10" onClick={() => setIsMenuOpen(true)}>
            <Settings2 className="h-6 w-6" />
          </Button>
          <SheetContent side="right" className="w-[85%] sm:w-[400px] p-0 overflow-hidden flex flex-col z-[200]">
            <SheetHeader className="sr-only"><SheetTitle>Ajustes</SheetTitle></SheetHeader>
            <div className="p-4 bg-primary/5 border-b shrink-0 flex items-center justify-between">
               <h2 className="text-sm font-black uppercase tracking-widest text-primary">Ajustes Técnicos</h2>
               <Button variant="ghost" size="icon" className="rounded-full shadow-sm" onClick={() => setIsMenuOpen(false)}><X className="h-5 w-5" /></Button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderSidebarControls()}</div>
            <div className="p-6 border-t bg-muted/50">
              <Button className="w-full h-12 bg-primary text-white font-black rounded-xl shadow-xl gap-2 active:scale-95" onClick={handleExport} disabled={(images.length === 0 && !hasHeader) || isExporting}>
                {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {t.exportJpg}
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );

  if (!mounted) return null;

  const currentAdjustingImage = images.find(img => img.id === adjustingImageId);

  return (
    <div className="flex flex-col h-screen bg-background font-body overflow-hidden transition-colors duration-300" onMouseMove={handleGlobalMouseMove} onMouseUp={handleGlobalMouseUp}>
      <header className="h-16 shrink-0 border-b border-border bg-background/80 backdrop-blur-md flex items-center justify-between px-6 z-50">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" className="gap-2 font-bold text-muted-foreground px-2 hover:bg-muted" onClick={handleHomeClick}>
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline text-xs">Inicio</span>
          </Button>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 relative rounded-lg overflow-hidden border bg-white dark:bg-slate-200 shadow-sm"><Image src={logo} alt="Logo" fill className="object-contain" /></div>
            <h1 className="text-xl font-headline font-black tracking-tighter text-primary uppercase">{t.collageTitle}</h1>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <ThemeToggle /><LanguageSelector language={lang} setLanguage={setLang} />
          <Button className="hidden lg:flex bg-primary hover:bg-primary/90 text-white font-black gap-2 h-9 px-6 rounded-xl shadow-lg transition-all active:scale-95" onClick={handleExport} disabled={(images.length === 0 && !hasHeader) || isExporting}>
            {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}{isExporting ? "..." : t.exportJpg}
          </Button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden relative pb-20">
        <div className="flex-1 overflow-y-auto p-4 md:p-12 bg-muted/30 flex flex-col items-center justify-start lg:justify-center relative">
          <div 
            ref={previewRef}
            className="relative bg-white shadow-[0_40px_100px_-20px_rgba(0,0,0,0.35)] rounded-sm overflow-hidden border border-border shrink-0 transition-transform duration-500"
            style={{ 
              width: 'min(90vw, 450px)', 
              aspectRatio: `${aspectRatio.ratio}`, 
              background: activeGradient !== 'none' ? activeGradient : bgColor 
            }}
          >
            {hasHeader && !showConfig && (
              <div className="absolute top-0 left-0 w-full flex items-center px-0 overflow-hidden z-30 group/header" style={{ height: `${headerHeight}%` }}>
                {headerColumns.map((col, idx) => (
                  <div key={col.id} className={cn("h-full flex items-center px-4 relative", col.align === 'center' ? 'justify-center text-center' : col.align === 'right' ? 'justify-end text-right' : 'justify-start text-left')} style={{ width: `${col.weight}%` }}>
                    {col.type === 'text' ? (
                      <span className={cn("text-[11px] font-black uppercase tracking-widest leading-none", (bgColor === '#000000' || activeGradient.includes('#232526')) ? 'text-white' : 'text-foreground')}>{col.content}</span>
                    ) : (
                      col.content ? <img src={col.content} className="max-h-[70%] w-auto object-contain" alt="H" /> : <div className="w-full h-full flex items-center justify-center opacity-20 border border-dashed border-primary/40 rounded shadow-inner"><ImageIcon className="h-4 w-4" /></div>
                    )}
                    {idx < headerColumns.length - 1 && !showConfig && (
                      <div className="absolute top-0 right-0 w-4 h-full translate-x-1/2 cursor-ew-resize z-40 flex items-center justify-center group/colsplit" onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingHeaderColSplitter(idx); }}><div className="w-0.5 h-1/2 bg-primary/20 group-hover/colsplit:bg-primary transition-colors rounded-full shadow-sm" /></div>
                    )}
                  </div>
                ))}
                {!showConfig && (
                  <div className="absolute bottom-0 left-0 w-full h-4 translate-y-1/2 cursor-ns-resize z-50 flex items-center justify-center group/hsplit" onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingHeaderHeightSplitter(true); }}><div className="w-8 h-0.5 bg-primary/30 group-hover/hsplit:bg-primary transition-colors rounded-full shadow-sm" /></div>
                )}
              </div>
            )}

            {sectionsLayout.map((section, idx) => {
              const sectionImages = images.filter(img => img.sectionId === section.id).sort((a,b) => a.order - b.order);
              const isActive = activeSection === section.id;
              const sectionW_px = 450;
              const sectionH_px = (section.height / 100) * (450 / aspectRatio.ratio);
              const sRatio = sectionW_px / sectionH_px;
              const mosaic = getMosaicLayout(sectionImages.length, sRatio);
              
              return (
                <div 
                  key={section.id} 
                  className={cn("absolute left-0 w-full transition-all cursor-pointer group", (editMode === 'move-image' || editMode === 'move-section') && "hover:bg-primary/5", !showConfig && "border-b border-dashed border-primary/10")} 
                  style={{ top: `${section.top}%`, height: `${section.height}%` }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleImageDrop(e, section.id)}
                  onClick={() => setActiveSection(section.id)}
                >
                  {sectionImages.length === 0 ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2"><PlusCircle className="h-6 w-6 text-muted-foreground/30 group-hover:scale-110 transition-transform" /><span className="text-[7px] font-black uppercase text-muted-foreground/30 tracking-widest">{t.selectToEdit}</span></div>
                  ) : (
                    <div className="w-full h-full relative">
                      {sectionImages.map((img, i) => {
                        const layout = mosaic[i];
                        const pad = spacing * PX_PER_CM_PREVIEW;
                        return (
                          <div 
                            key={img.id} 
                            draggable={editMode === 'move-image'}
                            onDragStart={(e) => handleImageDragStart(e, img.id)}
                            className={cn("absolute overflow-hidden group/img transition-all", editMode === 'adjust' && "hover:ring-2 hover:ring-primary cursor-pointer")} 
                            style={{ left: `${layout.x}%`, top: `${layout.y}%`, width: `${layout.w}%`, height: `${layout.h}%`, padding: `${pad}px` }} 
                            onClick={(e) => { 
                              if (editMode === 'adjust') {
                                e.stopPropagation();
                                setAdjustingImageId(img.id);
                              }
                            }}
                          >
                            <div className="w-full h-full relative overflow-hidden bg-muted/20 rounded-[1px] shadow-inner">
                              <img 
                                src={img.url} 
                                alt="" 
                                className="absolute max-w-none select-none" 
                                style={{ 
                                  width: `${(100 / img.crop.width) * 100}%`,
                                  height: `${(100 / img.crop.height) * 100}%`,
                                  left: `-${(img.crop.x / img.crop.width) * 100}%`,
                                  top: `-${(img.crop.y / img.crop.height) * 100}%`,
                                }} 
                                draggable={false} 
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {isActive && editMode === 'none' && !showConfig && (
                    <div className="absolute bottom-2 right-2 flex gap-2 z-40">
                      {sectionImages.length > 0 && <Button size="icon" variant="secondary" className="h-8 w-8 rounded-full shadow-xl bg-accent text-white border-2 border-white/20 active:scale-90" onClick={(e) => { e.stopPropagation(); autoFillSection(section.id, mosaic, sectionW_px, sectionH_px); }} title="Auto-rellenar"><Maximize2 className="h-4 w-4" /></Button>}
                      <Button size="icon" className="h-8 w-8 rounded-full shadow-xl bg-primary border-2 border-white/20 active:scale-90" onClick={(e) => { e.stopPropagation(); document.getElementById(`upload-${section.id}`)?.click(); }} title="Añadir fotos"><Plus className="h-4 w-4" /></Button>
                      <input type="file" id={`upload-${section.id}`} multiple accept="image/*" className="hidden" onChange={(e) => handleAddImages(e, section.id)} />
                    </div>
                  )}

                  {editMode === 'move-section' && !showConfig && (
                    <div className="absolute left-2 top-1/2 -translate-y-1/2 flex flex-col gap-1 z-50 bg-background/90 p-1 rounded-xl border-2 shadow-2xl">
                      <Button size="icon" variant="ghost" className="h-6 w-6 hover:bg-primary/10" disabled={idx === 0} onClick={(e) => { e.stopPropagation(); moveSection(idx, 'up'); }}><ArrowUp className="h-4 w-4" /></Button>
                      <div className="h-4 flex items-center justify-center"><GripVertical className="h-3 w-3 text-muted-foreground opacity-50" /></div>
                      <Button size="icon" variant="ghost" className="h-6 w-6 hover:bg-primary/10" disabled={idx === numSections - 1} onClick={(e) => { e.stopPropagation(); moveSection(idx, 'down'); }}><ArrowDown className="h-4 w-4" /></Button>
                    </div>
                  )}

                  {idx < sectionsLayout.length - 1 && !showConfig && editMode === 'none' && (
                    <div className="absolute bottom-0 left-0 w-full h-8 translate-y-1/2 flex items-center justify-center cursor-ns-resize z-[100] group/splitter pointer-events-auto" onMouseDown={(e) => { e.preventDefault(); setIsDraggingSplitter(idx); }}>
                      <div className="w-[40px] h-1.5 bg-primary/20 rounded-full group-hover/splitter:bg-primary transition-colors flex items-center justify-center shadow-xl border border-white/50">
                         <div className="w-1 h-1 bg-white rounded-full mx-0.5" /><div className="w-1 h-1 bg-white rounded-full mx-0.5" /><div className="w-1 h-1 bg-white rounded-full mx-0.5" />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <aside className="hidden lg:flex w-80 bg-card border-l border-border flex-col shrink-0 shadow-2xl z-20">
          <div className="flex-1 overflow-y-auto">{renderSidebarControls()}</div>
          <div className="p-6 border-t bg-muted/50 space-y-4">
             <div className="flex flex-col gap-2">
                <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Modos de Edición</span>
                <div className="grid grid-cols-3 gap-2">
                   <Button variant={editMode === 'adjust' ? 'default' : 'outline'} className="h-10 p-0 shadow-sm rounded-xl" onClick={() => setEditMode('adjust')} title="Ajustar Imagen"><Pencil className="h-4 w-4"/></Button>
                   <Button variant={editMode === 'move-image' ? 'default' : 'outline'} className="h-10 p-0 shadow-sm rounded-xl" onClick={() => setEditMode('move-image')} title="Mover Imagen"><Move className="h-4 w-4"/></Button>
                   <Button variant={editMode === 'move-section' ? 'default' : 'outline'} className="h-10 p-0 shadow-sm rounded-xl" onClick={() => setEditMode('move-section')} title="Reordenar Secciones"><Layers className="h-4 w-4"/></Button>
                </div>
             </div>
             <Button className="w-full h-12 bg-primary text-white font-black rounded-xl shadow-xl gap-2 active:scale-95" onClick={handleExport} disabled={(images.length === 0 && !hasHeader) || isExporting}>
              {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}{t.exportJpg}
            </Button>
          </div>
        </aside>

        {!showConfig && !adjustingImageId && renderModeToolbar()}
      </main>

      <Dialog open={adjustingImageId !== null} onOpenChange={(open) => !open && setAdjustingImageId(null)}>
        <DialogContent className="max-w-4xl w-[95vw] rounded-[2.5rem] p-0 overflow-hidden border-none shadow-[0_50px_100px_-20px_rgba(0,0,0,0.5)] z-[201]">
          <DialogHeader className="p-6 bg-primary text-white shrink-0">
             <DialogTitle className="text-xl font-black uppercase tracking-tighter flex items-center gap-2"><Maximize className="h-5 w-5"/> Selección de Área</DialogTitle>
             <DialogDescription className="text-primary-foreground/80">Arrastra los puntos para definir qué parte de la foto quieres ver en el collage.</DialogDescription>
          </DialogHeader>
          <div className="p-4 md:p-8 flex flex-col md:flex-row gap-8 bg-background">
             {currentAdjustingImage && (
               <>
                  <div className="flex-1 aspect-square bg-slate-100 rounded-3xl overflow-hidden border-4 border-muted relative group/crop shadow-inner cursor-crosshair touch-none" id="crop-container">
                    <img 
                      src={currentAdjustingImage.url} 
                      className="w-full h-full object-contain select-none opacity-50" 
                      draggable={false} 
                    />
                    <div className="absolute inset-0 bg-black/40 pointer-events-none" />
                    
                    <div 
                      className="absolute border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.4)] cursor-move transition-[border-color] hover:border-primary/50" 
                      style={{ left: `${currentAdjustingImage.crop.x}%`, top: `${currentAdjustingImage.crop.y}%`, width: `${currentAdjustingImage.crop.width}%`, height: `${currentAdjustingImage.crop.height}%` }}
                      onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingCrop(true); setCropDragType('move'); setDragStartPos({ x: e.clientX, y: e.clientY }); setInitialCrop({ ...currentAdjustingImage.crop }); }}
                    >
                      <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-30 pointer-events-none">
                         {Array.from({length:9}).map((_,i) => <div key={i} className="border-[0.5px] border-white" />)}
                      </div>
                      {/* Handles */}
                      <div className="absolute -top-3 -left-3 w-8 h-8 bg-white rounded-full border-2 border-primary cursor-nw-resize shadow-xl flex items-center justify-center" onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingCrop(true); setCropDragType('nw'); setDragStartPos({ x: e.clientX, y: e.clientY }); setInitialCrop({ ...currentAdjustingImage.crop }); }}><div className="w-1.5 h-1.5 bg-primary rounded-full" /></div>
                      <div className="absolute -top-3 -right-3 w-8 h-8 bg-white rounded-full border-2 border-primary cursor-ne-resize shadow-xl flex items-center justify-center" onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingCrop(true); setCropDragType('ne'); setDragStartPos({ x: e.clientX, y: e.clientY }); setInitialCrop({ ...currentAdjustingImage.crop }); }}><div className="w-1.5 h-1.5 bg-primary rounded-full" /></div>
                      <div className="absolute -bottom-3 -left-3 w-8 h-8 bg-white rounded-full border-2 border-primary cursor-sw-resize shadow-xl flex items-center justify-center" onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingCrop(true); setCropDragType('sw'); setDragStartPos({ x: e.clientX, y: e.clientY }); setInitialCrop({ ...currentAdjustingImage.crop }); }}><div className="w-1.5 h-1.5 bg-primary rounded-full" /></div>
                      <div className="absolute -bottom-3 -right-3 w-8 h-8 bg-white rounded-full border-2 border-primary cursor-se-resize shadow-xl flex items-center justify-center" onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingCrop(true); setCropDragType('se'); setDragStartPos({ x: e.clientX, y: e.clientY }); setInitialCrop({ ...currentAdjustingImage.crop }); }}><div className="w-1.5 h-1.5 bg-primary rounded-full" /></div>
                      
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <img src={currentAdjustingImage.url} className="absolute max-w-none" style={{ width: `${(100 / currentAdjustingImage.crop.width) * 100}%`, height: `${(100 / currentAdjustingImage.crop.height) * 100}%`, left: `-${(currentAdjustingImage.crop.x / currentAdjustingImage.crop.width) * 100}%`, top: `-${(currentAdjustingImage.crop.y / currentAdjustingImage.crop.height) * 100}%` }} />
                      </div>
                    </div>
                  </div>
                  <div className="w-full md:w-72 flex flex-col gap-6">
                     <div className="p-4 bg-muted/50 rounded-2xl border border-border shadow-inner space-y-4">
                        <div className="flex items-center gap-2 mb-1"><RotateCcw className="h-4 w-4 text-primary" /><span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Herramientas</span></div>
                        <Button variant="outline" className="w-full h-10 rounded-xl bg-background shadow-sm hover:border-primary active:scale-95" onClick={() => updateImageCrop(currentAdjustingImage.id, { x: 0, y: 0, width: 100, height: 100 })}><RotateCcw className="h-4 w-4 mr-2" /> Resetear Recorte</Button>
                        <p className="text-[9px] text-muted-foreground font-medium leading-tight text-center">Toca los bordes blancos para restablecer el área seleccionada.</p>
                     </div>
                     <div className="mt-auto pt-4 border-t">
                        <Button variant="ghost" className="w-full h-12 rounded-xl gap-2 hover:bg-destructive/10 hover:text-destructive transition-colors active:scale-95 text-xs font-bold uppercase tracking-widest" onClick={() => { setImages(prev => prev.filter(i => i.id !== currentAdjustingImage.id)); setAdjustingImageId(null); }}>
                           <Trash2 className="h-5 w-5" /> Eliminar Imagen
                        </Button>
                     </div>
                  </div>
               </>
             )}
          </div>
          <DialogFooter className="p-6 bg-muted/30 border-t shrink-0">
             <Button className="w-full md:w-auto h-14 px-16 bg-primary font-black rounded-2xl uppercase tracking-widest shadow-2xl active:scale-95 text-md" onClick={() => setAdjustingImageId(null)}>Confirmar Ajuste <Check className="h-6 w-6 ml-2"/></Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showConfig} onOpenChange={setShowConfig}>
        <DialogContent className="max-w-md rounded-[2.5rem] p-8 border-none shadow-[0_40px_80px_-15px_rgba(0,0,0,0.4)] z-[202]">
          <DialogHeader className="space-y-3">
             <div className="w-14 h-14 bg-primary/10 rounded-3xl flex items-center justify-center mx-auto mb-2 shadow-inner"><LayoutGrid className="h-7 w-7 text-primary" /></div>
             <DialogTitle className="text-2xl font-black text-center uppercase tracking-tighter">Configuración Rápida</DialogTitle>
             <DialogDescription className="text-center font-medium">Define el estilo base para tu nuevo mosaico profesional.</DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4">
             <div className="space-y-3">
                <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Formato del Lienzo</Label>
                <div className="grid grid-cols-3 gap-3">
                  {ASPECT_RATIOS.map(item => (
                    <Button key={item.id} variant={aspectRatio.id === item.id ? 'default' : 'outline'} className="h-16 flex-col gap-1 rounded-2xl shadow-sm active:scale-95" onClick={() => setAspectRatio(item)}><item.icon className="h-5 w-5" /><span className="text-[8px] font-black uppercase">{t[item.label as keyof typeof t]}</span></Button>
                  ))}
                </div>
             </div>
             <div className="grid grid-cols-2 gap-4">
                <div className="space-y-3">
                   <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">¿Llevará Cabecera?</Label>
                   <div className="flex items-center gap-3 bg-muted/50 p-2.5 rounded-2xl justify-between shadow-inner border border-border/50"><span className="text-xs font-black">{hasHeader ? 'SÍ' : 'NO'}</span><Switch checked={hasHeader} onCheckedChange={setHasHeader} /></div>
                </div>
                <div className="space-y-3">
                   <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Nº de Áreas</Label>
                   <Select value={numSections.toString()} onValueChange={v => setNumSections(parseInt(v))}>
                      <SelectTrigger className="h-11 font-black rounded-2xl bg-muted/50 border-none shadow-inner"><SelectValue /></SelectTrigger>
                      <SelectContent className="z-[1002]">{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <SelectItem key={n} value={n.toString()} className="font-bold">{n} Secciones</SelectItem>)}</SelectContent>
                   </Select>
                </div>
             </div>
          </div>
          <DialogFooter><Button className="w-full h-14 bg-primary hover:bg-primary/90 text-white font-black rounded-2xl shadow-2xl shadow-primary/30 text-md uppercase tracking-widest gap-2 active:scale-95" onClick={startProject}>Empezar Diseño <Check className="h-6 w-6" /></Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showExitConfirm} onOpenChange={setShowExitConfirm}>
        <AlertDialogContent className="rounded-[2.5rem] border-none shadow-2xl">
          <AlertDialogHeader className="space-y-4">
            <div className="w-20 h-20 bg-destructive/10 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <AlertTriangle className="h-10 w-10 text-destructive" />
            </div>
            <div className="space-y-2 text-center">
              <AlertDialogTitle className="text-2xl font-black uppercase tracking-tighter">¿Abandonar Proyecto?</AlertDialogTitle>
              <AlertDialogDescription className="text-muted-foreground font-medium">
                Tienes cambios sin guardar en tu collage. Si vuelves al inicio ahora, perderás todo el trabajo realizado en esta sesión.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-3 pt-6">
            <AlertDialogCancel className="h-14 rounded-2xl font-bold uppercase tracking-widest text-xs sm:flex-1 border-2 shadow-sm">Continuar Editando</AlertDialogCancel>
            <AlertDialogAction 
              className="h-14 rounded-2xl font-black uppercase tracking-widest text-xs sm:flex-1 bg-destructive hover:bg-destructive/90 text-white shadow-lg active:scale-95"
              onClick={() => router.push('/')}
            >
              Sí, Salir y Borrar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

