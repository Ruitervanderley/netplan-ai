
import { useEffect } from 'react';
import { ProjectState } from '../types';

interface KeyboardShortcutsProps {
    handleDeleteSelection: () => void;
    setProject: (value: ProjectState | ((prev: ProjectState) => ProjectState), commitToHistory?: boolean) => void;
    handleRotateStep: (id: null, angle: number) => void;
    handleUndo: () => void;
    handleRedo: () => void;
    handleCopy: () => void;
    handlePaste: () => void;
    handleDuplicate?: () => void;
    handleSave?: () => void;
    handleSelectAll?: () => void;
    onToggleDensity?: () => void;
    onShowHelp?: () => void;
    clipboard: any | null;
    selectedIds: string[];
}

export function useKeyboardShortcuts({
    handleDeleteSelection,
    setProject,
    handleRotateStep,
    handleUndo,
    handleRedo,
    handleCopy,
    handlePaste,
    handleDuplicate,
    handleSave,
    handleSelectAll,
    onToggleDensity,
    onShowHelp,
    clipboard,
    selectedIds
}: KeyboardShortcutsProps) {

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const isInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName);

            if (!isInput) {
                if (e.key === 'Delete' || e.key === 'Backspace') handleDeleteSelection();
                if (e.key === 'Escape') setProject(prev => ({ ...prev, selectedIds: [], mode: 'SELECT', assigningInfraType: null }), false);
                if (e.key.toLowerCase() === 'r') handleRotateStep(null, 90);

                // Copy
                if ((e.ctrlKey || e.metaKey) && e.key === 'c' && selectedIds.length > 0) {
                    handleCopy();
                }

                // Paste
                if ((e.ctrlKey || e.metaKey) && e.key === 'v' && clipboard) {
                    handlePaste();
                }

                // Undo (Ctrl+Z)
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
                    e.preventDefault();
                    handleUndo();
                }

                // Redo (Ctrl+Y or Ctrl+Shift+Z)
                if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') || ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')) {
                    e.preventDefault();
                    handleRedo();
                }

                // Toggle Density (D key - without Ctrl)
                if (e.key.toLowerCase() === 'd' && !e.ctrlKey && !e.metaKey && onToggleDensity) {
                    e.preventDefault();
                    onToggleDensity();
                }

                // Duplicate (Ctrl+D)
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedIds.length > 0 && handleDuplicate) {
                    e.preventDefault();
                    handleDuplicate();
                }

                // Save (Ctrl+S)
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && handleSave) {
                    e.preventDefault();
                    handleSave();
                }

                // Select All (Ctrl+A)
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && handleSelectAll) {
                    e.preventDefault();
                    handleSelectAll();
                }

                // Help (F1 or ?)
                if ((e.key === 'F1' || e.key === '?') && onShowHelp) {
                    e.preventDefault();
                    onShowHelp();
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [handleDeleteSelection, handleRotateStep, selectedIds, clipboard, handleUndo, handleRedo, setProject, handleCopy, handlePaste, handleDuplicate, handleSave, handleSelectAll, onToggleDensity, onShowHelp]);
}
