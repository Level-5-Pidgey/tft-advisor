import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import App from "./App.tsx";
import { AssetProvider } from './contexts/AssetContext';
import './index.css';

ReactDOM.createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <AssetProvider>
            <App />
        </AssetProvider>
    </StrictMode>
);