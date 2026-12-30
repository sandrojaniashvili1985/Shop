import { AboutCta, AboutHero, Mission, Policies, Stats, Team, Timeline, Values } from '@/features/static/AboutSections';
import { useScrollToHash } from '@/features/static/useScrollToHash';
import { useDocumentTitle } from '@/hooks';
import { t } from '@/lib/i18n';

export default function AboutPage() {
  useDocumentTitle(t('About us'));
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
