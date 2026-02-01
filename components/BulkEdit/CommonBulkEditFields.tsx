/**
 * COMMON BULK EDIT FIELDS
 * Campos comuns para Rack, Roteador, Workstation, etc.: rótulo e IP
 */

import React from 'react';
import { Type, Network } from 'lucide-react';

export interface CommonBulkEditValues {
    label?: string;
    ip?: string;
}

interface CommonBulkEditFieldsProps {
    values: CommonBulkEditValues;
    onChange: (updates: Partial<CommonBulkEditValues>) => void;
}

export const CommonBulkEditFields: React.FC<CommonBulkEditFieldsProps> = ({
    values,
    onChange
}) => {
    return (
        <div className="space-y-4">
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                    <Type className="w-3 h-3" />
                    Rótulo / Nome
                </label>
                <input
                    type="text"
                    value={values.label ?? ''}
                    onChange={(e) => onChange({ label: e.target.value })}
                    placeholder="Ex: R01, RTR-01, PC-01"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-mono placeholder:text-slate-700"
                />
            </div>
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                    <Network className="w-3 h-3" />
                    Endereço IP
                </label>
                <input
                    type="text"
                    value={values.ip ?? ''}
                    onChange={(e) => onChange({ ip: e.target.value })}
                    placeholder="Ex: 192.168.1.1"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-mono placeholder:text-slate-700"
                />
            </div>
        </div>
    );
};

export default CommonBulkEditFields;
