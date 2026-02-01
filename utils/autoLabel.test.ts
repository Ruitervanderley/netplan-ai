import { describe, it, expect } from 'vitest';
import { generateLabels } from './autoLabel';
import { DeviceType, ProjectState, Node, Connection } from '../types';

const baseNode = (id: string, type: DeviceType, label: string, x = 0, y = 0): Node => ({
  id,
  type,
  x,
  y,
  rotation: 0,
  label,
  config: {}
});

const baseConnection = (id: string, sourceId: string, targetId: string): Connection => ({
  id,
  sourceId,
  targetId,
  type: 'ethernet'
});

const baseProject = (nodes: Node[], connections: Connection[]): ProjectState => ({
  nodes,
  connections,
  walls: [],
  structures: [],
  notes: [],
  rooms: [],
  infrastructure: [],
  grid: { size: 50, enabled: true, snap: false },
  backgroundImage: { url: null, scale: 1, opacity: 1, x: 0, y: 0 },
  layerVisibility: {
    nodes: true,
    connections: true,
    structures: true,
    walls: true,
    rooms: true,
    notes: true,
    infrastructure: true
  },
  selectedIds: [],
  mode: 'SELECT',
  addingType: null,
  addingStructureType: null,
  addingInfraType: null,
  assigningInfraType: null
});

describe('autoLabel', () => {
  it('labels rack and connection consistently', () => {
    const rack = baseNode('rack-1', DeviceType.RACK, 'Rack 19"', 10, 10);
    const switchNode = baseNode('sw-1', DeviceType.SWITCH, 'Switch', 20, 20);
    const workstation = baseNode('pc-1', DeviceType.WORKSTATION, 'PC', 30, 30);
    const conn = baseConnection('c-1', switchNode.id, workstation.id);

    const project = baseProject([rack, switchNode, workstation], [conn]);
    const result = generateLabels(project);

    const updatedConn = result.connections.find(c => c.id === 'c-1');
    expect(updatedConn?.label).toMatch(/^REDE-/);
    expect(updatedConn?.systemType).toBe('DATA');
  });
});
