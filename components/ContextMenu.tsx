import React from 'react';
import { Edit, Palette, Type, Trash2, MapPin } from 'lucide-react';

interface ContextMenuProps {
    x: number;
    y: number;
    onClose: () => void;
    options: {
        label: string;
        icon?: React.ReactNode;
        onClick: () => void;
        color?: string;
        divider?: boolean;
    }[];
}

const ContextMenu: React.FC<ContextMenuProps> = ({ x, y, onClose, options }) => {
    React.useEffect(() => {
        const handleClickOutside = () => onClose();
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };

        setTimeout(() => {
            document.addEventListener('click', handleClickOutside);
            document.addEventListener('keydown', handleEscape);
        }, 0);

        return () => {
            document.removeEventListener('click', handleClickOutside);
            document.removeEventListener('keydown', handleEscape);
        };
    }, [onClose]);

    return (
        <div
            className="fixed z-50 bg-slate-900 border border-slate-700 rounded-lg shadow-2xl min-w-[200px] overflow-hidden animate-in fade-in zoom-in-95 duration-100"
            style={{
                left: `${x}px`,
                top: `${y}px`,
            }}
            onClick={(e) => e.stopPropagation()}
        >
            {options.map((option, index) => (
                <React.Fragment key={index}>
                    {option.divider && (
                        <div className="h-px bg-slate-700 my-1" />
                    )}
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            option.onClick();
                            onClose();
                        }}
                        className={`w-full px-4 py-2.5 flex items-center gap-3 text-left text-sm transition-colors ${option.color === 'danger'
                                ? 'text-red-400 hover:bg-red-500/10'
                                : 'text-slate-200 hover:bg-slate-800'
                            }`}
                    >
                        {option.icon && (
                            <span className="w-4 h-4 flex-shrink-0">
                                {option.icon}
                            </span>
                        )}
                        <span className="font-medium">{option.label}</span>
                    </button>
                </React.Fragment>
            ))}
        </div>
    );
};

export default ContextMenu;
