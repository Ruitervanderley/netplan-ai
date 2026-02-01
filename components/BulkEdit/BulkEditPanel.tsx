/**
 * BULK EDIT PANEL
 * Painel de edição em massa de equipamentos
 */

import React, { useState, useEffect } from 'react';
import { Node, DeviceType, CameraConfig, SwitchConfig, NVRConfig, ValidationError } from '../../types';
import { Edit, AlertTriangle, CheckCircle, X, RefreshCw, Link as LinkIcon } from 'lucide-react';
import { validateBulkChanges, canApplyChanges, groupErrorsBySeverity, applyAutoFixes } from '../../utils/bulkEditValidation';
import { getDeviceLabel } from '../../constants';
import CameraBulkEditFields from './CameraBulkEditFields';
import SwitchBulkEditFields from './SwitchBulkEditFields';
import NVRBulkEditFields from './NVRBulkEditFields';
import { CommonBulkEditFields } from './CommonBulkEditFields';

interface BulkEditPanelProps {
    selectedNodes: Node[];
    deviceType: DeviceType;
    onApply: (changes: Map<string, Partial<Node>>) => void;
    onCancel: () => void;
    availableParents?: Node[];
    onBatchConnect?: (targetId: string, sourceIds: string[]) => void;
}

export const BulkEditPanel: React.FC<BulkEditPanelProps> = ({
    selectedNodes,
    deviceType,
    onApply,
    onCancel,
    availableParents,
    onBatchConnect
}) => {
    const [changes, setChanges] = useState<Partial<Node>>({});
    const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
    const [showPreview, setShowPreview] = useState(false);
    const [selectedParentId, setSelectedParentId] = useState('');

    // Determinar tipo de dispositivo
    const isCameraType = deviceType.includes('CAMERA');
    const isSwitchType = deviceType.includes('SWITCH');
    const isNVRType = deviceType === DeviceType.NVR || deviceType === DeviceType.DVR;
    const isCommonType = [
        DeviceType.RACK,
        DeviceType.ROUTER,
        DeviceType.WORKSTATION,
        DeviceType.SERVER,
        DeviceType.WIFI_AP,
        DeviceType.PRINTER
    ].includes(deviceType);

    // Validar mudanças em tempo real
    useEffect(() => {
        if (Object.keys(changes).length > 0) {
            const errors = validateBulkChanges(selectedNodes, changes, deviceType);
            setValidationErrors(errors);
        } else {
            setValidationErrors([]);
        }
    }, [changes, selectedNodes, deviceType]);

    const handleApply = () => {
        // Verificar se pode aplicar
        if (!canApplyChanges(validationErrors)) {
            alert('Existem erros que impedem a aplicação das mudanças. Corrija-os primeiro.');
            return;
        }

        // Criar mapa de mudanças
        const changesMap = new Map<string, Partial<Node>>();
        selectedNodes.forEach(node => {
            let nodeChanges = { ...changes };

            // Common types (Rack, Router, Workstation, etc.): merge config to preserve other fields
            if (isCommonType && (changes.label !== undefined || changes.config !== undefined)) {
                nodeChanges.config = { ...node.config, ...(changes.config || {}) };
            }

            // CRITICAL FIX: Update node.type when cameraType changes
            if (isCameraType && changes.cameraConfig?.cameraType) {
                const newCameraType = changes.cameraConfig.cameraType;

                if (newCameraType === 'analog') {
                    // Convert to CAMERA_ANALOG
                    nodeChanges.type = DeviceType.CAMERA_ANALOG;
                    nodeChanges.systemType = 'CCTV'; // Force System Type
                } else if (newCameraType === 'ip') {
                    // Convert back to IP camera (default to BULLET if currently ANALOG)
                    if (node.type === DeviceType.CAMERA_ANALOG) {
                        nodeChanges.type = DeviceType.CAMERA_BULLET;
                    }
                    nodeChanges.systemType = 'DATA'; // Force System Type
                }
            }

            changesMap.set(node.id, nodeChanges);
        });

        onApply(changesMap);
    };

    const handleAutoFix = () => {
        const fixes = applyAutoFixes(selectedNodes, changes, validationErrors);
        if (fixes.size > 0) {
            // Aplicar primeiro fix como exemplo
            const firstFix = Array.from(fixes.values())[0];
            setChanges(firstFix);
        }
    };

    const grouped = groupErrorsBySeverity(validationErrors);
    const hasErrors = grouped.errors.length > 0;
    const hasWarnings = grouped.warnings.length > 0;

    return (
        <div className="w-80 glass-panel border-l border-slate-800/50 flex flex-col h-full text-slate-300 shadow-panel">
            {/* Header */}
            <div className="p-6 border-b border-white/5 bg-black/10">
                <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-500 border border-purple-500/20">
                            <Edit className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-white tracking-tight">Edição em Massa</h3>
                            <p className="text-[10px] text-slate-500 uppercase font-bold tracking-tighter">
                                {selectedNodes.length} {selectedNodes.length === 1 ? 'Item' : 'Itens'} Selecionados
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onCancel}
                        className="p-2 hover:bg-white/5 rounded-lg transition-colors"
                        title="Cancelar"
                    >
                        <X className="w-4 h-4 text-slate-400" />
                    </button>
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
                {/* Tipo de Dispositivo */}
                <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                    <div className="text-xs text-slate-400 mb-2">Tipo de Dispositivo</div>
                    <div className="text-sm font-medium text-white">{deviceType}</div>
                </div>

                {/* Campos de Edição */}
                <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                    <div className="text-xs text-slate-400 mb-4">Propriedades Comuns</div>

                    {/* Câmeras */}
                    {isCameraType && (
                        <CameraBulkEditFields
                            values={changes.cameraConfig || {}}
                            onChange={(updates) => setChanges(prev => ({
                                ...prev,
                                cameraConfig: { ...(prev.cameraConfig || {}), ...updates } as Node['cameraConfig']
                            }))}
                        />
                    )}

                    {/* Switches */}
                    {isSwitchType && (
                        <SwitchBulkEditFields
                            values={changes.switchConfig || {}}
                            onChange={(updates) => setChanges(prev => ({
                                ...prev,
                                switchConfig: { ...prev.switchConfig, ...updates }
                            }))}
                        />
                    )}

                    {/* NVR */}
                    {isNVRType && (
                        <NVRBulkEditFields
                            values={changes.nvrConfig || {}}
                            onChange={(updates) => setChanges(prev => ({
                                ...prev,
                                nvrConfig: { ...prev.nvrConfig, ...updates }
                            }))}
                        />
                    )}

                    {/* Rack, Roteador, Workstation, Server, WiFi AP, Impressora: rótulo e IP */}
                    {isCommonType && (
                        <CommonBulkEditFields
                            values={{
                                label: changes.label ?? '',
                                ip: (changes.config as { ip?: string } | undefined)?.ip ?? ''
                            }}
                            onChange={(updates) => setChanges(prev => ({
                                ...prev,
                                ...(updates.label !== undefined && { label: updates.label }),
                                config: {
                                    ...(prev.config || {}),
                                    ...(updates.ip !== undefined && { ip: updates.ip })
                                }
                            }))}
                        />
                    )}

                    {/* Tipo não suportado */}
                    {!isCameraType && !isSwitchType && !isNVRType && !isCommonType && (
                        <div className="text-xs text-slate-500 italic text-center py-8">
                            Edição em massa não disponível para este tipo de dispositivo
                        </div>
                    )}
                </div>

                {/* Mass Connection Section */}
                {(isCameraType || isCommonType) && onBatchConnect && availableParents && (
                    <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                        <div className="flex items-center gap-2 mb-3">
                            <LinkIcon className="w-4 h-4 text-emerald-400" />
                            <div className="text-xs font-semibold text-white">Conexão em Massa</div>
                        </div>
                        <div className="text-[10px] text-slate-400 mb-2">
                            Conectar {selectedNodes.length} {
                                isCameraType ? 'câmeras' :
                                    deviceType === DeviceType.WORKSTATION ? 'computadores' :
                                        deviceType === DeviceType.PRINTER ? 'impressoras' : 'dispositivos'
                            } a:
                        </div>
                        <select
                            className="w-full bg-black/40 border border-white/10 rounded p-2 text-xs text-white mb-2 cursor-pointer focus:border-emerald-500 outline-none"
                            value={selectedParentId}
                            onChange={(e) => setSelectedParentId(e.target.value)}
                        >
                            <option value="">Selecione o equipamento...</option>

                            {/* Smart Filter Logic Implementation inline for simplicity or use memo if complex */}
                            {(() => {
                                const isAnalog = deviceType === DeviceType.CAMERA_ANALOG;
                                const isWifi = deviceType === DeviceType.WIFI_AP;
                                const isWorkstation = deviceType === DeviceType.WORKSTATION;
                                const isPrinter = deviceType === DeviceType.PRINTER;

                                const compatibleParents = availableParents?.filter(n => {
                                    if (selectedNodes.some(sn => sn.id === n.id)) return false;

                                    const t = n.type;
                                    // Regras realistas: Câmera analógica só → DVR
                                    if (isAnalog) {
                                        return t === DeviceType.DVR;
                                    }

                                    if (isCameraType || isWifi || isWorkstation || isPrinter) {
                                        // IP / rede: Switch, Router, NVR, Server, WiFi AP (não DVR)
                                        return t.includes('SWITCH') ||
                                            t === DeviceType.ROUTER ||
                                            t === DeviceType.NVR ||
                                            t === DeviceType.SERVER ||
                                            t === DeviceType.WIFI_AP;
                                    }

                                    return t.includes('SWITCH') || t === DeviceType.ROUTER;
                                }).sort((a, b) => a.label.localeCompare(b.label));

                                if (!compatibleParents || compatibleParents.length === 0) {
                                    return <option disabled>Nenhum equipamento compatível encontrado</option>;
                                }

                                // Group by Type
                                const groups: { [key: string]: Node[] } = {};
                                compatibleParents.forEach(p => {
                                    const group = p.type;
                                    if (!groups[group]) groups[group] = [];
                                    groups[group].push(p);
                                });

                                return Object.entries(groups).map(([type, nodes]) => (
                                    <optgroup key={type} label={getDeviceLabel(type)}>
                                        {nodes.map(p => (
                                            <option key={p.id} value={p.id}>
                                                {p.label} ({p.ports ? `${p.ports.available} livres` : '?'})
                                            </option>
                                        ))}
                                    </optgroup>
                                ));
                            })()}
                        </select>

                        <button
                            onClick={() => {
                                if (onBatchConnect && selectedParentId) {
                                    onBatchConnect(selectedParentId, selectedNodes.map(n => n.id));
                                    setSelectedParentId('');
                                }
                            }}
                            disabled={!selectedParentId}
                            className="w-full py-2 bg-emerald-600/80 hover:bg-emerald-500 text-white rounded text-xs font-semibold disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-lg shadow-emerald-900/20"
                        >
                            {isCameraType
                                ? `Conectar ${selectedNodes.length} ${selectedNodes.length === 1 ? 'câmera' : 'câmeras'}`
                                : deviceType === DeviceType.WORKSTATION
                                    ? `Conectar ${selectedNodes.length} computador(es)`
                                    : deviceType === DeviceType.PRINTER
                                        ? `Conectar ${selectedNodes.length} impressora(s)`
                                        : `Conectar ${selectedNodes.length} itens`}
                        </button>
                    </div>
                )}

                {/* Validação */}
                {validationErrors.length > 0 && (
                    <div className="bg-black/20 p-4 rounded-xl border border-white/5 space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 text-orange-500" />
                                <div className="text-xs font-semibold text-white">Validações</div>
                            </div>
                            {validationErrors.some(e => e.autoFixAvailable) && (
                                <button
                                    onClick={handleAutoFix}
                                    className="text-[10px] text-blue-400 hover:text-blue-300 flex items-center gap-1"
                                >
                                    <RefreshCw className="w-3 h-3" />
                                    Auto-Corrigir
                                </button>
                            )}
                        </div>

                        <div className="space-y-2">
                            {hasErrors && (
                                <div className="text-[10px] text-red-400 font-semibold">
                                    ❌ {grouped.errors.length} {grouped.errors.length === 1 ? 'Erro' : 'Erros'}
                                </div>
                            )}
                            {hasWarnings && (
                                <div className="text-[10px] text-orange-400 font-semibold">
                                    ⚠️ {grouped.warnings.length} {grouped.warnings.length === 1 ? 'Aviso' : 'Avisos'}
                                </div>
                            )}

                            <div className="max-h-40 overflow-y-auto space-y-1">
                                {validationErrors.slice(0, 5).map((error, idx) => (
                                    <div
                                        key={idx}
                                        className={`text-[10px] p-2 rounded border ${error.severity === 'error'
                                            ? 'bg-red-500/10 border-red-500/20 text-red-300'
                                            : 'bg-orange-500/10 border-orange-500/20 text-orange-300'
                                            }`}
                                    >
                                        {error.message}
                                    </div>
                                ))}
                                {validationErrors.length > 5 && (
                                    <div className="text-[10px] text-slate-500 italic text-center">
                                        +{validationErrors.length - 5} mais...
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Preview */}
                {Object.keys(changes).length > 0 && (
                    <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                        <div className="flex items-center gap-2 mb-3">
                            <CheckCircle className="w-4 h-4 text-green-500" />
                            <div className="text-xs font-semibold text-white">Preview</div>
                        </div>
                        <div className="space-y-2">
                            <div className="text-[10px] text-slate-400">
                                {selectedNodes.length} {selectedNodes.length === 1 ? 'item será atualizado' : 'itens serão atualizados'}
                            </div>
                            {validationErrors.length > 0 && (
                                <div className="text-[10px] text-orange-400">
                                    {validationErrors.length} {validationErrors.length === 1 ? 'validação pendente' : 'validações pendentes'}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Actions */}
            <div className="p-6 border-t border-white/5 bg-black/10 space-y-3">
                <button
                    onClick={handleApply}
                    disabled={hasErrors || Object.keys(changes).length === 0}
                    className={`w-full px-4 py-3 rounded-lg text-sm font-medium transition-all ${hasErrors || Object.keys(changes).length === 0
                        ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/20'
                        }`}
                >
                    {hasErrors ? 'Corrija os Erros' : 'Aplicar Mudanças'}
                </button>
                <button
                    onClick={onCancel}
                    className="w-full px-4 py-2 rounded-lg text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                >
                    Cancelar
                </button>
            </div>
        </div>
    );
};

export default BulkEditPanel;
