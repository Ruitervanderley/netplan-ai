
import React from 'react';
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { motion } from 'framer-motion';

interface ZoomControlsProps {
    scale: number;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onResetView: () => void;
}

const ZoomControls: React.FC<ZoomControlsProps> = ({ scale, onZoomIn, onZoomOut, onResetView }) => {
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 glass-morphism px-4 py-2 rounded-2xl shadow-2xl"
        >
            <button
                onClick={onZoomOut}
                className="glass-button p-2.5 rounded-xl text-slate-300 hover:text-white transition-colors"
                title="Diminuir Zoom (Scroll Down)"
            >
                <ZoomOut className="w-5 h-5" />
            </button>

            <div className="px-3 py-1 bg-slate-950/50 rounded-lg border border-white/5">
                <span className="text-xs font-mono font-bold text-blue-400">
                    {Math.round(scale * 100)}%
                </span>
            </div>

            <button
                onClick={onZoomIn}
                className="glass-button p-2.5 rounded-xl text-slate-300 hover:text-white transition-colors"
                title="Aumentar Zoom (Scroll Up)"
            >
                <ZoomIn className="w-5 h-5" />
            </button>

            <div className="w-px h-6 bg-white/10 mx-1"></div>

            <button
                onClick={onResetView}
                className="glass-button p-2.5 rounded-xl text-slate-300 hover:text-white transition-colors"
                title="Resetar Visualização (Centralizar)"
            >
                <Maximize2 className="w-5 h-5" />
            </button>
        </motion.div>
    );
};

export default ZoomControls;
