import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BookOpenText,
  CheckCircle2,
  GitBranchPlus,
  GitCommitHorizontal,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  UserCircle2,
  Workflow,
} from 'lucide-react';
import Logo from '../components/Logo';
import pinterestHero from '../../context/ref1.jpg';

const features = [
  {
    icon: Activity,
    title: 'Error Detection',
    eyebrow: 'See the issue faster',
    description:
      'Surface the real problem line, highlight likely causes, and keep fixes readable for newer developers.',
    bullets: ['Red-line issue markers', 'Beginner-friendly suggestions'],
  },
  {
    icon: GitBranchPlus,
    title: 'GitHub Integration',
    eyebrow: 'Ship without context switching',
    description:
      'Turn rough edits into clearer commit stories with repo status, draft messages, and push-ready review.',
    bullets: ['Diff-aware commit drafting', 'Repo activity snapshots'],
  },
  {
    icon: BookOpenText,
    title: 'Auto Documentation',
    eyebrow: 'Explain what you built',
    description:
      'Generate README drafts, visual diagrams, and plain-English walkthroughs that help projects feel complete.',
    bullets: ['README output', 'Diagram and explainer outputs'],
  },
];

const steps = [
  {
    number: '01',
    title: 'Paste your code',
    description:
      'Start with a messy snippet, class exercise, or live project file in the editor.',
    accent: 'Editor ready',
  },
  {
    number: '02',
    title: 'Ask for help',
    description:
      'Run detection, request explanations, or generate docs from the same workspace.',
    accent: 'AI-guided',
  },
  {
    number: '03',
    title: 'Ship with confidence',
    description:
      'Apply fixes, keep the story around the code clean, and move into GitHub with momentum.',
    accent: 'Review + push',
  },
];

const githubDiff = [
  { file: 'src/pages/Landing.jsx', summary: 'Refined feature cards and section visuals', stat: '+48 / -12' },
  { file: 'src/components/Sidebar.jsx', summary: 'Updated app shell styling and active states', stat: '+19 / -4' },
  { file: 'src/index.css', summary: 'Expanded design tokens and coral utility surfaces', stat: '+31 / -6' },
];

const githubTimeline = [
  { hash: 'd1c9af2', message: 'Refine editorial landing cards', time: '9m ago' },
  { hash: '90ff31e', message: 'Polish auth and dashboard surfaces', time: '41m ago' },
  { hash: '7f9ab10', message: 'Add Monaco-driven workspace flow', time: 'Yesterday' },
];

function FeatureArtwork({ index }) {
  const art = [
    (
      <svg viewBox="0 0 240 150" className="h-36 w-full">
        <rect x="8" y="18" width="224" height="114" rx="24" fill="#FFF0EF" />
        <rect x="28" y="42" width="84" height="12" rx="6" fill="#E8524A" opacity="0.95" />
        <rect x="28" y="66" width="130" height="10" rx="5" fill="#F4C8C6" />
        <rect x="28" y="86" width="110" height="10" rx="5" fill="#F4C8C6" />
        <circle cx="182" cy="74" r="25" fill="#E8524A" opacity="0.14" />
        <path d="M170 74l9 9 17-22" stroke="#E8524A" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
    ),
    (
      <svg viewBox="0 0 240 150" className="h-36 w-full">
        <rect x="10" y="16" width="220" height="118" rx="24" fill="#FFF0EF" />
        <rect x="28" y="32" width="76" height="12" rx="6" fill="#1A1A1A" opacity="0.82" />
        <rect x="28" y="60" width="184" height="58" rx="18" fill="#FFFFFF" stroke="#EEEEEE" />
        <circle cx="54" cy="89" r="10" fill="#E8524A" />
        <circle cx="120" cy="89" r="10" fill="#F4C8C6" />
        <circle cx="186" cy="89" r="10" fill="#1A1A1A" opacity="0.18" />
        <path d="M64 89h46" stroke="#E8524A" strokeWidth="5" strokeLinecap="round" opacity="0.8" />
        <path d="M130 89h46" stroke="#E8524A" strokeWidth="5" strokeLinecap="round" opacity="0.45" />
      </svg>
    ),
    (
      <svg viewBox="0 0 240 150" className="h-36 w-full">
        <rect x="10" y="16" width="220" height="118" rx="24" fill="#FFF0EF" />
        <rect x="28" y="34" width="110" height="14" rx="7" fill="#E8524A" />
        <rect x="28" y="62" width="184" height="50" rx="16" fill="#FFFFFF" stroke="#EEEEEE" />
        <path d="M48 82h58" stroke="#1A1A1A" strokeWidth="6" strokeLinecap="round" opacity="0.82" />
        <path d="M48 98h96" stroke="#F4C8C6" strokeWidth="6" strokeLinecap="round" />
        <path d="M164 73l18 18 22-30" stroke="#E8524A" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
    ),
  ];

  return art[index];
}

