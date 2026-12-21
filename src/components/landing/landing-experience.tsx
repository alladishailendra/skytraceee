"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Aperture, ArrowDown, ArrowUpRight, Compass, Database, FlaskConical,
  Image as ImageIcon, RadioTower, Telescope,
} from "lucide-react";

const deepFieldImage = "https://assets.science.nasa.gov/dynamicimage/assets/science/missions/webb/science/2022/07/STScI-01G8H1K2BCNATEZSKVRN9Z69SR.png?fit=clip&h=2000&w=2000";
const pillarsImage = "https://assets.science.nasa.gov/content/dam/science/cds/svs/a030000/a031200/a031286/STScI-01GFRYYRTCTMX197BY86MBFCR9-pillars-hwres.png";

const pathways = [
  {
    number: "01",
    title: "Explore",
    subtitle: "Find your place in the universe",
    description: "Search real astronomical archives, open mission imagery and move from a name or question to a source record.",
    href: "/explore",
    icon: Compass,
  },
  {
    number: "02",
    title: "Interpret",
    subtitle: "Look closer at the evidence",
    description: "Inspect astronomical images, examine pixel structure and build an understanding of what the data can—and cannot—tell you.",
    href: "/image-analysis",
    icon: ImageIcon,
  },
  {
    number: "03",
    title: "Investigate",
    subtitle: "Turn curiosity into research",
    description: "Ask scientific questions, create projects, curate datasets and keep your observations connected to the work.",
    href: "/research/projects",
    icon: FlaskConical,
  },
  {
    number: "04",
    title: "Observe",
    subtitle: "Connect the sky to your instruments",
    description: "Register observatories and equipment, organise observations and build a foundation for real hardware integration.",
    href: "/research/observatory",
    icon: RadioTower,
  },
];

