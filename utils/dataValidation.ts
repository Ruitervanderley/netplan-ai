/**
 * DATA VALIDATION UTILITIES
 * Provides type-safe validation for project data structures
 */

import { Node, Connection, Wall, Structure, Note, Room, ProjectState, DeviceType, StructureType } from '../types';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validate a Node object
 */
export function validateNode(node: Partial<Node>): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!node.id) {
    errors.push('Node deve ter um ID');
  }

  if (!node.type || !Object.values(DeviceType).includes(node.type as DeviceType)) {
    errors.push('Node deve ter um tipo válido');
  }

  if (typeof node.x !== 'number' || isNaN(node.x)) {
    errors.push('Node deve ter coordenada X válida');
  }

  if (typeof node.y !== 'number' || isNaN(node.y)) {
    errors.push('Node deve ter coordenada Y válida');
  }

  if (node.ports) {
    if (node.ports.total < 1) {
      errors.push('Node deve ter pelo menos 1 porta');
    }
    if (node.ports.used > node.ports.total) {
      errors.push('Portas usadas não podem exceder o total de portas');
    }
  }

  if (node.config?.ip) {
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
    if (!ipRegex.test(node.config.ip)) {
      warnings.push('Formato de IP pode estar incorreto');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Validate a Connection object
 */
export function validateConnection(connection: Partial<Connection>, sourceNode?: Node, targetNode?: Node): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!connection.id) {
    errors.push('Connection deve ter um ID');
  }

  if (!connection.sourceId) {
    errors.push('Connection deve ter sourceId');
  }

  if (!connection.targetId) {
    errors.push('Connection deve ter targetId');
  }

  if (connection.sourceId === connection.targetId) {
    errors.push('Connection não pode conectar um node a si mesmo');
  }

  if (sourceNode && targetNode) {
    const distance = Math.hypot(
      targetNode.x - sourceNode.x,
      targetNode.y - sourceNode.y
    );
    
    if (distance > 10000) { // ~250m em pixels (assumindo 40px/m)
      warnings.push('Conexão muito longa - verificar se é necessário');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Validate a Wall object
 */
export function validateWall(wall: Partial<Wall>): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!wall.id) {
    errors.push('Wall deve ter um ID');
  }

  if (typeof wall.x1 !== 'number' || isNaN(wall.x1)) {
    errors.push('Wall deve ter x1 válido');
  }

  if (typeof wall.y1 !== 'number' || isNaN(wall.y1)) {
    errors.push('Wall deve ter y1 válido');
  }

  if (typeof wall.x2 !== 'number' || isNaN(wall.x2)) {
    errors.push('Wall deve ter x2 válido');
  }

  if (typeof wall.y2 !== 'number' || isNaN(wall.y2)) {
    errors.push('Wall deve ter y2 válido');
  }

  if (wall.x1 === wall.x2 && wall.y1 === wall.y2) {
    errors.push('Wall não pode ter pontos inicial e final iguais');
  }

  const length = Math.hypot(
    (wall.x2 || 0) - (wall.x1 || 0),
    (wall.y2 || 0) - (wall.y1 || 0)
  );

  if (length < 10) {
    warnings.push('Parede muito curta - pode ser um erro');
  }

  if (wall.passages) {
    wall.passages.forEach((passage, index) => {
      if (passage.position < 0 || passage.position > 1) {
        errors.push(`Passage ${index} deve ter position entre 0 e 1`);
      }
      if (passage.size <= 0) {
        errors.push(`Passage ${index} deve ter size maior que 0`);
      }
    });
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Validate a Structure object
 */
export function validateStructure(structure: Partial<Structure>): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!structure.id) {
    errors.push('Structure deve ter um ID');
  }

  if (!structure.type || !['DOOR', 'WINDOW', 'STAIRS'].includes(structure.type)) {
    errors.push('Structure deve ter um tipo válido');
  }

  if (typeof structure.x !== 'number' || isNaN(structure.x)) {
    errors.push('Structure deve ter coordenada X válida');
  }

  if (typeof structure.y !== 'number' || isNaN(structure.y)) {
    errors.push('Structure deve ter coordenada Y válida');
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Validate a Note object
 */
export function validateNote(note: Partial<Note>): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!note.id) {
    errors.push('Note deve ter um ID');
  }

  if (!note.text || note.text.trim().length === 0) {
    warnings.push('Note está vazia');
  }

  if (note.text && note.text.length > 500) {
    warnings.push('Note muito longa - considere dividir');
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Validate a Room object
 */
export function validateRoom(room: Partial<Room>): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!room.id) {
    errors.push('Room deve ter um ID');
  }

  if (!room.label || room.label.trim().length === 0) {
    warnings.push('Room sem label');
  }

  if (room.bounds) {
    if (room.bounds.minX >= room.bounds.maxX) {
      errors.push('Room bounds inválidos (minX >= maxX)');
    }
    if (room.bounds.minY >= room.bounds.maxY) {
      errors.push('Room bounds inválidos (minY >= maxY)');
    }
  }

  if (room.area && room.area <= 0) {
    warnings.push('Room com área zero ou negativa');
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Validate entire ProjectState
 */
export function validateProject(project: Partial<ProjectState>): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Validate nodes
  if (project.nodes) {
    project.nodes.forEach((node, index) => {
      const result = validateNode(node);
      result.errors.forEach(err => errors.push(`Node[${index}]: ${err}`));
      result.warnings.forEach(warn => warnings.push(`Node[${index}]: ${warn}`));
    });
  }

  // Validate connections (with node references)
  if (project.connections && project.nodes) {
    project.connections.forEach((conn, index) => {
      const sourceNode = project.nodes?.find(n => n.id === conn.sourceId);
      const targetNode = project.nodes?.find(n => n.id === conn.targetId);
      
      if (!sourceNode) {
        errors.push(`Connection[${index}]: sourceId não encontrado`);
      }
      if (!targetNode) {
        errors.push(`Connection[${index}]: targetId não encontrado`);
      }

      const result = validateConnection(conn, sourceNode, targetNode);
      result.errors.forEach(err => errors.push(`Connection[${index}]: ${err}`));
      result.warnings.forEach(warn => warnings.push(`Connection[${index}]: ${warn}`));
    });
  }

  // Validate walls
  if (project.walls) {
    project.walls.forEach((wall, index) => {
      const result = validateWall(wall);
      result.errors.forEach(err => errors.push(`Wall[${index}]: ${err}`));
      result.warnings.forEach(warn => warnings.push(`Wall[${index}]: ${warn}`));
    });
  }

  // Validate structures
  if (project.structures) {
    project.structures.forEach((structure, index) => {
      const result = validateStructure(structure);
      result.errors.forEach(err => errors.push(`Structure[${index}]: ${err}`));
      result.warnings.forEach(warn => warnings.push(`Structure[${index}]: ${warn}`));
    });
  }

  // Validate notes
  if (project.notes) {
    project.notes.forEach((note, index) => {
      const result = validateNote(note);
      result.errors.forEach(err => errors.push(`Note[${index}]: ${err}`));
      result.warnings.forEach(warn => warnings.push(`Note[${index}]: ${warn}`));
    });
  }

  // Validate rooms
  if (project.rooms) {
    project.rooms.forEach((room, index) => {
      const result = validateRoom(room);
      result.errors.forEach(err => errors.push(`Room[${index}]: ${err}`));
      result.warnings.forEach(warn => warnings.push(`Room[${index}]: ${warn}`));
    });
  }

  // Global validations
  if (project.nodes && project.nodes.length > 1000) {
    warnings.push('Projeto com muitos nodes - pode afetar performance');
  }

  if (project.connections && project.connections.length > 500) {
    warnings.push('Projeto com muitas conexões - pode afetar performance');
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Sanitize and fix common data issues
 */
export function sanitizeProject(project: Partial<ProjectState>): ProjectState {
  const sanitized: ProjectState = {
    nodes: project.nodes || [],
    connections: project.connections || [],
    walls: project.walls || [],
    structures: project.structures || [],
    notes: project.notes || [],
    rooms: project.rooms || [],
    infrastructure: project.infrastructure || [],
    grid: project.grid || {
      size: 20,
      enabled: true,
      snap: true
    },
    backgroundImage: project.backgroundImage || null,
    layerVisibility: project.layerVisibility || {
      nodes: true,
      connections: true,
      structures: true,
      walls: true,
      rooms: true,
      infrastructure: true,
      notes: true
    },
    selectedIds: project.selectedIds || [],
    mode: project.mode || 'SELECT',
    addingType: project.addingType || null,
    addingStructureType: project.addingStructureType || null,
    addingInfraType: project.addingInfraType || null,
    assigningInfraType: project.assigningInfraType || null
  };

  // Remove invalid connections (orphaned)
  sanitized.connections = sanitized.connections.filter(conn => {
    const sourceExists = sanitized.nodes.some(n => n.id === conn.sourceId);
    const targetExists = sanitized.nodes.some(n => n.id === conn.targetId);
    return sourceExists && targetExists && conn.sourceId !== conn.targetId;
  });

  // Ensure all nodes have required fields
  sanitized.nodes = sanitized.nodes.map(node => ({
    ...node,
    x: typeof node.x === 'number' ? node.x : 0,
    y: typeof node.y === 'number' ? node.y : 0,
    rotation: node.rotation || 0,
    label: node.label || '',
    config: node.config || {}
  }));

  return sanitized;
}
