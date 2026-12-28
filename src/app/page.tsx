import library from '../../public/library/index.json';
import { Finish } from '@/components/landing/finish';
import { Hero } from '@/components/landing/hero';
import { Steps } from '@/components/landing/steps';
import { Topics } from '@/components/landing/topics';

const TOPICS = library.topics.map(({ id, name, counts }) => ({ id, name, size: counts.easy + counts.medium + counts.hard }));

export default function Home() {
  return (
    <main className="text-white">
      <Hero />
      <Steps />
      <Topics topics={TOPICS} total={library.total} />
      <Finish />
    </main>
  );
}