function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: reduceMotion ? 0 : 0.75, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function LandingExperience() {
  const reduceMotion = useReducedMotion();

  return (
    <main className="st-landing">
      <header className="st-landing-nav">
        <Link href="/" className="st-landing-brand" aria-label="SKYTRACE home">
          <span><Aperture size={22} strokeWidth={1.45} /></span>
          <strong>SKYTRACE<small>EXPLORE · UNDERSTAND · DISCOVER</small></strong>
        </Link>
        <nav aria-label="Main navigation">
          <a href="#vision">The vision</a>
          <a href="#platform">The platform</a>
          <a href="#evidence">Scientific integrity</a>
        </nav>
        <div className="st-landing-nav__actions">
          <Link href="/auth?next=%2Fdashboard" className="st-landing-signin">Sign in</Link>
          <Link href="/auth?mode=signup&next=%2Fdashboard" className="st-landing-create">Enter SKYTRACE <ArrowUpRight size={14} /></Link>
        </div>
      </header>

      <section className="st-landing-hero">
        <div className="st-landing-hero__image" style={{ backgroundImage: "url('" + deepFieldImage + "')" }} />
        <div className="st-landing-hero__veil" />
        <div className="st-landing-hero__stars" />
        <div className="st-landing-hero__orbit st-landing-hero__orbit--one" />
        <div className="st-landing-hero__orbit st-landing-hero__orbit--two" />

        <div className="st-landing-hero__content">
          <motion.div
            className="st-landing-kicker"
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: .7 }}
          >
            <span /> A SCIENTIFIC SPACE FOR THE ENDLESSLY CURIOUS
          </motion.div>

          <motion.h1
            initial={reduceMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: .95, delay: .1, ease: [0.22, 1, 0.36, 1] }}
          >
            The universe
            <br />
            is not the limit.
            <em>It is the beginning.</em>
          </motion.h1>

          <motion.p
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: .85, delay: .28 }}
          >
            Discover the sky. Understand the science. Follow a question far
            enough to become an investigation. SKYTRACE brings astronomical
            discovery and research into one connected environment.
          </motion.p>

          <motion.div
            className="st-landing-hero__actions"
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: .8, delay: .42 }}
          >
            <Link href="/auth?mode=signup&next=%2Fdashboard" className="st-landing-primary">
              Begin exploring <ArrowUpRight size={17} />
            </Link>
            <a href="#vision" className="st-landing-secondary">Discover the vision <ArrowDown size={15} /></a>
          </motion.div>
        </div>

        <div className="st-landing-hero__side-note">
          <span>SMACS 0723</span>
          <i />
          <span>WEBB / NIRCAM</span>
          <i />
          <span>INFRARED · 2022</span>
        </div>

        <div className="st-landing-hero__footer">
          <span>THOUSANDS OF DISTANT GALAXIES IN A SINGLE FIELD</span>
          <a href="https://science.nasa.gov/asset/webb/webbs-first-deep-field-nircam-image/" target="_blank" rel="noreferrer">
            IMAGE: NASA / ESA / CSA / STScI
          </a>
          <span className="st-landing-scroll">SCROLL TO BEGIN <ArrowDown size={13} /></span>
        </div>
      </section>

      <section id="vision" className="st-landing-vision">
        <Reveal className="st-landing-vision__heading">
          <span className="st-landing-eyebrow">01 / A DIFFERENT KIND OF SPACE</span>
          <h2>
            Curiosity opens
            <br />
            <em>the first door.</em>
          </h2>
        </Reveal>
        <Reveal delay={.12} className="st-landing-vision__copy">
          <p>
            Some people begin with a night sky. Some begin with a dataset,
            a telescope, a paper or a question that refuses to go away.
            SKYTRACE is being built for all of them.
          </p>
          <p>
            A place to learn without being talked down to, investigate without
            losing the source, and move from wonder toward evidence.
          </p>
          <Link href="/explore" className="st-landing-text-link">Enter the discovery workspace <ArrowUpRight size={15} /></Link>
        </Reveal>
      </section>

      <section className="st-landing-observation">
        <div className="st-landing-observation__image" style={{ backgroundImage: "url('" + pillarsImage + "')" }} />
        <div className="st-landing-observation__shade" />
        <div className="st-landing-observation__content">
          <Reveal>
            <span className="st-landing-eyebrow st-landing-eyebrow--light">A WINDOW INTO STELLAR EVOLUTION</span>
            <p className="st-landing-observation__index">M16 / NGC 6611 · EAGLE NEBULA</p>
            <h2>Where stars<br /><em>take shape.</em></h2>
            <p className="st-landing-observation__description">
              The Pillars of Creation are dense structures of gas and dust
              inside the Eagle Nebula. In this Webb view, infrared observations
              reveal young stars and details of the material from which stars form.
            </p>
            <a href="https://science.nasa.gov/asset/webb/pillars-of-creation-nircam-image/" target="_blank" rel="noreferrer" className="st-landing-image-source">
              Explore the original NASA science record <ArrowUpRight size={14} />
            </a>
          </Reveal>
        </div>
        <div className="st-landing-observation__credit">NASA · ESA · CSA · STScI / JWST NIRCam</div>
      </section>

      <section id="platform" className="st-landing-platform">
        <div className="st-landing-platform__intro">
          <Reveal>
            <span className="st-landing-eyebrow">02 / THE SKYTRACE PLATFORM</span>
            <h2>One universe.<br /><em>Many ways to know it.</em></h2>
            <p>
              Explore, interpret, investigate and observe. Each path connects
              to a different part of the scientific process.
            </p>
          </Reveal>
        </div>

        <div className="st-landing-pathways">
          {pathways.map((path, index) => {
            const Icon = path.icon;
            return (
              <Reveal delay={index * .06} key={path.number} className="st-landing-pathway-wrap">
                <Link href={path.href} className="st-landing-pathway">
                  <span className="st-landing-pathway__number">{path.number}</span>
                  <span className="st-landing-pathway__icon"><Icon size={19} strokeWidth={1.5} /></span>
                  <span className="st-landing-pathway__copy">
                    <strong>{path.title}</strong>
                    <em>{path.subtitle}</em>
                    <small>{path.description}</small>
                  </span>
                  <ArrowUpRight size={17} className="st-landing-pathway__arrow" />
                </Link>
              </Reveal>
            );
          })}
        </div>
      </section>

      <section id="evidence" className="st-landing-evidence">
        <div className="st-landing-evidence__heading">
          <Reveal>
            <span className="st-landing-eyebrow st-landing-eyebrow--light">03 / BUILT AROUND EVIDENCE</span>
            <h2>Wonder is powerful.<br /><em>Evidence makes it useful.</em></h2>
          </Reveal>
          <Reveal delay={.12}>
            <p>
              Scientific tools should make the origin and limitations of
              information visible. SKYTRACE is designed to keep source data,
              user observations and derived analysis distinguishable.
            </p>
          </Reveal>
        </div>

        <div className="st-landing-evidence__sources">
          <div><span>01</span><strong>NASA Image & Video Library</strong><small>Mission imagery and public archive records</small><a href="https://images.nasa.gov/" target="_blank" rel="noreferrer">Provider <ArrowUpRight size={12} /></a></div>
          <div><span>02</span><strong>ESA Gaia DR3</strong><small>Stellar astrometry and photometry</small><a href="https://gea.esac.esa.int/archive/" target="_blank" rel="noreferrer">Provider <ArrowUpRight size={12} /></a></div>
          <div><span>03</span><strong>Your research records</strong><small>Observations, devices and datasets saved to your workspace</small><Link href="/auth?mode=signup&next=%2Fdashboard">Create workspace <ArrowUpRight size={12} /></Link></div>
        </div>

        <p className="st-landing-evidence__note">
          External imagery is not a scientific measurement. Catalogue values
          retain provider provenance. Device status reflects stored reports,
          not assumed live connectivity. Analysis methods and limitations are
          stated alongside their outputs.
        </p>
      </section>

      <section className="st-landing-invitation">
        <div>
          <span className="st-landing-eyebrow">THE NEXT QUESTION IS YOURS</span>
          <h2>Look closer.<br /><em>Think further.</em></h2>
        </div>
        <div>
          <p>
            Whether you are learning the constellations, studying stellar
            populations or preparing an observation, there is room to begin.
          </p>
          <Link href="/auth?mode=signup&next=%2Fdashboard" className="st-landing-primary">
            Enter SKYTRACE <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>

      <footer className="st-landing-footer">
        <Link href="/" className="st-landing-brand">
          <span><Aperture size={19} strokeWidth={1.4} /></span>
          <strong>SKYTRACE<small>EXPLORE · UNDERSTAND · DISCOVER</small></strong>
        </Link>
        <span>ASTRONOMICAL EXPLORATION & RESEARCH</span>
        <span>NASA / ESA SOURCES ATTRIBUTED AT POINT OF USE</span>
      </footer>
    </main>
  );
}