function StepArtwork({ index }) {
  const arts = [
    (
      <svg viewBox="0 0 120 80" className="h-20 w-28">
        <rect x="10" y="10" width="100" height="60" rx="18" fill="#FFF0EF" />
        <rect x="24" y="26" width="50" height="8" rx="4" fill="#E8524A" />
        <rect x="24" y="42" width="68" height="6" rx="3" fill="#F4C8C6" />
        <rect x="24" y="54" width="58" height="6" rx="3" fill="#F4C8C6" />
      </svg>
    ),
    (
      <svg viewBox="0 0 120 80" className="h-20 w-28">
        <circle cx="28" cy="40" r="10" fill="#E8524A" />
        <circle cx="60" cy="24" r="10" fill="#F6D7D5" />
        <circle cx="92" cy="50" r="10" fill="#1A1A1A" opacity="0.15" />
        <path d="M38 38l12-8M69 29l13 15" stroke="#E8524A" strokeWidth="4" strokeLinecap="round" />
      </svg>
    ),
    (
      <svg viewBox="0 0 120 80" className="h-20 w-28">
        <rect x="12" y="18" width="96" height="44" rx="18" fill="#FFF0EF" />
        <path d="M32 42l12 12 26-28" stroke="#E8524A" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
    ),
  ];

  return arts[index];
}

