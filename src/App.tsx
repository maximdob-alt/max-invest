
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppProvider } from './store/AppContext';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './pages/Dashboard';
import { Portfolio } from './pages/Portfolio';
import { Watchlist } from './pages/Watchlist';
import { AssetDetail } from './pages/AssetDetail';
import { Settings } from './pages/Settings';
import { Tools } from './pages/Tools';
import './App.css';

function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Sidebar />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/portfolio" element={<Portfolio />} />
            <Route path="/watchlist" element={<Watchlist />} />
            <Route path="/asset/:id" element={<AssetDetail />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/tools" element={<Tools />} />
          </Routes>
        </main>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
