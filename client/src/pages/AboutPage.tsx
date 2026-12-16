import { AboutCta, AboutHero, Mission, Policies, Stats, Team, Timeline, Values } from '@/features/static/AboutSections';
import { useScrollToHash } from '@/features/static/useScrollToHash';
import { useDocumentTitle } from '@/hooks';

export default function AboutPage() {
  useDocumentTitle('About us');
  useScrollToHash();
  return (
    <div>
      <AboutHero />
      <Mission />
      <Stats />
      <Values />
      <Timeline />
      <Team />
      <Policies />
      <AboutCta />
    </div>
  );
}
