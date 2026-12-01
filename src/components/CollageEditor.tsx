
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
  Pencil,
  Layers,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Maximize,
  Frame,
  Image as BgImageIcon,
  Crop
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
  DialogDescription,
  DialogFooter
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

type EditMode = 'none' | 'adjust' | 'move-image' | 'move-section';
type BgMode = 'cover' | 'contain' | 'repeat';

interface CollageImage {
  id: string;
  url: string;
  previewUrl: string; // Versión comprimida para rendimiento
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

// Genera una miniatura ligera para la vista previa
const generateThumbnail = (file: File): Promise<string> => {
  return new Promise((resolve) => {
    const img = new window.Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxDim = 450;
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
      resolve(canvas.toDataURL('image/jpeg', 0.6));
    };
    img.src = url;
  });
};

function getSmartLayout(imgs: CollageImage[], containerWidth: number, containerHeight: number, gapPercent: number): CellLayout[] {
  if (imgs.length === 0) return [];
  
  const croppedAspects = imgs.map(img => {
    const cropW = (img.crop.width / 100) * img.aspectRatio;
    const cropH = (img.crop.height / 100) * 1;
    return cropW / cropH;
  });

  let bestLayout: CellLayout[] = [];
  let maxMinHeight = 0;

  for (let numRows = 1; numRows <= 5; numRows++) {
    const itemsPerRow = Math.ceil(imgs.length / numRows);
    const rowHeight = containerHeight / numRows;
    
    let currentLayout: CellLayout[] = [];
    let currentMinHeightInLayout = Infinity;

    for (let r = 0; r < numRows; r++) {
      const rowStartIdx = r * itemsPerRow;
      const rowEndIdx = Math.min((r + 1) * itemsPerRow, imgs.length);
      const rowSize = rowEndIdx - rowStartIdx;
      
      if (rowSize <= 0) continue;

      const rowAspects = croppedAspects.slice(rowStartIdx, rowEndIdx);
      const totalAspect = rowAspects.reduce((a, b) => a + b, 0);
      
      const availableW = containerWidth - (gapPercent * (rowSize + 1));
      let h = availableW / totalAspect;
      if (h > (rowHeight - (gapPercent * 2))) h = rowHeight - (gapPercent * 2);
      
      currentMinHeightInLayout = Math.min(currentMinHeightInLayout, h);

      const rowW = totalAspect * h;
      const offsetX = gapPercent + (containerWidth - rowW - (gapPercent * (rowSize + 1))) / 2;
      
      let currentX = offsetX;
      for (let i = 0; i < rowSize; i++) {
        const itemIdx = rowStartIdx + i;
        const itemW = rowAspects[i] * h;
        currentLayout[itemIdx] = {
          x: currentX,
          y: (r * rowHeight + (rowHeight - h) / 2),
          w: itemW,
          h: h
        };
        currentX += itemW + gapPercent;
      }
    }

    if (currentMinHeightInLayout > maxMinHeight) {
      maxMinHeight = currentMinHeightInLayout;
      bestLayout = [...currentLayout];
    }
  }

  return bestLayout;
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

  const handleGlobalUp = useCallback(() => {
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
      window.addEventListener('mouseup', handleGlobalUp);
      window.addEventListener('touchmove', onMove, { passive: false });
      window.addEventListener('touchend', handleGlobalUp);
      return () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', handleGlobalUp);
        window.removeEventListener('touchmove', onMove);
        window.removeEventListener('touchend', handleGlobalUp);
      };
    }
  }, [isDragging, handleGlobalMove, handleGlobalUp]);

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
    <>
      <div className="px-4 py-2 bg-primary text-white flex items-center justify-between shrink-0 shadow-md h-12">
        <div className="flex items-center gap-2">
          <Crop className="h-4 w-4"/> 
          <DialogTitle className="text-xs font-black uppercase tracking-tighter">Recorte de Imagen</DialogTitle>
          <DialogDescription className="sr-only">Recorta y encuadra la fotografía seleccionada</DialogDescription>
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-white hover:bg-white/20 rounded-full" onClick={onCancel}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      
      <div className="flex-1 p-0 md:p-0 flex flex-col gap-4 items-center justify-center min-h-0 overflow-hidden bg-muted/20">
        <div className="w-full flex-1 flex items-center justify-center relative min-h-0 p-4">
          <div className="relative aspect-square h-full max-h-full flex items-center justify-center bg-slate-200/50 rounded-2xl shadow-inner overflow-hidden border-2 border-border/20 p-2">
             <div 
              ref={containerRef}
              className="relative bg-white shadow-2xl cursor-crosshair touch-none" 
              style={{ 
                aspectRatio: 1,
                width: '100%',
                height: '100%',
                maxWidth: '100%',
                maxHeight: '100%'
              }}
              onContextMenu={(e) => e.preventDefault()}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <div style={{ position: 'relative', width: imgAspect >= 1 ? '100%' : `${imgAspect * 100}%`, height: imgAspect >= 1 ? `${(1/imgAspect) * 100}%` : '100%' }}>
                  <img 
                    src={img.previewUrl || img.url} 
                    className="w-full h-full object-contain opacity-40 pointer-events-none select-none" 
                    draggable={false} 
                    alt=""
                  />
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
                        src={img.previewUrl || img.url} 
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

        <div className="w-full flex gap-2 shrink-0 px-4 pb-2">
          <Button variant="outline" size="sm" className="flex-1 h-9 rounded-xl font-black text-[10px] uppercase tracking-widest gap-2 shadow-sm" onClick={() => setLocalCrop({ x: 0, y: 0, width: 100, height: 100 })}>
            <RotateCcw className="h-3.5 w-3.5" /> Restaurar
          </Button>
          <Button variant="outline" size="sm" className="flex-1 h-9 rounded-xl font-black text-[10px] uppercase tracking-widest gap-2 text-destructive hover:bg-destructive/10" onClick={onDelete}>
             <Trash2 className="h-3.5 w-3.5" /> Eliminar
          </Button>
        </div>
      </div>
      
      <div className="p-3 md:p-4 border-t bg-background shrink-0 w-full">
         <Button className="w-full h-10 bg-primary hover:bg-primary/90 text-white font-black rounded-xl uppercase tracking-[0.1em] shadow-xl shadow-primary/20 active:scale-95 text-xs gap-2" onClick={() => onApply(localCrop)}>
            Aplicar Ajustes <Check className="h-4 w-4"/>
         </Button>
      </div>
    </>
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
  const [editMode, setEditMode] = useState<EditMode>('none');
  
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
  const [dragOverImageId, setDragOverImageId] = useState<string | null>(null);
  const [dropPosition, setDropPosition] = useState<'left' | 'right' | null>(null);

  useEffect(() => {
    setMounted(true);
    const savedLang = localStorage.getItem('pref-lang') as Language;
    if (savedLang === 'en' || savedLang === 'es') setLang(savedLang);
  }, []);

  useEffect(() => {
    const hasWork = images.length > 0 || (hasHeader && headerColumns.some(c => c.content));
    
    if (hasWork && window.history.state?.protected !== true) {
      window.history.pushState({ protected: true }, '');
    }

    const handlePopState = () => {
      if (isMenuOpen) {
        setIsMenuOpen(false);
        window.history.pushState({ protected: true }, '');
      } else if (hasWork) {
        setShowExitConfirm(true);
        window.history.pushState({ protected: true }, '');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isMenuOpen, images, hasHeader, headerColumns]);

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
      const previewUrl = await generateThumbnail(file); // Generar miniatura optimizada
      const img = new window.Image();
      img.src = url;
      await new Promise(r => img.onload = r);
      return {
        id: Math.random().toString(36).substring(2, 9),
        url, 
        previewUrl,
        file, 
        sectionId, 
        crop: { x: 0, y: 0, width: 100, height: 100 },
        aspectRatio: img.width / img.height,
        order: nextOrder++
      };
    }));
    setImages(prev => [...prev, ...newImgs]);
    setActiveSection(sectionId);
    e.target.value = '';
  };

  const updateImageCrop = useCallback((id: string, updates: Partial<CollageImage['crop']>) => {
    setImages(prev => prev.map(img => img.id === id ? { ...img, crop: { ...img.crop, ...updates } } : img));
  }, []);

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

  const sectionLayoutsData = useMemo(() => {
    const data: Record<number, CellLayout[]> = {};
    const pW = previewRef.current?.offsetWidth || 450;
    const gapPercent = (spacing / pW) * 100;

    sectionsLayout.forEach(section => {
      const sectionImages = images.filter(img => img.sectionId === section.id).sort((a,b) => a.order - b.order);
      const sectionHeightRelative = (section.height / 100) * (100 / aspectRatio.ratio);
      data[section.id] = getSmartLayout(sectionImages, 100, sectionHeightRelative, gapPercent);
    });
    return data;
  }, [images, sectionsLayout, aspectRatio.ratio, spacing, mounted]);

  const finalizeMove = (id: string, targetSectionId: number) => {
    setImages(prev => {
      const draggedImg = prev.find(img => img.id === id);
      if (!draggedImg) return prev;
      let newImages = prev.filter(img => img.id !== id);
      if (dragOverImageId) {
        const targetIdx = newImages.findIndex(img => img.id === dragOverImageId);
        const insertionIdx = dropPosition === 'left' ? targetIdx : targetIdx + 1;
        const updatedImg = { ...draggedImg, sectionId: targetSectionId };
        newImages.splice(insertionIdx, 0, updatedImg);
        return newImages.map((img, i) => ({ ...img, order: i }));
      } else {
        return [...newImages, { ...draggedImg, sectionId: targetSectionId, order: Date.now() }];
      }
    });
  };

  const handleGlobalMouseUp = useCallback(() => {
    if (draggedImageId && editMode === 'move-image') {
      finalizeMove(draggedImageId, activeSection);
    }
    
    setIsDraggingSplitter(null);
    setIsDraggingHeaderColSplitter(null);
    setIsDraggingHeaderHeightSplitter(false);
    setDraggedImageId(null);
    setDragOverImageId(null);
    setDropPosition(null);

    if (typeof window !== 'undefined') {
      window.getSelection()?.removeAllRanges();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    }
  }, [draggedImageId, editMode, activeSection, dragOverImageId, dropPosition]);

  const handleGlobalMove = useCallback((clientX: number, clientY: number) => {
    if (!previewRef.current) return;
    const rect = previewRef.current.getBoundingClientRect();

    if (isDraggingHeaderHeightSplitter) {
      const mouseY = clientY - rect.top;
      const mouseYPercent = Math.max(5, Math.min(40, (mouseY / rect.height) * 100));
      setHeaderHeight(mouseYPercent);
      return;
    }

    if (isDraggingSplitter !== null) {
      const mouseY = clientY - rect.top;
      const mouseYPercent = (mouseY / rect.height) * 100;
      const s1 = sectionsLayout[isDraggingSplitter];
      const s2 = sectionsLayout[isDraggingSplitter + 1];
      const pairPhysicalHeight = s1.height + s2.height;
      const pairPhysicalTop = s1.top;
      const relativeY = (mouseYPercent - pairPhysicalTop) / pairPhysicalHeight;
      const clampedRelativeY = Math.max(0.1, Math.min(0.9, relativeY));
      const totalShares = sectionSplits[isDraggingSplitter] + sectionSplits[isDraggingSplitter + 1];
      const newSplits = [...sectionSplits];
      newSplits[isDraggingSplitter] = totalShares * clampedRelativeY;
      newSplits[isDraggingSplitter + 1] = totalShares * (1 - clampedRelativeY);
      setSectionSplits(newSplits);
      return;
    }

    if (isDraggingHeaderColSplitter !== null) {
      const mouseX = clientX - rect.left;
      const mouseXPercent = (mouseX / rect.width) * 100;
      let cumulativeWeight = 0;
      for (let i = 0; i < isDraggingHeaderColSplitter; i++) cumulativeWeight += headerColumns[i].weight;
      const col1 = headerColumns[isDraggingHeaderColSplitter];
      const col2 = headerColumns[isDraggingHeaderColSplitter + 1];
      const pairTotalWeight = col1.weight + col2.weight;
      const relativeMouseX = mouseXPercent - cumulativeWeight;
      const newWeight1 = Math.max(5, Math.min(pairTotalWeight - 5, relativeMouseX));
      const newWeight2 = pairTotalWeight - newWeight1;
      const newCols = [...headerColumns];
      newCols[isDraggingHeaderColSplitter] = { ...col1, weight: newWeight1 };
      newCols[isDraggingHeaderColSplitter + 1] = { ...col2, weight: newWeight2 };
      setHeaderColumns(newCols);
      return;
    }

    if (draggedImageId && editMode === 'move-image') {
      const elAtPoint = document.elementFromPoint(clientX, clientY);
      const imgEl = elAtPoint?.closest('[data-sticker-id]');
      if (imgEl) {
        const id = imgEl.getAttribute('data-sticker-id');
        if (id && id !== draggedImageId) {
          const r = imgEl.getBoundingClientRect();
          const xPos = clientX - r.left;
          setDragOverImageId(id);
          setDropPosition(xPos < r.width / 2 ? 'left' : 'right');
        }
      } else {
        setDragOverImageId(null);
        setDropPosition(null);
      }
    }
  }, [isDraggingHeaderHeightSplitter, isDraggingSplitter, isDraggingHeaderColSplitter, sectionsLayout, sectionSplits, headerColumns, draggedImageId, editMode, dropPosition]);

  useEffect(() => {
    const handleMove = (e: MouseEvent | TouchEvent) => {
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
      handleGlobalMove(clientX, clientY);
    };

    const handleUp = () => handleGlobalMouseUp();

    if (draggedImageId || isDraggingSplitter !== null || isDraggingHeaderColSplitter !== null || isDraggingHeaderHeightSplitter) {
      window.addEventListener('mousemove', handleMove);
      window.addEventListener('mouseup', handleUp);
      window.addEventListener('touchmove', handleMove, { passive: false });
      window.addEventListener('touchend', handleUp);
      return () => {
        window.removeEventListener('mousemove', handleMove);
        window.removeEventListener('mouseup', handleUp);
        window.removeEventListener('touchmove', handleMove);
        window.removeEventListener('touchend', handleUp);
      };
    }
  }, [draggedImageId, isDraggingSplitter, isDraggingHeaderColSplitter, isDraggingHeaderHeightSplitter, handleGlobalMove, handleGlobalMouseUp]);

  const moveSection = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= numSections) return;
    const newSplits = [...sectionSplits];
    const tempSplit = newSplits[index];
    newSplits[index] = newSplits[targetIdx];
    newSplits[targetIdx] = tempSplit;
    setSectionSplits(newSplits);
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
    setDraggedImageId(id);
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleImageDragOver = (e: React.DragEvent, id: string) => {
    if (editMode !== 'move-image' || id === draggedImageId) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    setDragOverImageId(id);
    setDropPosition(x < rect.width / 2 ? 'left' : 'right');
  };

  const handleImageDrop = (e: React.DragEvent, targetSectionId: number) => {
    if (editMode !== 'move-image') return;
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain');
    finalizeMove(id, targetSectionId);
    handleGlobalMouseUp();
  };

  const handleExport = async () => {
    if (images.length === 0 && !hasHeader) return;
    setIsExporting(true);
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx || !previewRef.current) return;
      
      const baseW = 2400; 
      const baseH = baseW / aspectRatio.ratio;
      canvas.width = baseW;
      canvas.height = baseH;
      
      const previewW = previewRef.current.offsetWidth || 450;
      const exportScale = baseW / previewW;
      
      const outerPad = outerPadding * exportScale;
      
      if (bgImageUrl) {
        const bgImg = new window.Image();
        bgImg.src = bgImageUrl;
        await new Promise(r => bgImg.onload = r);
        if (bgImageMode === 'repeat') {
          const pattern = ctx.createPattern(bgImg, 'repeat');
          if (pattern) { ctx.fillStyle = pattern; ctx.fillRect(0, 0, canvas.width, canvas.height); }
        } else if (bgImageMode === 'cover') {
          const imgAspect = bgImg.width / bgImg.height;
          const canvasAspect = canvas.width / canvas.height;
          let drawW, drawH, dx, dy;
          if (imgAspect > canvasAspect) { drawH = canvas.height; drawW = drawH * imgAspect; dx = (canvas.width - drawW) / 2; dy = 0; }
          else { drawW = canvas.width; drawH = drawW / imgAspect; dx = 0; dy = (canvas.height - drawH) / 2; }
          ctx.drawImage(bgImg, dx, dy, drawW, drawH);
        } else { 
          const imgAspect = bgImg.width / bgImg.height;
          const canvasAspect = canvas.width / canvas.height;
          let drawW, drawH, dx, dy;
          if (imgAspect > canvasAspect) { drawW = canvas.width; drawH = drawW / imgAspect; dx = 0; dy = (canvas.height - drawH) / 2; }
          else { drawH = canvas.height; drawW = drawH * imgAspect; dx = (canvas.width - drawW) / 2; dy = 0; }
          ctx.drawImage(bgImg, dx, dy, drawW, drawH);
        }
      } else if (activeGradient !== 'none') {
        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        if (activeGradient.includes('#ff9a9e')) { grad.addColorStop(0, '#ff9a9e'); grad.addColorStop(1, '#fecfef'); }
        else if (activeGradient.includes('#30cfd0')) { grad.addColorStop(0, '#30cfd0'); grad.addColorStop(1, '#330867'); }
        else if (activeGradient.includes('#11998e')) { grad.addColorStop(0, '#11998e'); grad.addColorStop(1, '#38ef7d'); }
        else if (activeGradient.includes('#232526')) { grad.addColorStop(0, '#232526'); grad.addColorStop(1, '#414345'); }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else { ctx.fillStyle = bgColor; ctx.fillRect(0, 0, canvas.width, canvas.height); }

      if (hasHeader) {
        const hHeight = (headerHeight / 100) * canvas.height;
        let currentX = 0;
        for (const col of headerColumns) {
          const colW = (col.weight / 100) * canvas.width;
          const centerX = currentX + (colW / 2);
          const leftX = currentX + (20 * exportScale);
          const rightX = currentX + colW - (20 * exportScale);
          const drawX = col.align === 'left' ? leftX : col.align === 'right' ? rightX : centerX;
          if (col.type === 'text' && col.content) {
            ctx.fillStyle = (bgColor === '#000000' || activeGradient.includes('#232526')) ? 'white' : 'black';
            ctx.font = `bold ${11 * exportScale}px sans-serif`;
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

      const usableW = canvas.width - (outerPad * 2);
      const usableH = canvas.height - (outerPad * 2);

      const gapPercentageForSmartLayout = (spacing / previewW) * 100;

      for (const section of sectionsLayout) {
        const sImgs = images.filter(img => img.sectionId === section.id).sort((a,b) => a.order - b.order);
        if (sImgs.length === 0) continue;
        
        const sTop = outerPad + (section.top / 100) * usableH;
        const sHeight = (section.height / 100) * usableH;
        const sWidth = usableW;
        
        const sHeightRelative = (section.height / 100) * (100 / aspectRatio.ratio);
        const justifiedLayout = getSmartLayout(sImgs, 100, sHeightRelative, gapPercentageForSmartLayout);

        for (let i = 0; i < sImgs.length; i++) {
          const imgData = sImgs[i];
          const layout = justifiedLayout[i];
          if (!layout) continue;

          const cellX = outerPad + (layout.x / 100) * sWidth;
          const cellY = sTop + (layout.y / 100) * sHeight;
          const cellW = (layout.w / 100) * sWidth;
          const cellH = (layout.h / 100) * sHeight;
          if (cellW <= 0 || cellH <= 0) continue;
          
          // IMPORTANTE: Para exportar usamos la URL original de alta resolución
          const img = new window.Image();
          img.src = imgData.url;
          await new Promise(r => img.onload = r);
          
          ctx.save();
          if (borderRadius > 0) {
            const r = borderRadius * exportScale;
            ctx.beginPath(); ctx.moveTo(cellX + r, cellY); ctx.lineTo(cellX + cellW - r, cellY); ctx.quadraticCurveTo(cellX + cellW, cellY, cellX + cellW, cellY + r); ctx.lineTo(cellX + cellW, cellY + cellH - r); ctx.quadraticCurveTo(cellX + cellW, cellY + cellH, cellX + cellW - r, cellY + cellH); ctx.lineTo(cellX + r, cellY + cellH); ctx.quadraticCurveTo(cellX, cellY + cellH, cellX, cellY + cellH - r); ctx.lineTo(cellX, cellY + r); ctx.quadraticCurveTo(cellX, cellY, cellX + r, cellY); ctx.closePath(); ctx.clip();
          } else {
            ctx.beginPath(); ctx.rect(cellX, cellY, cellW, cellH); ctx.clip();
          }
          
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
              key={item.id} variant={aspectRatio.id === item.id ? 'default' : 'outline'} className="h-14 flex-col gap-1 rounded-xl shadow-md border-2" onClick={() => setAspectRatio(item)}>
              <item.icon className="h-4 w-4" />
              <span className="text-[8px] font-black uppercase">{t[item.label as keyof typeof t]}</span>
            </Button>
          ))}
        </div>
      </div>
      <Separator />
      
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Maximize className="h-4 w-4 text-primary" />
          <h2 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t.borderRadius}</h2>
        </div>
        <div className="space-y-2">
          <div className="flex justify-between">
            <Label className="text-[9px] font-black uppercase text-muted-foreground tracking-widest">{t.rounding}</Label>
            <span className="text-[10px] font-bold">{borderRadius} px</span>
          </div>
          <Slider value={[borderRadius]} onValueChange={v => setBorderRadius(v[0])} min={0} max={50} step={1} />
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
                <div key={col.id} className="p-2 bg-background rounded-lg border-2 border-border shadow-md space-y-2 relative group">
                   <button onClick={() => setHeaderColumns(prev => {
                     const filtered = prev.filter(c => c.id !== col.id);
                     if (filtered.length === 0) return [];
                     const totalWeight = filtered.reduce((acc, c) => acc + c.weight, 0);
                     return filtered.map(c => ({ ...c, weight: (c.weight / totalWeight) * 100 }));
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
                   {col.type === 'text' ? (
                     <Input placeholder="Texto..." value={col.content} onChange={e => setHeaderColumns(prev => prev.map(c => c.id === col.id ? {...c, content: e.target.value} : c))} className="h-8 text-[10px] font-bold border-2" />
                   ) : (
                     <div className="space-y-2">
                       {col.content ? (
                         <div className="relative w-full aspect-video rounded-lg border-2 overflow-hidden bg-muted shadow-inner"><img src={col.content} className="w-full h-full object-contain" alt="H" /><button className="absolute top-1 right-1 h-6 w-6 bg-destructive text-white rounded-full flex items-center justify-center shadow-lg" onClick={() => setHeaderColumns(prev => prev.map(c => c.id === col.id ? {...c, content: ''} : c))}><X className="h-3.5 w-3.5"/></button></div>
                       ) : (
                         <Button variant="outline" className="w-full h-8 text-[9px] font-black border-dashed border-2 rounded-xl shadow-sm" onClick={() => document.getElementById(`header-img-${col.id}`)?.click()}>Subir Logo</Button>
                       )}
                       <input type="file" id={`header-img-${col.id}`} accept="image/*" className="hidden" onChange={(e) => {
                         const file = e.target.files?.[0];
                         if (file) setHeaderColumns(prev => prev.map(c => c.id === col.id ? {...c, content: URL.createObjectURL(file)} : c));
                       }} />
                     </div>
                   )}
                </div>
             ))}
             <Button variant="outline" className="w-full h-9 text-[9px] font-black border-dashed border-2 gap-1 rounded-xl shadow-md hover:border-primary transition-colors" onClick={() => setHeaderColumns(prev => {
               const newCount = prev.length + 1;
               const evenWeight = 100 / newCount;
               return [...prev.map(c => ({ ...c, weight: evenWeight })), { 
                 id: Math.random().toString(36).substring(2, 9), 
                 type: 'text', 
                 content: 'Nuevo', 
                 align: 'center', 
                 weight: evenWeight 
               }];
             })}><Plus className="h-3 w-3" />Añadir Columna</Button>
          </div>
        )}
      </div>
      <Separator />
      
      <div className="space-y-4">
        <div className="flex items-center gap-2"><GripVertical className="h-4 w-4 text-primary" /><h2 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t.sections}</h2></div>
        <Select value={numSections.toString()} onValueChange={v => setNumSections(parseInt(v))}>
          <SelectTrigger className="h-10 font-bold rounded-xl bg-card border-2 shadow-md"><SelectValue /></SelectTrigger>
          <SelectContent className="z-[1001]">{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <SelectItem key={n} value={n.toString()} className="font-bold">{n} Secciones</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <Separator />

      <div className="space-y-4">
        <div className="flex items-center gap-2"><Palette className="h-4 w-4 text-primary" /><h2 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t.background}</h2></div>
        
        <div className="space-y-3">
          <Label className="text-[8px] font-black uppercase text-muted-foreground">Color o Degradado</Label>
          <div className="flex flex-wrap gap-2">
            {COLORS.map(c => (
              <button key={c} className={cn("w-7 h-7 rounded-full border-2 border-border shadow-md transition-all active:scale-90 hover:scale-110", bgColor === c && !bgImageUrl && "ring-2 ring-primary")} style={{ backgroundColor: c }} onClick={() => { setBgColor(c); setActiveGradient('none'); setBgImageUrl(null); }} />
            ))}
          </div>
          <Select value={activeGradient} onValueChange={(v) => { setActiveGradient(v); setBgImageUrl(null); }}>
            <SelectTrigger className="h-10 font-bold rounded-xl bg-card border-2 shadow-md"><SelectValue placeholder="Degradados" /></SelectTrigger>
            <SelectContent className="z-[1001]">{GRADIENTS.map(g => <SelectItem key={g.name} value={g.value} className="font-bold">{g.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>

        <div className="space-y-3 pt-2">
          <Label className="text-[8px] font-black uppercase text-muted-foreground">Imagen de Fondo</Label>
          {bgImageUrl ? (
            <div className="space-y-2">
              <div className="relative aspect-video rounded-xl border-2 overflow-hidden shadow-inner bg-muted">
                <img src={bgImageUrl} className="w-full h-full object-contain" alt="BG" />
                <button onClick={() => setBgImageUrl(null)} className="absolute top-1 right-1 w-6 h-6 bg-destructive text-white rounded-full flex items-center justify-center shadow-lg"><X className="h-3 w-3" /></button>
              </div>
              <Select value={bgImageMode} onValueChange={(v: any) => setBgImageMode(v)}>
                <SelectTrigger className="h-8 text-[10px] font-black rounded-lg border-2"><SelectValue /></SelectTrigger>
                <SelectContent className="z-[1001]">
                  <SelectItem value="cover" className="text-[10px] font-bold">Cubrir Fondo</SelectItem>
                  <SelectItem value="contain" className="text-[10px] font-bold">Ajustar Imagen</SelectItem>
                  <SelectItem value="repeat" className="text-[10px] font-bold">Patrón Mosaico</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : (
            <Button variant="outline" className="w-full h-10 text-[9px] font-black border-dashed border-2 rounded-xl gap-2" onClick={() => document.getElementById('bg-img-upload')?.click()}>
              <BgImageIcon className="h-3.5 w-3.5" /> Subir Imagen de Fondo
            </Button>
          )}
          <input type="file" id="bg-img-upload" accept="image/*" className="hidden" onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) setBgImageUrl(URL.createObjectURL(file));
          }} />
        </div>

        <Separator className="opacity-50" />

        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <div className="flex justify-between items-center"><div className="flex items-center gap-1.5"><Layers className="h-3 w-3 text-muted-foreground" /><Label className="text-[9px] font-black uppercase text-muted-foreground">{t.spacing}</Label></div><span className="text-[10px] font-bold">{spacing}px</span></div>
            <Slider value={[spacing]} onValueChange={v => setSpacing(v[0])} min={0} max={50} step={1} />
          </div>
          <div className="space-y-2">
            <div className="flex justify-between items-center"><div className="flex items-center gap-1.5"><Frame className="h-3 w-3 text-muted-foreground" /><Label className="text-[9px] font-black uppercase text-muted-foreground">Bordes del Collage</Label></div><span className="text-[10px] font-bold">{outerPadding}px</span></div>
            <Slider value={[outerPadding]} onValueChange={v => setOuterPadding(v[0])} min={0} max={50} step={1} />
          </div>
        </div>
      </div>
      <Separator />

      <Collapsible open={isInfoOpen} onOpenChange={setIsInfoOpen}>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="w-full flex items-center justify-between p-4 bg-primary/5 hover:bg-primary/10 rounded-xl transition-all shadow-md">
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
            <div className="p-3 bg-muted/50 border rounded-xl shadow-inner"><p className="text-[9px] text-muted-foreground leading-tight">{t.collageSeoFeature1}</p></div>
            <div className="p-3 bg-muted/50 border rounded-xl shadow-inner"><p className="text-[9px] text-muted-foreground leading-tight">{t.collageSeoFeature2}</p></div>
            <div className="p-3 bg-muted/50 border rounded-xl shadow-inner"><p className="text-[9px] text-muted-foreground leading-tight">{t.collageSeoFeature3}</p></div>
            <div className="p-3 bg-muted/50 border rounded-xl shadow-inner"><p className="text-[9px] text-muted-foreground leading-tight">{t.collageSeoFeature4}</p></div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );

  const renderModeToolbar = () => (
    <div className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-md border-t-2 border-border p-3 px-6 flex items-center justify-between z-[100] shadow-[0_-10px_40px_-10px_rgba(0,0,0,0.15)] animate-in slide-in-from-bottom duration-300">
      <div className="flex-1 flex justify-center gap-2 md:gap-8">
        <Button 
          variant={editMode === 'adjust' ? 'default' : 'ghost'} 
          className="flex-col h-14 w-20 md:w-32 gap-1 rounded-2xl transition-all shadow-xl active:scale-95 border-2 border-transparent"
          onClick={() => setEditMode(editMode === 'adjust' ? 'none' : 'adjust')}
        >
          <Crop className="h-5 w-5" />
          <span className="text-[8px] font-black uppercase tracking-tighter">RECORTE</span>
        </Button>
        <Button 
          variant={editMode === 'move-image' ? 'default' : 'ghost'} 
          className="flex-col h-14 w-20 md:w-32 gap-1 rounded-2xl transition-all shadow-xl active:scale-95 border-2 border-transparent"
          onClick={() => setEditMode(editMode === 'move-image' ? 'none' : 'move-image')}
        >
          <Pencil className="h-5 w-5" />
          <span className="text-[8px] font-black uppercase tracking-tighter">AJUSTAR</span>
        </Button>
        <Button 
          variant={editMode === 'move-section' ? 'default' : 'ghost'} 
          className="flex-col h-14 w-20 md:w-32 gap-1 rounded-2xl transition-all shadow-xl active:scale-95 border-2 border-transparent"
          onClick={() => setEditMode(editMode === 'move-section' ? 'none' : 'move-section')}
        >
          <Layers className="h-5 w-5" />
          <span className="text-[8px] font-black uppercase tracking-tighter">ORDEN</span>
        </Button>
      </div>
      <div className="flex gap-2">
        <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
          <Button 
            size="icon" 
            className="h-14 w-14 rounded-full bg-slate-800 text-white hover:bg-slate-900 shadow-2xl border-4 border-card active:scale-95" 
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            <Settings2 className="h-6 w-6" />
          </Button>
          <SheetContent side="right" className="w-[85%] sm:w-[400px] p-0 bg-background overflow-hidden flex flex-col z-[200] shadow-2xl border-l border-border">
            <SheetHeader className="p-4 bg-primary/5 border-b shrink-0 flex flex-col gap-3">
               <SheetTitle className="sr-only">Ajustes de Collage</SheetTitle>
               <SheetDescription className="sr-only">Personalización de rejilla y diseño</SheetDescription>
               <Button 
                className="w-full h-12 bg-primary hover:bg-primary/90 text-white font-black rounded-xl shadow-lg transition-all active:scale-95 text-xs uppercase tracking-widest gap-2"
                onClick={handleExport}
                disabled={(images.length === 0 && !hasHeader) || isExporting}
              >
                {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {isExporting ? "..." : lang === 'es' ? 'Generar Collage' : 'Generate Collage'}
              </Button>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto">{renderSidebarControls()}</div>
            <div className="p-6 border-t bg-muted/50 flex justify-end">
              <Button 
                size="icon" 
                className="h-14 w-14 rounded-full bg-slate-800 text-white hover:bg-slate-900 shadow-2xl border-4 border-card animate-in zoom-in-95 duration-200"
                onClick={() => setIsMenuOpen(false)}
              >
                <Settings2 className="h-6 w-6" />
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
    <div className="flex flex-col h-screen bg-background font-body overflow-hidden transition-colors duration-300">
      <header className="h-16 shrink-0 border-b border-border bg-background/80 backdrop-blur-md flex items-center justify-between px-6 z-50 shadow-sm">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" className="gap-2 font-bold text-muted-foreground px-2 hover:bg-muted rounded-xl" onClick={handleHomeClick}>
            <ChevronLeft className="h-4 w-4" /> 
            <span className="hidden sm:inline text-xs">Inicio</span>
          </Button>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 relative rounded-lg overflow-hidden border-2 bg-white dark:bg-slate-200 shadow-md"><Image src={logo} alt="Logo" fill className="object-contain" /></div>
            <h1 className="text-xl font-headline font-black tracking-tighter text-primary uppercase hidden sm:block">{t.collageTitle}</h1>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          <ThemeToggle /><LanguageSelector language={lang} setLanguage={setLang} />
          <Button 
            className="flex bg-primary hover:bg-primary/90 text-white font-black gap-2 h-9 px-4 sm:px-6 rounded-xl shadow-xl transition-all active:scale-95" 
            onClick={handleExport} 
            disabled={(images.length === 0 && !hasHeader) || isExporting}
          >
            {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span className="hidden xs:inline">{isExporting ? "..." : t.exportJpg}</span>
          </Button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden relative pb-20">
        <div className="flex-1 overflow-y-auto bg-muted/30">
          <div className="min-h-full flex flex-col items-center justify-center py-10 md:py-10 relative">
            <div 
              ref={previewRef}
              className="relative bg-white shadow-[0_40px_100px_-20px_rgba(0,0,0,0.45)] rounded-sm overflow-hidden border border-border shrink-0"
              style={{ 
                width: 'min(90vw, 450px)', 
                height: 'auto',
                aspectRatio: `${aspectRatio.ratio}`, 
                background: bgImageUrl ? 'none' : (activeGradient !== 'none' ? activeGradient : bgColor)
              }}
            >
              {bgImageUrl && (
                <div 
                  className="absolute inset-0 z-0 pointer-events-none"
                  style={{
                    backgroundImage: `url(${bgImageUrl})`,
                    backgroundSize: bgImageMode === 'repeat' ? 'auto' : bgImageMode,
                    backgroundRepeat: bgImageMode === 'repeat' ? 'repeat' : 'no-repeat',
                    backgroundPosition: 'center'
                  }}
                />
              )}

              <div 
                className="absolute inset-0 z-10"
                style={{ padding: `${outerPadding}px` }}
              >
                <div className="relative w-full h-full">
                  {hasHeader && !showConfig && (
                    <div className={cn("absolute top-0 left-0 w-full flex items-center px-0 overflow-hidden z-30 group/header", editMode === 'move-section' && "bg-primary/5 ring-1 ring-primary/20")} style={{ height: `${headerHeight}%` }}>
                      {headerColumns.map((col, idx) => (
                        <div key={col.id} className={cn("h-full flex items-center px-4 relative group/col", isDraggingHeaderColSplitter === idx && "bg-primary/10", col.align === 'center' ? 'justify-center text-center' : col.align === 'right' ? 'justify-end text-right' : 'justify-start text-left')} style={{ width: `${col.weight}%` }}>
                          {col.type === 'text' ? (
                            <span className={cn("text-[11px] font-black uppercase tracking-widest leading-none", (bgColor === '#000000' || activeGradient.includes('#232526')) ? 'text-white' : 'text-foreground')}>{col.content}</span>
                          ) : (
                            col.content ? <img src={col.content} className="max-h-[70%] w-auto object-contain" alt="H" draggable={false} onContextMenu={(e) => e.preventDefault()} /> : <div className="w-full h-full flex items-center justify-center opacity-20 border-2 border-dashed border-primary/40 rounded-xl shadow-inner"><ImageIcon className="h-5 w-5" /></div>
                          )}
                          {idx < headerColumns.length - 1 && editMode === 'move-section' && (
                            <div className="absolute top-0 right-0 w-8 h-full translate-x-1/2 cursor-ew-resize z-40 flex items-center justify-center group/colsplit touch-none select-none" onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingHeaderColSplitter(idx); }} onTouchStart={(e) => { e.stopPropagation(); setIsDraggingHeaderColSplitter(idx); }}>
                              <div className={cn("w-1.5 h-1/2 bg-primary/30 group-hover/colsplit:bg-primary transition-colors rounded-full shadow-lg", isDraggingHeaderColSplitter === idx && "bg-primary h-full")} />
                            </div>
                          )}
                        </div>
                      ))}
                      {editMode === 'move-section' && (
                        <div className="absolute bottom-0 left-0 w-full h-6 translate-y-1/2 cursor-ns-resize z-50 flex items-center justify-center group/hsplit touch-none select-none" onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingHeaderHeightSplitter(true); }} onTouchStart={(e) => { e.stopPropagation(); setIsDraggingHeaderHeightSplitter(true); }}>
                          <div className={cn("w-16 h-1.5 bg-primary/40 group-hover/hsplit:bg-primary transition-colors rounded-full shadow-lg", isDraggingHeaderHeightSplitter && "bg-primary w-full")} />
                        </div>
                      )}
                    </div>
                  )}

                  {sectionsLayout.map((section, idx) => {
                    const sectionImages = images.filter(img => img.sectionId === section.id).sort((a,b) => a.order - b.order);
                    const isActive = activeSection === section.id;
                    const justifiedLayout = sectionLayoutsData[section.id] || [];
                    
                    const controlsScale = Math.min(1, section.height / 20);
                    
                    return (
                      <div 
                        key={section.id} 
                        className={cn(
                          "absolute left-0 w-full transition-colors cursor-pointer group", 
                          editMode === 'move-section' && "bg-primary/[0.02] border-b border-primary/20",
                          "hover:bg-primary/[0.04] hover:shadow-[inset_0_0_0_1px_rgba(22,101,52,0.1)]",
                          draggedImageId && "bg-primary/[0.02]",
                          isDraggingSplitter === idx && "bg-primary/[0.06]"
                        )} 
                        style={{ 
                          top: `${section.top}%`, 
                          height: `${section.height}%`
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => handleImageDrop(e, section.id)}
                        onClick={() => setActiveSection(section.id)}
                      >
                        {sectionImages.length === 0 ? (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-2 animate-pulse"><PlusCircle className="h-8 w-8 text-muted-foreground/40 group-hover:scale-125 transition-transform" /><span className="text-[8px] font-black uppercase text-muted-foreground/40 tracking-widest">{t.selectToEdit}</span></div>
                        ) : (
                          <div className="w-full h-full relative">
                            {sectionImages.map((img, i) => {
                              const layout = justifiedLayout[i];
                              if (!layout) return null;
                              const isBeingDragged = draggedImageId === img.id;
                              const isDragOver = dragOverImageId === img.id;
                              
                              return (
                                <div 
                                  key={img.id} 
                                  data-sticker-id={img.id}
                                  draggable={editMode === 'move-image'}
                                  onDragStart={(e) => handleImageDragStart(e, img.id)}
                                  onDragOver={(e) => handleImageDragOver(e, img.id)}
                                  onDragEnd={handleGlobalMouseUp}
                                  onContextMenu={(e) => e.preventDefault()}
                                  className={cn(
                                    "absolute overflow-hidden group/img select-none transition-all duration-300", 
                                    editMode === 'adjust' && "hover:ring-4 hover:ring-primary cursor-pointer hover:z-20",
                                    editMode === 'move-image' && "cursor-move hover:z-30 touch-none",
                                    isBeingDragged && "opacity-40 scale-95 grayscale blur-[1px] shadow-2xl z-50 duration-75",
                                    isDragOver && "z-40"
                                  )} 
                                  style={{ 
                                    left: `${layout.x}%`, 
                                    top: `${layout.y}%`,
                                    width: `${layout.w}%`, 
                                    height: `${layout.h}%`, 
                                    touchAction: editMode === 'move-image' ? 'none' : 'auto'
                                  }} 
                                  onClick={(e) => { 
                                    if (editMode === 'adjust') {
                                      e.stopPropagation();
                                      setAdjustingImageId(img.id);
                                    }
                                  }}
                                >
                                  <div className="w-full h-full relative overflow-hidden bg-muted/20 shadow-inner" style={{ borderRadius: `${borderRadius}px` }}>
                                    <img 
                                      src={img.previewUrl || img.url} 
                                      alt="" 
                                      className="w-full h-full object-cover pointer-events-none" 
                                      style={{ 
                                        objectPosition: `${img.crop.x}% ${img.crop.y}%`,
                                        width: `${(100 / img.crop.width) * 100}%`,
                                        height: `${(100 / img.crop.height) * 100}%`,
                                        maxWidth: 'none',
                                        position: 'absolute',
                                        left: `-${(img.crop.x / img.crop.width) * 100}%`,
                                        top: `-${(img.crop.y / img.crop.height) * 100}%`
                                      }} 
                                      draggable={false} 
                                      onContextMenu={(e) => e.preventDefault()}
                                    />
                                    
                                    {editMode === 'move-image' && !isBeingDragged && (
                                      <div className="absolute inset-0 bg-primary/0 hover:bg-primary/10 transition-colors pointer-events-none border-2 border-transparent group-hover/img:border-primary/40 flex items-center justify-center">
                                        <Pencil className="h-6 w-6 text-white opacity-0 group-hover/img:opacity-100 transition-opacity drop-shadow-md" />
                                      </div>
                                    )}
                                  </div>

                                  {isDragOver && dropPosition && (
                                    <div 
                                      className={cn(
                                        "absolute top-0 bottom-0 w-1.5 bg-primary shadow-[0_0_15px_rgba(22,101,52,0.8)] z-50 animate-pulse rounded-full",
                                        dropPosition === 'left' ? "left-0" : "right-0"
                                      )} 
                                    />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {isActive && editMode === 'none' && !showConfig && (
                          <div className="absolute bottom-3 right-3 flex gap-2 z-40">
                            <Button size="icon" className="h-10 w-10 rounded-full shadow-2xl bg-primary border-4 border-white/20 active:scale-90 hover:scale-110" onClick={(e) => { e.stopPropagation(); document.getElementById(`upload-${section.id}`)?.click(); }} title="Añadir fotos"><Plus className="h-5 w-5" /></Button>
                            <input type="file" id={`upload-${section.id}`} multiple accept="image/*" className="hidden" onChange={(e) => handleAddImages(e, section.id)} />
                          </div>
                        )}

                        {editMode === 'move-section' && !showConfig && (
                          <div 
                            className="absolute left-3 top-1/2 -translate-y-1/2 flex flex-col gap-1 z-50 bg-background/95 p-1 rounded-full border-2 shadow-2xl origin-left"
                            style={{ transform: `translateY(-50%) scale(${controlsScale})` }}
                          >
                            <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-primary/10 rounded-full" disabled={idx === 0} onClick={(e) => { e.stopPropagation(); moveSection(idx, 'up'); }}><ArrowUp className="h-5 w-5" /></Button>
                            <div className="h-4 flex items-center justify-center"><GripVertical className="h-4 w-4 text-muted-foreground opacity-30" /></div>
                            <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-primary/10 rounded-full" disabled={idx === numSections - 1} onClick={(e) => { e.stopPropagation(); moveSection(idx, 'down'); }}><ArrowDown className="h-5 w-5" /></Button>
                          </div>
                        )}

                        {idx < sectionsLayout.length - 1 && editMode === 'move-section' && (
                          <div className="absolute bottom-0 left-0 w-full h-12 translate-y-1/2 flex items-center justify-center cursor-ns-resize z-[100] group/splitter pointer-events-auto touch-none select-none" onMouseDown={(e) => { e.preventDefault(); setIsDraggingSplitter(idx); }} onTouchStart={(e) => { e.stopPropagation(); setIsDraggingSplitter(idx); }}>
                            <div className={cn("w-[70px] h-3 bg-primary/40 rounded-full group-hover/splitter:bg-primary transition-all duration-300 flex items-center justify-center shadow-2xl border-2 border-white", isDraggingSplitter === idx && "bg-primary w-full h-1")}>
                               <div className="w-1.5 h-1.5 bg-white rounded-full mx-1.5 shadow-sm" />
                               <div className="w-1.5 h-1.5 bg-white rounded-full mx-1.5 shadow-sm" />
                               <div className="w-1.5 h-1.5 bg-white rounded-full mx-1.5 shadow-sm" />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        <aside className="hidden lg:flex w-80 bg-card border-l border-border flex-col shrink-0 shadow-[0_-10px_50px_rgba(0,0,0,0.1)] z-20">
          <div className="flex-1 overflow-y-auto">{renderSidebarControls()}</div>
          <div className="p-6 border-t bg-muted/50">
             <Button className="w-full h-14 bg-primary text-white font-black rounded-xl shadow-2xl gap-2 active:scale-95 text-xs uppercase tracking-widest" onClick={handleExport} disabled={(images.length === 0 && !hasHeader) || isExporting}>
              {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {t.exportJpg}
            </Button>
          </div>
        </aside>

        {!showConfig && !adjustingImageId && renderModeToolbar()}
      </main>

      <Dialog open={adjustingImageId !== null} onOpenChange={(open) => !open && setAdjustingImageId(null)}>
        <DialogContent className="max-w-2xl w-[95vw] h-[90vh] md:h-[85vh] rounded-[2rem] p-0 overflow-hidden border-none shadow-[0_40px_100px_-20px_rgba(0,0,0,0.5)] z-[201] animate-in zoom-in-95 duration-300 flex flex-col bg-background [&>button]:hidden">
          {currentAdjustingImage && (
            <CropEditorContent 
              img={currentAdjustingImage} 
              onApply={(newCrop) => {
                updateImageCrop(currentAdjustingImage.id, newCrop);
                setAdjustingImageId(null);
              }} 
              onCancel={() => setAdjustingImageId(null)}
              onDelete={() => {
                setImages(prev => prev.filter(i => i.id !== currentAdjustingImage.id));
                setAdjustingImageId(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showConfig} onOpenChange={setShowConfig}>
        <DialogContent className="max-w-md w-[95vw] max-h-[90vh] rounded-[2rem] p-4 md:p-6 border-none shadow-[0_40px_100px_-15px_rgba(0,0,0,0.5)] z-[202] animate-in scale-in duration-300 flex flex-col bg-background">
          <DialogHeader className="space-y-1 shrink-0">
             <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center mx-auto mb-1 shadow-inner border border-primary/20"><LayoutGrid className="h-5 w-5 text-primary" /></div>
             <DialogTitle className="text-lg md:text-xl font-black text-center uppercase tracking-tighter">Mosaico Profesional</DialogTitle>
             <DialogDescription className="sr-only">Configura el formato base de tu collage antes de comenzar</DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto py-2 space-y-4 pr-1">
             <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Formato del Collage</Label>
                <div className="grid grid-cols-3 gap-2">
                  {ASPECT_RATIOS.map(item => (
                    <Button key={item.id} variant={aspectRatio.id === item.id ? 'default' : 'outline'} className="h-14 md:h-16 flex-col gap-1 rounded-xl shadow-md active:scale-95 border-2 p-1" onClick={() => setAspectRatio(item)}><item.icon className="h-4 w-4" /><span className="text-[7px] md:text-[8px] font-black uppercase text-center leading-tight">{t[item.label as keyof typeof t]}</span></Button>
                  ))}
                </div>
             </div>
             <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                   <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">¿Cabecera?</Label>
                   <div className="flex items-center gap-2 bg-muted/60 p-2 rounded-xl justify-between shadow-inner border border-border/50"><span className="text-[9px] font-black">{hasHeader ? 'SÍ' : 'NO'}</span><Switch checked={hasHeader} onCheckedChange={setHasHeader} className="scale-75" /></div>
                </div>
                <div className="space-y-2">
                   <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Áreas</Label>
                   <Select value={numSections.toString()} onValueChange={v => setNumSections(parseInt(v))}>
                      <SelectTrigger className="h-9 font-black rounded-xl bg-muted/60 border shadow-inner"><SelectValue /></SelectTrigger>
                      <SelectContent className="z-[1002]">{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <SelectItem key={n} value={n.toString()} className="font-bold">{n} Secciones</SelectItem>)}</SelectContent>
                   </Select>
                </div>
             </div>
          </div>
          <DialogFooter className="shrink-0 pt-2">
            <Button className="w-full h-12 md:h-14 bg-primary hover:bg-primary/90 text-white font-black rounded-xl shadow-lg shadow-primary/20 text-xs md:text-sm uppercase tracking-widest gap-2 active:scale-95" onClick={startProject}>
              Comenzar Diseño <Check className="h-4 w-4 md:h-5 md:w-5" />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showExitConfirm} onOpenChange={setShowExitConfirm}>
        <AlertDialogContent className="rounded-[2.5rem] md:rounded-[3rem] border-none shadow-2xl p-6 md:p-10 animate-in fade-in duration-300 w-[95vw] max-w-md bg-background">
          <AlertDialogHeader className="space-y-4 md:space-y-6">
            <div className="w-16 h-16 md:w-24 md:h-24 bg-destructive/10 rounded-full flex items-center justify-center mx-auto shadow-inner border-2 border-destructive/20">
              <AlertTriangle className="h-8 w-8 md:h-12 md:w-12 text-destructive" />
            </div>
            <div className="space-y-2 md:space-y-3 text-center">
              <AlertDialogTitle className="text-2xl md:text-3xl font-black uppercase tracking-tighter">¿Cerrar Editor?</AlertDialogTitle>
              <AlertDialogDescription className="text-muted-foreground font-bold text-sm md:text-base leading-relaxed">
                Se perderá todo el progreso de tu diseño actual. ¿Estás seguro de que quieres volver al menú principal?
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2 md:gap-4 pt-6 md:pt-10">
            <AlertDialogCancel className="h-12 md:h-14 rounded-xl md:rounded-2xl font-black uppercase tracking-widest text-[10px] md:text-xs sm:flex-1 border-2 shadow-md bg-background hover:bg-slate-50 transition-all">Continuar Diseñando</AlertDialogCancel>
            <AlertDialogAction 
              className="h-12 md:h-14 rounded-xl md:rounded-2xl font-black uppercase tracking-widest text-[10px] md:text-xs sm:flex-1 bg-destructive hover:bg-destructive/90 text-white shadow-2xl transition-all active:scale-95"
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

