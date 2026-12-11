import { Link } from 'react-router';
import Logo from '../components/Logo';
import { useAuth } from '../lib/auth';

const AD_TEXT: { t: string; k?: 'hit' | 'miss' }[] = [
  { t: 'We are hiring a backend engineer with 3+ years of ' },
  { t: 'Python', k: 'hit' }, { t: '. You will design ' }, { t: 'REST APIs', k: 'hit' },
  { t: ' on ' }, { t: 'PostgreSQL', k: 'hit' }, { t: ', ship with ' }, { t: 'Docker', k: 'hit' },
  { t: ' on ' }, { t: 'AWS', k: 'hit' }, { t: ' and help us move to ' }, { t: 'Kubernetes', k: 'miss' }, { t: '.' },
];

function DemoAd() {
  let hitIndex = 0;
  return (
    <figure className="relative rounded-xl border border-mist bg-white p-6 md:p-8 shadow-[0_1px_0_#dce3dc,0_20px_40px_-24px_rgba(27,43,38,.35)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-display text-xl font-semibold">Backend Engineer</p>
          <p className="text-sm text-ink-soft">Northwind Labs, remote</p>
        </div>
        <div className="text-right">
          <p className="font-display text-4xl font-bold text-pine leading-none">84</p>
          <p className="text-xs text-ink-soft mt-1">match</p>
        </div>
      </div>
      <p className="mt-5 text-[15px] leading-7">
        {AD_TEXT.map((part, i) => {
          if (part.k === 'hit') {
            const delay = 300 + hitIndex++ * 280;
            return <mark key={i} className="hl hl-sweep text-ink" style={{ animationDelay: `${delay}ms` }}>{part.t}</mark>;
          }
          if (part.k === 'miss') return <span key={i} className="redline">{part.t}</span>;
          return <span key={i}>{part.t}</span>;
        })}
      </p>
      <figcaption className="mt-6 grid grid-cols-2 gap-x-6 gap-y-1 border-t border-mist pt-4 text-sm">
        <span className="text-ink-soft">You have</span><span>5 of 6 skills</span>
        <span className="text-ink-soft">Worth adding</span><span className="text-redline">Kubernetes</span>
      </figcaption>
    </figure>
  );
}

export default function Landing() {
  const { user } = useAuth();
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          {user ? (
            <Link to="/app" className="rounded-md bg-pine px-4 py-2 text-[15px] font-medium text-white hover:bg-pine-dark">Open JobMatch</Link>
          ) : (
            <>
              <Link to="/login" className="rounded-md px-4 py-2 text-[15px] text-ink-soft hover:text-ink">Sign in</Link>
              <Link to="/register" className="rounded-md bg-pine px-4 py-2 text-[15px] font-medium text-white hover:bg-pine-dark">Create account</Link>
            </>
          )}
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-10 pb-20 md:grid-cols-[1.05fr_1fr] md:pt-20">
        <div>
          <h1 className="text-[2.6rem] md:text-6xl font-bold">See exactly why a job fits you.</h1>
          <p className="mt-6 max-w-[34rem] text-lg text-ink-soft">
            Upload your CV once. JobMatch pulls live openings from real job boards, scores each one against your
            skills, and marks up the ad so you can see what you already have and what's missing.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={user ? '/app' : '/register'} className="rounded-md bg-pine px-5 py-3 font-medium text-white hover:bg-pine-dark">
              {user ? 'Start a search' : 'Match my CV'}
            </Link>
            <a href="#how" className="rounded-md border border-mist bg-white px-5 py-3 font-medium hover:border-ink-soft">How scoring works</a>
          </div>
        </div>
        <DemoAd />
      </section>

      <section id="how" className="border-t border-mist bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-3">
          <div>
            <h2 className="text-xl">Real openings, real links</h2>
            <p className="mt-2 text-ink-soft">Jobs come from public job-board APIs, each with the employer's own apply link. Nothing is invented.</p>
          </div>
          <div>
            <h2 className="text-xl">A score you can check</h2>
            <p className="mt-2 text-ink-soft">Half the score is skills coverage. The rest is how closely the text, title and years of experience line up. Same CV, same job, same score.</p>
          </div>
          <div>
            <h2 className="text-xl">Help where it counts</h2>
            <p className="mt-2 text-ink-soft">Draft a cover letter, get CV edits for one job, practise likely interview questions, and track every application on one board.</p>
          </div>
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-5 py-8 text-sm text-ink-soft">
        Job data from Remotive, Arbeitnow, Adzuna and JSearch. Your CV is only used to score and write for you, and you can delete it any time.
      </footer>
    </div>
  );
}
