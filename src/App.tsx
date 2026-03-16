import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useBasename } from '@/hooks/useBasename';
import Home from '@/pages/Home';
import BashExplorer from '@/pages/BashExplorer';
import RegexExplorer from '@/pages/RegexExplorer';
import GrepExplorer from '@/pages/GrepExplorer';
import GitExplorer from '@/pages/GitExplorer';
import GitlabCIExplorer from '@/pages/GitlabCIExplorer';
import SedAwkExplorer from '@/pages/SedAwkExplorer';

export default function App(): React.ReactElement {
  const basename = useBasename();
  return (
    <ThemeProvider>
      <BrowserRouter basename={basename} future={{ v7_startTransition: true }}>
        <ThemeToggle />
        <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/bash" element={<BashExplorer />} />
        <Route path="/regex" element={<RegexExplorer />} />
        <Route path="/grep" element={<GrepExplorer />} />
        <Route path="/git" element={<GitExplorer />} />
        <Route path="/gitlab-ci" element={<GitlabCIExplorer />} />
        <Route path="/sed-awk" element={<SedAwkExplorer />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
