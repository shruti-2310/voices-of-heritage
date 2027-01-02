import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import About from './pages/About';
import Login from './pages/Login';
import Register from './pages/Register';
import Browse from './pages/Browse';
import Watch from './pages/Watch';
import StorytellerProfile from './pages/StorytellerProfile';
import StoryDetail from './pages/StoryDetail';
import Upload from './pages/Upload';
import Dashboard from './pages/Dashboard';
import EditStory from './pages/EditStory';
import Admin from './pages/Admin';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/stories" element={<Browse />} />
        <Route path="/stories/:id" element={<StoryDetail />} />
        <Route path="/watch" element={<Watch />} />
        <Route path="/storytellers/:id" element={<StorytellerProfile />} />

        <Route element={<ProtectedRoute roles={['contributor']} />}>
          <Route path="/upload" element={<Upload />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/stories/:id/edit" element={<EditStory />} />
        </Route>

        <Route element={<ProtectedRoute roles={['admin']} />}>
          <Route path="/admin" element={<Admin />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
