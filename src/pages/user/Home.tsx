import HeroCreateSection from './components/HeroCreateSection';
import ScrollStory from '../../components/ui/ScrollStory';
import CommunitySection from './components/CommunitySection';

export default function Home() {
  return (
    <div className="w-full min-h-screen bg-[#F6F3EE] text-[#231F1E] flex flex-col">
      {/* Hero: Asymmetric split with warm daylight 3D character stage */}
      <HeroCreateSection />

      {/* 3-Step Production Workflow */}
      <ScrollStory />

      {/* Community 3D Model Showcase */}
      <CommunitySection />
    </div>
  );
}
