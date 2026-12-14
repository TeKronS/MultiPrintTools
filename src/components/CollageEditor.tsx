
"use client";

import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Image from "next/image";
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
  LayoutGrid,
  Info,
  AlertTriangle,
  RotateCcw,
  Frame,
  Image as BgImageIcon,
  Crop,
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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

type BgMode = 'cover' | 'contain' | 'repeat';

interface CollageImage {
  id: string;
  url: string;
  previewUrl: string;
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
  { name: 'Ninguno', value: 'none' },
  { name: 'Sunrise', value: 'linear-gradient(to bottom, #ff9a9e 0%, #fecfef 100%)' },
  { name: 'Ocean', value: 'linear-gradient(to top, #30cfd0 0%, #330867 100%)' },
  { name: 'Forest', value: 'linear-gradient(to right, #11998e, #38ef7d)' },
  { name: 'Luxury', value: 'linear-gradient(135deg, #232526 0%, #414345 100%)' }
];

const MIN_SIZE = 70; 
const LONG_PRESS_DURATION = 800;

const generateThumbnail = (file: File): Promise<string> => {
  return new Promise((resolve) => {
    const img = new window.Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxDim = 400;
      let w = img.width;
      let h = img.height;
      if (w > h) {
        if (w > maxDim) { h = (h * maxDim) / w; w = maxDim; }
      } else {
        if (h > maxDim) { w = (w * maxDim) / h; h = maxDim; }
      }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    };
    img.src = url;
  });
};

function getMosaicLayout(imgs: CollageImage[], physW: number, physH: number, spacing: number): CellLayout[] {
  if (imgs.length === 0) return [];
  const results: CellLayout[] = new Array(imgs.length);
  const effectiveARs = imgs.map(img => (img.aspectRatio * (img.crop.width / 100)) / (img.crop.height / 100));

  const totalImgs = imgs.length;
  const sectionAR = physW / physH;
  
  let numRows = 1;
  if (totalImgs > 2) {
    if (sectionAR < 0.8) {
      numRows = totalImgs >= 5 ? 3 : 2;
    } else if (sectionAR < 1.4) {
      numRows = totalImgs >= 4 ? 2 : 1;
    } else {
      numRows = totalImgs >= 7 ? 2 : 1;
    }
  }
  numRows = Math.min(numRows, totalImgs);

  const rows: number[][] = [];
  const itemsPerRow = Math.ceil(totalImgs / numRows);
  for (let i = 0; i < numRows; i++) {
    const start = i * itemsPerRow;
    const end = Math.min(start + itemsPerRow, totalImgs);
    if (start < end) rows.push(Array.from({ length: end - start }, (_, k) => start + k));
  }

  const rowHeights = rows.map(indices => {
    const sumAR = indices.reduce((sum, idx) => sum + effectiveARs[idx], 0);
    const usableW = physW - (spacing * (indices.length + 1));
    return Math.max(MIN_SIZE, usableW / sumAR);
  });

  const totalMosaicH = rowHeights.reduce((s, h) => s + h, 0) + (spacing * (rows.length + 1));
  let scale = 1;
  if (totalMosaicH > physH) scale = physH / totalMosaicH;

  const finalMosaicH = totalMosaicH * scale;
  let currentY = (physH - finalMosaicH) / 2 + (spacing * scale);

  rows.forEach((indices, rowIndex) => {
    const rowH = rowHeights[rowIndex] * scale;
    const sumAR = indices.reduce((sum, idx) => sum + effectiveARs[idx], 0);
    
    const totalImgsW = sumAR * rowH;
    const totalGapW = physW - totalImgsW;
    const horizontalGap = totalGapW / (indices.length + 1);
    
    let currentX = horizontalGap;
    indices.forEach(idx => {
      const imgW = effectiveARs[idx] * rowH;
      results[idx] = {
        x: (currentX / physW) * 100,
        y: (currentY / physH) * 100,
        w: (imgW / physW) * 100,
        h: (rowH / physH) * 100
      };
      currentX += imgW + horizontalGap;
    });
    currentY += rowH + (spacing * scale);
  });

  return results;
}

