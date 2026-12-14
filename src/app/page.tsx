
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { 
  Layers, 
  ArrowRight,
  Sparkles,
  FileText,
  FileType,
  Maximize,
  Copy,
  Scissors,
  FileImage,
  Zap,
  Type,
  StickyNote,
  Info,
  MessageCircle,
  ExternalLink,
  Layout
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LanguageSelector } from "@/components/LanguageSelector";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Language, translations } from "@/lib/translations";
import logo from "./icono.png";

export default function Home() {
  const [lang, setLang] = useState<Language>('es');

  useEffect(() => {
    const savedLang = localStorage.getItem('pref-lang') as Language;
    if (savedLang === 'en' || savedLang === 'es') {
      setLang(savedLang);
    } else {
      const browserLang = navigator.language.split('-')[0];
      if (browserLang === 'en') {
        setLang('en');
      }
    }
  }, []);

  const t = translations[lang];

  const tools = [
    {
      title: lang === 'es' ? 'Dividir Imagen para Imprimir' : t.muralisTitle,
      description: lang === 'es' ? 'La mejor forma de dividir imagen para imprimir en múltiples hojas automáticamente.' : t.muralisDesc,
      icon: <Layers className="h-8 w-8 text-white" />,
      href: "/poster",
      status: "active",
      badge: t.popular,
      featured: true
    },
    {
      title: t.collageTitle,
      description: t.collageDesc,
      icon: <Layout className="h-8 w-8 text-indigo-500" />,
      href: "/collage",
      status: "active",
      badge: "NUEVO"
    },
    {
      title: t.stickerSheetTitle,
      description: t.stickerSheetDesc,
      icon: <StickyNote className="h-8 w-8 text-yellow-500" />,
      href: "/sticker-sheet",
      status: "active",
      badge: "STICKERS"
    },
    {
      title: t.resizerTitle,
      description: t.resizerDesc,
      icon: <Maximize className="h-8 w-8 text-emerald-500" />,
      href: "/resizer",
      status: "active",
      badge: "HD"
    },
    {
      title: t.mergeTitle,
      description: t.pdfMasterDesc,
      icon: <Copy className="h-8 w-8 text-indigo-500" />,
      href: "/pdf-merge",
      status: "active",
      badge: "NEW"
    },
    {
      title: t.splitTitle,
      description: t.splitDesc,
      icon: <Scissors className="h-8 w-8 text-rose-500" />,
      href: "/pdf-split",
      status: "active",
      badge: "NEW"
    },
    {
      title: t.textToolsTitle,
      description: t.textToolsDesc,
      icon: <Type className="h-8 w-8 text-amber-500" />,
      href: "/text-tools",
      status: "active",
      badge: "UTILITY"
    },
    {
      title: t.pdfToImgTitle,
      description: t.pdfToImgDesc,
      icon: <FileImage className="h-8 w-8 text-blue-500" />,
      href: "/pdf-to-img",
      status: "active",
      badge: "NEW"
    },
    {
      title: t.imgToPdfTitle,
      description: t.imgToPdfDesc,
      icon: <FileText className="h-8 w-8 text-emerald-500" />,
      href: "/image-to-pdf",
      status: "active",
      badge: "NEW"
    },
    {
      title: t.pdfToWordTitle,
      description: t.pdfToWordDesc,
      icon: <FileType className="h-8 w-8 text-orange-500" />,
      href: "/pdf-to-word",
      status: "active",
      badge: "HOT"
    }
  ];

  return (
    <div className="min-h-screen bg-background font-body transition-colors duration-300 overflow-x-hidden">
      <header className="h-16 border-b border-border flex items-center justify-between px-4 md:px-8 bg-background/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-2 md:gap-3">
          <div className="w-8 h-8 md:w-10 md:h-10 relative overflow-hidden rounded-lg md:rounded-xl shadow-lg shadow-primary/20 bg-white dark:bg-slate-200 border border-border/10">
            <Image 
              src={logo} 
              alt="MultiPrintTools Logo" 
              fill 
              className="object-contain"
            />
          </div>
          <span className="text-lg md:text-2xl font-headline font-black tracking-tighter text-foreground whitespace-nowrap">
            MultiPrint<span className="text-primary">Tools</span>
          </span>
        </div>
        <div className="flex items-center gap-2 md:gap-4">
          <ThemeToggle />
          <LanguageSelector language={lang} setLanguage={setLang} />
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 md:px-8 py-8 md:py-16 space-y-24">
        <div className="max-w-3xl space-y-3 md:space-y-4 text-center sm:text-left">
          <Badge variant="secondary" className="px-3 py-1 text-[10px] font-black uppercase tracking-widest bg-primary/10 text-primary border-none flex items-center w-fit mx-auto sm:mx-0 gap-2">
            <Zap className="h-3 w-3" /> {t.heroBadge}
          </Badge>
          <h1 className="text-4xl md:text-6xl font-headline font-black tracking-tighter leading-[1] md:leading-[0.9] text-foreground">
            {lang === 'es' ? 'Dividir imagen para imprimir en ' : t.heroTitlePrefix}<span className="text-primary">{lang === 'es' ? 'múltiples hojas' : t.heroTitleSuffix}</span>
          </h1>
          <h2 className="sr-only">Herramientas profesionales de reprografía y gestión de PDF</h2>
          <p className="text-lg md:text-xl text-muted-foreground font-medium leading-relaxed max-w-2xl mx-auto sm:mx-0">
            {lang === 'es' ? 'La suite profesional para automatizar la creación de posters gigantes, gigantografías y gestión de PDF con procesamiento 100% local.' : t.heroDesc}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-8">
          {tools.map((tool) => (
            <Link 
              key={tool.title} 
              href={tool.href}
              className={tool.status === 'coming-soon' ? 'pointer-events-none' : ''}
            >
              <Card className={`group relative h-full transition-all duration-300 border-2 bg-card ${tool.status === 'active' ? 'hover:border-primary hover:shadow-2xl hover:shadow-primary/10 cursor-pointer' : 'opacity-60 bg-muted/30 border-dashed'} ${tool.featured ? 'border-primary ring-4 ring-primary/5' : ''}`}>
                <CardHeader className="flex flex-row items-start justify-between space-y-0 p-5 md:p-8">
                  <div className="space-y-3 md:space-y-4 flex-1 min-w-0 pr-4">
                    <div className={`p-3 md:p-4 rounded-xl md:rounded-2xl inline-flex transition-transform group-hover:scale-110 duration-300 ${tool.featured ? 'bg-primary shadow-lg shadow-primary/20' : tool.status === 'active' ? 'bg-primary/10' : 'bg-muted'}`}>
                      <div className="w-6 h-6 md:w-8 md:h-8 flex items-center justify-center">
                        {tool.icon}
                      </div>
                    </div>
                    <div className="space-y-1.5 md:space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-xl md:text-2xl font-headline font-black leading-tight truncate text-foreground">{tool.title}</CardTitle>
                        <Badge variant={tool.featured ? 'default' : tool.status === 'active' ? 'secondary' : 'outline'} className={`font-bold text-[9px] md:text-[10px] uppercase tracking-wider shrink-0 ${tool.featured ? 'bg-primary text-white' : ''}`}>
                          {tool.badge}
                        </Badge>
                      </div>
                      <CardDescription className="text-sm md:text-base text-muted-foreground leading-snug line-clamp-2">
                        {tool.description}
                      </CardDescription>
                    </div>
                  </div>
                  {tool.status === 'active' && (
                    <div className={`p-2 rounded-full transform group-hover:translate-x-1 transition-transform shrink-0 mt-1 ${tool.featured ? 'bg-primary text-white' : 'bg-primary/10 text-primary'}`}>
                      <ArrowRight className="h-4 w-4 md:h-5 md:w-5" />
                    </div>
                  )}
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>

        <section className="bg-primary/5 rounded-[2.5rem] p-8 md:p-16 border border-primary/10 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -mr-32 -mt-32 blur-3xl pointer-events-none" />
          <div className="max-w-4xl space-y-6 relative z-10">
            <div className="flex items-center gap-3 text-primary mb-2">
              <Info className="h-6 w-6" />
              <h2 className="text-xl md:text-3xl font-headline font-black uppercase tracking-tighter">{t.aboutTitle}</h2>
            </div>
            <p className="text-base md:text-lg text-muted-foreground font-medium leading-relaxed">
              {t.aboutDesc}
            </p>
          </div>
        </section>

        <section className="text-center space-y-8 py-8 border-y border-border">
          <div className="space-y-3">
            <div className="flex items-center justify-center gap-2 text-primary font-black uppercase tracking-widest text-[10px]">
              <MessageCircle className="h-4 w-4" />
              {t.contactTitle}
            </div>
            <h3 className="text-2xl md:text-4xl font-headline font-black tracking-tighter">
              {lang === 'es' ? '¿Tienes un proyecto en mente?' : 'Let\'s build something together'}
            </h3>
            <p className="text-muted-foreground font-medium max-w-xl mx-auto px-4">
              {t.contactDesc}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 px-4">
            <Button 
              size="lg" 
              className="bg-primary hover:bg-primary/90 text-white font-black rounded-2xl px-4 sm:px-8 gap-3 h-14 uppercase tracking-wider sm:tracking-widest shadow-xl shadow-primary/20 transition-all active:scale-95 w-full sm:w-auto max-w-md text-[10px] sm:text-xs"
              asChild
            >
              <a href="https://tekron-web-studio.vercel.app/" target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" />
                {t.contactButton}
              </a>
            </Button>
          </div>
        </section>

        <div className="pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs md:sm text-muted-foreground font-medium text-center md:text-left">{t.footerRights}</p>
          <div className="flex items-center gap-2 text-primary">
            <Sparkles className="h-4 w-4" />
            <span className="text-[10px] md:text-sm font-black uppercase tracking-widest">{t.newTools}</span>
          </div>
        </div>
      </main>
    </div>
  );
}
