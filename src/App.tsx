import { HashRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Console from './pages/Console'
import Skills from './pages/Skills'
import Photos from './pages/Photos'
import Diary from './pages/Diary'

function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/console" element={<Console />} />
        <Route path="/skills" element={<Skills />} />
        <Route path="/photos" element={<Photos />} />
        <Route path="/diary" element={<Diary />} />
      </Routes>
    </HashRouter>
  )
}

export default App