function GitHubArtwork() {
  return (
    <svg viewBox="0 0 320 240" className="h-full w-full">
      <defs>
        <linearGradient id="coralFade" x1="0%" x2="100%" y1="0%" y2="100%">
          <stop offset="0%" stopColor="#E8524A" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FFF0EF" stopOpacity="1" />
        </linearGradient>
      </defs>
      <rect x="18" y="18" width="284" height="204" rx="34" fill="url(#coralFade)" />
      <rect x="38" y="42" width="150" height="18" rx="9" fill="#1A1A1A" opacity="0.86" />
      <rect x="38" y="78" width="242" height="110" rx="24" fill="#FFFFFF" stroke="#EEEEEE" />
      <circle cx="72" cy="110" r="11" fill="#E8524A" />
      <circle cx="72" cy="144" r="11" fill="#F2B8B5" />
      <circle cx="72" cy="178" r="11" fill="#1A1A1A" opacity="0.18" />
      <path d="M92 110h126" stroke="#E8524A" strokeWidth="6" strokeLinecap="round" />
      <path d="M92 144h152" stroke="#F2B8B5" strokeWidth="6" strokeLinecap="round" />
      <path d="M92 178h108" stroke="#1A1A1A" strokeOpacity="0.2" strokeWidth="6" strokeLinecap="round" />
      <path d="M220 108l16 16 24-30" stroke="#E8524A" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

export default function Landing() {
  const pageRef = useRef(null);
  const heroRef = useRef(null);
  const [heroOffset, setHeroOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const root = pageRef.current;

    if (!root || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: '0px 0px -8% 0px' },
    );

    const nodes = root.querySelectorAll('[data-reveal]');
    nodes.forEach((node) => {
      node.classList.add('reveal-on-scroll');
      observer.observe(node);
    });

    return () => observer.disconnect();
  }, []);

  const handleHeroPointerMove = (event) => {
    const element = heroRef.current;
    if (!element) {
      return;
    }

    const rect = element.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 18;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * 18;
    setHeroOffset({ x, y });
  };

  const resetHeroPointer = () => {
    setHeroOffset({ x: 0, y: 0 });
  };

  return (
    <div ref={pageRef} className="page-shell overflow-x-hidden">
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
        <Logo />
        <nav className="hidden items-center gap-10 text-sm font-medium text-muted md:flex">
          <a href="#features" className="transition hover:text-ink">Features</a>
          <a href="#how-it-works" className="transition hover:text-ink">How it Works</a>
          <a href="#github-showcase" className="transition hover:text-ink">GitHub</a>
        </nav>
        <Link to="/register" className="btn-primary px-5">
          Get Started
        </Link>
      </header>

      <main>
        <section className="relative mx-auto max-w-7xl px-6 pb-24 pt-8 lg:px-10 lg:pt-14">
          <div
            className="hero-float-medium absolute left-[4%] top-0 -z-10 hidden h-[240px] w-[190px] rotate-[-8deg] overflow-hidden rounded-[28px] opacity-45 blur-[2px] md:block"
            style={{ '--reveal-delay': '80ms' }}
            data-reveal
          >
            <img src={pinterestHero} alt="" className="h-full w-full object-cover" />
          </div>
          <div
            className="hero-float-slow absolute right-[6%] top-4 -z-10 hidden h-[220px] w-[180px] rotate-[8deg] overflow-hidden rounded-[28px] opacity-45 blur-[2px] md:block"
            style={{ '--reveal-delay': '140ms' }}
            data-reveal
          >
            <img src={pinterestHero} alt="" className="h-full w-full object-cover" />
          </div>
          <div
            className="hero-glow-drift absolute left-1/2 top-20 -z-10 h-[560px] w-[560px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,_rgba(232,82,74,0.18),_rgba(232,82,74,0.05)_42%,_transparent_70%)] blur-3xl"
            style={{ '--reveal-delay': '20ms' }}
            data-reveal
          />

          <div className="mx-auto max-w-6xl">
            <div
              ref={heroRef}
              className="editorial-shadow hero-card-tilt relative overflow-hidden rounded-[38px] border border-white/90 bg-white p-4 sm:p-5 md:p-6"
              style={{
                '--hero-mx': `${heroOffset.x}px`,
                '--hero-my': `${heroOffset.y}px`,
                '--reveal-delay': '40ms',
              }}
              onMouseMove={handleHeroPointerMove}
              onMouseLeave={resetHeroPointer}
              data-reveal
            >
              <div className="flex items-center justify-between gap-4 rounded-[24px] px-2 py-2 text-[11px] font-medium text-muted sm:px-4">
                <div className="hidden items-center gap-5 md:flex">
                  <span>Dashboard</span>
                  <span>Detector</span>
                  <span>Docs</span>
                  <span>GitHub</span>
                </div>
                <div className="mx-auto md:mx-0">
                  <Logo compact />
                </div>
                <div className="flex items-center gap-3">
                  <Search size={15} />
                  <UserCircle2 size={17} />
                  <Link to="/register" className="rounded-full bg-accent-soft px-3 py-1.5 text-[11px] font-semibold text-accent">
                    Product
                  </Link>
                </div>
              </div>

              <div className="relative mt-2 rounded-[30px] border border-[#f3f0eb] bg-white px-4 pb-5 pt-4 sm:px-6 md:px-8 md:pt-6">
                <div className="grid gap-6 lg:grid-cols-[1fr_auto_1fr] lg:items-start">
                  <div className="relative z-10 text-center lg:pt-8 lg:text-left">
                    <div className="text-[34px] font-extrabold tracking-[-0.06em] text-ink sm:text-[48px] md:text-[58px]">
                      <span className="mr-2 align-middle text-[0.72em] font-bold italic">Own the</span>
                      <span className="inline-block font-black uppercase leading-none">FIX</span>
                    </div>
                    <div className="mt-3 h-3 w-40 rounded-full bg-accent/20" />
                  </div>

                  <div className="hero-layer-soft relative mx-auto hidden h-[88px] w-[220px] lg:block">
                    <div className="absolute left-1/2 top-0 h-[56px] w-[56px] -translate-x-1/2 rounded-full bg-accent-soft ring-8 ring-white" />
                    <div className="absolute left-1/2 top-10 h-8 w-[150px] -translate-x-1/2 rounded-full bg-[linear-gradient(90deg,transparent,#f3b4b0,transparent)]" />
                  </div>

                  <div className="relative z-10 text-center lg:pt-8 lg:text-right">
                    <div className="text-[34px] font-extrabold tracking-[-0.06em] text-ink sm:text-[48px] md:text-[58px]">
                      <span className="mr-2 align-middle text-[0.72em] font-bold italic">Keep the</span>
                      <span className="inline-block font-black uppercase leading-none">FLOW</span>
                    </div>
                    <div className="mt-3 ml-auto h-3 w-40 rounded-full bg-accent/20" />
                  </div>
                </div>

                <div className="relative mt-8 overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#ff766f_0%,#ff6760_38%,#ff817c_100%)] px-5 pb-6 pt-6 sm:px-7 md:px-8 lg:min-h-[360px]">
                  <div className="pointer-events-none absolute inset-0 opacity-35">
                    <div className="hero-float-fast absolute left-[14%] top-[14%] h-8 w-28 rounded-full bg-white/18" />
                    <div className="hero-float-medium absolute left-[22%] top-[30%] h-8 w-32 rounded-full bg-white/14" />
                    <div className="hero-float-slow absolute left-[18%] top-[47%] h-8 w-28 rounded-full bg-white/18" />
                    <div className="hero-float-fast absolute left-[24%] top-[64%] h-8 w-36 rounded-full bg-white/14" />
                    <div className="hero-float-medium absolute left-[20%] top-[80%] h-8 w-24 rounded-full bg-white/18" />
                  </div>

                  <div className="relative grid gap-6 lg:grid-cols-[220px_1fr_190px]">
                    <div className="hero-layer-soft relative z-10 text-white">
                      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-white/78">New Arrival</p>
                      <h1 className="mt-4 max-w-[200px] text-[34px] font-bold leading-[1.02] tracking-[-0.05em]">
                        Where Bugs Meet Better Shipping
                      </h1>
                      <p className="mt-4 max-w-[180px] text-sm leading-6 text-white/82">
                        Stop letting errors stall your project momentum. Detect, explain, document, and push in one flow.
                      </p>
                      <div className="mt-5 flex flex-wrap gap-3">
                        <Link to="/register" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-accent">
                          Start Now
                          <ArrowRight size={15} />
                        </Link>
                      </div>

                      <div className="mt-8 rounded-[18px] bg-white/14 p-3 backdrop-blur-sm">
                        <div className="flex -space-x-2">
                          {['A', 'C', 'M'].map((letter, index) => (
                            <div
                              key={letter}
                              className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-xs font-bold ${index === 0 ? 'bg-[#1A1A1A]' : 'bg-white/20'}`}
                            >
                              {letter}
                            </div>
                          ))}
                        </div>
                        <p className="mt-3 text-xs leading-5 text-white/82">
                          Trusted by student builders shipping their first polished repos.
                        </p>
                      </div>
                    </div>

                    <div className="relative flex min-h-[280px] items-end justify-center lg:min-h-[430px]">
                      <div className="hero-layer-medium absolute bottom-0 left-1/2 h-[86%] w-[280px] -translate-x-1/2 rounded-[28px] bg-[linear-gradient(180deg,rgba(255,255,255,0.14),rgba(255,255,255,0.02))]" />
                      <div className="hero-layer-strong relative z-10 flex h-[320px] w-[250px] items-center justify-center rounded-[30px] border border-white/18 bg-[linear-gradient(180deg,rgba(255,255,255,0.2),rgba(255,255,255,0.06))] px-6 text-center shadow-[0_22px_44px_rgba(0,0,0,0.18)] backdrop-blur-sm sm:h-[360px] sm:w-[270px] lg:h-[430px] lg:w-[310px]">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.42em] text-white/72">Built to ship</p>
                          <p className="mt-6 text-[44px] font-black leading-[0.92] tracking-[-0.08em] text-white sm:text-[52px] lg:text-[60px]">
                            Algoassists
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="hero-layer-soft relative z-10 flex flex-col gap-4 text-white">
                      <div className="grid grid-cols-3 gap-3 text-center text-[11px] font-semibold">
                        <div className="rounded-[16px] bg-white/12 px-3 py-3 backdrop-blur-sm">
                          <Star size={14} className="mx-auto mb-2" />
                          Faster Triage
                        </div>
                        <div className="rounded-[16px] bg-white/12 px-3 py-3 backdrop-blur-sm">
                          <Sparkles size={14} className="mx-auto mb-2" />
                          Guided Fixes
                        </div>
                        <div className="rounded-[16px] bg-white/12 px-3 py-3 backdrop-blur-sm">
                          <GitCommitHorizontal size={14} className="mx-auto mb-2" />
                          Live Pushes
                        </div>
                      </div>

                      <div className="ml-auto w-full max-w-[180px] rounded-[22px] bg-white p-3 text-ink shadow-[0_14px_28px_rgba(0,0,0,0.12)]">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">Featured Panel</p>
                        <div className="mt-3 rounded-[18px] bg-[linear-gradient(135deg,#fff1ee_0%,#fff8f5_100%)] px-3 py-3">
                          <div className="flex items-center justify-between rounded-full bg-white px-3 py-2 text-[11px] font-semibold text-accent shadow-[0_10px_20px_rgba(232,82,74,0.08)]">
                            <span>Workspace linked</span>
                            <span className="state-dot bg-success" />
                          </div>
                        </div>
                        <p className="mt-3 text-sm font-semibold text-ink">Algoassists Workspace</p>
                        <p className="mt-1 text-xs leading-5 text-muted">
                          Editor, docs, errors, and GitHub tied together in one calm surface.
                        </p>
                        <div className="mt-3 flex items-center justify-between rounded-full bg-shell px-3 py-2 text-xs font-semibold text-accent">
                          <span>Beta Access</span>
                          <ArrowRight size={13} />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-7xl px-6 py-8 lg:px-10">
          <div className="mb-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between" style={{ '--reveal-delay': '40ms' }} data-reveal>
            <div className="max-w-2xl">
              <p className="section-kicker">Features</p>
              <h2 className="mt-3 text-[34px] font-bold tracking-[-0.06em] text-ink">
                Three core workflows, designed like product stories instead of feature lists.
              </h2>
            </div>
            <div className="panel-card max-w-sm bg-white/90 px-5 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted">Why it feels better</p>
              <p className="mt-2 text-sm leading-6 text-[#555555]">
                Each card mixes soft diagrams, bold headings, and just enough structure to feel premium without becoming busy.
              </p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {features.map(({ icon: Icon, title, eyebrow, description, bullets }, index) => (
              <article
                key={title}
                className="panel-card panel-card-hover overflow-hidden p-6"
                style={{ '--reveal-delay': `${110 + index * 90}ms` }}
                data-reveal
              >
                <div className="rounded-[20px] bg-[linear-gradient(180deg,#fff7f6_0%,#fff0ef_100%)] p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-accent shadow-card">
                      <Icon size={20} />
                    </div>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent/80">
                      {eyebrow}
                    </span>
                  </div>
                  <div className="mt-4">
                    <FeatureArtwork index={index} />
                  </div>
                </div>
                <h3 className="mt-5 text-[18px] font-semibold tracking-[-0.04em] text-ink">{title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#555555]">{description}</p>
                <div className="mt-5 space-y-2">
                  {bullets.map((bullet) => (
                    <div key={bullet} className="flex items-center gap-2 text-sm text-ink">
                      <CheckCircle2 size={16} className="text-accent" />
                      <span>{bullet}</span>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-20 lg:px-10">
          <div className="mb-10 max-w-2xl" style={{ '--reveal-delay': '40ms' }} data-reveal>
            <p className="section-kicker">How it works</p>
            <h2 className="mt-3 text-[36px] font-bold tracking-[-0.06em] text-ink">
              A cleaner three-step path from confusion to confidence.
            </h2>
          </div>

          <div className="relative">
            <div className="absolute left-0 right-0 top-20 hidden h-px bg-[linear-gradient(90deg,transparent,#f0c6c3,transparent)] lg:block" />
            <div className="grid gap-6 lg:grid-cols-3">
              {steps.map((step, index) => (
                <article
                  key={step.number}
                  className="panel-card relative overflow-hidden p-6"
                  style={{ '--reveal-delay': `${120 + index * 90}ms` }}
                  data-reveal
                >
                  <div className="absolute right-5 top-5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
                    {step.accent}
                  </div>
                  <span className="text-lg font-bold tracking-[-0.04em] text-accent">{step.number}</span>
                  <div className="mt-5 flex h-20 items-center">
                    <StepArtwork index={index} />
                  </div>
                  <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-ink">{step.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-[#555555]">{step.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="github-showcase" className="mx-auto max-w-7xl px-6 pb-24 lg:px-10">
          <div className="panel-card overflow-hidden p-6 sm:p-8" style={{ '--reveal-delay': '60ms' }} data-reveal>
            <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
              <div>
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <GitBranchPlus size={20} />
                  </div>
                  <div>
                    <p className="section-kicker">GitHub</p>
                    <h2 className="mt-1 text-[34px] font-bold tracking-[-0.06em] text-ink">
                      Make the repo side of the project feel just as polished.
                    </h2>
                  </div>
                </div>

                <p className="mt-5 max-w-xl text-sm leading-7 text-[#555555]">
                  Instead of treating GitHub like a last step, Algoassists turns it into part of the learning loop with commit suggestions, status snapshots, and a calmer review surface.
                </p>

                <div className="mt-6 space-y-3">
                  {githubDiff.map((item, index) => (
                    <div
                      key={item.file}
                      className="flex items-center justify-between gap-4 rounded-[12px] border border-border bg-shell px-4 py-4"
                      style={{ '--reveal-delay': `${180 + index * 70}ms` }}
                      data-reveal
                    >
                      <div>
                        <p className="text-sm font-semibold text-ink">{item.file}</p>
                        <p className="mt-1 text-sm leading-6 text-muted">{item.summary}</p>
                      </div>
                      <span className="pill-badge whitespace-nowrap">{item.stat}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Link to="/github" className="btn-primary px-5">
                    Open GitHub Workspace
                    <ArrowRight size={16} />
                  </Link>
                  <button type="button" className="btn-secondary px-5">
                    <GitCommitHorizontal size={16} />
                    Generate Commit Story
                  </button>
                </div>
              </div>

              <div className="grid gap-5">
                <div className="hero-float-slow rounded-[24px] bg-[linear-gradient(180deg,#fff7f6_0%,#fff0ef_100%)] p-5" style={{ '--reveal-delay': '220ms' }} data-reveal>
                  <div className="mx-auto max-w-[420px]">
                    <GitHubArtwork />
                  </div>
                </div>

                <div className="panel-card bg-white/90 p-5" style={{ '--reveal-delay': '280ms' }} data-reveal>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Workflow size={18} className="text-accent" />
                      <p className="text-[15px] font-semibold text-ink">Recent activity</p>
                    </div>
                    <span className="pill-badge">
                      <ShieldCheck size={14} />
                      Review ready
                    </span>
                  </div>
                  <div className="mt-5 space-y-4">
                    {githubTimeline.map((entry) => (
                      <div key={entry.hash} className="flex gap-4">
                        <div className="relative mt-1">
                          <div className="h-3 w-3 rounded-full bg-accent" />
                          <div className="absolute left-1.5 top-4 h-10 w-px bg-border last:hidden" />
                        </div>
                        <div className="min-w-0 rounded-[12px] border border-border bg-shell px-4 py-3">
                          <p className="font-mono text-xs text-accent">{entry.hash}</p>
                          <p className="mt-1 text-sm font-semibold text-ink">{entry.message}</p>
                          <p className="mt-1 text-xs uppercase tracking-[0.18em] text-muted">{entry.time}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#151515] px-6 py-7 text-sm text-white/72 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <p className="font-semibold text-white">Algoassists</p>
          <p>Editorial AI tooling for coding, learning, and GitHub delivery.</p>
        </div>
      </footer>
    </div>
  );
}
