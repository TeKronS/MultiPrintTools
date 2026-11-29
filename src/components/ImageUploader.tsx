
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
        "relative flex flex-col items-center justify-center w-full min-h-[280px] md:min-h-[300px] border-4 border-dashed rounded-[3rem] transition-all duration-300 cursor-pointer group shadow-2xl",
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
      
      <div className="flex flex-col items-center space-y-4 md:space-y-6 text-center p-6 md:p-8 pointer-events-none">
        <div className="p-4 md:p-6 bg-primary/10 rounded-full group-hover:scale-110 transition-transform duration-300 shadow-inner">
          <Upload className="h-10 w-10 md:h-12 md:w-12 text-primary" />
        </div>
        <div className="space-y-1 md:space-y-2">
          <h3 className="text-xl md:text-2xl font-headline font-black uppercase tracking-tight text-foreground">{t.upload}</h3>
          <p className="text-muted-foreground text-xs md:text-sm font-bold opacity-70">
            {t.dragDrop}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" className="font-black rounded-2xl px-8 md:px-10 h-10 md:h-12 shadow-xl border-2 border-border/50 uppercase tracking-widest text-[10px] md:text-xs">
            {t.upload}
          </Button>
        </div>
        <p className="text-[9px] md:text-[10px] font-black text-muted-foreground/60 uppercase tracking-[0.2em] max-w-[280px]">
          PNG, JPG or WebP. Max 50MB para impresiones de alta resolución.
        </p>
      </div>
    </div>
  );
}
