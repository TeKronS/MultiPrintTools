
"use client";

import { useState, useCallback, useRef } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ImageUploaderProps {
  onImageUpload: (file: File, url: string) => void;
  language: 'en' | 'es';
  t: any;
}

export function ImageUploader({ onImageUpload, language, t }: ImageUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      onImageUpload(file, url);
    }
  }, [onImageUpload]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      onImageUpload(file, url);
    }
  }, [onImageUpload]);

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div
      onClick={handleClick}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        "relative flex flex-col items-center justify-center w-full min-h-[240px] md:min-h-[280px] border-4 border-dashed rounded-[3rem] transition-all duration-300 cursor-pointer group shadow-2xl",
        isDragging ? "border-primary bg-primary/5 scale-[1.02]" : "border-border hover:border-primary/40 hover:bg-primary/5",
        "bg-card/50 backdrop-blur-sm"
      )}
    >
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/*"
        onChange={handleFileInput}
      />
      
      <div className="flex flex-col items-center space-y-4 md:space-y-5 text-center p-6 md:p-8 pointer-events-none">
        <div className="p-3 md:p-5 bg-primary/10 rounded-full group-hover:scale-110 transition-transform duration-300 shadow-inner border border-primary/10">
          <Upload className="h-8 w-8 md:h-10 md:w-10 text-primary" />
        </div>
        <div className="space-y-1">
          <h3 className="text-xl md:text-2xl font-headline font-black uppercase tracking-tight text-foreground">{t.upload}</h3>
          <p className="text-muted-foreground text-[10px] md:text-xs font-bold opacity-70 uppercase tracking-widest">
            {t.dragDrop}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" className="font-black rounded-2xl px-8 md:px-10 h-10 md:h-11 shadow-xl border-2 border-border/50 uppercase tracking-widest text-[10px] md:text-xs bg-white hover:bg-slate-50">
            {t.upload}
          </Button>
        </div>
        <p className="text-[8px] md:text-[9px] font-black text-muted-foreground/60 uppercase tracking-[0.2em] max-w-[280px] leading-tight">
          PNG, JPG or WebP. Max 50MB para impresiones de alta resolución.
        </p>
      </div>
    </div>
  );
}
