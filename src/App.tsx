import { HashRouter, Routes, Route } from 'react-router-dom'
import { Toaster } from 'sonner'
import CommandPalette from './components/CommandPalette'
import Home from './pages/Home'
import Console from './pages/Console'
import Skills from './pages/Skills'
import Photos from './pages/Photos'
import Diary from './pages/Diary'
import Lab from './pages/Lab'

function App() {
  return (
    <HashRouter>
      <CommandPalette />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/console" element={<Console />} />
        <Route path="/skills" element={<Skills />} />
        <Route path="/photos" element={<Photos />} />
        <Route path="/diary" element={<Diary />} />
        <Route path="/lab" element={<Lab />} />
      </Routes>
      <Toaster
        position="bottom-right"
        closeButton={false}
        visibleToasts={3}
        toastOptions={{ className: 'lumora-toast', duration: 4200 }}
      />
    </HashRouter>
  )
}

export default App