function CropEditorContent({ 
  img, 
  onApply, 
  onCancel,
  onDelete 
}: { 
  img: CollageImage, 
  onApply: (crop: CollageImage['crop']) => void, 
  onCancel: () => void,
  onDelete: () => void
}) {
  const [localCrop, setLocalCrop] = useState({ ...img.crop });
  const [isDragging, setIsDragging] = useState(false);
  const [dragType, setDragType] = useState<'move' | 'nw' | 'ne' | 'sw' | 'se' | null>(null);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [startCrop, setStartCrop] = useState({ ...img.crop });
  const [imgAspect, setImgAspect] = useState(1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const i = new window.Image();
    i.src = img.url;
    i.onload = () => setImgAspect(i.width / i.height);
  }, [img.url]);

  const handleGlobalMove = useCallback((clientX: number, clientY: number) => {
    if (!isDragging || !dragType || !containerRef.current) return;
    const container = containerRef.current.getBoundingClientRect();
    const dx = ((clientX - startPos.x) / container.width) * 100;
    const dy = ((clientY - startPos.y) / container.height) * 100;
    
    setLocalCrop(prev => {
      let next = { ...prev };
      if (dragType === 'move') {
        next.x = Math.min(Math.max(0, startCrop.x + dx), 100 - startCrop.width);
        next.y = Math.min(Math.max(0, startCrop.y + dy), 100 - startCrop.height);
      } else {
        if (dragType.includes('n')) {
          const newY = Math.max(0, Math.min(startCrop.y + dy, startCrop.y + startCrop.height - 5));
          next.height = startCrop.height - (newY - startCrop.y); next.y = newY;
        }
        if (dragType.includes('s')) next.height = Math.max(5, Math.min(startCrop.height + dy, 100 - startCrop.y));
        if (dragType.includes('w')) {
          const newX = Math.max(0, Math.min(startCrop.x + dx, startCrop.x + startCrop.width - 5));
          next.width = startCrop.width - (newX - startCrop.x); next.x = newX;
        }
        if (dragType.includes('e')) next.width = Math.max(5, Math.min(startCrop.width + dx, 100 - startCrop.x));
      }
      return next;
    });
  }, [isDragging, dragType, startPos, startCrop]);

  const handleLocalGlobalUp = useCallback(() => {
    setIsDragging(false);
    setDragType(null);
  }, []);

  useEffect(() => {
    if (isDragging) {
      const onMove = (e: MouseEvent | TouchEvent) => {
        const x = 'touches' in e ? e.touches[0].clientX : e.clientX;
        const y = 'touches' in e ? e.touches[0].clientY : e.clientY;
        handleGlobalMove(x, y);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', handleLocalGlobalUp);
      window.addEventListener('touchmove', onMove, { passive: false });
      window.addEventListener('touchend', handleLocalGlobalUp);
      return () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', handleLocalGlobalUp);
        window.removeEventListener('touchmove', onMove);
        window.removeEventListener('touchend', handleLocalGlobalUp);
      };
    }
  }, [isDragging, handleGlobalMove, handleLocalGlobalUp]);

  const startDrag = (e: React.MouseEvent | React.TouchEvent, type: typeof dragType) => {
    e.preventDefault();
    e.stopPropagation();
    const x = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const y = 'touches' in e ? e.touches[0].clientY : e.clientY;
    setIsDragging(true);
    setDragType(type);
    setStartPos({ x, y });
    setStartCrop({ ...localCrop });
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <DialogHeader className="px-4 py-2 bg-primary text-white flex flex-row items-center justify-between shrink-0 shadow-md h-12">
        <div className="flex items-center gap-2">
          <Crop className="h-4 w-4"/> 
          <DialogTitle className="text-xs font-black uppercase tracking-tighter">Recorte Proporcional</DialogTitle>
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-white hover:bg-white/20 rounded-full" onClick={onCancel}>
          <X className="h-4 w-4" />
        </Button>
      </DialogHeader>
      
      <div className="flex-1 p-0 flex flex-col gap-2 items-center justify-center min-h-0 overflow-hidden bg-muted/20">
        <div className="w-full flex-1 flex items-center justify-center relative min-h-0 p-4">
          <div className="relative aspect-square h-full max-h-full flex items-center justify-center bg-slate-200/50 rounded-2xl shadow-inner overflow-hidden border-2 border-border/20 p-2">
             <div 
              ref={containerRef}
              className="relative bg-white shadow-2xl cursor-crosshair touch-none" 
              style={{ aspectRatio: 1, width: '100%', height: '100%' }}
              onContextMenu={(e) => e.preventDefault()}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <div style={{ position: 'relative', width: imgAspect >= 1 ? '100%' : `${imgAspect * 100}%`, height: imgAspect >= 1 ? `${(1/imgAspect) * 100}%` : '100%' }}>
                  <img src={img.url} className="w-full h-full object-contain opacity-40 pointer-events-none select-none" draggable={false} alt="" />
                  <div 
                    className="absolute border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.5)] cursor-move z-[60]" 
                    style={{ left: `${localCrop.x}%`, top: `${localCrop.y}%`, width: `${localCrop.width}%`, height: `${localCrop.height}%` }}
                    onMouseDown={(e) => startDrag(e, 'move')}
                    onTouchStart={(e) => startDrag(e, 'move')}
                  >
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-50 pointer-events-none">
                       {Array.from({length:9}).map((_,i) => <div key={i} className="border-[0.5px] border-white/50" />)}
                    </div>
                    {['nw', 'ne', 'sw', 'se'].map((h) => (
                      <div 
                        key={h}
                        className={cn(
                          "absolute w-8 h-8 bg-white rounded-full border-2 border-primary shadow-xl z-[70] transition-transform hover:scale-110 flex items-center justify-center",
                          h === 'nw' && "-top-4 -left-4 cursor-nw-resize",
                          h === 'ne' && "-top-4 -right-4 cursor-ne-resize",
                          h === 'sw' && "-bottom-4 -left-4 cursor-sw-resize",
                          h === 'se' && "-bottom-4 -right-4 cursor-se-resize"
                        )}
                        onMouseDown={(e) => startDrag(e, h as any)}
                        onTouchStart={(e) => startDrag(e, h as any)}
                      >
                        <div className="w-1.5 h-1.5 bg-primary rounded-full" />
                      </div>
                    ))}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
                      <img 
                        src={img.url} 
                        className="absolute max-w-none pointer-events-none" 
                        style={{ 
                          width: `${(100 / localCrop.width) * 100}%`, 
                          height: `${(100 / localCrop.height) * 100}%`, 
                          left: `-${(localCrop.x / localCrop.width) * 100}%`, 
                          top: `-${(localCrop.y / localCrop.height) * 100}%`,
                          objectFit: 'contain'
                        }} 
                        alt=""
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="w-full flex gap-2 shrink-0 px-4 pb-2 justify-center">
          <Button variant="outline" size="sm" className="h-8 rounded-xl font-black text-[9px] uppercase tracking-widest gap-2 shadow-sm px-4" onClick={() => setLocalCrop({ x: 0, y: 0, width: 100, height: 100 })}>
            <RotateCcw className="h-3.5 w-3.5" /> Restaurar
          </Button>
          <Button variant="outline" size="sm" className="h-8 rounded-xl font-black text-[9px] uppercase tracking-widest gap-2 text-destructive hover:bg-destructive/10 px-4" onClick={onDelete}>
             <Trash2 className="h-3.5 w-3.5" /> Eliminar
          </Button>
        </div>
      </div>
      <DialogFooter className="p-3 border-t bg-background shrink-0 w-full">
         <Button className="w-full h-10 bg-primary hover:bg-primary/90 text-white font-black rounded-xl uppercase tracking-[0.1em] shadow-xl shadow-primary/20 active:scale-95 text-xs gap-2" onClick={() => onApply(localCrop)}>
            Aplicar Ajustes <Check className="h-4 w-4"/>
         </Button>
      </DialogFooter>
    </div>
  );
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
  
  const [headerHeight, setHeaderHeight] = useState(12);
  const [headerColumns, setHeaderColumns] = useState<HeaderColumn[]>([]);
  const [sectionSplits, setSectionSplits] = useState<number[]>(new Array(10).fill(50)); 
  const [images, setImages] = useState<CollageImage[]>([]);
  const [activeSection, setActiveSection] = useState(1);
  
  const [spacing, setSpacing] = useState(8); 
  const [outerPadding, setOuterPadding] = useState(8); 
  const [borderRadius, setBorderRadius] = useState(0); 
  const [bgColor, setBgColor] = useState('#ffffff');
  const [activeGradient, setActiveGradient] = useState('none');
  const [bgImageUrl, setBgImageUrl] = useState<string | null>(null);
  const [bgImageMode, setBgImageMode] = useState<BgMode>('cover');
  const [adjustingImageId, setAdjustingImageId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [isDraggingSplitter, setIsDraggingSplitter] = useState<number | null>(null);
  const [isDraggingHeaderColSplitter, setIsDraggingHeaderColSplitter] = useState<number | null>(null);
  const [isDraggingHeaderHeightSplitter, setIsDraggingHeaderHeightSplitter] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [draggedImageId, setDraggedImageId] = useState<string | null>(null);
  const [insertionIndex, setInsertionIndex] = useState<number | null>(null);

  const [menuImageId, setMenuImageId] = useState<string | null>(null);
  const [longPressActive, setLongPressActive] = useState<string | null>(null);
  const [longPressProgress, setLongPressProgress] = useState(0);
  const longPressTimer = useRef<NodeJS.Timeout | null>(null);
  const longPressStartPos = useRef<{x: number, y: number} | null>(null);
  const wasLongPress = useRef(false);

  useEffect(() => {
    setMounted(true);
    const savedLang = localStorage.getItem('pref-lang') as Language;
    if (savedLang === 'en' || savedLang === 'es') setLang(savedLang);
    return () => {
      images.forEach(img => { if (img.url.startsWith('blob:')) URL.revokeObjectURL(img.url); });
    };
  }, []);

  useEffect(() => {
    const hasWork = images.length > 0 || (hasHeader && headerColumns.some(c => c.content));
    if (hasWork && typeof window !== 'undefined' && window.history.state?.protected !== true) {
      window.history.pushState({ protected: true }, '');
    }
    const handlePopState = () => {
      if (isMenuOpen) { setIsMenuOpen(false); window.history.pushState({ protected: true }, ''); }
      else if (hasWork) { setShowExitConfirm(true); window.history.pushState({ protected: true }, ''); }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isMenuOpen, images, hasHeader, headerColumns]);

  const handleHomeClick = () => {
    if (images.length > 0 || (hasHeader && headerColumns.some(c => c.content))) { setShowExitConfirm(true); } 
    else { router.push('/'); }
  };

  const startProject = () => {
    setShowConfig(false);
    if (hasHeader && headerColumns.length === 0) {
      setHeaderColumns([{ id: Math.random().toString(36).substring(2, 9), type: 'text', content: 'TITULO COLLAGE', align: 'center', weight: 100 }]);
    }
  };

  const handleAddImages = async (e: React.ChangeEvent<HTMLInputElement>, sectionId: number) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    const sectionImages = images.filter(img => img.sectionId === sectionId);
    let nextOrder = sectionImages.length > 0 ? Math.max(...sectionImages.map(i => i.order)) + 1 : 0;

    const newImgs: CollageImage[] = await Promise.all(files.map(async file => {
      const url = URL.createObjectURL(file);
      const previewUrl = await generateThumbnail(file);
      const img = new window.Image();
      img.src = url;
      await new Promise(r => img.onload = r);
      return {
        id: Math.random().toString(36).substring(2, 9),
        url, previewUrl, file, sectionId, 
        crop: { x: 0, y: 0, width: 100, height: 100 },
        aspectRatio: img.width / img.height,
        order: nextOrder++
      };
    }));
    setImages(prev => [...prev, ...newImgs]);
    setActiveSection(sectionId);
    e.target.value = '';
  };

  const removeImage = (id: string) => {
    setImages(prev => {
      const img = prev.find(i => i.id === id);
      if (img && img.url.startsWith('blob:')) URL.revokeObjectURL(img.url);
      return prev.filter(i => i.id !== id);
    });
  };

  const updateImageCrop = useCallback((id: string, updates: Partial<CollageImage['crop']>) => {
    setImages(prev => prev.map(img => img.id === id ? { ...img, crop: { ...img.crop, ...updates } } : img));
  }, []);

  const sectionsLayout = useMemo(() => {
    const canvasH = 450 / aspectRatio.ratio;
    const hHeight_px = hasHeader ? (headerHeight / 100) * canvasH : 0;
    const totalGapH_px = (numSections + 1) * spacing;
    const availableH_px = canvasH - (outerPadding * 2) - hHeight_px - totalGapH_px;
    
    const totalShares = sectionSplits.slice(0, numSections).reduce((a, b) => a + b, 0);
    let currentY_px = outerPadding + hHeight_px + spacing;
    
    return Array.from({ length: numSections }).map((_, i) => {
      const h_px = (sectionSplits[i] / totalShares) * availableH_px;
      const res = { 
        id: i + 1, 
        top: (currentY_px / canvasH) * 100, 
        height: (h_px / canvasH) * 100, 
        physH: h_px 
      };
      currentY_px += h_px + spacing;
      return res;
    });
  }, [hasHeader, headerHeight, numSections, sectionSplits, spacing, outerPadding, aspectRatio.ratio]);

  const sectionLayoutsData = useMemo(() => {
    const data: Record<number, CellLayout[]> = {};
    const physW = 450 - (outerPadding * 2);

    sectionsLayout.forEach(section => {
      const sectionImgs = images.filter(img => img.sectionId === section.id).sort((a,b) => a.order - b.order);
      if (sectionImgs.length === 0) return;
      data[section.id] = getMosaicLayout(sectionImgs, physW, section.physH, spacing);
    });
    return data;
  }, [images, sectionsLayout, spacing, outerPadding]);

  const handleImageDragStart = (id: string) => { 
    setDraggedImageId(id); 
  };

  const handleImageDrop = (targetSectionId: number, targetIdx: number | null) => {
    if (draggedImageId) {
      setImages(prev => {
        const draggedImg = prev.find(img => img.id === draggedImageId);
        if (!draggedImg) return prev;
        
        let otherImages = prev.filter(img => img.id !== draggedImageId);
        let sectionImages = otherImages.filter(img => img.sectionId === targetSectionId).sort((a,b) => a.order - b.order);
        
        if (targetIdx !== null && targetIdx < sectionImages.length) {
          sectionImages.splice(targetIdx, 0, { ...draggedImg, sectionId: targetSectionId });
        } else {
          sectionImages.push({ ...draggedImg, sectionId: targetSectionId });
        }
        
        sectionImages.forEach((img, i) => img.order = i);
        return [
          ...otherImages.filter(img => img.sectionId !== targetSectionId),
          ...sectionImages
        ];
      });
      setDraggedImageId(null);
      setInsertionIndex(null);
    }
  };

  const handleGlobalMouseUp = useCallback(() => {
    setIsDraggingSplitter(null); 
    setIsDraggingHeaderColSplitter(null);
    setIsDraggingHeaderHeightSplitter(false); 
    
    if (draggedImageId) {
      handleImageDrop(activeSection, insertionIndex);
    }
    
    setLongPressActive(null);
    if (longPressTimer.current) { clearInterval(longPressTimer.current); longPressTimer.current = null; }
  }, [draggedImageId, activeSection, insertionIndex]);

  const handleGlobalMove = useCallback((clientX: number, clientY: number) => {
    if (longPressActive && longPressStartPos.current) {
      const dx = Math.abs(clientX - longPressStartPos.current.x);
      const dy = Math.abs(clientY - longPressStartPos.current.y);
      if (dx > 10 || dy > 10) {
        setLongPressActive(null);
        if (longPressTimer.current) {
          clearInterval(longPressTimer.current);
          longPressTimer.current = null;
        }
      }
    }

    if (!previewRef.current) return;
    const rect = previewRef.current.getBoundingClientRect();

    if (isDraggingHeaderHeightSplitter) { 
      setHeaderHeight(Math.max(5, Math.min(40, ((clientY - rect.top) / rect.height) * 100))); 
      return; 
    }
    if (isDraggingSplitter !== null) {
      const mouseYPercent = ((clientY - rect.top) / rect.height) * 100;
      const s1 = sectionsLayout[isDraggingSplitter]; 
      const s2 = sectionsLayout[isDraggingSplitter + 1];
      if (s1 && s2) {
        const relativeY = Math.max(0.1, Math.min(0.9, (mouseYPercent - s1.top) / (s1.height + s2.height)));
        const totalShares = sectionSplits[isDraggingSplitter] + sectionSplits[isDraggingSplitter + 1];
        const newSplits = [...sectionSplits]; 
        newSplits[isDraggingSplitter] = totalShares * relativeY;
        newSplits[isDraggingSplitter + 1] = totalShares * (1 - relativeY); 
        setSectionSplits(newSplits); 
      }
      return;
    }
    if (isDraggingHeaderColSplitter !== null) {
      const mouseXPercent = ((clientX - rect.left) / rect.width) * 100;
      let cum = 0; for (let i = 0; i < isDraggingHeaderColSplitter; i++) cum += headerColumns[i].weight;
      const col1 = headerColumns[isDraggingHeaderColSplitter]; 
      const col2 = headerColumns[isDraggingHeaderColSplitter + 1];
      if (col1 && col2) {
        const totalW = col1.weight + col2.weight; 
        const newW1 = Math.max(5, Math.min(totalW - 5, mouseXPercent - cum));
        const newCols = [...headerColumns]; 
        newCols[isDraggingHeaderColSplitter] = { ...col1, weight: newW1 };
        newCols[isDraggingHeaderColSplitter + 1] = { ...col2, weight: totalW - newW1 }; 
        setHeaderColumns(newCols); 
      }
      return;
    }

    if (draggedImageId) {
      const yPercent = ((clientY - rect.top) / rect.height) * 100;
      const xPercent = ((clientX - rect.left) / rect.width) * 100;
      
      const targetSec = sectionsLayout.find(s => {
        const sTop = s.top;
        const sBottom = s.top + s.height;
        return yPercent >= sTop && yPercent <= sBottom;
      });

      if (targetSec) {
        if (targetSec.id !== activeSection) setActiveSection(targetSec.id);
        const layoutData = sectionLayoutsData[targetSec.id] || [];
        let bestIdx = layoutData.length;
        let minDist = Infinity;
        layoutData.forEach((cell, idx) => {
          const cellCenterX = cell.x + cell.w / 2;
          const cellCenterY = cell.y + cell.h / 2;
          const dist = Math.sqrt(Math.pow(xPercent - cellCenterX, 2) + Math.pow((yPercent - targetSec.top) * (100 / targetSec.height) - cellCenterY, 2));
          if (dist < minDist) { minDist = dist; bestIdx = idx; }
        });
        setInsertionIndex(bestIdx);
      }
    }
  }, [longPressActive, isDraggingHeaderHeightSplitter, isDraggingSplitter, isDraggingHeaderColSplitter, sectionsLayout, sectionSplits, headerColumns, draggedImageId, activeSection, sectionLayoutsData]);

  useEffect(() => {
    const onMove = (e: MouseEvent | TouchEvent) => {
      const x = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const y = 'touches' in e ? e.touches[0].clientY : e.clientY;
      handleGlobalMove(x, y);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', handleGlobalMouseUp);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', handleGlobalMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', handleGlobalMouseUp);
    };
  }, [handleGlobalMove, handleGlobalMouseUp]);

  const handlePointerDown = (e: React.PointerEvent, id: string) => {
    if (draggedImageId) return;
    wasLongPress.current = false;
    longPressStartPos.current = { x: e.clientX, y: e.clientY };
    setLongPressActive(id);
    setLongPressProgress(0);
    const startTime = Date.now();
    if (longPressTimer.current) clearInterval(longPressTimer.current);
    longPressTimer.current = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(100, (elapsed / LONG_PRESS_DURATION) * 100);
      setLongPressProgress(progress);
      if (progress >= 100) {
        if (longPressTimer.current) clearInterval(longPressTimer.current);
        longPressTimer.current = null;
        wasLongPress.current = true;
        handleImageDragStart(id);
        setLongPressActive(null);
        setLongPressProgress(0);
      }
    }, 30);
  };

  const handlePointerUp = () => {
    if (longPressTimer.current) { clearInterval(longPressTimer.current); longPressTimer.current = null; }
    setLongPressActive(null);
    setLongPressProgress(0);
  };

  const handleExport = async () => {
    if (images.length === 0 && !hasHeader) return;
    setIsExporting(true);
    try {
      const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d'); if (!ctx) return;
      const baseW = 2400; const baseH = baseW / aspectRatio.ratio; canvas.width = baseW; canvas.height = baseH;
      const exportScale = baseW / 450;
      
      if (bgImageUrl) {
        const bgImg = new window.Image(); bgImg.src = bgImageUrl; await new Promise(r => bgImg.onload = r);
        if (bgImageMode === 'repeat') { const pattern = ctx.createPattern(bgImg, 'repeat'); if (pattern) { ctx.fillStyle = pattern; ctx.fillRect(0, 0, baseW, baseH); } }
        else {
          const imgAR = bgImg.width / bgImg.height; const canvasAR = baseW / baseH;
          let dW, dH, dx, dy;
          if (bgImageMode === 'cover') { if (imgAR > canvasAR) { dH = baseH; dW = dH * imgAR; dx = (baseW - dW) / 2; dy = 0; } else { dW = baseW; dH = dW / imgAR; dx = 0; dy = (baseH - dH) / 2; } }
          else { if (imgAR > canvasAR) { dW = baseW; dH = dW / imgAR; dx = 0; dy = (baseH - dH) / 2; } else { dH = baseH; dW = dH * imgAR; dx = (baseW - dW) / 2; dy = 0; } }
          ctx.drawImage(bgImg, dx, dy, dW, dH);
        }
      } else if (activeGradient !== 'none') {
        const grad = ctx.createLinearGradient(0, 0, 0, baseH);
        if (activeGradient.includes('#ff9a9e')) { grad.addColorStop(0, '#ff9a9e'); grad.addColorStop(1, '#fecfef'); }
        else if (activeGradient.includes('#30cfd0')) { grad.addColorStop(0, '#30cfd0'); grad.addColorStop(1, '#330867'); }
        else if (activeGradient.includes('#11998e')) { grad.addColorStop(0, '#11998e'); grad.addColorStop(1, '#38ef7d'); }
        else if (activeGradient.includes('#232526')) { grad.addColorStop(0, '#232526'); grad.addColorStop(1, '#414345'); }
        ctx.fillStyle = grad; ctx.fillRect(0, 0, baseW, baseH);
      } else { ctx.fillStyle = bgColor; ctx.fillRect(0, 0, baseW, baseH); }

      const outerPad = outerPadding * exportScale;
      const spacing_px = spacing * exportScale;
      const usableW = baseW - (outerPad * 2); 
      const hHeight_px = hasHeader ? (headerHeight / 100) * baseH : 0;
      const totalSpacingH_px = (numSections + 1) * spacing_px;
      const usableH = baseH - (outerPad * 2) - hHeight_px - totalSpacingH_px;

      if (hasHeader) {
        let currentX = outerPad;
        for (const col of headerColumns) {
          const colW = (col.weight / 100) * usableW; const drawX = col.align === 'left' ? currentX + (10 * exportScale) : col.align === 'right' ? currentX + colW - (10 * exportScale) : currentX + (colW / 2);
          if (col.type === 'text' && col.content) { ctx.fillStyle = (bgColor === '#000000' || activeGradient.includes('#232526')) ? 'white' : 'black'; ctx.font = `bold ${24 * exportScale}px sans-serif`; ctx.textAlign = col.align; ctx.textBaseline = 'middle'; ctx.fillText(col.content.toUpperCase(), drawX, outerPad + (hHeight_px / 2)); }
          else if (col.type === 'image' && col.content) {
            const hImg = new window.Image(); hImg.src = col.content; await new Promise(r => hImg.onload = r);
            const maxH = hHeight_px * 0.8; const aspect = hImg.width / hImg.height;
            const drawH = Math.min(maxH, colW / aspect); const drawW = drawH * aspect;
            const imgX = col.align === 'left' ? currentX + (10 * exportScale) : col.align === 'right' ? currentX + colW - (10 * exportScale) - drawW : currentX + (colW / 2) - (drawW / 2);
            ctx.drawImage(hImg, imgX, outerPad + (hHeight_px - drawH) / 2, drawW, drawH);
          }
          currentX += colW;
        }
      }

      const totalShares = sectionSplits.slice(0, numSections).reduce((a, b) => a + b, 0);
      let currentSecY = outerPad + hHeight_px + spacing_px;

      for (let i = 0; i < numSections; i++) {
        const sectionId = i + 1;
        const sImgs = images.filter(img => img.sectionId === sectionId).sort((a,b) => a.order - b.order);
        const secH = (sectionSplits[i] / totalShares) * usableH;
        
        if (sImgs.length > 0) {
          const layoutData = getMosaicLayout(sImgs, usableW, secH, spacing_px);
          for (let j = 0; j < sImgs.length; j++) {
            const imgData = sImgs[j]; const cell = layoutData[j]; if (!cell) continue;
            const dX = outerPad + (cell.x / 100) * usableW; 
            const dY = currentSecY + (cell.y / 100) * secH;
            const dW = (cell.w / 100) * usableW; 
            const dH = (cell.h / 100) * secH;
            const img = new window.Image(); img.src = imgData.url; await new Promise(r => img.onload = r);
            ctx.save();
            if (borderRadius > 0) {
              const r = borderRadius * exportScale;
              ctx.beginPath(); ctx.moveTo(dX + r, dY); ctx.lineTo(dX + dW - r, dY); ctx.quadraticCurveTo(dX + dW, dY, dX + dW, dY + r); ctx.lineTo(dX + dW, dY + dH - r); ctx.quadraticCurveTo(dX + dW, dY + dH, dX + dW - r, dY + dH); ctx.lineTo(dX + r, dY + dH); ctx.quadraticCurveTo(dX, dY + dH, dX, dY + dH - r); ctx.lineTo(dX, dY + r); ctx.quadraticCurveTo(dX, dY, dX + r, dY); ctx.closePath(); ctx.clip();
            } else { ctx.beginPath(); ctx.rect(dX, dY, dW, dH); ctx.clip(); }
            ctx.drawImage(img, (imgData.crop.x / 100) * img.width, (imgData.crop.y / 100) * img.height, (imgData.crop.width / 100) * img.width, (imgData.crop.height / 100) * img.height, dX, dY, dW, dH);
            ctx.restore();
          }
        }
        currentSecY += secH + spacing_px;
      }
      const link = document.createElement('a'); link.download = `CollagePro_${Date.now()}.jpg`; link.href = canvas.toDataURL('image/jpeg', 0.95); link.click();
    } catch (e) { console.error(e); } finally { setIsExporting(false); }
  };

  const renderSidebarControls = () => (
    <div className="space-y-6 p-4">
      <div className="space-y-4">
        <div className="flex items-center gap-2"><Square className="h-4 w-4 text-primary" /><h2 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t.format}</h2></div>
        <div className="grid grid-cols-3 gap-2">
          {ASPECT_RATIOS.map(item => (
            <Button key={item.id} variant={aspectRatio.id === item.id ? 'default' : 'outline'} className={cn("h-14 flex-col gap-1 rounded-xl shadow-md border-2", aspectRatio.id === item.id && "border-primary")} onClick={() => setAspectRatio(item)}><item.icon className="h-4 w-4" /><span className="text-[8px] font-black uppercase">{t[item.label as keyof typeof t]}</span></Button>
          ))}
        </div>
      </div>
      <Separator />
      <div className="space-y-4">
        <div className="flex items-center gap-2"><Frame className="h-4 w-4 text-primary" /><h2 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Diseño de Cuadrícula</h2></div>
        <div className="space-y-3">
          <div className="space-y-1">
             <div className="flex justify-between items-center"><Label className="text-[9px] font-black uppercase text-muted-foreground">Borde del Collage</Label><span className="text-[10px] font-bold">{outerPadding}px</span></div>
             <Slider value={[outerPadding]} onValueChange={v => setOuterPadding(v[0])} min={0} max={60} step={1} />
          </div>
          <div className="space-y-1">
             <div className="flex justify-between items-center"><Label className="text-[9px] font-black uppercase text-muted-foreground">Separación entre fotos</Label><span className="text-[10px] font-bold">{spacing}px</span></div>
             <Slider value={[spacing]} onValueChange={v => setSpacing(v[0])} min={0} max={60} step={1} />
          </div>
          <div className="space-y-1">
             <div className="flex justify-between items-center"><Label className="text-[9px] font-black uppercase text-muted-foreground">{t.rounding}</Label><span className="text-[10px] font-bold">{borderRadius}px</span></div>
             <Slider value={[borderRadius]} onValueChange={v => setBorderRadius(v[0])} min={0} max={60} step={1} />
          </div>
        </div>
      </div>
      <Separator />
      <div className="space-y-4">
        <div className="flex items-center justify-between"><div className="flex items-center gap-2"><AlignLeft className="h-4 w-4 text-primary" /><h2 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t.header}</h2></div><Switch checked={hasHeader} onCheckedChange={setHasHeader} /></div>
        {hasHeader && (
          <div className="space-y-3 bg-muted/50 p-3 rounded-xl shadow-inner border border-border/50">
             <div className="space-y-1"><Label className="text-[9px] font-black uppercase text-muted-foreground">Altura Cabecera</Label><Slider value={[headerHeight]} onValueChange={v => setHeaderHeight(v[0])} min={5} max={40} /></div>
             {headerColumns.map((col) => (
                <div key={col.id} className="p-2 bg-background rounded-lg border-2 border-border shadow-md space-y-2 relative group">
                   <button onClick={() => setHeaderColumns(prev => {
                     const filtered = prev.filter(c => c.id !== col.id);
                     if (filtered.length === 0) return [];
                     const tw = filtered.reduce((acc, c) => acc + c.weight, 0);
                     return filtered.map(c => ({ ...c, weight: (c.weight / tw) * 100 }));
                   })} className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10 shadow-lg"><X className="h-2.5 w-2.5"/></button>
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
                   {col.type === 'text' ? <Input placeholder="Texto..." value={col.content} onChange={e => setHeaderColumns(prev => prev.map(c => c.id === col.id ? {...c, content: e.target.value} : c))} className="h-8 text-[10px] font-bold border-2" /> :
                     <div className="space-y-2">
                       {col.content ? <div className="relative w-full aspect-video rounded-lg border-2 overflow-hidden bg-muted shadow-inner"><img src={col.content} className="w-full h-full object-contain" alt="H" /><button className="absolute top-1 right-1 h-6 w-6 bg-destructive text-white rounded-full flex items-center justify-center shadow-lg" onClick={() => setHeaderColumns(prev => prev.map(c => c.id === col.id ? {...c, content: ''} : c))}><X className="h-3.5 w-3.5"/></button></div> :
                         <Button variant="outline" className="w-full h-8 text-[9px] font-black border-dashed border-2 rounded-xl shadow-sm" onClick={() => document.getElementById(`header-img-${col.id}`)?.click()}>Subir Logo</Button>}
                       <input type="file" id={`header-img-${col.id}`} accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) setHeaderColumns(prev => prev.map(c => c.id === col.id ? {...c, content: URL.createObjectURL(file)} : c)); }} />
                     </div>}
                </div>
             ))}
             <Button variant="outline" className="w-full h-9 text-[9px] font-black border-dashed border-2 gap-1 rounded-xl shadow-md" onClick={() => setHeaderColumns(prev => {
               const tw = prev.length + 1; const ew = 100 / tw; return [...prev.map(c => ({ ...c, weight: ew })), { id: Math.random().toString(36).substring(2, 9), type: 'text', content: 'Nuevo', align: 'center', weight: ew }];
             })}><Plus className="h-3 w-3" />Añadir Columna</Button>
          </div>
        )}
      </div>
      <Separator />
      <div className="space-y-4">
        <div className="flex items-center gap-2"><GripVertical className="h-4 w-4 text-primary" /><h2 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t.sections}</h2></div>
        <Select value={numSections.toString()} onValueChange={v => setNumSections(parseInt(v))}>
          <SelectTrigger className="h-11 font-black rounded-xl bg-card border-2 shadow-md border-primary focus:ring-primary">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="z-[1001] max-h-[300px] overflow-y-auto">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
              <SelectItem key={n} value={n.toString()} className="font-bold cursor-pointer">
                {n} {n === 1 ? 'Sección' : 'Secciones'}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Separator />
      <div className="space-y-4">
        <div className="flex items-center gap-2"><Palette className="h-4 w-4 text-primary" /><h2 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t.background}</h2></div>
        <div className="space-y-3">
          <Label className="text-[8px] font-black uppercase text-muted-foreground">Color o Degradado</Label>
          <div className="flex flex-wrap gap-2.5 justify-center">
            {COLORS.map(c => <button key={c} className={cn("w-7 h-7 rounded-full border-2 border-border shadow-md transition-all hover:scale-110", (bgColor === c && !bgImageUrl && activeGradient === 'none') && "ring-2 ring-primary ring-offset-2 border-primary")} style={{ backgroundColor: c }} onClick={() => { setBgColor(c); setActiveGradient('none'); setBgImageUrl(null); }} />)}
          </div>
          <Select value={activeGradient} onValueChange={(v) => { setActiveGradient(v); setBgImageUrl(null); }}>
            <SelectTrigger className="h-11 font-bold rounded-xl bg-card border-2 shadow-md border-primary focus:ring-primary">
              <SelectValue placeholder="Degradados" />
            </SelectTrigger>
            <SelectContent className="z-[1001] max-h-[300px] overflow-y-auto">
              {GRADIENTS.map(g => (
                <SelectItem key={g.name} value={g.value} className="font-bold cursor-pointer">
                  {g.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-3 pt-2">
          <Label className="text-[8px] font-black uppercase text-muted-foreground">Imagen de Fondo</Label>
          {bgImageUrl ? <div className="space-y-2"><div className="relative aspect-video rounded-xl border-2 border-primary overflow-hidden shadow-inner bg-muted"><img src={bgImageUrl} className="w-full h-full object-contain" alt="BG" /><button onClick={() => setBgImageUrl(null)} className="absolute top-1 right-1 w-6 h-6 bg-destructive text-white rounded-full flex items-center justify-center shadow-lg"><X className="h-3 w-3" /></button></div><Select value={bgImageMode} onValueChange={(v: any) => setBgImageMode(v)}><SelectTrigger className="h-10 text-[10px] font-black rounded-xl border-2 border-primary focus:ring-primary"><SelectValue /></SelectTrigger><SelectContent className="z-[1001]"><SelectItem value="cover" className="text-[10px] font-bold cursor-pointer">Cubrir Fondo</SelectItem><SelectItem value="contain" className="text-[10px] font-bold cursor-pointer">Ajustar Imagen</SelectItem><SelectItem value="repeat" className="text-[10px] font-bold cursor-pointer">Patrón Mosaico</SelectItem></SelectContent></Select></div> :
            <Button variant="outline" className="w-full h-10 text-[9px] font-black border-dashed border-2 rounded-xl gap-2 hover:bg-primary/5 hover:border-primary/40 transition-all" onClick={() => document.getElementById('bg-img-upload')?.click()}><BgImageIcon className="h-3.5 w-3.5" /> Subir Imagen de Fondo</Button>}
          <input type="file" id="bg-img-upload" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) setBgImageUrl(URL.createObjectURL(file)); }} />
        </div>
      </div>
      <Separator />
      <Collapsible open={isInfoOpen} onOpenChange={setIsInfoOpen}>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="w-full flex items-center justify-between p-4 bg-primary/5 hover:bg-primary/10 rounded-xl transition-all shadow-md">
            <div className="flex items-center gap-2"><div className="h-4 w-4 bg-primary/20 rounded flex items-center justify-center"><Info className="h-3 w-3 text-primary" /></div><span className="text-[10px] font-black uppercase tracking-widest text-primary">{isInfoOpen ? t.closeInfo : t.learnMore}</span></div>
            <ChevronDown className={cn("h-4 w-4 text-primary transition-transform", isInfoOpen ? "rotate-180" : "rotate-0")} />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-4 pt-4 text-left">
          <div className="space-y-1"><h3 className="text-[10px] font-black text-foreground uppercase">{t.collageSeoTitle}</h3><p className="text-[10px] text-muted-foreground font-medium leading-tight">{t.collageSeoIntro}</p></div>
          <div className="grid gap-2">
            <div className="p-3 bg-muted/50 border rounded-xl shadow-inner"><p className="text-[9px] text-muted-foreground leading-tight">{t.collageSeoFeature1}</p></div>
            <div className="p-3 bg-muted/50 border rounded-xl shadow-inner"><p className="text-[9px] text-muted-foreground leading-tight">{t.collageSeoFeature2}</p></div>
            <div className="p-3 bg-muted/50 border rounded-xl shadow-inner"><p className="text-[9px] text-muted-foreground leading-tight">{t.collageSeoFeature3}</p></div>
            <div className="p-3 bg-muted/50 border rounded-xl shadow-inner"><p className="text-[9px] text-muted-foreground leading-tight">{t.collageSeoFeature4}</p></div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );

  if (!mounted) return null;
  const currentAdjustingImage = images.find(img => img.id === adjustingImageId);

  return (
    <div className="flex flex-col h-screen bg-background font-body overflow-hidden transition-colors duration-300">
      <header className="h-16 shrink-0 border-b border-border bg-background/80 backdrop-blur-md flex items-center justify-between px-6 z-50 shadow-sm">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" className="gap-2 font-bold text-muted-foreground px-2 hover:bg-muted rounded-xl" onClick={handleHomeClick}><ChevronLeft className="h-4 w-4" /><span className="hidden sm:inline text-xs">Inicio</span></Button>
          <div className="flex items-center gap-3"><div className="w-8 h-8 relative rounded-lg overflow-hidden border-2 bg-white dark:bg-slate-200 shadow-md"><Image src={logo} alt="Logo" fill className="object-contain" /></div><h1 className="text-xl font-headline font-black tracking-tighter text-primary uppercase hidden sm:block">{t.collageTitle}</h1></div>
        </div>
        <div className="flex items-center gap-2 sm:gap-4"><ThemeToggle /><LanguageSelector language={lang} setLanguage={setLang} />
          <Button className="flex bg-primary hover:bg-primary/90 text-white font-black gap-2 h-9 px-4 sm:px-6 rounded-xl shadow-xl transition-all active:scale-95" onClick={handleExport} disabled={(images.length === 0 && !hasHeader) || isExporting}>
            {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <div className="flex items-center gap-2"><Download className="h-4 w-4" /><span className="hidden xs:inline">{t.exportJpg}</span></div>}
          </Button>
        </div>
      </header>
      <main className="flex-1 flex overflow-hidden relative">
        <div className="flex-1 overflow-y-auto bg-muted/30 relative">
          <div className="min-h-full flex flex-col items-center justify-center py-10 relative">
            <div ref={previewRef} className="relative bg-white shadow-[0_40px_100px_-20px_rgba(0,0,0,0.45)] rounded-sm overflow-hidden border border-border shrink-0" style={{ width: 'min(90vw, 450px)', aspectRatio: `${aspectRatio.ratio}`, background: bgImageUrl ? 'none' : (activeGradient !== 'none' ? activeGradient : bgColor) }}>
              {bgImageUrl && <div className="absolute inset-0 z-0 pointer-events-none" style={{ backgroundImage: `url(${bgImageUrl})`, backgroundSize: bgImageMode === 'repeat' ? 'auto' : bgImageMode, backgroundRepeat: bgImageMode === 'repeat' ? 'repeat' : 'no-repeat', backgroundPosition: 'center' }} />}
              <div className="absolute inset-0 z-10">
                <div className="relative w-full h-full">
                  {hasHeader && !showConfig && (
                    <div className={cn("absolute top-0 left-0 w-full flex items-center px-0 overflow-hidden z-30 group/header", "bg-primary/5 ring-1 ring-primary/20")} style={{ height: `${headerHeight}%`, top: `${outerPadding/4.5}%`, left: `${outerPadding/4.5}%`, width: `${100 - (outerPadding*2)/4.5}%` }}>
                      {headerColumns.map((col, idx) => (
                        <div key={col.id} className={cn("h-full flex items-center px-4 relative group/col", isDraggingHeaderColSplitter === idx && "bg-primary/10", col.align === 'center' ? 'justify-center text-center' : col.align === 'right' ? 'justify-end text-right' : 'justify-start text-left')} style={{ width: `${col.weight}%` }}>
                          {col.type === 'text' ? <span className={cn("text-[11px] font-black uppercase tracking-widest leading-none", (bgColor === '#000000' || activeGradient.includes('#232526')) ? 'text-white' : 'text-foreground')}>{col.content}</span> :
                            col.content ? <img src={col.content} className="max-h-[70%] w-auto object-contain" alt="H" draggable={false} /> : <div className="w-full h-full flex items-center justify-center opacity-20 border-2 border-dashed border-primary/40 rounded-xl shadow-inner"><ImageIcon className="h-5 w-5" /></div>}
                          
                          {idx < headerColumns.length - 1 && (
                            <div className="absolute top-0 right-0 w-8 h-full translate-x-1/2 cursor-ew-resize z-40 flex items-center justify-center group/colsplit touch-none" onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingHeaderColSplitter(idx); }} onTouchStart={(e) => { e.stopPropagation(); setIsDraggingHeaderColSplitter(idx); }}><div className={cn("w-1.5 h-1/2 bg-primary/30 group-hover/colsplit:bg-primary rounded-full shadow-lg", isDraggingHeaderColSplitter === idx && "bg-primary h-full")} /></div>
                          )}
                        </div>
                      ))}
                      <div className="absolute bottom-[-12px] left-0 w-full h-6 flex items-center justify-center cursor-ns-resize z-50 group/hsplit touch-none" style={{ touchAction: 'none' }} onMouseDown={(e) => { e.preventDefault(); setIsDraggingHeaderHeightSplitter(true); }} onTouchStart={(e) => { e.stopPropagation(); setIsDraggingHeaderHeightSplitter(true); }}>
                        <div className={cn("w-16 h-1.5 rounded-full bg-primary/20 group-hover/hsplit:bg-primary/60 transition-all shadow-sm", isDraggingHeaderHeightSplitter && "bg-primary w-20 h-2 shadow-lg")} />
                      </div>
                    </div>
                  )}
                  {sectionsLayout.map((section, idx) => {
                    const sImgs = images.filter(img => img.sectionId === section.id).sort((a,b) => a.order - b.order);
                    const layoutData = sectionLayoutsData[section.id] || [];
                    const isHovered = draggedImageId && activeSection === section.id;
                    
                    return (
                      <div 
                        key={section.id} 
                        className={cn("absolute transition-all duration-150 group", draggedImageId && "hover:bg-primary/5")} 
                        style={{ 
                          top: `${section.top}%`, 
                          height: `${section.height}%`, 
                          left: `${outerPadding/4.5}%`, 
                          width: `${100 - (outerPadding*2)/4.5}%` 
                        }} 
                      >
                        {isHovered && (
                          <div className="absolute inset-0 bg-primary/10 border-4 border-dashed border-primary/40 rounded-2xl animate-pulse flex items-center justify-center pointer-events-none z-[45]">
                            <Plus className="h-8 w-8 text-primary/40" />
                          </div>
                        )}
                        
                        {sImgs.length === 0 ? <div className="w-full h-full flex flex-col items-center justify-center gap-2 animate-pulse"><PlusCircle className="h-8 w-8 text-muted-foreground/40" /><span className="text-[8px] font-black uppercase text-muted-foreground/40 tracking-widest">{t.selectToEdit}</span></div> :
                          <div className="w-full h-full relative overflow-hidden">
                            {sImgs.map((img, i) => {
                              const cell = layoutData[i]; if (!cell) return null;
                              const isInsertionPoint = isHovered && insertionIndex === i;

                              return (
                                <div key={img.id} className="contents">
                                  {isInsertionPoint && (
                                    <div 
                                      className="absolute bg-primary/40 z-[49] animate-pulse border-2 border-primary rounded-xl"
                                      style={{ left: `${cell.x - 1}%`, top: `${cell.y}%`, width: '2%', height: `${cell.h}%` }}
                                    />
                                  )}
                                  <Popover open={menuImageId === img.id} onOpenChange={(open) => {
                                    if (!open) setMenuImageId(null);
                                  }}>
                                    <PopoverTrigger asChild>
                                      <div 
                                        className={cn(
                                          "absolute overflow-hidden group/img select-none transition-all duration-150", 
                                          draggedImageId === img.id && "opacity-40 scale-95 grayscale blur-[1px] z-50",
                                          "cursor-pointer"
                                        )} 
                                        style={{ left: `${cell.x}%`, top: `${cell.y}%`, width: `${cell.w}%`, height: `${cell.h}%` }}
                                        onPointerDown={(e) => handlePointerDown(e, img.id)}
                                        onPointerUp={handlePointerUp}
                                        onClick={(e) => {
                                          if (wasLongPress.current) {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            return;
                                          }
                                          setMenuImageId(img.id);
                                        }}
                                      >
                                        <div className="w-full h-full relative overflow-hidden bg-muted/20 shadow-inner" style={{ borderRadius: `${borderRadius}px` }}>
                                          <img src={img.previewUrl || img.url} alt="" className="absolute max-w-none pointer-events-none" style={{ width: `${(100 / img.crop.width) * 100}%`, height: `${(100 / img.crop.height) * 100}%`, left: `-${(img.crop.x / img.crop.width) * 100}%`, top: `-${(img.crop.y / img.crop.height) * 100}%` }} />
                                          
                                          {longPressActive === img.id && (
                                            <div className="absolute inset-0 bg-primary/20 flex items-center justify-center z-50 pointer-events-none">
                                              <div className="w-10 h-10 relative">
                                                 <svg className="w-full h-full -rotate-90">
                                                   <circle cx="20" cy="20" r="16" stroke="currentColor" strokeWidth="4" fill="transparent" className="text-white/20" />
                                                   <circle cx="20" cy="20" r="16" stroke="currentColor" strokeWidth="4" fill="transparent" strokeDasharray="100.5" strokeDashoffset={100.5 - (100.5 * longPressProgress) / 100} className="text-primary" />
                                                 </svg>
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-44 p-1.5 flex flex-col gap-1 rounded-2xl shadow-2xl border-2 z-[200]">
                                      <Button variant="ghost" size="sm" className="justify-start font-black h-9 text-[10px] uppercase gap-2 rounded-xl focus:bg-primary/20 cursor-pointer" onClick={() => { setAdjustingImageId(img.id); setMenuImageId(null); }}>
                                        <Crop className="h-4 w-4 text-primary"/> Recortar
                                      </Button>
                                      <Button variant="ghost" size="sm" className="justify-start font-black h-9 text-[10px] uppercase gap-2 rounded-xl focus:bg-indigo-50 cursor-pointer" onClick={() => setMenuImageId(null)}>
                                        <Maximize className="h-4 w-4 text-indigo-500"/> Ajustar Tamaño
                                      </Button>
                                      <Separator className="my-1" />
                                      <Button variant="ghost" size="sm" className="justify-start font-black h-9 text-[10px] uppercase gap-2 text-destructive hover:text-destructive hover:bg-destructive/10 rounded-xl focus:bg-destructive/5 cursor-pointer" onClick={() => { removeImage(img.id); setMenuImageId(null); }}>
                                        <Trash2 className="h-4 w-4"/> Eliminar
                                      </Button>
                                    </PopoverContent>
                                  </Popover>
                                </div>
                              );
                            })}
                          </div>}
                        
                        {!draggedImageId && !showConfig && (
                          <div className="absolute bottom-3 right-3 flex gap-2 z-40 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button 
                              size="icon" 
                              className="h-10 w-10 rounded-full shadow-2xl bg-primary active:scale-90" 
                              onClick={(e) => { e.stopPropagation(); document.getElementById(`upload-${section.id}`)?.click(); }}
                            >
                              <Plus className="h-5 w-5" />
                            </Button>
                            <input type="file" id={`upload-${section.id}`} multiple accept="image/*" className="hidden" onChange={(e) => handleAddImages(e, section.id)} />
                          </div>
                        )}
                        
                        {idx < sectionsLayout.length - 1 && !showConfig && (
                          <div 
                            className="absolute bottom-[-12px] left-1/2 -translate-x-1/2 w-32 h-6 flex items-center justify-center cursor-ns-resize z-[48] group/splitter touch-none" 
                            style={{ touchAction: 'none' }}
                            onMouseDown={(e) => {
                              const s1 = sectionsLayout[idx]; const s2 = sectionsLayout[idx + 1];
                              if (s1 && s2) { e.preventDefault(); e.stopPropagation(); setIsDraggingSplitter(idx); }
                            }} 
                            onTouchStart={(e) => {
                              const s1 = sectionsLayout[idx]; const s2 = sectionsLayout[idx + 1];
                              if (s1 && s2) { e.stopPropagation(); setIsDraggingSplitter(idx); }
                            }}
                          >
                            <div className={cn("w-16 h-1.5 rounded-full bg-primary/20 group-hover/splitter:bg-primary/60 transition-all shadow-sm flex items-center justify-center gap-1", isDraggingSplitter === idx && "bg-primary w-24 h-2 shadow-lg")}>
                               <div className="w-1 h-1 bg-white/40 rounded-full" />
                               <div className="w-1 h-1 bg-white/40 rounded-full" />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            
            {!showConfig && (
              <div className="fixed bottom-6 right-6 z-[100] lg:hidden">
                <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
                  <Button 
                    size="icon" 
                    className="h-14 w-14 rounded-full shadow-2xl bg-slate-800 text-white hover:bg-slate-900 border-4 border-card active:scale-95"
                    onClick={() => setIsMenuOpen(true)}
                  >
                    <Settings2 className="h-6 w-6" />
                  </Button>
                  <SheetContent side="right" className="w-[85%] sm:w-[400px] p-0 bg-background overflow-hidden flex flex-col z-[200]">
                    <SheetHeader className="p-4 bg-primary/5 border-b shrink-0">
                      <SheetTitle className="text-xs font-black uppercase tracking-widest text-primary">Ajustes del Collage</SheetTitle>
                      <SheetDescription className="sr-only">Personalización de diseño del collage</SheetDescription>
                      <Button className="w-full h-12 bg-primary hover:bg-primary/90 text-white font-black rounded-xl shadow-lg transition-all active:scale-95 text-xs uppercase tracking-widest gap-2" onClick={handleExport} disabled={(images.length === 0 && !hasHeader) || isExporting}>
                         {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <div className="flex items-center gap-2"><Download className="h-4 w-4" /><span>{t.exportJpg}</span></div>}
                       </Button>
                    </SheetHeader>
                    <div className="flex-1 overflow-y-auto">{renderSidebarControls()}</div>
                    
                    {/* Boton de cierre manual para mayor facilidad táctil */}
                    <div className="p-4 bg-muted/20 border-t shrink-0">
                      <Button variant="outline" className="w-full h-12 rounded-xl font-black uppercase text-xs gap-2" onClick={() => setIsMenuOpen(false)}>
                        <X className="h-4 w-4" /> Cerrar Ajustes
                      </Button>
                    </div>
                  </SheetContent>
                </Sheet>
              </div>
            )}
          </div>
        </div>
        <aside className="hidden lg:flex w-80 bg-card border-l border-border flex-col shrink-0 shadow-2xl z-20">
          <div className="flex-1 overflow-y-auto">{renderSidebarControls()}</div>
          <div className="p-6 border-t bg-muted/50">
            <Button className="w-full h-14 bg-primary text-white font-black rounded-xl shadow-2xl gap-2 active:scale-95 transition-all" onClick={handleExport} disabled={(images.length === 0 && !hasHeader) || isExporting}>
              {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <div className="flex items-center gap-2"><Download className="h-4 w-4" /><span>EXPORTAR JPG</span></div>}
            </Button>
          </div>
        </aside>
      </main>
      <Dialog open={adjustingImageId !== null} onOpenChange={(open) => !open && setAdjustingImageId(null)}>
        <DialogContent className="max-w-2xl w-[95vw] h-[90vh] md:h-[85vh] rounded-[2rem] p-0 overflow-hidden border-none shadow-2xl flex flex-col bg-background [&>button]:hidden">
          <DialogHeader className="p-4 bg-primary text-white shrink-0">
            <DialogTitle className="text-sm font-black uppercase tracking-widest">Editor de Recorte</DialogTitle>
            <DialogDescription className="sr-only">Ajusta el área visible de la fotografía seleccionada</DialogDescription>
          </DialogHeader>
          {currentAdjustingImage && <CropEditorContent img={currentAdjustingImage} onApply={(newCrop) => { updateImageCrop(currentAdjustingImage.id, newCrop); setAdjustingImageId(null); }} onCancel={() => setAdjustingImageId(null)} onDelete={() => { removeImage(currentAdjustingImage.id); setAdjustingImageId(null); }} />}
        </DialogContent>
      </Dialog>
      <Dialog open={showConfig} onOpenChange={setShowConfig}>
        <DialogContent className="max-w-md w-[95vw] max-h-[90vh] rounded-[2rem] p-4 md:p-6 border-none shadow-2xl bg-background overflow-y-auto">
          <DialogHeader className="space-y-1 shrink-0">
            <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center mx-auto mb-1 border border-primary/20"><LayoutGrid className="h-5 w-5 text-primary" /></div>
            <DialogTitle className="text-lg md:text-xl font-black text-center uppercase tracking-tighter">Mosaico Profesional</DialogTitle>
            <DialogDescription className="text-center text-[10px] font-bold text-muted-foreground uppercase">Configura la estructura inicial de tu diseño</DialogDescription>
          </DialogHeader>
          <div className="py-2 space-y-6">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Formato del Collage</Label>
              <div className="grid grid-cols-3 gap-2">
                {ASPECT_RATIOS.map(item => (
                  <Button key={item.id} variant={aspectRatio.id === item.id ? 'default' : 'outline'} className={cn("h-14 md:h-16 flex-col gap-1 rounded-xl shadow-md border-2 p-1", aspectRatio.id === item.id && "border-primary")} onClick={() => setAspectRatio(item)}><item.icon className="h-4 w-4" /><span className="text-[7px] md:text-[8px] font-black uppercase leading-tight">{t[item.label as keyof typeof t]}</span></Button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">¿Cabecera?</Label>
                <div className="flex items-center gap-3 bg-muted/60 p-3 rounded-xl justify-between border border-border/50">
                  <span className="text-xs font-black uppercase">{hasHeader ? 'SÍ' : 'NO'}</span>
                  <Switch checked={hasHeader} onCheckedChange={setHasHeader} className="scale-90" />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Nº Secciones</Label>
                <Select value={numSections.toString()} onValueChange={v => setNumSections(parseInt(v))}>
                  <SelectTrigger className="h-11 font-black rounded-xl bg-muted/60 border-2 border-primary focus:ring-primary">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[1002] max-h-[300px] overflow-y-auto">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                      <SelectItem key={n} value={n.toString()} className="font-bold cursor-pointer">
                        {n} {n === 1 ? 'Sección' : 'Secciones'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter className="shrink-0 pt-4">
            <Button className="w-full h-12 md:h-14 bg-primary hover:bg-primary/90 text-white font-black rounded-xl shadow-lg shadow-primary/20 text-xs md:text-sm uppercase tracking-widest gap-2 active:scale-95" onClick={startProject}>
              Comenzar Diseño <Check className="h-4 w-4 md:h-5 md:w-5" />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={showExitConfirm} onOpenChange={setShowExitConfirm}>
        <AlertDialogContent className="rounded-[2.5rem] border-none shadow-2xl p-6 md:p-10 bg-background">
          <AlertDialogHeader className="space-y-4">
            <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto border-2 border-destructive/20"><AlertTriangle className="h-8 w-8 text-destructive" /></div>
            <div className="space-y-2 text-center">
              <AlertDialogTitle className="text-2xl font-black uppercase tracking-tighter">¿Cerrar Editor?</AlertDialogTitle>
              <AlertDialogDescription className="text-muted-foreground font-bold text-sm leading-relaxed">Se perderá todo el progreso de tu diseño actual. ¿Estás seguro de que quieres volver al menú principal?</AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2 pt-6">
            <AlertDialogCancel className="h-12 rounded-xl font-black uppercase tracking-widest text-[10px] sm:flex-1 border-2 shadow-md">Continuar Diseñando</AlertDialogCancel>
            <AlertDialogAction className="h-12 rounded-xl font-black uppercase tracking-widest text-[10px] sm:flex-1 bg-destructive hover:bg-destructive/90 text-white shadow-2xl" onClick={() => router.push('/')}>Sí, Salir y Borrar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
