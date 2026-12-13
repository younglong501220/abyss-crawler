import './fixedRaf';
import {createRoot} from 'react-dom/client';
import './landscapeFit';
import './rotateHint';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
